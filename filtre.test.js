// Lancer avec : node filtre.test.js
const assert = require("node:assert");
const { periode, distanceKm, dansContour, filtrer } = require("./filtre.js");

const jours = (quand, date, du, au) => periode(quand, date, du, au).map(d => d.toLocaleDateString("fr-FR"));
const maintenant = new Date(2026, 11, 20, 12); // dimanche midi
assert.deepEqual(jours("weekend", new Date(2026, 11, 16, 12)), ["19/12/2026", "20/12/2026"]); // mercredi
assert.deepEqual(jours("weekend", new Date(2026, 11, 19, 12)), ["19/12/2026", "20/12/2026"]); // samedi
assert.deepEqual(jours("weekend", maintenant), ["20/12/2026", "20/12/2026"]);
assert.deepEqual(jours("demain", new Date(2026, 11, 31, 12)), ["01/01/2027", "01/01/2027"]);
assert.deepEqual(jours("1a", maintenant), ["20/12/2026", "20/12/2027"]);
assert.deepEqual(jours("3a", maintenant), ["20/12/2026", "20/12/2029"]);
assert.deepEqual(jours("5a", maintenant), ["20/12/2026", "20/12/2031"]);
assert.deepEqual(jours("dates", maintenant, "2027-03-10", "2027-03-05"), ["05/03/2027", "10/03/2027"]); // inversées
assert.deepEqual(jours("dates", maintenant, "2020-01-01", "2035-01-01"), ["20/12/2026", "20/12/2031"]); // bornées à 5 ans
assert.deepEqual(jours("dates", maintenant, "", ""), ["20/12/2026", "20/12/2031"]);

const toulouse = [43.6045, 1.4440];
const saintGaudens = [43.1083, 0.7233];
assert.ok(Math.abs(distanceKm(toulouse, saintGaudens) - 80) < 2);

const contour = [[[0, 0], [0, 10], [10, 10], [10, 0]], [[20, 20], [20, 22], [22, 20]]];
assert.deepEqual([[5, 5], [20.5, 20.5], [15, 15], [5, -1], [21.9, 21.9]].map(p => dansContour(p, contour)), [true, true, false, false, false]);

const ev = (titre, type, prix, debut, fin, [lat, lon] = toulouse) => ({ titre, type, prix, debut, fin, lat, lon, ageMin: type === "theatre" ? 12 : 3, fauteuil: type !== "expo", accroche: "", presentation: "", avec: "", lieu: "", commune: "" });
const liste = [
  ev("soir", "concert", 10, "2026-12-20T20:00"),
  ev("passé", "concert", 0, "2026-12-20T10:00"),
  ev("en cours", "expo", 0, "2026-12-01T10:00", "2026-12-25T18:00"),
  ev("terminée", "expo", 0, "2026-12-01T10:00", "2026-12-19T18:00"),
  ev("loin", "lecture", null, "2026-12-20T21:00", null, saintGaudens),
  ev("Été", "theatre", 25, "2027-07-14T15:00"),
];
const base = { types: [], moments: [], jours: [], mots: "", prixMax: null, age: null, fauteuil: false, quand: "aujourdhui", centre: toulouse, rayon: null, tri: "date" };
const chercher = (f, date = maintenant) => filtrer(liste, { ...base, ...f }, date);
const titres = (f, date) => chercher(f, date).map(e => e.titre);
assert.deepEqual(titres({}), ["en cours", "soir", "loin"]);
assert.deepEqual(titres({ rayon: 20 }), ["en cours", "soir"]);
assert.deepEqual(titres({ types: ["concert", "lecture"] }), ["soir", "loin"]);
assert.deepEqual(titres({ prixMax: 0 }), ["en cours", "loin"]);
assert.deepEqual(titres({ prixMax: 10 }), ["en cours", "soir", "loin"]);
assert.deepEqual(titres({ moments: ["soir"] }), ["soir", "loin"]);
assert.deepEqual(titres({ moments: ["matin", "soir"] }), ["en cours", "soir", "loin"]);
assert.deepEqual(titres({ quand: "1a", mots: "ETE theatre" }), ["Été"]);
assert.deepEqual(titres({ quand: "1a", tri: "prix" }), ["en cours", "loin", "soir", "Été"]);
assert.deepEqual(titres({ quand: "1a", age: 6 }), ["en cours", "soir", "loin"]);
assert.deepEqual(titres({ fauteuil: true }), ["soir", "loin"]);
assert.deepEqual(titres({ tri: "distance" }).at(-1), "loin");
// Exposition : le jour proposé est le premier jour voulu, et pas aujourd'hui si c'est déjà fermé
assert.equal(chercher({ quand: "7j", types: ["expo"], jours: [3] })[0].quand.getDate(), 23);
assert.equal(chercher({ quand: "7j", types: ["expo"] }, new Date(2026, 11, 20, 19))[0].quand.getDate(), 21);
assert.deepEqual(titres({ types: ["expo"] }, new Date(2026, 11, 20, 19)), []);

