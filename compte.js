// --- Menu ---
function ouvrirMenu(oui) {
  $("nav").classList.toggle("ouvert", oui);
  $("menu").setAttribute("aria-expanded", oui);
}
$("menu").addEventListener("click", () => {
  const ouvrir = !$("nav").classList.contains("ouvert");
  if (ouvrir) page.scrollTo(0, 0); // on repart du haut de la page, comme avec la flèche (d'un coup : le menu ouvert fige le fond)
  ouvrirMenu(ouvrir);
});
$("nav").addEventListener("click", () => ouvrirMenu(false));
$("nav-evenements").addEventListener("click", () => montrerVue(false));
$("nav-carte").addEventListener("click", () => montrerVue(true));
$("nav-favoris").addEventListener("click", () => ouvrirCompte("favoris"));
$("nav-compte").addEventListener("click", () => ouvrirCompte("profil"));

// --- Fenêtre du compte ---
const ONGLETS = ["profil", "preferences", "favoris", "application"];
let favoriEnAttente = null; // cœur touché sans compte : ajouté juste après l'inscription
let bienvenue = false;

function ouvrirCompte(onglet, connexion = Boolean(etat.compte)) {
  const { compte, connecte } = etat;
  for (const o of ONGLETS) {
    // Sans compte, seuls l'inscription et les réglages de l'appli ont un sens.
    $(`onglet-${o}`).hidden = !connecte && (o === "preferences" || o === "favoris");
  }
  if (!connecte && (onglet === "preferences" || onglet === "favoris")) onglet = "profil";
  for (const o of ONGLETS) {
    $(`onglet-${o}`).setAttribute("aria-current", o === onglet);
    $(`panneau-${o}`).hidden = o !== onglet;
  }
  $("inscription").hidden = connecte || connexion;
  $("connexion").hidden = connecte || !connexion;
  $("supprimer-ici").hidden = !compte;
  $("services").hidden = connecte;
  $("profil").hidden = !connecte;
  $("pourquoi-compte").textContent = favoriEnAttente !== null ? "Créez un compte pour garder cette sortie dans vos favoris." : "Enregistrez vos favoris et vos préférences.";
  $("onglet-profil").textContent = connecte ? "Mon profil" : "Mon compte";
  if (connecte) {
    $("profil-prenom").value = compte.prenom;
    $("profil-email").value = compte.email;
  }
  $("profil-message").textContent = "";
  $("connexion-message").textContent = "";
  if (onglet === "preferences") remplirPreferences();
  if (onglet === "favoris") remplirFavoris();
  if (onglet === "application") {
    for (const [nom, valeur] of Object.entries(etat.reglages)) document.querySelector(`[name="${nom}"][value="${valeur}"]`).checked = true;
  }
  if (!$("fenetre-compte").open) $("fenetre-compte").showModal();
  $("fenetre-compte").scrollTop = 0;
}
for (const o of ONGLETS) $(`onglet-${o}`).addEventListener("click", () => { bienvenue = false; ouvrirCompte(o); });

// Passer de « Créer mon compte » à « Me connecter », et inversement
for (const lien of document.querySelectorAll("[data-vers]")) {
  lien.addEventListener("click", () => {
    const vers = lien.dataset.vers;
    ouvrirCompte("profil", vers === "connexion");
    $(`${vers}-${vers === "connexion" ? "email" : "prenom"}`).focus();
  });
}

// Le mot de passe n'est jamais gardé tel quel : seulement une empreinte (PBKDF2), avec un sel au hasard.
// shortcut: vérifié dans le navigateur, donc aucune vraie sécurité ; un vrai serveur fera ce travail
const enHexa = octets => [...new Uint8Array(octets)].map(o => o.toString(16).padStart(2, "0")).join("");
async function empreinte(mdp, sel) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(mdp), "PBKDF2", false, ["deriveBits"]);
  const octetsSel = new Uint8Array(sel.match(/../g).map(h => parseInt(h, 16)));
  return enHexa(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: octetsSel, iterations: 100000, hash: "SHA-256" }, cle, 256));
}

