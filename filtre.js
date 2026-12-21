const TYPES = {
  theatre: "Spectacle", lecture: "Lecture", concert: "Concert", expo: "Exposition", jeune: "Jeune public",
  danse: "Danse", cinema: "Cinéma", conference: "Conférence", festival: "Festival", atelier: "Atelier", autre: "Autre",
};
// Sous-genres des sorties « Autre » (vraies sorties), proposés dans « Plus de filtres »
const GENRES = {
  jeuxvideo: "Jeux vidéo", jeux: "Jeux et énigmes", quiz: "Quiz, loto, karaoké", cours: "Cours et formations",
  nature: "Nature et jardin", sciences: "Sciences", sante: "Santé et bien-être", histoire: "Histoire et mémoire",
  vielocale: "Vie locale", divers: "Divers",
};
const MOMENTS ={ matin: [0, 12], apresmidi: [12, 18], soir: [18, 24] };
const DERNIER_JOUR = 5 * 365 + 1; // on montre au plus 5 ans à l'avance

function aJour(maintenant, jours, finDeJournee = false) {
  const d = new Date(maintenant);
  d.setDate(d.getDate() + jours);
  finDeJournee ? d.setHours(23, 59, 59, 999) : d.setHours(0, 0, 0, 0);
  return d;
}

// Début et fin de la période. Jamais avant maintenant, jamais à plus d'un an.
// `du` et `au` ("AAAA-MM-JJ" ou vide) ne servent que pour quand = "dates", dans n'importe quel ordre.
function periode(quand, maintenant = new Date(), du = "", au = "") {
  let de, a;
  if (quand === "dates") {
    if (du && au && du > au) [du, au] = [au, du];
    de = du ? new Date(`${du}T00:00`) : maintenant;
    a = au ? new Date(`${au}T23:59:59.999`) : aJour(maintenant, DERNIER_JOUR, true);
  } else {
    const jour = maintenant.getDay(); // 0 = dimanche
    const [premier, dernier] = {
      aujourdhui: [0, 0], demain: [1, 1], weekend: jour === 0 ? [0, 0] : [6 - jour, 7 - jour],
      "7j": [0, 6], "14j": [0, 13], "1m": [0, 30], "3m": [0, 91], "6m": [0, 182], "1a": [0, 365], "3a": [0, 3 * 365 + 1], "5a": [0, DERNIER_JOUR],
    }[quand];
    de = aJour(maintenant, premier);
    a = aJour(maintenant, dernier, true);
  }
  const limite = aJour(maintenant, DERNIER_JOUR, true);
  return [de < maintenant ? maintenant : de, a > limite ? limite : a];
}

// Distance à vol d'oiseau en km (haversine)
function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const h = Math.sin((lat2 - lat1) * rad / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Le point [latitude, longitude] est-il dans un des morceaux du contour ? (nombre impair de bords croisés vers l'est)
function dansContour([lat, lon], contour) {
  return contour.some(morceau => {
    let dedans = false;
    morceau.forEach(([lat1, lon1], i) => {
      const [lat2, lon2] = morceau.at(i - 1);
      if ((lat1 > lat) !== (lat2 > lat) && lon < (lon2 - lon1) * (lat - lat1) / (lat2 - lat1) + lon1) dedans = !dedans;
    });
    return dedans;
  });
}

// Premier moment où aller à la sortie dans la période, un des jours voulus (0 = dimanche), ou null.
function premiereDate(e, de, a, jours) {
  const debut = new Date(e.debut);
  const fin = e.fin ? new Date(e.fin) : e.sansHeure ? aJour(debut, 0, true) : debut; // sans horaire : valable toute la journée
  let d = debut < de ? de : debut;
  while (d <= fin && d <= a) {
    const fermeture = new Date(d);
    fermeture.setHours(fin.getHours(), fin.getMinutes());
    if ((!e.fin || d <= fermeture) && (!jours.length || jours.includes(d.getDay()))) return d;
    d = aJour(d, 1);
    d.setHours(debut.getHours(), debut.getMinutes());
  }
  return null;
}

function auBonMoment(e, moments) {
  if (e.sansHeure) return true; // horaire inconnu : on ne l'écarte pas
  const ouvre = new Date(e.debut).getHours();
  const ferme = e.fin ? new Date(e.fin).getHours() : ouvre + 0.5;
  return !moments.length || moments.some(m => ouvre < MOMENTS[m][1] && ferme > MOMENTS[m][0]);
}

const simplifier = texte => texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// --- Recherche : titre, lieu, commune, artistes, organisateur, type ---
// Mots ajoutés à chaque type : « film » trouve le cinéma, « musique » les concerts, « enfant » le jeune public…
const SYNONYMES = {
  theatre: "theatre piece comedie cirque", lecture: "livre conte poesie auteur", concert: "musique chanson",
  expo: "exposition musee photo peinture", jeune: "enfant famille spectacle", danse: "ballet spectacle",
  cinema: "cine film projection seance", conference: "conf rencontre debat", festival: "fete", atelier: "stage cours initiation",
};
const MOTS_VIDES = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "en", "et", "un", "une", "pour", "avec"]);
const textes = new WeakMap(); // texte de recherche de chaque événement, calculé une fois
const texteDe = e => {
  if (!textes.has(e)) textes.set(e, simplifier([e.titre, e.accroche, e.presentation, e.avec, e.lieu, e.commune, e.organisateur, TYPES[e.type], SYNONYMES[e.type]].join(" ")));
  return textes.get(e);
};
const vocabulaires = new WeakMap(); // tous les mots connus d'une liste d'événements
const vocabulaireDe = evenements => {
  if (!vocabulaires.has(evenements)) vocabulaires.set(evenements, new Set(evenements.flatMap(e => texteDe(e).split(/[^a-z0-9]+/))));
  return vocabulaires.get(evenements);
};

