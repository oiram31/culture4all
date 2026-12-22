const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const PAR_PAGE = 40;

const $ = id => document.getElementById(id);
const page = document.body; // c'est lui qui défile, pas la fenêtre du navigateur (voir style.css)
const echapper = texte => String(texte).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// L'année n'est écrite que si ce n'est pas l'année en cours.
const enDate = (d, options) => d.toLocaleDateString("fr-FR",
  { day: "numeric", ...options, ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
const jourLong = d => enDate(d, { weekday: "long", month: "long" });
const heure = d => d.toLocaleTimeString("fr-FR", { hour: "numeric", minute: "2-digit" }).replace(":", " h ").replace(" h 00", " h");
const enKm = km => km < 1 ? "< 1 km" : `${Math.round(km).toLocaleString("fr-FR")} km`;
const enEuros = n => `${n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0 })} €`;
const enPrix = prix => prix === null ? "Prix libre" : prix === 0 ? "Gratuit" : enEuros(prix);
// Vraies sorties : prix parfois inconnu ou « dès » quand il y a plusieurs tarifs ; horaire parfois inconnu.
const prixDe = e => e.prix === undefined ? "Prix inconnu" : `${e.prixDes ? "dès " : ""}${enPrix(e.prix)}`;
const heureDe = e => e.sansHeure ? "horaire à préciser" : heure(e.quand);
const enDuree = min => min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ""}`;
const enCours = e => e.fin && new Date(e.debut) < e.quand;

// Dessins des types (repères de la carte, boutons), dans un carré de 24
const PICTOS = {
  theatre: "M5 5h14v6a7 7 0 0 1-14 0zM9 9h.01M15 9h.01M9 13a4 4 0 0 0 6 0",
  lecture: "M12 7v12M12 7c-2-2-5-2-8-2v12c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2z",
  concert: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  expo: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4",
  jeune: "M12 3a6 6 0 0 1 6 6c0 4-3 7-6 7s-6-3-6-7a6 6 0 0 1 6-6zM12 16v5",
  danse: "M12 4h.01M5 8l7 2 7-3M12 10v5l-4 6M12 15l5 5",
  cinema: "M4 6h16v12H4zM10 9l5 3-5 3z",
  conference: "M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4",
  festival: "M6 21V4l12 4-12 5",
  atelier: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
  autre: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
};
const icone = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const PIN = "M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21zM14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z", CALENDRIER = "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5";

// --- Choix proposés dans les filtres ---
// form="filtres" : certains sont hors du formulaire (colonne des filtres), « Tout effacer » doit les vider aussi
const puces = (nom, choix) => choix.map(([valeur, texte]) =>
  `<label class="puce"><input type="checkbox"${nom === "pref-type" ? "" : ' form="filtres"'} name="${nom}" value="${valeur}"><span>${PICTOS[valeur] ? icone(PICTOS[valeur]) : ""}${texte}</span></label>`).join("");
$("types").insertAdjacentHTML("beforeend", puces("type", Object.entries(TYPES)));
$("genres").insertAdjacentHTML("beforeend", puces("genre", Object.entries(GENRES)));
$("jours").insertAdjacentHTML("beforeend", puces("jour", JOURS.map((j, i) => [(i + 1) % 7, j]))); // 0 = dimanche
const enISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
for (const champ of [$("du"), $("au")]) {
  champ.min = enISO(new Date());
  champ.max = enISO(aJour(new Date(), DERNIER_JOUR));
}

// Map.groupBy manque sur les téléphones d'avant 2024
function grouper(liste, cle) {
  const groupes = new Map();
  for (const x of liste) {
    const k = cle(x);
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(x);
  }
  return groupes;
}

// Point de départ de la recherche
const TOULOUSE = { phrase: "de Toulouse", centre: [43.6007, 1.4328], ville: "Toulouse" }; // ville : ses sorties passent en premier
let depart = TOULOUSE;
let filtres;
const METROPOLE = [[41.3, -5.2], [51.1, 9.6]]; // coins sud-ouest et nord-est
let resultats = [];
let visibles = PAR_PAGE;

// --- Carte (la liste reste utilisable si Leaflet ne charge pas) ---
let carte, calque, cadre;
if (window.L) {
  carte = carteDeFrance("carte").setView(depart.centre, 10);
  calque = L.layerGroup().addTo(carte);
  // Une carte cachée a une taille nulle et se cadre mal : on recadre quand elle apparaît (bouton, téléphone tourné).
  carte.on("resize", ({ oldSize }) => {
    if (oldSize.x) return;
    cadre = null;
    cadrer(filtres.rayon, filtres.centre);
  });
  // Les groupes dépendent de la zone visible. Bulle ouverte : on ne redessine pas, cela la fermerait.
  carte.on("moveend", () => { if (filtres && !document.querySelector("#carte .leaflet-popup")) dessinerCarte(); });
} else {
  $("carte").innerHTML = `<p class="vide">La carte n'a pas pu se charger. Vérifiez votre connexion, puis rechargez la page.</p>`;
}

// Carte limitée à la France métropolitaine : tout ce qui est hors du contour est grisé.
function carteDeFrance(id) {
  const c = L.map(id, { minZoom: 5, maxBounds: L.latLngBounds(METROPOLE).pad(0.4) });
  L.tileLayer("https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
    { maxZoom: 18, attribution: "© IGN Géoplateforme" }).addTo(c);
  const monde = [[-85, -180], [85, -180], [85, 180], [-85, 180]];
  L.polygon([monde, ...CONTOUR], {
    stroke: false, className: "hors-france", fillOpacity: 0.88, interactive: false,
    renderer: L.svg({ padding: 1 }), // déborde de l'écran, pour que le gris suive le doigt
  }).addTo(c);
  return c;
}

// Recadre seulement si la zone a changé, pour ne pas déplacer la carte quand on coche un type.
function cadrer(rayon, centre) {
  const nouveau = JSON.stringify([rayon, centre]);
  if (!carte || nouveau === cadre) return;
  cadre = nouveau;
  const zone = rayon !== null ? L.latLng(centre).toBounds(rayon * 2000)
    : METROPOLE;
  // Sans animation : Leaflet ignore un recadrage demandé pendant un zoom animé.
  carte.fitBounds(zone, { padding: rayon !== null ? [10, 10] : [0, 0], animate: false });
}

