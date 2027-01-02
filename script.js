// Daily brand intro: show once after the first successful login from 9:00 AM IST.
function showDailyLaunchIntroAfterLogin() {
  const intro = document.getElementById("launchIntro");
  if (!intro) return;

  const indiaTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date());
  const parts = Object.fromEntries(indiaTime.map(part => [part.type, part.value]));
  const hour = Number(parts.hour);
  if (hour < 9) return;

  const dayKey = `ppt_daily_intro_v2_${parts.year}-${parts.month}-${parts.day}`;
  try {
    if (localStorage.getItem(dayKey) === "1") return;
    localStorage.setItem(dayKey, "1");
  } catch (_) {
    // If storage is unavailable, still show the intro for this successful login.
  }

  intro.classList.remove("is-leaving");
  intro.classList.add("is-active");
  let dismissed = false;
  const closeIntro = () => {
    if (dismissed) return;
    dismissed = true;
    intro.classList.add("is-leaving");
    window.setTimeout(() => {
      intro.classList.remove("is-active", "is-leaving");
    }, 850);
  };
  document.getElementById("skipLaunch")?.addEventListener("click", closeIntro, { once: true });
  window.setTimeout(closeIntro, 1800);
}

// PROFIT PULSE TRADER
// Supabase connection + public performance summary

const SUPABASE_URL = "https://tfxfduvfwoglpbyaggqb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Ne9PVPScIdcJ_ZPl1QPozA_6TA4MwPj";

// Detect a return from Supabase email signup confirmation before the client
// consumes/cleans the callback parameters.
const signupConfirmationReturn = (() => {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return query.has("code") || hash.get("type") === "signup" ||
    hash.has("access_token") && hash.get("type") === "signup";
})();
const $ = (selector) => document.querySelector(selector);
function getWebsiteVisitorId() {
  try {
    let id = localStorage.getItem("ppt_visitor_id");
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, ch => { const r = Math.random()*16|0; return (ch==="x"?r:(r&3|8)).toString(16); })); localStorage.setItem("ppt_visitor_id", id); }
    return id;
  } catch (_) { return null; }
}
async function recordWebsiteActivity(eventType, accessToken = null) {
  const visitorId = getWebsiteVisitorId(); if (!visitorId) return;
  try { await fetch("https://profit-pulse-trader-backend.onrender.com/public/activity", {
    method:"POST", headers:{"Content-Type":"application/json",...(accessToken?{Authorization:"Bearer "+accessToken}:{})},
    body:JSON.stringify({visitor_id:visitorId,event_type:eventType}), keepalive:true
  }); } catch (_) {}
}
recordWebsiteActivity("page_view");


const setText = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

// Public visitors and members must never see the Admin Login entry point.
// Member Login is replaced by the profile menu after successful member login.
function setAdminNavState(isAuthenticated) {
  const memberLogin = document.getElementById("loginOpen");
  const adminLogin = document.getElementById("adminOpen");
  const adminEntryEnabled = new URLSearchParams(window.location.search).get("admin") === "1";
  document.body.classList.toggle("admin-entry-enabled", adminEntryEnabled && !isAuthenticated);
  document.body.classList.toggle("member-authenticated", Boolean(isAuthenticated));
  if (adminLogin) adminLogin.style.display = adminEntryEnabled && !isAuthenticated ? "" : "none";
  if (memberLogin) memberLogin.style.display = isAuthenticated ? "none" : "";
}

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

function formatINR(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}

function formatPeriodDate(value, options) {
  if (!value) return "—";
  const date = new Date(value + "T00:00:00");
  return date.toLocaleDateString("en-IN", options);
}

// Prepare public performance UI
function preparePublicPerformanceUI() {
  const heroGrid = document.querySelector(".hero-card .metric-grid");

  const stats = document.querySelector("#performance .stats");

  const monthlyPanel =
    document.getElementById("monthlyRows")?.closest(".panel");
  // Hide legacy aggregate period tables until segment-specific period summaries are available.
  if (monthlyPanel) monthlyPanel.hidden = false;

  if (monthlyPanel && !document.getElementById("weeklyRows")) {
    const panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = false;
    panel.style.marginBottom = "16px";

    const heading = document.createElement("div");
    heading.className = "panel-head";

    const titleWrap = document.createElement("div");
    const title = document.createElement("h3");
    const description = document.createElement("p");

    title.textContent = "Weekly performance";
    description.textContent =
      "Realized booking P&L · public summary only.";

    titleWrap.append(title, description);
    heading.appendChild(titleWrap);

    const filters = document.createElement("div");
    filters.className = "performance-filters";
    filters.innerHTML = `
      <label>Week
        <select id="weeklyPeriodFilter" aria-label="Choose a week">
          <option value="all">All weeks</option>
        </select>
      </label>
      <label>From
        <input id="weeklyFromDate" type="date" aria-label="Filter weeks from date">
      </label>
      <label>To
        <input id="weeklyToDate" type="date" aria-label="Filter weeks to date">
      </label>
      <button type="button" class="performance-reset" id="weeklyFilterReset">Reset</button>
    `;
    heading.appendChild(filters);
    const segmentTabs = document.createElement("div");
    segmentTabs.className = "performance-segment-tabs";
    segmentTabs.innerHTML = '<button type="button" class="performance-segment-tab is-active" data-period-segment="options" data-period-type="weekly">Options</button><button type="button" class="performance-segment-tab" data-period-segment="commodities" data-period-type="weekly">Commodities</button>';
    heading.appendChild(segmentTabs);

    const tableWrap = document.createElement("div");
    tableWrap.className = "table-wrap";

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    [
      "Week starting",
      "Closed trades",
      "Wins",
      "Losses",
      "Accuracy",
      "Realized P&L"
    ].forEach(text => {
      const th = document.createElement("th");
      th.textContent = text;
      headerRow.appendChild(th);
    });

    thead.appendChild(headerRow);

    const tbody = document.createElement("tbody");
    tbody.id = "weeklyRows";

    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");

    emptyCell.colSpan = 6;
    emptyCell.className = "empty";
    emptyCell.textContent = "Loading weekly performance...";

    emptyRow.appendChild(emptyCell);
    tbody.appendChild(emptyRow);

    table.append(thead, tbody);
    tableWrap.appendChild(table);
    panel.append(heading, tableWrap);

    monthlyPanel.parentNode.insertBefore(panel, monthlyPanel);
  }

  const monthlyPanelHead = document.getElementById("monthlyRows")?.closest(".panel")?.querySelector(".panel-head");
  if (monthlyPanelHead && !monthlyPanelHead.querySelector('[data-period-type="monthly"]')) {
    const tabs = document.createElement("div");
    tabs.className = "performance-segment-tabs";
    tabs.innerHTML = '<button type="button" class="performance-segment-tab is-active" data-period-segment="options" data-period-type="monthly">Options</button><button type="button" class="performance-segment-tab" data-period-segment="commodities" data-period-type="monthly">Commodities</button>';
    monthlyPanelHead.appendChild(tabs);
  }
  const monthlyTable =
    document.getElementById("monthlyRows")?.closest("table");

  const monthlyHeader = monthlyTable?.querySelector("thead tr");

  if (
    monthlyHeader &&
    !monthlyHeader.querySelector("[data-pnl-heading]")
  ) {
    const th = document.createElement("th");
    th.textContent = "Realized P&L";
    th.dataset.pnlHeading = "true";
    monthlyHeader.appendChild(th);
  }

  const liveLabel = document.querySelector(".hero-card .live-dot");

  if (liveLabel) {
    liveLabel.textContent = "● LIVE DATA";
  }

  const previewNote = document.querySelector(".hero-card .fine");

  if (previewNote) {
    previewNote.textContent =
      "Public summary is loaded from closed trades and recorded booking P&L.";
  }
}

// Segment-separated public performance data and working period controls.
let publicPeriodPerformance = {
  options: { weekly: [], monthly: [] },
  commodities: { weekly: [], monthly: [] }
};
let activePerformanceSegment = { weekly: "options", monthly: "options" };

function renderActivePeriod(type) {
  const segment = activePerformanceSegment[type];
  const rows = publicPeriodPerformance[segment]?.[type] || [];
  const targetId = type === "weekly" ? "weeklyRows" : "monthlyRows";
  renderPerformanceRows(
    targetId,
    rows,
    type === "weekly" ? { day: "2-digit", month: "short", year: "numeric" } : { month: "short", year: "numeric" },
    "No " + (type === "weekly" ? "weekly" : "monthly") + " " + (segment === "options" ? "Options" : "Commodities") + " performance for this period."
  );
  document.querySelectorAll('[data-period-type="' + type + '"]').forEach(button => {
    button.classList.toggle("is-active", button.dataset.periodSegment === segment);
    button.setAttribute("aria-pressed", button.dataset.periodSegment === segment ? "true" : "false");
  });
}

function setupSegmentPeriodPerformance(payload) {
  publicPeriodPerformance = payload?.segments || publicPeriodPerformance;
  document.querySelectorAll("[data-period-type][data-period-segment]").forEach(button => {
    button.addEventListener("click", () => {
      const type = button.dataset.periodType;
      activePerformanceSegment[type] = button.dataset.periodSegment;
      renderActivePeriod(type);
    });
  });

  const weekSelect = document.getElementById("weeklyPeriodFilter");
  const fromInput = document.getElementById("weeklyFromDate");
  const toInput = document.getElementById("weeklyToDate");
  const applyWeekFilters = () => {
    const segment = activePerformanceSegment.weekly;
    const selectedWeek = weekSelect?.value || "all";
    const fromDate = fromInput?.value || "";
    const toDate = toInput?.value || "";
    let rows = (publicPeriodPerformance[segment]?.weekly || []).slice();
    if (selectedWeek !== "all") rows = rows.filter(row => row.period_start === selectedWeek);
    else {
      if (fromDate) rows = rows.filter(row => row.period_start >= fromDate);
      if (toDate) rows = rows.filter(row => row.period_start <= toDate);
    }
    renderPerformanceRows("weeklyRows", rows, { day: "2-digit", month: "short", year: "numeric" }, "No weekly " + segment + " performance for this selection.");
  };
  [weekSelect, fromInput, toInput].forEach(control => control?.addEventListener("change", applyWeekFilters));
  document.getElementById("weeklyFilterReset")?.addEventListener("click", () => {
    if (weekSelect) weekSelect.value = "all";
    if (fromInput) fromInput.value = "";
    if (toInput) toInput.value = "";
    applyWeekFilters();
  });

  if (weekSelect) {
    const weeks = [...new Set(["options", "commodities"].flatMap(key => (publicPeriodPerformance[key]?.weekly || []).map(row => row.period_start)))].sort().reverse();
    weekSelect.replaceChildren(new Option("All weeks", "all"));
    weeks.forEach(key => {
      const date = new Date(key + "T00:00:00");
      const end = new Date(date); end.setDate(end.getDate() + 6);
      weekSelect.add(new Option(date.toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"}) + " – " + end.toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"}), key));
    });
  }

  const monthSelect = document.getElementById("monthFilter");
  if (monthSelect) {
    const months = [...new Set(["options", "commodities"].flatMap(key => (publicPeriodPerformance[key]?.monthly || []).map(row => row.period_start)))].sort().reverse();
    monthSelect.replaceChildren(new Option("All months", "all"));
    months.forEach(key => monthSelect.add(new Option(new Date(key + "T00:00:00").toLocaleDateString("en-IN", {month:"long",year:"numeric"}), key)));
    monthSelect.addEventListener("change", () => {
      const segment = activePerformanceSegment.monthly;
      let rows = (publicPeriodPerformance[segment]?.monthly || []).slice();
      if (monthSelect.value !== "all") rows = rows.filter(row => row.period_start === monthSelect.value);
      renderPerformanceRows("monthlyRows", rows, {month:"short",year:"numeric"}, "No monthly " + segment + " performance for this selection.");
    });
  }
  renderActivePeriod("weekly");
  renderActivePeriod("monthly");
}

