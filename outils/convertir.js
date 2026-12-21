// Transforme le events.js de la collecte (vraies sorties de Haute-Garonne) en occitanie.js, au format du site.
// Usage : node outils/convertir.js chemin/vers/events.js
// Le fichier lu n'est pas exécuté : on en extrait seulement le JSON.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

// Types de la collecte → types du site. Sport et vie locale (lotos, dons du sang…) ne sont pas des sorties culturelles.
const TYPE = { spectacle: "theatre", concert: "concert", expo: "expo", lecture: "lecture", cinema: "cinema",
  conference: "conference", fete: "festival", atelier: "atelier", autre: "autre" };

// "1h15" → 75, "50 min" → 50, sinon null
function minutes(texte) {
  const t = String(texte ?? "").trim().toLowerCase();
  let m = t.match(/^(\d+)\s*h\s*(\d*)$/);
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  m = t.match(/^(\d+)\s*min$/);
  return m ? Number(m[1]) : null;
}

// Le plus petit prix écrit dans le texte libre ("De 10 à 130 €" → 10). Les durées et parenthèses ne comptent pas.
function prixMin(texte) {
  const nombres = String(texte).replace(/\(.*?\)/g, "").replace(/\d+\s*h\s*\d*/gi, "")
    .match(/\d+(?:[.,]\d+)?/g)?.map(n => Number(n.replace(",", "."))) ?? [];
  return nombres.length ? { prix: Math.min(...nombres), des: nombres.length > 1 || /d[èe]s/i.test(texte) } : null;
}

const lien = u => typeof u === "string" && /^https?:\/\//i.test(u) ? u : undefined; // jamais de javascript: ou autre

// Un film s'écrit souvent « Titre, 1h41, drame de … » : c'est du cinéma, quel que soit le type donné par la collecte.
const FILM = /,\s*\d\s?h\s?\d{2}\s*,|\bfilm d|\bprojection/i;
// Le type « autre » de la collecte est en partie deviné : on reclasse ce qui est évident, dans cet ordre (le premier qui colle gagne).
// Les accents cassent \b en fin de mot : on ne l'utilise qu'avant les mots.
const RECLASSER = [
  ["expo", /\bvisites?\b|\bvisita\b/i],
  ["danse", /\bdanses?\b|\bbal\b|\bbals\b|tango|salsa|hip-?hop|chor[ée]graph|ballet/i],
  ["concert", /\bconcert|\bmusique|\bchorale|\bchant\b|\bchants\b|\bjazz|orchestre|master-?class|\brécital/i],
  ["theatre", /\bcirque|\bthéâtre|\btheatre|\bspectacle|\bhumour|\bmagie\b|\bclown|\bmarionnette/i],
  ["lecture", /\bcontes?\b|\bcontée|\blecture|\bpoésie|\bpoème|\bécriture|\bnouvelles\b|\blivres?\b|\bbd\b/i],
  ["conference", /\bconférence|\bdébat|\bcafé-?philo|\bcauserie|\btable ronde/i],
  ["atelier", /\batelier|\bstage\b|\binitiation|\bcours\b/i],
  ["expo", /\bvisite|\bexposition|\bexpo\b|\bmusée|\bvernissage|\bpatrimoine/i],
  ["festival", /\bfestival|\bfête|\bréveillon|\bféerie|\bmarché de noël/i],
];
// Le titre d'abord ; la description seulement si le titre ne dit rien.
const trouver = (regles, texte) => regles.find(([, motif]) => motif.test(texte))?.[0];
const reclasser = e => trouver(RECLASSER, e.titre) ?? trouver(RECLASSER, e.description) ?? "autre";

