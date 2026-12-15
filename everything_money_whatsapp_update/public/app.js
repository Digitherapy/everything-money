import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

let supabaseClientPromise;
async function getSupabase() {
  if (!supabaseClientPromise) {
    supabaseClientPromise = (async () => {
      const response = await fetch("/api/config");
      if (!response.ok) throw new Error("The website could not load its sign-in settings.");
      const config = await response.json();
      if (!config.supabaseUrl || !config.supabaseAnonKey) {
        throw new Error("Account services are not configured yet.");
      }
      return createClient(config.supabaseUrl, config.supabaseAnonKey);
    })();
  }
  return supabaseClientPromise;
}

// Public homepage settings: load the safe, read-only settings exposed by Supabase.
if (document.querySelector(".hero") && document.getElementById("communities")) {
  (async () => {
    try {
      const client = await getSupabase();
      const { data: settings, error } = await client.rpc("get_public_site_settings");
      if (error) throw error;
      if (!settings || typeof settings !== "object") return;

      const appearance = settings.appearance || {};
      if (appearance.primary) document.documentElement.style.setProperty("--em-primary", appearance.primary);
      if (appearance.secondary) document.documentElement.style.setProperty("--em-secondary", appearance.secondary);
      if (appearance.accent) document.documentElement.style.setProperty("--em-accent", appearance.accent);

      const formatNaira = (amount) => new Intl.NumberFormat("en-NG", {
        style: "currency", currency: "NGN", maximumFractionDigits: 0
      }).format(Number(amount));

      const standardPrice = document.querySelector("#communities .plan:nth-child(2) .price");
      if (standardPrice && settings.standard_price) {
        standardPrice.replaceChildren(document.createTextNode(formatNaira(settings.standard_price.amount)));
        const period = document.createElement("small");
        period.textContent = " / " + (settings.standard_price.period || "year");
        standardPrice.append(period);
      }

      const premiumPrice = document.querySelector("#communities .plan:nth-child(3) .price");
      if (premiumPrice && settings.premium_price) {
        const amount = settings.premium_price.amount;
        premiumPrice.textContent = amount === null || amount === undefined || amount === ""
          ? "Price to be announced"
          : formatNaira(amount) + " / " + (settings.premium_price.period || "year");
      }

      const announcement = settings.announcement || {};
      if (announcement.visible && announcement.message) {
        const bar = document.createElement("div");
        bar.className = "announcement-bar";
        bar.textContent = announcement.message;
        const main = document.querySelector("main");
        if (main) main.before(bar);
      }
    } catch (error) {
      console.error("Could not load public website settings:", error);
    }
  })();
}

// Homepage: show account actions that match the current Supabase session.
const headerActions = document.querySelector(".header-actions");
if (headerActions) {
  (async () => {
    try {
      const client = await getSupabase();
      const renderAccountActions = (session) => {
        headerActions.replaceChildren();
        if (session) {
          const dashboard = document.createElement("a");
          dashboard.className = "button button-outline";
          dashboard.href = "/welcome.html";
          dashboard.textContent = "My Dashboard";
          const logout = document.createElement("button");
          logout.className = "button";
          logout.type = "button";
          logout.textContent = "Log out";
          logout.addEventListener("click", async () => {
            logout.disabled = true;
            logout.textContent = "Logging out...";
            const { error } = await client.auth.signOut();
            if (error) {
              logout.disabled = false;
              logout.textContent = "Log out";
              window.alert("Could not log out: " + error.message);
              return;
            }
            window.location.assign("/");
          });
          headerActions.append(dashboard, logout);
        } else {
          const login = document.createElement("a");
          login.className = "button button-outline";
          login.href = "/login.html";
          login.textContent = "Log in";
          const join = document.createElement("a");
          join.className = "button";
          join.href = "#communities";
          join.textContent = "Join a community";
          headerActions.append(login, join);
        }
      };
      const { data: { session } } = await client.auth.getSession();
      renderAccountActions(session);
      client.auth.onAuthStateChange((_event, nextSession) => renderAccountActions(nextSession));
    } catch (error) {
      // Keep the original public navigation usable if authentication services are unavailable.
      console.error("Could not check member session:", error);
    }
  })();
}

