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
            window.location.reload();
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
        const { data, error } = await client.auth.signUp({
          email,
          password: passwordValue,
          options: { emailRedirectTo: window.location.origin + "/welcome.html" }
        });
        if (error) throw error;
        if (data.session) {
          setMessage("Your account is ready. Opening your welcome page...", "success");
          window.location.assign("/welcome.html");
        } else {
          setMessage("Your registration has been received. Check your email for the verification link, then return here to log in.", "success");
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