// Ce qui reste dans « autre » reçoit un sous-genre (clés de GENRES dans filtre.js), même méthode.
const SOUS_GENRES = [
  ["jeuxvideo", /jeux? vidéo|\bgaming|\bgame|\bmanettes?\b|\bswitch|minecraft|réalité virtuelle|x-wing|\bnaiad|teen-vidéo/i],
  ["quiz", /\bquiz|blind.?test|\bloto\b|\bbingo|karaok|lukaraok/i],
  ["jeux", /\bjeux?\b|\bjouer|escape|murder|\benquête|\bpuzzle|esquissé|cherche et trouve/i],
  ["cours", /\bcours\b|\bcors\b|\bformation|numérique|démarches|intelligence artificielle|\bl'ia\b|wikipédia|\bmaster\b|\bmétiers|portes ouvertes|\bforum|emploi/i],
  ["nature", /\bnature|\bjardin|\bplantes?\b|\bforêts?\b|\barbres?\b|\banimaux|\binsectes?\b|broyage|déchets|pelouse|frelon|biodiversité|écorando|ecorando|pépinière|\bbulbes|\btrognes|zero waste|pleine lune|entomologie/i],
  ["sciences", /\bscience|\bsavants|cerveau|océan|olfaction|immunologie|esprit critique|débunk|chornobyl|soleil noir/i],
  ["sante", /\bsanté|\bcancer|\bnourrir|légumineuses|papote et popote|intestin|\bfatigue|\brunning|don de sang|\bbaume|\bcour'sla/i],
  ["histoire", /résistan|\bhistoire|auschwitz|mémoire|capitouls|winnipeg|sierra de teruel|chemins de la liberté|gerda taro/i],
  ["vielocale", /\bv(œ|oe)ux|\bmaire\b|nouveaux habitants|assemblée générale|réunion|\bgalette|\bcrêpes|\bmarché|\bbourse|\bconvention|\bvente\b|\bapéro|choucroute|\bchantiers?\b|distribution|accueil/i],
];
const { GENRES } = require("../filtre.js");
assert.deepEqual(SOUS_GENRES.map(([g]) => g).concat("divers").sort(), Object.keys(GENRES).sort()); // mêmes sous-genres que le site
// « histoire » et « cours » sont trop courants dans une description (« une histoire de… ») : titre seulement.
const DANS_DESCRIPTION = SOUS_GENRES.filter(([g]) => g !== "histoire" && g !== "cours");
const sousGenre = e => trouver(SOUS_GENRES, e.titre) ?? trouver(DANS_DESCRIPTION, e.description) ?? "divers";

function convertir(e, i) {
  if (/^fermeture\b/i.test(e.titre)) return null; // avis de fermeture, pas une sortie
  const texte = `${e.titre} ${e.description}`;
  const type = FILM.test(e.titre) && TYPE[e.type] ? "cinema"
    : e.type === "spectacle" && e.cible === "jeunesse" ? "jeune"
    : e.type === "spectacle" && /danse|ballet|chor[ée]graph/i.test(texte) ? "danse"
    : e.type === "autre" ? reclasser(e)
    : TYPE[e.type];
  if (!type || !(e.lat > 41 && e.lat < 52 && e.lon > -6 && e.lon < 10)) return null; // coordonnées 0,0 dans la collecte
  const sansHeure = e.debut.length === 10;
  const p = e.prix ? prixMin(e.prix) : null;
  const sortie = {
    id: 100000 + i, vrai: true, type, titre: e.titre, presentation: e.description,
    lieu: e.lieu, adresse: e.adresse || "", commune: e.commune, code: "31", lat: e.lat, lon: e.lon,
    debut: sansHeure ? `${e.debut}T00:00` : e.debut, fin: e.fin ? `${e.fin}T23:59` : null,
    organisateur: e.source, ageMin: e.age_min ?? 0, duree: minutes(e.duree),
  };
  if (type === "autre") sortie.genre = sousGenre(e);
  if (sansHeure) sortie.sansHeure = true;
  if (p) Object.assign(sortie, { prix: p.prix, prixTexte: e.prix }, p.des && { prixDes: true });
  else if (e.gratuit) sortie.prix = 0;
  if (e.accessible) sortie.fauteuil = true;
  if (lien(e.url)) sortie.lien = e.url;
  if (lien(e.reservation)) sortie.billetterie = e.reservation;
  if (/^https:\/\//i.test(e.image)) sortie.image = e.image; // les images en http seraient bloquées sur un site en https
  return sortie;
}

// Vérifications des petites fonctions de lecture
assert.equal(minutes("1h15"), 75); assert.equal(minutes("1H45"), 105); assert.equal(minutes("50 min"), 50); assert.equal(minutes("2h"), 120); assert.equal(minutes("vers 20h"), null);
assert.deepEqual(prixMin("De 10 à 130 €"), { prix: 10, des: true }); assert.deepEqual(prixMin("3,50 €"), { prix: 3.5, des: false });
assert.deepEqual(prixMin("90 € l'année (20 cours de 1h30)"), { prix: 90, des: false }); assert.equal(prixMin("Sur réservation"), null);
assert.equal(lien("javascript:alert(1)"), undefined); assert.equal(lien("https://a.fr"), "https://a.fr");

if (require.main === module) {
  const texte = fs.readFileSync(process.argv[2], "utf8");
  const json = r => JSON.parse(texte.match(r)[1]);
  const evenements = json(/window\.EVENTS\s*=\s*(\[.*?\]);\s*\n/s);
  const collecte = json(/window\.COLLECTE\s*=\s*(\{.*\});?\s*$/s);
  const sorties = evenements.map(convertir).filter(Boolean);
  const sortieFichier = path.join(__dirname, "..", "occitanie.js");
  fs.writeFileSync(sortieFichier, `// VRAIES sorties de Haute-Garonne, collecte du ${collecte.date.replace("T", " à ")}. Généré par outils/convertir.js : ne pas modifier à la main.
const COLLECTE_DATE = ${JSON.stringify(collecte.date)};
const VRAIS = [
${sorties.map(s => JSON.stringify(s)).join(",\n")}
];
`);
  console.log(`${sorties.length} sorties gardées sur ${evenements.length} → ${sortieFichier}`);
}

module.exports = { convertir, minutes, prixMin };
