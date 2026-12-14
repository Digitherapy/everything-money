import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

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
  let supabase;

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

  async function initialise() {
    const response = await fetch("/api/config");
    if (!response.ok) throw new Error("The website could not load its sign-in settings. Please try again later.");
    const config = await response.json();
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error("Account services are not configured yet. Please contact the website administrator.");
    }
    supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    setMessage(mode === "signup" ? "Creating your account..." : "Signing you in...");
    try {
      if (!supabase) await initialise();
      const email = document.getElementById("email").value.trim();
      const passwordValue = password.value;
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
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
        const { error } = await supabase.auth.signInWithPassword({ email, password: passwordValue });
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

  initialise().catch((error) => setMessage(error.message, "error"));
}
