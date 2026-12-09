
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

async function loadPublicPerformance(client) {
  const { data, error } = await client.rpc("get_public_performance");

  if (error) {
    console.error(error.message);
    return;
  }

  const rows = data || [];
  const trades = rows.reduce((s, r) => s + Number(r.closed_trades || 0), 0);
  const wins = rows.reduce((s, r) => s + Number(r.wins || 0), 0);
  const losses = rows.reduce((s, r) => s + Number(r.losses || 0), 0);
  const rate = trades ? ((wins / trades) * 100).toFixed(1) + "%" : "—";

  ["pubTrades", "sTrades"].forEach(id => setText(id, trades));
  ["pubWin", "sWin"].forEach(id => setText(id, rate));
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

    [
      row.month || "",
      row.closed_trades ?? 0,
      row.wins ?? 0,
      row.losses ?? 0,
      Number(row.win_rate || 0).toFixed(1) + "%"
    ].forEach(value => {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

async function adminLogin(email, password) {
  try {
    const client = await loadSupabase();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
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

 document.getElementById("adminDashboard")?.style.setProperty("display", "block");
document.getElementById("adminDashboard")?.scrollIntoView({ behavior: "smooth" });
 document.getElementById("loginModal")?.classList.remove("show");} catch (error) {
    alert(error.message || "Admin login failed.");
  }
}

async function memberLogin() {
  try {
    const email = $("#memberEmail")?.value.trim();
    const password = $("#memberPassword")?.value;

    if (!email || !password) {
      alert("Enter your email and password.");
      return;
    }

    const client = await loadSupabase();
    const { error } = await client.auth.signInWithPassword({ email, password });

    if (error) throw error;

    alert("Login successful. Subscription access verification is the next step.");
  } catch (error) {
    alert(error.message || "Member login failed.");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const loginModal = $("#loginModal");
  const memberModal = $("#memberModal");
  // Admin Logout
  $("#adminLogoutBtn")?.addEventListener("click", async () => {
    try {
      const client = await loadSupabase();
      const { error } = await client.auth.signOut();

      if (error) throw error;

      $("#adminDashboard")?.style.setProperty("display", "none");
      window.scrollTo({ top: 0, behavior: "smooth" });
      alert("Admin logged out successfully.");
    } catch (error) {
      alert(error.message || "Logout failed.");
    }
  });
  // Admin popup
  $("#closeModal")?.addEventListener("click", () => {
    loginModal?.classList.remove("show");
  });
  // Admin Login button opens Admin popup
  $("#adminOpen")?.addEventListener("click", () => {
    memberModal?.classList.remove("show");
    loginModal?.classList.add("show");
  });
  // Both Member Login buttons open the member popup
  ["loginOpen", "memberOpen"].forEach(id => {
    document.getElementById(id)?.addEventListener("click", () => {
      loginModal?.classList.remove("show");
      memberModal?.classList.add("show");
    });
  });

  // Close member popup
  $("#closeMemberModal")?.addEventListener("click", () => {
    memberModal?.classList.remove("show");
  });

  // Member login
  $("#memberLoginBtn")?.addEventListener("click", memberLogin);

  // Close popup when clicking outside
  [loginModal, memberModal].forEach(modal => {
    modal?.addEventListener("click", event => {
      if (event.target === modal) modal.classList.remove("show");
    });
  });

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  loadSupabase()
    .then(client => loadPublicPerformance(client))
    .catch(error => console.error("Supabase:", error.message));
});