// Barre de recherche
const sortie = (titre, type, plus) => ({ ...ev(titre, type, 0, "2026-12-20T20:00"), ...plus });
const agenda = [
  sortie("Nuit du court métrage", "cinema", { lieu: "Cinéma Le Rex", commune: "Blagnac", avec: "Trois réalisateurs" }),
  sortie("Antigone, version courte", "theatre", { lieu: "Théâtre de quartier", commune: "Toulouse", avec: "Compagnie Trois Manteaux" }),
  sortie("Quartet de jazz", "concert", { lieu: "Cave à musique", commune: "Albi", organisateur: "Association Jazz'Albi" }),
  sortie("Le Petit Renard", "jeune", { lieu: "Médiathèque", commune: "L'Union", avec: "Une marionnettiste" }),
];
const trouve = mots => filtrer(agenda, { ...base, mots }, maintenant).filter(e => !e.approchant).map(e => e.titre); // résultats exacts
assert.deepEqual(trouve("antigone"), ["Antigone, version courte"]); // titre
assert.deepEqual(trouve("Théâtre de quartier"), ["Antigone, version courte"]); // lieu, « de » ignoré
assert.deepEqual(trouve("cinéma de blagnac"), ["Nuit du court métrage"]); // type + commune
assert.deepEqual(trouve("trois manteaux"), ["Antigone, version courte"]); // artistes
assert.deepEqual(trouve("jazz'albi"), ["Quartet de jazz"]); // organisateur, apostrophe
assert.deepEqual(trouve("ciné"), ["Nuit du court métrage"]); // début de mot
assert.deepEqual(trouve("film"), ["Nuit du court métrage"]); // synonyme du type
assert.deepEqual(trouve("musique"), ["Quartet de jazz"]);
assert.deepEqual(trouve("enfants"), ["Le Petit Renard"]); // pluriel + synonyme
assert.deepEqual(trouve("concerts"), ["Quartet de jazz"]); // pluriel
assert.deepEqual(trouve("ANTIGONNE"), ["Antigone, version courte"]); // une faute de frappe
assert.deepEqual(trouve("teatre toulouse"), ["Antigone, version courte"]);
assert.deepEqual(trouve("l'union"), ["Le Petit Renard"]);
assert.deepEqual(trouve("trois"), ["Nuit du court métrage", "Antigone, version courte"]); // tous les mots du texte
assert.deepEqual(trouve("zzzzzz"), []);
const photo = [sortie("Lumières du canal", "expo", { presentation: "Quarante tirages d'un photographe" })];
assert.equal(filtrer(photo, { ...base, mots: "<b>gras</b>" }, maintenant).length, 0); // « b » ignoré, « gras » ne devient pas « gra » (photographe)
assert.equal(filtrer(photo, { ...base, mots: "photographes" }, maintenant).length, 1);
assert.equal(trouve("   ").length, 4); // espaces seuls : pas de filtre
assert.equal(trouve("de la").length, 4); // que des petits mots : pas de filtre

// Pertinence : le titre passe avant le reste ; avec plusieurs mots, ceux qui n'en ont qu'une partie viennent après, marqués « approchant »
const tout2 = mots => filtrer(agenda, { ...base, mots }, maintenant).map(e => [e.titre, !!e.approchant]);
assert.deepEqual(tout2("jazz renard"), [["Quartet de jazz", true], ["Le Petit Renard", true]]); // aucun n'a les 2 mots : les deux, approchants
assert.deepEqual(tout2("jazz albi"), [["Quartet de jazz", false]]); // tous les mots : exact, et les sorties sans aucun des mots sont écartées
const classement = [sortie("Concert en plein air", "concert", { lieu: "Parc" }), sortie("Soirée", "concert", { lieu: "Salle Concert" }), sortie("Jazz", "concert", { presentation: "un concert" })];
assert.deepEqual(filtrer(classement, { ...base, mots: "concert" }, maintenant).map(e => e.titre), ["Concert en plein air", "Soirée", "Jazz"]); // titre, puis lieu, puis description

