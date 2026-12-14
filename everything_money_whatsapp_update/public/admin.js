import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const message = document.getElementById("admin-message");
const content = document.getElementById("admin-content");
let client;
let dashboard;

function showMessage(text, kind = "") {
  message.textContent = text;
  message.className = "admin-message" + (kind ? " " + kind : "");
}
function money(value) {
  return value == null || value === "" ? "Not set" : "₦" + Number(value).toLocaleString("en-NG");
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
}
async function saveSetting(key, value) {
  const { error } = await client.rpc("admin_save_setting", { p_key: key, p_value: value });
  if (error) throw error;
  showMessage("Your changes have been saved.", "success");
}
async function loadDashboard() {
  const { data, error } = await client.rpc("admin_get_dashboard");
  if (error) throw error;
  dashboard = data || {};
  const settings = dashboard.settings || {};
  document.getElementById("standard-price").value = settings.standard_price?.amount ?? 10000;
  document.getElementById("premium-price").value = settings.premium_price?.amount ?? "";
  document.getElementById("colour-primary").value = settings.appearance?.primary || "#102b46";
  document.getElementById("colour-secondary").value = settings.appearance?.secondary || "#16835d";
  document.getElementById("colour-accent").value = settings.appearance?.accent || "#e4c36c";
  document.getElementById("announcement-text").value = settings.announcement?.message || "";
  document.getElementById("announcement-visible").checked = settings.announcement?.visible !== false;
  renderRequests(dashboard.requests || []);
  renderMembers(dashboard.members || []);
}
function renderRequests(requests) {
  const root = document.getElementById("admin-requests");
  root.replaceChildren();
  if (!requests.length) {
    root.textContent = "There are currently no pending upgrade requests.";
    return;
  }
  for (const request of requests) {
    const item = document.createElement("article");
    item.className = "admin-item";
    const heading = document.createElement("strong");
    heading.textContent = (request.email || request.user_id) + " — " + String(request.requested_tier).toUpperCase();
    const detail = document.createElement("p");
    detail.textContent = "Submitted: " + new Date(request.created_at).toLocaleString();
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const approve = document.createElement("button");
    approve.className = "button button-green";
    approve.type = "button";
    approve.textContent = "Approve after payment verification";
    approve.addEventListener("click", async () => {
      const reference = window.prompt("Enter the payment reference you have independently verified:");
      if (!reference || !reference.trim()) return;
      if (!window.confirm("Confirm that this payment has been received and verified before activating this membership?")) return;
      approve.disabled = true;
      try {
        const { error } = await client.rpc("admin_review_upgrade", {
          p_request_id: request.id,
          p_decision: "approved",
          p_payment_reference: reference.trim()
        });
        if (error) throw error;
        showMessage("Membership approved and activated for one year.", "success");
        await loadDashboard();
      } catch (error) {
        showMessage(error.message || "Could not approve this request.", "error");
        approve.disabled = false;
      }
    });
    const reject = document.createElement("button");
    reject.className = "button admin-danger";
    reject.type = "button";
    reject.textContent = "Reject request";
    reject.addEventListener("click", async () => {
      if (!window.confirm("Reject this membership request? The member's current membership will remain unchanged.")) return;
      reject.disabled = true;
      try {
        const { error } = await client.rpc("admin_review_upgrade", {
          p_request_id: request.id,
          p_decision: "rejected",
          p_payment_reference: null
        });
        if (error) throw error;
        showMessage("Upgrade request rejected.", "success");
        await loadDashboard();
      } catch (error) {
        showMessage(error.message || "Could not reject this request.", "error");
        reject.disabled = false;
      }
    });
    actions.append(approve, reject);
    item.append(heading, detail, actions);
    root.append(item);
  }
}
function renderMembers(members) {
  const body = document.getElementById("admin-members");
  body.replaceChildren();
  for (const member of members) {
    const row = document.createElement("tr");
    for (const value of [
      member.email || "No email",
      String(member.tier || "none").toUpperCase(),
      member.status || "not assigned",
      member.created_at ? new Date(member.created_at).toLocaleDateString() : "—"
    ]) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    }
    body.append(row);
  }
  if (!members.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "No member records found.";
    row.append(cell);
    body.append(row);
  }
}

document.querySelectorAll(".admin-tabs button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".admin-tabs button").forEach(item => item.classList.toggle("active", item === button));
    document.querySelectorAll(".admin-panel").forEach(panel => panel.hidden = panel.id !== "panel-" + button.dataset.panel);
  });
});

document.getElementById("save-standard").addEventListener("click", async () => {
  const amount = Number(document.getElementById("standard-price").value);
  if (!Number.isFinite(amount) || amount < 0) return showMessage("Enter a valid Standard price.", "error");
  try { await saveSetting("standard_price", { amount, currency: "NGN", period: "year" }); }
  catch (error) { showMessage(error.message, "error"); }
});
document.getElementById("save-premium").addEventListener("click", async () => {
  const raw = document.getElementById("premium-price").value.trim();
  const amount = raw === "" ? null : Number(raw);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return showMessage("Enter a valid Premium price or leave it blank.", "error");
  try { await saveSetting("premium_price", { amount, currency: "NGN", period: "year" }); }
  catch (error) { showMessage(error.message, "error"); }
});
document.getElementById("save-appearance").addEventListener("click", async () => {
  const appearance = {
    primary: document.getElementById("colour-primary").value,
    secondary: document.getElementById("colour-secondary").value,
    accent: document.getElementById("colour-accent").value
  };
  try { await saveSetting("appearance", appearance); }
  catch (error) { showMessage(error.message, "error"); }
});
document.getElementById("save-announcement").addEventListener("click", async () => {
  const announcement = {
    message: document.getElementById("announcement-text").value.trim(),
    visible: document.getElementById("announcement-visible").checked
  };
  try { await saveSetting("announcement", announcement); }
  catch (error) { showMessage(error.message, "error"); }
});

document.getElementById("admin-logout").addEventListener("click", async () => {
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) return showMessage(error.message, "error");
  window.location.assign("/login.html");
});

(async () => {
  try {
    const configResponse = await fetch("/api/config", { cache: "no-store" });
    if (!configResponse.ok) throw new Error("Could not load account configuration.");
    const config = await configResponse.json();
    client = createClient(config.supabaseUrl, config.supabaseAnonKey);
    const { data: { session } } = await client.auth.getSession();
    if (!session) {
      window.location.assign("/login.html");
      return;
    }
    const { data: isAdmin, error: adminError } = await client.rpc("is_everything_money_admin");
    if (adminError) throw adminError;
    if (!isAdmin) {
      showMessage("Access denied. This account is not registered as an administrator.", "error");
      return;
    }
    await loadDashboard();
    content.hidden = false;
    showMessage("Administrator access verified. Dashboard data loaded.", "success");
    client.auth.onAuthStateChange((_event, nextSession) => {
      if (!nextSession) window.location.assign("/login.html");
    });
  } catch (error) {
    showMessage(error.message || "Could not load the administrator dashboard.", "error");
  }
})();
