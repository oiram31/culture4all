// Compte, préférences, favoris et réglages. Maquette : tout reste dans ce navigateur, rien n'est envoyé.
// shortcut: localStorage au lieu d'un serveur, à remplacer quand il y aura de vrais comptes (avec mot de passe)
const CLE = "culture4all", ANCIENNE_CLE = "proche-scene"; // ancien nom du site
const etatVide = () => ({ compte: null, connecte: false, preferences: null, favoris: [], reglages: { theme: "clair", texte: "100", vue: "liste" } });

// Les données lues ont pu être modifiées à la main : chaque partie mal formée reprend sa valeur par défaut.
const CHOIX = { theme: ["auto", "clair", "sombre"], texte: ["100", "112", "125"], vue: ["liste", "carte"] };
const estTexte = x => typeof x === "string";
const estHexa = x => estTexte(x) && /^([0-9a-f]{2})+$/.test(x);
const enFrance = c => Array.isArray(c) && c.length === 2 && c[0] >= 41 && c[0] <= 52 && c[1] >= -6 && c[1] <= 10; // cadre de la métropole

function valider(lu) {
  const vide = etatVide();
  if (!lu || typeof lu !== "object") return vide;
  const c = lu.compte, p = lu.preferences, r = lu.reglages || {};
  const compte = c && estTexte(c.prenom) && estTexte(c.email) && estHexa(c.sel) && estHexa(c.mdp)
    ? { prenom: c.prenom, email: c.email, sel: c.sel, mdp: c.mdp } : null;
  const preferences = p && Array.isArray(p.types) && p.types.every(estTexte) && [p.distance, p.prix, p.age].every(estTexte)
    && typeof p.fauteuil === "boolean" && p.depart && estTexte(p.depart.phrase) && enFrance(p.depart.centre)
    ? { types: p.types, distance: p.distance, prix: p.prix, age: p.age, fauteuil: p.fauteuil, depart: { phrase: p.depart.phrase, centre: p.depart.centre, ...(estTexte(p.depart.ville) && { ville: p.depart.ville }) } } : null;
  const reglages = Object.fromEntries(Object.entries(CHOIX).map(([nom, valeurs]) => [nom, valeurs.includes(r[nom]) ? r[nom] : vide.reglages[nom]]));
  return {
    compte, connecte: lu.connecte === true && compte !== null, preferences: compte && preferences,
    favoris: compte && Array.isArray(lu.favoris) ? lu.favoris.filter(Number.isInteger) : [], reglages,
  };
}

let etat = etatVide();
try {
  // Compte et favoris enregistrés sous l'ancien nom : on les déplace une fois
  const ancien = localStorage.getItem(ANCIENNE_CLE);
  if (ancien !== null) {
    if (localStorage.getItem(CLE) === null) localStorage.setItem(CLE, ancien);
    localStorage.removeItem(ANCIENNE_CLE);
  }
  etat = valider(JSON.parse(localStorage.getItem(CLE)));
} catch { /* stockage bloqué ou illisible : on repart de zéro */ }

function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage bloqué : valable jusqu'à la fermeture */ }
}

const systemeSombre = matchMedia("(prefers-color-scheme: dark)");
function appliquerReglages() {
  const { theme, texte } = etat.reglages;
  const sombre = theme === "sombre" || (theme === "auto" && systemeSombre.matches);
  document.documentElement.dataset.theme = sombre ? "sombre" : "clair";
  document.documentElement.style.fontSize = `${texte}%`;
}
systemeSombre.addEventListener("change", appliquerReglages);
appliquerReglages(); // chargé dans <head> : pas d'éclair blanc en thème sombre
