-- Profit Pulse Trader: coupon management and redemption tracking
-- Run once in Supabase SQL Editor after reviewing the existing payment_applications schema.

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  discount_type text not null check (discount_type in ('fixed','percent')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  max_discount numeric(12,2),
  min_order_amount numeric(12,2) not null default 0 check (min_order_amount >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  per_user_limit integer not null default 1 check (per_user_limit > 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  allowed_plans text[] not null default array['options-month','options-quarter','commodities-month','commodities-quarter','combo-month','combo-quarter']::text[],
  active boolean not null default true,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_code_unique unique (code),
  constraint coupons_percent_max check (discount_type <> 'percent' or discount_value <= 100),
  constraint coupons_dates_valid check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete restrict,
  user_id uuid not null,
  payment_application_id uuid unique,
  coupon_code text not null,
  plan_code text not null,
  base_amount numeric(12,2) not null check (base_amount > 0),
  discount_amount numeric(12,2) not null check (discount_amount >= 0),
  final_amount numeric(12,2) not null check (final_amount > 0),
  status text not null default 'reserved' check (status in ('reserved','approved','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists coupon_redemptions_user_coupon_idx
  on public.coupon_redemptions(coupon_id, user_id);
create index if not exists coupon_redemptions_status_idx
  on public.coupon_redemptions(coupon_id, status);

alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;

-- No public/member direct table access. Backend uses the Supabase service-role key
-- after authenticating the member or admin through the existing API middleware.
revoke all on public.coupons from anon, authenticated;
revoke all on public.coupon_redemptions from anon, authenticated;

-- Atomic coupon reservation. Locks the coupon row to prevent simultaneous
-- requests from exceeding usage_limit.
create or replace function public.reserve_membership_coupon(
  p_code text,
  p_user_id uuid,
  p_plan_code text,
  p_base_amount numeric,
  p_payment_application_id uuid
)
returns table (
  coupon_id uuid,
  normalized_code text,
  discount_amount numeric,
  final_amount numeric
)
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.coupons%rowtype;
  v_discount numeric(12,2);
  v_final numeric(12,2);
  v_used integer;
begin
  select * into c
  from public.coupons
  where code = upper(trim(p_code))
  for update;

  if not found or not c.active then
    raise exception 'Coupon is invalid or inactive';
  end if;
  if c.starts_at is not null and now() < c.starts_at then
    raise exception 'Coupon is not active yet';
  end if;
  if c.expires_at is not null and now() > c.expires_at then
    raise exception 'Coupon has expired';
  end if;
  if not (p_plan_code = any(c.allowed_plans)) then
    raise exception 'Coupon is not valid for this membership plan';
  end if;
  if p_base_amount < c.min_order_amount then
    raise exception 'Membership amount does not meet the coupon minimum';
  end if;

  select count(*) into v_used
  from public.coupon_redemptions r
  where r.coupon_id = c.id
    and r.status in ('reserved','approved');

  if c.usage_limit is not null and v_used >= c.usage_limit then
    raise exception 'Coupon usage limit reached';
  end if;

  select count(*) into v_used
  from public.coupon_redemptions r
  where r.coupon_id = c.id
    and r.user_id = p_user_id
    and r.status in ('reserved','approved');

  if v_used >= c.per_user_limit then
    raise exception 'You have already used this coupon the allowed number of times';
  end if;

  if c.discount_type = 'percent' then
    v_discount := round(p_base_amount * c.discount_value / 100, 2);
    if c.max_discount is not null then
      v_discount := least(v_discount, c.max_discount);
    end if;
  else
    v_discount := c.discount_value;
  end if;

  v_discount := least(v_discount, p_base_amount - 1);
  v_final := p_base_amount - v_discount;

  insert into public.coupon_redemptions (
    coupon_id, user_id, payment_application_id, coupon_code,
    plan_code, base_amount, discount_amount, final_amount, status
  ) values (
    c.id, p_user_id, p_payment_application_id, c.code,
    p_plan_code, p_base_amount, v_discount, v_final, 'reserved'
  );

  return query select c.id, c.code, v_discount, v_final;
end;
$$;

revoke all on function public.reserve_membership_coupon(text,uuid,text,numeric,uuid) from public, anon, authenticated;
grant execute on function public.reserve_membership_coupon(text,uuid,text,numeric,uuid) to service_role;

-- Fix permissions for the Profit Pulse Trader backend service role
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.coupons to service_role;
grant select, insert, update, delete on table public.coupon_redemptions to service_role;
