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

  if (heroGrid && !document.getElementById("pubPnl")) {
    const metric = document.createElement("div");
    const label = document.createElement("small");
    const value = document.createElement("strong");

    label.textContent = "Realized P&L";
    value.id = "pubPnl";
    value.textContent = "₹0";

    metric.append(label, value);
    heroGrid.appendChild(metric);
  }

  const stats = document.querySelector("#performance .stats");

  if (stats && !document.getElementById("sPnl")) {
    const article = document.createElement("article");
    const label = document.createElement("small");
    const value = document.createElement("b");

    label.textContent = "All-time realized P&L";
    value.id = "sPnl";
    value.textContent = "₹0";

    article.append(label, value);
    stats.appendChild(article);
  }

  const monthlyPanel =
    document.getElementById("monthlyRows")?.closest(".panel");

  if (monthlyPanel && !document.getElementById("weeklyRows")) {
    const panel = document.createElement("div");
    panel.className = "panel";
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

  renderPerformanceRows(
    "weeklyRows",
    rows.filter(row => row.period_type === "weekly"),
    {
      day: "2-digit",
      month: "short",
      year: "numeric"
    },
    "No eligible closed trades this week yet."
  );

  renderPerformanceRows(
    "monthlyRows",
    rows.filter(row => row.period_type === "monthly"),
    {
      month: "short",
      year: "numeric"
    },
    "No eligible closed trades this month yet."
  );
}