// Render weekly and monthly performance
function renderPerformanceRows(
  elementId,
  periodRows,
  dateOptions,
  emptyMessage
) {
  const tbody = document.getElementById(elementId);

  if (!tbody) return;

  tbody.replaceChildren();

  if (!periodRows.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.className = "empty";
    td.textContent = emptyMessage;

    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  periodRows.forEach(row => {
    const tr = document.createElement("tr");

    const values = [
      formatPeriodDate(row.period_start, dateOptions),
      Number(row.closed_trades || 0),
      Number(row.wins || 0),
      Number(row.losses || 0),
      Number(row.closed_trades || 0)
        ? Number(row.win_rate || 0).toFixed(1) + "%"
        : "—",
      formatINR(row.realized_pnl)
    ];

    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

// Load public performance from Supabase V2
async function loadPublicPerformance(client) {
  preparePublicPerformanceUI();

  fetch("https://profit-pulse-trader-backend.onrender.com/public/segment-pnl")
    .then(response => { if (!response.ok) throw new Error("Segment performance unavailable"); return response.json(); })
    .then(result => {
      const options = result.segments?.options || {};
      const commodities = result.segments?.commodities || {};
      const showRate = stats => stats.win_rate == null ? "—" : Number(stats.win_rate).toFixed(1) + "%";
      setText("heroOptionsPnl", formatINR(options.realized_pnl));
      setText("heroCommoditiesPnl", formatINR(commodities.realized_pnl));
      setText("heroOptionsWinRate", showRate(options));
      setText("heroCommoditiesWinRate", showRate(commodities));
      setText("publicOptionsClosed", Number(options.closed_trades || 0));
      setText("publicOptionsWinRate", showRate(options));
      setText("publicOptionsRecord", Number(options.wins || 0) + " / " + Number(options.losses || 0));
      setText("publicOptionsPnl", formatINR(options.realized_pnl));
      setText("publicCommoditiesClosed", Number(commodities.closed_trades || 0));
      setText("publicCommoditiesWinRate", showRate(commodities));
      setText("publicCommoditiesRecord", Number(commodities.wins || 0) + " / " + Number(commodities.losses || 0));
      setText("publicCommoditiesPnl", formatINR(commodities.realized_pnl));
    })
    .catch(error => {
      console.warn("Public segment performance:", error.message);
      ["heroOptionsPnl","heroCommoditiesPnl","heroOptionsWinRate","heroCommoditiesWinRate",
       "publicOptionsClosed","publicOptionsWinRate","publicOptionsRecord","publicOptionsPnl",
       "publicCommoditiesClosed","publicCommoditiesWinRate","publicCommoditiesRecord","publicCommoditiesPnl"]
        .forEach(id => setText(id, "—"));
    });

  const { data, error } = await client.rpc(
    "get_public_performance_v2"
  );

  if (error) {
    console.error("Public performance:", error.message);

    const monthly = document.getElementById("monthlyRows");

    if (monthly) {
      monthly.replaceChildren();

      const row = document.createElement("tr");
      const cell = document.createElement("td");

      cell.colSpan = 6;
      cell.className = "empty";
      cell.textContent =
        "Performance data is temporarily unavailable.";

      row.appendChild(cell);
      monthly.appendChild(row);
    }

    return;
  }

  const rows = data || [];

  const allTime = rows.find(
    row => row.period_type === "all_time"
  ) || {
    closed_trades: 0,
    wins: 0,
    losses: 0,
    win_rate: 0,
    realized_pnl: 0
  };

  const totalTrades = Number(allTime.closed_trades || 0);

  const accuracy = totalTrades
    ? Number(allTime.win_rate || 0).toFixed(1) + "%"
    : "—";

  ["pubTrades", "sTrades"].forEach(id =>
    setText(id, totalTrades)
  );

  ["pubWin", "sWin"].forEach(id =>
    setText(id, accuracy)
  );

  ["pubWins", "sWins"].forEach(id =>
    setText(id, Number(allTime.wins || 0))
  );

  ["pubLosses", "sLosses"].forEach(id =>
    setText(id, Number(allTime.losses || 0))
  );

  ["pubPnl", "sPnl"].forEach(id =>
    setText(id, formatINR(allTime.realized_pnl))
  );

  const periodResponse = await fetch("https://profit-pulse-trader-backend.onrender.com/public/period-performance");
  if (!periodResponse.ok) throw new Error("Segment period performance unavailable");
  const periodPayload = await periodResponse.json();
  setupSegmentPeriodPerformance(periodPayload);
}

// Shared accessible loading state for member and admin sign-in buttons.
function setLoginButtonLoading(button, loading) {
  if (!button) return;
  if (loading) {
    if (button.dataset.loginLoading === "true") return;
    button.dataset.loginOriginalLabel = button.textContent.trim() || "Login";
    button.dataset.loginLoading = "true";
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.classList.add("is-loading");
    button.innerHTML = '<span class="login-spinner" aria-hidden="true"></span><span>Signing in...</span>';
  } else {
    if (button.dataset.loginLoading !== "true") return;
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.classList.remove("is-loading");
    button.textContent = button.dataset.loginOriginalLabel || "Login";
    delete button.dataset.loginLoading;
    delete button.dataset.loginOriginalLabel;
  }
}

// ADMIN LOGIN
async function adminLogin(email, password, existingSession = null) {
  const loginButton = document.getElementById("adminLoginBtn");
  // A restored, already-authenticated session is not a password login.
  // Never show a fake "Signing in..." state during silent session restoration.
  if (!existingSession) {
    if (!String(email || "").trim() || !String(password || "")) {
      alert("Please enter both admin email and password.");
      document.getElementById("adminPassword")?.focus();
      return;
    }
    setLoginButtonLoading(loginButton, true);
  }
  try {
    const client = await loadSupabase();

    let data;
    if (existingSession) {
      data = { user: existingSession.user, session: existingSession };
    } else {
      const authResult = await client.auth.signInWithPassword({ email, password });
      if (authResult.error) throw authResult.error;
      data = authResult.data;
    }

    const { data: admin, error: adminError } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (adminError) throw adminError;

    if (!admin) {
      await client.auth.signOut();
      alert("Admin access denied.");
      return;
    }
    void recordWebsiteActivity("login", data.session?.access_token);


    document.getElementById("adminDashboard")
      ?.style.setProperty("display", "block");
    setAdminNavState(true);
    void Promise.allSettled([
      adminLoadCoupons(),
      adminLoadTrades(),
      adminLoadMembers(),
      adminLoadWebsiteActivity(),
      adminRefreshPaymentApplicationCounts()
    ]);
    if (window.adminPaymentCountTimer) window.clearInterval(window.adminPaymentCountTimer);
    window.adminPaymentCountTimer = window.setInterval(() => { if (document.getElementById("adminDashboard")?.style.display !== "none") adminRefreshPaymentApplicationCounts(); }, 30000);
    // Keep the admin trade management and complete journal fresh like the member journal.
    if (window.adminTradeRefreshTimer) window.clearInterval(window.adminTradeRefreshTimer);
    window.adminTradeRefreshTimer = window.setInterval(async () => {
      const dashboard = document.getElementById("adminDashboard");
      if (!dashboard || dashboard.style.display === "none" || document.hidden) return;
      try {
        await adminLoadTrades(window.adminTradeSegmentFilter || "all", true);
        const status = document.getElementById("adminTradeRefreshStatus");
        if (status) status.textContent = "Auto-refresh: ON · Updated " + new Date().toLocaleTimeString("en-IN");
      } catch (refreshError) {
        const status = document.getElementById("adminTradeRefreshStatus");
        if (status) status.textContent = "Auto-refresh: ON · Latest update unavailable";
        console.warn("Admin trade auto-refresh:", refreshError.message);
      }
    }, 10000);
    const adminNoticeHost = document.getElementById("adminDashboard");
    if (adminNoticeHost) void mountNotificationCentre(adminNoticeHost, data.session?.access_token, "admin");
    const memberNavButton = document.getElementById("loginOpen");
    if (memberNavButton && !document.getElementById("adminProfileNav")) {
      const profile = document.createElement("div");
      profile.id = "adminProfileNav";
      profile.className = "member-profile";
      profile.innerHTML = `<button type="button" class="profile-trigger" id="adminProfileTrigger" aria-expanded="false"><span class="profile-avatar">A</span><span>Admin Profile</span><span aria-hidden="true">⌄</span></button><div class="profile-dropdown" id="adminProfileDropdown"><button type="button" id="adminProfileMyAccount">My Account</button><button type="button" id="adminProfileLogout">Logout</button></div>`;
      memberNavButton.replaceWith(profile);
      const trigger = profile.querySelector("#adminProfileTrigger");
      const dropdown = profile.querySelector("#adminProfileDropdown");
      const closeAdminProfile = () => {
        dropdown.classList.remove("show");
        trigger.setAttribute("aria-expanded", "false");
      };
      trigger.addEventListener("click", event => {
        event.stopPropagation();
        const opening = !dropdown.classList.contains("show");
        dropdown.classList.toggle("show", opening);
        trigger.setAttribute("aria-expanded", String(opening));
      });
      document.addEventListener("click", event => {
        if (!profile.contains(event.target)) closeAdminProfile();
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeAdminProfile();
      });
      profile.querySelector("#adminProfileMyAccount").addEventListener("click", () => {
        closeAdminProfile();
        let accountModal = document.getElementById("adminAccountModal");
        if (!accountModal) {
          accountModal = document.createElement("div");
          accountModal.id = "adminAccountModal";
          accountModal.className = "modal";
          accountModal.innerHTML = `<section class="modal-box" role="dialog" aria-modal="true" aria-labelledby="adminAccountTitle">
            <button type="button" class="x" id="closeAdminAccountModal" aria-label="Close">×</button>
            <p class="eyebrow">PROFIT PULSE TRADER</p>
            <h2 id="adminAccountTitle">My Account</h2>
            <p class="muted">Administrator account details</p>
            <div class="admin-account-details">
              <p><span>Account type</span><strong>Administrator</strong></p>
              <p><span>Email address</span><strong id="adminAccountEmail">—</strong></p>
              <p><span>Account created</span><strong id="adminAccountCreated">—</strong></p>
              <p><span>Last sign-in</span><strong id="adminAccountLastSignIn">—</strong></p>
            </div>
          </section>`;
          document.body.appendChild(accountModal);
          const closeAccountModal = () => accountModal.classList.remove("show");
          accountModal.addEventListener("click", event => { if (event.target === accountModal) closeAccountModal(); });
          accountModal.querySelector("#closeAdminAccountModal").addEventListener("click", closeAccountModal);
          document.addEventListener("keydown", event => { if (event.key === "Escape") closeAccountModal(); });
        }
        const adminUser = data.user || {};
        const fmt = value => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Not available";
        accountModal.querySelector("#adminAccountEmail").textContent = adminUser.email || "Not available";
        accountModal.querySelector("#adminAccountCreated").textContent = fmt(adminUser.created_at);
        accountModal.querySelector("#adminAccountLastSignIn").textContent = fmt(adminUser.last_sign_in_at);
        accountModal.classList.add("show");
      });
      profile.querySelector("#adminProfileLogout").addEventListener("click", async () => {
        closeAdminProfile();
        const authClient = await loadSupabase();
        await authClient.auth.signOut();
        window.location.reload();
      });
    }

    document.getElementById("adminDashboard")
      ?.scrollIntoView({ behavior: "smooth" });

    document.getElementById("loginModal")
      ?.classList.remove("show");

  } catch (error) {
    alert(error.message || "Admin login failed.");
  } finally {
    if (!existingSession) setLoginButtonLoading(loginButton, false);
  }
}

// PREMIUM TRADE JOURNAL RENDERING
function formatJournalDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-IN");
}

function formatJournalNumber(value) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : String(value);
}

function renderPremiumTradeJournal(panel, trades, bookings = [], filter = "all") {
  const body = panel.querySelector("#premiumTradeRows");
  const count = panel.querySelector("#premiumTradeCount");
  if (!body) return;

  const journalWrap = panel.querySelector("#premiumJournal .table-wrap");
  if (journalWrap) {
    journalWrap.classList.add("premium-journal-scroll");
    journalWrap.setAttribute("tabindex", "0");
    journalWrap.setAttribute("aria-label", "Swipe horizontally to view more trade columns.");
  }

  // Build segment tabs from the trades the backend has authorized for this member.
  // Options-only and Commodities-only members therefore never see an unauthorized tab.
  let segmentTabs = panel.querySelector("#memberSegmentTabs");
  if (!segmentTabs) {
    segmentTabs = document.createElement("div");
    segmentTabs.id = "memberSegmentTabs";
    segmentTabs.className = "member-segment-tabs";
    segmentTabs.setAttribute("role", "tablist");
    segmentTabs.setAttribute("aria-label", "Trade journal segment");
    const tableWrap = panel.querySelector("#premiumJournal .table-wrap");
    if (tableWrap) tableWrap.parentNode.insertBefore(segmentTabs, tableWrap);
  }

  const allowedSegments = (() => {
    let stored = [];
    try {
      const value = JSON.parse(panel.dataset.allowedSegments || "[]");
      if (Array.isArray(value)) stored = value;
    } catch (_) {}
    // The active membership plan is the source of truth for the UI tabs.
    // Merge it with server-provided segments so older/stale access payloads
    // cannot hide Commodities from a valid combo member.
    const plan = String(panel.dataset.membershipPlan || "").trim().toLowerCase();
    const planSegments = /combo|both|all segments/.test(plan)
      ? ["Options", "Commodities"]
      : /commodit/.test(plan) ? ["Commodities"]
      : /option/.test(plan) ? ["Options"] : [];
    return [...new Set([...stored, ...planSegments])];
  })();
  const hasOptions = allowedSegments.some(segment => /option|fo|f&o/i.test(segment));
  const hasCommodities = allowedSegments.some(segment => /commodit|mcx/i.test(segment));
  const tabs = [{ label: "All Trades", filter: "all" }];
  if (hasOptions) tabs.push({ label: "Options", filter: "options" });
  // Keep both segment tabs visible even when a segment currently has zero trades.
  // The backend still enforces allowed_segments; this does not grant trade access.
  tabs.push({ label: "Commodities", filter: "commodities" });

  if (!document.getElementById("memberSegmentTabStyles")) {
    const style = document.createElement("style");
    style.id = "memberSegmentTabStyles";
    style.textContent = `
      .member-segment-tabs{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 16px}
      .member-segment-tab{border:1px solid rgba(210,170,90,.28);border-radius:999px;
        padding:10px 18px;background:rgba(20,31,46,.88);color:#cbd5e1;
        font:600 13px inherit;cursor:pointer;transition:.2s ease}
      .member-segment-tab[aria-selected="true"]{background:linear-gradient(135deg,#d6ad60,#9d7838);
        border-color:#e5bd6c;color:#101722;box-shadow:0 5px 18px rgba(210,170,90,.16)}
      .member-segment-tab:focus-visible{outline:2px solid #e5bd6c;outline-offset:3px}
      @media(max-width:520px){.member-segment-tab{flex:1;padding:10px 12px}}
    `;
    document.head.appendChild(style);
  }

  segmentTabs.replaceChildren();
  tabs.forEach(tab => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "member-segment-tab";
    button.textContent = tab.label;
    button.dataset.filter = tab.filter;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(filter === tab.filter));
    button.addEventListener("click", () => {
      panel.dataset.tradeFilter = tab.filter;
      renderPremiumTradeJournal(panel, trades, bookings, tab.filter);
    });
    segmentTabs.appendChild(button);
  });
  const bookingCounts = new Map();
  bookings.forEach(booking => {
    const id = String(booking.trade_id || "");
    if (id) bookingCounts.set(id, (bookingCounts.get(id) || 0) + 1);
  });

  const filtered = trades.filter(trade => {
    const status = String(trade.status || "").toLowerCase();
    const outcome = String(trade.outcome || "").toLowerCase();
    const hasBooking = (bookingCounts.get(String(trade.id || "")) || 0) > 0;
    const isClosed = status === "closed";

    if (filter === "closed") return isClosed;
    if (filter === "active") return !isClosed;
    if (filter === "wins") return isClosed && outcome === "win";
    if (filter === "losses") return isClosed && outcome === "loss";
    if (filter === "partial") return !isClosed && hasBooking;
    if (filter === "options") return /option|fo|f&o/.test(getTradeSegment(trade));
    if (filter === "commodities") return /commodit|mcx/.test(getTradeSegment(trade));
    return true;
  });

  body.replaceChildren();
  if (count) {
    const labels = {
      all: "All trades",
      closed: "Closed trades",
      active: "Active calls",
      wins: "Winning trades",
      losses: "Losing trades",
      partial: "Partially booked",
      options: "Options trades",
      commodities: "Commodity trades"
    };
    count.textContent = `${filtered.length} ${labels[filter] || "trades"} · ${trades.length} total`;
  }

  if (!filtered.length) {
    const existingMoreButton = panel.querySelector("#premiumJournalSeeMore");
    if (existingMoreButton) existingMoreButton.hidden = true;
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 18;
    cell.className = "empty";
    cell.textContent = filter === "commodities" && !hasCommodities
      ? "Commodities trade details are not included in your current membership plan."
      : "No trades match this filter.";
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  // Keep the member journal compact on mobile: render five rows first and
  // only add the remaining rows after an explicit See more tap.
  const expanded = panel.dataset.premiumJournalExpanded === "true";
  const journalLimit = expanded ? 100 : 5;
  const visibleTrades = filtered.slice(0, journalLimit);
  if (count && filtered.length > visibleTrades.length) {
    count.textContent += ` · showing latest ${visibleTrades.length} of ${filtered.length}`;
  }
  visibleTrades.forEach((trade, index) => {
    const row = document.createElement("tr");
    const values = [
      index + 1,
      formatJournalDate(trade.trade_date),
      [trade.instrument, trade.strike_price, trade.option_type, trade.segment === "Commodities" ? (trade.trade_direction || "BUY") : null]
        .filter(Boolean).join(" ") || "—",
      trade.segment || "—",
      trade.expiry_date ? formatJournalDate(trade.expiry_date) : "—",
      formatJournalNumber(trade.entry_price),
      formatJournalNumber(trade.target_1),
      formatJournalNumber(trade.target_2),
      formatJournalNumber(trade.target_3),
      formatJournalNumber(trade.stop_loss),
      formatJournalNumber(trade.made_high),
      formatJournalNumber(trade.exit_price),
      formatJournalNumber(trade.lots),
      formatJournalNumber(trade.quantity),
      formatINR(trade.pnl),
      trade.status || "—",
      trade.outcome || "—",
      String(trade.notes || "").trim().toLowerCase()
        .startsWith("created automatically from telegram")
        ? "—" : (trade.notes || "—")
    ];

    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    });
    body.appendChild(row);
  });

  // Keep the See more control outside the horizontally scrollable table.
  let moreButton = panel.querySelector("#premiumJournalSeeMore");
  const wrap = panel.querySelector("#premiumJournal .table-wrap");
  if (!moreButton) {
    moreButton = document.createElement("button");
    moreButton.type = "button";
    moreButton.id = "premiumJournalSeeMore";
    moreButton.className = "outline premium-journal-more";
  }
  if (wrap && moreButton.parentElement !== wrap.parentElement) {
    wrap.insertAdjacentElement("afterend", moreButton);
  }
  if (moreButton) {
    moreButton.hidden = filtered.length <= 5;
    moreButton.textContent = expanded ? "Show less" : `See more (${Math.max(0, filtered.length - 5)})`;
    moreButton.setAttribute("aria-expanded", String(expanded));
    moreButton.onclick = () => {
      panel.dataset.premiumJournalExpanded = expanded ? "false" : "true";
      renderPremiumTradeJournal(panel, trades, bookings, filter);
    };
  }
}
async function loadPremiumTradeJournal(panel, accessToken) {
  const body = panel.querySelector("#premiumTradeRows");

  if (body) {
    body.replaceChildren();

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 18;
    cell.className = "empty";
    cell.textContent = "Loading Premium Trade Journal...";

    row.appendChild(cell);
    body.appendChild(row);
  }

  const response = await fetch(
    "https://profit-pulse-trader-backend.onrender.com/member/trades?limit=100&offset=0",
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || `Trade Journal request failed (${response.status}).`
    );
  }

  renderPremiumTradeJournal(panel, result.trades || [], result.bookings || []);
}
// MEMBER DASHBOARD HELPERS
function isClosedTrade(trade) {
  return String(trade.status || "").toLowerCase() === "closed";
}

function getTradeDate(trade) {
  return new Date(
    trade.trade_date || trade.updated_at || trade.created_at || ""
  );
}

function getTradePnl(trade) {
  const value = Number(trade.pnl);
  return Number.isFinite(value) ? value : 0;
}

function getTradeSegment(trade) {
  return String(trade.segment || "").toLowerCase();
}