// Trop de points seraient illisibles et lents : on regroupe par lieu, sinon par commune, sinon par département.
const MAX_REPERES = 300;
const REGROUPEMENTS = [e => `${e.lat},${e.lon}`, e => `${e.commune} ${e.code}`, e => e.code];

const epingle = type => L.divIcon({
  className: `epingle ${type}`, iconSize: [34, 42], iconAnchor: [17, 41], popupAnchor: [0, -36],
  html: `<svg viewBox="0 0 34 42"><path class="fond" d="M17 1a16 16 0 0 1 16 16c0 11-16 24-16 24S1 28 1 17A16 16 0 0 1 17 1z"/><path class="picto" transform="translate(7.4 7) scale(.8)" d="${PICTOS[type]}"/></svg>`,
});

// Mini-aperçu quand la souris reste sur un point. Pas au doigt : toucher ouvre déjà la bulle.
const DELAI_APERCU = 150; // ms
const SOURIS = matchMedia("(hover: hover)");
let apercu, minuterieApercu;

function cacherApercu() {
  clearTimeout(minuterieApercu);
  apercu?.remove();
}

function preparerApercu(repere, e, n) {
  repere.on("mouseover", () => {
    if (!SOURIS.matches || repere.isPopupOpen()) return;
    cacherApercu();
    minuterieApercu = setTimeout(() => {
      apercu = L.tooltip({ direction: "top", offset: [0, n === 1 ? -40 : -16], className: "apercu", opacity: 1 })
        .setLatLng(repere.getLatLng())
        .setContent(`${visuel(e)}<span><strong>${echapper(e.titre)}</strong>${enDate(e.quand, { month: "short" })}, ${enCours(e) ? "en cours" : heureDe(e)}${n > 1 ? `<br>+ ${n - 1} autre${n > 2 ? "s" : ""}` : ""}</span>`)
        .addTo(carte);
    }, DELAI_APERCU);
  });
  repere.on("mouseout click", cacherApercu);
}

function dessinerCarte() {
  if (!carte) return;
  cacherApercu();
  calque.clearLayers();
  const { rayon, centre } = filtres;
  if (rayon !== null) L.circle(centre, { radius: rayon * 1000, className: "zone", weight: 2, fillOpacity: 0.06, interactive: false }).addTo(calque);
  L.circleMarker(centre, { radius: 6, color: "#33102a", weight: 3, fillColor: "#ffb37c", fillOpacity: 1, interactive: false }).addTo(calque);

  const zone = carte.getBounds().pad(0.1);
  const visiblesIci = resultats.map(e => [e]).filter(([e]) => zone.contains([e.lat, e.lon]));
  let niveau = 0;
  let groupes = grouper(visiblesIci, ([e]) => REGROUPEMENTS[0](e));
  while (groupes.size > MAX_REPERES && niveau < REGROUPEMENTS.length - 1) {
    niveau++;
    groupes = grouper(visiblesIci, ([e]) => REGROUPEMENTS[niveau](e));
  }

  for (const groupe of groupes.values()) {
    const [e] = groupe[0];
    const nom = [e.lieu ? `${e.lieu}, ${e.commune}` : e.commune, e.commune, `Département ${e.code}`][niveau];
    const n = groupe.length;
    const taille = n > 99 ? 38 : 30;
    const repere = L.marker([e.lat, e.lon], {
      riseOnHover: true,
      icon: n === 1 ? epingle(e.type)
        : L.divIcon({ className: `repere ${groupe.every(([x]) => x.type === e.type) ? e.type : ""}`, html: n, iconSize: [taille, taille] }),
    }).addTo(calque);
    repere.getElement().setAttribute("aria-label", `${nom} : ${n} sortie${n > 1 ? "s" : ""}`);
    repere.sorties = new Set(groupe.map(([x]) => x.id)); // pour l'ouvrir depuis la liste
    preparerApercu(repere, e, n);
    repere.bindPopup(() => bulle(nom, groupe, e), { maxHeight: 240 }); // écrite au clic seulement : un groupe peut compter des centaines de sorties
  }
}

// Bulle d'un point ou d'un groupe : ses sorties (les 50 premières), et de quoi zoomer s'il y en a plus.
const MAX_BULLE = 50;
function bulle(nom, groupe, e) {
  const reste = groupe.length - MAX_BULLE;
  return `<strong>${echapper(nom)}</strong>`
    + groupe.slice(0, MAX_BULLE).map(([x]) => `<button type="button" data-id="${echapper(x.id)}">${enDate(x.quand, { month: "short" })} : ${echapper(x.titre)}</button>`).join("")
    + (reste > 0 ? `<button type="button" class="zoomer" data-lat="${e.lat}" data-lon="${e.lon}">+ ${reste.toLocaleString("fr-FR")} autres : zoomer ici</button>` : "");
}

// Clic sur une sortie de la liste : sa fiche s'ouvre, et la carte (si elle est visible à côté) se centre sur elle, bulle ouverte.
function montrerSurCarte(e) {
  if (!carte || !$("carte").offsetWidth) return;
  carte.closePopup();
  carte.setView([e.lat, e.lon], Math.max(carte.getZoom(), 17), { animate: false }); // redessine la carte (moveend)
  calque.eachLayer(repere => { if (repere.sorties?.has(e.id)) repere.openPopup(); });
}

// --- Filtres ---
const coches = nom => [...document.querySelectorAll(`[name=${nom}]:checked`)].map(c => c.value);
const nombre = id => $(id).value === "" ? null : Number($(id).value);

// Distance choisie dans la liste ou écrite à la main. Champ vide ou invalide = pas de limite.
function lireRayon() {
  if ($("distance").value !== "autre") return nombre("distance");
  const km = nombre("km");
  return km > 0 ? Math.min(km, Number($("km").max)) : null;
}

function lirePrix() {
  if ($("prix").value !== "autre") return nombre("prix");
  const euros = nombre("euros");
  return euros >= 0 ? euros : null;
}

function lireFiltres() {
  return {
    types: coches("type"), genres: coches("genre"), moments: coches("moment"), jours: coches("jour").map(Number),
    mots: $("mots").value, prixMax: lirePrix(), age: nombre("age"), fauteuil: $("fauteuil").checked,
    quand: $("quand").value, du: $("du").value, au: $("au").value,
    rayon: lireRayon(), centre: depart.centre,
    tri: $("tri").value,
  };
}

