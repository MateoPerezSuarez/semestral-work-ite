// Translations. English is the default language; Czech and Spanish on demand.
import { APP_STRINGS } from "./strings-app.js";
const STORAGE_KEY = "erasmus-budget-lang";
export const LANGUAGES = ["en", "cs", "es"];

const STRINGS = {
  en: {
    tagline: "Your money, city by city",
    tabLogin: "Log in",
    tabRegister: "Sign up",
    email: "Email",
    password: "Password",
    passwordHint: "(at least 6 characters)",
    name: "Name",
    homeCurrency: "Home currency",
    loginButton: "Log in",
    registerButton: "Create account",
    forgot: "Forgot your password?",
    resend: "Resend confirmation email",
    hello: "Hi, {name}! 👋",
    loggedInAs: "You are logged in as {email}.",
    accountCreated: "Account created",
    logout: "Log out",
    languageLabel: "Language",

    loggingIn: "Logging in…",
    creatingAccount: "Creating your account…",
    fillEmailPassword: "Please enter your email and password.",
    fillAll: "Please fill in all the fields.",
    accountCreatedCheckEmail: "Account created! We've sent an email to {email}. Open the link to confirm your account.",
    emailResent: "Email sent again to {email}.",
    writeEmailFirst: "Type your email above and click again.",
    resetSent: "If the account exists, we've sent you an email to reset your password.",
    linkInvalid: "The confirmation link is invalid or has expired. Ask for a new one.",
    newPasswordPrompt: "Type your new password (at least 6 characters):",
    passwordChanged: "Password changed.",

    errNotConfirmed: "You need to confirm your email before logging in. Check your inbox.",
    errInvalidLogin: "Wrong email or password.",
    errAlreadyRegistered: "An account with this email already exists. Log in instead.",
    errShortPassword: "The password must be at least 6 characters long.",
    errRateLimit: "Too many attempts. Wait a few minutes and try again.",
    errInvalidEmail: "The email address is not valid.",
  },

  cs: {
    tagline: "Tvoje peníze, město za městem",
    tabLogin: "Přihlásit se",
    tabRegister: "Registrace",
    email: "E-mail",
    password: "Heslo",
    passwordHint: "(alespoň 6 znaků)",
    name: "Jméno",
    homeCurrency: "Domácí měna",
    loginButton: "Přihlásit se",
    registerButton: "Vytvořit účet",
    forgot: "Zapomněli jste heslo?",
    resend: "Znovu poslat potvrzovací e-mail",
    hello: "Ahoj, {name}! 👋",
    loggedInAs: "Jste přihlášeni jako {email}.",
    accountCreated: "Účet vytvořen",
    logout: "Odhlásit se",
    languageLabel: "Jazyk",

    loggingIn: "Přihlašování…",
    creatingAccount: "Vytváříme váš účet…",
    fillEmailPassword: "Zadejte e-mail a heslo.",
    fillAll: "Vyplňte všechna pole.",
    accountCreatedCheckEmail: "Účet vytvořen! Poslali jsme e-mail na {email}. Otevřete odkaz a potvrďte svůj účet.",
    emailResent: "E-mail byl znovu odeslán na {email}.",
    writeEmailFirst: "Napište nahoře svůj e-mail a klikněte znovu.",
    resetSent: "Pokud účet existuje, poslali jsme vám e-mail pro změnu hesla.",
    linkInvalid: "Potvrzovací odkaz je neplatný nebo vypršel. Požádejte o nový.",
    newPasswordPrompt: "Zadejte nové heslo (alespoň 6 znaků):",
    passwordChanged: "Heslo bylo změněno.",

    errNotConfirmed: "Před přihlášením musíte potvrdit svůj e-mail. Zkontrolujte svou schránku.",
    errInvalidLogin: "Nesprávný e-mail nebo heslo.",
    errAlreadyRegistered: "Účet s tímto e-mailem už existuje. Přihlaste se.",
    errShortPassword: "Heslo musí mít alespoň 6 znaků.",
    errRateLimit: "Příliš mnoho pokusů. Počkejte pár minut a zkuste to znovu.",
    errInvalidEmail: "E-mailová adresa není platná.",
  },

  es: {
    tagline: "Tu dinero, de ciudad en ciudad",
    tabLogin: "Iniciar sesión",
    tabRegister: "Registrarse",
    email: "Email",
    password: "Contraseña",
    passwordHint: "(mínimo 6 caracteres)",
    name: "Nombre",
    homeCurrency: "Moneda de origen",
    loginButton: "Entrar",
    registerButton: "Crear cuenta",
    forgot: "¿Has olvidado la contraseña?",
    resend: "Reenviar email de confirmación",
    hello: "¡Hola, {name}! 👋",
    loggedInAs: "Has iniciado sesión como {email}.",
    accountCreated: "Cuenta creada",
    logout: "Cerrar sesión",
    languageLabel: "Idioma",

    loggingIn: "Entrando…",
    creatingAccount: "Creando la cuenta…",
    fillEmailPassword: "Rellena el email y la contraseña.",
    fillAll: "Rellena todos los campos.",
    accountCreatedCheckEmail: "¡Cuenta creada! Te hemos enviado un email a {email}. Abre el enlace para confirmar tu cuenta.",
    emailResent: "Email reenviado a {email}.",
    writeEmailFirst: "Escribe tu email arriba y vuelve a pulsar.",
    resetSent: "Si la cuenta existe, te hemos enviado un email para cambiar la contraseña.",
    linkInvalid: "El enlace de confirmación no es válido o ha caducado. Pide uno nuevo.",
    newPasswordPrompt: "Escribe tu nueva contraseña (mínimo 6 caracteres):",
    passwordChanged: "Contraseña cambiada.",

    errNotConfirmed: "Tienes que confirmar tu email antes de entrar. Revisa tu bandeja de entrada.",
    errInvalidLogin: "Email o contraseña incorrectos.",
    errAlreadyRegistered: "Ya existe una cuenta con ese email. Inicia sesión.",
    errShortPassword: "La contraseña debe tener al menos 6 caracteres.",
    errRateLimit: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
    errInvalidEmail: "El email no es válido.",
  },
};