function getMonday(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

function renderMemberDashboard(panel, trades, bookings = []) {
  const closed = trades.filter(isClosedTrade);
  const active = trades.filter(trade => !isClosedTrade(trade));
  const wins = closed.filter(trade =>
    String(trade.outcome || "").toLowerCase() === "win"
  );
  const losses = closed.filter(trade =>
    String(trade.outcome || "").toLowerCase() === "loss"
  );

  const totalPnl = trades.reduce(
    (sum, trade) => sum + getTradePnl(trade), 0
  );

  const now = new Date();
  const monday = getMonday(now);

  const weeklyPnl = bookings
    .filter(booking => {
      const date = new Date(booking.created_at);
      return Number.isFinite(date.getTime()) && date >= monday && date <= now;
    })
    .reduce((sum, booking) => {
      const pnl = Number(booking.pnl);
      return sum + (Number.isFinite(pnl) ? pnl : 0);
    }, 0);

  const monthlyPnl = bookings
    .filter(booking => {
      const date = new Date(booking.created_at);
      return Number.isFinite(date.getTime()) &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();
    })
    .reduce((sum, booking) => {
      const pnl = Number(booking.pnl);
      return sum + (Number.isFinite(pnl) ? pnl : 0);
    }, 0);

  let segmentPnl = {};
  try { segmentPnl = JSON.parse(panel.dataset.segmentPnl || "{}"); } catch (_) {}
  const optionsPnl = Number.isFinite(Number(segmentPnl.Options))
    ? Number(segmentPnl.Options)
    : trades.filter(trade => /option|fo|f&o/.test(getTradeSegment(trade)))
        .reduce((sum, trade) => sum + getTradePnl(trade), 0);

  const commoditiesPnl = Number.isFinite(Number(segmentPnl.Commodities))
    ? Number(segmentPnl.Commodities)
    : trades.filter(trade => /commodit|mcx/.test(getTradeSegment(trade)))
        .reduce((sum, trade) => sum + getTradePnl(trade), 0);

  const winRate = closed.length
    ? (wins.length / closed.length * 100).toFixed(1) + "%"
    : "—";
  const segmentWinRate = segment => {
    let stats = {};
    try { stats = JSON.parse(panel.dataset.segmentStats || "{}"); } catch (_) {}
    const key = /option|fo|f&o/.test(segment) ? "Options" : "Commodities";
    const aggregate = stats[key];
    if (aggregate && Number.isFinite(Number(aggregate.closed))) {
      const won = Number(aggregate.wins) || 0;
      const lost = Number(aggregate.losses) || 0;
      const decisive = won + lost;
      return decisive
        ? (won / decisive * 100).toFixed(1) + "% (" + won + "/" + decisive + ")"
        : "— (0 decided trades)";
    }
    const segmentClosed = closed.filter(trade => /option|fo|f&o/.test(segment)
      ? /option|fo|f&o/.test(getTradeSegment(trade))
      : /commodit|mcx/.test(getTradeSegment(trade)));
    const segmentWins = segmentClosed.filter(trade => {
      const pnl = Number(trade.pnl);
      return Number.isFinite(pnl) && pnl > 0 ||
        (!Number.isFinite(pnl) || pnl === 0) && String(trade.outcome || "").toLowerCase() === "win";
    });
    const segmentLosses = segmentClosed.filter(trade => {
      const pnl = Number(trade.pnl);
      return Number.isFinite(pnl) && pnl < 0 ||
        (!Number.isFinite(pnl) || pnl === 0) && String(trade.outcome || "").toLowerCase() === "loss";
    });
    const decisive = segmentWins.length + segmentLosses.length;
    return decisive
      ? (segmentWins.length / decisive * 100).toFixed(1) + "% (" + segmentWins.length + "/" + decisive + ")"
      : "— (0 decided trades)";
  };
  const optionsWinRate = segmentWinRate("options");
  const commoditiesWinRate = segmentWinRate("commodities");
  let segmentStats = {};
  try { segmentStats = JSON.parse(panel.dataset.segmentStats || "{}"); } catch (_) {}
  const optionsBreakeven = Number(segmentStats.Options?.breakeven) || 0;
  const commoditiesBreakeven = Number(segmentStats.Commodities?.breakeven) || 0;

  const partialCount = active.filter(trade =>
    bookings.some(booking =>
      String(booking.trade_id) === String(trade.id)
    )
  ).length;

  // Add dashboard-card styling without requiring a separate CSS edit.
  if (!document.getElementById("memberMetricCardStyles")) {
    const style = document.createElement("style");
    style.id = "memberMetricCardStyles";
    style.textContent = `
      .member-metric-card {
        width: 100%; min-width: 0; text-align: left; cursor: pointer;
        font: inherit; color: inherit; border: 1px solid rgba(210,170,90,.25);
        border-radius: 14px; padding: 20px;
        background: linear-gradient(145deg,#1b293b,#101722);
        transition: .2s ease;
      }
      .member-metric-card:hover, .member-metric-card.selected {
        border-color: #e5bd6c; transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(210,170,90,.15);
      }
      .member-metric-card small { display:block; color:#aab8ca; margin-bottom:12px; }
      .member-metric-card b { display:block; color:#f5d58c; font-size:23px; overflow-wrap:anywhere; }
      .member-metric-card:focus-visible { outline:2px solid #e5bd6c; outline-offset:3px; }
    `;
    document.head.appendChild(style);
  }

  const segmentClosedCount = segment => closed.filter(trade =>
    /option|fo|f&o/.test(segment)
      ? /option|fo|f&o/.test(getTradeSegment(trade))
      : /commodit|mcx/.test(getTradeSegment(trade))
  ).length;
  const optionsClosed = segmentClosedCount("options");
  const commoditiesClosed = segmentClosedCount("commodities");
  const segmentBookingPnl = (segment, predicate) => bookings.reduce((sum, booking) => {
    const trade = trades.find(item => String(item.id) === String(booking.trade_id));
    if (!trade) return sum;
    const tradeSegment = getTradeSegment(trade);
    const matches = /option|fo|f&o/.test(segment)
      ? /option|fo|f&o/.test(tradeSegment)
      : /commodit|mcx/.test(tradeSegment);
    const pnl = Number(booking.pnl);
    return matches && predicate(booking) && Number.isFinite(pnl) ? sum + pnl : sum;
  }, 0);
  const optionsWeeklyPnl = segmentBookingPnl("options", booking => {
    const date = new Date(booking.created_at);
    return Number.isFinite(date.getTime()) && date >= monday && date <= now;
  });
  const commoditiesWeeklyPnl = segmentBookingPnl("commodities", booking => {
    const date = new Date(booking.created_at);
    return Number.isFinite(date.getTime()) && date >= monday && date <= now;
  });
  const optionsMonthlyPnl = segmentBookingPnl("options", booking => {
    const date = new Date(booking.created_at);
    return Number.isFinite(date.getTime()) && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });
  const commoditiesMonthlyPnl = segmentBookingPnl("commodities", booking => {
    const date = new Date(booking.created_at);
    return Number.isFinite(date.getTime()) && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });

  const metrics = [
    ["Options Closed Trades", optionsClosed, "options"],
    ["Commodities Closed Trades", commoditiesClosed, "commodities"],
    ["Options Win Rate", optionsWinRate, "options"],
    ["Commodities Win Rate", commoditiesWinRate, "commodities"],
    ["Options P&L", formatINR(optionsPnl), "options"],
    ["Commodities P&L", formatINR(commoditiesPnl), "commodities"],
    ["Options Breakeven / Cost Booked", optionsBreakeven, "options"],
    ["Commodities Breakeven / Cost Booked", commoditiesBreakeven, "commodities"],
    ["Options Weekly P&L", formatINR(optionsWeeklyPnl), "options"],
    ["Commodities Weekly P&L", formatINR(commoditiesWeeklyPnl), "commodities"],
    ["Options Monthly P&L", formatINR(optionsMonthlyPnl), "options"],
    ["Commodities Monthly P&L", formatINR(commoditiesMonthlyPnl), "commodities"],
    ["Active Calls", active.length, "active"],
    ["Partially Booked", partialCount, "partial"]
  ];

  const grid = panel.querySelector("#memberMetrics");
  if (!grid) return;
  grid.replaceChildren();

  metrics.forEach(([label, value, filter]) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "member-metric-card";
    card.innerHTML = "<small></small><b></b>";
    card.querySelector("small").textContent = label;
    card.querySelector("b").textContent = String(value);

    card.addEventListener("click", () => {
      panel.dataset.tradeFilter = filter;
      renderPremiumTradeJournal(panel, trades, bookings, filter);
      grid.querySelectorAll(".member-metric-card")
        .forEach(item => item.classList.toggle("selected", item === card));
      panel.querySelector("#premiumJournal")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    grid.appendChild(card);
  });

  const note = panel.querySelector("#memberTradeCount");
  if (note) {
    note.textContent =
      `${trades.length} trades loaded · ${active.length} active · ${closed.length} closed · ${partialCount} partially booked`;
  }
}
// LOAD THE FIRST JOURNAL PAGE IMMEDIATELY; FETCH OLDER PAGES IN THE BACKGROUND.
async function loadMemberTrades(accessToken) {
  const pageSize = 100;
  const maxTrades = 10000;
  const endpoint = "https://profit-pulse-trader-backend.onrender.com/member/trades";
  const fetchPage = async offset => {
    const response = await fetch(
      `${endpoint}?limit=${pageSize}&offset=${offset}`,
      { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.message || `Trade Journal request failed (${response.status}).`);
    }
    return result;
  };

  const firstResult = await fetchPage(0);
  const trades = firstResult.trades || [];
  const bookings = firstResult.bookings || [];
  const reportedTotal = Number(firstResult.pagination?.total);
  const total = Number.isFinite(reportedTotal)
    ? Math.min(Math.max(reportedTotal, trades.length), maxTrades)
    : trades.length;

  return {
    trades,
    bookings,
    total,
    loadRemaining: async onProgress => {
      const tradeMap = new Map(trades.map(item => [String(item.id), item]));
      const bookingMap = new Map(bookings.map(item => [String(item.id), item]));
      // Two requests at a time keeps mobile networks and low-memory devices responsive.
      for (let offset = pageSize; offset < total; offset += pageSize * 2) {
        const offsets = [offset, offset + pageSize].filter(value => value < total);
        const pages = await Promise.all(offsets.map(fetchPage));
        pages.forEach(page => {
          (page.trades || []).forEach(item => tradeMap.set(String(item.id), item));
          (page.bookings || []).forEach(item => {
            const key = String(item.id || `${item.trade_id || ""}|${item.created_at || ""}`);
            bookingMap.set(key, item);
          });
        });
        if (typeof onProgress === "function") {
          onProgress({
            trades: [...tradeMap.values()],
            bookings: [...bookingMap.values()],
            loaded: tradeMap.size,
            total
          });
        }
        // Yield between batches so scrolling, taps and painting remain responsive.
        await new Promise(resolve => window.setTimeout(resolve, 0));
      }
      return { trades: [...tradeMap.values()], bookings: [...bookingMap.values()] };
    }
  };
}

// Member-only live trade refresh: update the journal without reloading the page.
let memberTradeRefreshTimer = null;
let memberTradeRefreshInFlight = false;

async function refreshMemberTradeUpdates(panel, accessToken) {
  if (!panel?.isConnected || document.hidden || memberTradeRefreshInFlight) return;
  memberTradeRefreshInFlight = true;
  try {
    const response = await fetch(
      "https://profit-pulse-trader-backend.onrender.com/member/trades?limit=100&offset=0",
      { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        window.clearInterval(memberTradeRefreshTimer);
        memberTradeRefreshTimer = null;
      }
      throw new Error(result.message || `Trade refresh failed (${response.status}).`);
    }

    const latestTrades = result.trades || [];
    const latestBookings = result.bookings || [];
    const refreshSignature = JSON.stringify({ trades: latestTrades, bookings: latestBookings });
    if (panel._memberLastRefreshSignature === refreshSignature) {
      const unchangedStatus = panel.querySelector("#memberAutoRefreshStatus");
      if (unchangedStatus) unchangedStatus.textContent = "Auto-refresh: ON · Updated " +
        new Date().toLocaleTimeString("en-IN");
      return;
    }
    panel._memberLastRefreshSignature = refreshSignature;
    const oldTrades = panel._memberTrades || [];
    const oldBookings = panel._memberBookings || [];
    const tradeMap = new Map(oldTrades.map(trade => [String(trade.id), trade]));
    latestTrades.forEach(trade => tradeMap.set(String(trade.id), {
      ...(tradeMap.get(String(trade.id)) || {}),
      ...trade
    }));
    const latestIds = new Set(latestTrades.map(trade => String(trade.id)));
    const mergedTrades = [
      ...latestTrades.map(trade => tradeMap.get(String(trade.id))),
      ...oldTrades.filter(trade => !latestIds.has(String(trade.id)))
    ];

    const bookingKey = booking => String(booking.id || `${booking.trade_id || ""}|${booking.created_at || ""}`);
    const bookingMap = new Map(oldBookings.map(booking => [bookingKey(booking), booking]));
    latestBookings.forEach(booking => bookingMap.set(bookingKey(booking), {
      ...(bookingMap.get(bookingKey(booking)) || {}),
      ...booking
    }));

    panel._memberTrades = mergedTrades;
    panel._memberBookings = [...bookingMap.values()];
    renderMemberDashboard(panel, panel._memberTrades, panel._memberBookings);
    renderPremiumTradeJournal(
      panel,
      panel._memberTrades,
      panel._memberBookings,
      panel.dataset.tradeFilter || "all"
    );
    const status = panel.querySelector("#memberAutoRefreshStatus");
    if (status) status.textContent = "Auto-refresh: ON · Updated " +
      new Date().toLocaleTimeString("en-IN");
  } catch (error) {
    console.warn("Member auto-refresh:", error.message);
    const status = panel.querySelector("#memberAutoRefreshStatus");
    if (status) status.textContent = "Auto-refresh: ON · Latest update unavailable";
  } finally {
    memberTradeRefreshInFlight = false;
  }
}

function startMemberTradeAutoRefresh(panel, accessToken) {
  window.clearInterval(memberTradeRefreshTimer);
  const runRefresh = () => {
    if (!document.hidden) refreshMemberTradeUpdates(panel, accessToken);
  };
  // Preserve the 10-second live update requirement, but avoid background polling.
  memberTradeRefreshTimer = window.setInterval(runRefresh, 10000);
  const status = panel.querySelector("#memberAutoRefreshStatus");
  if (status) status.textContent = "Auto-refresh: ON · Every 10 seconds";
  if (!panel._memberVisibilityHandler) {
    panel._memberVisibilityHandler = () => {
      if (!document.hidden && panel.isConnected) runRefresh();
    };
    document.addEventListener("visibilitychange", panel._memberVisibilityHandler);
  }
}

// MEMBER SIGN UP — creates an authentication account only; it never grants premium access.
async function memberSignUp(event) {
  event?.preventDefault();
  const form = document.getElementById("memberSignupForm");
  const button = document.getElementById("memberSignupBtn");
  const message = document.getElementById("memberSignupMessage");
  if (!form || !button) return;
  const fullName = document.getElementById("signupFullName")?.value.trim() || "";
  const email = document.getElementById("signupEmail")?.value.trim().toLowerCase() || "";
  const whatsapp = document.getElementById("signupWhatsApp")?.value.trim() || "";
  const telegram = document.getElementById("signupTelegram")?.value.trim().replace(/^@/, "") || "";
  const password = document.getElementById("signupPassword")?.value || "";
  const confirm = document.getElementById("signupConfirmPassword")?.value || "";
  if (password.length < 8) { if (message) message.textContent = "Password must contain at least 8 characters."; return; }
  if (password !== confirm) { if (message) message.textContent = "Passwords do not match."; return; }
  if (!/^[+()\d\s-]{8,20}$/.test(whatsapp)) { if (message) message.textContent = "Enter a valid WhatsApp number."; return; }
  button.disabled = true;
  button.textContent = "Creating account…";
  if (message) message.textContent = "Please wait while your account is created.";
  try {
    const client = await loadSupabase();
    const { data, error } = await client.auth.signUp({
      email, password,
      options: {
        data: { full_name: fullName, whatsapp, telegram_username: telegram },
        // Return confirmed users to this GitHub Pages project URL, not the domain root.
        emailRedirectTo: window.location.origin + window.location.pathname
      }
    });
    if (error) throw error;
    form.reset();
    const loginEmail = document.getElementById("memberEmail");
    if (loginEmail) loginEmail.value = email;
    if (message) message.textContent = data?.session
      ? "Account created successfully. You can now log in and choose a membership plan. Premium access starts only after payment verification and admin approval."
      : "Account created. Check your email for the Supabase confirmation link, then return here to log in and choose a membership plan. Premium access requires payment verification and admin approval.";
    document.getElementById("memberLoginTab")?.click();
  } catch (error) {
    if (message) message.textContent = error.message || "Could not create your account. Please try again.";
  } finally {
    button.disabled = false;
    button.textContent = "Create Account";
  }
}

// MEMBER GOOGLE AUTH — Supabase handles the Google OAuth redirect and session.
async function memberGoogleAuth(button) {
  if (!button || button.disabled) return;
  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = "Connecting to Google…";
  try {
    const client = await loadSupabase();
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { prompt: "select_account" }
      }
    });
    if (error) throw error;
  } catch (error) {
    console.error("Google sign-in:", error);
    alert(error.message || "Google sign-in could not be started. Please try again.");
    button.disabled = false;
    button.textContent = originalText;
  }
}

// MEMBER LOGIN

async function enableProfitPulsePush(accessToken, button) {
  const base = "https://profit-pulse-trader-backend.onrender.com";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    throw new Error("This browser does not support mobile push notifications. Try Chrome on Android.");
  }
  if (!window.isSecureContext) throw new Error("Mobile notifications require the secure HTTPS website.");
  button.disabled = true;
  const original = button.textContent;
  button.textContent = "Enabling…";
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error("Notification permission was not allowed. Enable it in browser site settings.");
    const keyResponse = await fetch(base + "/push/public-key");
    const keyData = await keyResponse.json().catch(() => ({}));
    if (!keyResponse.ok || !keyData.publicKey) throw new Error(keyData.message || "Push service is not configured yet.");
    const registration = await navigator.serviceWorker.register("/profit-pulse-trader/sw.js", { scope: "/profit-pulse-trader/" });
    await navigator.serviceWorker.ready;
    const decodeKey = value => {
      const padding = "=".repeat((4 - value.length % 4) % 4);
      const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
      return Uint8Array.from(raw, char => char.charCodeAt(0));
    };
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(keyData.publicKey)
      });
    }
    const response = await fetch(base + "/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
      body: JSON.stringify({ subscription: subscription.toJSON() })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || "Unable to save this device.");
    button.textContent = "Mobile Notifications Enabled ✓";
    button.classList.add("push-enabled");
    return true;
  } finally {
    button.disabled = false;
    if (!button.classList.contains("push-enabled")) button.textContent = original;
  }
}

async function mountNotificationCentre(host, accessToken, audience = "member") {
  if (!host || host.querySelector("[data-notification-centre]")) return;
  const base = "https://profit-pulse-trader-backend.onrender.com";
  const section = document.createElement("section");
  section.dataset.notificationCentre = "true";
  section.className = "member-payment-history";
  section.style.cssText = "margin:16px 0;padding:16px;border:1px solid var(--border-color,#333);border-radius:12px;";
  section.innerHTML = '<div class="panel-head"><div><p class="eyebrow">UPDATES</p><h3>Notifications <span data-notification-count class="pill">0</span></h3></div><div class="notification-actions"><button type="button" class="btn push-enable-btn" data-enable-mobile-push>Enable Mobile Notifications</button><button type="button" class="btn" data-notification-mark-all>Mark All Read</button><button type="button" class="btn notification-see-all" data-notification-toggle aria-expanded="false">See all</button><button type="button" class="btn" data-test-mobile-push>Send Test Push</button><button type="button" class="btn" data-notification-refresh>Refresh</button></div></div><p class="muted push-help">Allow once to receive trade alerts on this device, even when the website is closed.</p><div data-notification-list><p class="muted">Loading notifications…</p></div>';
  if (audience === "member" && host.id === "live") {
    const heading = host.querySelector(".section-title");
    if (heading) heading.insertAdjacentElement("afterend", section);
    else host.prepend(section);
  } else {
    host.prepend(section);
  }
  const endpoint = audience === "admin" ? "/admin/notifications" : "/member/notifications";
  const readEndpoint = audience === "admin" ? "/admin/notifications/read" : "/member/notifications/read";
  const list = section.querySelector("[data-notification-list]");
  const count = section.querySelector("[data-notification-count]");
  const toggleButton = section.querySelector("[data-notification-toggle]");
  let notificationsExpanded = false;
  const updateNotificationView = () => {
    list.classList.toggle("is-expanded", notificationsExpanded);
    if (toggleButton) {
      toggleButton.textContent = notificationsExpanded ? "Show less" : "See all";
      toggleButton.setAttribute("aria-expanded", String(notificationsExpanded));
    }
  };
  async function load() {
    try {
      const response = await fetch(base + endpoint, { headers: { Authorization: "Bearer " + accessToken } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Unable to load notifications.");
      const rows = result.notifications || [];
      const unreadCount = Number(result.unread_count || 0);
      count.textContent = String(unreadCount) + " unread";
      const markAllButton = section.querySelector("[data-notification-mark-all]");
      if (markAllButton) {
        markAllButton.disabled = unreadCount === 0;
        markAllButton.textContent = unreadCount ? "Mark All Read (" + unreadCount + ")" : "All Read";
      }
      list.replaceChildren();
      if (!rows.length) { const p = document.createElement("p"); p.className = "muted"; p.textContent = "No notifications yet."; list.appendChild(p); return; }
      rows.forEach(item => {
        const card = document.createElement("article");
        card.className = "notification-item";
        card.style.cssText = "padding:12px 0;border-top:1px solid var(--border-color,#333);";
        const heading = document.createElement("strong"); heading.textContent = item.title || "Update";
        const message = document.createElement("p"); message.className = "muted"; message.style.margin = "6px 0"; message.textContent = item.message || "";
        const meta = document.createElement("small"); meta.className = "muted"; meta.textContent = new Date(item.created_at).toLocaleString("en-IN");
        card.append(heading, message, meta);
        if (!item.read_at) {
          const button = document.createElement("button"); button.type = "button"; button.className = "btn"; button.textContent = "Mark read"; button.style.marginLeft = "10px";
          button.addEventListener("click", async () => { await fetch(base + readEndpoint, { method:"POST", headers:{"Content-Type":"application/json",Authorization:"Bearer "+accessToken}, body:JSON.stringify({ids:[item.id]}) }); await load(); });
          card.appendChild(button);
        }
        list.appendChild(card);
      });
      updateNotificationView();
      if (toggleButton) toggleButton.hidden = rows.length <= 2;
    } catch (error) { list.textContent = error.message || "Notifications unavailable."; }
  }
  toggleButton?.addEventListener("click", () => {
    notificationsExpanded = !notificationsExpanded;
    updateNotificationView();
  });
  section.querySelector("[data-notification-refresh]").addEventListener("click", load);
  section.querySelector("[data-notification-mark-all]").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Marking…";
    try {
      const response = await fetch(base + readEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({})
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Unable to mark notifications as read.");
      await load();
    } catch (error) {
      button.disabled = false;
      button.textContent = originalText;
      alert(error.message || "Unable to mark notifications as read.");
    }
  });
  const pushButton = section.querySelector("[data-enable-mobile-push]");
  pushButton.addEventListener("click", async () => {
    try { await enableProfitPulsePush(accessToken, pushButton); }
    catch (error) { alert(error.message || "Unable to enable mobile notifications."); }
  });
  const testPushButton = section.querySelector("[data-test-mobile-push]");
  testPushButton.addEventListener("click", async () => {
    testPushButton.disabled = true;
    const originalText = testPushButton.textContent;
    testPushButton.textContent = "Sending test…";
    try {
      const response = await fetch(base + "/push/test", {
        method: "POST",
        headers: { Authorization: "Bearer " + accessToken }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Test push failed.");
      alert("Test push request accepted. Check your phone's notification shade.");
    } catch (error) {
      alert(error.message || "Unable to send test push.");
    } finally {
      testPushButton.disabled = false;
      testPushButton.textContent = originalText;
    }
  });
  if ("Notification" in window && Notification.permission === "granted" && "serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistration("/profit-pulse-trader/").then(async registration => {
      if (registration && await registration.pushManager.getSubscription()) {
        pushButton.textContent = "Mobile Notifications Enabled ✓";
        pushButton.classList.add("push-enabled");
      }
    }).catch(() => {});
  }
  await load();
  // Auto-refresh every 10 seconds while visible, and immediately when the app returns.
  const refreshOnReturn = () => { if (!document.hidden && section.isConnected) load(); };
  const timer = window.setInterval(() => {
    if (!section.isConnected) {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshOnReturn);
    } else if (!document.hidden) load();
  }, 10000);
  document.addEventListener('visibilitychange', refreshOnReturn);
}