const form = document.getElementById("auth-form");
if (form) {
  const title = document.getElementById("auth-title");
  const description = document.getElementById("auth-description");
  const submit = document.getElementById("auth-submit");
  const message = document.getElementById("auth-message");
  const password = document.getElementById("password");
  const membershipChoice = document.getElementById("membership-choice");
  const loginTab = document.getElementById("login-tab");
  const signupTab = document.getElementById("signup-tab");
  let mode = "login";

  function setMessage(text, kind = "") {
    message.textContent = text;
    message.className = "auth-message" + (kind ? " " + kind : "");
  }

  function setMode(nextMode) {
    mode = nextMode;
    const signingUp = mode === "signup";
    title.textContent = signingUp ? "Create your account." : "Welcome back.";
    description.textContent = signingUp
      ? "Create a free account to begin your financial learning journey."
      : "Sign in to continue your financial learning journey.";
    submit.textContent = signingUp ? "Create account" : "Log in";
    membershipChoice.hidden = !signingUp;
    password.autocomplete = signingUp ? "new-password" : "current-password";
    loginTab.classList.toggle("active", !signingUp);
    signupTab.classList.toggle("active", signingUp);
    setMessage("");
  }

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    setMessage(mode === "signup" ? "Creating your account..." : "Signing you in...");
    try {
      const client = await getSupabase();
      const email = document.getElementById("email").value.trim();
      const passwordValue = password.value;
      if (mode === "signup") {
        const selectedTier = form.querySelector('input[name="membership-tier"]:checked')?.value || "free";
        const { data, error } = await client.auth.signUp({
          email,
          password: passwordValue,
          options: {
            emailRedirectTo: window.location.origin + "/welcome.html",
            data: { selected_membership_tier: selectedTier }
          }
        });
        if (error) throw error;
        if (data.session) {
          if (selectedTier === "free") {
            setMessage("Your Free account is ready. Opening your welcome page...", "success");
          } else {
            setMessage("Your account has been created with a " + selectedTier + " plan request. Paid access will remain locked until payment is verified.", "success");
          }
          window.location.assign("/welcome.html");
        } else {
          const planNote = selectedTier === "free" ? "Your Free membership will be activated after account verification." : "Your " + selectedTier + " plan request will remain pending until payment is verified.";
          setMessage("Registration received. " + planNote + " Check your email for the verification link, then log in.", "success");
          setMode("login");
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password: passwordValue });
        if (error) throw error;
        setMessage("You are signed in. Opening your welcome page...", "success");
        window.location.assign("/welcome.html");
      }
    } catch (error) {
      setMessage(error.message || "Something went wrong. Please try again.", "error");
    } finally {
      submit.disabled = false;
    }
  });

  getSupabase().catch((error) => setMessage(error.message, "error"));
}