// Nombre de lettres à changer, ajouter ou enlever pour passer d'un mot à l'autre (on s'arrête à 2).
function ecart(x, y) {
  if (Math.abs(x.length - y.length) > 1) return 2;
  let avant = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= y.length; j++) ligne[j] = Math.min(avant[j] + 1, ligne[j - 1] + 1, avant[j - 1] + (x[i - 1] !== y[j - 1]));
    avant = ligne;
  }
  return avant[y.length];
}

// Chaque mot cherché devient une liste de formes acceptées : le mot (sans s ni x final),
// et, s'il n'existe nulle part, les mots connus à une faute de frappe près (« teatre » → « theatre »).
function formesCherchees(recherche, evenements) {
  const vocabulaire = vocabulaireDe(evenements);
  const connus = [...vocabulaire];
  return simplifier(recherche).split(/[^a-z0-9]+/).filter(m => m.length > 1 && !MOTS_VIDES.has(m)).map(m => {
    const mot = m.length > 4 ? m.replace(/[sx]$/, "") : m; // pas sur les mots courts : « gras » deviendrait « gra » (photographe)
    if (mot.length < 5 || connus.some(v => v.includes(mot))) return [mot];
    return [mot, ...connus.filter(v => v.length >= 4 && ecart(mot, v) === 1)];
  });
}

// Type coché, ou sous-genre coché pour une sortie « Autre ». Rien de coché : tout passe.
const bonType = (e, f) => !f.types.length && !f.genres?.length || f.types.includes(e.type) || e.type === "autre" && !!f.genres?.includes(e.genre);

// Les filtres se cumulent. Une liste vide, ou null pour rayon, prixMax et age, veut dire "peu importe".
// Chaque résultat reçoit `km` et `quand` (premier moment où y aller).
// Pertinence d'une sortie pour la recherche : chaque mot trouvé vaut 3 dans le titre, 2 dans le lieu ou les artistes, 1 ailleurs.
// La phrase entière dans le titre ajoute 5. `trouves` = nombre de mots trouvés.
const titres = new WeakMap(), lieux = new WeakMap(), colles = new WeakMap(), salles = new WeakMap();
const enCache = (cache, e, texte) => { if (!cache.has(e)) cache.set(e, simplifier(texte())); return cache.get(e); };
const coller = texte => texte.replace(/[^a-z0-9]/g, ""); // « saint-lys » → « saintlys », « jeux vidéo » → « jeuxvideo »
// Nom de la salle (sans la commune), en minuscules sans accents
const salleDe = e => enCache(salles, e, () => e.lieu ?? "");
function pertinence(e, formes, phrase) {
  const titre = enCache(titres, e, () => e.titre);
  const lieu = enCache(lieux, e, () => [e.lieu, e.commune, e.avec, e.organisateur].join(" "));
  const colle = enCache(colles, e, () => coller(simplifier(`${e.titre} ${e.lieu} ${e.commune}`)));
  let score = phrase && titre.includes(phrase) ? 5 : 0, trouves = 0;
  for (const variantes of formes) {
    // Mot collé ou séparé, peu importe : « saintlys » trouve Saint-Lys
    const dans = texte => variantes.some(v => texte.includes(v)) || (texte === titre || texte === lieu) && variantes.some(v => v.length >= 5 && colle.includes(v));
    const points = dans(titre) ? 3 : dans(lieu) ? 2 : dans(texteDe(e)) ? 1 : 0;
    score += points;
    trouves += points > 0;
  }
  return { score, trouves };
}