// Image fournie par la source, sinon l'illustration du type. alt vide : le titre est juste à côté.
// Types qui ont une illustration dans images/ (tous, aujourd'hui)
const ILLUSTRES = new Set(["theatre", "lecture", "concert", "expo", "jeune", "danse", "cinema", "conference", "atelier", "festival", "autre"]);
function visuel(e) {
  const image = e.image || (ILLUSTRES.has(e.type) && `images/${e.type}.webp`);
  // Image d'un autre site : sans « referrer », ce site ne sait pas quelle page l'affiche (et certains refusent sinon).
  const externe = e.image ? ' referrerpolicy="no-referrer"' : "";
  return `<span class="visuel ${e.type}">${image ? `<img src="${echapper(image)}" alt="" loading="lazy"${externe}>` : ""}</span>`;
}

// Image introuvable ou refusée par son site : on remet l'illustration du type, sinon le bloc de couleur.
// (Écouteur général : la sécurité du site interdit les onerror écrits dans le HTML.)
document.addEventListener("error", ev => {
  const img = ev.target;
  if (!(img instanceof HTMLImageElement) || !img.parentElement?.classList.contains("visuel")) return;
  const type = [...img.parentElement.classList].find(c => ILLUSTRES.has(c));
  if (type && !img.src.endsWith(`images/${type}.webp`)) img.src = `images/${type}.webp`;
  else img.remove();
}, true);

function coeur(e, avecTexte) {
  const oui = etat.connecte && etat.favoris.includes(e.id);
  const texte = oui ? "Retirer des favoris" : "Ajouter aux favoris";
  return `<button type="button" class="${avecTexte ? "action claire" : "coeur"}" data-favori="${echapper(e.id)}" aria-pressed="${oui}" ${avecTexte ? "" : `aria-label="${texte} : ${echapper(e.titre)}"`}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9a4.2 4.2 0 0 1 8-2 4.2 4.2 0 0 1 8 2c0 6-8 11-8 11z"/></svg>${avecTexte ? texte : ""}</button>`;
}

// --- Liste ---
function ligne(e, avecDate) {
  const extrait = e.accroche || e.presentation;
  return `<li><button type="button" class="sortie" data-id="${echapper(e.id)}">
    ${visuel(e)}
    <span class="corps">
      <span class="type ${e.type}">${TYPES[e.type]}</span>
      <strong>${echapper(e.titre)}</strong>
      <span class="ou">${icone(PIN)}<span>${e.lieu ? `${echapper(e.lieu)}, ` : ""}${echapper(e.commune)} (${echapper(e.code)})</span></span>
      <span class="moment">${icone(CALENDRIER)}<span>${avecDate ? `${enDate(e.quand, { month: "short" })}, ` : ""}${e.termine ? "terminé" : enCours(e) ? "en cours" : heureDe(e)}</span></span>
      ${extrait ? `<span class="extrait">${echapper(extrait)}</span>` : ""}
    </span>
    <span class="pied">
      <span class="km">${echapper(enKm(e.km))}</span>
      <span class="prix${e.prix === undefined ? " inconnu" : e.prix === 0 ? " gratuit" : ""}">${prixDe(e)}</span>
      <span class="ouvrir" aria-hidden="true">Voir la sortie</span>
    </span>
  </button>${coeur(e)}</li>`;
}

// --- Rangées à faire défiler, au-dessus de la liste : tirées des mêmes résultats. Cachées pendant une recherche écrite. ---
const MAX_RANGEE = 12, MIN_RANGEE = 4;
function afficherRails(cache) {
  const [de, a] = periode("weekend");
  const vus = new Set(); // une même sortie (ou un même titre) ne revient pas deux fois
  const rangee = (titre, garder) => {
    const liste = resultats.filter(garder).sort((x, y) => !!y.image - !!x.image) // celles qui ont une vraie image d'abord
      .filter(e => !vus.has(e.titre) && vus.add(e.titre)).slice(0, MAX_RANGEE).sort((x, y) => x.quand - y.quand);
    return liste.length < MIN_RANGEE ? "" : `<section class="rangee" aria-label="${titre}"><h2>${titre}</h2>
      <button type="button" class="fleche avant" hidden aria-label="${titre} : revenir en arrière"></button>
      <ul class="sorties">${liste.map(e => ligne(e, true)).join("")}</ul>
      <button type="button" class="fleche apres" aria-label="${titre} : voir la suite"></button></section>`;
  };
  $("rails").innerHTML = cache ? "" : rangee("Ce week-end", e => !e.fin && e.quand >= de && e.quand <= a) + rangee("Sorties gratuites", e => e.prix === 0);
}
$("rails").addEventListener("click", ev => {
  const fleche = ev.target.closest(".fleche");
  if (!fleche) return;
  const ul = fleche.parentElement.querySelector("ul");
  ul.scrollBy({ left: ul.clientWidth * (fleche.classList.contains("apres") ? 0.9 : -0.9) }); // en douceur : voir scroll-behavior dans style.css
});

// Au bout d'une rangée, la flèche qui ne mène nulle part disparaît. (true : « scroll » ne remonte pas tout seul.)
$("rails").addEventListener("scroll", ({ target: ul }) => {
  ul.parentElement.querySelector(".avant").hidden = ul.scrollLeft < 5;
  ul.parentElement.querySelector(".apres").hidden = ul.scrollLeft + ul.clientWidth > ul.scrollWidth - 5;
}, true);


