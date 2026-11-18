// Login / register with Supabase Auth (email confirmation required).
import { supabase } from "./supabase.js";
import { t, setLang, getLang, applyTranslations } from "./i18n.js";

// Where the link in the confirmation email sends the user back
const REDIRECT_URL = window.location.origin + window.location.pathname;

const $ = (id) => document.getElementById(id);
const loginForm = $("login-form");
const registerForm = $("register-form");
const message = $("message");
const resendBtn = $("resend");
let pendingEmail = null;   // email waiting for confirmation
let lastMessage = null;    // { key, values, type } so it can be re-translated

// ---------- UI helpers ----------

function showMessage(key, type = "", values = {}) {
  lastMessage = key ? { key, values, type } : null;
  message.textContent = key ? t(key, values) : "";
  message.className = "message " + type;
}

function switchTab(tab) {
  const isLogin = tab === "login";
  $("tab-login").classList.toggle("active", isLogin);
  $("tab-register").classList.toggle("active", !isLogin);
  $("tab-login").setAttribute("aria-selected", isLogin);
  $("tab-register").setAttribute("aria-selected", !isLogin);
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;
  showMessage(null);
  resendBtn.hidden = true;
}

function setBusy(form, busy) {
  form.querySelector("button[type=submit]").disabled = busy;
}

/** Supabase error -> translation key. */
function errorKey(error) {
  const msg = (error && error.message) || String(error);
  if (/email not confirmed/i.test(msg)) return "errNotConfirmed";
  if (/invalid login credentials/i.test(msg)) return "errInvalidLogin";
  if (/already registered/i.test(msg)) return "errAlreadyRegistered";
  if (/password should be at least/i.test(msg)) return "errShortPassword";
  if (/rate limit|too many/i.test(msg)) return "errRateLimit";
  if (/invalid.*email|email.*invalid/i.test(msg)) return "errInvalidEmail";
  return null;
}

function showError(error) {
  const key = errorKey(error);
  if (key) return showMessage(key, "error");
  // Unknown error: show Supabase's own text (in English)
  lastMessage = null;
  message.textContent = error.message || String(error);
  message.className = "message error";
}

// ---------- Language ----------

function renderLangButtons() {
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.lang === getLang());
  });
}

document.querySelectorAll(".lang-switch button").forEach((b) => {
  b.addEventListener("click", () => setLang(b.dataset.lang));
});

window.addEventListener("languagechange-app", () => {
  renderLangButtons();
  if (lastMessage) showMessage(lastMessage.key, lastMessage.type, lastMessage.values);
});

applyTranslations();
renderLangButtons();

// ---------- Events ----------

$("tab-login").addEventListener("click", () => switchTab("login"));
$("tab-register").addEventListener("click", () => switchTab("register"));

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { email, password } = Object.fromEntries(new FormData(loginForm));
  if (!email || !password) return showMessage("fillEmailPassword", "error");

  setBusy(loginForm, true);
  showMessage("loggingIn");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  setBusy(loginForm, false);

  if (error) {
    showError(error);
    if (/email not confirmed/i.test(error.message)) {
      pendingEmail = email;
      resendBtn.hidden = false;
    }
    return;
  }
  showMessage(null);
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { name, email, password, home_currency } = Object.fromEntries(new FormData(registerForm));
  if (!name.trim() || !email || !password) return showMessage("fillAll", "error");
  if (password.length < 6) return showMessage("errShortPassword", "error");

  setBusy(registerForm, true);
  showMessage("creatingAccount");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // read by the trigger handle_new_user(); "lang" is kept for future emails
      data: { name: name.trim(), home_currency, lang: getLang() },
      emailRedirectTo: REDIRECT_URL,
    },
  });
  setBusy(registerForm, false);

  if (error) return showError(error);

  // Supabase returns a user with no identities when the email already exists
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return showMessage("errAlreadyRegistered", "error");
  }

  pendingEmail = email;
  registerForm.reset();
  showMessage("accountCreatedCheckEmail", "ok", { email });
  resendBtn.hidden = false;
});

resendBtn.addEventListener("click", async () => {
  if (!pendingEmail) return;
  resendBtn.disabled = true;
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: pendingEmail,
    options: { emailRedirectTo: REDIRECT_URL },
  });
  resendBtn.disabled = false;
  if (error) return showError(error);
  showMessage("emailResent", "ok", { email: pendingEmail });
});

$("forgot").addEventListener("click", async () => {
  const email = new FormData(loginForm).get("email");
  if (!email) return showMessage("writeEmailFirst", "error");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: REDIRECT_URL });
  if (error) return showError(error);
  showMessage("resetSent", "ok");
});

// ---------- Session ----------

// Error coming back from the confirmation link (e.g. expired link)
const hashParams = new URLSearchParams(window.location.hash.slice(1));
if (hashParams.get("error_description")) {
  showMessage("linkInvalid", "error");
  history.replaceState(null, "", REDIRECT_URL);
}

// Logged in (after login or after opening the confirmation link) -> go to the app
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    // setTimeout: avoid calling Supabase inside the callback (can deadlock)
    setTimeout(async () => {
      const pwd = prompt(t("newPasswordPrompt"));
      if (pwd) {
        const { error } = await supabase.auth.updateUser({ password: pwd });
        alert(t(error ? (errorKey(error) || "errShortPassword") : "passwordChanged"));
      }
      location.replace("app.html");
    }, 0);
    return;
  }
  if (session?.user && !window.location.hash.includes("type=recovery")) {
    location.replace("app.html");
  }
});