// Member welcome page: show roadmap collections according to the signed-in member's tier.
const roadmapStatus = document.getElementById("roadmap-access-status");
if (roadmapStatus) {
  const freeRoadmaps = document.getElementById("free-roadmaps");
  const standardRoadmaps = document.getElementById("standard-roadmaps");
  const hideRoadmaps = () => {
    if (freeRoadmaps) freeRoadmaps.hidden = true;
    if (standardRoadmaps) standardRoadmaps.hidden = true;
    roadmapStatus.textContent = "Please log in to view the roadmaps available to your membership.";
  };
  getSupabase().then((client) => {
    client.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") hideRoadmaps();
    });
  }).catch(() => {});
  (async () => {
    try {
      const client = await getSupabase();
      const { data: { session } } = await client.auth.getSession();
      if (!session) {
        roadmapStatus.textContent = "Please log in to view the roadmaps available to your membership.";
        return;
      }
      const { data: membership, error } = await client
        .from("memberships")
        .select("membership_tier, membership_status, expiry_date")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (error) throw error;
      if (!membership || membership.membership_status !== "active" ||
          (membership.expiry_date && new Date(membership.expiry_date) < new Date())) {
        roadmapStatus.textContent = "Your membership is not currently active. Please contact Everything Money support for assistance.";
        return;
      }
      const tier = String(membership.membership_tier || "free").toLowerCase();
      const upgradePanel = document.getElementById("membership-upgrade-panel");
      if (upgradePanel) {
        upgradePanel.hidden = false;
        upgradePanel.replaceChildren();
        const heading = document.createElement("strong");
        heading.textContent = "Your membership: " + tier.charAt(0).toUpperCase() + tier.slice(1);
        const detail = document.createElement("p");
        detail.textContent = "You can request a membership upgrade here. Your current access will remain unchanged until payment and membership activation are confirmed.";
        upgradePanel.append(heading, detail);
        if (tier === "free" || tier === "standard") {
          const { data: requests, error: requestError } = await client
            .from("membership_upgrade_requests")
            .select("requested_tier, request_status, created_at")
            .eq("user_id", session.user.id)
            .eq("request_status", "pending")
            .order("created_at", { ascending: false })
            .limit(1);
          if (requestError) throw requestError;
          if (requests && requests.length) {
            const pending = document.createElement("p");
            pending.textContent = "Your request to join " + requests[0].requested_tier.toUpperCase() + " is pending review. Your current membership remains active.";
            upgradePanel.append(pending);
          } else {
            const targets = tier === "free" ? ["standard", "premium"] : ["premium"];
            for (const target of targets) {
              const button = document.createElement("button");
              button.type = "button";
              button.className = "button button-green";
              button.style.marginRight = "0.5rem";
              button.textContent = "Request " + target.charAt(0).toUpperCase() + target.slice(1);
              button.addEventListener("click", async () => {
                button.disabled = true;
                button.textContent = "Submitting...";
                const { error: upgradeError } = await client.rpc("request_membership_upgrade", { requested_tier: target });
                if (upgradeError) {
                  detail.textContent = upgradeError.message || "Your request could not be submitted. Please try again.";
                  button.disabled = false;
                  button.textContent = "Request " + target.charAt(0).toUpperCase() + target.slice(1);
                  return;
                }
                detail.textContent = "Your " + target.toUpperCase() + " upgrade request has been submitted. Your current membership remains active while payment and activation are reviewed.";
                for (const control of upgradePanel.querySelectorAll("button")) control.disabled = true;
              });
              upgradePanel.append(button);
            }
          }
        } else {
          detail.textContent = "Your Premium membership is the highest available tier.";
        }
      }
      document.getElementById("free-roadmaps").hidden = false;
      if (tier === "standard" || tier === "premium") {
        document.getElementById("standard-roadmaps").hidden = false;
        roadmapStatus.textContent = "Your " + tier.charAt(0).toUpperCase() + tier.slice(1) +
          " membership is active. You can access the Free and Standard roadmaps below.";
      } else {
        roadmapStatus.textContent = "Your Free membership is active. The Free roadmaps are available below; Standard roadmaps are reserved for Standard and Premium members.";
      }
    } catch (error) {
      console.error("Could not load roadmap access:", error);
      roadmapStatus.textContent = "Membership check error: " + (error.message || "Unknown error. Please try again.");
    }
  })();
}


// Load protected lesson content from the server after membership verification.
const roadmapContent = document.getElementById("roadmap-content");
const lessonStatus = document.getElementById("roadmap-status");
if (roadmapContent && lessonStatus) {
  (async () => {
    try {
      const client = await getSupabase();
      const { data: { session } } = await client.auth.getSession();
      if (!session) {
        lessonStatus.textContent = "Please log in with your Everything Money account to access this lesson.";
        const link = document.createElement("a");
        link.className = "button";
        link.href = "/login.html";
        link.textContent = "Log in";
        lessonStatus.append(" ", link);
        return;
      }
      const response = await fetch("/api/roadmaps/personal-budgeting", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store"
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Access could not be verified.");
      roadmapContent.innerHTML = result.html;
      lessonStatus.remove();
    } catch (error) {
      lessonStatus.textContent = error.message || "The lesson could not be loaded. Please try again.";
    }
  })();
}