async function memberLogin(existingSession = null, silent = false) {
  const loginButton = silent ? null : document.getElementById("memberLoginBtn");
  setLoginButtonLoading(loginButton, true);
  try {
    const email = $("#memberEmail")?.value.trim();
    const password = $("#memberPassword")?.value;

    if (!existingSession && (!email || !password)) {
      if (!silent) alert("Enter your email and password.");
      return;
    }

    const client = await loadSupabase();
    let session = existingSession;

    if (!session) {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password
      });
      if (error) throw error;
      session = data.session;
    }

    const accessToken = session?.access_token;

    if (!accessToken) {
      throw new Error("Login session token not found.");
    }

    const response = await fetch(
      "https://profit-pulse-trader-backend.onrender.com/member/access",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.message || "Subscription verification failed."
      );
    }

    if (!result.active) {
      const liveSection = document.getElementById("live");
      if (!liveSection) throw new Error("Member area not found.");
      liveSection.querySelectorAll("[data-premium-member-panel], [data-free-member-panel]").forEach(el => el.remove());
      const freePanel = document.createElement("div");
      freePanel.className = "panel";
      freePanel.dataset.freeMemberPanel = "true";
      freePanel.style.marginTop = "16px";
      freePanel.innerHTML = '<div class="panel-head"><div><p class="eyebrow">MEMBER ACCOUNT</p><h3>Welcome to Profit Pulse Trader</h3><p class="muted">Your account is active. Premium trade access is not currently enabled.</p></div><span class="pill">FREE ACCOUNT</span></div><div class="member-account-details" style="margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.12)"><p class="eyebrow">YOUR ACCOUNT DETAILS</p><p><strong>Logged-in email:</strong> <span data-account-email></span></p><p><strong>Account status:</strong> <span>Signed in</span></p><p><strong>Membership:</strong> <span>Free account · No premium plan active</span></p></div>';
      const emailNode = freePanel.querySelector("[data-account-email]");
      if (emailNode) emailNode.textContent = session.user?.email || "Email unavailable";
      const accountName = session.user?.user_metadata?.full_name;
      if (accountName) freePanel.querySelector("h3").textContent = "Welcome, " + accountName;
      liveSection.prepend(freePanel);
      document.getElementById("memberModal")?.classList.remove("show");
      setAdminNavState(true);

      // Free accounts also need a visible account menu after session restore.
      const memberLoginButton = document.getElementById("loginOpen");
      if (memberLoginButton && !document.getElementById("memberProfile")) {
        const profile = document.createElement("div");
        profile.className = "member-profile";
        profile.id = "memberProfile";
        profile.innerHTML = `
          <button type="button" class="profile-trigger" id="profileTrigger" aria-expanded="false">
            <span class="profile-avatar">${(session.user?.user_metadata?.full_name || session.user?.email || "P").trim().charAt(0).toUpperCase()}</span><span>My Account</span><span aria-hidden="true">⌄</span>
          </button>
          <div class="profile-dropdown" id="profileDropdown">
            <button type="button" data-profile-action="account">My Account</button>
            <button type="button" data-profile-action="logout">Logout</button>
          </div>`;
        memberLoginButton.replaceWith(profile);
        const trigger = profile.querySelector("#profileTrigger");
        const dropdown = profile.querySelector("#profileDropdown");
        trigger.addEventListener("click", event => {
          event.stopPropagation();
          const open = dropdown.classList.toggle("show");
          trigger.setAttribute("aria-expanded", String(open));
        });
        document.addEventListener("click", event => {
          if (!profile.contains(event.target)) {
            dropdown.classList.remove("show");
            trigger.setAttribute("aria-expanded", "false");
          }
        });
        profile.querySelector('[data-profile-action="account"]')?.addEventListener("click", () => {
          dropdown.classList.remove("show");
          trigger.setAttribute("aria-expanded", "false");
          const accountCard = liveSection.querySelector("[data-free-member-panel]");
          accountCard?.scrollIntoView({ behavior: "smooth", block: "center" });
          if (accountCard) {
            accountCard.classList.add("account-card-highlight");
            window.setTimeout(() => accountCard.classList.remove("account-card-highlight"), 1800);
          }
        });
        profile.querySelector('[data-profile-action="logout"]')?.addEventListener("click", async () => {
          const { error } = await client.auth.signOut();
          if (error) { alert(error.message); return; }
          window.location.reload();
        });
      }

      if (!silent) liveSection.scrollIntoView({ behavior: "smooth", block: "start" });
      void recordWebsiteActivity("login", accessToken);
      void mountNotificationCentre(liveSection, accessToken, "member");
      if (!silent) alert("Login successful. Your account notifications are available below.");
      return;
    }
    void recordWebsiteActivity("login", accessToken);


    const membership = result.membership || {};
    setAdminNavState(true);
    const liveSection = document.getElementById("live");

    if (!liveSection) {
      throw new Error("Member area not found.");
    }

    liveSection.querySelector(".locked")?.remove();
    liveSection.querySelector(".preview-table")?.remove();

    liveSection.querySelectorAll("[data-premium-member-panel]")
      .forEach(el => el.remove());

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.dataset.premiumMemberPanel = "true";
    panel.id = "memberAccount";
    panel.dataset.allowedSegments = JSON.stringify(
      Array.isArray(result.allowed_segments) ? result.allowed_segments : []
    );
    panel.dataset.segmentPnl = JSON.stringify(result.segment_pnl || {});
    panel.dataset.segmentStats = JSON.stringify(result.segment_stats || {});
    panel.dataset.membershipPlan = String(result.membership?.plan || "");
    panel.style.marginTop = "16px";

    panel.innerHTML = `
      <div class="panel-head">
        <div>
          <p class="eyebrow">PREMIUM MEMBER ACCOUNT</p>
          <h3>Welcome to Profit Pulse Trader</h3>
          <p class="muted" id="memberAccountEmail" style="margin:6px 0 0;">Signed in account</p>
        </div>
        <span class="pill gold">ACTIVE</span>
      </div>

      <div class="stats">
        <article>
          <small>Membership Plan</small>
          <b id="memberPlan">—</b>
        </article>
        <article>
          <small>Billing Period</small>
          <b id="memberPeriod">—</b>
        </article>
        <article>
          <small>Membership Status</small>
          <b class="green">Active</b>
        </article>
        <article>
          <small>Valid Until</small>
          <b id="memberExpiry">—</b>
        </article>
      </div>

      <section class="member-payment-history" style="margin-top:24px;">
        <div class="panel-head">
          <div>
            <p class="eyebrow">TELEGRAM MEMBERSHIP ACCESS</p>
            <h3>Link Your Telegram Account</h3>
            <p class="muted">Link the Telegram account you use to join Profit Pulse Trader channels. Your plan controls which channel invites you receive.</p>
          </div>
        </div>
        <p class="muted" id="memberTelegramStatus" aria-live="polite">Checking Telegram link…</p>
        <button type="button" class="btn" id="memberTelegramLinkBtn">Link Telegram Account</button>
      </section>

      <section class="member-payment-history" style="margin-top:24px;">
        <div class="panel-head">
          <div>
            <p class="eyebrow">PAYMENT RECORDS</p>
            <h3>My Membership Applications</h3>
            <p class="muted">Track submitted payment applications and their review status.</p>
          </div>
        </div>
        <div id="memberPaymentApplications" class="member-payment-list">
          <p class="muted">Loading payment history…</p>
        </div>
      </section>

      <div class="panel-head" style="margin-top:28px;">
        <div>
          <p class="eyebrow">PERFORMANCE OVERVIEW</p>
          <h3>Your Trading Dashboard</h3>
          <p class="muted" id="memberTradeCount">
            Loading performance...
          </p>
        </div>
      </div>

      <div class="stats member-metrics" id="memberMetrics">
        <article>
          <small>Loading dashboard...</small>
          <b>—</b>
        </article>
      </div>

      <p class="muted" style="margin-top:12px;">
  Overall realized P&L includes partial bookings on active calls.
  Weekly and monthly P&L are calculated from actual booking dates.
</p>

      <div id="premiumJournal" style="margin-top:32px;">
        <div class="panel-head">
          <div>
            <p class="eyebrow">LIVE CALLS & FULL TRADE JOURNAL</p>
            <h3>Premium Trade Journal</h3>
            <p class="muted" id="premiumTradeCount">
              Loading trades...
            </p>
            <p class="muted" id="memberAutoRefreshStatus" aria-live="polite" style="margin-top:8px;">
              Auto-refresh: ON · Every 10 seconds
            </p>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SR NO.</th>
                <th>TRADE DATE</th>
                <th>TRADE</th>
                <th>SEGMENT</th>
                <th>EXPIRY</th>
                <th>ENTRY</th>
                <th>TGT 1</th>
                <th>TGT 2</th>
                <th>TGT 3</th>
                <th>SL</th>
                <th>MADE HIGH</th>
                <th>EXIT PRICE</th>
                <th>LOTS</th>
                <th>QTY</th>
                <th>PROFIT/LOSS</th>
                <th>STATUS</th>
                <th>OUTCOME</th>
                <th>NOTES</th>
              </tr>
            </thead>

            <tbody id="premiumTradeRows">
              <tr>
                <td colspan="18" class="empty">
                  Loading Premium Trade Journal...
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    liveSection.appendChild(panel);
    // Hide the public plan-promotion bar while an active premium account is signed in.
    document.body.classList.add("has-active-premium-membership");
    document.getElementById("memberModal")?.classList.remove("show");
    liveSection.scrollIntoView({ behavior: "smooth", block: "start" });
    void mountNotificationCentre(liveSection, accessToken, "member");

    const telegramStatus = panel.querySelector("#memberTelegramStatus");
    const telegramButton = panel.querySelector("#memberTelegramLinkBtn");
    const telegramApiBase = "https://profit-pulse-trader-backend.onrender.com";
    try {
      const statusResponse = await fetch(telegramApiBase + "/member/telegram-status", {
        headers: { Authorization: "Bearer " + accessToken }
      });
      const statusResult = await statusResponse.json().catch(() => ({}));
      if (!statusResponse.ok) throw new Error(statusResult.message || "Unable to check Telegram status.");
      if (statusResult.linked) {
        telegramStatus.textContent = "Telegram account linked" + (statusResult.username ? " · @" + statusResult.username : "") + ". This account stays linked across renewals. Contact support if you need to change it.";
        telegramButton.hidden = true;
        telegramButton.disabled = true;
      } else {
        telegramStatus.textContent = "Not linked yet. Link your Telegram account once to receive private channel invites.";
        telegramButton.hidden = false;
        telegramButton.textContent = "Link Telegram Account";
      }
    } catch (telegramStatusError) {
      telegramStatus.textContent = telegramStatusError.message || "Telegram status unavailable.";
    }
    telegramButton.addEventListener("click", async () => {
      telegramButton.disabled = true;
      telegramStatus.textContent = "Creating secure Telegram link…";
      try {
        const linkResponse = await fetch(telegramApiBase + "/member/telegram-link", {
          method: "POST",
          headers: { Authorization: "Bearer " + accessToken }
        });
        const linkResult = await linkResponse.json().catch(() => ({}));
        if (!linkResponse.ok || !linkResult.start_url) throw new Error(linkResult.message || "Unable to create Telegram link.");
        telegramStatus.textContent = "Link generated. Telegram will open; press START in the bot within 15 minutes.";
        window.location.href = linkResult.start_url;
      } catch (linkError) {
        telegramStatus.textContent = linkError.message || "Unable to create Telegram link.";
        telegramButton.disabled = false;
      }
    });

    const accountEmail = session.user?.email || "Email unavailable";
    panel.querySelector("#memberAccountEmail").textContent =
      "Signed in as: " + accountEmail;

    panel.querySelector("#memberPlan").textContent =
      membership.plan || "Premium";

    panel.querySelector("#memberPeriod").textContent =
      membership.billing_period || "—";

    panel.querySelector("#memberExpiry").textContent =
      membership.expires_at
        ? new Date(membership.expires_at).toLocaleDateString("en-IN")
        : "—";

    // Load this account's own payment application history.
    try {
      const historyResponse = await fetch(
        "https://profit-pulse-trader-backend.onrender.com/payments/my-applications",
        { headers: { Authorization: "Bearer " + accessToken } }
      );
      const historyResult = await historyResponse.json().catch(() => ({}));
      if (!historyResponse.ok) throw new Error(historyResult.message || "Payment history unavailable.");
      const historyArea = panel.querySelector("#memberPaymentApplications");
      historyArea.replaceChildren();
      const applications = historyResult.applications || [];
      if (!applications.length) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "No payment applications found for this account.";
        historyArea.appendChild(empty);
      } else {
        applications.forEach(application => {
          const item = document.createElement("article");
          item.className = "member-payment-item";
          const title = document.createElement("strong");
          const planNames = { options: "Options", commodities: "Commodities", combo: "Options + Commodities" };
          title.textContent = (planNames[application.plan] || application.plan || "Membership") +
            " · " + (application.billing_period || "");
          const details = document.createElement("p");
          details.textContent = formatINR(application.expected_amount) + " · Submitted " +
            new Date(application.submitted_at).toLocaleDateString("en-IN");
          const status = document.createElement("span");
          status.className = "member-payment-status status-" + String(application.status || "pending").toLowerCase();
          status.textContent = String(application.status || "pending").toUpperCase();
          item.append(title, details, status);
          if (application.admin_note) {
            const note = document.createElement("p");
            note.className = "muted";
            note.textContent = "Admin note: " + application.admin_note;
            item.appendChild(note);
          }
          historyArea.appendChild(item);
        });
      }
    } catch (historyError) {
      const historyArea = panel.querySelector("#memberPaymentApplications");
      if (historyArea) historyArea.textContent = "Payment history could not be loaded: " + historyError.message;
    }

    $("#memberModal")?.classList.remove("show");

    // PROFILE MENU
    const loginButton = document.getElementById("loginOpen");

    if (loginButton) {
      const profile = document.createElement("div");
      profile.className = "member-profile";
      profile.id = "memberProfile";

      profile.innerHTML = `
        <button type="button" class="profile-trigger"
          id="profileTrigger" aria-expanded="false">
          <span class="profile-avatar">${(session.user?.user_metadata?.full_name || session.user?.email || "P").trim().charAt(0).toUpperCase()}</span>
          <span>My Account</span>
          <span aria-hidden="true">⌄</span>
        </button>

        <div class="profile-dropdown" id="profileDropdown">
          <button type="button" data-profile-action="account">
            My Account
          </button>
          <button type="button" data-profile-action="journal">
            Premium Journal
          </button>
          <button type="button" data-profile-action="logout">
            Logout
          </button>
        </div>
      `;

      loginButton.replaceWith(profile);

      const trigger = profile.querySelector("#profileTrigger");
const dropdown = profile.querySelector("#profileDropdown");

trigger.addEventListener("click", (event) => {
  event.stopPropagation();
  const open = dropdown.classList.toggle("show");
  trigger.setAttribute("aria-expanded", String(open));
});

document.addEventListener("click", (event) => {
  if (!profile.contains(event.target)) {
    dropdown.classList.remove("show");
    trigger.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    dropdown.classList.remove("show");
    trigger.setAttribute("aria-expanded", "false");
  }
});

      profile.querySelectorAll("[data-profile-action]")
        .forEach(button => {
          button.addEventListener("click", async () => {
            const action = button.dataset.profileAction;

            dropdown.classList.remove("show");
            trigger.setAttribute("aria-expanded", "false");

            if (action === "account") {
              document.getElementById("memberAccount")
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "start"
                });
            }

            if (action === "journal") {
              document.getElementById("premiumJournal")
                ?.scrollIntoView({
                  behavior: "smooth",
                  block: "start"
                });
            }

            if (action === "logout") {
              const { error } = await client.auth.signOut();

              if (error) {
                alert(error.message);
                return;
              }

              window.location.reload();
            }
          });
        });
    }

    try {
      const journalLoad = await loadMemberTrades(accessToken);
      const { trades, bookings } = journalLoad;

      panel._memberTrades = trades;
      panel._memberBookings = bookings;
      panel._memberLastRefreshSignature = JSON.stringify({ trades, bookings });
      panel._memberTotalTrades = journalLoad.total;
      renderMemberDashboard(panel, trades, bookings);
      renderPremiumTradeJournal(panel, trades, bookings);
      startMemberTradeAutoRefresh(panel, accessToken);

      // Older history loads after the dashboard is interactive; no full-page wait.
      if (journalLoad.total > trades.length) {
        const countNote = panel.querySelector("#memberTradeCount");
        if (countNote) countNote.textContent += " · Loading older history in background…";
        void journalLoad.loadRemaining(progress => {
          if (!panel.isConnected) return;
          panel._memberTrades = progress.trades;
          panel._memberBookings = progress.bookings;
          if (countNote) {
            countNote.textContent = `Loading history: ${progress.loaded.toLocaleString("en-IN")} / ${progress.total.toLocaleString("en-IN")} trades…`;
          }
        }).then(all => {
          if (!panel.isConnected) return;
          panel._memberTrades = all.trades;
          panel._memberBookings = all.bookings;
          renderMemberDashboard(panel, all.trades, all.bookings);
          renderPremiumTradeJournal(panel, all.trades, all.bookings, panel.dataset.tradeFilter || "all");
        }).catch(error => console.warn("Background trade history:", error.message));
      }

    } catch (journalError) {
      console.error("Member dashboard:", journalError);

      const body = panel.querySelector("#premiumTradeRows");

      if (body) {
        body.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 18;
        cell.className = "empty";
        cell.textContent =
          journalError.message || "Unable to load member trades.";

        row.appendChild(cell);
        body.appendChild(row);
      }

      panel.querySelector("#memberTradeCount").textContent =
        "Performance data could not be loaded.";

      if (!silent) {
        alert(
          "Premium access verified, but trade data could not load: " +
          journalError.message
        );
      }
    }

    if (!silent) alert("Premium access verified. Welcome!");

  } catch (error) {
    console.error("Member login:", error);
    if (!silent) alert(error.message || "Member login failed.");
  } finally {
    setLoginButtonLoading(loginButton, false);
  }
}
// ADMIN DASHBOARD DATA + ACTIONS
async function adminApi(path, options = {}) {
  const client = await loadSupabase();
  const { data: sessionData } = await client.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) throw new Error("Admin session expired. Please sign in again.");
  const response = await fetch(`https://profit-pulse-trader-backend.onrender.com${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || `Request failed (${response.status})`);
  return result;
}