function connecter() {
  etat.connecte = true;
  if (favoriEnAttente !== null) basculerFavori(favoriEnAttente);
  favoriEnAttente = null;
  sauver();
}
$("fenetre-compte").addEventListener("close", () => { favoriEnAttente = null; bienvenue = false; });

$("inscription").addEventListener("submit", async ev => {
  ev.preventDefault();
  if ($("inscription-mdp").value.length < 8) return $("inscription-mdp").focus(); // minlength ne joue pas si le champ est rempli automatiquement
  const sel = enHexa(crypto.getRandomValues(new Uint8Array(16)));
  const compte = { prenom: $("inscription-prenom").value.trim(), email: $("inscription-email").value.trim(), sel, mdp: await empreinte($("inscription-mdp").value, sel) };
  // Un seul compte par appareil dans la maquette : un nouveau compte remplace l'ancien.
  etat = { ...etatVide(), reglages: etat.reglages, compte };
  connecter();
  ev.target.reset();
  bienvenue = true;
  ouvrirCompte("preferences");
});

$("connexion").addEventListener("submit", async ev => {
  ev.preventDefault();
  const { compte } = etat;
  const bonEmail = compte && $("connexion-email").value.trim().toLowerCase() === compte.email.toLowerCase();
  const bonMdp = bonEmail && await empreinte($("connexion-mdp").value, compte.sel) === compte.mdp;
  if (!bonMdp) {
    $("connexion-message").textContent = "E-mail ou mot de passe incorrect.";
    $("connexion-mdp").value = "";
    return;
  }
  connecter();
  ev.target.reset();
  appliquerPreferences();
  ouvrirCompte("profil");
});

$("profil").addEventListener("submit", ev => {
  ev.preventDefault();
  etat.compte = { ...etat.compte, prenom: $("profil-prenom").value.trim(), email: $("profil-email").value.trim() };
  sauver();
  $("profil-message").textContent = "Profil enregistré.";
});

function quitter() {
  sauver();
  $("fenetre-compte").close();
  majCoeurs();
  $("filtres").reset(); // retire les préférences des filtres
}
$("deconnexion").addEventListener("click", () => { etat.connecte = false; quitter(); });
for (const bouton of document.querySelectorAll(".supprimer-compte")) {
  bouton.addEventListener("click", () => {
    if (!confirm("Supprimer votre compte, vos préférences et vos favoris ? C'est définitif.")) return;
    etat = { ...etatVide(), reglages: etat.reglages };
    quitter();
  });
}

// --- Préférences : ce sont les filtres de départ du site ---
for (const [pref, filtre] of [["pref-distance", "distance"], ["pref-prix", "prix"], ["pref-age", "age"]]) {
  $(pref).innerHTML = [...$(filtre).options].filter(o => o.value !== "autre").map(o => o.outerHTML).join("");
}
$("pref-types").insertAdjacentHTML("beforeend", puces("pref-type", Object.entries(TYPES)));
let departPrefere;

function remplirPreferences() {
  const p = etat.preferences || { types: [], distance: "20", prix: "", age: "", fauteuil: false, depart: TOULOUSE };
  $("preferences-titre").textContent = bienvenue ? `Bienvenue ${etat.compte.prenom}\u00a0! Qu'est-ce qui vous plaît\u00a0?` : "Mes préférences";
  for (const c of document.querySelectorAll("[name=pref-type]")) c.checked = p.types.includes(c.value);
  $("pref-distance").value = p.distance;
  $("pref-prix").value = p.prix;
  $("pref-age").value = p.age;
  $("pref-fauteuil").checked = p.fauteuil;
  departPrefere = p.depart;
  $("pref-depart").textContent = departPrefere.phrase;
}
$("pref-depart").addEventListener("click", () => choisirDepart(choix => {
  departPrefere = choix;
  $("pref-depart").textContent = choix.phrase;
}));
$("preferences").addEventListener("submit", ev => {
  ev.preventDefault();
  etat.preferences = {
    types: coches("pref-type"), distance: $("pref-distance").value, prix: $("pref-prix").value,
    age: $("pref-age").value, fauteuil: $("pref-fauteuil").checked, depart: departPrefere,
  };
  sauver();
  $("fenetre-compte").close();
  appliquerPreferences();
});