function afficherListe(tri) {
  const lignes = resultats.slice(0, visibles);
  const reste = resultats.length - visibles;
  if (!resultats.length) {
    const cherche = echapper($("mots").value.trim()); // tout ce qui a été tapé, ville comprise
    $("resultats").innerHTML = cherche
      ? `<div class="vide"><img src="images/vide.webp" alt="" width="900" height="675"><p>Rien pour « ${cherche} » avec ces filtres. Vérifiez l'orthographe, ou cherchez plus loin.</p>
        <button type="button" class="action" id="elargir">Chercher « ${cherche} » partout, à toutes les dates</button></div>`
      : `<div class="vide"><img src="images/vide.webp" alt="" width="900" height="675"><p>Enlevez un filtre, choisissez une distance plus grande ou une période plus longue.</p>
        <button type="button" class="action" id="elargir">Voir toutes les sorties à venir</button></div>`;
    return;
  }
  const approchants = lignes.filter(e => e.approchant);
  $("resultats").innerHTML = (lignes[0].score !== undefined || filtres.villeCle // recherche en cours : classées par pertinence (et ville d'abord), donc sans titres de jours
    ? (approchants.length < lignes.length ? `<ul class="sorties">${lignes.filter(e => !e.approchant).map(e => ligne(e, true)).join("")}</ul>` : "")
      + (approchants.length ? `<h2>Résultats approchants</h2><ul class="sorties">${approchants.map(e => ligne(e, true)).join("")}</ul>` : "")
    : tri === "date"
    ? [...grouper(lignes, e => jourLong(e.quand))]
      .map(([jour, l]) => `<h2>${jour}</h2><ul class="sorties">${l.map(e => ligne(e)).join("")}</ul>`).join("")
    : `<ul class="sorties">${lignes.map(e => ligne(e, true)).join("")}</ul>`)
    + (reste > 0 ? `<button type="button" class="action" id="plus">Afficher plus (${reste.toLocaleString("fr-FR")} restantes)</button>` : "");
}

// Villes connues : grandes villes de France et communes des vraies sorties. Sert à reconnaître une ville tapée dans la recherche.
// Noms qui sont aussi des mots courants : jamais pris pour une ville (« tours de magie », « jus d'orange »).
const MOTS_COMMUNS = new Set(["tours", "nice", "orange", "sens", "vienne", "lens", "digne", "grasse", "bar", "ham", "eu", "rue", "vic", "cours", "mer", "pont", "saint", "sainte", "union"]);
const cleVille = nom => simplifier(nom).replace(/[^a-z0-9]+/g, " ").trim();
const VILLES = new Map(); // nom simplifié → { nom, centre, habitants }
function ajouterVille(nom, centre, habitants, code) {
  const cle = cleVille(nom);
  if (!VILLES.has(cle) || VILLES.get(cle).habitants < habitants) VILLES.set(cle, { nom, centre, habitants, code });
}
for (const [, departements] of FRANCE) for (const [code, , villes] of departements) for (const [nom, lat, lon, habitants] of villes) ajouterVille(nom, [lat, lon], habitants, code);
for (const [commune, liste] of grouper(EVENEMENTS.filter(e => e.vrai), e => e.commune)) {
  if (!VILLES.has(cleVille(commune))) ajouterVille(commune, [liste.reduce((s, e) => s + e.lat, 0) / liste.length, liste.reduce((s, e) => s + e.lon, 0) / liste.length], 0, liste[0].code);
}

// Premiers mots de noms composés trop courants pour désigner une ville à eux seuls (« grand concert » n'est pas Grand-Couronne).
const DEBUTS_VAGUES = new Set(["grand", "grande", "petit", "petite", "saint", "sainte", "notre", "chateau", "mont", "pont", "port", "bourg", "vieux", "neuf", "haute", "basse", "plan"]);
// La ville écrite dans la recherche, et le reste de la recherche ; sinon null.
// Un nom de plusieurs mots écrit en entier (« villeneuve tolosane », ou collé : « villeneuvetolosane ») gagne, le plus long d'abord.
// Sinon, un seul mot : une ville de ce nom, ou un nom composé qui commence par lui (« castanet » → Castanet-Tolosan) ;
// s'il y en a plusieurs (« villeneuve »), la plus proche du point de départ.
function trouverVille(recherche) {
  const texte = ` ${cleVille(recherche)} `;
  let longue = null, proche = null, mot = "";
  const plusProche = cle => !proche || distanceKm(depart.centre, VILLES.get(cle).centre) < distanceKm(depart.centre, VILLES.get(proche).centre);
  for (const cle of VILLES.keys()) {
    if (cle.length < 3 || MOTS_COMMUNS.has(cle)) continue;
    const composee = cle.includes(" ");
    if (composee && (texte.includes(` ${cle} `) || texte.includes(` ${cle.replace(/ /g, "")} `))) { // écrit en entier, séparé ou collé
      if (cle.length > (longue?.length ?? 0)) longue = cle;
      continue;
    }
    if (!composee && texte.includes(` ${cle} `) && plusProche(cle)) { proche = cle; mot = cle; continue; }
    const premier = cle.split(" ")[0];
    if (composee && premier.length >= 5 && !DEBUTS_VAGUES.has(premier) && !MOTS_COMMUNS.has(premier) && texte.includes(` ${premier} `) && plusProche(cle)) { proche = cle; mot = premier; }
  }
  if (longue) {
    const ecrit = texte.includes(` ${longue} `) ? longue : longue.replace(/ /g, "");
    return { ...VILLES.get(longue), cle: longue, reste: texte.replace(` ${ecrit} `, " ").trim() };
  }
  return proche && { ...VILLES.get(proche), cle: proche, reste: texte.replace(` ${mot} `, " ").trim() };
}