async function adminLoadTelegramChannels() {
  const area = document.getElementById("adminTelegramChannelsArea");
  const button = document.getElementById("fetchTelegramChannelsBtn");
  if (!area) return;
  if (button) button.disabled = true;
  area.textContent = "Loading recent Telegram channel messages…";
  try {
    const result = await adminApi("/admin/telegram-channels");
    area.replaceChildren();
    const channels = Array.isArray(result.channels) ? result.channels : [];
    if (!channels.length) {
      area.textContent = "No channel messages found yet. Confirm both test messages were posted after the latest bot webhook deployment.";
      return;
    }
    const heading = document.createElement("p");
    heading.className = "fine";
    heading.textContent = "Recent channel IDs received by the bot:";
    area.appendChild(heading);
    channels.forEach(channel => {
      const item = document.createElement("div");
      item.className = "admin-telegram-channel";
      const id = document.createElement("strong");
      id.textContent = channel.chat_id;
      const detail = document.createElement("small");
      detail.textContent = (channel.last_message || "No text") + " · " + (channel.last_seen_at ? new Date(channel.last_seen_at).toLocaleString("en-IN") : "time unavailable");
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "btn";
      copy.textContent = "Copy ID";
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(channel.chat_id); copy.textContent = "Copied"; }
        catch (_) { window.prompt("Copy Telegram channel ID:", channel.chat_id); }
      });
      item.append(id, detail, copy);
      area.appendChild(item);
    });
  } catch (error) {
    area.textContent = error.message || "Unable to fetch Telegram channels.";
  } finally {
    if (button) button.disabled = false;
  }
}

function adminCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value == null || value === "" ? "—" : String(value);
  row.appendChild(cell);
}

function addCompactTableExpansion(wrap, table, label) {
  if (!wrap || !table) return;
  const stateKey = label === "journal entries" ? "journal" : "trades";
  window.adminCompactTableState = window.adminCompactTableState || {};
  const state = window.adminCompactTableState[stateKey] || { expanded: false, scrollTop: 0 };
  wrap.classList.add("compact-table-wrap");
  if (state.expanded) wrap.classList.add("is-expanded");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "outline compact-table-toggle";
  toggle.style.display = "inline-flex";
  const rows = Array.from(table.querySelectorAll("tbody tr"));
  const rowCount = rows.length;
  rows.forEach((row, index) => {
    if (index >= 5) row.classList.toggle("compact-hidden-row", !state.expanded);
  });
  toggle.hidden = rowCount <= 5;
  const updateToggle = () => {
    toggle.textContent = state.expanded ? "Show less" : "See all " + label;
    toggle.setAttribute("aria-expanded", String(state.expanded));
  };
  updateToggle();
  toggle.addEventListener("click", () => {
    state.expanded = !state.expanded;
    state.scrollTop = 0;
    window.adminCompactTableState[stateKey] = state;
    wrap.classList.toggle("is-expanded", state.expanded);
    rows.forEach((row, index) => {
      if (index >= 5) row.classList.toggle("compact-hidden-row", !state.expanded);
    });
    updateToggle();
    if (!state.expanded) wrap.scrollTop = 0;
  });
  wrap.addEventListener("scroll", () => {
    if (state.expanded) {
      state.scrollTop = wrap.scrollTop;
      window.adminCompactTableState[stateKey] = state;
    }
  }, { passive: true });
  wrap.after(toggle);
  if (state.expanded) requestAnimationFrame(() => { wrap.scrollTop = state.scrollTop || 0; });
}

async function adminLoadTrades(segmentFilter = "all", silentRefresh = false) {
  const area = document.getElementById("adminTradeArea");
  if (!area) return;
  window.adminTradeSegmentFilter = segmentFilter;
  if (!silentRefresh) area.textContent = "Loading trades…";
  const result = await adminApi("/admin/journal?limit=500");
  area.replaceChildren();
  const allTradeRows = result.trades || [];
  const tradeRows = segmentFilter === "all" ? allTradeRows : allTradeRows.filter(t => String(t.segment || "").toLowerCase() === segmentFilter);
  const filterBar = document.createElement("div");
  filterBar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;";
  [["all","All"],["options","Options"],["commodities","Commodities"]].forEach(([value,label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = value === segmentFilter ? "btn" : "outline";
    const count = value === "all" ? allTradeRows.length : allTradeRows.filter(t => String(t.segment || "").toLowerCase() === value).length;
    button.textContent = label + " (" + count + ")";
    button.addEventListener("click", () => adminLoadTrades(value));
    filterBar.appendChild(button);
  });
  area.appendChild(filterBar);
  const selectedTradeIds = new Set();
  const bulkBar = document.createElement("div");
  bulkBar.style.cssText = "display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px;";
  const selectedCount = document.createElement("strong");
  selectedCount.textContent = "0 selected";
  const bulkDelete = document.createElement("button");
  bulkDelete.type = "button"; bulkDelete.className = "outline"; bulkDelete.textContent = "Delete Selected"; bulkDelete.disabled = true;
  bulkBar.append(selectedCount, bulkDelete);
  area.appendChild(bulkBar);

  const tableWrap = document.createElement("div"); tableWrap.className = "table-wrap";
  const table = document.createElement("table");
  const head = document.createElement("tr");
  const selectAllCell = document.createElement("th");
  const selectAll = document.createElement("input"); selectAll.type = "checkbox"; selectAll.setAttribute("aria-label", "Select all trades");
  selectAllCell.appendChild(selectAll); head.appendChild(selectAllCell);
  ["Date", "Trade", "Entry", "SL", "Lots", "Qty", "P&L", "Status", "Actions"].forEach(x => { const th=document.createElement("th"); th.textContent=x; head.appendChild(th); });
  const thead=document.createElement("thead"); thead.appendChild(head); table.appendChild(thead);
  const tbody=document.createElement("tbody");
  const bookingRows = result.bookings || [];
  const now = new Date();
  const sameLocalDay = value => {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) && d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  };
  const sameLocalMonth = value => {
    const d = new Date(value);
    return Number.isFinite(d.getTime()) && d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth();
  };
  const segmentBookingPnl = (segment, periodCheck) => bookingRows.reduce((sum, booking) => {
    const trade = allTradeRows.find(item => String(item.id) === String(booking.trade_id));
    const key = String(trade?.segment || "").toLowerCase();
    const matches = segment === "options" ? key === "options"
      : ["commodities", "commodity", "mcx"].includes(key);
    const pnl = Number(booking.pnl);
    return matches && periodCheck(booking) && Number.isFinite(pnl) ? sum + pnl : sum;
  }, 0);
  setText("adminTotalTrades", allTradeRows.length);
  setText("adminOptionsTodayPnL", formatINR(segmentBookingPnl("options", b => sameLocalDay(b.created_at))));
  setText("adminCommoditiesTodayPnL", formatINR(segmentBookingPnl("commodities", b => sameLocalDay(b.created_at))));
  setText("adminOptionsMonthlyPnL", formatINR(segmentBookingPnl("options", b => sameLocalMonth(b.created_at))));
  setText("adminCommoditiesMonthlyPnL", formatINR(segmentBookingPnl("commodities", b => sameLocalMonth(b.created_at))));
  const journalArea = document.getElementById("adminJournalArea");
  if (journalArea) {
    journalArea.replaceChildren();
    const journalFilters = document.createElement("div");
    journalFilters.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px;";
    [["all","All"],["options","Options"],["commodities","Commodities"]].forEach(([value,label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = value === segmentFilter ? "btn" : "outline";
      const count = value === "all" ? allTradeRows.length : allTradeRows.filter(t => String(t.segment || "").toLowerCase() === value).length;
      button.textContent = label + " (" + count + ")";
      button.addEventListener("click", () => adminLoadTrades(value));
      journalFilters.appendChild(button);
    });
    journalArea.appendChild(journalFilters);
    const summary = document.createElement("p");
    summary.className = "fine";
    summary.textContent = `${tradeRows.length} ${segmentFilter === "all" ? "total" : segmentFilter} trades shown · ${tradeRows.filter(t => String(t.status).toLowerCase() !== "closed").length} active · ${bookingRows.length} recorded bookings`;
    journalArea.appendChild(summary);
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    const journal = document.createElement("table");
    const head = document.createElement("tr");
    ["Date","Instrument","Segment","Entry","Stop loss","Targets","Made high / Exit","Lots","Qty","P&L","Status","Booking history"].forEach(label => {
      const th = document.createElement("th"); th.textContent = label; head.appendChild(th);
    });
    const thead = document.createElement("thead"); thead.appendChild(head); journal.appendChild(thead);
    const body = document.createElement("tbody");
    tradeRows.forEach(t => {
      const row = document.createElement("tr");
      const name = [t.instrument,t.strike_price,t.option_type].filter(Boolean).join(" ");
      const targets = [t.target_1,t.target_2,t.target_3].filter(v => v != null && v !== "").join(" / ") || "—";
      const madeHigh = t.made_high ?? t.exit_price ?? "—";
      const related = bookingRows.filter(b => String(b.trade_id) === String(t.id));
      const details = related.map(b => `${b.booking_type || "Booking"}: ${b.lots || 0} lots @ ${b.exit_price ?? "—"} · ${formatINR(b.pnl)} · ${b.created_at ? new Date(b.created_at).toLocaleString("en-IN") : "—"}`).join(" | ");
      [t.trade_date,name,t.segment,t.entry_price,t.stop_loss,targets,madeHigh,t.lots,t.quantity,formatINR(t.pnl),t.status,details || "No bookings"].forEach(value => adminCell(row,value));
      body.appendChild(row);
    });
    if (!tradeRows.length) { const row=document.createElement("tr"); const cell=document.createElement("td"); cell.colSpan=12; cell.className="empty"; cell.textContent="No trades found."; row.appendChild(cell); body.appendChild(row); }
    journal.appendChild(body); wrap.appendChild(journal); journalArea.appendChild(wrap);
    addCompactTableExpansion(wrap, journal, "journal entries");
  }
  const refreshSelection = () => {
    selectedCount.textContent = `${selectedTradeIds.size} selected`;
    bulkDelete.disabled = selectedTradeIds.size === 0;
    selectAll.checked = tradeRows.length > 0 && selectedTradeIds.size === tradeRows.length;
    selectAll.indeterminate = selectedTradeIds.size > 0 && selectedTradeIds.size < tradeRows.length;
  };
  selectAll.addEventListener("change", () => {
    tradeRows.forEach(t => selectAll.checked ? selectedTradeIds.add(String(t.id)) : selectedTradeIds.delete(String(t.id)));
    tbody.querySelectorAll("input[data-trade-select]").forEach(cb => { cb.checked = selectAll.checked; });
    refreshSelection();
  });
  bulkDelete.addEventListener("click", async () => {
    const ids = [...selectedTradeIds];
    if (!ids.length) return;
    if (!confirm(`Delete ${ids.length} selected trade(s)? Trades with booking history cannot be deleted. Telegram event history will be preserved.`)) return;
    bulkDelete.disabled = true;
    try {
      const response = await adminApi("/admin/trades/bulk-delete", { method: "POST", body: JSON.stringify({ trade_ids: ids }) });
      alert(`${response.deleted || ids.length} trade(s) deleted successfully.`);
      await adminLoadTrades();
    } catch (e) {
      alert(e.message);
      bulkDelete.disabled = false;
    }
  });
  tradeRows.forEach(t => {
    const tr=document.createElement("tr");
    const selectCell=document.createElement("td");
    const selectBox=document.createElement("input"); selectBox.type="checkbox"; selectBox.dataset.tradeSelect="true"; selectBox.setAttribute("aria-label", `Select trade ${t.instrument || t.id}`);
    selectBox.addEventListener("change", () => { if(selectBox.checked) selectedTradeIds.add(String(t.id)); else selectedTradeIds.delete(String(t.id)); refreshSelection(); });
    selectCell.appendChild(selectBox); tr.appendChild(selectCell);
    const label=[t.instrument, t.strike_price, t.option_type].filter(Boolean).join(" ");
    [t.trade_date, label, t.entry_price, t.stop_loss, t.lots, t.quantity, formatINR(t.pnl), t.status].forEach(v=>adminCell(tr,v));
    const actions=document.createElement("td");
    actions.className="trade-actions-cell";
    const actionMenu=document.createElement("details");
    actionMenu.className="trade-actions-menu";
    // Portal the action list to <body> while open so table-wrap horizontal
    // scrolling/overflow cannot clip the Manage menu on mobile.
    if (!window.__pptAdminTradeMenuOutsideHandler) {
      window.__pptAdminTradeMenuOutsideHandler = event => {
        document.querySelectorAll("#adminDashboard .trade-actions-menu[open]").forEach(menu => {
          const list = menu.__pptActionList;
          if (!menu.contains(event.target) && !list?.contains(event.target)) menu.open = false;
        });
      };
      document.addEventListener("pointerdown", window.__pptAdminTradeMenuOutsideHandler, true);
      window.__pptAdminTradeMenuScrollHandler = () => {
        document.querySelectorAll("#adminDashboard .trade-actions-menu[open]").forEach(menu => { menu.open = false; });
      };
      window.addEventListener("scroll", window.__pptAdminTradeMenuScrollHandler, true);
      window.addEventListener("resize", window.__pptAdminTradeMenuScrollHandler);
    }
    actionMenu.__pptActionList = actionList;
    actionMenu.addEventListener("toggle", () => {
      if (actionMenu.open) {
        document.querySelectorAll("#adminDashboard .trade-actions-menu[open]").forEach(menu => {
          if (menu !== actionMenu) menu.open = false;
        });
        const rect = actionTrigger.getBoundingClientRect();
        actionList.classList.add("is-portaled");
        document.body.appendChild(actionList);
        const menuWidth = Math.min(245, window.innerWidth - 16);
        actionList.style.width = menuWidth + "px";
        actionList.style.left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth)) + "px";
        const menuHeight = actionList.getBoundingClientRect().height;
        const below = window.innerHeight - rect.bottom - 12;
        const top = menuHeight <= below || rect.top < menuHeight + 12
          ? Math.min(window.innerHeight - menuHeight - 8, rect.bottom + 7)
          : Math.max(8, rect.top - menuHeight - 7);
        actionList.style.top = top + "px";
      } else {
        actionList.classList.remove("is-portaled");
        actionList.removeAttribute("style");
        actionMenu.appendChild(actionList);
      }
    });
    const actionTrigger=document.createElement("summary");
    actionTrigger.textContent="Manage";
    actionTrigger.setAttribute("aria-label", "Manage trade actions");
    const actionList=document.createElement("div");
    actionList.className="trade-actions-list";
    actionMenu.append(actionTrigger,actionList);
    const edit=document.createElement("button"); edit.type="button"; edit.className="outline"; edit.textContent="Edit";
    edit.addEventListener("click", async()=>{
      const ask = (label, value) => prompt(label, value == null ? "" : String(value));
      const segment = ask("Segment (Options / Commodities)", t.segment || "Options"); if(segment===null)return;
      const instrument = ask("Instrument", t.instrument || ""); if(instrument===null)return;
      const direction = ask("Direction (BUY / SELL)", t.trade_direction || "BUY"); if(direction===null)return;
      const entry = ask("Entry price", t.entry_price); if(entry===null)return;
      const sl = ask("Stop loss (blank to clear)", t.stop_loss); if(sl===null)return;
      const t1 = ask("Target 1 (blank to clear)", t.target_1); if(t1===null)return;
      const t2 = ask("Target 2 (blank to clear)", t.target_2); if(t2===null)return;
      const t3 = ask("Target 3 (blank to clear)", t.target_3); if(t3===null)return;
      const lotsText = ask("Total lots", t.lots); if(lotsText===null)return;
      const quantityText = ask("Total quantity", t.quantity); if(quantityText===null)return;
      const strikeText = ask("Strike (Options; blank for Commodities)", t.strike_price); if(strikeText===null)return;
      const optionType = ask("Option type (CE / PE; blank for Commodities)", t.option_type); if(optionType===null)return;
      const payload = {
        segment: segment.trim(),
        instrument: instrument.trim().toUpperCase(),
        trade_direction: direction.trim().toUpperCase(),
        entry_price: Number(entry),
        stop_loss: sl.trim()===""?null:Number(sl),
        target_1: t1.trim()===""?null:Number(t1),
        target_2: t2.trim()===""?null:Number(t2),
        target_3: t3.trim()===""?null:Number(t3),
        lots: Number(lotsText),
        quantity: Number(quantityText),
        strike_price: strikeText.trim()===""?null:Number(strikeText),
        option_type: optionType.trim()===""?null:optionType.trim().toUpperCase()
      };
      if(!["Options","Commodities"].includes(payload.segment) || !payload.instrument ||
        !["BUY","SELL"].includes(payload.trade_direction) ||
        !Number.isFinite(payload.entry_price)||payload.entry_price<=0 ||
        !Number.isInteger(payload.lots)||payload.lots<=0 ||
        !Number.isInteger(payload.quantity)||payload.quantity<=0 ||
        [payload.stop_loss,payload.target_1,payload.target_2,payload.target_3,payload.strike_price].some(v=>v!==null&&!Number.isFinite(v))) {
        alert("Invalid trade details. Check segment, direction, prices, lots and quantity."); return;
      }
      try {
        await adminApi(`/admin/trades/${encodeURIComponent(t.id)}`,{method:"PATCH",body:JSON.stringify(payload)});
        await adminLoadTrades();
      } catch(e) { alert(e.message); }
    });
    const book=document.createElement("button"); book.type="button"; book.className="outline"; book.textContent="Book Lots"; book.style.marginLeft="6px";
    book.addEventListener("click",async()=>{
      const lotsText=prompt("How many remaining lots to book?", "1"); if(lotsText===null)return;
      const priceText=prompt("Exit price per unit", String(t.made_high ?? t.entry_price ?? "")); if(priceText===null)return;
      const lots=Number(lotsText), exit_price=Number(priceText);
      if(!Number.isInteger(lots)||lots<=0||!Number.isFinite(exit_price)||exit_price<=0){alert("Enter valid lots and exit price.");return;}
      if(!confirm(`Record booking of ${lots} lot(s) at ${exit_price}?`))return;
      try{await adminApi(`/admin/trades/${encodeURIComponent(t.id)}/book`,{method:"POST",body:JSON.stringify({lots,exit_price,notes:"Manual booking from Admin Dashboard"})});alert("Booking recorded.");await adminLoadTrades();}catch(e){alert(e.message);}
    });
    const history=document.createElement("button"); history.type="button"; history.className="outline"; history.textContent="History"; history.style.marginLeft="6px";
    history.addEventListener("click",async()=>{try{const r=await adminApi(`/admin/trades/${encodeURIComponent(t.id)}/bookings`);const lines=(r.bookings||[]).map(b=>`${new Date(b.created_at).toLocaleString("en-IN")} | ${b.booking_type} | ${b.lots} lots | Qty ${b.quantity} | Exit ${b.exit_price} | P&L ${formatINR(b.pnl)}`);alert(lines.length?lines.join("\n"):"No booking records yet. This list shows actual lot bookings (SL HIT, T3 exit or manual booking). T1/T2 updates alone only adjust the stop-loss and made-high; they do not create booking records.");}catch(e){alert(e.message);}});
    const del=document.createElement("button"); del.type="button"; del.className="outline"; del.textContent="Delete"; del.style.marginLeft="6px";
    del.addEventListener("click",async()=>{if(!confirm("Delete this trade? Trades with booking history cannot be deleted."))return;try{await adminApi(`/admin/trades/${encodeURIComponent(t.id)}`,{method:"DELETE"});await adminLoadTrades();}catch(e){alert(e.message);}});
    const runTradeAction = async (action, targetNumber, label) => {
      if (!confirm(`Apply ${label} to ${label === "Target 1" || label === "Target 2" || label === "Target 3" ? t.instrument : t.instrument}?`)) return;
      try {
        await adminApi(`/admin/trades/${encodeURIComponent(t.id)}/action`, {
          method: "POST",
          body: JSON.stringify({ action, target_number: targetNumber })
        });
        await adminLoadTrades();
      } catch (e) { alert(e.message); }
    };
    if (String(t.status).toLowerCase() === "active") {
      const t1=document.createElement("button"); t1.type="button"; t1.className="outline"; t1.textContent="T1 Hit"; t1.style.marginLeft="6px";
      t1.addEventListener("click",()=>runTradeAction("target",1,"Target 1"));
      const t2=document.createElement("button"); t2.type="button"; t2.className="outline"; t2.textContent="T2 Hit"; t2.style.marginLeft="6px";
      t2.addEventListener("click",()=>runTradeAction("target",2,"Target 2"));
      const t3=document.createElement("button"); t3.type="button"; t3.className="outline"; t3.textContent="T3 Exit"; t3.style.marginLeft="6px";
      t3.addEventListener("click",()=>runTradeAction("target",3,"Target 3"));
      const ctc=document.createElement("button"); ctc.type="button"; ctc.className="outline"; ctc.textContent="SL to Entry"; ctc.style.marginLeft="6px";
      ctc.addEventListener("click",()=>runTradeAction("ctc",null,"SL to Entry"));
      const cost=document.createElement("button"); cost.type="button"; cost.className="outline"; cost.textContent="Cost Book"; cost.style.marginLeft="6px";
      cost.addEventListener("click",()=>runTradeAction("cost_book",null,"Cost Book"));
      const sl=document.createElement("button"); sl.type="button"; sl.className="outline"; sl.textContent="SL Hit"; sl.style.marginLeft="6px";
      sl.addEventListener("click",()=>runTradeAction("stop_loss_hit",null,"SL Hit"));
      actionList.append(t1,t2,t3,ctc,cost,sl);
    }
    actionList.append(edit,book,history,del);
    actions.appendChild(actionMenu);tr.appendChild(actions);tbody.appendChild(tr);
  });
  if (!tradeRows.length) { const tr=document.createElement("tr"); const cell=document.createElement("td"); cell.colSpan=10; cell.className="empty"; cell.textContent=segmentFilter === "all" ? "No trades found." : "No " + segmentFilter + " trades found."; tr.appendChild(cell); tbody.appendChild(tr); }
  table.appendChild(tbody); tableWrap.appendChild(table); area.appendChild(tableWrap);
  addCompactTableExpansion(tableWrap, table, "trades");
}

