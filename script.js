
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

    const response = await fetch(
      "https://profit-pulse-trader-backend.onrender.com/member/access",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${data.session.access_token}`
        }
      }
    );

    if (!response.ok) {
      throw new Error("Subscription verification failed.");
    }

    const result = await response.json();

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

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.style.marginTop = "16px";

    panel.innerHTML = `
      <div class="panel-head">
        <div>
          <p class="eyebrow">PREMIUM MEMBER</p>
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
      <p class="muted">
        Your premium access is verified. Your trade journal will appear here once connected.
      </p>
      <button class="btn" id="memberLogoutBtn" type="button">
        Member Logout
      </button>
    `;

    liveSection.appendChild(panel);

    document.getElementById("memberPlan").textContent =
      membership.plan || "Premium";

    document.getElementById("memberPeriod").textContent =
      membership.billing_period || "—";

    document.getElementById("memberExpiry").textContent =
      membership.expires_at
        ? new Date(membership.expires_at).toLocaleDateString("en-IN")
        : "—";

    $("#memberModal")?.classList.remove("show");

    document.getElementById("memberLogoutBtn")
      ?.addEventListener("click", async () => {
        const { error } = await client.auth.signOut();
        if (error) {
          alert(error.message);
          return;
        }
        window.location.reload();
      });

    alert("Premium access verified. Welcome!");

  } catch (error) {
    alert(error.message || "Member login failed.");
  }
}
// PAGE INITIALIZATION
document.addEventListener("DOMContentLoaded", () => {
  const loginModal = $("#loginModal");
  const memberModal = $("#memberModal");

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
