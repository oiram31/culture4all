// Données FICTIVES, générées à partir d'aujourd'hui pour couvrir un an, sauf en Haute-Garonne (vraies sorties, occitanie.js). Prix en euros : 0 = gratuit, null = participation libre.
const DEPARTEMENTS = FRANCE.flatMap(([, departements]) => departements);

// Une sortie : [titre, accroche, présentation, avec, durée en minutes (null = visite libre), âge minimum, déroulé]
// jours = [minimum, maximum] pour les sorties sur plusieurs jours ; elles ferment à l'heure `fermeture`.
const MODELES = {
  theatre: { lieux: ["Théâtre de quartier", "Centre culturel", "Salle des fêtes"], heures: [15, 20.5, 20.5, 21], prix: [7, 9, 12, 14, 16, 22], sorties: [
    ["Les Voisins du dessus", "Une comédie sur un immeuble où tout s'entend.", "Au troisième étage, un couple prépare un dîner. Au quatrième, quelqu'un déménage un piano à 22 h. De plainte en apéritif, les deux paliers vont découvrir qu'ils partagent bien plus qu'un plafond. Une comédie rythmée sur la vie en immeuble et les petites lâchetés du quotidien.", "Compagnie du Palier, quatre comédiens", 85, 10, ["Ouverture des portes 30 min avant", "Spectacle sans entracte", "Verre avec la troupe au bar"]],
    ["Une chaise de trop", "Un repas de famille, sept convives et une place que personne n'explique.", "Chaque année, la famille se réunit et dresse la table pour huit. Ils sont sept. Cette fois, la plus jeune demande enfin pour qui est la huitième assiette. Une pièce tendre et drôle sur les secrets qu'on garde par habitude.", "Troupe La Huitième Assiette, sept comédiens", 100, 12, ["Première partie, 50 min", "Entracte, 15 min", "Seconde partie, 35 min"]],
    ["Antigone, version courte", "La tragédie en une heure, avec trois comédiens.", "Trois comédiens se partagent tous les rôles et changent de personnage en changeant de manteau. Le texte est resserré sur l'essentiel : une jeune femme, un roi, et une loi qu'elle refuse. Une bonne première rencontre avec la tragédie grecque.", "Compagnie Trois Manteaux", 60, 13, ["Présentation de la pièce, 5 min", "Spectacle, 60 min", "Échange avec les comédiens"]],
    ["La Lettre jamais ouverte", "Une intrigue policière au cœur d'un village.", "Le facteur retrouve dans sa sacoche une lettre vieille de trente ans. Faut-il la remettre ? Tout le village a un avis, et plusieurs habitants ont une bonne raison de s'y opposer. À l'entracte, le public vote pour désigner son suspect.", "Les Planches du Dimanche, troupe amateur", 110, 10, ["Actes 1 et 2", "Entracte et vote du public", "Dénouement"]],
    ["Impro : match amical", "Deux équipes, un arbitre, et des thèmes donnés par le public.", "Les joueurs découvrent leur thème vingt secondes avant de jouer. Le public propose les sujets, vote après chaque scène et peut lancer une pantoufle en cas de désaccord avec l'arbitre. Aucune soirée ne ressemble à la précédente.", "Deux équipes de cinq improvisateurs", 120, 8, ["Échauffement avec le public", "Première mi-temps", "Pause buvette", "Seconde mi-temps et vote final"]]] },
  lecture: { lieux: ["Médiathèque", "Bibliothèque municipale", "Librairie"], heures: [10, 16, 18, 18.5], prix: [0, 0, 0, null, 4], sorties: [
    ["Contes au coin du feu", "Une veillée d'histoires courtes à trois voix.", "Trois conteuses se relaient autour d'un grand tapis et de quelques lampes. Au menu : un loup poli, une rivière têtue et un roi qui avait perdu son ombre. Les enfants peuvent venir en pyjama, les adultes aussi.", "Trois conteuses du collectif Veillées", 60, 5, ["Installation sur les tapis", "Quatre contes", "Tisane et biscuits"]],
    ["Nouvelles d'ici à voix haute", "Des habitants lisent leurs textes préférés.", "Huit lecteurs volontaires ont choisi chacun une page d'un auteur de la région. Ils la lisent, puis racontent en deux mots pourquoi elle compte pour eux. La liste des livres est distribuée à la fin, et tous peuvent être empruntés.", "Huit habitants du club de lecture", 75, 12, ["Mot d'accueil", "Huit lectures de 5 à 8 min", "Discussion libre"]],
    ["Contes bilingues", "Histoires dites en langue régionale et en français, en famille.", "Chaque conte est dit d'abord dans la langue de la région, avec ses gestes et sa musique, puis repris en français. Pas besoin de la connaître : on repart avec trois expressions et une chanson.", "Un conteur et une joueuse de hautbois", 50, 6, ["Petite initiation aux sons de la langue", "Trois contes bilingues", "Chanson apprise ensemble"]],
    ["Rencontre avec une romancière", "Lecture d'extraits, discussion et signature.", "La romancière présente son nouveau livre, l'histoire de deux sœurs qui reprennent la ferme familiale sans se parler. Elle lit trois passages, évoque ses brouillons et répond aux questions de la salle.", "Une romancière et une libraire", 90, 14, ["Lecture d'extraits, 25 min", "Entretien, 30 min", "Questions et signature"]],
    ["Scène ouverte poésie", "Venez lire un texte, le sien ou celui d'un autre.", "Le micro est ouvert à tous pour cinq minutes maximum. On peut lire, dire de mémoire, ou juste écouter. Les débutants sont les bienvenus et personne n'est noté.", "Le public, et un animateur pour lancer la soirée", 90, 10, ["Inscriptions sur place 15 min avant", "Premiers passages", "Pause", "Suite des passages"]]] },
  concert: { lieux: ["Cave à musique", "Église", "Café associatif", "Auditorium"], heures: [12.5, 17, 20, 21, 22], prix: [0, null, 6, 10, 18, 28, 35], sorties: [
    ["Quartet de jazz en sous-sol", "Standards et compositions, deux sets avec entracte.", "Saxophone, piano, contrebasse et batterie, à deux mètres du premier rang. Le quartet joue un premier set de standards, puis ses propres morceaux, plus nerveux, écrits pour des petites salles comme celle-ci.", "Quartet Sous-Sol : saxophone, piano, contrebasse, batterie", 105, 10, ["Premier set : standards", "Entracte, 20 min", "Second set : compositions"]],
    ["Chœurs de montagne", "Polyphonies de montagne par trente voix.", "Chants de bergers, berceuses et chants de fête, sans micro ni instrument. Le chœur explique l'origine de chaque chant et invite le public à reprendre le dernier refrain.", "Chœur amateur de trente chanteurs", 75, 6, ["Chants de travail et de transhumance", "Berceuses", "Final repris avec le public"]],
    ["Bal trad et initiation", "On apprend les pas, puis on danse.", "Pas besoin de partenaire ni d'expérience. Une danseuse montre les pas du rondeau, de la bourrée et de la scottish, puis le trio prend le relais pour deux heures de bal. Prévoir des chaussures confortables.", "Trio violon, accordéon et cabrette", 180, 6, ["Initiation aux danses, 45 min", "Bal, première partie", "Pause", "Bal, seconde partie"]],
    ["Orgue et trompette", "Programme baroque pour deux instruments.", "Un dialogue entre la puissance de l'orgue et l'éclat de la trompette, avec des pièces baroques italiennes, françaises et allemandes. L'organiste présente l'instrument avant le concert et montre comment fonctionnent les jeux.", "Un organiste et une trompettiste", 70, 8, ["Présentation de l'orgue, 10 min", "Concert, 60 min"]],
    ["Chanson française, guitare et voix", "Reprises et chansons originales, tout près du public.", "Des chansons sur les trains ratés, les dimanches et les gens qu'on croise au marché. L'artiste alterne ses propres textes et quelques classiques choisis par le public dans une liste affichée à l'entrée.", "Une autrice-compositrice à la guitare", 80, 8, ["Première partie locale, 20 min", "Concert, 60 min"]],
    ["Nuit électro", "Trois artistes de la région se succèdent aux machines.", "Une montée progressive, de l'ambient à la techno. Les trois artistes jouent en direct, sans ordinateur pour deux d'entre eux. Bouchons d'oreilles gratuits à l'entrée et espace calme à disposition.", "Trois artistes en direct", 240, 16, ["Set ambient", "Set house", "Set techno"]]] },
  expo: { lieux: ["Galerie municipale", "Maison du patrimoine", "Espace culturel"], heures: [10, 14], fermeture: 18, jours: [20, 70], prix: [0, 0, 3, 5, 8], sorties: [
    ["Lumières du canal", "Quarante photographies d'un canal à l'aube.", "Pendant un an, le photographe s'est levé avant le soleil pour marcher le long du canal. Brume, péniches, platanes malades et pêcheurs : quarante tirages grand format racontent une même promenade au fil des saisons.", "Un photographe de la région", null, 0, ["Salle 1 : hiver et printemps", "Salle 2 : été et automne", "Film de 12 min sur les prises de vue"]],
    ["L'Atelier des potiers", "Céramiques anciennes et pièces contemporaines.", "Des jarres du XIXe siècle côtoient les créations de six artisans actuels. Un tour de potier est installé dans la dernière salle, et l'on peut toucher une partie des pièces pour comparer les terres et les émaux.", "Six céramistes contemporains", null, 0, ["Les gestes du métier", "Deux siècles de jarres et de plats", "Démonstration de tournage le samedi"]],
    ["Regards de vallée", "Peintures et carnets de marche en montagne.", "Huit artistes ont passé un été en altitude avec une seule consigne : remplir un carnet. Les pages originales sont exposées à côté des toiles qu'elles ont inspirées.", "Huit peintres et dessinateurs", null, 0, ["Les carnets originaux", "Les grandes toiles", "Table de dessin en libre accès"]],
    ["Textiles au pastel", "L'histoire d'un bleu qui a fait la fortune des marchands.", "Comment une plante à fleurs jaunes donne-t-elle un bleu profond ? L'exposition suit le pastel, du champ à la cuve, et montre des tissus teints hier et aujourd'hui. Un livret-jeu accompagne les enfants.", "Deux teinturières et une historienne", null, 0, ["De la plante à la couleur", "Le commerce du pastel", "Créations textiles actuelles"]]] },
  jeune: { lieux: ["Médiathèque", "Halle couverte", "Salle des fêtes"], heures: [10.5, 14, 15.5, 16], prix: [0, 0, 4, 5, 6, 8], sorties: [
    ["Le Petit Renard et la neige", "Théâtre d'ombres pour les tout-petits.", "Petit Renard voit tomber la neige pour la première fois et croit que le ciel se casse. Les silhouettes de papier sont animées à vue, avec une musique jouée en direct. La salle reste dans une pénombre douce, sans bruit soudain.", "Une marionnettiste et un musicien", 35, 3, ["Accueil en douceur, 10 min", "Spectacle, 35 min", "Les enfants essaient les ombres"]],
    ["Marionnettes sur le fil", "Un spectacle, puis on fabrique sa marionnette.", "Un funambule de bois a le vertige : pas facile dans son métier. Après le spectacle, chaque enfant fabrique une marionnette simple à deux fils et repart avec. Tout le matériel est fourni.", "Compagnie Bout de Ficelle", 90, 5, ["Spectacle, 40 min", "Atelier de fabrication, 50 min"]],
    ["Cirque de poche", "Jonglage, équilibre et maladresses calculées.", "Deux clowns ont perdu leur chapiteau et jouent avec ce qui reste : trois balles, un escabeau et une échelle trop courte. Quelques enfants volontaires montent en piste à la fin.", "Duo de clowns acrobates", 50, 4, ["Spectacle, 50 min", "Initiation au jonglage"]],
    ["Atelier BD pour les 8-12 ans", "Créer une planche complète en deux heures.", "Un dessinateur aide chacun à inventer un personnage, à découper une histoire en six cases et à l'encrer. Les planches sont réunies dans un petit fanzine envoyé aux participants. Tout le matériel est fourni.", "Un auteur de bande dessinée", 120, 8, ["Inventer un personnage", "Découper l'histoire", "Dessin et encrage"]]] },
  danse: { lieux: ["Centre culturel", "Théâtre de quartier"], heures: [17, 20, 20.5], prix: [8, 12, 15, 20, 26], sorties: [
    ["Pas à pas", "Un duo contemporain sur un plateau nu.", "Deux danseurs apprennent à marcher ensemble, ce qui prend plus de temps que prévu. Sans décor ni paroles, la pièce joue sur le poids, l'équilibre et la confiance.", "Deux danseurs, musique enregistrée", 55, 8, ["Spectacle, 55 min", "Rencontre avec les danseurs"]],
    ["Battle hip-hop", "Seize danseurs, un jury et un DJ.", "Seize danseurs s'affrontent en un contre un jusqu'à la finale. Le DJ choisit la musique au dernier moment et le public fait partie du vote. Une scène ouverte permet aux débutants de se lancer avant les phases finales.", "Seize danseurs, trois jurés, un DJ", 150, 6, ["Huitièmes et quarts de finale", "Scène ouverte", "Demi-finales et finale"]],
    ["Flamenco de chambre", "Une danseuse, un chanteur et une guitare.", "Un flamenco sans effets, à la lumière de quelques lampes, où l'on entend chaque frappe de talon. Les trois artistes laissent une large place à l'improvisation.", "Trio danse, chant et guitare", 70, 8, ["Solo de guitare", "Chants et danse", "Final improvisé"]]] },
  cinema: { lieux: ["Cinéma", "Salle polyvalente"], heures: [14.5, 18, 20.5], prix: [4, 5, 6, 7.5], sorties: [
    ["Ciné-concert au piano", "Courts métrages muets accompagnés en direct.", "Quatre films burlesques des années 1920 retrouvent leur pianiste. Il improvise au plus près des chutes et des poursuites, puis explique au public comment il prépare une séance.", "Un pianiste improvisateur", 80, 5, ["Quatre courts métrages, 65 min", "Démonstration au piano, 15 min"]],
    ["Ciné-débat : la rivière", "Un documentaire, suivi d'un échange avec la salle.", "Le film suit pendant quatre saisons ceux qui vivent de la rivière : une éclusière, un pêcheur, une biologiste. La projection est suivie d'une discussion avec une association locale de protection des cours d'eau.", "La réalisatrice et une association locale", 130, 12, ["Projection, 85 min", "Débat, 45 min"]],
    ["Nuit du court métrage", "Douze films courts et une pause soupe.", "Douze films de trois à vingt minutes : animation, comédie, documentaire et un ovni. Le public remet son prix en fin de soirée, et la soupe est offerte à la pause.", "Trois réalisateurs présents dans la salle", 200, 12, ["Six premiers films", "Pause soupe, 30 min", "Six derniers films et vote"]]] },
  conference: { lieux: ["Médiathèque", "Auditorium"], heures: [15, 18, 18.5], prix: [0, 0, null, 5], sorties: [
    ["Histoire de la brique", "Comment l'argile a donné leur couleur à des villes entières.", "Pourquoi certaines villes sont-elles rouges ou roses ? La conférence remonte des carrières d'argile jusqu'aux façades, et montre comment lire l'âge d'un mur à la taille de ses briques. Plusieurs briques anciennes circulent dans la salle.", "Une historienne de l'architecture", 75, 12, ["Conférence illustrée, 50 min", "Questions, 25 min"]],
    ["Reconnaître les étoiles d'ici", "Une initiation avec projection du ciel du moment.", "Apprenez à trouver le nord, trois constellations et deux planètes sans application. La séance se termine dehors si le ciel est dégagé, avec une lunette pour observer la Lune.", "Deux animateurs d'un club d'astronomie", 90, 7, ["Le ciel du moment, 45 min", "Questions", "Observation dehors selon la météo"]],
    ["Les oiseaux de la rivière", "Chants, migrations et bons endroits pour observer.", "Du martin-pêcheur au héron, une vingtaine d'espèces se voient à quelques minutes de la ville. On écoute leurs chants, on apprend à les distinguer et l'on repart avec une carte des sites d'observation.", "Une ornithologue", 80, 7, ["Vingt espèces en images", "Quiz sonore", "Carte des sites d'observation"]]] },
  festival: { lieux: ["Place du marché", "Halle couverte"], heures: [10, 14], fermeture: 23, jours: [1, 3], prix: [0, null, 12, 25, 40], sorties: [
    ["Festival des cuivres", "Fanfares dans les rues et grand concert final.", "Une douzaine de fanfares investissent les rues, les cafés et le marché. En journée, elles jouent en déambulation. Le soir, elles se retrouvent sur une même scène. Restauration et buvette sur place.", "Douze fanfares, 180 musiciens", null, 0, ["Déambulations en journée", "Ateliers ouverts à tous", "Grand concert le dernier soir"]],
    ["Fête du livre et du conte", "Auteurs, conteurs et bouquinistes réunis.", "Trente auteurs en dédicace, des contes toutes les heures et une allée de bouquinistes. Un coin lecture est réservé aux plus petits, et un troc permet d'échanger ses livres.", "Trente auteurs et cinq conteurs", null, 0, ["Dédicaces toute la journée", "Un conte par heure", "Troc de livres"]],
    ["Arts de rue en fête", "Cirque et théâtre en plein air.", "Dix compagnies jouent sur les places et sous la halle. Les spectacles durent de vingt minutes à une heure et un plan des horaires est distribué à l'accueil. Repli à l'abri en cas de pluie.", "Dix compagnies professionnelles", null, 0, ["Spectacles courts l'après-midi", "Parade en début de soirée", "Spectacle de feu à la nuit tombée"]]] },
};
const RUES = ["rue des Tilleuls", "place de la Fontaine", "avenue des Platanes", "rue du Vieux-Pont", "allée des Marronniers", "rue des Écoles", "chemin du Moulin"];