function afficher() {
  const lus = lireFiltres();
  // Une ville dans la recherche (« concert blagnac ») : on cherche autour d'elle, à 20 km au moins, sans changer le point de départ choisi.
  const ville = lus.mots.trim() ? trouverVille(lus.mots) : null;
  // Le rayon reste celui des filtres. La ville de départ (si c'en est une) passe en premier, jour par jour.
  const villeDepart = depart.ville ? cleVille(depart.ville) : null;
  const f = filtres = ville ? { ...lus, mots: ville.reste, villeCle: ville.cle, centre: ville.centre } : { ...lus, villeDepart }; // la carte suit cette zone
  $("dates").hidden = f.quand !== "dates";
  $("autre-distance").hidden = $("distance").value !== "autre";
  $("autre-prix").hidden = $("prix").value !== "autre";
  $("lieu").textContent = depart.phrase;
  const caches = f.moments.length + f.jours.length + (f.age !== null) + f.fauteuil + (f.genres.length > 0 && !f.types.includes("autre")); // sous-genres choisis sans tout « Autre »
  $("nb").textContent = caches ? `(${caches})` : "";

  const tousTypes = filtrer(EVENEMENTS, { ...f, types: [], genres: [] });
  resultats = tousTypes.filter(e => bonType(e, f));
  // Un type sans aucune sortie disparaît, sauf s'il est coché : il faut pouvoir le décocher.
  // Sans tenir compte de la recherche : sinon les boutons disparaîtraient à chaque lettre tapée.
  const presents = new Set((f.mots.trim() ? filtrer(EVENEMENTS, { ...f, types: [], genres: [], mots: "" }) : tousTypes).map(e => e.type));
  for (const c of document.querySelectorAll("[name=type]")) c.parentElement.hidden = !c.checked && !presents.has(c.value);
  visibles = PAR_PAGE;
  const proches = resultats.filter(e => e.approchant).length, n = resultats.length - proches;
  $("compte").textContent = (n ? `${n.toLocaleString("fr-FR")} sortie${n > 1 ? "s" : ""}` : "Aucune sortie ne correspond")
    + (f.mots.trim() ? ` pour « ${f.mots.trim()} »` : "")
    + (ville ? ` autour ${deVille(ville.nom)}${f.rayon !== null ? ` (${f.rayon} km)` : ""}` : "")
    + (proches ? `, et ${proches.toLocaleString("fr-FR")} approchante${proches > 1 ? "s" : ""}` : "");
  $("voir").textContent = resultats.length ? `Voir ${resultats.length.toLocaleString("fr-FR")} sortie${resultats.length > 1 ? "s" : ""}` : "Aucune sortie";
  afficherListe(f.tri);
  afficherRails(Boolean(lus.mots.trim()));
  cadrer(f.rayon, f.centre);
  dessinerCarte();
}

// --- Fiche détaillée ---
function ouvrirFiche(e) {
  const debut = new Date(e.debut);
  const fin = e.fin && new Date(e.fin);
  const info = (titre, texte) => `<div><dt>${titre}</dt><dd>${texte}</dd></div>`;
  $("fiche").innerHTML = `
    <form method="dialog"><button class="fermer" aria-label="Fermer">×</button></form>
    ${visuel(e)}
    <div class="bandeau ${e.type}">
      <p class="type ${e.type}">${TYPES[e.type]}</p>
      <h2 id="fiche-titre">${echapper(e.titre)}</h2>
      ${e.accroche ? `<p>${echapper(e.accroche)}</p>` : ""}
    </div>
    <div class="contenu">${e.vrai ? ficheVraie(e, debut, fin, info) : `
      <dl>
        ${info("Quand", fin
          ? `Du ${jourLong(debut)} au ${jourLong(fin)}<br>Ouvert tous les jours de ${heure(debut)} à ${heure(fin)}`
          : `<span class="date">${jourLong(debut)}</span> à ${heure(debut)}`)}
        ${info("Durée", e.duree ? enDuree(e.duree) : "Visite libre")}
        ${info("Où", `${echapper(e.lieu)}<br>${echapper(e.adresse)}, ${echapper(e.commune)} (${echapper(e.code)})<br>À ${echapper(enKm(e.km))} du point de départ`)}
        ${info("Prix", enPrix(e.prix))}
        ${info("Public", e.ageMin ? `À partir de ${e.ageMin} ans` : "Tout public")}
      </dl>
      <button type="button" class="action" disabled>Réserver</button>
      ${coeur(e, true)}
      <p class="note">Événement fictif : le lien sera actif avec les vrais événements.</p>

      <h3>Présentation</h3>
      <p>${echapper(e.presentation)}</p>
      <p><strong>Avec :</strong> ${echapper(e.avec)}</p>

      <h3>Au programme</h3>
      <ul>${e.deroule.map(x => `<li>${echapper(x)}</li>`).join("")}</ul>

      <h3>Tarifs et réservation</h3>
      ${e.tarifs.length ? `<table>${e.tarifs.map(([nom, prix]) => `<tr><th scope="row">${echapper(nom)}</th><td>${enEuros(prix)}</td></tr>`).join("")}</table>`
        : `<p>${e.prix === null ? "Participation libre : chacun donne ce qu'il veut." : "Gratuit pour tous."}</p>`}
      <p>${echapper(e.reservation)}${e.places ? ` Salle de ${e.places} places.` : ""}</p>

      <h3>Venir sur place</h3>
      <p>${echapper(e.acces)}</p>
      <p>${e.fauteuil ? "Accessible en fauteuil roulant." : "Non accessible en fauteuil roulant."}${e.boucle ? " Équipé d'une boucle magnétique pour les personnes malentendantes." : ""}</p>

      <h3>Organisateur</h3>
      <p>${echapper(e.organisateur)}<br><span class="note">Source : ${echapper(e.source)}</span></p>
    `}</div>`;
  $("fiche").dataset.sortie = e.id; // pour son adresse #sortie-…
  $("fiche").showModal();
  $("fiche").scrollTop = 0;
}