// nettoyer : données hostiles ou mal formées venant d'une source
global.TYPES = { theatre: "Théâtre" };
const { nettoyer } = require("./filtre.js");
const bon = { id: 1, type: "theatre", code: "31", lat: 43.6, lon: 1.4, prix: 12, ageMin: 8, places: 100, duree: 60, tarifs: [["Plein", 12]], deroule: ["a"] };
assert.deepEqual(nettoyer(bon), { ...bon, lien: undefined, billetterie: undefined, image: null });
const piege = "<img src=x onerror=alert(1)>";
for (const mauvais of [{ type: piege }, { type: "constructor" }, { id: piege }, { id: "1" }, { code: piege }, { lat: "43" }, { lon: NaN }, { prix: piege }, { prix: -5 }]) {
  assert.equal(nettoyer({ ...bon, ...mauvais }), null, JSON.stringify(mauvais));
}
assert.equal(nettoyer({ ...bon, code: "2A" }).code, "2A");
assert.equal(nettoyer({ ...bon, prix: null }).prix, null); // prix libre
const n = nettoyer({ ...bon, ageMin: piege, places: -3, duree: "60", tarifs: [["Plein", piege], ["Réduit", 8], "x"], deroule: piege });
assert.deepEqual([n.prix, n.ageMin, n.places, n.duree, n.tarifs, n.deroule], [12, 0, null, null, [["Réduit", 8]], []]);

// Vraies sorties : prix inconnu accepté (pas pour les fausses), liens limités au web
const { prix: _, ...sansPrix } = bon;
assert.equal(nettoyer(sansPrix), null);
const vraie = nettoyer({ ...sansPrix, vrai: true, lien: "https://mairie.fr/a", billetterie: "javascript:alert(1)" });
assert.deepEqual([vraie.prix, vraie.lien, vraie.billetterie], [undefined, "https://mairie.fr/a", undefined]);
assert.equal(nettoyer({ ...bon, vrai: true, prix: piege }), null);
assert.deepEqual(["https://img.fr/a.jpg", "http://img.fr/a.jpg", "javascript:x", 5].map(image => nettoyer({ ...bon, image }).image), ["https://img.fr/a.jpg", null, null, null]);

// Prix inconnu : écarté par un prix maximum, classé après les autres ; horaire inconnu : gardé à tout moment
// (aujourd'hui sans horaire, alors qu'il est déjà midi : doit rester visible)
const jourVrai = { ...agenda[0], id: 9, vrai: true, prix: undefined, sansHeure: true, debut: "2026-12-20T00:00" };
const avecVraie = [...agenda, jourVrai];
assert.ok(filtrer(avecVraie, base, maintenant).some(e => e.id === 9));
assert.ok(filtrer(avecVraie, { ...base, prixMax: 0 }, maintenant).some(e => e.id === 9)); // prix inconnu : gardé même pour « gratuit »
assert.equal(filtrer(avecVraie, { ...base, tri: "prix" }, maintenant).at(-1).id, 9);
assert.ok(filtrer(avecVraie, { ...base, moments: ["soir"] }, maintenant).some(e => e.id === 9));

