
// PROFIT PULSE TRADER
// Supabase connection + public performance summary

const SUPABASE_URL = "https://tfxfduvfwoglpbyaggqb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Ne9PVPScIdcJ_ZPl1QPozA_6TA4MwPj";

const $ = (selector) => document.querySelector(selector);

const setText = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

async function loadSupabase() {
  if (!window.supabase) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  return window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}

function showError(message) {
  console.error("Profit Pulse:", message);
}

async function loadPublicPerformance(client) {
  const { data, error } = await client.rpc("get_public_performance");

  if (error) {
    showError(error.message);
    return;
  }

  const rows = data || [];
  const totalTrades = rows.reduce(
    (sum, row) => sum + Number(row.closed_trades || 0), 0
  );
  const wins = rows.reduce(
    (sum, row) => sum + Number(row.wins || 0), 0
  );
  const losses = rows.reduce(
    (sum, row) => sum + Number(row.losses || 0), 0
  );

  const winRate = totalTrades
    ? ((wins / totalTrades) * 100).toFixed(1) + "%"
    : "—";

  ["pubTrades", "sTrades"].forEach(id => setText(id, totalTrades));
  ["pubWin", "sWin"].forEach(id => setText(id, winRate));
  ["pubWins", "sWins"].forEach(id => setText(id, wins));
  ["pubLosses", "sLosses"].forEach(id => setText(id, losses));

  const tbody = $("#monthlyRows");
  if (!tbody) return;

  tbody.replaceChildren();

  if (!rows.length) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="empty">No published performance data yet.</td></tr>';
    return;
  }

  rows.forEach(row => {
    const tr = document.createElement("tr");
    const values = [
      row.month || "",
      row.closed_trades ?? 0,
      row.wins ?? 0,
      row.losses ?? 0,
      (Number(row.win_rate || 0)).toFixed(1) + "%"
    ];

    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

async function startApp() {
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  if (
    SUPABASE_URL.includes("PASTE_") ||
    SUPABASE_PUBLISHABLE_KEY.includes("PASTE_")
  ) {
    showError("Add your Supabase Project URL and Publishable Key.");
    return;
  }

  try {
    const client = await loadSupabase();
    await loadPublicPerformance(client);
  } catch (error) {
    showError(error.message || "Could not connect to Supabase.");
  }
}

startApp();

async function adminLogin(email, password) {
  try {
    const client = await loadSupabase();

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const { data: admin, error: adminError } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) throw adminError;

    document.addEventListener("DOMContentLoaded", () => {
  const loginButtons = [
    document.getElementById("loginOpen"),
    document.getElementById("memberOpen")
  ];
  const loginModal = document.getElementById("loginModal");
  const closeButton = document.getElementById("closeModal");

  loginButtons.forEach(button => {
    if (button && loginModal) {
      button.addEventListener("click", () => {
        loginModal.classList.add("show");
      });
    }
  });

  if (closeButton && loginModal) {
    closeButton.addEventListener("click", () => {
      loginModal.classList.remove("show");
    });
  }
});
    const memberModal = document.getElementById("memberModal");
const memberButton = document.getElementById("memberOpen");
const closeMemberButton = document.getElementById("closeMemberModal");

if (memberButton && memberModal) {
  memberButton.addEventListener("click", () => {
    if (loginModal) loginModal.classList.remove("show");
    memberModal.classList.add("show");
  });
}

if (closeMemberButton && memberModal) {
  closeMemberButton.addEventListener("click", () => {
    memberModal.classList.remove("show");
  });
}
const memberModal = document.getElementById("memberModal");
const memberOpen = document.getElementById("memberOpen");
const closeMemberModal = document.getElementById("closeMemberModal");

if (memberOpen && memberModal) {
  memberOpen.addEventListener("click", () => {
    memberModal.classList.add("show");
  });
}

if (closeMemberModal && memberModal) {
  closeMemberModal.addEventListener("click", () => {
    memberModal.classList.remove("show");
  });
}