// Vraie sortie (Haute-Garonne) : on n'affiche que ce que la source donne, et on renvoie vers son site.
function ficheVraie(e, debut, fin, info) {
  const lienExterne = (url, classe, texte) => `<a class="action ${classe}" href="${echapper(url)}" target="_blank" rel="noopener noreferrer">${texte}</a>`;
  return `
      <dl>
        ${info("Quand", fin
          ? `Du ${jourLong(debut)} au ${jourLong(fin)}<br>Jours et horaires précis sur le site de l'organisateur`
          : `<span class="date">${jourLong(debut)}</span>${e.sansHeure ? "<br>Horaire à préciser" : ` à ${heure(debut)}`}`)}
        ${e.duree ? info("Durée", enDuree(e.duree)) : ""}
        ${info("Où", `${e.lieu ? `${echapper(e.lieu)}<br>` : ""}${e.adresse ? `${echapper(e.adresse)}, ` : ""}${echapper(e.commune)} (${echapper(e.code)})<br>À ${echapper(enKm(e.km))} du point de départ`)}
        ${info("Prix", e.prixTexte ? echapper(e.prixTexte) : e.prix === 0 ? "Gratuit" : "Inconnu")}
        ${info("Public", e.ageMin ? `À partir de ${e.ageMin} ans` : "Tout public")}
      </dl>
      ${e.billetterie ? lienExterne(e.billetterie, "", "Réserver") : ""}
      ${coeur(e, true)}
      ${e.lien ? lienExterne(e.lien, "claire", "Voir sur le site de l'organisateur") : ""}
      ${e.presentation ? `<h3>Présentation</h3><p>${echapper(e.presentation)}</p>` : ""}
      ${e.fauteuil ? `<h3>Venir sur place</h3><p>Accessible en fauteuil roulant.</p>` : ""}
      <h3>Organisateur</h3>
      <p>${echapper(e.organisateur)}<br><span class="note">Informations relevées sur son site le ${enDate(new Date(COLLECTE_DATE), { month: "long", year: "numeric" })}. Vérifiez-les avant de vous déplacer.</span></p>`;
}

// --- Interactions ---
document.addEventListener("click", ev => {
  const bouton = ev.target.closest("[data-id]");
  if (bouton) {
    const e = PAR_ID.get(Number(bouton.dataset.id));
    if (bouton.closest("#resultats")) montrerSurCarte(e);
    ouvrirFiche({ ...e, km: distanceKm(depart.centre, [e.lat, e.lon]) });
  }
  if (ev.target.classList.contains("zoomer")) {
    carte.closePopup();
    carte.setView([Number(ev.target.dataset.lat), Number(ev.target.dataset.lon)], carte.getZoom() + 3, { animate: false });
  }
  if (ev.target.tagName === "DIALOG") ev.target.close(); // clic sur le fond
  if (ev.target.id === "plus") {
    const premierNouveau = visibles;
    visibles += PAR_PAGE;
    afficherListe($("tri").value);
    document.querySelectorAll("#resultats .sortie")[premierNouveau].focus({ preventScroll: true });
  }
  if (ev.target.id === "elargir") {
    const garde = depart, mots = $("mots").value;
    $("filtres").reset();
    depart = garde;
    $("mots").value = mots; // on élargit la recherche, on ne l'efface pas
    $("quand").value = "5a";
    $("distance").value = "";
    $("filtres").dispatchEvent(new Event("input"));
  }
});

// Les résultats suivent déjà chaque changement : le bouton (ou Entrée) y descend, et ferme le clavier du téléphone.
const allerAuxResultats = () => document.querySelector("main").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
$("filtres").addEventListener("submit", ev => {
  ev.preventDefault();
  document.activeElement.blur();
  allerAuxResultats();
});
$("filtres").addEventListener("reset", () => { depart = TOULOUSE; setTimeout(afficher); }); // les champs ne sont remis à zéro qu'après cet événement
const surFiltre = ev => {
  // « Autre » et ses sous-genres : cocher Autre coche tout ; Autre reste coché tant que tous ses sous-genres le sont.
  const genres = [...document.querySelectorAll("[name=genre]")];
  const autre = document.querySelector("[name=type][value=autre]");
  if (ev.target === autre) genres.forEach(g => g.checked = autre.checked);
  if (ev.target.name === "genre") autre.checked = genres.every(g => g.checked);
  afficher();
  // Prêt à écrire, sans effacer le nombre proposé (choix « autre » des listes Distance et Prix, pas le bouton « Autre »)
  if (ev.target.tagName === "SELECT" && ev.target.value === "autre") (ev.target.id === "prix" ? $("euros") : $("km")).select();
};
$("filtres").addEventListener("input", surFiltre);
document.querySelector("main").addEventListener("input", surFiltre); // colonne des filtres et tri, hors du formulaire

// Colonne des filtres : toujours ouverte sur grand écran, repliée ailleurs.
const GRAND_ECRAN = matchMedia("(min-width: 1280px)");
const reglerColonne = () => { $("avance").open = GRAND_ECRAN.matches; };
GRAND_ECRAN.addEventListener("change", reglerColonne);
reglerColonne();
$("avance").querySelector("summary").addEventListener("click", ev => { if (GRAND_ECRAN.matches) ev.preventDefault(); });

// --- Choix du point de départ, pour la recherche ou pour les préférences du compte ---
const pourRecherche = choix => { depart = choix; afficher(); };
let auChoix = pourRecherche;
function partirDe(phrase, centre, ville) {
  $("depart").close();
  auChoix({ phrase, centre, ...(ville && { ville }) });
}

const deVille = nom => nom.startsWith("Le ") ? `du ${nom.slice(3)}`
  : nom.startsWith("Les ") ? `des ${nom.slice(4)}`
  : /^[AEIOUYÉÈÊÎŒ]/.test(nom) ? `d'${nom}` : `de ${nom}`;

function montrerCartePoint(oui) {
  $("depart-carte").hidden = !oui;
  $("depart-villes").hidden = oui;
}

function choisirDepart(suite) {
  auChoix = suite;
  $("geoloc").hidden = suite !== pourRecherche; // ses messages s'affichent dans la liste, derrière la fenêtre
  if (!$("regions").innerHTML) {
    $("regions").innerHTML = FRANCE.map(([region, departements], r) => `<details name="region"><summary>${echapper(region)}</summary>
      ${departements.map(([code, nom, villes], d) => `<details name="departement"><summary>${echapper(nom)} (${code})</summary>
        <div class="villes">${villes.map(([ville], v) => `<button type="button" data-ville="${r},${d},${v}">${echapper(ville)}</button>`).join("")}</div>
      </details>`).join("")}</details>`).join("");
  }
  montrerCartePoint(false);
  $("depart").showModal();
}
$("lieu").addEventListener("click", () => choisirDepart(pourRecherche));

$("regions").addEventListener("click", ev => {
  if (!ev.target.dataset.ville) return;
  const [r, d, v] = ev.target.dataset.ville.split(",");
  const [nom, lat, lon] = FRANCE[r][1][d][2][v];
  partirDe(deVille(nom), [lat, lon], nom);
});

let cartePoint, point, villePointee = null; // villePointee : nom de la ville où le point a été posé, tant qu'on ne l'a pas bougé
$("placer").hidden = !window.L;
$("placer").addEventListener("click", () => ouvrirCartePoint());

// Carte pour choisir son point. Avec une ville : le point y est déjà posé, il reste à valider (ou à le déplacer).
function ouvrirCartePoint(ville) {
  montrerCartePoint(true);
  if (!cartePoint) creerCartePoint();
  else cartePoint.invalidateSize();
  if (!ville) return;
  cartePoint.setView(ville.centre, 13);
  poserPoint(L.latLng(ville.centre));
  villePointee = ville.nom;
  $("point-message").textContent = `Point posé sur ${ville.nom}. Déplacez-le si besoin, puis validez.`;
}