// City names shown on the map, per language
export const CITY_NAMES = {
  en: ["Bilbao", "Madrid", "Lisbon", "Paris", "London", "Dublin", "Amsterdam", "Berlin", "Copenhagen",
       "Stockholm", "Helsinki", "Warsaw", "Kraków", "Prague", "Vienna", "Budapest", "Rome", "Athens"],
  cs: ["Bilbao", "Madrid", "Lisabon", "Paříž", "Londýn", "Dublin", "Amsterdam", "Berlín", "Kodaň",
       "Stockholm", "Helsinky", "Varšava", "Krakov", "Praha", "Vídeň", "Budapešť", "Řím", "Atény"],
  es: ["Bilbao", "Madrid", "Lisboa", "París", "Londres", "Dublín", "Ámsterdam", "Berlín", "Copenhague",
       "Estocolmo", "Helsinki", "Varsovia", "Cracovia", "Praga", "Viena", "Budapest", "Roma", "Atenas"],
};

const LOCALES = { en: "en-GB", cs: "cs-CZ", es: "es-ES" };

function loadLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES.includes(saved)) return saved;
  } catch { /* storage blocked: use the default */ }
  return "en";
}

let lang = loadLang();

export const getLang = () => lang;
export const getLocale = () => LOCALES[lang];

/** Translate a key, replacing {placeholders} with values. */
export function t(key, values = {}) {
  const text = STRINGS[lang][key] ?? APP_STRINGS[lang][key] ?? STRINGS.en[key] ?? APP_STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");
}

/** Fill every element with data-i18n="key" in the page. */
export function applyTranslations(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });
}

export function setLang(newLang) {
  if (!LANGUAGES.includes(newLang) || newLang === lang) return;
  lang = newLang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  applyTranslations();
  window.dispatchEvent(new CustomEvent("languagechange-app", { detail: lang }));
}