const EVENEMENTS = Array.from({ length: 12000 }, (_, i) => {
  // Hasard fixe : les mêmes sorties reviennent à chaque chargement.
  const hasard = k => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const choisir = (liste, k) => liste[Math.floor(hasard(k) * liste.length)];
  const dans = (jours, heure) => {
    const d = new Date();
    d.setDate(d.getDate() + jours);
    d.setHours(Math.floor(heure), (heure % 1) * 60, 0, 0);
    return d.toISOString();
  };

  const type = choisir(Object.keys(MODELES), 1);
  const m = MODELES[type];
  const [titre, accroche, presentation, avec, duree, ageMin, deroule] = choisir(m.sorties, 2);
  const [code, , villes] = choisir(DEPARTEMENTS, 3);
  const [commune, latVille, lonVille, habitants] = villes[Math.floor(hasard(4) ** 1.5 * villes.length)]; // plus de sorties dans les plus grandes
  const grande = habitants >= 100000;
  const lieu = choisir(m.lieux, 5);
  const jour = Math.floor(365 * (i / 12000) ** 1.7) // plus de sorties dans les prochaines semaines
    - (type === "expo" ? Math.floor(hasard(12) * 15) : 0); // certaines expositions ont déjà commencé
  const [min, max] = m.jours || [];
  const prix = choisir(m.prix, 8);

  // Tout ce qui décrit le lieu dépend de son nom : un même lieu garde la même adresse et la même position.
  const cle = [...lieu + commune].reduce((n, c) => n + c.charCodeAt(0), 0);
  const ecart = grande ? 0.02 : 0.004;
  return {
    id: i, titre, type, accroche, presentation, avec, duree, ageMin, deroule, lieu, commune, code, prix,
    image: null, // adresse de l'image, ou null
    debut: dans(jour, choisir(m.heures, 6)),
    fin: m.jours ? dans(jour + min + Math.floor(hasard(7) * (max - min + 1)), m.fermeture) : null,
    tarifs: prix > 0 ? [["Plein tarif", prix], ["Tarif réduit (étudiants, demandeurs d'emploi, plus de 65 ans)", Math.ceil(prix * 0.7)], ...(ageMin < 12 ? [["Moins de 12 ans", Math.ceil(prix * 0.4)]] : [])] : [],
    reservation: prix > 0 ? "Billets en ligne ou sur place, dans la limite des places disponibles."
      : choisir(["Entrée libre, sans réservation.", "Réservation conseillée, places limitées."], 10),
    adresse: `${cle % 60 + 1} ${RUES[cle % RUES.length]}`,
    acces: grande ? "Tram ou bus à quelques minutes à pied. Parc à vélos devant l'entrée." : "Parking gratuit à 200 m. Covoiturage conseillé.",
    places: m.jours ? null : 40 + cle % 9 * 20,
    fauteuil: cle % 4 !== 0,
    boucle: cle % 3 === 0,
    organisateur: choisir([`Mairie (${commune})`, "Association culturelle locale", `${lieu} (${commune})`], 11),
    source: choisir(["OpenAgenda", "DATAtourisme", "Office de tourisme", "Mairie"], 9),
    lat: latVille + ecart * Math.sin(cle),
    lon: lonVille + ecart * Math.cos(cle),
  };
}).filter(e => e.code !== "31") // en Haute-Garonne, les vraies sorties (occitanie.js) remplacent les fausses
  .concat(VRAIS).map(nettoyer).filter(Boolean);
// Pour retrouver un événement par son identifiant (data-id, data-favori, favoris), même si certains ont été refusés par nettoyer.
const PAR_ID = new Map(EVENEMENTS.map(e => [e.id, e]));