function poserPoint(latlng) {
  $("valider-point").disabled = false;
  if (point) return point.setLatLng(latlng);
  point = L.marker(latlng, { draggable: true, title: "Votre point de départ", icon: L.divIcon({ className: "repere depart", iconSize: [30, 30] }) }).addTo(cartePoint);
  let avant;
  point.on("dragstart", () => { avant = point.getLatLng(); });
  point.on("dragend", () => {
    if (!dansContour([point.getLatLng().lat, point.getLatLng().lng], CONTOUR)) { point.setLatLng(avant); $("point-message").textContent = "Choisissez un point en France."; }
    else { villePointee = null; $("point-message").textContent = ""; }
  });
}

function creerCartePoint() {
  cartePoint = carteDeFrance("carte-point").setView([46.2, 2.2], 5);
  const enFrance = ({ lat, lng }) => {
    const oui = dansContour([lat, lng], CONTOUR);
    $("point-message").textContent = oui ? "" : "Choisissez un point en France.";
    return oui;
  };
  cartePoint.on("click", ({ latlng }) => {
    if (!enFrance(latlng)) return;
    poserPoint(latlng);
    villePointee = null;
  });
}
$("retour-villes").addEventListener("click", () => montrerCartePoint(false));
$("valider-point").addEventListener("click", () => {
  const { lat, lng } = point.getLatLng();
  partirDe(villePointee ? deVille(villePointee) : "de mon point sur la carte", [lat, lng], villePointee);
});

// --- Ville tapée : nos villes tout de suite, puis toutes les communes de France (geo.api.gouv.fr) ---
let minuterieVille, numeroDemande = 0, villesProposees = [];
function proposerVilles(liste, message = "") {
  villesProposees = liste;
  $("ville-choix").innerHTML = liste.map((v, i) => `<button type="button" data-choix="${i}">${echapper(v.nom)}${v.code ? ` (${echapper(v.code)})` : ""}</button>`).join("");
  $("ville-message").textContent = message;
}
$("ville-cherchee").addEventListener("input", () => {
  clearTimeout(minuterieVille);
  const tape = $("ville-cherchee").value.trim();
  numeroDemande++; // une réponse arrivée après une nouvelle frappe est ignorée
  if (tape.length < 2) return proposerVilles([]);
  const cle = cleVille(tape);
  const connues = [...VILLES.values()].filter(v => cleVille(v.nom).startsWith(cle)).sort((x, y) => y.habitants - x.habitants).slice(0, 6);
  proposerVilles(connues);
  const numero = numeroDemande;
  minuterieVille = setTimeout(async () => {
    let communes = null;
    try {
      const reponse = await fetch(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(tape)}&fields=nom,centre,codeDepartement&boost=population&limit=6`);
      if (reponse.ok) communes = await reponse.json();
    } catch { /* hors ligne : on garde nos villes */ }
    if (numero !== numeroDemande) return;
    // Données venues d'ailleurs : on ne garde que des noms et des positions valides, en France métropolitaine.
    const trouvees = (Array.isArray(communes) ? communes : []).map(c => ({
      nom: String(c?.nom ?? ""), code: String(c?.codeDepartement ?? ""),
      centre: [Number(c?.centre?.coordinates?.[1]), Number(c?.centre?.coordinates?.[0])],
    })).filter(v => v.nom && Number.isFinite(v.centre[0]) && Number.isFinite(v.centre[1]) && dansContour(v.centre, CONTOUR));
    const liste = trouvees.length ? trouvees : connues;
    proposerVilles(liste, liste.length ? "" : `Pas de ville « ${tape} » en France. Vérifiez l'orthographe, ou placez un point sur la carte.`);
  }, 250);
});
$("ville-cherchee").addEventListener("keydown", ev => {
  if (ev.key === "Enter" && villesProposees.length) $("ville-choix").querySelector("button").click(); // Entrée : la première ville proposée
});
$("ville-choix").addEventListener("click", ev => {
  const ville = villesProposees[ev.target.closest("[data-choix]")?.dataset.choix];
  if (!ville) return;
  if (window.L) ouvrirCartePoint(ville);
  else partirDe(deVille(ville.nom), ville.centre, ville.nom); // sans carte : on part directement de la ville
});

$("geoloc").addEventListener("click", () => {
  $("depart").close();
  $("compte").textContent = "Recherche de votre position…";
  allerAuxResultats(); // ce message et l'éventuel échec s'affichent là
  const avant = depart;
  const echec = raison => {
    if (depart !== avant) return; // un autre départ a été choisi entre-temps
    afficher();
    $("compte").textContent += `. ${raison}, la recherche part toujours ${depart.phrase}.`;
  };
  if (!navigator.geolocation) return echec("Position introuvable");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const centre = [coords.latitude, coords.longitude];
      if (!dansContour(centre, CONTOUR)) return echec("Vous êtes hors de France");
      if (depart === avant) partirDe("de ma position", centre);
    },
    () => echec("Position introuvable"), { timeout: 10000 });
});

let carteEmpilee = false; // #carte ajoutée à l'historique par nous : « Événements » peut alors simplement revenir en arrière
function montrerVue(surCarte, adresse = "pousser") { // adresse : "pousser" (nouvelle page), "remplacer" (au démarrage) ou "rien" (bouton retour)
  ecrireAdresseVue(surCarte, adresse);
  document.body.classList.toggle("vue-carte", surCarte);
  $("nav-evenements").setAttribute("aria-current", !surCarte); // soulignement du menu
  $("nav-carte").setAttribute("aria-current", surCarte);
  page.scrollTo(0, 0);
  reglerColonne();
  if (carte) carte.invalidateSize();
}
function ecrireAdresseVue(surCarte, adresse) {
  if (adresse === "rien") return;
  if (surCarte && location.hash !== "#carte") {
    if (adresse === "pousser") { history.pushState(null, "", "#carte"); carteEmpilee = true; }
    else history.replaceState(null, "", "#carte");
  } else if (!surCarte && location.hash === "#carte") {
    if (adresse === "pousser" && carteEmpilee) { carteEmpilee = false; history.back(); }
    else history.replaceState(null, "", sansAdresse());
  }
}