function adminShowTradeForm() {
  const area = document.getElementById("adminTradeArea");
  if (!area) return;
  area.innerHTML = `
    <form id="adminTradeForm" class="panel" style="margin-top:16px;display:grid;gap:10px;">
      <h3>New Trade</h3>
      <label>Segment <select name="segment"><option>Options</option><option>Commodities</option></select></label>
      <label>Instrument <input name="instrument" required placeholder="NIFTY / GOLD / NATURAL GAS"></label>
      <label>Direction <select name="trade_direction"><option value="BUY">BUY</option><option value="SELL">SELL</option></select></label>
      <label>Option type <select name="option_type"><option value="CE">CE</option><option value="PE">PE</option><option value="">Not applicable</option></select></label>
      <label>Strike <input name="strike_price" type="number" step="any"></label>
      <label>Entry price <input name="entry_price" type="number" min="0.01" step="any" required></label>
      <label>Stop loss <input name="stop_loss" type="number" step="any"></label>
      <label>Target 1 <input name="target_1" type="number" step="any"></label>
      <label>Target 2 <input name="target_2" type="number" step="any"></label>
      <label>Target 3 <input name="target_3" type="number" step="any"></label>
      <label>Lots <input name="lots" type="number" min="1" step="1" value="1" required></label>
      <label>Total quantity <input name="quantity" type="number" min="1" step="1" required></label>
      <label>Notes <textarea name="notes" rows="2"></textarea></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn" type="submit">Save Trade</button><button class="outline" type="button" id="cancelAdminTrade">Cancel</button></div>
    </form>`;
  document.getElementById("cancelAdminTrade")?.addEventListener("click", () => { area.replaceChildren(); });
  document.getElementById("adminTradeForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());
    ["strike_price", "entry_price", "stop_loss", "target_1", "target_2", "target_3", "lots", "quantity"].forEach(k => { if (body[k] === "") body[k] = null; else if (body[k] != null) body[k] = Number(body[k]); });
    body.lots = Number(body.lots); body.quantity = Number(body.quantity);
    try { await adminApi("/admin/trades", { method: "POST", body: JSON.stringify(body) }); alert("Trade added successfully."); await adminLoadTrades(); }
    catch (error) { alert(error.message); }
  });
}


async function adminLoadWebsiteActivity() {
 const area=document.getElementById("adminWebsiteActivity"); if(!area)return;
 const refresh=document.getElementById("refreshWebsiteActivity"); if(refresh) refresh.onclick=adminLoadWebsiteActivity;
 area.textContent="Loading activity…";
 try {
  const r=await adminApi("/admin/website-activity"); area.replaceChildren();
  const grid=document.createElement("div"); grid.className="dashboard-grid";
  [["Unique visitors · 30 days",r.visitors_30d],["Visitors today",r.visitors_today],["Accounts logged in · 30 days",r.logged_in_accounts_30d],["Logins today",r.logins_today]].forEach(([label,value])=>{
   const card=document.createElement("div");card.className="card";
   const p=document.createElement("p");p.className="muted";p.textContent=label;
   const n=document.createElement("h2");n.textContent=String(value??0);card.append(p,n);grid.appendChild(card);
  });
  area.appendChild(grid);const note=document.createElement("p");note.className="fine";
  note.textContent=r.last_activity?"Last recorded activity: "+new Date(r.last_activity).toLocaleString("en-IN"):"No activity recorded yet. Tracking starts after deployment.";
  area.appendChild(note);
 } catch(e){area.textContent=e.message||"Website activity unavailable.";}
}

