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


let editingMaterialId = null;

function clearMaterialForm() {
  editingMaterialId = null;
  document.getElementById("material-form-heading").textContent = "Add learning material";
  document.getElementById("material-title").value = "";
  document.getElementById("material-description").value = "";
  document.getElementById("material-category").value = "General";
  document.getElementById("material-tier").value = "free";
  document.getElementById("material-content").value = "";
  document.getElementById("material-published").checked = false;
}
async function loadLearningMaterials() {
  const root = document.getElementById("learning-material-list");
  root.textContent = "Loading learning materials...";
  const { data, error } = await client
    .from("learning_materials")
    .select("id,title,description,category,access_tier,is_published,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  root.replaceChildren();
  if (!data || !data.length) {
    root.textContent = "No learning materials have been added yet.";
    return;
  }
  for (const material of data) {
    const item = document.createElement("article");
    item.className = "admin-item";
    const heading = document.createElement("strong");
    heading.textContent = material.title;
    const detail = document.createElement("p");
    detail.textContent = (material.category || "General") + " · " +
      String(material.access_tier).toUpperCase() + " · " +
      (material.is_published ? "Published" : "Draft");
    const description = document.createElement("p");
    description.textContent = material.description || "No description";
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "button button-outline";
    edit.textContent = "Edit";
    edit.addEventListener("click", async () => {
      const { data: full, error: readError } = await client
        .from("learning_materials").select("*").eq("id", material.id).single();
      if (readError) return showMessage(readError.message, "error");
      editingMaterialId = full.id;
      document.getElementById("material-form-heading").textContent = "Edit learning material";
      document.getElementById("material-title").value = full.title || "";
      document.getElementById("material-description").value = full.description || "";
      document.getElementById("material-category").value = full.category || "General";
      document.getElementById("material-tier").value = full.access_tier || "free";
      document.getElementById("material-content").value = full.content || "";
      document.getElementById("material-published").checked = !!full.is_published;
      document.getElementById("material-title").focus();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button admin-danger";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      if (!window.confirm("Permanently delete this learning material?")) return;
      const { error: deleteError } = await client.from("learning_materials").delete().eq("id", material.id);
      if (deleteError) return showMessage(deleteError.message, "error");
      showMessage("Learning material deleted.", "success");
      if (editingMaterialId === material.id) clearMaterialForm();
      await loadLearningMaterials();
    });
    actions.append(edit, remove);
    item.append(heading, detail, description, actions);
    root.append(item);
  }
}
document.getElementById("save-material").addEventListener("click", async () => {
  const title = document.getElementById("material-title").value.trim();
  if (!title) return showMessage("Enter a title for this learning material.", "error");
  const payload = {
    title,
    description: document.getElementById("material-description").value.trim(),
    category: document.getElementById("material-category").value.trim() || "General",
    access_tier: document.getElementById("material-tier").value,
    content: document.getElementById("material-content").value,
    is_published: document.getElementById("material-published").checked,
    updated_at: new Date().toISOString()
  };
  try {
    let result;
    if (editingMaterialId) {
      result = await client.from("learning_materials").update(payload).eq("id", editingMaterialId);
    } else {
      payload.created_by = (await client.auth.getUser()).data.user?.id;
      result = await client.from("learning_materials").insert(payload);
    }
    if (result.error) throw result.error;
    showMessage("Learning material saved.", "success");
    clearMaterialForm();
    await loadLearningMaterials();
  } catch (error) {
    showMessage(error.message || "Could not save learning material.", "error");
  }
});
document.getElementById("cancel-material").addEventListener("click", clearMaterialForm);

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
    await loadLearningMaterials();
    content.hidden = false;
    showMessage("Administrator access verified. Dashboard data loaded.", "success");
    client.auth.onAuthStateChange((_event, nextSession) => {
      if (!nextSession) window.location.assign("/login.html");
    });
  } catch (error) {
    showMessage(error.message || "Could not load the administrator dashboard.", "error");
  }
})();