// Salle : on ne garde que ses sorties ; ville tapée : ses sorties d'abord ; mots collés
const salles = [
  sortie("Cirque au plateau", "theatre", { lieu: "Odyssud", commune: "Blagnac" }),
  sortie("Soirée après-spectacle", "concert", { lieu: "Bar du coin", commune: "Toulouse", presentation: "Après le spectacle d'Odyssud" }),
  sortie("Concert à Muret", "concert", { lieu: "Halle", commune: "Muret" }),
  sortie("Concert à Seysses", "concert", { lieu: "Salle", commune: "Seysses", presentation: "près de Muret" }),
  sortie("Bal à Muret", "danse", { lieu: "Halle", commune: "Muret" }),
  sortie("Fête", "festival", { lieu: "Place", commune: "Saint-Lys" }),
];
const cherche = f => filtrer(salles, { ...base, ...f }, maintenant).map(e => e.titre);
assert.deepEqual(cherche({ mots: "odyssud" }), ["Cirque au plateau"]); // la salle seulement, pas la sortie qui en parle
assert.deepEqual(cherche({ mots: "concert", villeCle: "muret" }), ["Concert à Muret", "Concert à Seysses", "Soirée après-spectacle"]); // dans la ville d'abord, puis par pertinence
assert.deepEqual(cherche({ mots: "concert bal", villeCle: "muret" }).slice(0, 3), ["Concert à Muret", "Bal à Muret", "Concert à Seysses"]); // à mots égaux, la ville devant
assert.deepEqual(cherche({ mots: "saintlys" }), ["Fête"]); // mots collés
// Ville de départ : le même jour, ses sorties d'abord, sans mélanger les jours
const jours2 = [
  sortie("Toulouse lundi", "concert", { commune: "Toulouse", debut: "2026-12-21T18:00" }),
  sortie("Seysses lundi", "concert", { commune: "Seysses", debut: "2026-12-21T21:00" }),
  sortie("Toulouse dimanche", "concert", { commune: "Toulouse", debut: "2026-12-20T20:00" }),
];
assert.deepEqual(filtrer(jours2, { ...base, quand: "7j", villeDepart: "seysses" }, maintenant).map(e => e.titre), ["Toulouse dimanche", "Seysses lundi", "Toulouse lundi"]);

// Sous-genres de « Autre » : Autre coché = tous ; sinon seuls les sous-genres cochés ; se cumulent avec les autres types
const quiz = { ...agenda[0], titre: "Quiz", type: "autre", genre: "quiz" }, jeu = { ...agenda[0], titre: "Jeu", type: "autre", genre: "jeux" };
const avecAutres = [...agenda, quiz, jeu];
const lesTitres = f => filtrer(avecAutres, { ...base, ...f }, maintenant).map(e => e.titre);
assert.deepEqual(lesTitres({ types: ["autre"] }).sort(), ["Jeu", "Quiz"]);
assert.deepEqual(lesTitres({ genres: ["quiz"] }), ["Quiz"]);
assert.deepEqual(lesTitres({ types: [agenda[0].type], genres: ["quiz"] }).sort(), [agenda[0].titre, "Quiz"].sort());
assert.equal(lesTitres({}).length, avecAutres.length);

// Le convertisseur (vérifie aussi ses propres petites fonctions au chargement)
const { convertir } = require("./outils/convertir.js");
const brute = { titre: "T", debut: "2026-12-22", fin: null, lieu: "", commune: "Muret", type: "spectacle", cible: "jeunesse", description: "", url: "https://x.fr", source: "Mairie", lat: 43.4, lon: 1.3, prix: "dès 7 €", reservation: "http://y.fr" };
assert.deepEqual(
  (({ type, debut, sansHeure, prix, prixDes, billetterie }) => ({ type, debut, sansHeure, prix, prixDes, billetterie }))(convertir(brute, 3)),
  { type: "jeune", debut: "2026-12-22T00:00", sansHeure: true, prix: 7, prixDes: true, billetterie: "http://y.fr" });
assert.equal(convertir({ ...brute, type: "vielocale" }, 0), null);
assert.equal(convertir({ ...brute, lat: 0, lon: 0 }, 0), null);
// Reclassement : les films partout, le reste seulement pour « autre » (titre d'abord)
const type = (titre, t = "autre", description = "") => convertir({ ...brute, titre, type: t, description, cible: undefined }, 0)?.type;
assert.equal(type("Dune 3ème partie,2h30, aventure/sci-fi", "spectacle"), "cinema");
assert.equal(type("Visite guidée : Bal au Grand Hôtel"), "expo");
assert.equal(type("Les danses de la Belle Époque"), "danse");
assert.equal(type("TRAXXx", "autre", "Un spectacle de cirque"), "theatre");
assert.equal(type("Manettes en main"), "autre");
assert.equal(type("Une pièce de théâtre", "concert"), "concert"); // un type déjà précis n'est pas touché
assert.equal(type("Fermeture du jeudi 24 décembre"), undefined);
console.log("ok");
