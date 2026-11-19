// Login and sign up with Supabase Auth (the email must be confirmed).
import { supabase } from "./supabase.js";
import { t, setupLanguageButtons } from "./i18n.js";

const $ = (id) => document.getElementById(id);
let mode = "login"; // "login" or "register"

function showMessage(text, type = "") {
  $("message").textContent = text;
  $("message").className = "message " + type;
}

function setMode(newMode) {
  mode = newMode;
  $("tab-login").classList.toggle("active", mode === "login");
  $("tab-register").classList.toggle("active", mode === "register");
  $("name-field").hidden = mode === "login";
  $("submit").dataset.i18n = mode === "login" ? "loginButton" : "registerButton";
  $("submit").textContent = t($("submit").dataset.i18n);
  showMessage("");
}

/** Supabase error -> text in the current language. */
function errorText(error) {
  if (/email not confirmed/i.test(error.message)) return t("errNotConfirmed");
  if (/invalid login credentials/i.test(error.message)) return t("errInvalidLogin");
  if (/password/i.test(error.message)) return t("errShortPassword");
  return error.message;
}

async function submit(event) {
  event.preventDefault();
  const { name, email, password } = Object.fromEntries(new FormData($("auth-form")));
  if (!email || !password || (mode === "register" && !name.trim())) {
    return showMessage(t("fillAll"), "error");
  }

  if (mode === "login") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return showMessage(errorText(error), "error");
    location.replace("app.html");
  } else {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      // "name" is read by the database trigger that creates the row in public.users
      options: { data: { name: name.trim() }, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) return showMessage(errorText(error), "error");
    showMessage(t("checkEmail", { email }), "ok");
  }
}

$("tab-login").addEventListener("click", () => setMode("login"));
$("tab-register").addEventListener("click", () => setMode("register"));
$("auth-form").addEventListener("submit", submit);
setupLanguageButtons();

// Already logged in (or coming back from the confirmation link) -> go to the app
supabase.auth.onAuthStateChange((_event, session) => {
  if (session) location.replace("app.html");
});
