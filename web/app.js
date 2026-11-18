// Login / register with Supabase Auth (email confirmation required).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { t, setLang, getLang, getLocale, applyTranslations } from "./i18n.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Where the link in the confirmation email sends the user back
const REDIRECT_URL = window.location.origin + window.location.pathname;

const $ = (id) => document.getElementById(id);
const loginForm = $("login-form");
const registerForm = $("register-form");
const message = $("message");
const resendBtn = $("resend");
let pendingEmail = null;   // email waiting for confirmation
let lastMessage = null;    // { key, values, type } so it can be re-translated
let currentUser = null;    // { name, email, currency, created }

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
  renderHome();
});

applyTranslations();
renderLangButtons();

// ---------- Views ----------

function renderHome() {
  if (!currentUser) return;
  $("welcome").textContent = t("hello", { name: currentUser.name });
  $("logged-in-as").textContent = t("loggedInAs", { email: currentUser.email });
  $("user-currency").textContent = currentUser.currency || "—";
  $("user-created").textContent = currentUser.created
    ? new Date(currentUser.created).toLocaleDateString(getLocale())
    : "—";
}

async function showHome(user) {
  $("auth-view").hidden = true;
  $("home-view").hidden = false;
  currentUser = {
    name: user.user_metadata?.name || user.email.split("@")[0],
    email: user.email,
  };
  renderHome();

  // Row created by the trigger in public.users
  const { data: profile } = await supabase
    .from("users").select("name, home_currency, created_at").eq("id", user.id).maybeSingle();
  if (profile) {
    currentUser.name = profile.name;
    currentUser.currency = profile.home_currency;
    currentUser.created = profile.created_at;
    renderHome();
  }
}

function showAuth() {
  currentUser = null;
  $("home-view").hidden = true;
  $("auth-view").hidden = false;
}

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

$("logout").addEventListener("click", async () => {
  await supabase.auth.signOut();
});

// ---------- Session ----------

// Error coming back from the confirmation link (e.g. expired link)
const hashParams = new URLSearchParams(window.location.hash.slice(1));
if (hashParams.get("error_description")) {
  showMessage("linkInvalid", "error");
  history.replaceState(null, "", REDIRECT_URL);
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    const pwd = prompt(t("newPasswordPrompt"));
    if (pwd) {
      supabase.auth.updateUser({ password: pwd }).then(({ error }) => {
        const key = error ? (errorKey(error) || "errShortPassword") : "passwordChanged";
        alert(t(key));
      });
    }
  }
  // setTimeout: avoid calling Supabase inside the callback (can deadlock)
  setTimeout(() => {
    if (session?.user) {
      showHome(session.user);
      // Clean the tokens from the URL after confirming the email
      if (window.location.hash.includes("access_token")) history.replaceState(null, "", REDIRECT_URL);
    } else {
      showAuth();
    }
  }, 0);
});
