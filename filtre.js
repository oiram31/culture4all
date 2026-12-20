const TYPES = {
  theatre: "Théâtre", lecture: "Lecture", concert: "Concert", expo: "Exposition", jeune: "Jeune public",
  danse: "Danse", cinema: "Cinéma", conference: "Conférence", festival: "Festival",
};
const MOMENTS = { matin: [0, 12], apresmidi: [12, 18], soir: [18, 24] };
const DERNIER_JOUR = 365;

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
      "7j": [0, 6], "14j": [0, 13], "1m": [0, 30], "3m": [0, 91], "6m": [0, 182], "1a": [0, DERNIER_JOUR],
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
  const fin = new Date(e.fin || e.debut);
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
  const ouvre = new Date(e.debut).getHours();
  const ferme = e.fin ? new Date(e.fin).getHours() : ouvre + 0.5;
  return !moments.length || moments.some(m => ouvre < MOMENTS[m][1] && ferme > MOMENTS[m][0]);
}

const simplifier = texte => texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Les filtres se cumulent. Une liste vide, ou null pour rayon, prixMax et age, veut dire "peu importe".
// Chaque résultat reçoit `km` et `quand` (premier moment où y aller).
function filtrer(evenements, f, maintenant = new Date()) {
  const [de, a] = periode(f.quand, maintenant, f.du, f.au);
  const mots = simplifier(f.mots).split(/\s+/).filter(Boolean);
  const prix = e => e.prix ?? 0; // participation libre = accessible sans payer
  const tris = { date: () => 0, distance: (x, y) => x.km - y.km, prix: (x, y) => prix(x) - prix(y) };
  return evenements
    .filter(e => (!f.types.length || f.types.includes(e.type))
      && (f.prixMax === null || prix(e) <= f.prixMax)
      && (f.age === null || e.ageMin <= f.age)
      && (!f.fauteuil || e.fauteuil)
      && auBonMoment(e, f.moments))
    .map(e => ({ ...e, km: distanceKm(f.centre, [e.lat, e.lon]) }))
    .filter(e => (f.rayon === null || e.km <= f.rayon) && (e.quand = premiereDate(e, de, a, f.jours)))
    .filter(e => {
      if (!mots.length) return true;
      const texte = simplifier([e.titre, e.accroche, e.presentation, e.avec, e.lieu, e.commune, TYPES[e.type]].join(" "));
      return mots.every(m => texte.includes(m));
    })
    .sort((x, y) => tris[f.tri](x, y) || x.quand - y.quand);
}

// Contrôle d'un événement à son arrivée (porte d'entrée des données) : null s'il est inutilisable.
// Les textes restent libres : ils sont toujours affichés avec echapper().
const positifOuNull = x => Number.isFinite(x) && x >= 0 ? x : null;
function nettoyer(e) {
  if (!e || !Object.hasOwn(TYPES, e.type) || !Number.isInteger(e.id) || !/^(\d{2,3}|2A|2B)$/.test(e.code)
    || !Number.isFinite(e.lat) || !Number.isFinite(e.lon)
    || (e.prix !== null && positifOuNull(e.prix) === null)) return null; // null = prix libre : un prix illisible ne doit pas devenir « Prix libre »
  return {
    ...e,
    prix: positifOuNull(e.prix), ageMin: positifOuNull(e.ageMin) ?? 0, places: positifOuNull(e.places), duree: positifOuNull(e.duree),
    tarifs: Array.isArray(e.tarifs) ? e.tarifs.filter(t => Array.isArray(t) && positifOuNull(t[1]) !== null) : [],
    deroule: Array.isArray(e.deroule) ? e.deroule : [],
  };
}

if (typeof module !== "undefined") module.exports = { periode, distanceKm, dansContour, filtrer, nettoyer };