// Avec une recherche : d'abord les sorties qui ont tous les mots, les plus pertinentes en tête ;
// puis, marquées `approchant`, celles qui en ont au moins la moitié (recherche de 2 mots ou plus).
function filtrer(evenements, f, maintenant = new Date()) {
  const [de, a] = periode(f.quand, maintenant, f.du, f.au);
  const formes = f.mots.trim() ? formesCherchees(f.mots, evenements) : [];
  const phrase = formes.length > 1 ? simplifier(f.mots.trim()) : "";
  const minimum = formes.length > 1 ? Math.ceil(formes.length / 2) : formes.length;
  // Recherche d'une salle (« odyssud », « théâtre garonne ») : si tous les mots sont dans le nom de 1 à 3 salles, on ne garde que leurs sorties.
  const sallesVisees = formes.length ? sallesDe(evenements, formes) : null;
  const notes = new Map();
  const note = e => {
    if (!formes.length) return true;
    if (sallesVisees && !sallesVisees.has(`${salleDe(e)}|${e.commune}`)) return false;
    const n = pertinence(e, formes, phrase);
    if (n.trouves < minimum) return false;
    notes.set(e, n);
    return true;
  };
  const prix = e => e.prix === undefined ? Infinity : e.prix ?? 0; // libre (null) = sans payer ; inconnu (undefined) = classé en dernier quand on trie par prix
  const tris = { date: () => 0, distance: (x, y) => x.km - y.km, prix: (x, y) => prix(x) - prix(y) };
  return evenements
    .filter(e => bonType(e, f)
      && (f.prixMax === null || e.prix === undefined || prix(e) <= f.prixMax) // prix inconnu : gardé quel que soit le prix choisi
      && (f.age === null || e.ageMin <= f.age)
      && (!f.fauteuil || e.fauteuil)
      && auBonMoment(e, f.moments)
      && note(e))
    .map(e => {
      const n = notes.get(e);
      return { ...e, km: distanceKm(f.centre, [e.lat, e.lon]), ...(n && { score: n.score, approchant: n.trouves < formes.length }) };
    })
    .filter(e => (f.rayon === null || e.km <= f.rayon) && (e.quand = premiereDate(e, de, a, f.jours)))
    // Ville tapée dans la recherche (f.villeCle) : à mots trouvés égaux, ses sorties passent devant celles des villes autour.
    .sort((x, y) => (x.approchant ?? false) - (y.approchant ?? false)
      || (f.villeCle ? dansVille(y, f.villeCle) - dansVille(x, f.villeCle) : 0)
      || (f.tri === "date" && formes.length ? (y.score - x.score) : tris[f.tri](x, y))
      // Ville de départ (f.villeDepart) : le même jour, ses sorties d'abord. Avec une recherche, à pertinence égale.
      || (f.villeDepart && f.tri === "date" ? (formes.length ? 0 : jour(x.quand) - jour(y.quand)) || dansVille(y, f.villeDepart) - dansVille(x, f.villeDepart) : 0)
      || x.quand - y.quand);
}
const jour = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dansVille = (e, cle) => simplifier(e.commune).replace(/[^a-z0-9]+/g, " ").trim() === cle;

// Salles (nom + commune) dont le nom contient tous les mots cherchés ; null si c'est vague : aucune salle, plus de 3,
// ou des mots qui désignent plus souvent des titres que la salle (« concert » ne doit pas se limiter à une « Salle Concert »).
const MAX_SALLES = 3;
function sallesDe(evenements, formes) {
  const trouvees = new Set();
  let dansSalle = 0, dansTitre = 0;
  const contient = texte => formes.every(variantes => variantes.some(v => texte.includes(v)));
  for (const e of evenements) {
    const salle = salleDe(e);
    if (salle && contient(salle)) {
      dansSalle++;
      trouvees.add(`${salle}|${e.commune}`);
      if (trouvees.size > MAX_SALLES) return null;
    }
    if (contient(enCache(titres, e, () => e.titre))) dansTitre++;
  }
  return trouvees.size && dansSalle > dansTitre ? trouvees : null;
}

// Contrôle d'un événement à son arrivée (porte d'entrée des données) : null s'il est inutilisable.
// Les textes restent libres : ils sont toujours affichés avec echapper().
const positifOuNull = x => Number.isFinite(x) && x >= 0 ? x : null;
function nettoyer(e) {
  if (!e || !Object.hasOwn(TYPES, e.type) || !Number.isInteger(e.id) || !/^(\d{2,3}|2A|2B)$/.test(e.code)
    || !Number.isFinite(e.lat) || !Number.isFinite(e.lon)
    || (e.prix != null && positifOuNull(e.prix) === null)
    || (e.prix === undefined && !e.vrai)) return null; // null = prix libre, undefined = inconnu (vraies sorties seulement) : un prix illisible ne doit pas devenir « Prix libre »
  const lien = u => typeof u === "string" && /^https?:\/\//i.test(u) ? u : undefined; // jamais de javascript: dans un lien
  return {
    ...e,
    prix: e.prix === undefined ? undefined : positifOuNull(e.prix), lien: lien(e.lien), billetterie: lien(e.billetterie),
    image: typeof e.image === "string" && /^https:\/\//i.test(e.image) ? e.image : null, ageMin: positifOuNull(e.ageMin) ?? 0, places: positifOuNull(e.places), duree: positifOuNull(e.duree),
    tarifs: Array.isArray(e.tarifs) ? e.tarifs.filter(t => Array.isArray(t) && positifOuNull(t[1]) !== null) : [],
    deroule: Array.isArray(e.deroule) ? e.deroule : [],
    ...(e.type === "autre" && { genre: Object.hasOwn(GENRES, e.genre) ? e.genre : "divers" }),
  };
}

if (typeof module !== "undefined") module.exports = { periode, distanceKm, dansContour, filtrer, nettoyer, GENRES };