// ADMIN LOGIN
async function adminLogin(email, password) {
  try {
    const client = await loadSupabase();

    const { data, error } =
      await client.auth.signInWithPassword({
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

    if (!admin) {
      await client.auth.signOut();
      alert("Admin access denied.");
      return;
    }

    document.getElementById("adminDashboard")
      ?.style.setProperty("display", "block");

    document.getElementById("adminDashboard")
      ?.scrollIntoView({ behavior: "smooth" });

    document.getElementById("loginModal")
      ?.classList.remove("show");

  } catch (error) {
    alert(error.message || "Admin login failed.");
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

function renderPremiumTradeJournal(panel, trades) {
  const body = panel.querySelector("#premiumTradeRows");
  const count = panel.querySelector("#premiumTradeCount");
  if (!body) return;

  body.replaceChildren();
  if (count) count.textContent = `${trades.length} trade(s) loaded`;

  if (!trades.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 18;
    cell.className = "empty";
    cell.textContent = "No trades found yet. New Telegram trades will appear here.";
    row.appendChild(cell);
    body.appendChild(row);
    return;
  }

  trades.forEach((trade, index) => {
    const row = document.createElement("tr");

    const values = [
      index + 1,
      formatJournalDate(trade.trade_date),
      [trade.instrument, trade.strike_price, trade.option_type]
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
      String(trade.notes || "").trim().toLowerCase().startsWith("created automatically from telegram") ? "—" : (trade.notes || "—")
    ];

    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    });

    body.appendChild(row);
  });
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

  renderPremiumTradeJournal(panel, result.trades || []);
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

  
  // Weekly and monthly realized P&L based on actual booking dates
  const weeklyPnl = bookings
    .filter(booking => {
      const date = new Date(booking.created_at);
      return Number.isFinite(date.getTime()) &&
        date >= monday && date <= now;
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

  const optionsPnl = trades
    .filter(trade => /option|fo|f&o/.test(getTradeSegment(trade)))
    .reduce((sum, trade) => sum + getTradePnl(trade), 0);

  const commoditiesPnl = trades
    .filter(trade => /commodity|mcx/.test(getTradeSegment(trade)))
    .reduce((sum, trade) => sum + getTradePnl(trade), 0);

  const winRate = closed.length
    ? (wins.length / closed.length * 100).toFixed(1) + "%"
    : "—";

  const metrics = [
    ["Overall Net P&L", formatINR(totalPnl)],
    ["Closed Trades", closed.length],
    ["Win Rate", winRate],
    ["Active Calls", active.length],
    ["Weekly P&L", formatINR(weeklyPnl)],
    ["Monthly P&L", formatINR(monthlyPnl)],
    ["Options P&L", formatINR(optionsPnl)],
    ["Commodities P&L", formatINR(commoditiesPnl)],
    ["Wins / Losses", `${wins.length} / ${losses.length}`]
  ];

  const grid = panel.querySelector("#memberMetrics");
  if (!grid) return;

  grid.replaceChildren();

  metrics.forEach(([label, value]) => {
    const card = document.createElement("article");
    const small = document.createElement("small");
    const strong = document.createElement("b");

    small.textContent = label;
    strong.textContent = value;

    card.append(small, strong);
    grid.appendChild(card);
  });

  const note = panel.querySelector("#memberTradeCount");
  if (note) {
    note.textContent =
      `${trades.length} trades loaded · ${active.length} active · ${closed.length} closed`;
  }
}

// LOAD ALL MEMBER JOURNAL PAGES
async function loadMemberTrades(accessToken) {
  const allTrades = [];
  const allBookings = [];
  const pageSize = 100;
  const maxTrades = 10000;

  for (let offset = 0; offset < maxTrades; offset += pageSize) {
    const response = await fetch(
      `https://profit-pulse-trader-backend.onrender.com/member/trades?limit=${pageSize}&offset=${offset}`,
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
        result.message ||
        `Trade Journal request failed (${response.status}).`
      );
    }

    const page = result.trades || [];
    allTrades.push(...page);
allBookings.push(...(result.bookings || []));
    if (page.length < pageSize) break;
  }
return { trades: allTrades, bookings: allBookings };
 }

// MEMBER LOGIN
async function memberLogin() {
  try {
    const email = $("#memberEmail")?.value.trim();
    const password = $("#memberPassword")?.value;

    if (!email || !password) {
      alert("Enter your email and password.");
      return;
    }

    const client = await loadSupabase();

    const { data, error } =
      await client.auth.signInWithPassword({ email, password });

    if (error) throw error;

    const accessToken = data.session?.access_token;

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
      await client.auth.signOut();
      alert("Your membership is inactive or expired.");
      return;
    }

    const membership = result.membership || {};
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
    panel.style.marginTop = "16px";

    panel.innerHTML = `
      <div class="panel-head">
        <div>
          <p class="eyebrow">PREMIUM MEMBER ACCOUNT</p>
          <h3>Welcome to Profit Pulse Trader</h3>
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

    panel.querySelector("#memberPlan").textContent =
      membership.plan || "Premium";

    panel.querySelector("#memberPeriod").textContent =
      membership.billing_period || "—";

    panel.querySelector("#memberExpiry").textContent =
      membership.expires_at
        ? new Date(membership.expires_at).toLocaleDateString("en-IN")
        : "—";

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
          <span class="profile-avatar">P</span>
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

    try {const { trades, bookings } = await loadMemberTrades(accessToken);

      renderMemberDashboard(panel, trades, bookings);
      renderPremiumTradeJournal(panel, trades);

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

      alert(
        "Premium access verified, but trade data could not load: " +
        journalError.message
      );
    }

    alert("Premium access verified. Welcome!");

  } catch (error) {
    alert(error.message || "Member login failed.");
  }
}
// PAGE INITIALIZATION
document.addEventListener("DOMContentLoaded", () => {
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
  // Admin Logout
  $("#adminLogoutBtn")?.addEventListener(
    "click",
    async () => {
      try {
        const client = await loadSupabase();

        const { error } = await client.auth.signOut();

        if (error) throw error;

        $("#adminDashboard")
          ?.style.setProperty("display", "none");

        window.scrollTo({
          top: 0,
          behavior: "smooth"
        });

        alert("Admin logged out successfully.");

      } catch (error) {
        alert(error.message || "Logout failed.");
      }
    }
  );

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

  // Member login
  $("#memberLoginBtn")?.addEventListener(
    "click",
    memberLogin
  );

  // Close popup on outside click
  [loginModal, memberModal].forEach(modal => {
    modal?.addEventListener("click", event => {
      if (event.target === modal) {
        modal.classList.remove("show");
      }
    });
  });

  const year = $("#year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  loadSupabase()
    .then(client => loadPublicPerformance(client))
    .catch(error =>
      console.error("Supabase:", error.message)
    );
});
