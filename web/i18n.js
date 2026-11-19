// Translations. English is the default language; Czech and Spanish on demand.
const STORAGE_KEY = "erasmus-budget-lang";

const STRINGS = {
  en: {
    tagline: "Your money, city by city",
    tabLogin: "Log in",
    tabRegister: "Sign up",
    name: "Name",
    email: "Email",
    password: "Password",
    loginButton: "Log in",
    registerButton: "Create account",
    fillAll: "Please fill in all the fields.",
    checkEmail: "Account created! Open the link we sent to {email} to confirm it.",
    errNotConfirmed: "You need to confirm your email before logging in. Check your inbox.",
    errInvalidLogin: "Wrong email or password.",
    errShortPassword: "The password must be at least 6 characters long.",
    logout: "Log out",

    myStay: "My stay",
    city: "City",
    start: "Start",
    end: "End",
    budget: "Total budget",
    currency: "Currency",
    save: "Save",
    saved: "Saved",
    summary: "Summary",
    spent: "Spent",
    remaining: "Remaining budget",
    balance: "Balance (incomes − expenses)",
    daysLeft: "Days left",
    perDay: "You can spend per day",
    overBudget: "You are over budget!",
    addMovement: "Add a movement",
    expense: "Expense",
    income: "Income",
    amount: "Amount",
    date: "Date",
    category: "Category",
    description: "Description",
    add: "Add",
    movements: "Movements",
    noMovements: "No movements yet.",
    delete: "Delete",
    createStayFirst: "Save your stay first.",
  },

  cs: {
    tagline: "Tvoje peníze, město za městem",
    tabLogin: "Přihlásit se",
    tabRegister: "Registrace",
    name: "Jméno",
    email: "E-mail",
    password: "Heslo",
    loginButton: "Přihlásit se",
    registerButton: "Vytvořit účet",
    fillAll: "Vyplňte všechna pole.",
    checkEmail: "Účet vytvořen! Otevřete odkaz, který jsme poslali na {email}, a potvrďte ho.",
    errNotConfirmed: "Před přihlášením musíte potvrdit svůj e-mail. Zkontrolujte svou schránku.",
    errInvalidLogin: "Nesprávný e-mail nebo heslo.",
    errShortPassword: "Heslo musí mít alespoň 6 znaků.",
    logout: "Odhlásit se",

    myStay: "Můj pobyt",
    city: "Město",
    start: "Začátek",
    end: "Konec",
    budget: "Celkový rozpočet",
    currency: "Měna",
    save: "Uložit",
    saved: "Uloženo",
    summary: "Přehled",
    spent: "Utraceno",
    remaining: "Zbývající rozpočet",
    balance: "Bilance (příjmy − výdaje)",
    daysLeft: "Zbývající dny",
    perDay: "Můžeš utratit za den",
    overBudget: "Překročil(a) jsi rozpočet!",
    addMovement: "Přidat pohyb",
    expense: "Výdaj",
    income: "Příjem",
    amount: "Částka",
    date: "Datum",
    category: "Kategorie",
    description: "Popis",
    add: "Přidat",
    movements: "Pohyby",
    noMovements: "Zatím žádné pohyby.",
    delete: "Smazat",
    createStayFirst: "Nejdřív ulož svůj pobyt.",
  },

  es: {
    tagline: "Tu dinero, de ciudad en ciudad",
    tabLogin: "Iniciar sesión",
    tabRegister: "Registrarse",
    name: "Nombre",
    email: "Email",
    password: "Contraseña",
    loginButton: "Entrar",
    registerButton: "Crear cuenta",
    fillAll: "Rellena todos los campos.",
    checkEmail: "¡Cuenta creada! Abre el enlace que hemos enviado a {email} para confirmarla.",
    errNotConfirmed: "Tienes que confirmar tu email antes de entrar. Revisa tu bandeja de entrada.",
    errInvalidLogin: "Email o contraseña incorrectos.",
    errShortPassword: "La contraseña debe tener al menos 6 caracteres.",
    logout: "Cerrar sesión",

    myStay: "Mi estancia",
    city: "Ciudad",
    start: "Inicio",
    end: "Fin",
    budget: "Presupuesto total",
    currency: "Moneda",
    save: "Guardar",
    saved: "Guardado",
    summary: "Resumen",
    spent: "Gastado",
    remaining: "Presupuesto restante",
    balance: "Balance (ingresos − gastos)",
    daysLeft: "Días restantes",
    perDay: "Puedes gastar al día",
    overBudget: "¡Te has pasado del presupuesto!",
    addMovement: "Añadir movimiento",
    expense: "Gasto",
    income: "Ingreso",
    amount: "Importe",
    date: "Fecha",
    category: "Categoría",
    description: "Descripción",
    add: "Añadir",
    movements: "Movimientos",
    noMovements: "Todavía no hay movimientos.",
    delete: "Borrar",
    createStayFirst: "Guarda primero tu estancia.",
  },
};

function loadLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (STRINGS[saved]) return saved;
  } catch { /* storage blocked: use the default */ }
  return "en";
}

let lang = loadLang();

/** Translate a key, replacing {placeholders} with values. */
export function t(key, values = {}) {
  const text = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");
}

/** Put the translated text in every element with data-i18n="key". */
export function applyTranslations() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  });
}

/** Connect the EN / CS / ES buttons. onChange runs after the language changes. */
export function setupLanguageButtons(onChange = () => {}) {
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.addEventListener("click", () => {
      lang = b.dataset.lang;
      try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
      applyTranslations();
      onChange();
    });
  });
  applyTranslations();
}