async function adminLoadMembers() {
  const area = document.getElementById("adminMembersArea");
  if (!area) return;
  area.innerHTML = '<p class="admin-members-loading">Loading memberships…</p>';
  const result = await adminApi("/admin/members");
  area.replaceChildren();

  const heading = document.createElement("div");
  heading.className = "admin-members-heading";
  const headingTitle = document.createElement("strong");
  headingTitle.textContent = "Member subscriptions";
  const headingCount = document.createElement("span");
  headingCount.textContent = `${(result.members || []).length} records`;
  heading.append(headingTitle, headingCount);
  area.appendChild(heading);

  const activeMembers = (result.members || []).filter(m => String(m.status || "").toLowerCase() === "active").length;
  setText("adminActiveMembers", activeMembers);

  const list = document.createElement("div");
  list.className = "admin-members-list";
  (result.members || []).forEach(m => {
    const card = document.createElement("article");
    card.className = "admin-member-card";

    const top = document.createElement("div");
    top.className = "admin-member-top";
    const identity = document.createElement("div");
    identity.className = "admin-member-identity";
    const label = document.createElement("span");
    label.className = "admin-member-label";
    label.textContent = "MEMBER ACCOUNT";
    const userId = document.createElement("strong");
    userId.className = "admin-member-id";
    userId.textContent = m.user_id || "Unknown user";
    identity.append(label, userId);
    const status = document.createElement("span");
    status.className = "admin-member-status " + (m.status === "active" ? "is-active" : "is-inactive");
    status.textContent = String(m.status || "unknown").toUpperCase();
    top.append(identity, status);
    card.appendChild(top);

    const fields = document.createElement("div");
    fields.className = "admin-member-fields";
    const makeField = (caption, control) => {
      const wrap = document.createElement("label");
      wrap.className = "admin-member-field";
      const name = document.createElement("span");
      name.textContent = caption;
      wrap.append(name, control);
      fields.appendChild(wrap);
    };

    const planSelect = document.createElement("select");
    planSelect.setAttribute("aria-label", "Membership plan");
    [["Options","Options"],["Commodities","Commodities"],["Options + Commodities","Options + Commodities"]]
      .forEach(([value,text]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        planSelect.appendChild(option);
      });
    const storedPlan = String(m.plan || "").toLowerCase();
    planSelect.value = storedPlan === "combo" || (storedPlan.includes("option") && storedPlan.includes("commodit"))
      ? "Options + Commodities" : storedPlan.includes("commodit") ? "Commodities" : "Options";
    makeField("ACCESS PLAN", planSelect);

    const periodSelect = document.createElement("select");
    periodSelect.setAttribute("aria-label", "Billing period");
    [["monthly","Monthly"],["quarterly","Quarterly"]].forEach(([value,text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      periodSelect.appendChild(option);
    });
    periodSelect.value = String(m.billing_period || "").toLowerCase().includes("quarter") ? "quarterly" : "monthly";
    makeField("BILLING CYCLE", periodSelect);

    const expiry = document.createElement("input");
    expiry.type = "date";
    expiry.setAttribute("aria-label", "Membership expiry date");
    expiry.value = m.expires_at ? new Date(m.expires_at).toISOString().slice(0, 10) : "";
    makeField("EXPIRY DATE", expiry);
    card.appendChild(fields);

    const actions = document.createElement("div");
    actions.className = "admin-member-actions";
    const save = document.createElement("button");
    save.className = "btn";
    save.type = "button";
    save.textContent = "Save plan & expiry";
    save.addEventListener("click", async () => {
      if (!expiry.value) { alert("Select a membership expiry date."); return; }
      if (!confirm(`Save ${planSelect.value} (${periodSelect.value}) and expiry ${expiry.value} for this member?`)) return;
      save.disabled = true;
      save.textContent = "Saving…";
      try {
        await adminApi(`/admin/members/${encodeURIComponent(m.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            plan: planSelect.value,
            billing_period: periodSelect.value,
            expires_at: new Date(expiry.value + "T23:59:59").toISOString()
          })
        });
        alert("Membership plan and expiry updated.");
        await adminLoadMembers();
      } catch (e) {
        alert(e.message);
        save.disabled = false;
        save.textContent = "Save plan & expiry";
      }
    });

    const toggle = document.createElement("button");
    toggle.className = "outline";
    toggle.type = "button";
    toggle.textContent = m.status === "active" ? "Deactivate" : "Activate";
    toggle.addEventListener("click", async () => {
      try {
        await adminApi(`/admin/members/${encodeURIComponent(m.id)}`, {
          method: "PATCH",
          body: JSON.stringify({status: m.status === "active" ? "cancelled" : "active"})
        });
        await adminLoadMembers();
      } catch (e) { alert(e.message); }
    });
    const adjustExpiry = document.createElement("button");
    adjustExpiry.className = "outline";
    adjustExpiry.type = "button";
    adjustExpiry.textContent = "Extend / Reduce Days";
    adjustExpiry.addEventListener("click", async () => {
      if (!m.expires_at) { alert("This membership has no expiry date to adjust."); return; }
      const rawDays = prompt("Enter days to adjust. Use a positive number to extend (e.g. 30) or a negative number to reduce (e.g. -7).", "30");
      if (rawDays === null) return;
      const days = Number(String(rawDays).trim());
      if (!Number.isInteger(days) || days === 0 || Math.abs(days) > 3650) {
        alert("Enter a whole number from -3650 to 3650, excluding 0.");
        return;
      }
      const currentExpiry = new Date(m.expires_at);
      if (Number.isNaN(currentExpiry.getTime())) { alert("Current expiry date is invalid."); return; }
      const nextExpiry = new Date(currentExpiry);
      nextExpiry.setUTCDate(nextExpiry.getUTCDate() + days);
      const nextExpiryIso = nextExpiry.toISOString();
      const nextExpiryLabel = nextExpiry.toLocaleDateString("en-IN", { timeZone: "UTC" });
      if (!confirm((days > 0 ? "Extend" : "Reduce") + " this membership by " + Math.abs(days) + " day(s)? New expiry: " + nextExpiryLabel)) return;
      adjustExpiry.disabled = true;
      adjustExpiry.textContent = "Updating…";
      try {
        await adminApi(`/admin/members/${encodeURIComponent(m.id)}`, {
          method: "PATCH",
          body: JSON.stringify({ expires_at: nextExpiryIso })
        });
        alert("Membership expiry updated to " + nextExpiryLabel + ".");
        await adminLoadMembers();
      } catch (e) {
        alert(e.message || "Unable to update membership expiry.");
        adjustExpiry.disabled = false;
        adjustExpiry.textContent = "Extend / Reduce Days";
      }
    });
    actions.append(save, adjustExpiry, toggle);
    card.appendChild(actions);
    list.appendChild(card);
  });

  if (!(result.members || []).length) {
    const empty = document.createElement("div");
    empty.className = "admin-members-empty";
    empty.textContent = "No memberships found yet.";
    list.appendChild(empty);
  }
  area.appendChild(list);
}


const PAYMENT_UPI_ID = "9695823784@ybl";
const PAYMENT_PAYEE_NAME = "Tejas Kumar";
const PAYMENT_PRICES = {
  "options-month": 3599, "options-quarter": 10797,
  "commodities-month": 3599, "commodities-quarter": 10797,
  "combo-month": 6669, "combo-quarter": 20007
};

function paymentPlanParts(code) {
  const [plan, period] = String(code || "").split("-");
  return { plan, billing_period: period === "quarter" ? "quarterly" : "monthly" };
}

function paymentPlanTitle(code) {
  const names = { options: "Only Options", commodities: "Only Commodities", combo: "Options + Commodities" };
  const p = paymentPlanParts(code);
  return (names[p.plan] || "Membership") + " — " + p.billing_period;
}

async function openPaymentApplication(planCode) {
  const price = PAYMENT_PRICES[planCode];
  if (!price) throw new Error("Please select a valid membership plan.");
  const client = await loadSupabase();
  const { data } = await client.auth.getSession();
  const user = data?.session?.user;
  if (!user) {
    document.getElementById("paymentModal")?.classList.remove("show");
    document.getElementById("memberModal")?.classList.add("show");
    alert("Please sign in or create your member account before applying for membership.");
    return;
  }
  const amount = document.getElementById("paymentAmount");
  if (amount) amount.textContent = formatINR(price);
  const paymentForm = document.getElementById("paymentApplicationForm");
  if (paymentForm) {
    paymentForm.dataset.couponCode = "";
    paymentForm.dataset.planCode = planCode;
  }
  const couponInput = document.getElementById("paymentCouponCode");
  if (couponInput) couponInput.value = "";
  const couponMessage = document.getElementById("paymentCouponMessage");
  if (couponMessage) couponMessage.textContent = "";
  const email = document.getElementById("paymentEmail");
  if (email && user.email) email.value = user.email;
  const name = document.getElementById("paymentFullName");
  if (name && !name.value) name.value = user.user_metadata?.full_name || "";
  const date = document.getElementById("paymentStartDate");
  if (date && !date.value) date.value = new Date().toISOString().slice(0, 10);
  const qr = document.getElementById("paymentUpiQr");
  if (qr) {
    const upiUri = "upi://pay?" + new URLSearchParams({
      pa: PAYMENT_UPI_ID, pn: PAYMENT_PAYEE_NAME, am: String(price.toFixed(2)),
      cu: "INR", tn: "Profit Pulse " + paymentPlanTitle(planCode)
    }).toString();
    qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=" + encodeURIComponent(upiUri);
  }
  const upi = document.getElementById("openUpiApp");
  if (upi) {
    upi.onclick = () => {
      const params = new URLSearchParams({
        pa: PAYMENT_UPI_ID, pn: PAYMENT_PAYEE_NAME, am: String(price.toFixed(2)),
        cu: "INR", tn: "Profit Pulse " + paymentPlanTitle(planCode)
      });
      window.location.href = "upi://pay?" + params.toString();
    };
  }
  const form = document.getElementById("paymentApplicationForm");
  if (form) form.dataset.planCode = planCode;
  const message = document.getElementById("paymentFormMessage");
  if (message) message.textContent = "Selected: " + paymentPlanTitle(planCode) + ". Pay ₹" + price.toLocaleString("en-IN") + " to " + PAYMENT_UPI_ID + ".";
  document.getElementById("paymentModal")?.classList.add("show");
  document.getElementById("paymentModal")?.setAttribute("aria-hidden", "false");
}


function showPaymentStatusAnimation(kind) {
  const overlay = document.getElementById("paymentStatusOverlay");
  if (!overlay) return Promise.resolve();
  const approved = kind === "approved";
  overlay.classList.toggle("is-approved", approved);
  document.getElementById("paymentStatusEyebrow").textContent = approved ? "PROFIT PULSE PREMIUM" : "APPLICATION RECEIVED";
  document.getElementById("paymentStatusTitle").textContent = approved ? "PAYMENT VERIFIED!" : "PAYMENT SUBMITTED";
  document.getElementById("paymentStatusText").textContent = approved
    ? "Your payment has been verified and your premium membership is now activated."
    : "Your application is pending. Membership activates only after we verify the bank credit.";
  overlay.classList.add("show");
  overlay.setAttribute("aria-hidden", "false");
  return new Promise(resolve => {
    const button = document.getElementById("closePaymentStatus");
    const close = () => {
      overlay.classList.remove("show", "is-approved");
      overlay.setAttribute("aria-hidden", "true");
      button.removeEventListener("click", close);
      resolve();
    };
    button.addEventListener("click", close, { once: true });
  });
}

async function submitPaymentApplication(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = document.getElementById("submitPaymentApplication");
  const message = document.getElementById("paymentFormMessage");
  const fileInput = document.getElementById("paymentScreenshot");
  const file = fileInput?.files?.[0];
  const planCode = form?.dataset.planCode;
  const parts = paymentPlanParts(planCode);
  if (!planCode || !["options","commodities","combo"].includes(parts.plan) || !["monthly","quarterly"].includes(parts.billing_period)) {
    if (message) message.textContent = "Please select a membership plan again.";
    return;
  }
  if (!file) { if (message) message.textContent = "Please attach your payment screenshot."; return; }
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    if (message) message.textContent = "Upload a JPG, PNG or WEBP image under 5 MB.";
    return;
  }
  const originalText = button?.textContent || "Submit payment application";
  if (button) { button.disabled = true; button.textContent = "Submitting…"; }
  if (message) message.textContent = "Submitting your application securely…";
  try {
    const client = await loadSupabase();
    const { data } = await client.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) throw new Error("Your session has expired. Please sign in again.");
    const screenshotDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read the screenshot. Please choose it again."));
      reader.readAsDataURL(file);
    });
    const values = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("https://profit-pulse-trader-backend.onrender.com/payments/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({
        full_name: values.full_name,
        email: values.email,
        whatsapp_number: values.whatsapp_number,
        telegram_username: values.telegram_username,
        requested_start_date: values.requested_start_date,
        utr_reference: values.utr_reference || "",
        plan: parts.plan,
        billing_period: parts.billing_period,
        coupon_code: form.dataset.couponCode || "",
        screenshot_data_url: screenshotDataUrl
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || "Payment application could not be submitted.");
    if (message) message.textContent = result.message || "Application submitted. Waiting for admin verification.";
    form.reset();
    form.dataset.couponCode = "";
    await showPaymentStatusAnimation("submitted");
    document.getElementById("paymentModal")?.classList.remove("show");
    document.getElementById("paymentModal")?.setAttribute("aria-hidden", "true");
    if (typeof loadMemberPaymentHistory === "function") await loadMemberPaymentHistory();
  } catch (error) {
    console.error("Payment application submit failed:", error);
    if (message) message.textContent = error.message || "Unable to submit application. Please try again.";
  } finally {
    if (button) { button.disabled = false; button.textContent = originalText; }
  }
}

async function applyPaymentCoupon() {
  const form = document.getElementById("paymentApplicationForm");
  const code = String(document.getElementById("paymentCouponCode")?.value || "").trim().toUpperCase();
  const message = document.getElementById("paymentCouponMessage");
  const price = PAYMENT_PRICES[form?.dataset.planCode];
  if (!code || !form?.dataset.planCode) {
    if (message) message.textContent = "Enter a coupon code.";
    return;
  }
  // Clear any previously applied coupon before validating the new code.
  form.dataset.couponCode = "";
  if (price) document.getElementById("paymentAmount").textContent = formatINR(price);
  try {
    const client = await loadSupabase();
    const { data } = await client.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) throw new Error("Please sign in again.");
    const url = "https://profit-pulse-trader-backend.onrender.com/payments/coupon-preview?code=" +
      encodeURIComponent(code) + "&plan_code=" + encodeURIComponent(form.dataset.planCode);
    const response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || "Coupon is not valid.");
    form.dataset.couponCode = result.code;
    document.getElementById("paymentAmount").textContent = formatINR(result.final_amount);
    const uri = "upi://pay?" + new URLSearchParams({
      pa: PAYMENT_UPI_ID, pn: PAYMENT_PAYEE_NAME, am: Number(result.final_amount).toFixed(2),
      cu: "INR", tn: "Profit Pulse membership"
    }).toString();
    document.getElementById("paymentUpiQr").src =
      "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=" + encodeURIComponent(uri);
    document.getElementById("openUpiApp").onclick = () => { window.location.href = uri; };
    if (message) message.textContent = "Coupon applied. Discount " +
      formatINR(result.discount_amount) + "; payable " + formatINR(result.final_amount) + ".";
  } catch (error) {
    if (price) {
      const uri = "upi://pay?" + new URLSearchParams({
        pa: PAYMENT_UPI_ID, pn: PAYMENT_PAYEE_NAME, am: Number(price).toFixed(2),
        cu: "INR", tn: "Profit Pulse " + paymentPlanTitle(form.dataset.planCode)
      }).toString();
      document.getElementById("paymentUpiQr").src =
        "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=" + encodeURIComponent(uri);
      document.getElementById("openUpiApp").onclick = () => { window.location.href = uri; };
    }
    if (message) message.textContent = error.message || "Coupon is not valid.";
  }
}

async function adminLoadCoupons(){
  const area=document.getElementById('adminCouponList');if(!area)return;
  area.textContent='Loading coupons…';
  try{
    const result=await adminApi('/admin/coupons');
    area.replaceChildren();
    const coupons=result.coupons||[];
    if(!coupons.length){area.textContent='No coupons created yet.';return;}
    const showInactive=!!window.__pptShowInactiveCoupons;
    const toggle=document.createElement('button');
    toggle.type='button';toggle.className='outline';
    toggle.textContent=showInactive?'Hide inactive coupons':'Show inactive coupons';
    toggle.style.marginBottom='12px';
    toggle.onclick=()=>{window.__pptShowInactiveCoupons=!showInactive;adminLoadCoupons();};
    area.appendChild(toggle);
    const visible=showInactive?coupons:coupons.filter(c=>c.active);
    if(!visible.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=showInactive?'No coupons found.':'No active coupons. Use “Show inactive coupons” to view archived/deactivated codes.';area.appendChild(empty);return;}
    visible.forEach(c=>{
      const row=document.createElement('div');row.className='admin-coupon-row';
      const label=document.createElement('span');label.textContent=c.code+' — '+(c.discount_type==='percent'?c.discount_value+'%':formatINR(c.discount_value))+' | '+(c.active?'Active':'Inactive (retained for usage history)');
      const btn=document.createElement('button');btn.type='button';btn.className='outline';btn.textContent=c.active?'Deactivate':'Activate';
      btn.onclick=async()=>{btn.disabled=true;try{await adminApi('/admin/coupons/'+c.id,{method:'PATCH',body:JSON.stringify({active:!c.active})});await adminLoadCoupons();}catch(e){btn.disabled=false;const m=document.getElementById('adminCouponMessage');if(m)m.textContent=e.message||'Unable to update coupon.';}};
      const del=document.createElement('button');del.type='button';del.className='outline danger';del.textContent='Delete';
      del.onclick=async()=>{if(!window.confirm('Permanently delete coupon '+c.code+'? Coupons with usage history are deactivated and retained.'))return;del.disabled=true;try{const deleteResult=await adminApi('/admin/coupons/'+c.id,{method:'DELETE'});const m=document.getElementById('adminCouponMessage');if(m)m.textContent=deleteResult.deactivated?'Coupon '+c.code+' has usage history, so it was deactivated and moved to inactive coupons.':'Coupon '+c.code+' permanently deleted.';await adminLoadCoupons();}catch(e){del.disabled=false;const m=document.getElementById('adminCouponMessage');if(m)m.textContent=e.message||'Unable to delete coupon.';}};
      row.append(label,btn,del);area.appendChild(row);
    });
  }catch(e){area.textContent='Unable to load coupons: '+(e.message||'Please try again.');}
}
async function adminCreateCoupon(){const v=id=>document.getElementById(id)?.value||'';const date=x=>x?new Date(x).toISOString():null;const message=document.getElementById('adminCouponMessage');try{const plans=[...document.querySelectorAll('.admin-coupon-plan:checked')].map(x=>x.value);const result=await adminApi('/admin/coupons',{method:'POST',body:JSON.stringify({code:v('adminCouponCode'),discount_type:v('adminCouponType'),discount_value:Number(v('adminCouponValue')),max_discount:v('adminCouponMax')||null,min_order_amount:Number(v('adminCouponMin')||0),usage_limit:v('adminCouponLimit')||null,per_user_limit:Number(v('adminCouponPerUser')||1),starts_at:date(v('adminCouponStart')),expires_at:date(v('adminCouponExpiry')),allowed_plans:plans})});if(message)message.textContent='Coupon '+result.coupon.code+' created.';document.getElementById('adminCouponCode').value='';await adminLoadCoupons();}catch(e){if(message)message.textContent=e.message||'Coupon creation failed.';}}

async function adminRefreshPaymentApplicationCounts() {
  const buttons = [...document.querySelectorAll("[data-payment-status]")];
  if (!buttons.length) return;
  try {
    const result = await adminApi("/admin/payment-applications?status=all");
    const counts = { pending: 0, approved: 0, rejected: 0 };
    (result.applications || []).forEach(app => { if (Object.prototype.hasOwnProperty.call(counts, app.status)) counts[app.status]++; });
    buttons.forEach(button => {
      const status = button.dataset.paymentStatus;
      const base = status.charAt(0).toUpperCase() + status.slice(1);
      button.textContent = base + " (" + (counts[status] || 0) + ")";
      button.setAttribute("aria-label", base + " applications: " + (counts[status] || 0));
    });
  } catch (error) { console.warn("Payment application counts unavailable:", error.message || error); }
}
async function adminLoadPaymentApplications(status = "pending") {
  const area = document.getElementById("adminPaymentApplications");
  if (!area) return;
  area.textContent = "Loading " + status + " applications…";
  const result = await adminApi("/admin/payment-applications?status=" + encodeURIComponent(status));
  area.replaceChildren();
  const rows = result.applications || [];
  const count = document.createElement("p");
  count.className = "muted";
  count.textContent = rows.length + " " + status + " application(s)";
  area.appendChild(count);
  rows.forEach(app => {
    const card = document.createElement("article");
    card.className = "admin-member-card";
    card.style.margin = "12px 0";
    const title = document.createElement("h4");
    title.textContent = app.full_name + " — " + app.plan + " (" + app.billing_period + ")";
    card.appendChild(title);
    const details = document.createElement("p");
    details.textContent = "Email: " + app.email + " | WhatsApp: " + app.whatsapp_number +
      " | Telegram: @" + app.telegram_username + " | Amount: " + formatINR(app.expected_amount) +
      " | UTR: " + (app.utr_reference || "Not supplied") +
      " | Start: " + app.requested_start_date +
      " | Submitted: " + new Date(app.submitted_at).toLocaleString("en-IN");
    card.appendChild(details);
    if (app.screenshot_url) {
      const image = document.createElement("a");
      image.href = app.screenshot_url;
      image.target = "_blank";
      image.rel = "noopener";
      image.textContent = "Open payment screenshot (secure link, expires in 5 minutes)";
      card.appendChild(image);
    }
    if (status === "pending") {
      const bankConfirmLabel = document.createElement("label");
      bankConfirmLabel.style.display = "block";
      const check = document.createElement("input");
      check.type = "checkbox";
      check.style.marginRight = "8px";
      bankConfirmLabel.append(check, document.createTextNode("I verified the actual bank credit (not just the screenshot)."));
      card.appendChild(bankConfirmLabel);
      const note = document.createElement("textarea");
      note.placeholder = "Admin note (optional)";
      note.maxLength = 1000;
      note.style.width = "100%";
      note.style.minHeight = "64px";
      card.appendChild(note);
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;";
      const approve = document.createElement("button");
      approve.type = "button"; approve.className = "btn"; approve.textContent = "Approve & activate";
      approve.addEventListener("click", async () => {
        if (!check.checked) { alert("First verify the actual bank credit."); return; }
        if (!confirm("Confirm approval and activate membership?")) return;
        approve.disabled = true;
        try {
          await adminApi("/admin/payment-applications/" + encodeURIComponent(app.id) + "/review", {
            method: "POST", body: JSON.stringify({ decision: "approve", bank_credit_confirmed: true, admin_note: note.value })
          });
          await showPaymentStatusAnimation("approved");
          await adminLoadPaymentApplications(status);
          await adminLoadMembers();
        } catch (error) { alert(error.message); approve.disabled = false; }
      });
      const reject = document.createElement("button");
      reject.type = "button"; reject.className = "outline"; reject.textContent = "Reject";
      reject.addEventListener("click", async () => {
        if (!confirm("Reject this payment application?")) return;
        reject.disabled = true;
        try {
          await adminApi("/admin/payment-applications/" + encodeURIComponent(app.id) + "/review", {
            method: "POST", body: JSON.stringify({ decision: "reject", admin_note: note.value })
          });
          await adminLoadPaymentApplications(status);
        } catch (error) { alert(error.message); reject.disabled = false; }
      });
      actions.append(approve, reject);
      card.appendChild(actions);
    } else {
      const statusLine = document.createElement("p");
      statusLine.textContent = "Reviewed: " + (app.reviewed_at ? new Date(app.reviewed_at).toLocaleString("en-IN") : "—") +
        (app.admin_note ? " | Note: " + app.admin_note : "");
      card.appendChild(statusLine);
    }
    area.appendChild(card);
  });
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No " + status + " payment applications.";
    area.appendChild(empty);
  }
}


// PAGE INITIALIZATION
document.addEventListener("DOMContentLoaded", async () => {
  // Show plan coupon rows only when the backend confirms the coupon is currently valid.
  const couponRows = [...document.querySelectorAll("[data-public-coupon]")];
  couponRows.forEach(row => { row.hidden = true; });
  if (couponRows.length) {
    try {
      const response = await fetch("https://profit-pulse-trader-backend.onrender.com/coupons/active", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(result.coupons)) throw new Error(result.message || "Offer list unavailable");
      const activeCoupons = new Map(result.coupons.map(coupon => [
        String(coupon.code || "").toUpperCase(),
        new Set(Array.isArray(coupon.allowed_plans) ? coupon.allowed_plans : [])
      ]));
      couponRows.forEach(row => {
        const code = String(row.dataset.couponCode || "").toUpperCase();
        const plan = String(row.dataset.couponPlan || "");
        const eligiblePlans = activeCoupons.get(code);
        row.hidden = !(eligiblePlans && eligiblePlans.has(plan));
      });
    } catch (error) {
      console.warn("Current plan offers could not be loaded:", error.message);
    }
  }
  document.querySelectorAll("[data-copy-coupon]").forEach(button => {
    button.addEventListener("click", async () => {
      const code = button.dataset.copyCoupon || "";
      if (!code) return;
      const original = button.textContent;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(code);
        } else {
          const helper = document.createElement("textarea");
          helper.value = code;
          helper.setAttribute("readonly", "");
          helper.style.position = "fixed";
          helper.style.opacity = "0";
          document.body.appendChild(helper);
          helper.select();
          const copied = document.execCommand("copy");
          helper.remove();
          if (!copied) throw new Error("Copy unavailable");
        }
        button.textContent = "Copied!";
        button.classList.add("coupon-copied");
        window.setTimeout(() => { button.textContent = original; button.classList.remove("coupon-copied"); }, 1600);
      } catch (error) {
        button.textContent = "Select code";
        const node = button.closest(".coupon-copy")?.querySelector("code");
        if (node) {
          const range = document.createRange(); range.selectNodeContents(node);
          const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
        }
        window.setTimeout(() => { button.textContent = original; }, 1800);
      }
    });
  });

  // Small UI enhancements; these do not alter authentication, payment or membership rules.
  const mobileCta = document.getElementById("mobileMembershipCta");
  const heroSection = document.querySelector(".hero");
  if (mobileCta && heroSection && "IntersectionObserver" in window) {
    const heroObserver = new IntersectionObserver(([entry]) => {
      const show = !entry.isIntersecting;
      mobileCta.classList.toggle("is-visible", show);
      document.body.classList.toggle("has-mobile-membership-cta", show);
    }, { threshold: 0.08 });
    heroObserver.observe(heroSection);
  }
  // Hide the promotional membership banner for accounts with verified premium access.
  const syncPremiumMembershipCta = () => {
    const hasPremiumAccess = Boolean(document.querySelector("[data-premium-member-panel]"));
    document.body.classList.toggle("has-active-premium-membership", hasPremiumAccess);
    if (hasPremiumAccess && mobileCta) {
      mobileCta.classList.remove("is-visible");
      document.body.classList.remove("has-mobile-membership-cta");
    }
  };
  syncPremiumMembershipCta();
  const membershipUiObserver = new MutationObserver(syncPremiumMembershipCta);
  const liveMembershipSection = document.getElementById("live");
  if (liveMembershipSection) {
    membershipUiObserver.observe(liveMembershipSection, { childList: true, subtree: true });
  }
  const memberTabs = document.querySelector(".member-auth-tabs");
  if (memberTabs) memberTabs.dataset.active =
    document.getElementById("memberSignupTab")?.classList.contains("active") ? "signup" : "login";
  document.getElementById("memberLoginTab")?.addEventListener("click", () => {
    if (memberTabs) memberTabs.dataset.active = "login";
  });
  document.getElementById("memberSignupTab")?.addEventListener("click", () => {
    if (memberTabs) memberTabs.dataset.active = "signup";
  });
  // Show a check treatment only after a non-empty field passes native validation.
  document.addEventListener("input", event => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (!field.closest("#memberSignupForm, #publicFeedbackForm")) return;
    field.classList.toggle("is-valid", Boolean(field.value.trim()) && field.checkValidity());
  });

  const loginModal = $("#loginModal");
  const memberModal = $("#memberModal");
  // REMEMBER MEMBER EMAIL
  const memberEmail = $("#memberEmail");
  const rememberEmail = $("#rememberMemberEmail");
  const savedEmail = localStorage.getItem("ppt_member_email");

  if (savedEmail && memberEmail && rememberEmail) {
    memberEmail.value = savedEmail;
    rememberEmail.checked = true;
  }

  rememberEmail?.addEventListener("change", () => {
    if (rememberEmail.checked) {
      localStorage.setItem("ppt_member_email", memberEmail.value.trim());
    } else {
      localStorage.removeItem("ppt_member_email");
    }
  });

  memberEmail?.addEventListener("input", () => {
    if (rememberEmail?.checked) {
      localStorage.setItem("ppt_member_email", memberEmail.value.trim());
    }
  });
  // Admin email remember-me (email only; never store passwords)
  const adminEmailInput = $("#adminEmail");
  const rememberAdminEmail = $("#rememberAdminEmail");
  const savedAdminEmail = localStorage.getItem("ppt_admin_email");
  if (savedAdminEmail && adminEmailInput && rememberAdminEmail) {
    adminEmailInput.value = savedAdminEmail;
    rememberAdminEmail.checked = true;
  }
  rememberAdminEmail?.addEventListener("change", () => {
    if (rememberAdminEmail.checked) {
      localStorage.setItem("ppt_admin_email", adminEmailInput?.value.trim() || "");
    } else {
      localStorage.removeItem("ppt_admin_email");
    }
  });
  adminEmailInput?.addEventListener("input", () => {
    if (rememberAdminEmail?.checked) {
      localStorage.setItem("ppt_admin_email", adminEmailInput.value.trim());
    }
  });

  // Shared secure password-recovery flow for member and admin accounts
  const recoveryModal = $("#recoveryModal");
  const recoveryEmail = $("#recoveryEmail");
  const recoveryRequestForm = $("#recoveryRequestForm");
  const recoveryUpdateForm = $("#recoveryUpdateForm");
  $("#adminForgotPasswordBtn")?.addEventListener("click", () => {
    if (recoveryEmail) recoveryEmail.value = adminEmailInput?.value.trim() || "";
    $("#recoveryTitle").textContent = "Reset admin password";
    $("#recoveryMessage").textContent = "Enter your admin account email to receive a secure password reset link.";
    recoveryRequestForm?.style.setProperty("display", "block");
    recoveryUpdateForm?.style.setProperty("display", "none");
    recoveryModal?.classList.add("show");
  });
  $("#forgotPasswordBtn")?.addEventListener("click", () => {
    if (recoveryEmail) recoveryEmail.value = $("#memberEmail")?.value.trim() || "";
    $("#recoveryTitle").textContent = "Reset password";
    $("#recoveryMessage").textContent = "Enter your account email to receive a secure password reset link.";
    recoveryRequestForm?.style.setProperty("display", "block");
    recoveryUpdateForm?.style.setProperty("display", "none");
    recoveryModal?.classList.add("show");
  });
  let recoveryRequestInFlight = false;
  let recoveryCooldownTimer = null;
  let recoveryCooldownUntil = 0;
  const recoveryButton = $("#sendRecoveryBtn");
  const startRecoveryCooldown = (seconds = 60) => {
    recoveryCooldownUntil = Date.now() + seconds * 1000;
    window.clearInterval(recoveryCooldownTimer);
    const updateRecoveryButton = () => {
      const remaining = Math.max(0, Math.ceil((recoveryCooldownUntil - Date.now()) / 1000));
      if (recoveryButton) {
        recoveryButton.disabled = remaining > 0 || recoveryRequestInFlight;
        recoveryButton.textContent = remaining > 0
          ? `Try again in ${remaining}s`
          : "Send reset link";
      }
      if (!remaining) window.clearInterval(recoveryCooldownTimer);
    };
    updateRecoveryButton();
    recoveryCooldownTimer = window.setInterval(updateRecoveryButton, 1000);
  };

  recoveryButton?.addEventListener("click", async () => {
    const email = recoveryEmail?.value.trim();
    if (!email) { alert("Enter your registered email."); return; }
    if (recoveryRequestInFlight || Date.now() < recoveryCooldownUntil) return;
    recoveryRequestInFlight = true;
    if (recoveryButton) {
      recoveryButton.disabled = true;
      recoveryButton.textContent = "Sending…";
    }
    try {
      const client = await loadSupabase();
      const redirectTo = window.location.origin + window.location.pathname;
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      alert("If this email is registered, a password reset link has been sent.");
      recoveryModal?.classList.remove("show");
      startRecoveryCooldown(60);
    } catch (error) {
      const message = String(error.message || "");
      if (error.status === 429 || /rate.?limit|too many requests|over_email_send_rate_limit/i.test(message)) {
        startRecoveryCooldown(60);
        alert("Email limit reached. Please wait before requesting another reset link.");
      } else {
        alert(error.message || "Could not send password reset email.");
      }
    } finally {
      recoveryRequestInFlight = false;
      if (Date.now() >= recoveryCooldownUntil && recoveryButton) {
        recoveryButton.disabled = false;
        recoveryButton.textContent = "Send reset link";
      }
    }
  });
  $("#updatePasswordBtn")?.addEventListener("click", async () => {
    const password = $("#newPassword")?.value || "";
    const confirm = $("#confirmNewPassword")?.value || "";
    if (password.length < 8) { alert("Password must be at least 8 characters."); return; }
    if (password !== confirm) { alert("Passwords do not match."); return; }
    try {
      const client = await loadSupabase();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      alert("Password updated successfully. Please sign in again.");
      await client.auth.signOut();
      window.location.href = window.location.pathname;
    } catch (error) {
      alert(error.message || "Could not update password.");
    }
  });
  $("#closeRecoveryModal")?.addEventListener("click", () => recoveryModal?.classList.remove("show"));
  const authClientForRecovery = await loadSupabase();
  authClientForRecovery.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      $("#recoveryTitle").textContent = "Set a new password";
      $("#recoveryMessage").textContent = "Choose a new password for your account.";
      recoveryRequestForm?.style.setProperty("display", "none");
      recoveryUpdateForm?.style.setProperty("display", "block");
      recoveryModal?.classList.add("show");
    }
  });

  // MEMBERSHIP DECLARATION GATE
  const declarationModal = $("#declarationModal");
  const declarationAccept = $("#declarationAccept");
  const acceptDeclaration = $("#acceptDeclaration");
  const declarationPlan = $("#declarationPlan");
  let selectedMembershipPlan = "";

  document.querySelectorAll(".pay[data-plan]").forEach(button => {
    button.addEventListener("click", () => {
      selectedMembershipPlan = button.dataset.plan || "";
      if (declarationPlan) {
        declarationPlan.textContent = "Selected plan: " +
          button.closest(".plan")?.querySelector("h3")?.textContent +
          ". Please accept the declaration before continuing.";
      }
      if (declarationAccept) declarationAccept.checked = false;
      if (acceptDeclaration) acceptDeclaration.disabled = true;
      declarationModal?.classList.add("show");
      declarationModal?.setAttribute("aria-hidden", "false");
    });
  });

  declarationAccept?.addEventListener("change", () => {
    if (acceptDeclaration) acceptDeclaration.disabled = !declarationAccept.checked;
  });

  const closeDeclarationModal = () => {
    declarationModal?.classList.remove("show");
    declarationModal?.setAttribute("aria-hidden", "true");
  };
  $("#closeDeclaration")?.addEventListener("click", closeDeclarationModal);
  declarationModal?.addEventListener("click", event => {
    if (event.target === declarationModal) closeDeclarationModal();
  });

  acceptDeclaration?.addEventListener("click", async () => {
    if (!declarationAccept?.checked || !selectedMembershipPlan) return;
    closeDeclarationModal();
    try { await openPaymentApplication(selectedMembershipPlan); }
    catch (error) { alert(error.message || "Unable to open payment form."); }
  });

  $("#closePayment")?.addEventListener("click", () => {
    $("#paymentModal")?.classList.remove("show");
    $("#paymentModal")?.setAttribute("aria-hidden", "true");
  });
  $("#paymentModal")?.addEventListener("click", event => {
    if (event.target === $("#paymentModal")) {
      $("#paymentModal").classList.remove("show");
      $("#paymentModal").setAttribute("aria-hidden", "true");
    }
  });
  $("#paymentApplicationForm")?.addEventListener("submit", submitPaymentApplication);
  $("#applyPaymentCoupon")?.addEventListener("click", applyPaymentCoupon);
  $("#adminCreateCoupon")?.addEventListener("click", adminCreateCoupon);

  $("#closePaymentStatus")?.addEventListener("click", () => {
    $("#paymentStatusOverlay")?.classList.remove("show", "is-approved");
    $("#paymentStatusOverlay")?.setAttribute("aria-hidden", "true");
  });

  // Admin Logout
  $("#adminLogoutBtn")?.addEventListener(
    "click",
    async () => {
      try {
        const client = await loadSupabase();

        const { error } = await client.auth.signOut();

        if (error) throw error;

        window.location.reload();

      } catch (error) {
        alert(error.message || "Logout failed.");
      }
    }
  );

  // Admin dashboard actions
  $("#addTradeBtn")?.addEventListener("click", adminShowTradeForm);
  $("#viewTradesBtn")?.addEventListener("click", () => adminLoadTrades().catch(e => alert(e.message)));
  $("#manageMembersBtn")?.addEventListener("click", () => adminLoadMembers().catch(e => alert(e.message)));
  $("#fetchTelegramChannelsBtn")?.addEventListener("click", adminLoadTelegramChannels);
  document.querySelectorAll("[data-payment-status]").forEach(button => {
    button.addEventListener("click", () => adminLoadPaymentApplications(button.dataset.paymentStatus).then(() => adminRefreshPaymentApplicationCounts()).catch(e => alert(e.message)));
  });
  $("#adminBackupBtn")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const original = button.textContent;
    button.disabled = true;
    button.textContent = "Preparing backup…";
    try {
      const client = await loadSupabase();
      const { data: sessionData } = await client.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error("Admin session expired. Please sign in again.");
      const response = await fetch("https://profit-pulse-trader-backend.onrender.com/admin/backup", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || `Backup failed (${response.status})`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `profit-pulse-backup-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      alert("Backup downloaded. Keep it in a safe location.");
    } catch (error) {
      alert(error.message);
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  });

  // Admin popup
  $("#closeModal")?.addEventListener("click", () => {
    loginModal?.classList.remove("show");
  });

  // Admin Login button
  $("#adminOpen")?.addEventListener("click", () => {
    memberModal?.classList.remove("show");
    loginModal?.classList.add("show");
  });

  // Member Login buttons
  ["loginOpen", "memberOpen"].forEach(id => {
    document.getElementById(id)?.addEventListener(
      "click",
      () => {
        loginModal?.classList.remove("show");
        memberModal?.classList.add("show");
      }
    );
  });

  // Close member popup
  $("#closeMemberModal")?.addEventListener("click", () => {
    memberModal?.classList.remove("show");
  });

  // Member Login / Sign Up tabs.
  const setMemberAuthView = (view) => {
    const signup = view === "signup";
    document.getElementById("memberLoginView")?.toggleAttribute("hidden", signup);
    document.getElementById("memberSignupView")?.toggleAttribute("hidden", !signup);
    document.getElementById("memberLoginTab")?.classList.toggle("active", !signup);
    document.getElementById("memberSignupTab")?.classList.toggle("active", signup);
    document.getElementById("memberLoginTab")?.setAttribute("aria-selected", String(!signup));
    document.getElementById("memberSignupTab")?.setAttribute("aria-selected", String(signup));
  };
  document.getElementById("memberLoginTab")?.addEventListener("click", () => setMemberAuthView("login"));
  document.getElementById("memberSignupTab")?.addEventListener("click", () => setMemberAuthView("signup"));
  document.getElementById("showMemberSignup")?.addEventListener("click", () => setMemberAuthView("signup"));
  document.getElementById("showMemberLogin")?.addEventListener("click", () => setMemberAuthView("login"));
  document.getElementById("memberSignupForm")?.addEventListener("submit", memberSignUp);
  document.querySelectorAll("[data-google-auth]").forEach(button => {
    button.addEventListener("click", () => memberGoogleAuth(button));
  });

  // Member login: button click or Enter from either credential field.
  const submitMemberLogin = () => memberLogin();
  $("#memberLoginBtn")?.addEventListener("click", submitMemberLogin);
  ["memberEmail", "memberPassword"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitMemberLogin();
      }
    });
  });

  // Admin login: button click or Enter submits the credentials.
  const submitAdminLogin = () => adminLogin(
    document.getElementById("adminEmail")?.value || "",
    document.getElementById("adminPassword")?.value || ""
  );
  $("#adminLoginBtn")?.addEventListener("click", submitAdminLogin);
  ["adminEmail", "adminPassword"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitAdminLogin();
      }
    });
  });

  // Close popup on outside click
  [loginModal, memberModal].forEach(modal => {
    modal?.addEventListener("click", event => {
      if (event.target === modal) {
        modal.classList.remove("show");
      }
    });
  });

  // Admin Login stays hidden on the public site. The private /admin route opens the login modal.
  setAdminNavState(false);
  const adminRoute = new URLSearchParams(window.location.search).get("admin");
  if (adminRoute === "1") {
    loginModal?.classList.add("show");
    window.setTimeout(() => document.getElementById("adminEmail")?.focus(), 100);
  }

  const year = $("#year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // Show the confirmation acknowledgement immediately; finish auth cleanup
  // and session checks in the background so the user can proceed to login.
  if (signupConfirmationReturn) {
    window.history.replaceState({}, document.title, window.location.pathname);
    window.setTimeout(() => {
      alert("Email verification link opened. Your account confirmation is being completed. Please log in with your email and password to continue.");
      document.getElementById("memberLoginTab")?.click();
      memberModal?.classList.add("show");
    }, 80);
  }

  loadSupabase()
    .then(async client => {
      // Load public stats without blocking auth/session restoration.
      loadPublicPerformance(client).catch(error =>
        console.error("Public performance:", error.message)
      );

      const { data, error } = await client.auth.getSession();
      if (error) throw error;

      if (signupConfirmationReturn) {
        // Do not silently sign the user in after email confirmation.
        if (data.session) await client.auth.signOut();
      } else if (data.session?.access_token) {
        // Restore admin accounts through their allow-list, not the member dashboard.
        const { data: adminRecord, error: adminCheckError } = await client
          .from("admin_users")
          .select("user_id")
          .eq("user_id", data.session.user.id)
          .maybeSingle();
        if (adminCheckError) throw adminCheckError;
        if (adminRecord) await adminLogin("", "", data.session);
        else await memberLogin(data.session, true);
      }
    })
    .catch(error =>
      console.error("Supabase:", error.message)
    );
});