// Téléphone : un grand balayage vers la droite sur une fiche la ferme, comme la croix. La fiche suit le doigt ;
// un petit geste (moins de 40 % de l'écran) ou un geste surtout vertical (défilement) la laisse en place.
let balayage = null;
$("fiche").addEventListener("touchstart", ev => {
  const doigt = ev.touches[0];
  balayage = ev.touches.length === 1 ? { x: doigt.clientX, y: doigt.clientY, dx: 0 } : null;
}, { passive: true });
$("fiche").addEventListener("touchmove", ev => {
  if (!balayage) return;
  const doigt = ev.touches[0];
  const dx = doigt.clientX - balayage.x, dy = Math.abs(doigt.clientY - balayage.y);
  if (!balayage.dx && dy > Math.abs(dx)) { balayage = null; return; } // geste vertical : c'est un défilement
  balayage.dx = Math.max(0, dx);
  $("fiche").style.transform = `translateX(${balayage.dx}px)`;
}, { passive: true });
$("fiche").addEventListener("touchend", () => {
  if (!balayage) return;
  const fermer = balayage.dx > innerWidth * 0.4;
  balayage = null;
  $("fiche").style.transition = "transform .2s";
  $("fiche").style.transform = fermer ? "translateX(100%)" : "";
  setTimeout(() => {
    $("fiche").style.transition = "";
    if (fermer) { $("fiche").close(); $("fiche").style.transform = ""; }
  }, 200);
});

// --- Une adresse par « page » : #sortie-123, #carte, #compte, #favoris, #deposer, #depart (toujours dans le même onglet) ---
// Ouvrir une fenêtre ajoute son adresse à l'historique ; le bouton retour la referme ; un lien avec l'adresse la rouvre.
const pile = []; // fenêtres ouvertes, de la plus ancienne à la plus récente : { fenetre, adresse, empilee }
const sansAdresse = () => location.pathname + location.search;
const adresseDu = () => document.body.classList.contains("vue-carte") ? "#carte" : sansAdresse(); // adresse de la page derrière les fenêtres
const adresseDe = fenetre => fenetre.id === "fiche" ? `#sortie-${fenetre.dataset.sortie}`
  : fenetre.id === "fenetre-compte" ? ($("panneau-favoris").hidden ? "#compte" : "#favoris")
  : fenetre.id === "fenetre-depot" ? "#deposer" : "#depart";

function prendreAdresse(fenetre, remplacer) {
  if (pile.some(p => p.fenetre === fenetre)) return;
  const adresse = adresseDe(fenetre);
  const dejaLa = location.hash === adresse; // ouverte par le bouton retour/avant ou par un lien
  pile.push({ fenetre, adresse, empilee: !dejaLa && !remplacer });
  if (dejaLa) return;
  remplacer ? history.replaceState(null, "", adresse) : history.pushState(null, "", adresse);
}
function quitterAdresse(fenetre, remplacee) {
  const i = pile.findIndex(p => p.fenetre === fenetre);
  if (i < 0) return; // fermée par le bouton retour : l'adresse a déjà changé
  const [{ adresse, empilee }] = pile.splice(i, 1);
  if (remplacee || location.hash !== adresse) return; // une autre fenêtre prend sa place dans l'historique
  if (empilee) history.back(); // fermée à la main (croix, Échap, fond) : on retire son adresse de l'historique
  else history.replaceState(null, "", pile.at(-1)?.adresse ?? adresseDu()); // arrivée par un lien : surtout pas quitter le site
}

// Bouton retour ou avant, ou lien direct : on met la page dans l'état que dit l'adresse.
function appliquerAdresse() {
  const h = location.hash;
  while (pile.length && pile.at(-1).adresse !== h) pile.pop().fenetre.close();
  if (pile.length) return;
  if (h !== "#carte") carteEmpilee = false;
  const sortie = PAR_ID.get(Number(h.match(/^#sortie-(\d+)$/)?.[1]));
  if (sortie) ouvrirFiche({ ...sortie, km: distanceKm(depart.centre, [sortie.lat, sortie.lon]) });
  else if (h === "#compte" || h === "#favoris") ouvrirCompte(h === "#favoris" ? "favoris" : "profil");
  else if (h === "#deposer") $("nav-deposer").click();
  else if (h === "#depart") choisirDepart(pourRecherche);
  else {
    if (h && h !== "#carte") history.replaceState(null, "", sansAdresse()); // adresse inconnue (sortie disparue…) : page d'accueil
    const surCarte = h === "#carte";
    if (surCarte !== document.body.classList.contains("vue-carte")) montrerVue(surCarte, "rien"); // sinon rien : on garde sa place dans la liste
  }
  // Un lien peut ouvrir une autre fenêtre que la sienne (#favoris sans compte ouvre #compte) : sans cette correction, la fermer la rouvrait sans fin
  const ouverte = document.querySelector("dialog[open]");
  if (ouverte) history.replaceState(null, "", adresseDe(ouverte));
}
addEventListener("popstate", appliquerAdresse);

const surveiller = new MutationObserver(changements => {
  const fermees = [], ouvertes = [];
  for (const { target } of changements) if (target.tagName === "DIALOG") (target.open ? ouvertes : fermees).push(target);
  for (const f of fermees) quitterAdresse(f, ouvertes.length > 0);
  for (const f of ouvertes) prendreAdresse(f, fermees.length > 0);
});
for (const fenetre of document.querySelectorAll("dialog")) surveiller.observe(fenetre, { attributes: true, attributeFilter: ["open"] });

// Flèche « revenir en haut » : visible dès que le bandeau de recherche est sorti de l'écran.
new IntersectionObserver(([bandeau]) => { $("haut").hidden = bandeau.isIntersecting; }).observe(document.querySelector("header"));
$("haut").addEventListener("click", ev => {
  page.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  setTimeout(() => {
    if (page.scrollTop > 0) page.scrollTo(0, 0); // certains navigateurs n'animent pas le défilement : on saute
    if (!ev.detail) $("quand").focus({ preventScroll: true }); // au clavier seulement (detail = 0) : on repart du premier filtre, la flèche ayant disparu
  }, 900);
});

// La barre du haut reste collée en haut ; sa hauteur change (sur deux lignes, grand texte) : la carte se place juste dessous.
new ResizeObserver(([{ target }]) => {
  document.documentElement.style.setProperty("--haut-barre", `${target.offsetHeight}px`);
  carte?.invalidateSize();
}).observe(document.querySelector(".barre"));

afficher();