function appliquerPreferences() {
  const p = etat.preferences;
  if (!etat.connecte || !p) return;
  for (const c of document.querySelectorAll("[name=type]")) c.checked = p.types.includes(c.value);
  $("distance").value = p.distance;
  $("prix").value = p.prix;
  $("age").value = p.age;
  $("fauteuil").checked = p.fauteuil;
  depart = p.depart;
  afficher();
  $("compte").textContent += ", selon vos préférences";
}

// --- Favoris ---
function majCoeurs() {
  for (const b of document.querySelectorAll("[data-favori]")) b.outerHTML = coeur(PAR_ID.get(Number(b.dataset.favori)), b.classList.contains("action"));
}
function basculerFavori(id) {
  etat.favoris = etat.favoris.includes(id) ? etat.favoris.filter(x => x !== id) : [...etat.favoris, id];
  sauver();
  majCoeurs();
}
document.addEventListener("click", ev => {
  const bouton = ev.target.closest("[data-favori]");
  if (!bouton) return;
  const id = Number(bouton.dataset.favori);
  if (!etat.connecte) {
    favoriEnAttente = etat.favoris.includes(id) ? null : id;
    return ouvrirCompte("profil");
  }
  const dansFiche = bouton.classList.contains("action");
  const zone = bouton.closest("dialog") || document;
  basculerFavori(id);
  zone.querySelector(`[data-favori="${id}"]${dansFiche ? ".action" : ""}`)?.focus(); // le bouton a été redessiné
});

function remplirFavoris() {
  const maintenant = new Date();
  const fin = aJour(maintenant, 2 * DERNIER_JOUR);
  const liste = etat.favoris.filter(id => PAR_ID.has(id)).map(id => {
    const e = PAR_ID.get(id);
    const prochaine = premiereDate(e, maintenant, fin, []);
    return { ...e, km: distanceKm(depart.centre, [e.lat, e.lon]), quand: prochaine || new Date(e.debut), termine: !prochaine };
  }).sort((x, y) => x.termine - y.termine || x.quand - y.quand);
  $("liste-favoris").innerHTML = liste.length ? `<ul class="sorties">${liste.map(e => ligne(e, true)).join("")}</ul>`
    : `<p>Aucun favori pour le moment. Touchez le cœur d'une sortie pour la garder ici.</p>`;
}

// --- Réglages de l'appli : appliqués tout de suite ---
$("reglages").addEventListener("change", ev => {
  etat.reglages[ev.target.name] = ev.target.value;
  sauver();
  appliquerReglages();
});

// --- Déposer un événement ---
$("depot-type").innerHTML = Object.entries(TYPES).map(([cle, nom]) => `<option value="${cle}">${nom}</option>`).join("");
$("nav-deposer").addEventListener("click", () => {
  $("depot").hidden = false;
  $("depot-merci").hidden = true;
  $("depot-date").min = enISO(new Date());
  $("depot-date").max = enISO(aJour(new Date(), DERNIER_JOUR));
  $("fenetre-depot").showModal();
});
$("depot").addEventListener("submit", ev => {
  ev.preventDefault();
  ev.target.reset();
  ev.target.hidden = true;
  $("depot-merci").hidden = false;
});

// --- Démarrage ---
appliquerPreferences();
montrerVue(etat.reglages.vue === "carte", location.hash ? "rien" : "remplacer");
if (location.hash) appliquerAdresse(); // lien direct vers une sortie, la carte, le compte…