// PROFIT PULSE DAILY WISDOM — rotates at 07:00 Asia/Kolkata.
(() => {
  const quotes = [
    {topic:"DISCIPLINE & PATIENCE",quote:"Good Morning! Consistency is built by following your process, not by chasing every market move.",author:"Profit Pulse Trader"},
    {topic:"RISK MANAGEMENT",quote:"Good Morning! Protecting your capital is a decision you make before the market tests you.",author:"Profit Pulse Trader"},
    {topic:"TRADING PSYCHOLOGY",quote:"Good Morning! A missed trade costs nothing; a forced trade can cost your discipline.",author:"Profit Pulse Trader"},
    {topic:"PROCESS OVER OUTCOME",quote:"Good Morning! Judge your trading by the quality of your decisions, not one day's result.",author:"Profit Pulse Trader"},
    {topic:"PATIENCE",quote:"Good Morning! Waiting for a clear setup is also a trading decision.",author:"Profit Pulse Trader"},
    {topic:"CONSISTENCY",quote:"Good Morning! Small, repeatable decisions create stronger habits than occasional bold moves.",author:"Profit Pulse Trader"},
    {topic:"EMOTIONAL CONTROL",quote:"Good Morning! The market does not owe us an opportunity; discipline helps us choose when to participate.",author:"Profit Pulse Trader"},
    {topic:"LEARNING",quote:"Good Morning! Review your process, learn from the chart, and let every session make you more prepared.",author:"Profit Pulse Trader"}
  ];
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const p = Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const day = p.year+"-"+p.month+"-"+p.day;
  const quoteIndex = Math.floor(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day))/86400000)%quotes.length;
  const quote = quotes[quoteIndex];
  const quoteEl = document.getElementById("dailyQuote");
  if (!quoteEl) return;
  // Before 07:00, retain yesterday's quote; switch to today's quote at 07:00 IST.
  const todayKey = "ppt_daily_wisdom_"+day;
  let selected = quote;
  if (Number(p.hour)<7) {
    const previous = new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)-1));
    const prevKey = previous.toISOString().slice(0,10);
    const prevIndex = Math.floor(Date.UTC(previous.getUTCFullYear(),previous.getUTCMonth(),previous.getUTCDate())/86400000)%quotes.length;
    selected = quotes[(prevIndex+quotes.length)%quotes.length];
    try { localStorage.setItem("ppt_daily_wisdom_pending",todayKey); } catch(_) {}
  } else {
    try { localStorage.setItem("ppt_daily_wisdom_pending",todayKey); } catch(_) {}
  }
  const topic = document.getElementById("wisdomTopic");
  const author = document.getElementById("dailyQuoteAuthor");
  const date = document.getElementById("dailyQuoteDate");
  const share = document.getElementById("shareDailyQuote");
  if(topic) topic.textContent=selected.topic;
  quoteEl.textContent=selected.quote;
  if(author) author.textContent="— "+selected.author;
  if(date) date.textContent="Daily refresh · 7:00 AM IST · "+day;
  const url="https://wa.me/?text="+encodeURIComponent(selected.quote+"\n\n#ProfitPulseTrader");
  if(share) share.href=url;
  document.getElementById("copyDailyQuote")?.addEventListener("click",async()=>{
    try { await navigator.clipboard.writeText(selected.quote+" — "+selected.author); const b=document.getElementById("copyDailyQuote"); b.textContent="Copied"; setTimeout(()=>b.textContent="Copy quote",1600); }
    catch(_) { window.prompt("Copy today's quote",selected.quote+" — "+selected.author); }
  });
  // Keep the page in sync if it remains open across 07:00 IST.
  const nextRefresh=()=>{const now=new Date();const local=new Date(now.toLocaleString("en-US",{timeZone:"Asia/Kolkata"}));const target=new Date(local);target.setHours(7,0,0,0);if(target<=local)target.setDate(target.getDate()+1);return target-local;};
  window.setTimeout(()=>window.location.reload(),nextRefresh());
})();
