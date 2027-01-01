/* =========================================================
   IRIS — plaquette : navigation et interactions
   Toutes les données ci-dessous sont des données de démo.
   ========================================================= */

/* ---------- Données fournisseurs (carte, dispo, tableau SLA) ----------
   s = sun | cloudsun | fog | rain | storm
   dx / dy = décalage de l'étiquette sur la carte, en % */


/* ---------- Articles d'À la une ----------
   Chaque histoire suit la ligne éditoriale en trois temps :
   le fait inattendu → la conséquence technologique → la dépendance révélée,
   puis se termine par « Quel impact chez moi ? » qui renvoie vers Ma Météo. */
// « Et toi, tu dépends de quoi ? » : les outils du lecteur (voir plus bas, après loupesUne).
const OUTILS = [
  { id: "whatsapp", nom: "WhatsApp", cat: "messages" },
  { id: "gmail", nom: "Gmail", cat: "messages" },
  { id: "outlook", nom: "Outlook", cat: "messages" },
  { id: "chatgpt", nom: "ChatGPT", cat: "ia" },
  { id: "gemini", nom: "Gemini", cat: "ia" },
  { id: "copilot", nom: "Copilot", cat: "ia" },
  { id: "banque", nom: "Ma banque", cat: "pratique" },
  { id: "operateur", nom: "Mon opérateur", cat: "pratique" },
  { id: "mutuelle", nom: "Ma mutuelle", cat: "pratique" },
  { id: "impots", nom: "Les impôts", cat: "pratique" },
  { id: "netflix", nom: "Netflix", cat: "loisirs" },
  { id: "playstation", nom: "PlayStation", cat: "loisirs" },
];
const OUTILS_CATS = { messages: "Messages et mails", ia: "Intelligence artificielle", pratique: "Vie pratique", loisirs: "Loisirs" };
const NOM_OUTIL = Object.fromEntries(OUTILS.map((o) => [o.id, o.nom]));
let CONCERNE = {};   // iris/concerne.json : étiquettes posées ou corrigées à la main (passent devant publies.json)

// La date de publication, en toutes lettres, sur la page de l'article (30/12/2026 : « je ne vois pas les dates »).
function dateEnLettres(iso) {
  const d = new Date(String(iso || "").slice(0, 10) + "T12:00:00");
  if (isNaN(d)) return "";
  const j = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"][d.getDay()];
  const m = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][d.getMonth()];
  return `${j} ${d.getDate() === 1 ? "1er" : d.getDate()} ${m} ${d.getFullYear()}`;
}
// Article retiré (doublon) → l'article gardé : les anciens liens et notifications restent bons (publies.json, « redirections »).
var REDIRECTIONS = {};
function redirigerArticle() {
  const id = (location.hash.match(/^#article-(.+)$/) || [])[1];
  if (id && !ARTICLES[id] && REDIRECTIONS[id]) { location.replace("#article-" + REDIRECTIONS[id]); return true; }
  return false;
}
const ARTICLES = {
  maj: {
    date: "2026-11-22",   // mise en ligne sur IRIS
    theme: "cybersecurite",   // CrowdStrike, un éditeur de cybersécurité : thème, étiquette et image de la cybersécurité (23/12/2026)
    tag: "Retour sur · Cybersécurité · juillet 2024", img: "assets/photos/cyber.jpg", time: "5 min", demo: false,
    title: "Une mise à jour de routine, et <mark>8,5 millions</mark> d'écrans bleus",
    chapo: "En juillet 2024, un fichier de mise à jour d'un logiciel de sécurité a bloqué des millions d'ordinateurs Windows en quelques heures. Le rappel le plus spectaculaire de notre dépendance à un seul maillon.",
    fait: ["Le 19 juillet 2024, l'éditeur de cybersécurité CrowdStrike publie une mise à jour de contenu pour son agent Falcon.", "Une opération de routine, du genre qu'aucun dirigeant ne suit."],
    consequence: ["Le fichier est défectueux. Les ordinateurs Windows qui le reçoivent plantent et redémarrent en boucle : environ 8,5 millions de machines selon Microsoft.", "Compagnies aériennes, hôpitaux, banques, chaînes de télévision : pendant des heures, et des jours pour certains, l'activité s'arrête."],
    lien: ["Le maillon faible n'était ni le cloud ni le réseau, mais un logiciel présent partout. C'est précisément ce que DORA demande de cartographier : vos prestataires critiques, et ceux dont ils dépendent eux-mêmes.", "Plus de deux ans après, la question reste entière : savez-vous quels logiciels, chez vos fournisseurs, pourraient vous arrêter du jour au lendemain ?"],
    impact: {
      status: "Aucune anomalie mesurée chez les fournisseurs suivis", level: "green",
      confidence: { level: "non", lieu: false, moment: false, symptome: false, officiel: false },
      rows: [["Fournisseurs surveillés", "8"], ["Incident logiciel en cours", "Aucun"], ["Registre d'informations", "À mettre à jour d'ici 12 jours"]],
      ctas: [["#meteo", "Voir ma météo →", "btn-yellow"], ["#alertes", "Mettre à jour le registre", "btn-outline"]],
    },
  },
  ovh: {
    date: "2026-11-20",   // mise en ligne sur IRIS
    theme: "ia",
    tag: "Intelligence artificielle", tagClass: "flag-red", img: "assets/photos/ia.jpg", time: "4 min", demo: false,
    title: "Sans panne ni alerte, l'IA d'OVHcloud devient <mark>14 fois</mark> plus lente",
    chapo: "Ce vendredi, le modèle d'IA qu'OVHcloud loue aux entreprises s'est mis à hésiter longuement avant chaque réponse. Pas d'écran noir, pas d'alerte : juste une attente. C'est souvent comme ça que commence une panne d'IA.",
    fait: ["Tôt le matin, OVHcloud signale un incident sur son service d'intelligence artificielle, celui qui fait tourner des modèles pour des milliers d'entreprises françaises.", "Un message discret, sur une page de statut que presque personne ne consulte."],
    consequence: ["Au même moment, notre sonde interroge le modèle Llama. D'habitude, il répond presque instantanément. Là, il fait attendre ses utilisateurs de longues secondes, parfois plus de deux minutes.", "Les autres modèles du même hébergeur répondent normalement. La panne ne touche qu'un rouage, mais il suffit : chatbot de service client, assistant interne, outil de rédaction… tout ce qui repose sur ce modèle se fige."],
    lien: ["On choisit un hébergeur français pour garder la main sur ses données. On oublie qu'on dépend aussi d'un modèle précis, et qu'il n'existe souvent aucun plan B.", "Si votre IA ralentissait demain matin, combien de temps faudrait-il avant que quelqu'un s'en aperçoive ?"],
    sources: [{ label: "OVHcloud : page de statut, incident AI Endpoints du 20 novembre 2026", url: "https://stspg.io/vlkf6x66jncd" }],
    impact: {
      status: "Un fournisseur suivi a été touché", level: "red",
      confidence: { level: "confirme", lieu: true, moment: true, symptome: true, officiel: true },
      rows: [["Fournisseur touché", "OVHcloud · AI Endpoints"], ["Modèle touché", "Llama 3.3 70B"], ["Mesuré à 9 h", "16,7 s avant le premier mot, contre 1,2 s d'habitude"], ["Incident officiel", "De 7 h 53 à 13 h 19"], ["Avoir", "Aucun : pas d'engagement de service sur cette offre"]],
      ctas: [["#meteo", "Voir ma météo →", "btn-yellow"], ["#alertes", "Prévoir un modèle de secours", "btn-outline"]],
    },
  },
  cloudflare: {
    date: "2026-11-22",   // mise en ligne sur IRIS
    theme: "reseau",
    tag: "Bilan · Réseau · semaine 47", img: "assets/photos/reseau.jpg", time: "4 min", demo: false,
    title: "<mark>32 incidents</mark> en une semaine chez celui qui transporte le web",
    chapo: "Cette semaine, Cloudflare, l'entreprise américaine qui transporte une large part du web, a signalé des incidents presque tous les jours. La plupart se sont produits loin d'ici. L'un d'eux, à Paris, rappelle un détail que peu d'entreprises connaissent : l'IA de Mistral passe par Cloudflare.",
    fait: ["Dans la nuit de mardi à mercredi, Cloudflare signale un ralentissement de son réseau parisien. Une heure plus tard, tout est rentré dans l'ordre.", "Le genre d'incident qui ne fait jamais la une."],
    consequence: ["Cloudflare se place entre les internautes et des milliers de services. Quand l'un de ses points de passage ralentit, tout ce qui transite par lui ralentit aussi.", "En traçant le chemin des requêtes vers Mistral, notre sonde a découvert qu'elles passaient par Cloudflare. Cette nuit-là, elle était entre deux relevés : impossible de dire si Mistral a été touché. Mais il pouvait l'être."],
    lien: ["Choisir une IA européenne ne suffit pas pour être indépendant. Entre vous et elle, il y a des intermédiaires que vous n'avez pas choisis, et avec qui vous n'avez signé aucun contrat. C'est précisément ce que DORA demande de cartographier : vos prestataires critiques, et ceux dont ils dépendent eux-mêmes.", "Savez-vous par où passent vos requêtes avant d'arriver à votre IA ?"],
    sources: [{ label: "Cloudflare : page de statut, incident réseau à Paris du 18 novembre 2026", url: "https://www.cloudflarestatus.com/incidents/k3r9i5tbre4i" }],
    impact: {
      status: "Aucune anomalie mesurée chez les fournisseurs suivis", level: "green",
      confidence: { level: "non", lieu: true, moment: false, symptome: false, officiel: false },
      rows: [["Intermédiaire découvert", "Mistral AI passe par Cloudflare"], ["Incidents Cloudflare cette semaine", "32, dont 4 en Europe ou sur tout le réseau"], ["Mesure pendant l'incident de Paris", "Aucune : entre deux relevés"], ["Registre d'informations", "Ajouter Cloudflare comme sous-traitant de Mistral"]],
      ctas: [["#meteo", "Voir ma météo →", "btn-yellow"], ["#rapports", "Mettre à jour le registre", "btn-outline"]],
    },
  },
  labubu: {
    date: "2026-11-22",   // mise en ligne sur IRIS
    theme: "societe",
    audience: "public", tag: "Retour sur · Société · été 2025", tagClass: "flag-cream", img: "assets/photos/societe.jpg", time: "4 min",
    title: "Labubu : les robots <mark>achètent avant les fans</mark>",
    chapo: "Les Labubu, petits monstres aux dents pointues vendus par le fabricant chinois Pop Mart, partent en quelques minutes à chaque sortie. Souvent pas dans les mains des fans.",
    fait: ["Une peluche porte-clés à l'air espiègle devient l'accessoire que tout le monde veut, des stars de la K-pop aux cours de récré.", "À chaque nouvelle série, files d'attente devant les boutiques et ruptures de stock en ligne. En Corée, Pop Mart a même suspendu ses ventes en magasin en juin 2025, après des bousculades entre clients."],
    consequence: ["Le site et l'application de Pop Mart ont cédé sous un afflux de visiteurs que l'entreprise n'avait pas prévu.", "Surtout, les revendeurs ne cliquent plus à la main : des robots surveillent les stocks et achètent automatiquement à la seconde où un produit apparaît. Comme le résume un revendeur : c'est devenu « des bots contre des bots »."],
    lien: ["Face à un script, un humain qui rafraîchit sa page part perdant. La pénurie profite alors à la revente à prix gonflé, et aux contrefaçons.", "Billets de concert, baskets, consoles : la même mécanique se répète pour chaque produit rare vendu en ligne."],
    reflexes: ["Achetez sur les canaux officiels : un prix trop beau cache souvent une contrefaçon.", "Méfiez-vous des liens « dernière chance » reçus par message : c'est un appât classique d'arnaque.", "Dans une file d'attente en ligne, rafraîchir sans arrêt ne fait pas gagner : ça peut même vous faire bloquer."],
  },
  blackout: {
    date: "2026-11-22",   // mise en ligne sur IRIS
    theme: "energie",
    audience: "public", tag: "Retour sur · Énergie · avril 2025", tagClass: "flag-cream", img: "assets/photos/energie.jpg", time: "5 min",
    title: "L'Espagne s'éteint, et plus moyen de <mark>payer son pain</mark>",
    chapo: "Le 28 avril 2025, une panne d'électricité géante a plongé l'Espagne et le Portugal dans le noir. En quelques secondes, tout ce qui passe par un écran s'est arrêté.",
    fait: ["Lundi 28 avril 2025, 12 h 33. En cinq secondes, le réseau espagnol perd 15 gigawatts, environ 60 % de la consommation du moment.", "L'Espagne, le Portugal et quelques communes du sud de la France se retrouvent sans courant. Le retour à la normale prendra jusqu'au lendemain matin."],
    consequence: ["Trains et métros à l'arrêt, feux de circulation éteints, internet et réseau mobile intermittents.", "Et une surprise pour beaucoup : impossible de payer. Les terminaux de carte ne répondent plus, les distributeurs de billets non plus. Sans espèces, plus moyen d'acheter à manger."],
    lien: ["Nous avons rangé la radio, le liquide et le papier au fond d'un tiroir, parce que le téléphone fait tout. Le jour où il ne capte plus, il ne fait plus rien.", "Ce jour-là, à Barcelone, les radios à piles se sont arrachées dans les magasins."],
    reflexes: ["Gardez un peu d'argent liquide chez vous.", "Une radio à piles et une batterie externe chargée tiennent dans un tiroir.", "Notez sur papier quelques numéros importants : ils sont tous dans un téléphone qui peut s'éteindre."],
  },
  harper: {
    date: "2026-11-22",   // mise en ligne sur IRIS
    theme: "ia",
    audience: "detour", tag: "24 h chez… · IA · Épisode 1", img: "assets/photos/ia.jpg", time: "6 min",
    title: "Ils font en un jour ce qui en prenait <mark>sept</mark>",
    chapo: "Dans « 24 h chez… », Iris passe une journée, par écran interposé, dans une entreprise qui vit de l'IA. Premier épisode : Harper, un courtier en assurance soutenu par Y Combinator.",
    fait: ["Harper est une société de courtage en assurance pour les PME, fondée par Dakotah Rice et Tushar Nair et soutenue par l'accélérateur Y Combinator. Elle a levé 47 millions de dollars.", "Sa promesse : trouver une assurance professionnelle en un ou deux jours, là où le courtage traditionnel en demande cinq à sept. La plateforme met en relation les entreprises avec plus de 160 assureurs et gagne environ 1 000 clients par mois."],
    consequence: ["Une journée chez Harper, c'est un briefing commercial, une revue des ventes, la correction d'un bug dans l'analyse automatique des devis, et le déploiement d'agents vocaux d'IA.", "Ici, l'IA n'est pas un outil parmi d'autres : c'est la chaîne de production. Si le modèle qui lit les devis se trompe, ou si le fournisseur qui fait parler les agents tombe, c'est le cœur du métier qui s'arrête."],
    lien: ["Les entreprises « nées de l'IA » montrent en accéléré ce qui arrive à toutes les autres : chaque gain de vitesse ajoute un fournisseur dont on dépend.", "Dans votre quotidien, combien d'outils s'appuient déjà sur un modèle d'IA ? Résumé de réunion, tri des mails, aide à la rédaction : la liste s'allonge sans qu'on la voie."],
    source: { label: "« 24 Hours Inside a $47M YC AI-native Insurance Startup », chaîne Will Phillips, août 2026", url: "https://www.youtube.com/watch?v=5tjNU_hsERk" },
  },
  revolut: {
    date: "2026-11-27",   // mise en ligne sur IRIS
    theme: "ia",
    audience: "detour", tag: "24 h chez… · IA · Épisode 2", img: "assets/photos/puces.jpg", time: "5 min",
    title: "La banque qui a ramené son IA <mark>à la maison</mark>",
    chapo: "Dans « 24 h chez… », Iris passe une journée, par écran interposé, dans une entreprise qui vit de l'IA. Deuxième épisode : Revolut, la banque en ligne, racontée par celui qui dirige ses opérations d'IA.",
    fait: ["Chez Revolut, 2 000 ingénieurs écrivent leur code avec l'aide de l'IA. Fin octobre, devant une conférence de développeurs, David Abitbol, qui dirige les opérations d'IA de la banque, a raconté comment elle s'y prend.", "Le grand changement : la banque ne loue plus l'essentiel de son IA aux grands laboratoires américains. Elle fait tourner GLM, un modèle ouvert conçu par le chinois Z.ai, sur ses propres serveurs équipés de cartes graphiques Nvidia. Selon Revolut, la facture est environ dix fois plus basse."],
    consequence: ["Une journée chez Revolut, vue de l'intérieur : des ingénieurs qui attendent une réponse de l'IA en quelques secondes, une équipe qui règle les machines pour aller plus vite avec le même matériel, et des contrôles pour rester dans les règles bancaires européennes.", "Tout ne passe pas par la maison : un aiguillage envoie encore certaines demandes, celles qui demandent par exemple de lire une image, vers les modèles de Google ou d'OpenAI."],
    lien: ["Installer son IA chez soi, c'est ne plus dépendre d'un abonnement qu'un fournisseur peut couper ou augmenter. Mais la dépendance se déplace : vers les cartes graphiques d'un fabricant américain, vers un modèle conçu en Chine, et vers l'équipe qui doit tout faire tourner.", "Et chez vous, entre louer une IA et l'installer sur vos propres machines, de quoi préféreriez-vous dépendre ?"],
    sources: [
      { label: "« How Revolut Cut AI Coding Costs 90% With Self-Hosted Open Models », David Abitbol (Revolut), conférence filmée, 29 octobre 2026", url: "https://www.youtube.com/watch?v=Ok6QdZHCcI8" },
      { label: "« Chez Revolut, l'IA réinternalisée coûte dix fois moins cher que Claude », IT for Business, 5 novembre 2026", url: "https://www.itforbusiness.fr/revolut-ia-inference-glm-cout-divise-par-dix-109445" },
    ],
  },
};

/* ---------- Tag de relecture ----------
   Calculé par la sonde (voir regles-de-gestion/). Il n'est JAMAIS affiché sur le site :
   il n'apparaît que dans l'écran de relecture (#relecture), pour décider de publier ou non. */
const TAG_LABELS = { confirme: "Confirmé", probable: "Probable", possible: "Possible", non: "Aucune anomalie" };

/* ---------- En bas d'un article : les fournisseurs suivis par Iris qu'il mentionne ----------
   Pro : leur état mesuré et un accès direct à Ma Météo, Alertes et Indicateurs.
   Standard : la même proposition, avec l'invitation à passer en Pro. */
const RAPPEL = "À titre indicatif : mesures externes et automatisées, à vérifier avec votre équipe informatique et vos fournisseurs.";
const LIENS_PREMIUM = `<a href="#meteo" class="btn btn-yellow">Ma Météo →</a><a href="#alertes" class="btn btn-outline">Alertes</a><a href="#indicateurs" class="btn btn-outline">Indicateurs</a>`;
const SUIVIS = [
  { id: "mistral", nom: "Mistral AI", motif: /\bmistral\b/i },
  { id: "scaleway", nom: "Scaleway", motif: /\bscaleway\b/i },
  { id: "ovhcloud", nom: "OVHcloud", motif: /\bovh(cloud)?\b/i },
  { id: "ionos", nom: "IONOS", motif: /\bionos\b/i },
];
let IRIS_METEO = null;   // rempli quand donnees/meteo.json arrive
function suiviFournisseurs(a) {
  const texte = [a.title, a.chapo, ...(a.fait || []), ...(a.consequence || []), ...(a.lien || [])].join(" ").replace(/<[^>]+>/g, " ");
  const cites = SUIVIS.filter((f) => f.motif.test(texte));
  if (!cites.length) return null;
  const noms = cites.map((f) => f.nom).join(", ").replace(/, ([^,]*)$/, " et $1");
  const etat = (f) => {
    const m = ((IRIS_METEO && IRIS_METEO.fournisseurs) || []).find((x) => x.id === f.id);
    if (!m) return `<li><b>${f.nom}</b><span>suivi heure par heure</span></li>`;
    const ic = { soleil: "sun", eclaircie: "cloudsun", nuage: "fog", orage: "storm" }[m.etat] || "unknown";
    return `<li class="${m.etat === "orage" ? "storm" : ""}"><svg class="wx"><use href="#wx-${ic}"/></svg><b>${f.nom}</b><span>${m.libelle}${m.ttft_ms ? " · " + m.ttft_ms.toLocaleString("fr-FR") + " ms" : ""}</span></li>`;
  };
  return {
    premium: `<section class="impact impact-suivi" data-plan="premium">
        <p class="impact-kicker">Suivre ${noms}</p>
        <h2>Ce que la sonde mesure en ce moment</h2>
        <ul class="tools">${cites.map(etat).join("")}</ul>
        <p class="impact-note">${RAPPEL}</p>
        <div class="impact-ctas">${LIENS_PREMIUM}</div>
      </section>`,
    standard: `<section class="impact impact-teaser" data-plan="standard">
        <p class="impact-kicker">Suivre ${noms}</p>
        <h2>${cites.length > 1 ? "Ces fournisseurs sont suivis" : "Ce fournisseur est suivi"} heure par heure par Iris</h2>
        <p class="teaser-txt">Avec Iris Pro : ${cites.length > 1 ? "leur" : "sa"} météo en direct, ${cites.length > 1 ? "leurs" : "ses"} alertes de panne et de lenteur, ${cites.length > 1 ? "leurs" : "ses"} engagements de disponibilité tenus ou non, et les preuves.</p>
        <div class="impact-ctas"><button type="button" class="btn btn-yellow" data-set-plan="premium">★ Passer en Pro</button></div>
      </section>`,
  };
}

// Le bon réflexe : le début de chaque geste en gras (« Comparez les prix » des versions…), comme sur la maquette.
// Jusqu'à la première virgule si elle arrive tôt, sinon les trois premiers mots. Déjà du gras dans le texte : on n'y touche pas.
function debutGras(r) {
  if (/<b>|<strong>/.test(r)) return r;
  const virgule = r.indexOf(",");
  if (virgule > 0 && r.slice(0, virgule).split(/\s+/).length <= 6) return `<b>${r.slice(0, virgule)}</b>${r.slice(virgule)}`;
  const mots = r.split(" ");
  return mots.length > 4 ? `<b>${mots.slice(0, 3).join(" ")}</b> ${mots.slice(3).join(" ")}` : r;
}

/* ---------- Temps de lecture : « 2 min » (l'essentiel) ou l'article en entier ----------
   Réglage dans la cloche : « Me laisser choisir » (par défaut), « Toujours 2 min », « Toujours en entier ».
   Il reste sur l'appareil (localStorage) : Iris ne sait rien du lecteur.
   Une notification ouvre l'article avec ?lecture=2, ?lecture=10 ou ?lecture=notif (= selon le réglage, sinon EN ENTIER :
   choix d'Emmanuelle du 29/12/2026 ; le lecteur passe à « 2 min » d'un geste s'il le veut). */
const DUREE_CLE = "iris-duree";
const lireDuree = () => { try { return localStorage.getItem(DUREE_CLE) || "choisir"; } catch (e) { return "choisir"; } };
let MODE_DEMANDE = null;
(function lectureDepuisUrl() {
  const p = new URLSearchParams(location.search).get("lecture");
  if (!p) return;
  MODE_DEMANDE = p === "10" ? "long" : p === "2" ? "court" : (lireDuree() === "2" ? "court" : "long");
  try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* pas grave */ }
})();
const MODES = {};   // le mode choisi pour chaque article pendant la visite
const aLEssentiel = (a) => Boolean(a && a.mini && a.mini.fait && a.mini.consequence);
function modeDe(id, a) {
  if (!aLEssentiel(a)) return "long";
  if (!MODES[id]) {
    MODES[id] = MODE_DEMANDE || (lireDuree() === "2" ? "court" : "long");
    MODE_DEMANDE = null;
  }
  return MODES[id];
}
const ICONE_CHRONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>';
const ICONE_LIVRE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>';
function compterEvenement(evenement, id) {   // pour le pilotage : sans rien savoir du lecteur
  try { navigator.sendBeacon("/api/vue", new Blob([JSON.stringify({ id, evenement })], { type: "application/json" })); } catch (e) { /* pas grave */ }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-mode]");
  if (!b) return;
  const id = (location.hash.match(/^#article-(.+)$/) || [])[1];
  if (!id || !ARTICLES[id]) return;
  const avant = MODES[id];
  MODES[id] = b.dataset.mode;
  if (avant === "court" && b.dataset.mode === "long") compterEvenement("entier", "article-" + id);
  renderArticle(id);
  window.scrollTo(0, 0);
});

/* ---------- La suite logique, en bas de chaque article (calcul : suite.js) ----------
   Trois contenus qui prolongent la lecture : comprendre, creuser, qui bouge. Si les données
   n'arrivent pas, rien ne s'affiche : l'article reste comme avant. */
const SL_RUBRIQUE = { article: "À la une", tous_connectes: "Tous connectés", histoire: "Une histoire à écouter", scenario: "Un scénario à explorer",
  mercato: "Le mercato de l'IA", annonce: "Côté fournisseurs", bilan: "Le bilan de la semaine" };
function poserSuite(id) {
  const el = document.getElementById("article");
  poserFil("#article-" + id, el && el.querySelector(".art-body"));
}
// Le fil d'Iris : en bas d'un article, d'un scénario, d'une histoire ou d'un bilan, les lectures qui suivent.
function poserFil(lien, conteneur) {
  if (!window.IrisSuite || !conteneur) return;
  const hash = location.hash;
  IrisSuite.charger(ARTICLES).then(() => {
    if (!conteneur.isConnected || location.hash !== hash || conteneur.querySelector(":scope > .suite-logique")) return;
    const s = IrisSuite.suites(lien);
    if (!s.length) return;
    const fil = (s.find((x) => /^Même fil : /.test(x.pourquoi)) || {}).pourquoi;
    const nomFil = fil ? fil.replace(/^Même fil : /, "").split(" · ")[0] : "";
    const total = s.reduce((t, x) => t + (x.n.temps || 0), 0);
    const ici = ((IrisSuite.carte() || {}).noeuds || []).find((n) => n.lien === lien);
    const CE = { article: "cet article", tous_connectes: "cet article", scenario: "ce scénario", histoire: "cette histoire", bilan: "ce bilan" };
    const raison = (x) => {
      const p = x.pourquoi.replace(/^Même fil : [^·]*(· )?/, "").replace(/^Vous lisez sur /, "");
      return p ? "Avec " + p : "";
    };
    const visuel = (n) => {
      if (n.img) return `<span class="sl-img" style="background-image:url('${echap(n.img)}')${n.pos ? `;background-position:${echap(n.pos)}` : ""}"></span>`;
      const [haut, bas] = n.type === "mercato" ? ["Transfert", n.mois || ""] : ["Côté fournisseurs", n.qui || ""];
      return `<span class="sl-img sl-img-cavalier"><span><small>${echap(haut)}</small>${echap(bas)}</span></span>`;
    };
    const carte = (x) => {
      const n = x.n;
      return `<li class="sl-${n.type}">${n.temps ? `<span class="sl-arret" aria-hidden="true">+${n.temps} min</span>` : ""}
        <a class="sl-carte" href="${echap(n.lien)}">
          ${visuel(n)}
          <span class="sl-corps">
            <span class="sl-rub">${echap(SL_RUBRIQUE[n.type] || "À lire")}${n.acces === "membre" ? ' <em class="sl-membre" data-acces="sans-plus">Membre</em>' : ""}</span>
            <span class="sl-t">${echap(n.titre)}</span>
            <span class="sl-meta">${echap(raison(x))}</span>
          </span>
        </a></li>`;
    };
    compterEvenement("fil_vu", hash.slice(1));
    conteneur.insertAdjacentHTML("beforeend", `<section class="suite-logique" aria-label="Le fil d'Iris">
      <div class="sl-tete">
        <p class="sl-kicker">${nomFil ? "Le fil d'Iris" : "La suite"}</p>
        <h2 class="sl-titre">${echap(nomFil || "À lire ensuite")}</h2>
        ${total ? `<p class="sl-duree"><b>+${total} min de lecture</b>${ici && ici.temps ? ` · environ ${ici.temps + total} min au total avec ${CE[ici.type] || "cette lecture"}` : ""}</p>` : ""}
      </div>
      <ol class="sl-liste" style="--sl-n:${s.length}">${s.map(carte).join("")}</ol>
      <p class="sl-note">Le fil d'Iris relie chaque contenu à ceux qui racontent la même histoire : c'est la rédaction qui les choisit. Iris ne garde rien sur vous, seulement ce que vous avez lu aujourd'hui, sur cet appareil, pour ne pas vous le reproposer.</p>
    </section>`);
  });
}
// Compter les clics sur le fil d'Iris, sans rien savoir du lecteur : le type de lecture choisi, et l'étape
// (1re, 2e, 3e lecture enchaînée par le fil). L'étape vit dans l'onglet (sessionStorage) et s'oublie à sa fermeture.
document.addEventListener("click", (e) => {
  const c = e.target.closest(".suite-logique .sl-carte");
  if (!c) return;
  const type = ((c.closest("li") || {}).className || "").replace(/^sl-/, "");
  let n = 1;
  try {
    const avant = JSON.parse(sessionStorage.getItem("iris_fil_chaine") || "null");
    if (avant && avant.hash === location.hash) n = avant.n + 1;
    sessionStorage.setItem("iris_fil_chaine", JSON.stringify({ hash: c.getAttribute("href"), n }));
  } catch (x) { /* navigation privée */ }
  compterEvenement(`fil_clic_${type}_e${Math.min(n, 3)}`, location.hash.slice(1));
});
if (window.IrisSuite) {
  IrisSuite.marquerLu(location.hash);
  window.addEventListener("hashchange", () => IrisSuite.marquerLu(location.hash));
}

/* ---------- Vidéo dans un article ----------
   Le lecteur de X ou de YouTube n'est chargé qu'après un clic : avant, la plateforme ne sait rien du lecteur.
   Dans l'article : "video": { "url": "https://x.com/…/status/123", "legende": "…" }. Autre adresse : simple lien. */
function lecteurVideo(url) {
  let u;
  try { u = new URL(url); } catch (e) { return null; }
  if (u.protocol !== "https:") return null;
  const hote = u.hostname.replace(/^(www|m|mobile)\./, "");
  if (hote === "x.com" || hote === "twitter.com") {
    const m = u.pathname.match(/\/status\/(\d+)/);
    return m && { nom: "X", forme: "post", src: `https://platform.twitter.com/embed/Tweet.html?id=${m[1]}&dnt=true&lang=fr&theme=dark` };
  }
  if (hote === "youtube.com" || hote === "youtu.be") {
    const m = hote === "youtu.be" ? u.pathname.match(/^\/([\w-]{11})$/) : (u.searchParams.get("v") || u.pathname.split("/").pop() || "").match(/^([\w-]{11})$/);
    return m && { nom: "YouTube", forme: "large", src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0` };
  }
  return null;
}
function blocVideo(a) {
  const v = a.video, l = v && lecteurVideo(v.url);
  if (!l) return "";
  const sur = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  return `<figure class="art-video">
      <div class="av-cadre av-${l.forme}" data-src="${sur(l.src)}" data-titre="${sur(v.legende || "Vidéo")}">
        <button type="button" class="av-lire"><span class="av-rond" aria-hidden="true"></span><b>Voir la vidéo</b>
        <small>Elle vient de ${l.nom}. En cliquant, vous acceptez que ${l.nom} reçoive des données sur votre visite et dépose des cookies.</small></button>
      </div>
      <figcaption>${v.legende ? `${sur(v.legende)} ` : ""}<a href="${sur(v.url)}" target="_blank" rel="noopener">Ouvrir sur ${l.nom} ↗</a></figcaption>
    </figure>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".av-lire");
  if (!b) return;
  const cadre = b.parentElement, f = document.createElement("iframe");
  f.src = cadre.dataset.src;
  f.title = cadre.dataset.titre;
  f.allow = "fullscreen; encrypted-media; picture-in-picture";
  f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";
  cadre.replaceChildren(f);
  cadre.classList.add("av-ouvert");
  f.focus();
});

/* ---------- Partager un contenu ----------
   L'adresse partagée (/a/…, /h/…, /s/…, voir api/partage.js) donne aux réseaux sociaux le bon titre,
   le bon résumé et la bonne image, puis emmène le lecteur sur la page. */
function boutonPartager(type, id, titre, quoi) {
  return `<div class="partage"><button type="button" class="btn-partager" data-partager="/${type}/${encodeURIComponent(id)}" data-titre="${htmlSur(String(titre || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>Partager ${quoi}</button></div>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-partager]");
  if (!b) return;
  const url = location.origin + b.dataset.partager;
  const titre = b.dataset.titre || "Iris";
  if (navigator.share) {
    try { await navigator.share({ title: titre, url }); return; } catch (x) { if (x && x.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast("Lien copié : collez-le où vous voulez."); }
  catch (x) { toast(url); }
});
function renderArticle(id) {
  const a = ARTICLES[id];
  const el = document.getElementById("article");
  if (!a || !el) return false;
  const mode = modeDe(id, a);
  const paras = (arr) => arr.map((p) => `<p>${p}</p>`).join("");
  const pub = a.audience === "public" || a.audience === "detour";
  const backTo = a.audience === "public" ? ["#vies", "Tous connectés"] : a.audience === "detour" ? ["#detour", "Le Détour"] : ["#une", "À la une"];
  const ds = DESSOUS[id] || a.dessous || null;   // « Le dessous » : dans l'article publié, ou dans dessous.json (anciens)
  const visual = ds && ds.img ? loupeHtml(a, ds) : `<div class="art-img${a.img.includes("/photos/") ? " art-photo" : ""}" style="background-image:url('${a.img}')"></div>`;
  // 29/12/2026 : une seule mention, discrète, en bas de l'article, pour toutes ses images (la photo et celle du dessous).
  const iaLigne = `<p class="ia-ligne ia-pied">Illustrations créées avec un outil d'IA</p>`;
  // Article corrigé après publication : la mise à jour est dite, en tête (publies.json, champ « mis_a_jour »).
  const mj = a.mis_a_jour && a.mis_a_jour.texte ? a.mis_a_jour : null;
  const majHtml = mj ? `<p class="art-maj"><b>Mis à jour le ${new Date(String(mj.date || "").slice(0, 10) + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</b> ${mj.texte}</p>` : "";
  const voit = ds ? `<section class="voit" aria-label="Ce qu'on voit, ce qu'il y a dessous">
        <p><span class="voit-k">Ce qu'on voit</span>${ds.voit}</p>
        <p class="voit-d"><span class="voit-k"><i aria-hidden="true"></i>Dessous${ds.etage ? " · " + ds.etage : ""}</span>${ds.dessous}${ds.source ? `<small class="voit-src">Source : ${ds.source}</small>` : ""}</p>
      </section>` : "";
  // « Te concerne · … » : l'article touche un des outils choisis par le lecteur (cartes à glisser, plus bas).
  const touches = outilsTouches(a);
  const concerneHtml = touches.length ? `${pastilleConcerne(touches)}<p class="tc-pourquoi">Tu as indiqué utiliser ${touches.map((x) => NOM_OUTIL[x]).join(" et ")}. <a href="#profil">Modifier mes outils</a></p>` : "";
  const srcList = a.sources || (a.source ? [a.source] : []);
  const srcHtml = srcList.length ? `<div class="art-source"><b>${srcList.length > 1 ? "Sources" : "Source"}</b>${srcList.map((x) => `<a href="${x.url}" target="_blank" rel="noopener">${x.label} ↗</a>`).join("")}</div>` : "";
  const suivi = suiviFournisseurs(a);
  const bonReflexe = a.reflexes ? `<section class="bon-reflexe">
        <h2>Le bon réflexe</h2>
        <p class="br-sous">${a.reflexes_intro || `${["", "Un geste simple", "Deux gestes simples", "Trois gestes simples", "Quatre gestes simples"][a.reflexes.length] || "Des gestes simples"}, à faire tout de suite.`}</p>
        <ol class="br-liste">${a.reflexes.map((r, i) => `<li><span class="br-num">${String(i + 1).padStart(2, "0")}</span><span>${debutGras(r)}</span></li>`).join("")}</ol>
      </section>` : "";
  const bascule = aLEssentiel(a) ? `<div class="duree-bascule" role="group" aria-label="Temps de lecture">
        <button type="button" data-mode="court" aria-pressed="${mode === "court"}">${ICONE_CHRONO}2 min</button>
        <button type="button" data-mode="long" aria-pressed="${mode === "long"}">${ICONE_LIVRE}En entier</button>
      </div>` : "";
  if (mode === "court") {
    const m = a.mini;
    const dernier = pub ? (m.dependance || (a.lien || []).slice(-1)[0]) : m.dependance;
    el.innerHTML = `
    <div class="art-haut"><nav class="fil-ariane"><a href="${backTo[0]}" class="back">← ${backTo[1]}</a><span>›</span>L'article</nav>${bascule}</div>
    <header class="art-head">
      <span class="flag ${a.tagClass || ""}">${a.tag}</span>${concerneHtml}
      <h1 class="display art-title">${a.title}</h1>
      <p class="art-meta">${a.date ? `<time datetime="${a.date}">${dateEnLettres(a.date)}</time> · ` : ""}L'essentiel en 2 min${a.audience === "public" ? " · Édition grand public" : ""}</p>
      ${majHtml}
    </header>
    <div class="art-body art-court">
      ${voit}
      <section class="essentiel" aria-label="L'essentiel">
        <p class="ess-kicker">L'essentiel</p>
        <ol>
          <li><span class="ess-n">01</span><p><b>Le fait.</b> ${m.fait}</p></li>
          <li><span class="ess-n">02</span><p><b>La conséquence.</b> ${m.consequence}</p></li>
          ${dernier ? `<li><span class="ess-n">03</span><p><b>${pub ? "Et vous ?" : "La dépendance."}</b> ${dernier}</p></li>` : ""}
        </ol>
      </section>
      ${pub ? bonReflexe : `<p class="ess-sonde" data-plan="premium"><b>Ce que la sonde a mesuré :</b> ${a.impact.status}.</p>`}
      <button type="button" class="btn-entier" data-mode="long">${ICONE_LIVRE}Lire en entier · ${a.time}</button>
      <p class="ess-note">Votre choix se règle dans la cloche. Il reste sur cet appareil : Iris ne sait rien de vous.</p>
      ${boutonPartager("a", id, a.title, "l'article")}
    </div>`;
    poserSuite(id);
    return true;
  }
  const ending = pub
    ? `${bonReflexe}
      ${suivi ? suivi.premium + suivi.standard : ""}
      ${srcHtml}
      ${boutonPartager("a", id, a.title, "l'article")}
      ${a.audience === "public" ? `<a class="bridge" href="#une"><span>Vous êtes une entreprise ?</span><b>La même dépendance existe chez vos fournisseurs. Voir l'édition pro →</b></a>` : ""}`
    : `<section class="impact impact-${a.impact.level}" data-plan="premium">
        <p class="impact-kicker">Ce que la sonde a mesuré</p>
        <h2>${a.impact.status}</h2>
        <dl>${a.impact.rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
        <p class="impact-note">${RAPPEL}</p>
        ${suivi ? "" : `<div class="impact-ctas">${LIENS_PREMIUM}</div>`}
      </section>
      ${suivi ? suivi.standard : `<section class="impact impact-teaser" data-plan="standard">
        <p class="impact-kicker">Ce que la sonde a mesuré</p>
        <h2>Les fournisseurs d'IA étaient-ils touchés ?</h2>
        <p class="teaser-txt">Avec Iris Pro, vous suivez heure par heure les fournisseurs d'IA européens mesurés par notre sonde : pannes, lenteurs, engagements tenus ou non, avec les preuves.</p>
        <div class="impact-ctas"><button type="button" class="btn btn-yellow" data-set-plan="premium">★ Passer en Pro</button></div>
      </section>`}
      ${suivi ? suivi.premium : ""}
      ${srcHtml}
      ${boutonPartager("a", id, a.title, "l'article")}
      ${iaLigne}`;
  el.innerHTML = `
    <div class="art-haut"><nav class="fil-ariane"><a href="${backTo[0]}" class="back">← ${backTo[1]}</a><span>›</span>L'article</nav>${bascule}</div>
    <header class="art-head">
      <span class="flag ${a.tagClass || ""}">${a.tag}</span>${concerneHtml}
      <h1 class="display art-title">${a.title}</h1>
      <p class="art-chapo">${a.chapo}</p>
      <p class="art-meta">${a.date ? `<time datetime="${a.date}">${dateEnLettres(a.date)}</time> · ` : ""}${a.time} de lecture${a.audience === "public" ? " · Édition grand public" : ""}${a.demo ? " · Article de démonstration" : ""}</p>
      ${majHtml}
    </header>
    ${visual}
    ${voit}
    <div class="art-body">
      <section class="step"><span class="step-n">01</span><div><h2>Le fait inattendu</h2>${paras(a.fait)}${blocVideo(a)}</div></section>
      <section class="step"><span class="step-n">02</span><div><h2>La conséquence technologique</h2>${paras(a.consequence)}</div></section>
      <section class="step"><span class="step-n">03</span><div><h2>${pub ? "Et vous ?" : "La dépendance révélée"}</h2>${paras(a.lien)}</div></section>
      ${ending}
    </div>`;
  armerLoupe(el);
  poserSuite(id);
  return true;
}

/* ---------- Le dessous : le cercle jaune devient une loupe ----------
   dessous.json (facultatif) donne, pour un article : ce qu'on voit, ce qu'il y a dessous, et l'image cachée.
   La surface est l'image de l'article, telle quelle ; le cercle révèle l'image du dessous, posée au
   même cadrage, en dessous de la surface. Il s'ouvre quand l'image arrive à l'écran, suit la souris, et se fait glisser au doigt. */
let DESSOUS = {};
const att = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function loupeHtml(a, ds) {
  const n = (v, d) => (Number.isFinite(+v) ? +v : d);
  const x = n(ds.fx, n(ds.x, 66)), y = n(ds.fy, n(ds.y, 46));
  const foyer = Number.isFinite(+ds.fx) ? ` data-fx="${+ds.fx}" data-fy="${+ds.fy}"` : "";
  return `<figure class="ds-loupe" tabindex="0" data-x="${x}" data-y="${y}"${foyer} style="--x:${x}%;--y:${y}%;--r:0px"
      aria-label="${att("Image de l'article. Dans la loupe, ce qu'il y a dessous : " + (ds.loupe || ds.dessous))}">
      <div class="lp-surf" style="background-image:url('${att(a.img)}')"></div>
      <div class="lp-dess"><div style="background-image:url('${att(ds.img)}')"></div></div>
      <span class="lp-anneau" aria-hidden="true"></span>
      <figcaption class="lp-etiq"><i aria-hidden="true"></i><span><b>Dessous</b> ${ds.loupe || ""}</span></figcaption>
    </figure>`;
}
function armerLoupe(racine) {
  const el = racine && (racine.matches && racine.matches(".ds-zone") ? racine : racine.querySelector(".ds-loupe"));
  if (!el || el.dataset.arme) return;
  el.dataset.arme = "1";
  const x0 = +el.dataset.x, y0 = +el.dataset.y;
  let ouvert = false, r = 0, cx = x0, cy = y0, image = 0, glisse = false, bouge = false;
  const rayon = () => { const b = el.getBoundingClientRect(); return Math.round(Math.min(b.height * 0.4, b.width * (el.classList.contains("ds-zone") ? 0.32 : 0.22))); };
  const borne = (v) => Math.max(0, Math.min(100, v));
  // Où s'ouvre le rond : sur l'objet caché (fx, fy dans l'image 16/9), quel que soit le cadrage de la photo.
  const repos = () => {
    const fx = +el.dataset.fx, fy = +el.dataset.fy, b = el.getBoundingClientRect();
    if (!Number.isFinite(fx) || !el.dataset.fx || !b.width || !b.height) return [x0, y0];
    const R = 16 / 9, br = b.width / b.height;
    let x = fx, y = fy;
    if (el.classList.contains("ds-zone")) {   // grand titre : l'image cachée est posée entière (contain)
      if (br > R) x = 50 + (fx - 50) * (b.height * R) / b.width; else y = 50 + (fy - 50) * (b.width / R) / b.height;
    } else if (br > R) { const h = b.width / R; y = (fy / 100 * h - (h - b.height) / 2) / b.height * 100; }
    else { const w = b.height * R; x = (fx / 100 * w - (w - b.width) / 2) / b.width * 100; }
    return [Math.max(12, Math.min(88, x)), Math.max(15, Math.min(85, y))];
  };
  // Une seule mise à jour par image affichée : le rond suit le doigt sans à-coups.
  const placer = (x, y) => {
    cx = borne(x); cy = borne(y);
    if (image) return;
    image = requestAnimationFrame(() => { image = 0; el.style.setProperty("--x", cx.toFixed(1) + "%"); el.style.setProperty("--y", cy.toFixed(1) + "%"); });
  };
  const ouvrir = (o) => {
    ouvert = o; r = o ? rayon() : 0;
    el.classList.add("anim"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("anim"), 600);
    el.classList.toggle("ouvert", o);
    el.style.setProperty("--r", r + "px");
  };
  const versPct = (X, Y) => { const b = el.getBoundingClientRect(); return [(X - b.left) / b.width * 100, (Y - b.top) / b.height * 100]; };
  const dansLeRond = (X, Y) => {
    if (!ouvert) return false;
    const b = el.getBoundingClientRect();
    return Math.hypot(X - (b.left + b.width * cx / 100), Y - (b.top + b.height * cy / 100)) <= r * 1.2;
  };
  // Souris : le rond suit le pointeur.
  el.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; placer(...versPct(e.clientX, e.clientY)); if (!ouvert) ouvrir(true); });
  el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") placer(...repos()); });
  // Doigt : posé sur le rond, on le fait glisser (la page ne défile pas) ; ailleurs, la page défile normalement.
  el.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { glisse = false; return; }
    const t = e.touches[0]; bouge = false;
    glisse = dansLeRond(t.clientX, t.clientY);
  }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (!glisse || e.touches.length !== 1) return;
    e.preventDefault(); bouge = true;
    const t = e.touches[0]; placer(...versPct(t.clientX, t.clientY));
  }, { passive: false });
  el.addEventListener("touchend", () => { glisse = false; }, { passive: true });
  el.addEventListener("touchcancel", () => { glisse = false; }, { passive: true });
  // Toucher sans glisser : le rond s'ouvre (ou vient) à cet endroit.
  el.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse" || bouge) { bouge = false; return; }
    if (dansLeRond(e.clientX, e.clientY)) return;
    placer(...versPct(e.clientX, e.clientY));
    if (!ouvert) ouvrir(true);
  });
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); placer(...repos()); ouvrir(!ouvert); } });
  // La taille change (fenêtre, onglet affiché après coup) : le rond suit.
  const retailler = () => { if (ouvert) { r = rayon(); el.style.setProperty("--r", r + "px"); } };
  if ("ResizeObserver" in window) new ResizeObserver(retailler).observe(el); else window.addEventListener("resize", retailler);
  if ("IntersectionObserver" in window) {
    const vu = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { setTimeout(() => { placer(...repos()); ouvrir(true); }, 300); vu.disconnect(); } }), { threshold: 0.5 });
    vu.observe(el);
  } else { placer(...repos()); ouvrir(true); }
}
// Le grand titre : si son article a un dessous, la photo devient une loupe (même procédé que dans l'article).
// 29/12/2026 : sur À la une et Tous connectés, toucher l'image ou le titre du grand titre ouvre l'article.
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const zone = e.target.closest && e.target.closest(".une-hero-img, .une-hero h1");
  if (!zone || e.target.closest("a, button")) return;
  const lien = zone.closest(".une-hero") && zone.closest(".une-hero").querySelector("a.read");
  if (lien) location.hash = (lien.getAttribute("href") || "").replace(/^#/, "");
});
function loupesUne() {
  // Le grand titre (À la une, Tous connectés) : pas de rond sur la photo, seulement la petite étiquette « Dessous ».
  if (typeof document === "undefined") return;
  document.querySelectorAll(".une-hero").forEach((h) => {
    const img = h.querySelector(".une-hero-img"), lien = h.querySelector("a.read");
    const id = lien && (lien.getAttribute("href") || "").replace(/^#article-/, "");
    const ds = id && (DESSOUS[id] || (ARTICLES[id] && ARTICLES[id].dessous));
    if (!img || !ds || !ds.loupe) return;
    img.classList.add("ds-zone", "ouvert");
    const deja = img.querySelector(":scope > .lp-etiq");   // dessous.json arrive parfois après : on met l'étiquette à jour
    if (deja) deja.remove();
    img.insertAdjacentHTML("beforeend", `<span class="lp-etiq"><i aria-hidden="true"></i><span><b>Dessous</b> ${ds.loupe}</span></span>`);
  });
  // Les cartes d'articles (À la une, Tous connectés) : la même petite étiquette, sur l'image.
  document.querySelectorAll("a.photo-card").forEach((c) => {
    const id = (c.getAttribute("href") || "").replace(/^#article-/, "");
    const ds = id && (DESSOUS[id] || (ARTICLES[id] && ARTICLES[id].dessous));
    const img = c.querySelector(".pc-img");
    if (!img || !ds || !ds.loupe) return;
    const deja = c.querySelector(".pc-dessous");
    if (deja) deja.remove();
    img.insertAdjacentHTML("afterend", `<span class="pc-dessous"><i aria-hidden="true"></i><span><b>Dessous</b> ${ds.loupe}</span></span>`);
  });
  poserConcerne();   // « Te concerne · … » (plus bas)
}
if (typeof document !== "undefined") {
  frais("dessous.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    DESSOUS = (d && d.articles) || {};
    const id = (location.hash.match(/^#article-(.+)$/) || [])[1];
    if (id && DESSOUS[id] && ARTICLES[id]) renderArticle(id);
    loupesUne();
  });
}

/* ---------- « Et toi, tu dépends de quoi ? » (30/12/2026) ----------
   Le lecteur choisit une fois ses outils, carte par carte (à droite : oui, à gauche : non). Ses choix restent dans
   ce navigateur (« iris-outils »). Les articles dont la liste « concerne » croise ses outils portent l'étiquette
   « Te concerne · … ». Tout le monde voit toutes les news : rien n'est caché ni trié.
   Même liste que sonde/concerne.py (SERVICES) : tests/test_concerne.py vérifie qu'elles sont identiques. */
// OUTILS, OUTILS_CATS, NOM_OUTIL : en haut du fichier (avant ARTICLES), pour être prêts dès le premier affichage.
function mesOutils() {   // null : jamais répondu ; [] : répondu « aucun »
  try {
    const l = JSON.parse(localStorage.getItem("iris-outils") || "null");
    return Array.isArray(l) ? l.filter((x) => NOM_OUTIL[x]) : null;
  } catch (e) { return null; }
}
function garderOutils(l) {
  try { localStorage.setItem("iris-outils", JSON.stringify(l.filter((x) => NOM_OUTIL[x]))); } catch (e) { /* navigation privée */ }
  if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("iris-outils"));
}
function outilsTouches(a, mes) {
  const m = mes || mesOutils() || [];
  if (!a) return [];
  const l = Array.isArray(CONCERNE[a.id]) ? CONCERNE[a.id] : a.concerne;
  return (l || []).filter((x) => m.includes(x));
}
function pastilleConcerne(ids, auto) {
  if (!ids.length) return "";
  return `<span class="tc-pill"${auto ? " data-auto" : ""}><i aria-hidden="true"></i>Te concerne · <b>${ids.slice(0, 2).map((x) => NOM_OUTIL[x]).join(", ")}</b></span>`;
}
function concerneSemaine(mes) {   // les articles des 7 derniers jours qui touchent ses outils, du plus récent au plus ancien
  const limite = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  return Object.values(ARTICLES)
    .filter((a) => a && a.id && !a.demo && (a.date || "") >= limite && outilsTouches(a, mes).length)
    .sort((x, y) => String(y.date).localeCompare(String(x.date)));
}
// Une ligne de la liste « Te concerne » : la vignette du dessous de l'article (sinon sa photo), le titre, les outils et la date.
function ligneConcerne(mes) {
  return (a) => {
    const ds = DESSOUS[a.id] || a.dessous || {};
    const img = ds.img || a.img || "";
    const pos = ds.img && ds.fx != null ? `;background-position:${Number(ds.fx) || 50}% ${Number(ds.fy) || 50}%` : "";
    const titre = propre(a.title).replace(/<br\s*\/?>/g, " ").replace(/<\/?mark>/g, "");
    return `<li><a class="tc-ligne" href="#article-${a.id}">
        <span class="tc-vign"${img ? ` style="background-image:url('${img}')${pos}"` : ""} aria-hidden="true"></span>
        <span class="tc-txt"><span class="tc-titre">${titre}</span>
          <small><b>${outilsTouches(a, mes).map((x) => NOM_OUTIL[x]).join(", ")}</b>${a.date ? ` · ${etiquetteJour(a.date)}` : ""}</small></span>
        <span class="tc-fleche" aria-hidden="true">→</span></a></li>`;
  };
}
// Le résumé de la liste fermée : les vignettes empilées, « 3 news te concernent », puis les outils touchés.
function resumeConcerne(liste, mes) {
  const vign = liste.slice(0, 3).map((a) => {
    const ds = DESSOUS[a.id] || a.dessous || {};
    const img = ds.img || a.img || "";
    const pos = ds.img && ds.fx != null ? `;background-position:${Number(ds.fx) || 50}% ${Number(ds.fy) || 50}%` : "";
    return `<span class="tc-pile-v"${img ? ` style="background-image:url('${img}')${pos}"` : ""}></span>`;
  }).join("");
  const outils = [...new Set(liste.flatMap((a) => outilsTouches(a, mes)))].map((x) => NOM_OUTIL[x]);
  return `<span class="tc-pile" aria-hidden="true">${vign}</span>
    <span class="tc-resume"><span class="tc-resume-h"><b>${liste.length} news</b> ${liste.length > 1 ? "te concernent" : "te concerne"}</span>
    <small>${outils.slice(0, 3).join(" · ")}${outils.length > 3 ? " · …" : ""} — cette semaine</small></span>`;
}
function poserConcerne() {
  if (typeof document === "undefined") return;
  const mes = mesOutils();
  document.querySelectorAll(".tc-pill[data-auto], .tc-compteur").forEach((n) => n.remove());
  const idDe = (href) => (href || "").replace(/^#article-/, "");
  if (mes && mes.length) {
    document.querySelectorAll("a.photo-card").forEach((c) => {
      const t = outilsTouches(ARTICLES[idDe(c.getAttribute("href"))], mes);
      const tag = c.querySelector(".pc-body .pc-tag");
      if (t.length && tag) tag.insertAdjacentHTML("beforebegin", pastilleConcerne(t, true));
    });
    document.querySelectorAll(".une-hero").forEach((h) => {
      const lien = h.querySelector("a.read"), flag = h.querySelector(".une-hero-text > .flag");
      const t = lien ? outilsTouches(ARTICLES[idDe(lien.getAttribute("href"))], mes) : [];
      if (t.length && flag) flag.insertAdjacentHTML("afterend", pastilleConcerne(t, true));
    });
  }
  // Le compteur, sous « L'essentiel en 2 min » (À la une, Tous connectés).
  const liste = mes && mes.length ? concerneSemaine(mes) : [];
  document.querySelectorAll("#view-une .caption, #view-vies .caption").forEach((cap) => {
    let html;
    if (!mes) html = `<button type="button" class="tc-compteur tc-invite" data-outils-ouvrir><i aria-hidden="true"></i><span>Dis-nous ce que tu utilises : on te signalera les news qui te concernent.</span><b>Choisir →</b></button>`;
    else if (!mes.length) return;
    else if (!liste.length) html = `<div class="tc-compteur"><i aria-hidden="true"></i><span>Aucune news ne touche tes outils cette semaine.</span><a href="#profil">Mes outils</a></div>`;
    else html = `<details class="tc-compteur tc-liste"><summary>${resumeConcerne(liste, mes)}<b class="tc-voir">Voir</b></summary>
        <ul>${liste.map(ligneConcerne(mes)).join("")}</ul>
        <a class="tc-modifier" href="#profil">Modifier mes outils</a></details>`;
    cap.insertAdjacentHTML("beforeend", html);
  });
}
if (typeof document !== "undefined") {
  frais("concerne.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    CONCERNE = (d && d.articles) || {};
    document.dispatchEvent(new CustomEvent("iris-outils"));
  });
}
if (typeof document !== "undefined") document.addEventListener("iris-outils", () => {
  poserConcerne();
  const id = (location.hash.match(/^#article-(.+)$/) || [])[1];
  if (id && ARTICLES[id]) renderArticle(id);
});

// Les cartes à glisser
function ouvrirCartesOutils() {
  if (typeof document === "undefined" || document.querySelector(".oc")) return;
  const avant = mesOutils() || [];
  const oui = [];
  let i = 0;
  const retour = document.activeElement;
  const d = document.createElement("div");
  d.className = "oc";
  d.setAttribute("role", "dialog");
  d.setAttribute("aria-modal", "true");
  d.setAttribute("aria-labelledby", "oc-titre");
  document.body.appendChild(d);
  document.documentElement.classList.add("oc-ouvert");
  const fermer = () => {
    d.remove();
    document.documentElement.classList.remove("oc-ouvert");
    document.removeEventListener("keydown", clavier);
    if (retour && retour.focus) retour.focus();
  };
  const carteHtml = (o, rang) => `<div class="oc-carte${rang ? " oc-d" + rang : ""}" data-id="${o.id}"${rang ? ' aria-hidden="true"' : ""}>
      <span class="oc-soleil" aria-hidden="true"></span>
      <span class="oc-tampon oc-oui" aria-hidden="true">Oui</span><span class="oc-tampon oc-non" aria-hidden="true">Non</span>
      <span class="oc-cat oc-cat-${o.cat}">${OUTILS_CATS[o.cat]}</span>
      <span class="oc-nom">${o.nom}</span><span class="oc-q">Tu l'utilises ?</span></div>`;
  function rendre() {
    if (i >= OUTILS.length) return fin();
    const pile = OUTILS.slice(i, i + 3).map((o, k) => carteHtml(o, k)).reverse().join("");
    d.innerHTML = `<div class="oc-haut"><span class="oc-logo">IRIS</span><button type="button" class="oc-tard" data-oc-tard>Plus tard</button></div>
      <h2 class="oc-titre" id="oc-titre">Et toi, tu dépends<br><mark>de quoi&nbsp;?</mark></h2>
      <p class="oc-aide">Glisse à droite si tu l'utilises, à gauche sinon.</p>
      <div class="oc-barre" aria-hidden="true">${OUTILS.map((o, k) => `<i class="${k < i ? "ok" : ""}"></i>`).join("")}</div>
      <p class="sr-only" aria-live="polite">Carte ${i + 1} sur ${OUTILS.length} : ${OUTILS[i].nom}.</p>
      <div class="oc-pile">${pile}</div>
      <div class="oc-boutons"><button type="button" class="oc-b oc-b-non" data-oc="non" aria-label="Non, je ne l'utilise pas">✕</button><button type="button" class="oc-b oc-b-oui" data-oc="oui" aria-label="Oui, je l'utilise">✓</button></div>
      <div class="oc-legende" aria-hidden="true"><span>Non</span><span>Oui</span></div>`;
    brancherGlisse(d.querySelector(".oc-carte:not([aria-hidden])"));
  }
  function decider(choix) {
    const c = d.querySelector(".oc-carte:not([aria-hidden])");
    if (!c || c.dataset.parti) return;
    c.dataset.parti = "1";
    if (choix === "oui") oui.push(OUTILS[i].id);
    c.classList.add(choix === "oui" ? "va-oui" : "va-non");
    c.style.transform = `translateX(${choix === "oui" ? 140 : -140}%) rotate(${choix === "oui" ? 18 : -18}deg)`;
    setTimeout(() => { i += 1; rendre(); }, 230);
  }
  function brancherGlisse(c) {
    if (!c) return;
    let x0 = null, dx = 0;
    c.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; c.setPointerCapture(e.pointerId); c.classList.add("tient"); });
    c.addEventListener("pointermove", (e) => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      c.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      c.classList.toggle("va-oui", dx > 30);
      c.classList.toggle("va-non", dx < -30);
    });
    const lacher = () => {
      if (x0 === null) return;
      x0 = null; c.classList.remove("tient");
      if (Math.abs(dx) > 90) return decider(dx > 0 ? "oui" : "non");
      c.style.transform = ""; c.classList.remove("va-oui", "va-non");
    };
    c.addEventListener("pointerup", lacher);
    c.addEventListener("pointercancel", lacher);
  }
  function fin() {
    garderOutils(oui);
    d.innerHTML = `<div class="oc-haut"><span class="oc-logo">IRIS</span></div>
      <div class="oc-fin">
        <h2 class="oc-titre" id="oc-titre">${oui.length ? `C'est noté,<br><mark>${oui.length} outil${oui.length > 1 ? "s" : ""}</mark>` : "C'est noté"}</h2>
        <p class="oc-texte">${oui.length ? "On te signalera les news qui les touchent. Tu recevras toujours toutes les news." : "Aucun outil choisi : tu recevras toutes les news, sans étiquette."}</p>
        ${oui.length ? `<div class="oc-choix">${oui.map((x) => `<span>${NOM_OUTIL[x]}</span>`).join("")}</div>` : ""}
        <p class="oc-aide">Tes choix restent dans ton téléphone. Tu peux les changer à tout moment dans Compte.</p>
        <button type="button" class="oc-go" data-oc-fin>Voir mes news</button>
        <button type="button" class="oc-revoir" data-oc-revoir>Revoir les cartes</button>
      </div>`;
    d.querySelector("[data-oc-fin]").focus();
  }
  function clavier(e) {
    if (e.key === "Escape") { e.preventDefault(); plusTard(); }
    else if (i < OUTILS.length && e.key === "ArrowRight") decider("oui");
    else if (i < OUTILS.length && e.key === "ArrowLeft") decider("non");
  }
  function plusTard() {
    if (i < OUTILS.length) {
      try { localStorage.setItem("iris-outils-plus-tard", new Date().toISOString().slice(0, 10)); } catch (e) { /* rien */ }
    }
    fermer();
  }
  d.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.oc) decider(b.dataset.oc);
    else if (b.hasAttribute("data-oc-tard")) plusTard();
    else if (b.hasAttribute("data-oc-fin")) fermer();
    else if (b.hasAttribute("data-oc-revoir")) { oui.length = 0; i = 0; rendre(); d.querySelector("[data-oc=oui]").focus(); }
  });
  document.addEventListener("keydown", clavier);
  rendre();
  if (avant.length) d.querySelector(".oc-aide").textContent = `Tu avais choisi : ${avant.map((x) => NOM_OUTIL[x]).join(", ")}. Glisse à nouveau chaque carte.`;
  d.querySelector("[data-oc=oui]").focus();
}
if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-outils-ouvrir]");
    if (!b) return;
    e.preventDefault();
    ouvrirCartesOutils();
  });
  // Proposées une seule fois d'elles-mêmes : à la première visite d'À la une ou de Tous connectés,
  // jamais par-dessus un article (une notification ouvre l'article, pas les cartes).
  setTimeout(() => {
    let tard = null;
    try { tard = localStorage.getItem("iris-outils-plus-tard"); } catch (e) { return; }
    if (mesOutils() !== null || tard || !/^(#(une|vies)?)?$/.test(location.hash)) return;
    if (document.querySelector('[role="dialog"]:not([hidden]), dialog[open]')) return;
    ouvrirCartesOutils();
  }, 2500);
}

/* ---------- Même hauteur de une pour toutes les éditions ----------
   L'illustration est cadrée en « cover » : à hauteur égale, elle est identique d'un jour à l'autre. */
function equalizeHeroes() {
  const heroes = [...document.querySelectorAll("#view-une .day .une-hero")];
  if (!heroes.length || window.matchMedia("(max-width: 720px)").matches) { heroes.forEach((h) => (h.style.minHeight = "")); return; }
  const days = [...document.querySelectorAll("#view-une .day")];
  const view = document.getElementById("view-une");
  const wasActive = view.classList.contains("active");
  const state = days.map((d) => d.hidden);
  view.style.cssText = wasActive ? "" : "display:block;visibility:hidden;position:absolute;left:-9999px;width:" + document.querySelector("main").clientWidth + "px";
  days.forEach((d) => { d.hidden = false; });
  heroes.forEach((h) => (h.style.minHeight = ""));
  const max = Math.max(...heroes.map((h) => h.getBoundingClientRect().height));
  heroes.forEach((h) => (h.style.minHeight = max + "px"));
  days.forEach((d, i) => { d.hidden = state[i]; });
  view.style.cssText = "";
}
window.addEventListener("resize", equalizeHeroes);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(equalizeHeroes);
equalizeHeroes();

/* ---------- Édition du jour (sélecteur Jeu. / Ven.) ---------- */
(function daySwitch() {
  const sw = document.querySelector(".day-switch");
  if (!sw) return;
  sw.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    sw.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    document.querySelectorAll(".day").forEach((d) => (d.hidden = d.dataset.day !== b.dataset.day));
  });
})();

/* ---------- Écran de relecture (réservé à la rédaction) ----------
   Accessible par /#relecture, sans lien dans la navigation. */
function renderRelecture() {
  const el = document.getElementById("relecture");
  if (!el) return;
  const rows = Object.entries(ARTICLES).filter(([, a]) => a.impact && a.impact.confidence).map(([id, a]) => {
    const c = a.impact.confidence;
    const crit = c.level === "non" ? "Aucune anomalie dans la fenêtre"
      : [["lieu", "Lieu"], ["moment", "Moment"], ["symptome", "Symptôme"], ["officiel", "Officiel"]].map(([k, t]) => `${c[k] ? "✓" : "○"} ${t}`).join(" · ");
    const titre = a.title.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return `<tr data-id="${id}">
      <td><a href="#article-${id}">${titre}</a></td>
      <td><span class="rtag rtag-${c.level}">${TAG_LABELS[c.level]}</span></td>
      <td class="muted small">${crit}</td>
      <td class="small">${a.impact.status}</td>
      <td class="rdecision"><button class="btn btn-yellow btn-sm" data-dec="publier">Publier</button><button class="btn btn-outline btn-sm" data-dec="retenir">Ne pas publier</button></td>
    </tr>`;
  }).join("");
  el.innerHTML = `<table class="sla rtable"><thead><tr><th>Article</th><th>Tag</th><th>Critères</th><th>Texte proposé</th><th>Décision</th></tr></thead><tbody>${rows}</tbody></table>`;
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dec]");
    if (!b) return;
    const td = b.closest("td");
    td.innerHTML = b.dataset.dec === "publier" ? `<span class="rdone ok">✓ Publié</span>` : `<span class="rdone">Retenu, non publié</span>`;
  });
}
renderRelecture();

/* ---------- Les articles les plus lus (encart latéral) ---------- */
const MOST_READ = {
  pro: ["ovh", "maj", "cloudflare"],
  public: ["blackout", "labubu"],
};
document.querySelectorAll("[data-most-read]").forEach((el) => {
  const ids = MOST_READ[el.dataset.mostRead] || [];
  el.innerHTML = `<p class="mr-title">Les articles les plus <span class="nowrap">lus<i class="mr-dot" aria-hidden="true"></i></span></p><ol class="mr-list">${ids.filter((id) => ARTICLES[id]).map((id) => {
    const a = ARTICLES[id];
    const t = a.title.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    return `<li><a href="#article-${id}"><span class="mr-tag">${a.tag}</span><span class="mr-t">${t}</span><span class="mr-time">${a.time} de lecture</span></a></li>`;
  }).join("")}</ol>`;
});

/* ---------- Le Détour : sélection d'articles d'autres médias ---------- */
const EXTERNAL = [   // novembre 2026 au plus tôt : pas d'actualités trop anciennes dans le Détour
  { source: "The Register", cat: "Cloud", theme: "cloud", img: "cloud", date: "2026-11-21", title: "AWS aussi est tombé en panne. Pourquoi personne n'en a parlé (en anglais)", why: "Une panne chez le géant du cloud, passée presque inaperçue.", url: "https://www.theregister.com/columnists/2026/11/21/aws-got-hit-by-an-outage-too-heres-why-you-didnt-hear-about-it/5311511" },
  { source: "Ars Technica", cat: "Réseau", theme: "reseau", img: "reseau", date: "2026-11-20", title: "Tous les vols arrêtés aux États-Unis : la cause bientôt connue (en anglais)", why: "Un ancien de l'aviation civile américaine explique comment moderniser un réseau vieux de plusieurs décennies sans tout clouer au sol.", url: "https://arstechnica.com/gadgets/2026/11/how-faa-can-modernize-us-national-airspace-system-without-emergency-ground-stops/" },
  { source: "Le Monde", cat: "Cybersécurité", theme: "cybersecurite", img: "cyber", date: "2026-11-19", title: "Cybersécurité : « il y a urgence pour la résilience de la nation » (payant ?)", why: "Après le vote de la loi, 20 000 entreprises et entités publiques auront deux ans pour appliquer leurs nouvelles obligations.", url: "https://www.lemonde.fr/pixels/article/2026/11/19/anne-le-henanff-en-matiere-de-cybersecurite-il-y-a-urgence-pour-la-resilience-de-la-nation_6813364_4408996.html" },
  { source: "Next", cat: "Cloud et datacenters", theme: "cloud", img: "cloud", date: "2026-11-19", title: "Datacenters : après la course à l'énergie, la bataille de l'acceptabilité", why: "Les opérateurs de datacenters ont un nouveau mot d'ordre : se faire accepter, par le public comme par les autorités.", url: "https://next.ink/268399/les-datacenters-face-au-mur-de-lacceptabilite/" },
  { source: "Next", cat: "Réseau", theme: "reseau", img: "reseau", date: "2026-11-18", title: "Fibre optique : après le déploiement, le déchirement", why: "Qui paiera l'entretien des réseaux de fibre construits par les collectivités ? Le bras de fer est lancé.", url: "https://next.ink/268128/fibre-optique-apres-le-deploiement-le-dechirement/" },
  { source: "404 Media", cat: "Logiciel", theme: "logiciel", img: "logiciel", date: "2026-11-17", title: "« BREAKING: Everything » : quand tout repose sur la même pièce (en anglais)", why: "La célèbre tour de logiciels qui tient sur une seule brique, appliquée à tout le reste.", url: "https://www.404media.co/breaking-everything/" },
];
// Le Détour reste frais tout seul : 30 jours au plus, 9 liens au plus, le plus récent en grand,
// badge « Nouveau » pendant 3 jours. Rien d'avant novembre 2026.
function renderExternal() {
  const el = document.getElementById("ext-grid");
  if (!el) return;
  const jour = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const limite = jour(30) > "2026-11-01" ? jour(30) : "2026-11-01";
  const liens = EXTERNAL.filter((x) => (x.date || "") >= limite)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.publie_le || "").localeCompare(String(a.publie_le || "")))
    .slice(0, 9);
  const quand = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const carteExt = (x, i) => `<a class="ext-card${i === 0 ? " ext-vedette" : ""}" href="${x.url}" target="_blank" rel="noopener">
      <div class="ext-img" style="background-image:url('assets/photos/${x.img}.jpg')"></div>
      <div class="ext-body"><span class="ext-src">${x.source} ↗${x.date > jour(3) ? ' <b class="ext-new">Nouveau</b>' : ""}</span><span class="pc-tag">${x.cat} · ${quand(x.date)}</span><h3>${x.title}</h3><p>${x.why}</p></div>
    </a>`;
  // Le plus récent en grand, les autres en carrousel (comme À la une et Tous connectés).
  el.innerHTML = (liens[0] ? carteExt(liens[0], 0) : "") + (liens.length > 1 ? `<div class="cards3 ext-rangee">${liens.slice(1).map((x, i) => carteExt(x, i + 1)).join("")}</div>` : "");
  if (typeof carrousels === "function") carrousels();
}
renderExternal();

/* ---------- Type de compte (démo) ----------
   Standard : pas de données fournisseurs, donc aucune affirmation « chez vous ».
   Pro : Ma Météo activée, le lecteur voit l'impact chez lui. */
function setPlan(plan) {
  document.body.dataset.plan = plan;
  document.querySelectorAll("[data-set-plan]").forEach((b) => b.classList.toggle("on", b.dataset.setPlan === plan && b.closest(".plan-switch")));
  document.querySelectorAll("[data-offre-nom]").forEach((n) => { n.textContent = { standard: "Standard", plus: "Membre", premium: "Pro" }[plan] || plan; });
  try { localStorage.setItem("iris-plan", plan); } catch (e) {}
}
// « Mon offre » : un menu qui s'ouvre sous le bouton (version démo, en attendant le vrai abonnement).
(function menuOffre() {
  const bouton = document.querySelector("[data-offre]"), menu = document.getElementById("offre-menu");
  if (!bouton || !menu) return;
  const fermer = () => { menu.hidden = true; bouton.setAttribute("aria-expanded", "false"); };
  bouton.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; bouton.setAttribute("aria-expanded", String(!menu.hidden)); });
  menu.addEventListener("click", (e) => { if (e.target.closest("[data-set-plan]")) fermer(); });
  document.addEventListener("click", (e) => { if (!menu.hidden && !e.target.closest(".offre")) fermer(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { fermer(); bouton.focus(); } });
})();
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-set-plan]");
  if (b) setPlan(b.dataset.setPlan);
});
let savedPlan = "standard";
try { savedPlan = localStorage.getItem("iris-plan") || "standard"; } catch (e) {}
setPlan(savedPlan);

/* ---------- Navigation par onglets (hash) ---------- */
// « Sur qui compter ? » est retiré du site le 8/12/2026 (choix de la rédaction). Données et code restent :
// pour le remettre, passer COMPARATEUR_ACTIF à true (le lien du menu et la page reviennent).
const COMPARATEUR_ACTIF = false;
const VIEWS = ["relecture", "une", "vies", "plus", "pluslecture", "passe", "fournisseurs", "ligue", ...(COMPARATEUR_ACTIF ? ["comparateur"] : []), "meteo", "alertes", "indicateurs", "detour", "rapports", "talk", "profil", "methode", "aide", "mentions"];
// Les trois familles d'Iris (et le compte) : sert au menu du téléphone, qui ne montre que la famille ouverte.
const FAMILLES = { une: "informe", vies: "informe", detour: "informe", plus: "raconte", passe: "raconte", bilan: "anticipe", fournisseurs: "raconte", ligue: "raconte", comparateur: "raconte",
  meteo: "anticipe", alertes: "anticipe", indicateurs: "anticipe", rapports: "anticipe", talk: "anticipe",
  profil: "compte", methode: "compte", aide: "compte" };
// Compte une lecture d'article pour le tableau de pilotage (une fois par article et par visite, sans rien
// savoir du lecteur). Rien n'est compté pour les pages de pilotage ou les rubriques.
function compterLecture(hash) {
  if (!/^(article-|plus-etsi-|plus-meteo|passe-)/.test(hash)) return;
  try { if (sessionStorage.getItem("lu:" + hash)) return; sessionStorage.setItem("lu:" + hash, "1"); } catch (e) { /* navigation privée */ }
  setTimeout(() => {
    const h = document.querySelector(".view.active h1, .view.active h2");
    const id = hash === "plus-meteo" ? "plus-meteo-" + (((window.PLUS || {}).meteo_semaine || [{}])[0].id || "") : hash;
    const corps = JSON.stringify({ id, titre: h ? h.textContent : "" });
    try { navigator.sendBeacon("/api/vue", new Blob([corps], { type: "application/json" })); } catch (e) { /* pas grave */ }
  }, 1500);
}

function show(hash) {
  if (hash.startsWith("article-") && redirigerArticle()) return;
  compterLecture(hash);
  let view = hash, tab = hash;
  if (hash.startsWith("article-") && renderArticle(hash.slice(8))) {
    view = "article";
    const aud = ARTICLES[hash.slice(8)].audience;
    tab = aud === "public" ? "vies" : aud === "detour" ? "detour" : "une";
  }
  else if (hash.startsWith("plus-")) { view = "pluslecture"; tab = hash.startsWith("plus-meteo") ? "bilan" : "plus"; plusLecture(hash.slice(5)); }
  else if (hash === "passe" || hash.startsWith("passe-")) { view = tab = "passe"; passeAfficher(hash.slice(6)); }
  else if (hash.startsWith("detour-")) { view = tab = "detour"; }   // #detour-selection : depuis une notification
  else if (hash === "ligue" || hash.startsWith("ligue-")) { view = tab = "fournisseurs"; }   // Le Mercato de l'IA : une seule page, la Ligue IA en dessous
  else if (hash.startsWith("fournisseurs-")) { view = tab = "fournisseurs"; }               // une annonce de Côté fournisseurs (notification)
  else if (!VIEWS.includes(hash)) { view = tab = "une"; }
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.dataset.view === view));
  document.querySelectorAll(".tabs a").forEach((a) => {
    a.classList.toggle("active", a.dataset.view === tab);
    if (a.dataset.view === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const famille = FAMILLES[tab] || "informe";
  document.body.dataset.famille = famille;
  document.querySelectorAll("[data-barre]").forEach((b) => {
    if (b.dataset.barre === famille) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  const t = document.querySelector(`.tabs a[data-view="${tab}"]`);
  if (t && window.matchMedia("(max-width: 1099px)").matches) t.scrollIntoView({ block: "nearest", inline: "center" });
  poserFilAuto(view, hash);
  window.scrollTo(0, 0);
  if (hash.startsWith("detour-")) allerALaSelection();
  if (tab === "fournisseurs") mcOnglet(hash.startsWith("ligue") ? "lg" : "cf");
  if (hash === "ligue-transferts") allerALaLigne("#lg-vue", ".lg-onglets", "journees");
  else if (hash.startsWith("ligue-")) allerALaLigne("#lg-vue", `li.mx[data-mx="${hash.slice(6)}"]`, "journees");
  if (hash.startsWith("fournisseurs-")) allerALaLigne("#cf-vue", `[data-cf="${hash.slice(13)}"]`);
}
// Depuis une notification ou la barre du mercato : on descend jusqu'à la ligne qui en parle et on la fait briller.
// Le contenu arrive après coup (mercato.json, fournisseurs.json) : on réessaie pendant 5 secondes.
function allerALaLigne(zone, cible, onglet, essai = 0) {
  const z = document.querySelector(zone);
  if (onglet) {
    const b = z && z.querySelector(`.lg-onglets [data-onglet="${onglet}"]`);
    if (b && b.getAttribute("aria-selected") !== "true") {
      const lg = b.closest(".lg");
      lg.querySelectorAll(".lg-onglets [data-onglet]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      lg.querySelectorAll("[data-panneau]").forEach((p) => { p.hidden = p.dataset.panneau !== onglet; });
    }
  }
  let toutes = [];
  try { toutes = z ? [...z.querySelectorAll(cible)] : []; } catch (e) { return; }
  if (!toutes.length) { if (essai < 20) setTimeout(() => allerALaLigne(zone, cible, onglet, essai + 1), 250); return; }
  // Réservée aux membres et le lecteur ne l'est pas : on s'arrête sur l'encart qui l'explique.
  const visible = (n) => n && n.offsetParent !== null;
  const el = toutes.find(visible) || [...z.querySelectorAll('[data-acces="sans-plus"]')].find(visible) || z;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.remove("iris-eclat"); void el.offsetWidth; el.classList.add("iris-eclat");
}
// 30/12/2026 : la même façon de revenir en arrière sur toutes les pages (choix d'Emmanuelle) : la pastille
// « ← À la une › <la page> ». Les articles, scénarios, épisodes et le bilan ont déjà la leur (avec leur rubrique).
const NOMS_PAGES = { vies: "Tous connectés", detour: "Le Détour", plus: "Un scénario à explorer", passe: "Une histoire à écouter",
  fournisseurs: "Le Mercato de l'IA", comparateur: "Sur qui compter ?", meteo: "Ma Météo", alertes: "Alertes",
  indicateurs: "Indicateurs", rapports: "Rapports", talk: "Talk to my IRIS data", profil: "Mon compte",
  methode: "Comment on travaille", aide: "Aide & contact", mentions: "Mentions légales" };
function poserFilAuto(view, hash) {
  document.querySelectorAll(".fil-auto").forEach((f) => { if (!(view === "passe" && f.closest("#view-passe"))) f.remove(); });
  const nom = NOMS_PAGES[view];
  if (!nom || view === "passe") return;   // la page des histoires pose sa pastille elle-même (liste ou épisode)
  const v = document.querySelector(`.view[data-view="${view}"]`);
  if (v) v.insertAdjacentHTML("afterbegin", `<nav class="fil-ariane fil-auto" aria-label="Fil d'Ariane"><a href="#une">← À la une</a><span>›</span>${nom}</nav>`);
}
// Le Mercato de l'IA : deux onglets sur la même page crème (#fournisseurs et #ligue).
function mcOnglet(o) {
  const page = document.querySelector(".mc-une");
  if (!page) return;
  page.dataset.mcVue = o;
  page.querySelectorAll("[data-mc-onglet]").forEach((a) => a.setAttribute("aria-selected", String(a.dataset.mcOnglet === o)));
}
// Depuis une notification du Détour : on descend jusqu'à la sélection et on fait briller la dernière lecture.
function allerALaSelection(essai = 0) {
  const carte = document.querySelector("#ext-grid .ext-card");
  if (!carte) { if (essai < 20) setTimeout(() => allerALaSelection(essai + 1), 250); return; }
  const titre = document.querySelector("#view-detour .ext-grid")?.previousElementSibling || carte;
  titre.scrollIntoView({ behavior: "smooth", block: "start" });
  carte.classList.remove("ext-eclat"); void carte.offsetWidth; carte.classList.add("ext-eclat");
}
window.addEventListener("hashchange", () => show(location.hash.slice(1)));

/* ---------- Les cartes en carrousel (toutes les rangées .cards3) ----------
   On fait défiler au doigt, au pavé tactile, ou avec les flèches (ordinateur). Les flèches se cachent au bout. */
function carrousels() {
  document.querySelectorAll(".cards3").forEach((rangee) => {
    if (rangee.closest(".carrousel")) return;
    const boite = document.createElement("div");
    boite.className = "carrousel";
    rangee.parentNode.insertBefore(boite, rangee);
    boite.appendChild(rangee);
    const fleche = (sens, label) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `carrousel-btn carrousel-${sens}`; b.setAttribute("aria-label", label);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (sens === "prec" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7") + '"/></svg>';
      b.addEventListener("click", () => rangee.scrollBy({ left: (sens === "prec" ? -1 : 1) * rangee.clientWidth * 0.9, behavior: "smooth" }));
      boite.appendChild(b);
      return b;
    };
    const prec = fleche("prec", "Cartes précédentes"), suiv = fleche("suiv", "Cartes suivantes");
    const maj = () => {
      prec.hidden = rangee.scrollLeft < 8;
      suiv.hidden = rangee.scrollLeft + rangee.clientWidth >= rangee.scrollWidth - 8;
    };
    rangee.addEventListener("scroll", maj, { passive: true });
    window.addEventListener("resize", maj);
    // Des cartes ajoutées au début (articles publiés) : on revient à la première.
    new MutationObserver(() => { rangee.scrollLeft = 0; maj(); }).observe(rangee, { childList: true });
    setTimeout(maj, 50);
  });
}
carrousels();

/* ---------- Date du jour : « Édition du samedi 28 novembre » dans l'en-tête ---------- */
document.querySelectorAll("[data-edition]").forEach((el) => {
  const t = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  el.textContent = "Édition du " + t;
});

/* ---------- Le récap par e-mail (caché tant que le formulaire Brevo n'est pas collé) et le contact ---------- */
// L'adresse de contact affichée dans « Aide & contact » ; vide : la ligne reste cachée.
const CONTACT = "";
(function () {
  const recap = document.querySelector("[data-recap]");
  if (recap && recap.querySelector("[data-recap-formulaire] *")) recap.hidden = false;
  const contact = document.querySelector("[data-contact]");
  if (contact && CONTACT) {
    const a = contact.querySelector("[data-contact-lien]");
    a.href = "mailto:" + CONTACT; a.textContent = CONTACT; contact.hidden = false;
  }
})();

/* ---------- Mentions légales (#mentions) : iris/mentions.json, rempli par la rédaction, lu en direct ----------
   Un champ vide n'est pas affiché. L'adresse de contact sert aussi à la ligne « Écrivez-nous » d'Aide & contact. */
function rendreMentions(m) {
  m = m || {};
  const e = m.editeur || {}, h = m.hebergeur || {};
  const ligne = (titre, ...valeurs) => {
    const v = valeurs.filter((x) => x && String(x).trim());
    return v.length ? `<section><h3>${titre}</h3>${v.map((x) => `<p>${x}</p>`).join("")}</section>` : "";
  };
  const lien = (u) => (/^https:\/\//.test(u || "") ? `<a href="${htmlSur(u)}" rel="noopener" target="_blank">${htmlSur(u.replace(/^https:\/\//, ""))}</a>` : "");
  const mail = (a) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a || "") ? `<a href="mailto:${htmlSur(a)}">${htmlSur(a)}</a>` : "");
  const t = (x) => (x ? htmlSur(x) : "");
  return `<div class="regles regles-mentions">
    ${ligne("Éditeur", t(e.nom) + (e.forme ? `, ${t(e.forme)}` : ""), t(e.adresse), t(e.immatriculation), e.telephone ? "Téléphone : " + t(e.telephone) : "")}
    ${ligne("Direction de la publication", m.directeur_publication ? "Directrice ou directeur de la publication : " + t(m.directeur_publication) : "", m.responsable_redaction ? "Responsable de la rédaction : " + t(m.responsable_redaction) : "")}
    ${ligne("Contact", mail(m.contact), m.contact ? "Pour une erreur, un droit de réponse ou le signalement d'un contenu, écrivez à la direction de la publication à cette adresse." : "")}
    ${ligne("Hébergement", t(h.nom), t(h.adresse), lien(h.site), h.telephone ? "Téléphone : " + t(h.telephone) : "", t(m.donnees))}
    ${ligne("Enregistrements", m.issn ? "ISSN : " + t(m.issn) : "", m.cppap ? "CPPAP : " + t(m.cppap) : "")}
    ${ligne("Propriété", "Les textes, graphiques et mesures d'IRIS sont protégés. Vous pouvez les citer en nommant IRIS et en mettant un lien vers l'article ; toute autre reprise demande notre accord.", m.credits_photos ? "Photos : " + t(m.credits_photos) : "")}
    ${ligne("Vos données", 'Ce que nous gardons, et ce que nous ne gardons pas : voir <a href="#aide">Aide &amp; contact</a>, « Que sait Iris de moi ? ».')}
    ${ligne("Intelligence artificielle", 'Comment l\'IA est utilisée chez IRIS, et ce que la rédaction vérifie : voir <a href="#methode">Comment on travaille</a>.')}
  </div>`;
}
// Un lien vers une partie de la page en cours (« Tout le détail plus bas ») : on défile, sans changer de vue.
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("[data-ancre]");
  const cible = a && document.getElementById(a.dataset.ancre);
  if (!cible) return;
  ev.preventDefault();
  cible.scrollIntoView({ behavior: "smooth", block: "start" });
});
(function mentions() {
  const zone = document.getElementById("mentions-contenu");
  if (!zone) return;
  frais("mentions.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m) => {
    zone.innerHTML = rendreMentions(m);
    // Le lien du pied de page n'apparaît qu'une fois l'essentiel rempli (éditeur, direction de la publication, contact).
    const complet = !!(m && m.editeur && m.editeur.nom && m.editeur.adresse && m.directeur_publication && m.contact);
    document.querySelectorAll("[data-lien-mentions]").forEach((a) => { a.hidden = !complet; });
    const contact = document.querySelector("[data-contact]");
    if (contact && !CONTACT && m && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.contact || "")) {
      const a = contact.querySelector("[data-contact-lien]");
      a.href = "mailto:" + m.contact; a.textContent = m.contact; contact.hidden = false;
    }
  });
})();

/* ---------- Carte météo ----------
   Projection identique à celle de assets/europe-dots.svg
   (lon -12→32, lat 35→62, 20 px par degré de latitude). */
const MAP = { lon0: -12, lat1: 62, kx: 13.3826, ky: 20, w: 588.83, h: 540 };
const project = (lat, lon) => ({
  x: ((lon - MAP.lon0) * MAP.kx) / MAP.w * 100,
  y: ((MAP.lat1 - lat) * MAP.ky) / MAP.h * 100,
});



/* ---------- Ma Météo : les vraies mesures de la sonde ----------
   donnees/meteo.json, alertes.json, contrats.json et statuts.json sont copiés depuis public/
   à chaque passage de la sonde (Actions → Mesure horaire). Rien n'est inventé ici. */
const METEO_ICONE = { soleil: "sun", eclaircie: "cloudsun", nuage: "fog", orage: "storm", inconnu: "unknown" };
const METEO_MOT = { orage: "Orageux.", nuage: "Nuageux.", eclaircie: "Éclaircies.", soleil: "Ensoleillé.", inconnu: "Pas de mesure." };
const METEO_LIEU = {   // position sur la carte : ville de la région annoncée par le fournisseur
  mistral: { lat: 48.86, lon: 2.35, dx: -22, dy: 14 }, scaleway: { lat: 48.6, lon: 2.6, dx: -20, dy: 30 },
  ovhcloud: { lat: 50.69, lon: 3.17, dx: -21, dy: -8 }, ionos: { lat: 52.52, lon: 13.4, dx: 18, dy: -6 },
};
const pct1 = (v) => (v == null ? "—" : v.toLocaleString("fr-FR", { maximumFractionDigits: v >= 99.9 ? 2 : 1 }) + " %");
const ilYa = (iso) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};
const heureParis = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", timeZone: "Europe/Paris" }).replace(/\s*h?$/, " h");
// Les mesures et les articles ne sont plus copiés dans le site à chaque passage de la sonde (sinon Vercel
// redéploierait 150 fois par jour, au-delà de sa limite) : on les lit à jour sur GitHub, via /d/ (voir vercel.json).
// Repli : la copie du site, si GitHub ne répond pas (ou en local).
function frais(chemin) {
  return fetch("/d/" + chemin + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
    .then((r) => (r.ok ? r : Promise.reject(r)))
    .catch(() => fetch(chemin, { cache: "no-store" }));
}
const lire = (f) => frais("donnees/" + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// Les pannes des 30 derniers jours : chaque alerte « orage » ouvre une panne, la « fin de l'orage » qui suit la ferme.
// Les incidents mesurés avant le début du journal (meteo.json) complètent, sans doublon. Durées : entre deux passages.
function episodesDePanne(alertes, m) {
  const depuis = new Date(Date.now() - 30 * 864e5).toISOString();
  const res = [];
  const parF = {};
  [...(alertes || [])].sort((a, b) => String(a.horodatage).localeCompare(String(b.horodatage))).forEach((a) => {
    const ouvert = parF[a.fournisseur];
    if (a.type === "orage" && !ouvert) parF[a.fournisseur] = { fournisseur: a.fournisseur, debut: a.horodatage };
    if (a.type === "fin_orage" && ouvert) {
      ouvert.fin = a.horodatage;
      ouvert.duree_min = Math.round((new Date(a.horodatage) - new Date(ouvert.debut)) / 60000);
      res.push(ouvert); delete parF[a.fournisseur];
    }
  });
  const maintenant = (m && m.genere_le) || new Date().toISOString();
  Object.values(parF).forEach((o) => res.push({ ...o, en_cours: true, duree_min: Math.round((new Date(maintenant) - new Date(o.debut)) / 60000) }));
  ((m && m.fournisseurs) || []).forEach((f) => (f.incidents_30j || []).forEach((i) => {
    const chevauche = res.some((e) => e.fournisseur === f.id && e.debut <= (i.fin || maintenant) && (e.fin || maintenant) >= i.debut);
    if (!chevauche) res.push({ fournisseur: f.id, debut: i.debut, fin: i.fin, duree_min: i.duree_min, en_cours: i.en_cours });
  }));
  return res.filter((e) => (e.fin || maintenant) >= depuis).sort((a, b) => String(b.debut).localeCompare(String(a.debut)));
}
const nomCourt = (m, id) => ((m && m.fournisseurs) || []).find((f) => f.id === id)?.nom_court || id;
const jourHeure = (iso) => new Date(iso).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", " h ");

Promise.all([lire("meteo.json"), lire("alertes.json"), lire("contrats.json"), lire("statuts.json")]).then(([m, alertes, contrats, statuts]) => {
  const vue = document.getElementById("view-meteo");
  if (!vue) return;
  if (!m || !(m.fournisseurs || []).length) {
    document.getElementById("meteo-date").textContent = "Les mesures ne sont pas encore disponibles. Elles arrivent au prochain passage de la sonde.";
    return;
  }
  IRIS_METEO = m;
  if (location.hash.startsWith("#article-")) show(location.hash.slice(1));
  const F = m.fournisseurs;
  const officiel = (statuts && statuts.fournisseurs) || {};
  const engagement = Object.fromEntries((contrats || []).filter((c) => c.suivi_par_la_sonde).map((c) => [c.id, c.engagement_pct]));

  // En-tête : quand, d'où, et le temps qu'il fait
  const vieux = Date.now() - new Date(m.genere_le) > 2 * 3600e3;
  document.getElementById("meteo-date").innerHTML = `Dernière mesure ${ilYa(m.genere_le)}${vieux ? " <b class=\"c-yellow\">(mesures en retard)</b>" : ""} · depuis ${m.point_de_mesure || "la sonde Iris"}`;
  const ordre = ["orage", "nuage", "eclaircie", "soleil"];
  const pire = ordre.find((e) => F.some((f) => f.etat === e)) || "inconnu";
  document.getElementById("meteo-ciel").setAttribute("href", "#wx-" + METEO_ICONE[pire]);
  document.getElementById("meteo-mot").textContent = METEO_MOT[pire];
  document.getElementById("meteo-phrase").innerHTML = m.phrase + (pire === "orage" ? ' <a href="#alertes">Voir l\'alerte →</a>' : "");
  document.getElementById("meteo-nb").textContent = `${F.length} surveillés · OpenAI, Anthropic, Google bientôt`;   // repris du bandeau « la sonde » d'À la une (retiré le 30/12/2026)
  if (m.historique_depuis) document.getElementById("meteo-depuis").textContent = "mesures depuis le " + new Date(m.historique_depuis + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  if (m.methode) document.getElementById("meteo-methode").textContent = "Méthode : " + m.methode;

  // Carte
  const carte = document.getElementById("meteo-map");
  const NS = "http://www.w3.org/2000/svg";
  const traits = document.createElementNS(NS, "svg");
  traits.setAttribute("class", "wx-line"); traits.setAttribute("viewBox", "0 0 100 100"); traits.setAttribute("preserveAspectRatio", "none");
  carte.appendChild(traits);
  const detail = (f) => {
    if (f.etat === "inconnu") return "Pas de mesure récente";
    const t = f.ttft_ms ? ` · ${f.ttft_ms.toLocaleString("fr-FR")} ms` : "";
    const off = officiel[f.id] && officiel[f.id].etat_officiel;
    return f.libelle + t + (f.etat === "orage" && off ? ` · page officielle : « ${off} »` : "");
  };
  F.forEach((f) => {
    const lieu = METEO_LIEU[f.id];
    if (!lieu) return;
    const { x, y } = project(lieu.lat, lieu.lon);
    const ic = METEO_ICONE[f.etat] || "unknown";
    const pin = document.createElement("span");
    pin.className = `pin s-${ic}`; pin.style.left = `${x}%`; pin.style.top = `${y}%`; pin.title = f.nom;
    carte.appendChild(pin);
    const l = document.createElementNS(NS, "line");
    l.setAttribute("x1", x); l.setAttribute("y1", y); l.setAttribute("x2", x + lieu.dx); l.setAttribute("y2", y + lieu.dy);
    l.setAttribute("vector-effect", "non-scaling-stroke");
    traits.appendChild(l);
    const c = document.createElement("div");
    c.className = `wx-card${f.etat === "orage" ? " storm" : ""}`;
    c.style.left = `${x + lieu.dx}%`; c.style.top = `${y + lieu.dy}%`;
    c.innerHTML = `<svg class="wx"><use href="#wx-${ic}"/></svg><div><b>${f.nom_court || f.nom}</b><span>${detail(f)}</span></div>`;
    carte.appendChild(c);
  });
  const liste = document.createElement("ul");
  liste.className = "wx-list";
  liste.innerHTML = F.map((f) => `<li class="${f.etat === "orage" ? "storm" : ""}"><svg class="wx"><use href="#wx-${METEO_ICONE[f.etat] || "unknown"}"/></svg><b>${f.nom_court || f.nom}</b><span>${detail(f)}</span></li>`).join("");
  carte.after(liste);

  // Ces dernières heures (mesures puis prévision)
  // les colonnes sont alignées sur l'heure : un fournisseur sans point à une heure donnée affiche « pas de mesure »
  const cle = (iso) => new Date(iso).toISOString().slice(0, 13);
  const heures = {};
  F.forEach((f) => (f.chronologie || []).forEach((p) => { if (!heures[cle(p.heure)] || p.nature === "mesure") heures[cle(p.heure)] = p; }));
  const colonnes = Object.keys(heures).sort();
  const cellule = (p) => p
    ? `<td class="${p.nature === "prevision" ? "prev" : ""}" title="${p.nature === "prevision" ? "Prévision : " + (p.certitude || "") : (p.ttft_ms ? p.ttft_ms + " ms" : "pas de mesure")}"><svg class="wx"><use href="#wx-${METEO_ICONE[p.etat] || "unknown"}"/></svg></td>`
    : `<td title="pas de mesure"><svg class="wx"><use href="#wx-unknown"/></svg></td>`;
  document.getElementById("meteo-heures").innerHTML = `<table><thead><tr><th></th>${colonnes.map((k) => `<th class="${heures[k].nature === "prevision" ? "prev" : ""}">${heureParis(heures[k].heure)}</th>`).join("")}</tr></thead><tbody>${
    F.map((f) => {
      const parHeure = {};
      (f.chronologie || []).forEach((p) => { if (!parHeure[cle(p.heure)] || p.nature === "mesure") parHeure[cle(p.heure)] = p; });
      return `<tr><th>${f.nom_court || f.nom}</th>${colonnes.map((k) => cellule(parHeure[k])).join("")}</tr>`;
    }).join("")
  }</tbody></table>`;

  // Les 3 piliers, calculés sur les mesures
  const mesures = F.filter((f) => f.disponibilite && f.disponibilite["7j"] != null);
  const dispo7 = mesures.length ? mesures.reduce((t, f) => t + f.disponibilite["7j"], 0) / mesures.length : null;
  const pannes = episodesDePanne(alertes, m);
  const minutes = pannes.reduce((t, p) => t + (p.duree_min || 0), 0);
  const suivis = F.filter((f) => engagement[f.id] != null && f.disponibilite && f.disponibilite["30j"] != null);
  const tenus = suivis.filter((f) => f.disponibilite["30j"] >= engagement[f.id]);
  const barre = (v) => Math.max(4, Math.min(100, v));
  document.getElementById("meteo-piliers").innerHTML = `
    <li><span class="sc-ico">⚡</span><span class="sc-name">Disponibilité mesurée (7 j)</span><b>${pct1(dispo7)}</b><i style="--w:${barre(((dispo7 || 0) - 90) * 10)}%"></i></li>
    <li><span class="sc-ico">⛈</span><span class="sc-name">Pannes mesurées (30 j)</span><b>${pannes.length ? `${pannes.length} panne${pannes.length > 1 ? "s" : ""} · ${minutes} min` : "aucune"}</b><i style="--w:${barre(pannes.length * 20)}%"></i></li>
    <li><span class="sc-ico">⚖</span><span class="sc-name">Engagements tenus (30 j)</span><b>${tenus.length} / ${suivis.length}</b><i style="--w:${suivis.length ? barre(tenus.length / suivis.length * 100) : 4}%"></i></li>`;

  // Disponibilité mesurée vs engagement
  const MIN = 90, MAX = 100, pos = (v) => Math.max(0, Math.min(100, ((v - MIN) / (MAX - MIN)) * 100));
  const ul = document.getElementById("dispo");
  ul.innerHTML = F.map((f) => {
    const v = f.disponibilite && f.disponibilite["30j"], e = engagement[f.id];
    if (v == null) return `<li><span>${f.nom_court || f.nom}</span><span class="track"></span><b class="muted">—</b></li>`;
    const ko = e != null && v < e;
    return `<li><span>${f.nom_court || f.nom}</span>
      <span class="track" title="${e != null ? "Engagement " + pct1(e) + " · " : ""}mesuré ${pct1(v)}">
        <span class="fill${ko ? " ko" : ""}" style="width:${pos(v)}%"></span>${e != null ? `<span class="tick" style="left:${pos(e)}%"></span>` : ""}
      </span><b>${pct1(v)}</b></li>`;
  }).join("");
  ul.insertAdjacentHTML("afterend", `<p class="dispo-note">Trait blanc = engagement de disponibilité du contrat. Rouge = engagement non tenu sur la période mesurée. Échelle 90 → 100 %.</p>`);

  // Signaux : incidents officiels en cours, puis les dernières alertes de la sonde
  const couleur = { rouge: "red", orange: "yellow", jaune: "yellow", vert: "grey" };
  const signaux = [];
  Object.entries(officiel).forEach(([id, o]) => {
    if (o && o.incident_en_cours) signaux.push({ c: "red", t: `${(F.find((f) => f.id === id) || {}).nom_court || id} : ${o.incident_en_cours.titre || "incident annoncé"}`, h: o.incident_en_cours.debut });
  });
  [...(alertes || [])].sort((a, b) => String(b.horodatage).localeCompare(String(a.horodatage))).slice(0, 5)
    .forEach((a) => signaux.push({ c: couleur[a.niveau] || "grey", t: a.titre, h: a.horodatage }));
  document.getElementById("meteo-signaux").innerHTML = signaux.length
    ? signaux.slice(0, 6).map((x) => `<li><span class="sd sd-${x.c}"></span><span>${x.t}</span><time>${x.h ? ilYa(x.h) : ""}</time></li>`).join("")
    : `<li><span class="sd sd-grey"></span><span>Aucun signal ces derniers jours.</span><time></time></li>`;
});


/* ---------- Alertes, Indicateurs, Rapports : les vraies données de la sonde ---------- */
Promise.all([lire("meteo.json"), lire("alertes.json"), lire("contrats.json"), lire("avoirs.json"), lire("rapports.json"), lire("statuts.json")])
  .then(([m, alertes, contrats, avoirs, rapports, statuts]) => {
    const F = (m && m.fournisseurs) || [];
    const parId = Object.fromEntries(F.map((f) => [f.id, f]));
    const contrat = Object.fromEntries((contrats || []).map((c) => [c.id, c]));
    const pannes = episodesDePanne(alertes, m);

    // --- Demander à Iris : réponses calculées sur les mesures
    const mn = (x) => x.toLocaleString("fr-FR");
    const parFour = {};
    pannes.forEach((p) => (parFour[p.fournisseur] = (parFour[p.fournisseur] || 0) + (p.duree_min || 0)));
    const classement = Object.entries(parFour).sort((a, b) => b[1] - a[1]);
    const moisA = Object.keys(avoirs || {}).sort().pop();
    const dusA = ((avoirs && avoirs[moisA]) || []).filter((l) => l.engagement_tenu === false && l.avoir_pct > 0);
    const rapides = F.filter((f) => f.ttft_ms).sort((a, b) => a.ttft_ms - b.ttft_ms);
    const rappel = " <span class=\"muted\">Mesure externe, à titre indicatif.</span>";
    ANSWERS = [
      classement.length ? `Sur 30 jours, <b>${nomCourt(m, classement[0][0])}</b> cumule <b>${mn(classement[0][1])} minutes</b> de panne mesurées${classement[1] ? `, devant ${classement.slice(1).map(([id, v]) => `${nomCourt(m, id)} (${mn(v)} min)`).join(", ")}` : ""}. Les autres fournisseurs suivis n'ont pas eu de panne.` + rappel : "Aucune panne mesurée sur 30 jours." + rappel,
      dusA.length ? dusA.map((l) => `<b>${nomCourt(m, l.fournisseur)}</b> promet ${pct1(l.engagement_pct)} ; la sonde a mesuré ${pct1(l.disponibilite_pct)} ce mois-ci sur ${l.fenetres_mesurees} créneaux. Avoir possible : <b>${l.avoir_pct} % de la facture</b>, pour les clients payants, avant le ${new Date(l.echeance + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`).join(" ") + " Vérifiez avec votre propre suivi avant de réclamer." + rappel : "Aucun engagement de disponibilité non tenu ce mois-ci, d'après la sonde." + rappel,
      rapides.length ? `En ce moment, <b>${rapides[0].nom_court}</b> répond le plus vite : <b>${mn(rapides[0].ttft_ms)} ms</b> avant le premier mot. ${rapides.slice(1).map((f) => `${f.nom_court} : ${mn(f.ttft_ms)} ms`).join(" · ")}.` + rappel : "Pas de mesure récente de rapidité." + rappel,
    ];

    // --- Badge : fournisseurs en panne ou en vigilance en ce moment
    const actifs = F.filter((f) => f.etat === "orage" || ["orange", "rouge"].includes(f.vigilance));
    const badge = document.getElementById("alertes-badge");
    if (badge && actifs.length) { badge.textContent = actifs.length; badge.hidden = false; }

    // --- Alertes
    const liste = document.getElementById("alertes-liste");
    if (liste) {
      const journal = [...(alertes || [])].sort((a, b) => String(b.horodatage).localeCompare(String(a.horodatage)));
      document.getElementById("alertes-titre").textContent = `Alertes (${journal.length})`;
      const derniere = {};
      journal.forEach((a) => { if (!derniere[a.fournisseur]) derniere[a.fournisseur] = a; });
      const icone = { orage: `<svg class="al-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#FF4A3D"/></svg>`,
        vigilance: `<svg class="al-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L22 20H2z" fill="#FFCC00"/><path d="M12 9v5" stroke="#0A0A0A" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.2" fill="#0A0A0A"/></svg>`,
        fin_orage: `<svg class="al-ico" aria-hidden="true"><use href="#wx-sun"/></svg>` };
      liste.innerHTML = journal.length ? journal.map((a) => {
        const f = parId[a.fournisseur] || {};
        const enCours = derniere[a.fournisseur] === a && (a.type === "orage" ? f.etat === "orage" : a.type === "vigilance" ? ["orange", "rouge"].includes(f.vigilance) : false);
        const cat = { orage: "panne", fin_orage: "retour", vigilance: "lenteur" }[a.type] + (enCours ? " encours" : "");
        const chip = { orage: ["chip-red", "Panne"], vigilance: ["chip-yellow", "Lenteur"], fin_orage: ["chip-grey", "Retour au calme"] }[a.type] || ["", a.type];
        const bouton = a.type === "fin_orage" ? `<a href="#indicateurs" class="btn btn-outline">Voir le calcul d'avoir</a>`
          : `<a href="#meteo" class="btn ${enCours ? "btn-yellow" : "btn-outline"}">${enCours ? "Voir ma météo" : "Voir la météo"}</a>`;
        return `<article class="alert-row${enCours && a.type === "orage" ? " critical" : ""}" data-cat="${cat}">
          ${icone[a.type] || icone.vigilance}
          <div class="al-body">
            <h3>${a.titre}</h3>
            <div class="chips"><span class="chip ${chip[0]}">${chip[1]}</span>${enCours ? '<span class="chip chip-red">En cours</span>' : ""}<span class="chip">${f.nom_court || a.fournisseur}</span><span class="chip">${jourHeure(a.horodatage)}</span></div>
            <p>${a.texte}</p>
          </div>
          <div class="al-side"><time>${ilYa(a.horodatage)}</time>${bouton}</div>
        </article>`;
      }).join("") : `<p class="muted">Aucune alerte : la sonde n'a rien vu d'anormal.</p>`;
    }

    // --- Indicateurs
    const piliers = document.getElementById("indic-piliers");
    if (piliers && F.length) {
      const d30 = F.filter((f) => f.disponibilite && f.disponibilite["30j"] != null);
      const dispo = d30.length ? d30.reduce((t, f) => t + f.disponibilite["30j"], 0) / d30.length : null;
      const minutes = pannes.reduce((t, p) => t + (p.duree_min || 0), 0);
      const officiels = Object.values((statuts && statuts.fournisseurs) || {}).filter((o) => o && o.type === "statuspage").length;
      const dossiers = (rapports && rapports.dossiers) || [], preuves = (rapports && rapports.preuves) || [];
      const mois = Object.keys(avoirs || {}).sort().pop();
      const lignes = (avoirs && avoirs[mois]) || [];
      const dus = lignes.filter((l) => l.engagement_tenu === false && l.avoir_pct > 0);
      const nomMois = mois ? new Date(mois + "-15").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "";
      piliers.innerHTML = `
        <article class="pillar">
          <span class="pl-q">Est-ce que ça tient ?</span><h3>Disponibilité</h3>
          <div class="pl-num">${dispo == null ? "—" : dispo.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}<small>%</small></div>
          <p class="muted small">disponibilité moyenne mesurée de vos ${F.length} fournisseurs (30 j)</p>
          <ul class="kv"><li><span>Pannes mesurées</span><b>${pannes.length}</b></li><li><span>Minutes en panne</span><b>${minutes} min</b></li>
            <li><span>En panne maintenant</span><b class="${F.some((f) => f.etat === "orage") ? "c-yellow" : ""}">${F.filter((f) => f.etat === "orage").map((f) => f.nom_court).join(", ") || "aucun"}</b></li></ul>
        </article>
        <article class="pillar">
          <span class="pl-q">Ai-je les preuves ?</span><h3>Traçabilité</h3>
          <div class="pl-num">${dossiers.length}<small> / ${F.length}</small></div>
          <p class="muted small">fournisseurs avec un dossier de surveillance à jour</p>
          <ul class="kv"><li><span>Fournisseurs mesurés chaque heure</span><b>${F.length} / ${F.length}</b></li>
            <li><span>Pages de statut officielles suivies</span><b>${officiels} / ${F.length}</b></li>
            <li><span>Journées de preuves horodatées</span><b>${preuves.length}</b></li></ul>
        </article>
        <article class="pillar pillar-yellow">
          <span class="pl-q">Qu'est-ce qu'on me doit ?</span><h3>Avoirs</h3>
          <div class="pl-num">${dus.length}<small> avoir${dus.length > 1 ? "s" : ""}</small></div>
          <p class="small">possible${dus.length > 1 ? "s" : ""} en ${nomMois} : engagement de disponibilité non tenu</p>
          <ul class="kv">${dus.map((l) => `<li><span>${nomCourt(m, l.fournisseur)}</span><b>${l.avoir_pct} % de la facture</b></li>`).join("") || "<li><span>Aucun engagement non tenu</span><b>—</b></li>"}
            ${dus.length ? `<li><span>À réclamer avant le</span><b>${new Date(dus[0].echeance + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</b></li>` : ""}</ul>
        </article>`;
      document.getElementById("indic-mois").textContent = nomMois ? "Mois en cours : " + nomMois : "";
      const ecart = (v, e) => (v - e >= 0 ? "+" : "−") + Math.abs(v - e).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " pt";
      document.getElementById("sla-body").innerHTML = lignes.map((l) => {
        const ko = l.engagement_tenu === false;
        return `<tr><td>${nomCourt(m, l.fournisseur)}<br><span class="muted small">${l.service || ""}</span></td><td>${pct1(l.engagement_pct)}</td><td>${pct1(l.disponibilite_pct)}</td>
          <td class="${ko ? "ko" : "ok"}">${ecart(l.disponibilite_pct, l.engagement_pct)}</td>
          <td class="${l.avoir_pct ? "money" : "ok"}">${l.avoir_pct ? l.avoir_pct + " % de la facture" : "—"}</td>
          <td>${l.echeance ? new Date(l.echeance + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—"}</td>
          <td>${l.fenetres_mesurees} fenêtres</td></tr>`;
      }).join("");
      const couverts = [...new Set(lignes.map((l) => (contrat[l.fournisseur] || {}).qui_est_couvert).filter(Boolean))];
      document.getElementById("indic-note").innerHTML = `Calcul indicatif, d'après les barèmes publiés par chaque fournisseur. Une « fenêtre » est un créneau de 5 minutes où la sonde a mesuré le service : plus il y en a, plus le chiffre est solide. Les avoirs ne concernent que les clients payants${couverts.length ? " (" + couverts[0] + ", par exemple)" : ""} : la sonde, elle, mesure en offre gratuite ou anonyme.`;
    }

    // --- Rapports
    const rl = document.getElementById("rapports-liste");
    if (rl) {
      const doc = `<svg class="doc" viewBox="0 0 24 24"><path d="M6 2h9l5 5v15H6z M15 2v5h5 M9 12h8M9 15h8M9 18h5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
      const jourCourt = (iso) => iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
      const items = [];
      ((rapports && rapports.dossiers) || []).forEach((d) => items.push({ cat: "dossier", quand: d.genere_le,
        html: `${doc}<div><h3>Dossier de surveillance — ${d.nom}</h3><p>Disponibilité, pannes, chemin réseau, stabilité du modèle, fournisseurs de repli. Période du ${jourCourt(d.periode && d.periode.debut)} au ${jourCourt(d.periode && d.periode.fin)}.</p></div><span class="chip chip-yellow">DORA · NIS2</span><time>${jourCourt(d.genere_le)}</time><a class="dl" href="/d/${d.fichier}" target="_blank" rel="noopener" aria-label="Ouvrir le dossier">↗</a>` }));
      const mois = Object.keys(avoirs || {}).sort().pop();
      ((avoirs && avoirs[mois]) || []).filter((l) => l.engagement_tenu === false).forEach((l) => items.push({ cat: "avoir", quand: m && m.genere_le,
        html: `${doc}<div><h3>Calcul d'avoir — ${nomCourt(m, l.fournisseur)}, ${new Date(mois + "-15").toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</h3><p>Engagement ${pct1(l.engagement_pct)}, mesuré ${pct1(l.disponibilite_pct)} sur ${l.fenetres_mesurees} fenêtres. Avoir indicatif : ${l.avoir_pct} % de la facture, à réclamer avant le ${new Date(l.echeance + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.</p></div><span class="chip">Avoir SLA</span><time>${jourCourt(m && m.genere_le)}</time><a class="dl" href="#indicateurs" aria-label="Voir le calcul">→</a>` }));
      ((rapports && rapports.preuves) || []).forEach((p) => items.push({ cat: "preuve", quand: p.genere_le,
        html: `${doc}<div><h3>Preuves horodatées — ${new Date(p.jour + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</h3><p>Empreintes de ${p.fichiers} fichier${p.fichiers > 1 ? "s" : ""} de mesures${p.horodatage ? ", scellées avec OpenTimestamps : personne ne peut les modifier après coup sans que ça se voie" : ""}.</p></div><span class="chip chip-grey">Preuve</span><time>${jourCourt(p.genere_le)}</time><a class="dl" href="/d/${p.fichier}" target="_blank" rel="noopener" aria-label="Ouvrir la preuve">↗</a>` }));
      rl.innerHTML = items.length ? items.map((x) => `<div class="report-row" data-cat="${x.cat}">${x.html}</div>`).join("") : `<p class="muted">Aucun rapport pour l'instant.</p>`;
    }
  });

/* ---------- Filtres (Alertes, Rapports) ---------- */
document.querySelectorAll("[data-filter-group]").forEach((group) => {
  const scope = group.closest(".view");
  group.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    group.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    const f = b.dataset.f;
    scope.querySelectorAll("[data-cat]").forEach((item) => item.classList.toggle("is-hidden", f !== "all" && !item.dataset.cat.split(" ").includes(f)));
  });
});


/* ---------- Toast ---------- */
const toastEl = document.getElementById("toast");
let toastT;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove("show"), 2600);
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-toast]");
  if (t) toast(t.dataset.toast);
});

/* ---------- Le tiroir : « Chercher » (gratuit) et « Demander à Iris » (Talk to IRIS' data, Pro) ---------- */
const drawer = document.getElementById("drawer");
const scrim = document.querySelector(".scrim");
function onglet(nom) {
  document.querySelectorAll("[data-onglet]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.onglet === nom)));
  document.getElementById("panneau-chercher").hidden = nom !== "chercher";
  document.getElementById("panneau-demander").hidden = nom !== "demander";
  drawer.setAttribute("aria-label", nom === "chercher" ? "Chercher dans Iris" : "Demander à Iris");
}
const ouvrirTiroir = (nom, focus) => {
  onglet(nom);
  drawer.classList.add("open"); scrim.classList.add("open"); drawer.setAttribute("aria-hidden", "false");
  setTimeout(() => document.getElementById(focus || (nom === "chercher" ? "cherche-texte" : "chat-text")).focus(), 300);
  if (nom === "chercher" && window.irisRecherche) window.irisRecherche.ouvrir();
};
const openChat = () => ouvrirTiroir("demander");
const closeChat = () => { drawer.classList.remove("open"); scrim.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); };
document.querySelectorAll("[data-open-chat]").forEach((b) => b.addEventListener("click", openChat));
document.querySelectorAll("[data-ouvrir-recherche]").forEach((b) => b.addEventListener("click", () => ouvrirTiroir("chercher")));
document.querySelectorAll("[data-onglet]").forEach((b) => b.addEventListener("click", () => ouvrirTiroir(b.dataset.onglet)));
document.querySelectorAll("[data-close-chat]").forEach((b) => b.addEventListener("click", closeChat));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeChat(); });

// Les réponses sont calculées sur les mesures de la sonde (donnees/), jamais sur les systèmes du lecteur.
let ANSWERS = ["Les mesures se chargent, réessayez dans un instant.", "Les mesures se chargent, réessayez dans un instant.", "Les mesures se chargent, réessayez dans un instant."];
const FALLBACK = "Je réponds avec les mesures de la sonde Iris : pannes, avoirs possibles, rapidité. Essayez une des questions proposées. Je n'ai pas accès à vos systèmes, et mes chiffres sont indicatifs.";

(function chat() {
  const log = document.getElementById("chat-log");
  const chips = document.getElementById("chat-chips");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-text");
  const push = (html, who) => {
    const m = document.createElement("div");
    m.className = `msg msg-${who}`;
    m.innerHTML = html;
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  };
  const ask = (q, answer) => {
    push(q.replace(/</g, "&lt;"), "me");
    const t = push("Iris consulte ses mesures…", "iris");
    t.classList.add("typing");
    setTimeout(() => { t.classList.remove("typing"); t.innerHTML = answer; log.scrollTop = log.scrollHeight; }, 900);
  };
  chips.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) ask(b.textContent, ANSWERS[+b.dataset.q]);
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    const low = q.toLowerCase();
    let a = FALLBACK;
    if (/minute|coût|panne|incident/.test(low)) a = ANSWERS[0];
    else if (/réclam|avoir|rembours|argent|€|sla/.test(low)) a = ANSWERS[1];
    else if (/vite|rapide|lent|latence|temps de réponse/.test(low)) a = ANSWERS[2];
    ask(q, a);
    input.value = "";
  });
})();

/* ---------- Chercher dans Iris ----------
   Cherche dans tous les articles (ceux du site et ceux publiés par la rédaction), le mercato de l'IA et
   Le Récit de la semaine. Des étiquettes (fournisseurs, thèmes, formats) servent de raccourcis ; les étiquettes
   des cartes y mènent aussi. En bas : « Demander à Iris », qui passe la question à Talk to IRIS' data. */
(function recherche() {
  const champ = document.getElementById("cherche-texte");
  const zonePuces = document.getElementById("cherche-puces");
  const titre = document.getElementById("cherche-titre");
  const liste = document.getElementById("cherche-liste");
  const versDemander = document.querySelector("[data-vers-demander]");
  if (!champ) return;
  const FOURNISSEURS = ["Mistral AI", "OVHcloud", "Scaleway", "IONOS", "Cloudflare", "Anthropic", "OpenAI", "Nvidia"];
  const FORMATS = ["Bilan", "Retour sur", "24 h chez…", "Et si… ?", "Mercato", "Le Détour"];
  const sansBalises = (t) => String(t || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const plat = (t) => sansBalises(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  let extra = [], charge = false, choix = null;   // choix : { type: "fournisseur" | "theme" | "format", nom }
  // Les thèmes d'IRIS (iris/themes.json) : chaque article a un « theme » ; sinon on le devine d'après l'étiquette.
  let THEMES = [];
  frais("themes.json").then((r) => (r.ok ? r.json() : null)).then((d) => { THEMES = (d && d.themes) || []; }).catch(() => {});
  const motsPlats = (t) => " " + plat(t).replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const nomTheme = (cle) => (THEMES.find((t) => t.cle === cle) || {}).nom || "";
  function themeDe(tag) {
    const morceaux = sansBalises(tag).split(/[·,]/).map((x) => x.trim()).filter(Boolean);
    const utiles = morceaux.filter((x) => !/^(bilan|retour sur|24 h chez…?|à chaud|épisode|semaine|\d{4}|[a-zéû]+\.? \d{4}|été \d{4})/i.test(x));
    for (const m of utiles) {
      const p = motsPlats(m);
      const t = THEMES.find((x) => motsPlats(x.nom) === p || x.mots.some((w) => p.includes(" " + w + " ")));
      if (t) return t.nom;
    }
    const t = utiles[0] || "";
    return /^ia$/i.test(t) ? "Intelligence artificielle" : t;
  }
  function formatDe(tag) {
    const t = sansBalises(tag);
    return FORMATS.find((f) => t.toLowerCase().startsWith(f.toLowerCase().replace("…", ""))) || "";
  }
  function elements() {
    const arts = Object.entries(ARTICLES).filter(([, a]) => a && a.title).map(([id, a]) => ({
      titre: sansBalises(a.title), etiquette: sansBalises(a.tag), img: a.img, lien: `#article-${id}`, date: a.date || "",
      theme: nomTheme(a.theme) || themeDe(a.tag), format: formatDe(a.tag),
      texte: plat([a.title, a.tag, a.chapo, ...(a.fait || []), ...(a.consequence || []), ...(a.lien || []), ...((a.sources || []).map((x) => x.label || ""))].join(" ")),
    }));
    // Les liens du Détour (publiés, puis ceux écrits dans la page), sans doublon.
    const vus = new Set();
    const detour = [...(((typeof PUB !== "undefined" && PUB && PUB.detour) || [])), ...EXTERNAL].filter((x) => x && x.url && !vus.has(x.url) && vus.add(x.url)).map((x) => ({
      titre: sansBalises(x.title), etiquette: `Le Détour · ${sansBalises(x.source)}`, img: `assets/photos/${x.img}.jpg`, lien: x.url, externe: true,
      date: x.date || "", theme: nomTheme(x.theme) || themeDe(x.cat), format: "Le Détour",
      texte: plat([x.title, x.why, x.source, x.cat].join(" ")),
    }));
    return [...arts, ...extra, ...detour];
  }
  async function ouvrir() {
    if (!charge) {
      charge = true;
      try {
        const d = await frais("mercato.json").then((r) => (r.ok ? r.json() : null));
        ((d && d.transferts) || []).forEach((x) => extra.push({
          titre: `${x.entreprise} ${(x.quitte || []).length ? `quitte ${x.quitte.join(", ")} pour` : "signe avec"} ${x.pour}`,
          etiquette: `Mercato · ${x.annonce === "entreprise" ? "Officiel" : "Presse"}`, img: "assets/photos/mercato.jpg",
          lien: "#mercato", date: String((x.source || {}).date || x.date || ""), theme: nomTheme(x.theme || "ia"), format: "Mercato",
          texte: plat([x.entreprise, x.secteur, x.pays, x.pour, ...(x.quitte || []), x.comment, x.enjeu, "mercato"].join(" ")),
        }));
      } catch (e) { /* hors ligne : les articles suffisent */ }
      try {
        const pl = await frais("plus.json").then((r) => (r.ok ? r.json() : null));
        ((pl && pl.et_si) || []).forEach((es) => extra.push({ titre: sansBalises(es.question), etiquette: "Un scénario à explorer · Et si… ?", img: es.image || "assets/photos/et-si-edge.jpg",
          lien: `#plus-etsi-${es.id}`, date: es.publie_le || "", theme: nomTheme(es.theme), format: "Et si… ?",
          texte: plat([es.question, es.chapo, ...(es.en_bref || []).map((x) => (x && x.texte) || x)].join(" ")) }));
      } catch (e) { /* rien */ }
    }
    rendre();
  }
  function correspond(x) {
    const q = plat(champ.value);
    if (q && !q.split(" ").every((m) => x.texte.includes(m) || plat(x.etiquette).includes(m))) return false;
    if (!choix) return true;
    if (choix.type === "theme") return x.theme === choix.nom;
    if (choix.type === "format") return x.format === choix.nom;
    return x.texte.includes(plat(choix.nom).replace(/ ai$/, ""));
  }
  function rendre() {
    const tous = elements();
    const res = tous.filter(correspond).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const themes = [...new Set(tous.map((x) => x.theme).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
    const puces = [
      ...FOURNISSEURS.filter((f) => tous.some((x) => x.texte.includes(plat(f).replace(/ ai$/, "")))).map((nom) => ({ type: "fournisseur", nom })),
      ...themes.map((nom) => ({ type: "theme", nom })),
      ...FORMATS.filter((f) => tous.some((x) => x.format === f)).map((nom) => ({ type: "format", nom })),
    ];
    zonePuces.innerHTML = puces.map((p) => `<button type="button" class="cherche-puce cherche-${p.type}" aria-pressed="${!!(choix && choix.type === p.type && choix.nom === p.nom)}" data-type="${p.type}" data-nom="${htmlSur(p.nom)}">${htmlSur(p.nom)}</button>`).join("");
    const quoi = [choix && choix.nom, champ.value.trim() && `« ${champ.value.trim()} »`].filter(Boolean).join(" · ");
    titre.textContent = `${res.length} résultat${res.length > 1 ? "s" : ""}${quoi ? " · " + quoi : ""}`;
    liste.innerHTML = res.length ? res.slice(0, 100).map((x) => `<a class="cherche-res" href="${x.lien}"${x.externe ? ' target="_blank" rel="noopener"' : " data-close-chat"}>
        <span class="cherche-img" style="background-image:url('${x.img}')"></span>
        <span><span class="cherche-etiquette">${htmlSur(x.etiquette)}${/^\d{4}-\d{2}-\d{2}/.test(x.date) ? `<span class="cherche-date"> · ${etiquetteJour(x.date.slice(0, 10))}</span>` : ""}</span><span class="cherche-res-titre">${htmlSur(x.titre)}</span></span></a>`).join("")
      : `<p class="cherche-vide">Rien pour l'instant. <button type="button" data-tout-effacer>Tout voir</button></p>`;
    const sujet = (choix && choix.type === "fournisseur" && choix.nom) || (FOURNISSEURS.find((f) => plat(champ.value) && plat(f).startsWith(plat(champ.value))) || "");
    versDemander.innerHTML = sujet ? `Demander à Iris : « Comment va ${htmlSur(sujet)} ? » <span aria-hidden="true">★</span>` : `Demander à Iris avec ses mesures <span aria-hidden="true">★</span>`;
    versDemander.dataset.question = sujet ? `Comment va ${sujet} en ce moment ?` : "";
  }
  champ.addEventListener("input", rendre);
  zonePuces.addEventListener("click", (e) => {
    const b = e.target.closest(".cherche-puce");
    if (!b) return;
    choix = choix && choix.type === b.dataset.type && choix.nom === b.dataset.nom ? null : { type: b.dataset.type, nom: b.dataset.nom };
    rendre();
  });
  liste.addEventListener("click", (e) => {
    if (e.target.closest("[data-tout-effacer]")) { choix = null; champ.value = ""; rendre(); return; }
    const a = e.target.closest(".cherche-res");
    if (a) { closeChat(); if (a.getAttribute("href") === "#mercato") { e.preventDefault(); document.querySelector("[data-ouvrir-mercato]")?.click(); } }
  });
  versDemander.addEventListener("click", () => {
    ouvrirTiroir("demander");
    const q = versDemander.dataset.question;
    if (q) document.getElementById("chat-text").value = q;
  });
  // Les étiquettes des cartes (« Société », « Bilan · Réseau »…) ouvrent la recherche sur ce thème.
  document.addEventListener("click", (e) => {
    const tag = e.target.closest(".photo-card .pc-tag");
    if (!tag) return;
    const th = themeDe(tag.textContent), fo = formatDe(tag.textContent);
    if (!th && !fo) return;
    e.preventDefault(); e.stopPropagation();
    choix = th ? { type: "theme", nom: th } : { type: "format", nom: fo };
    champ.value = "";
    ouvrirTiroir("chercher");
  }, true);
  window.irisRecherche = { ouvrir, choisir: (type, nom) => { choix = { type, nom }; } };
  // « Toutes les archives » : la recherche vide, filtrée sur un format si demandé, du plus récent au plus ancien.
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-archives]");
    if (!b) return;
    e.preventDefault();
    choix = null; champ.value = "";
    ouvrirTiroir("chercher");
  });
})();

/* ---------- Articles publiés par la rédaction (iris/publies.json) ----------
   Écrits par la sonde, validés dans GitHub (Actions → « Publier un brouillon »).
   Le fichier est relu à chaque visite : un article publié apparaît sans toucher au code. */
const JOURS = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
function propre(html) {   // seules les balises de mise en forme du titre sont gardées
  return String(html || "").replace(/<(?!\/?(mark|br)\b)[^>]*>/gi, "");
}
function etiquetteJour(iso) {
  const d = new Date(iso + "T12:00:00");
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}
// « Bilan · Réseau · semaine 48 » → l'étiquette noire « BILAN », puis le reste (comme « Retour sur »).
function tagCarte(tag) {
  const t = propre(tag);
  const m = t.match(/^\s*(Bilan|Retour sur)\s*(?:·\s*)?(.*)$/i);
  return m ? `<span class="suite">${m[1]}</span> ${m[2]}` : t;
}
function carte(a, lien) {
  return `<a class="photo-card" href="#article-${a.id}">
      <div class="pc-img pc-photo" style="background-image:url('${a.img}')"></div>
      <div class="pc-body"><span class="pc-tag">${tagCarte(a.tag)}</span><h3>${propre(a.title).replace(/<br\s*\/?>/g, " ").replace(/<\/?mark>/g, "")}</h3><span class="pc-link">${lien}</span><span class="pc-time">${a.date ? etiquetteJour(a.date) + " · " : ""}${a.time} de lecture</span></div>
    </a>`;
}
// Le grand titre d'À la une porte toujours le visage d'Iris ; l'article retrouve l'image de sa catégorie
// quand il redevient une carte (et sur sa propre page).
const VISAGE_UNE = "assets/une-statue.jpg";
function une(a, grandPublic) {
  const m = a.mini || {};
  const dernier = grandPublic ? (m.dependance || (a.lien || []).slice(-1)[0]) : m.dependance;
  return `<article class="une-hero${grandPublic ? " vies-hero" : ""}">
    <div class="une-hero-img" style="background-image:url('${grandPublic ? a.img : VISAGE_UNE}')"></div>
    <div class="une-hero-text">
      ${grandPublic ? `<span class="flag flag-cream">${propre(a.tag)}</span>` : `<span class="flag flag-red">À la une</span>`}
      <h1 class="display">${propre(a.title)}</h1>
      <ol class="steps-mini">
        ${m.fait ? `<li><span>Le fait</span>${propre(m.fait)}</li>` : ""}
        ${m.consequence ? `<li><span>La conséquence</span>${propre(m.consequence)}</li>` : ""}
        ${dernier ? `<li><span>${grandPublic ? "Et vous ?" : "La dépendance"}</span>${propre(dernier)}</li>` : ""}
      </ol>
      <a href="#article-${a.id}" class="read">→ <u>${grandPublic ? "Lire l'histoire" : "Lire l'analyse"} (${a.time})</u></a>${a.date ? `<span class="une-quand">${etiquetteJour(a.date)}</span>` : ""}
    </div>
  </article>`;
}
// Le grand titre : l'actualité la plus récente. Un bilan ou un « Retour sur » parle du passé :
// il ne prend le grand titre que s'il n'y a aucune actualité publiée. « Carte seulement » : jamais.
function choisirTete(liste) {
  const possibles = liste.filter((a) => a.place !== "carte");
  const actu = possibles.filter((a) => !/^\s*(Bilan|Retour sur)\b/i.test(String(a.tag || "").replace(/<[^>]+>/g, "")));
  return actu[0] || possibles[0];
}
// L'ancien grand titre (écrit dans la page) devient une carte quand un article publié prend sa place.
function carteDepuisGrandTitre(h, lienTexte = "Et vous ? →") {
  const lien = h.querySelector("a.read");
  // L'article d'origine donne sa catégorie et son image ; sinon on garde celles du grand titre.
  const art = ARTICLES[(lien.getAttribute("href") || "").replace(/^#article-/, "")] || {};
  const img = art.img || (h.querySelector(".une-hero-img").style.backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1] || "";
  const temps = (lien.textContent.match(/\(([^)]+)\)/) || [])[1] || "4 min";
  return `<a class="photo-card" href="${lien.getAttribute("href")}">
      <div class="pc-img pc-photo" style="background-image:url('${img}')"></div>
      <div class="pc-body"><span class="pc-tag">${art.tag ? tagCarte(art.tag) : h.querySelector(".flag").textContent}</span><h3>${h.querySelector("h1").innerHTML.replace(/<br\s*\/?>/g, " ").replace(/<\/?mark>/g, "")}</h3><span class="pc-link">${lienTexte}</span><span class="pc-time">${temps} de lecture</span></div>
    </a>`;
}
// Les rangées de cartes (À la une, Tous connectés) : chaque carte porte sa date, la plus récente d'abord.
// Les cartes écrites dans index.html n'ont pas de date : on la prend dans ARTICLES.
function daterCartes(rangee) {
  if (!rangee) return;
  const cartes = [...rangee.querySelectorAll(":scope > .photo-card")];
  const dateDe = (c) => (ARTICLES[(c.getAttribute("href") || "").replace(/^#article-/, "")] || {}).date || "";
  cartes.forEach((c) => {
    const t = c.querySelector(".pc-time"), d = dateDe(c);
    if (t && d && !t.dataset.date) { t.dataset.date = d; if (!/^[A-ZÉ][a-zé]+\.? \d/.test(t.textContent)) t.textContent = `${etiquetteJour(d)} · ${t.textContent}`; }
  });
  const suite = rangee.querySelector(":scope > :not(.photo-card)");
  cartes.sort((a, b) => dateDe(b).localeCompare(dateDe(a))).forEach((c) => rangee.insertBefore(c, suite));
  // Une même carte ne doit pas apparaître deux fois (un article publié qui existait déjà en dur).
  const vus = new Set();
  [...rangee.querySelectorAll(":scope > .photo-card")].forEach((c) => { const h = c.getAttribute("href"); if (vus.has(h)) c.remove(); else vus.add(h); });
}
/* ---------- « Ce soir, la sonde » : l'état des fournisseurs mesurés. Retiré d'À la une le 30/12/2026 (Ma Météo montre déjà
   tout) : sans l'emplacement #sonde-bandeau dans index.html, rien ne s'affiche. Gardé pour pouvoir le remettre ailleurs. ---------- */
function rendreBandeauSonde(m, maintenant = new Date()) {
  const f = ((m && m.fournisseurs) || []).filter((x) => x.categorie !== "assistant");
  if (!f.length) return "";
  const quand = new Date(m.genere_le || maintenant);
  const h = parseInt(new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Paris" }).format(quand), 10);
  const moment = h < 12 ? "Ce matin" : h < 18 ? "Cet après-midi" : "Ce soir";
  const heure = quand.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", " h ");
  const ic = (e) => ({ soleil: "sun", eclaircie: "cloudsun", nuage: "fog", orage: "storm" }[e] || "unknown");
  const cases = f.map((x) => `<li class="sb-f${x.etat === "orage" ? " sb-orage" : ""}"><svg class="wx" aria-hidden="true"><use href="#wx-${ic(x.etat)}"/></svg>
      <span><b>${htmlSur(x.nom_court || x.nom)}</b><small>${htmlSur(x.libelle || "")}${x.ttft_ms ? " · " + x.ttft_ms.toLocaleString("fr-FR") + " ms" : ""}</small></span></li>`).join("");
  return `<div class="sb-tete"><p class="sb-titre">${moment}, la sonde <span aria-hidden="true"></span></p>
      <span class="sb-quand">Mesuré à ${heure} · ${htmlSur(m.phrase || "")}</span></div>
    <ul class="sb-liste">${cases}<li class="sb-f sb-bientot"><span><b>OpenAI · Anthropic · Google</b><small>Bientôt mesurés</small></span></li></ul>
    <a class="sb-lien" href="#meteo">Voir la météo heure par heure →</a>`;
}
lire("meteo.json").then((m) => {
  const el = document.getElementById("sonde-bandeau");
  const h = el && rendreBandeauSonde(m);
  if (h) { el.innerHTML = h; el.hidden = false; }
}).catch(() => {});

var PUB = null;   // les articles publiés, pour « L'essentiel du jour »
frais("publies.json")
  .then((r) => (r.ok ? r.json() : null))
  .then((pub) => {
    if (!pub) return;
    PUB = pub;
    REDIRECTIONS = pub.redirections || {};
    const nettoyer = (x) => (Array.isArray(x) ? x.map(nettoyer) : typeof x === "string" ? propre(x) : x);
    [...(pub.une || []), ...(pub.tous_connectes || [])].forEach((a) => {
      if (!a || !a.id) return;
      const n = { demo: false, ...a };
      ["title", "chapo", "fait", "consequence", "lien", "reflexes"].forEach((k) => { if (n[k]) n[k] = nettoyer(n[k]); });
      ARTICLES[a.id] = n;
    });
    redirigerArticle();

    // À la une : une seule page. Le dernier article publié devient le grand titre ; l'ancien grand
    // titre et les autres articles publiés passent en tête des cartes (comme Tous connectés).
    const cartesUne = document.querySelector("#view-une .cards3");
    const pubUne = [...(pub.une || [])].sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")));
    if (cartesUne && pubUne.length) {
      const tete = choisirTete(pubUne);
      const ancien = document.querySelector("#view-une .une-hero");
      let cartes = pubUne.filter((a) => a !== tete).slice(0, 8).map((a) => carte(a, "Lire l'analyse →")).join("");
      if (tete && ancien) {
        cartes += carteDepuisGrandTitre(ancien, "Lire l'analyse →");
        ancien.outerHTML = une(tete);
        loupesUne();
      }
      cartesUne.insertAdjacentHTML("afterbegin", cartes);
      loupesUne();
    }
    daterCartes(cartesUne);

    // Tous connectés : le dernier article publié devient le grand titre ; l'ancien grand titre
    // et les autres articles publiés passent en tête des cartes (« carte seulement » : cartes uniquement).
    const grille = document.querySelector("#view-vies .cards4");
    // du plus récent au plus ancien : un article d'archive (daté d'un jour passé) ne prend pas le grand titre
    const tc = [...(pub.tous_connectes || [])].sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")));
    if (grille && tc.length) {
      const tete = choisirTete(tc);
      const ancien = document.querySelector("#view-vies .vies-hero");
      // 4 cartes d'articles (la carte jaune « Le bon réflexe de la semaine » a été retirée le 14 décembre 2026).
      let cartes = tc.filter((a) => a !== tete).slice(0, 4).map((a) => carte(a, "Et vous ? →")).join("");
      if (tete && ancien) {
        cartes += carteDepuisGrandTitre(ancien);
        ancien.outerHTML = une(tete, true);
        loupesUne();
      }
      grille.insertAdjacentHTML("afterbegin", cartes);
      loupesUne();
      daterCartes(grille);
    }

    // Le Détour : les liens publiés passent en tête de la sélection
    if ((pub.detour || []).length) {
      EXTERNAL.unshift(...pub.detour.filter((x) => !EXTERNAL.some((e) => e.url === x.url)));
      renderExternal();
    }

    if (location.hash.startsWith("#article-")) show(location.hash.slice(1));
  })
  .catch(() => {});

/* ---------- Être prévenu des nouveaux articles : notifications sur l'appareil ----------
   sw.js reçoit les notifications ; /api/cle, /api/abonner (fonctions Vercel) gèrent l'abonnement. */
(function alertesArticles() {
  const bouton = document.querySelector("[data-cloche]");
  const panneau = document.getElementById("panneau-alerte");
  if (!bouton || !panneau) return;
  const etat = panneau.querySelector("[data-push-etat]");
  const action = panneau.querySelector("[data-push-activer]");
  const ios = panneau.querySelector("[data-push-ios]");
  const possible = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installe = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;

  const test = panneau.querySelector("[data-push-test]");
  const options = [...panneau.querySelectorAll("[data-push-sujet]")];   // « plus » (Le Récit de la semaine, abonnement Membre), « alertes » (Pro)
  bouton.addEventListener("click", (e) => {
    e.stopPropagation();
    panneau.hidden = !panneau.hidden;
    bouton.setAttribute("aria-expanded", String(!panneau.hidden));
    // Sur téléphone, le panneau est fixé à l'écran : on le place juste sous la cloche.
    panneau.style.setProperty("--pa-top", Math.round(bouton.getBoundingClientRect().bottom + 10) + "px");
  });
  document.addEventListener("click", (e) => {
    if (!panneau.hidden && !panneau.contains(e.target)) { panneau.hidden = true; bouton.setAttribute("aria-expanded", "false"); }
  });

  function cle(base64) {   // clé publique VAPID → format attendu par le navigateur
    const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  }
  // Sujets reçus par cet appareil : « articles » toujours ; « plus » et « alertes » en option.
  const lireSujets = () => { try { return JSON.parse(localStorage.getItem("iris-sujets") || "null") || ["articles"]; } catch (e) { return ["articles"]; } };
  const garderSujets = (s) => { try { localStorage.setItem("iris-sujets", JSON.stringify(s)); } catch (e) { /* navigation privée */ } };
  // Iris Club : les fournisseurs suivis (leur mercato arrive en notification, même sans les autres articles).
  const club = Array.from(document.querySelectorAll("[data-club]"));
  const lireClub = () => { try { return JSON.parse(localStorage.getItem("iris-fournisseurs") || "[]"); } catch (e) { return []; } };
  async function envoyerAbonnement(abo, sujets) {
    // « Mon équipe » a été retiré le 25/12/2026 : equipe: null efface l'équipe que le site gardait pour cet appareil.
    try { localStorage.removeItem("iris-equipe"); localStorage.removeItem("iris-equipe-notif"); } catch (e) { /* navigation privée */ }
    const equipe = null;
    return fetch("/api/abonner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...abo.toJSON(), sujets, fournisseurs: lireClub(), equipe }) });
  }
  // Le profil redit au site ce que ce téléphone veut recevoir (après un changement de réglage).
  window.irisReabonner = async () => {
    const abo = enregistrement && await enregistrement.pushManager.getSubscription();
    return abo ? envoyerAbonnement(abo, lireSujets()) : null;
  };
  function afficher(abonne, message) {
    bouton.classList.toggle("on", abonne);
    const sujets = lireSujets();
    options.forEach((o) => { o.closest("[data-push-option]").hidden = !abonne; o.checked = sujets.includes(o.dataset.pushSujet); });
    const suivis = lireClub();
    club.forEach((c) => { c.checked = suivis.includes(c.dataset.club); });
    const blocClub = document.querySelector("[data-push-club]");
    if (blocClub) blocClub.hidden = !abonne;
    etat.textContent = message || (abonne ? "Activées sur cet appareil." : "Une notification à chaque article publié : À la une, Tous connectés, Le Détour.");
    action.textContent = abonne ? "Désactiver" : "Activer les notifications";
    action.dataset.abonne = abonne ? "1" : "";
    if (test) test.hidden = !abonne;
  }

  if (!possible) {
    if (iPhone && !installe) { ios.hidden = false; action.hidden = true; etat.textContent = "Sur iPhone, les notifications marchent une fois Iris ajouté à l'écran d'accueil."; }
    else { action.hidden = true; etat.textContent = "Ce navigateur ne permet pas les notifications."; }
    return;
  }
  let enregistrement = null;
  navigator.serviceWorker.register("/sw.js").then(async (r) => {
    enregistrement = r;
    const abo = await r.pushManager.getSubscription();
    const actif = Boolean(abo) && Notification.permission === "granted";
    afficher(actif);
    // À chaque ouverture, on redit au site ce que ce téléphone veut recevoir : si l'adresse d'abonnement
    // a changé (l'iPhone la renouvelle parfois) ou si le site l'a perdue, tout se remet en place tout seul.
    // (Seulement si ce téléphone a déjà gardé ses choix : sinon on risquerait d'effacer une option cochée.)
    let choixGardes = false;
    try { choixGardes = localStorage.getItem("iris-sujets") !== null; } catch (e) { /* navigation privée */ }
    if (actif && choixGardes) envoyerAbonnement(abo, lireSujets()).catch(() => { /* hors ligne : ce sera pour la prochaine fois */ });
  }).catch(() => { action.hidden = true; etat.textContent = "Notifications indisponibles pour l'instant."; });

  action.addEventListener("click", async () => {
    if (!enregistrement) return;
    action.disabled = true;
    try {
      if (action.dataset.abonne) {
        const abo = await enregistrement.pushManager.getSubscription();
        if (abo) {
          await fetch("/api/abonner", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: abo.endpoint }) });
          await abo.unsubscribe();
        }
        afficher(false, "Désactivées. Vous pouvez les réactiver à tout moment.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        afficher(false, "Notifications refusées. Pour changer d'avis : réglages du site dans votre navigateur.");
        return;
      }
      const r = await fetch("/api/cle", { cache: "no-store" });
      if (!r.ok) throw new Error("clé");
      const abo = await enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle((await r.json()).cle) });
      const ok = await envoyerAbonnement(abo, lireSujets());
      if (!ok.ok) { await abo.unsubscribe(); throw new Error("abonnement"); }
      afficher(true, "C'est fait : vous serez prévenu à chaque nouvel article.");
    } catch (e) {
      afficher(false, "Ça n'a pas marché. Réessayez dans un instant.");
    } finally {
      action.disabled = false;
    }
  });

  const NOMS_SUJETS = { plus: "IRIS raconte", alertes: "alertes Pro", redaction: "rappels de rédaction" };
  // « M'envoyer un test » : le site envoie une notification à ce téléphone seul et dit ce qu'il a enregistré.
  if (test) test.addEventListener("click", async () => {
    const abo = enregistrement && await enregistrement.pushManager.getSubscription();
    if (!abo) return;
    test.disabled = true;
    etat.textContent = "Envoi d'un essai…";
    try {
      await envoyerAbonnement(abo, lireSujets());   // d'abord, on remet l'abonnement à jour
      const r = await fetch("/api/tester", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: abo.endpoint }) });
      const j = await r.json().catch(() => ({}));
      const liste = (j.sujets || []).filter((s) => s !== "articles").map((s) => NOMS_SUJETS[s] || s);
      const recu = "Ce téléphone reçoit : nouveaux articles" + liste.map((s) => ", " + s).join("") + ".";
      if (j.envoye) etat.textContent = "Essai envoyé : il doit arriver dans quelques secondes. " + recu + " Rien ne s'affiche ? Regardez le mode Concentration et Réglages → Notifications → Iris.";
      else if (r.status === 429) etat.textContent = "Un essai par minute. " + recu;
      else if (j.inscrit === false) { afficher(false, "Ce téléphone n'était plus inscrit. Touchez « Activer les notifications » pour le réinscrire."); }
      else etat.textContent = (j.erreur || "L'essai n'est pas parti.") + " " + recu;
    } catch (e) {
      etat.textContent = "L'essai n'est pas parti. Réessayez dans un instant.";
    } finally {
      test.disabled = false;
    }
  });
  club.forEach((c) => c.addEventListener("change", async () => {
    const abo = enregistrement && await enregistrement.pushManager.getSubscription();
    if (!abo) { c.checked = false; return; }
    const avant = lireClub();
    const suivis = club.filter((x) => x.checked).map((x) => x.dataset.club);
    try { localStorage.setItem("iris-fournisseurs", JSON.stringify(suivis)); } catch (e) { /* navigation privée */ }
    c.disabled = true;
    try {
      const r = await envoyerAbonnement(abo, lireSujets());
      if (!r.ok) throw new Error("abonnement");
      etat.textContent = suivis.length ? `Iris Club : vous suivez ${suivis.length} fournisseur${suivis.length > 1 ? "s" : ""}.` : "Iris Club : aucun fournisseur suivi.";
    } catch (e) {
      c.checked = !c.checked;
      try { localStorage.setItem("iris-fournisseurs", JSON.stringify(avant)); } catch (err) { /* navigation privée */ }
      etat.textContent = "Ça n'a pas marché. Réessayez dans un instant.";
    } finally {
      c.disabled = false;
    }
  }));
  options.forEach((opt) => opt.addEventListener("change", async () => {
    const abo = enregistrement && await enregistrement.pushManager.getSubscription();
    if (!abo) { opt.checked = false; return; }
    const sujets = ["articles", ...options.filter((o) => o.checked).map((o) => o.dataset.pushSujet)];
    opt.disabled = true;
    try {
      const r = await envoyerAbonnement(abo, sujets);
      if (!r.ok) throw new Error("abonnement");
      garderSujets(sujets);
      etat.textContent = "Activées : nouveaux articles" + sujets.slice(1).map((s) => ", " + NOMS_SUJETS[s]).join("") + ".";
    } catch (e) {
      opt.checked = !opt.checked;
      etat.textContent = "Ça n'a pas marché. Réessayez dans un instant.";
    } finally {
      opt.disabled = false;
    }
  }));
})();

show(location.hash.slice(1));

/* ---------- Le Récit de la semaine (ex-IRIS Plus, ex-L'Observatoire) : la météo de la semaine et « Et si… ? » ----------
   Le texte vient de plus.json (écrit par la rédaction) ; les jours et les coupures de la météo viennent
   des mesures de la sonde (figées dans l'édition, sinon donnees/semaine.json). Rien n'est déduit au-delà.
   Dans plus.json, **mot** met un mot en gras. */
const SEM_JOUR = ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."];
const echap = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const riche = (s) => echap(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const jourDe = (iso) => new Date(iso + "T12:00:00Z");
const dateCourte = (iso) => jourDe(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
const dateMini = (iso) => jourDe(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const dateLongue = (iso) => jourDe(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
const periode = (e) => `du ${e.du.slice(5, 7) === e.au.slice(5, 7) ? jourDe(e.du).getUTCDate() : dateCourte(e.du)} au ${dateCourte(e.au)}`;
const titreSurligne = (a) => {
  const q = echap(a.question), s = echap(a.surligne || "");
  return s && q.endsWith(s) ? q.slice(0, -s.length) + `<mark>${s}</mark>` : q;
};
const ETAPES = [
  ["1. La question", null],
  ["2. Ce qui existe déjà", "Les faits observés, les solutions déjà en place, tous sourcés."],
  ["3. Là où ça coince", "Les limites concrètes : matériel, batterie, services qui repassent par le cloud, promesses non tenues."],
  ["4. La vraie question", "Ce que ça change pour nous, au quotidien : ce qu'on y gagne (ou on y perd), selon les usages."],
  ["5. Votre plan B", "Une chose simple à tester ou à faire pour être prêt·e le jour où ça lâche."],
];
var PLUS, SEMAINE, PLUS_ATTENTE;   // var sans valeur : show() peut être appelé avant cette ligne, sans que rien ne soit effacé

function editionMesures(e) {
  const m = e.mesures || {};
  return {
    jours: (m.jours || (SEMAINE && SEMAINE.jours) || []).filter((j) => j.date >= e.du && j.date <= e.au),
    coupures: (m.coupures || (SEMAINE && SEMAINE.coupures) || []).filter((c) => c.jour >= e.du && c.jour <= e.au),
    suivis: m.suivis || (SEMAINE && SEMAINE.suivis) || {},
    methode: m.methode || (SEMAINE && SEMAINE.methode) || "",
  };
}

/* ----- Page d'accueil du Récit de la semaine ----- */
function plusHero(a) {
  return `
    <div class="ph-haut">
      <div class="ph-texte">
        <span class="ph-kicker">Et si… ?${themeCourt(a.theme) ? " · " + echap(themeCourt(a.theme)) : ""}</span>
        <h2 class="plus-titre">${titreSurligne(a)}</h2>
        <p class="ph-chapo">${echap(a.chapo)}</p>
        <p class="ph-temps">${echap(a.temps_lecture)} de lecture</p>
      </div>
      <div class="ph-image" style="background-image:url('${echap(a.image)}')" aria-hidden="true"></div>
    </div>
    <ol class="ph-etapes">${ETAPES.map(([t, d]) => `<li><b>${t}</b><span>${echap(d || a.question)}</span></li>`).join("")}</ol>
    <a class="ph-cta" href="#plus-etsi-${echap(a.id)}">Explorer l'analyse →</a>`;
}

function plusMeteoCarte(e) {
  return `
    <div class="pc-head"><h4>La météo de la semaine</h4><span class="pc-pill">Chaque dimanche</span></div>
    <h3 class="pc-titre">Semaine ${periode(e)}</h3>
    <p class="pc-sous">L'essentiel tech en un coup d'œil.</p>
    <ul class="pc-lignes">${(e.essentiel || []).map((x) => `<li><span class="pc-cat">${echap(x.categorie)}</span><span>${echap(x.texte)}</span></li>`).join("")}</ul>
    <a class="pc-cta" href="#plus-meteo">Voir la météo complète</a>`;
}

function plusProchains(liste) {
  return `
    <h4 class="pc-grand">Les prochains « Et si… ? »</h4>
    <ul class="pc-prochains">${(liste || []).map((x) => `<li><span class="pc-date">${dateMini(x.date)}</span><b>${echap(x.question)}</b></li>`).join("") || `<li class="muted">Programme à venir.</li>`}</ul>`;
}

function plusCartes(plus) {
  const publies = (plus.et_si || []).slice(1).map((a) => `<a class="plus-mini" href="#plus-etsi-${echap(a.id)}">
      <div class="pm-img" style="background-image:url('${echap(a.image)}')"></div>
      <div class="pm-corps"><b>${echap(a.question)}</b><span>${echap(a.temps_lecture)} de lecture</span></div></a>`);
  const bientot = (plus.a_venir || []).map((a) => `<div class="plus-mini pm-bientot">
      <div class="pm-img" style="background-image:url('${echap(a.image)}')"></div>
      <div class="pm-corps"><b>${echap(a.question)}</b><span>Bientôt</span></div></div>`);
  return [...publies, ...bientot].slice(0, 3).join("");
}

/* ----- La météo de la semaine, en entier ----- */
function meteoComplete(e) {
  const { coupures, methode } = editionMesures(e);
  // Premier chiffre calculé sur les mesures : jours avec au moins une coupure, par fournisseur.
  const parFour = {};
  coupures.forEach((c) => { (parFour[c.nom] = parFour[c.nom] || new Set()).add(c.jour); });
  const calcules = Object.entries(parFour).map(([nom, j]) => ({ chiffre: String(j.size), texte: `jour${j.size > 1 ? "s" : ""} avec des coupures chez ${nom}` }));
  const coup = [...calcules, ...(e.coup_doeil || [])].slice(0, 3);
  const plage = (c) => c.a ? `${c.de} → ${c.a}` : `À partir de ${c.de}<small>(toujours en échec au dernier passage)</small>`;
  const [premier, ...suite] = e.temps || [];
  return `
  <div class="caption"><span class="cap-label">Bilan de la semaine</span><span class="prem-chip">★ Membre</span><p>Chaque dimanche, ce que la sonde a vu chez les fournisseurs d'IA pendant la semaine.</p></div>
  <section class="pl-hero pl-hero-meteo" style="--pl-img:url('${echap(e.image || "assets/photos/meteo-semaine.jpg")}')">
    <span class="pl-kicker">${periode(e)}</span>
    <h1 class="pl-titre">${echap(e.titre)}</h1>
    ${e.chapo ? `<p class="pl-chapo">${echap(e.chapo)}</p>` : ""}
  </section>
  <div class="pl-corps"><div class="pl-int">
    ${coup.length ? `<div class="pl-coup"><h3><span class="barre-j"></span>En un coup d'œil</h3>${coup.map((x) => `<div>${x.chiffre ? `<strong>${echap(x.chiffre)}</strong>` : ""}<span>${x.fort ? `<b>${echap(x.fort)}</b>` : ""}${echap(x.texte)}</span></div>`).join("")}</div>` : ""}
    <div class="pl-deux">
      <div class="pl-gauche">
        <h3><span class="barre-j"></span>Le temps qu'il a fait</h3>
        ${premier ? `<p>${riche(premier)}</p>` : ""}
        <div data-acces="plus">
          ${suite.map((x) => `<p>${riche(x)}</p>`).join("")}
          ${(e.touche || []).length ? `<hr/><h3><span class="barre-j"></span>Ce qui a pu vous toucher</h3>` + e.touche.map((x) => `<div class="pl-touche">${x.marque ? `<span class="pl-marque">${echap(x.marque)}</span>` : "<span></span>"}<div><p><b>${echap(x.titre)}</b> ${riche(x.texte)}</p>${x.source && x.source.url ? `<a class="pl-src" href="${echap(x.source.url)}" target="_blank" rel="noopener">${echap(x.source.label || "Source")} ↗</a>` : ""}</div></div>`).join("") : ""}
          ${e.prevision ? `<hr/><h3><span class="barre-j"></span>La prévision</h3><p>${riche(e.prevision)}</p>` : ""}
        </div>
      </div>
      <aside class="pl-droite" data-acces="plus">
        ${coupures.length ? `<div class="pl-encart"><h3>Les coupures mesurées</h3><table class="pl-table">${coupures.map((c) => `<tr><th>${SEM_JOUR[jourDe(c.jour).getUTCDay()]} ${jourDe(c.jour).getUTCDate()}</th><td>${echap(c.nom)}</td><td>${plage(c)}</td></tr>`).join("")}</table><p class="pl-note">${echap(methode)}</p></div>` : ""}
        ${e.geste ? `<div class="pl-geste"><h3><span class="barre-n"></span>Le geste de la semaine</h3><p>${riche(e.geste)}</p><p class="pl-rappel">À titre indicatif : mesures externes et automatisées, à vérifier avec votre équipe informatique et vos fournisseurs.</p></div>` : ""}
      </aside>
    </div>
    ${(PLUS.meteo_semaine || []).length > 1 ? `<div class="pl-archives" data-acces="plus"><h3><span class="barre-j"></span>Les semaines précédentes</h3><ul>${PLUS.meteo_semaine.filter((x) => x !== e).map((x) => `<li><a href="#plus-meteo-${echap(x.id)}">Semaine ${periode(x)} · ${echap(x.titre)}</a></li>`).join("")}</ul></div>` : ""}
  </div></div>`;
}

/* ----- Un « Et si… ? », en entier ----- */
function etSiComplet(a) {
  const st = a.sous_titres || {};
  const puces = (x) => `<ul class="pl-puces">${(x || []).map((p) => `<li>${riche(p)}</li>`).join("")}</ul>`;
  const partie = (n, titre, sousTitre, contenu) => `<section class="pl-partie"><div class="pl-num"><span>${n}.</span><h3>${titre}</h3></div><div class="pl-contenu">${sousTitre ? `<h4>${riche(sousTitre)}</h4>` : ""}${contenu}</div></section>`;
  const source = (s) => { const [nom, ...reste] = String(s.label).split(" : "); return `<li><a href="${echap(s.url)}"${s.url.startsWith("#") ? "" : ' target="_blank" rel="noopener"'}><b>${echap(nom)}</b>${reste.length ? " : " + echap(reste.join(" : ")) : ""}</a></li>`; };
  return `
  <section class="pl-hero pl-hero-etsi" style="--pl-img:url('${echap(a.image_entete || a.image)}')">
    <nav class="pl-fil fil-ariane"><a href="#plus">← Un scénario à explorer</a><span>›</span>Et si… ?</nav>
    <span class="pl-kicker">Et si… ?${themeCourt(a.theme) ? " · " + echap(themeCourt(a.theme)) : ""} — ${dateLongue(a.publie_le)}</span>
    <h1 class="pl-titre plus-titre">${titreSurligne(a)}</h1>
    <p class="pl-chapo">${echap(a.chapo)}</p>
    <p class="pl-temps">${echap(a.temps_lecture)} de lecture</p>
  </section>
  <div class="pl-corps"><div class="pl-int pl-corps-etsi">
    <div class="pl-gauche">
      ${partie(1, "La question", st.et_si, (a.et_si || []).map((p) => `<p>${riche(p)}</p>`).join(""))}
      <div data-acces="plus">
        ${partie(2, "Ce qui existe déjà", st.existe_deja, puces(a.existe_deja))}
        ${partie(3, "Là où ça coince", st.ca_coince, puces(a.ca_coince))}
        ${partie(4, "La vraie question", st.vraie_question, puces(a.vraie_question))}
        ${a.geste ? partie(5, "Votre plan B", null, `<div class="pl-geste pl-geste-court">${st.geste ? `<h4>${riche(st.geste)}</h4>` : ""}<p>${riche(a.geste)}</p></div>`) : ""}
      </div>
    </div>
    <aside class="pl-droite">
      ${(a.en_bref || []).length ? `<div class="pl-encart"><h3><span class="barre-j"></span>En bref</h3><dl class="pl-bref">${a.en_bref.map((x) => `<dt>${echap(x.label)}</dt><dd>${riche(x.texte)}</dd>`).join("")}</dl></div>` : ""}
      ${(a.sources || []).length ? `<div class="pl-encart" data-acces="plus"><h3><span class="barre-j"></span>Sources</h3><ul class="pl-sources">${a.sources.map(source).join("")}</ul>${a.verifie_le ? `<p class="pl-note">Faits vérifiés le ${dateLongue(a.verifie_le)}.<br/>Ils sont revérifiés tous les six mois.</p>` : ""}</div>` : ""}
    </aside>
  </div></div>`;
}

function plusLecture(id) {
  if (!PLUS) { PLUS_ATTENTE = id; return; }
  const boite = document.getElementById("plus-lecture");
  const editions = PLUS.meteo_semaine || [];
  if (id === "analyses") {
    boite.innerHTML = `<section class="pl-hero pl-hero-liste"><nav class="pl-fil fil-ariane"><a href="#plus">← Un scénario à explorer</a><span>›</span>Tous les scénarios</nav>
      <span class="pl-kicker">Et si… ?</span><h1 class="pl-titre">Tous les « Et si… ? »</h1>
      <p class="pl-chapo">Un fait réel, et ses conséquences à explorer. Un nouveau sujet chaque mois.</p></section>
      <div class="plus-cartes plus-cartes-liste">${[...(PLUS.et_si || []).map((a) => `<a class="plus-mini" href="#plus-etsi-${echap(a.id)}"><div class="pm-img" style="background-image:url('${echap(a.image)}')"></div><div class="pm-corps"><b>${echap(a.question)}</b><span>${dateLongue(a.publie_le)} · ${echap(a.temps_lecture)} de lecture</span></div></a>`),
        ...(PLUS.a_venir || []).map((a) => `<div class="plus-mini pm-bientot"><div class="pm-img" style="background-image:url('${echap(a.image)}')"></div><div class="pm-corps"><b>${echap(a.question)}</b><span>Bientôt</span></div></div>`)].join("")}</div>`;
  } else if (id === "meteo" || id.startsWith("meteo-")) {
    const e = editions.find((x) => "meteo-" + x.id === id) || editions[0];
    boite.innerHTML = `<nav class="fil-ariane" aria-label="Fil d'Ariane"><a href="#une">← À la une</a><span>›</span>Bilan de la semaine</nav>`
      + (e ? meteoComplete(e) : `<p class="muted">La première météo de la semaine arrive dimanche.</p>`);
    if (e) poserFil("#plus-meteo-" + e.id, boite);
  } else {
    const a = (PLUS.et_si || []).find((x) => "etsi-" + x.id === id);
    boite.innerHTML = a ? etSiComplet(a) + boutonPartager("s", a.id, a.question, "le scénario") + `<p class="ia-ligne ia-pied">Illustrations créées avec un outil d'IA</p>` : `<p class="muted">Cet article n'existe pas ou n'est plus en ligne.</p>`;
    if (a) poserFil("#plus-etsi-" + a.id, boite);
  }
  window.scrollTo(0, 0);
}

/* ----- Un scénario à explorer (ex-Dans le futur) : la page des « Et si… ? », d'après la maquette d'Emmanuelle -----
   Le scénario du mois (le dernier publié), « Le scénario en un coup d'œil » (son « en bref »), puis les autres futurs :
   les scénarios déjà publiés, et ceux à venir (« Bientôt »). Un scénario s'écoute si plus.json lui donne un « audio ». */
var FUTUR_TRI = "recent";
const FU_FLECHE = `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Sans image propre, un scénario prend celle de son thème (iris/themes.json) : un sujet sur les mots de passe
// prend l'image « cybersécurité ».
function futurImage(x) {
  if (/^[\w\-./]+$/.test(x.image || "")) return x.image;
  const t = THEMES_IRIS.find((th) => th.cle === x.theme);
  return t && /^[\w\-.]+$/.test(t.image || "") ? "assets/photos/" + t.image : "";
}
function futurCarte(x) {
  // Même carte que les épisodes d'« Une histoire à écouter » (.pa-carte) : image, étiquette, titre, résumé, pied.
  const pret = !!x.publie_le;
  const img = futurImage(x);
  const jour = (d) => (d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "");
  const theme = themeCourt(x.theme);
  const kicker = pret ? ["Scénario", theme, jour(x.publie_le)].filter(Boolean).join(" · ") : ["Bientôt", theme].filter(Boolean).join(" · ");
  const chapo = pret ? paCourt(x.chapo || "", 120) : paCourt(x.chapo || "", 120) || "Un nouveau futur à explorer, raconté pas à pas, sources à l'appui.";
  const audio = /^[\w\-./]+$/.test(x.audio || "");
  const pied = pret
    ? `<span>${audio ? PA_ICONE_PLAY + " Écouter · Lire" : "Lire le scénario " + FU_FLECHE}</span><span class="pa-duree">${echap(x.temps_lecture || "")}</span>`
    : `<span class="pa-pied-bientot">${x.date ? "Le " + echap(jour(x.date)) : "Bientôt"}</span><span class="pa-duree"></span>`;
  const corps = `<div class="pa-vignette${img ? "" : " pa-soleil"}"${img ? ` style="background-image:url('${echap(img)}')"` : ""} aria-hidden="true"></div>
      <div class="pa-corps"><span class="pa-kicker pa-kicker-sombre">${echap(kicker)}</span>
        <b class="pa-titre">${echap(x.question)}</b><span class="pa-chapo">${echap(chapo)}</span>
        <span class="pa-pied">${pied}</span></div>`;
  return pret ? `<a class="pa-carte fu-carte" href="#plus-etsi-${echap(x.id)}" aria-label="${echap(x.question)}">${corps}</a>` : `<div class="pa-carte fu-carte pa-carte-bientot">${corps}</div>`;
}
function futurAfficher() {
  const boite = document.getElementById("futur-page");
  if (!boite || !PLUS) return;
  const publies = [...(PLUS.et_si || [])].sort((a, b) => String(b.publie_le || "").localeCompare(String(a.publie_le || "")));
  const une = publies[0];
  if (!une) { boite.innerHTML = `<p class="muted">Le premier « Et si… ? » arrive bientôt.</p>`; return; }
  const autres = publies.slice(1);
  if (FUTUR_TRI === "ancien") autres.reverse();
  const bientot = [...(PLUS.prochains_et_si || []), ...(PLUS.a_venir || [])];
  const vus = new Set([une.id, ...autres.map((x) => x.id)]);
  const liste = [...autres, ...bientot.filter((x) => !vus.has(x.id) && (vus.add(x.id), true))];
  const audio = /^[\w\-./]+$/.test(une.audio || "");
  const img = futurImage(une);
  const enBref = (une.en_bref || []).slice(0, 4);
  boite.innerHTML = `
    <div class="fu-haut">
      <article class="fu-une">
        <div class="fu-une-texte">
          <span class="fu-badge">Scénario du mois</span>
          <h2 class="fu-titre">${echap(une.question)}</h2>
          <p class="fu-chapo">${echap(paCourt(une.chapo || "", 170))}</p>
          <p class="fu-meta"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 5.5V10l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>${echap(une.temps_lecture || "5 min")} de lecture${themeCourt(une.theme) ? ` · ${echap(themeCourt(une.theme))}` : ""}</p>
          <a class="fu-bouton" href="#plus-etsi-${echap(une.id)}"><span class="fu-rond">${audio ? PA_ICONE_PLAY : FU_FLECHE}</span>${audio ? "Écouter le scénario" : "Lire le scénario"}</a>
        </div>
        ${img ? `<div class="fu-une-image" style="background-image:url('${echap(img)}')" aria-hidden="true"></div>` : ""}
      </article>
      ${enBref.length ? `<aside class="fu-oeil" aria-label="Le scénario en un coup d'œil">
        <h3 class="fu-oeil-titre">Le scénario en un coup d'œil</h3>
        <ol class="fu-etapes">${enBref.map((x) => `<li><b>${echap((x && x.label) || "")}</b><span>${echap(paCourt((x && x.texte) || x || "", 120))}</span></li>`).join("")}</ol>
      </aside>` : ""}
    </div>
    ${liste.length ? `<section class="fu-autres">
      <div class="fu-autres-tete"><h2 class="fu-h2">Autres futurs à explorer</h2>
        <div class="pa-liste-outils"><label class="pa-tri">Trier : <select data-fu-tri><option value="recent"${FUTUR_TRI === "recent" ? " selected" : ""}>Les plus récents</option><option value="ancien"${FUTUR_TRI === "ancien" ? " selected" : ""}>Les plus anciens</option></select></label>
        ${liste.length > 3 ? `<span class="pa-fleches"><button type="button" class="pa-fleche" data-fu-defile="-1" aria-label="Futurs précédents" disabled>←</button><button type="button" class="pa-fleche" data-fu-defile="1" aria-label="Futurs suivants">→</button></span>` : ""}</div></div>
      <div class="fu-grille fu-carrousel" tabindex="0" aria-label="Autres futurs, à faire défiler">${liste.map(futurCarte).join("")}</div>
    </section>` : ""}`;
}
document.addEventListener("change", (ev) => { if (ev.target.matches("[data-fu-tri]")) { FUTUR_TRI = ev.target.value; futurAfficher(); } });
// Les autres futurs : un carrousel de 3 cartes, avec des flèches (comme les histoires à écouter).
document.addEventListener("click", (ev) => {
  const fleche = ev.target.closest("[data-fu-defile]");
  if (!fleche) return;
  const car = document.querySelector("#futur-page .fu-carrousel"), carte = car && car.querySelector(".fu-carte");
  if (car && carte) car.scrollBy({ left: Number(fleche.dataset.fuDefile) * (carte.getBoundingClientRect().width + 22), behavior: "smooth" });
});
document.addEventListener("scroll", (ev) => {
  const car = ev.target;
  if (!car.classList || !car.classList.contains("fu-carrousel")) return;
  const [g, d] = document.querySelectorAll("#futur-page [data-fu-defile]");
  if (g) g.disabled = car.scrollLeft < 4;
  if (d) d.disabled = car.scrollLeft + car.clientWidth > car.scrollWidth - 4;
}, true);

// Les thèmes d'IRIS (iris/themes.json) : le nom court s'affiche dans l'étiquette du « Et si… ? ».
var THEMES_IRIS = [];
const themeCourt = (cle) => { const t = THEMES_IRIS.find((x) => x.cle === cle); return t ? t.court || t.nom : ""; };
Promise.all([frais("plus.json").then((r) => (r.ok ? r.json() : null)).catch(() => null), lire("semaine.json"),
  frais("themes.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)])
  .then(([plus, semaine, th]) => {
    THEMES_IRIS = (th && th.themes) || [];
    PLUS = plus || { meteo_semaine: [], et_si: [] };
    SEMAINE = semaine;
    const hero = (PLUS.et_si || [])[0];
    futurAfficher();
    const e = (PLUS.meteo_semaine || [])[0];
    const carteMeteo = document.getElementById("plus-meteo-carte");   // le bilan a quitté cette page (IRIS anticipe)
    if (carteMeteo) carteMeteo.innerHTML = e ? plusMeteoCarte(e) : `<p class="muted">Le premier bilan de la semaine arrive dimanche.</p>`;

    if (PLUS_ATTENTE) { plusLecture(PLUS_ATTENTE); PLUS_ATTENTE = null; }
  });


/* ---------- Dans le passé (famille IRIS raconte, abonnement Membre) : les histoires qui ont fait la tech, en podcast ----------
   Données : iris/passe.json. « visuel_haut » : le collage du haut de page ; par épisode, « image » (+ « image_position »
   pour le recadrage), l'audio (voix générées par IA avec NotebookLM, signalé comme tel), le texte vérifié, « Et aujourd'hui ? »,
   les sources. Un épisode « publie » s'écoute et se lit (membres) ; les autres s'affichent « Bientôt ».
   #passe : la page ; #passe-<id> : un épisode. Images : de vraies photos d'archives sous licence libre, créditées, sans logo. */
var PASSE = null, PASSE_ATTENTE = null, PASSE_TRI = "recent";
const PA_ICONE_PLAY = `<svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true"><path d="M3 1.8 18 11 3 20.2z" fill="currentColor"/></svg>`;
const PA_ICONE_PAUSE = `<svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true"><path d="M4 2h4v18H4zM12 2h4v18h-4z" fill="currentColor"/></svg>`;
const paMinutes = (sec) => { sec = Math.max(0, Math.round(sec || 0)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
const paCourt = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, t.lastIndexOf(" ", n)) + "…" : t; };
function paVisuel(ep, classe) {
  if (!ep.image) return `<div class="${classe} pa-soleil" aria-hidden="true"><span>${echap(ep.annee || "")}</span></div>`;
  const pos = /^[a-z0-9% ]+$/i.test(ep.image_position || "") ? ep.image_position : "center";
  // Le soleil reste dessous : si l'image n'est pas encore déposée, on le voit à sa place.
  return `<div class="${classe} pa-fond" style="background-image:url('${echap(ep.image)}'),var(--pa-soleil);background-position:${pos},center" role="img" aria-label="${echap(ep.image_alt || ep.titre)}"></div>`;
}
function paLecteur(ep) {
  if (ep.statut !== "publie" || !ep.audio) return `<p class="pa-bientot">Bientôt en écoute</p>`;
  const total = ep.duree_min ? `−${ep.duree_min}:00` : "";
  return `<div class="pa-lecteur" data-acces="plus">
      <button type="button" class="pa-play" data-pa-play aria-label="Écouter l'épisode">${PA_ICONE_PLAY}</button>
      <div class="pa-piste"><div class="pa-barre" data-pa-barre><span class="pa-rempli"></span></div>
        <div class="pa-temps"><span data-pa-t>0:00</span><span data-pa-reste>${total}</span></div></div>
      <audio preload="none" src="${echap(ep.audio)}"></audio>
    </div>
    <div class="pa-lecteur" data-acces="sans-plus">
      <button type="button" class="pa-play" data-set-plan="plus" aria-label="Devenir membre pour écouter l'épisode">${PA_ICONE_PLAY}</button>
      <div class="pa-piste"><div class="pa-barre"></div><div class="pa-temps"><span>Réservé aux membres</span><span>${ep.duree_min ? ep.duree_min + " min" : ""}</span></div></div>
    </div>`;
}
function paSources(ep) {
  return `<ul class="pa-sources">${(ep.sources || []).map((x) => `<li><a href="${echap(x.url)}" target="_blank" rel="noopener">${echap(x.titre)}</a></li>`).join("")}</ul>`;
}
function paUne(ep) {
  const pret = ep.statut === "publie";
  const n = (ep.sources || []).length;
  return `<section class="pa-une" aria-label="Épisode à la une">
    <div class="pa-une-img">${paVisuel(ep, "pa-une-visuel")}</div>
    <div class="pa-une-milieu">
      <span class="pa-kicker">Épisode ${echap(ep.numero)} · ${echap(ep.annee)}</span>
      <h2 class="pa-une-titre">${echap(ep.titre)}</h2>
      <p class="pa-une-chapo">${echap(ep.chapo)}</p>
      ${paLecteur(ep)}
    </div>
    <div class="pa-une-droite">
      <div class="pa-onglets" role="tablist" aria-label="Lire ou voir les sources">
        <button type="button" role="tab" aria-selected="true" data-pa-onglet="lire">Lire</button>
        ${n ? `<button type="button" role="tab" aria-selected="false" data-pa-onglet="sources">Sources (${n})</button>` : ""}
      </div>
      <div class="pa-panneaux">
      <div class="pa-panneau" data-pa-panneau="lire">
        <p>${echap(paCourt(ep.extrait || (ep.texte || [])[0] || ep.chapo, 230))}</p>
        ${(ep.aujourdhui || []).length ? `<p class="pa-auj">→ Et aujourd'hui ?</p><p>${echap(paCourt(ep.aujourdhui[0], 150))}</p>` : ""}
        ${pret ? `<a class="pa-lire" href="#passe-${echap(ep.id)}">Lire l'épisode →</a>` : ""}
      </div>
      ${n ? `<div class="pa-panneau pa-cache" data-pa-panneau="sources" aria-hidden="true" inert>${paSources(ep)}</div>` : ""}
      </div>
    </div>
  </section>`;
}
function paCarte(ep) {
  const pret = ep.statut === "publie";
  const corps = `${paVisuel(ep, "pa-vignette")}
      <div class="pa-corps"><span class="pa-kicker pa-kicker-sombre">Épisode ${echap(ep.numero)} · ${echap(ep.annee)}</span>
        <b class="pa-titre">${echap(ep.titre)}</b><span class="pa-chapo">${echap(ep.chapo)}</span>
        <span class="pa-pied">${pret ? `<span>${PA_ICONE_PLAY} Écouter · Lire</span>` : `<span class="pa-pied-bientot">${ep.sortie_le ? "Le " + new Date(ep.sortie_le + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "Bientôt"}</span>`}<span class="pa-duree">${ep.duree_min ? ep.duree_min + " min" : ""}</span></span></div>`;
  return pret ? `<a class="pa-carte" href="#passe-${echap(ep.id)}">${corps}</a>` : `<div class="pa-carte pa-carte-bientot">${corps}</div>`;
}
function paTrier(liste) {
  const date = (x) => x.publie_le || "";
  const pub = liste.filter((x) => x.statut === "publie"), autres = liste.filter((x) => x.statut !== "publie");
  // À date égale, le numéro décide (le plus grand d'abord, ou le plus petit en tri « ancien »).
  const num = (x) => Number(x.numero) || 0;
  pub.sort((a, b) => (PASSE_TRI === "ancien" ? date(a).localeCompare(date(b)) || num(a) - num(b) : date(b).localeCompare(date(a)) || num(b) - num(a)));
  autres.sort((a, b) => (a.numero || 0) - (b.numero || 0));
  return [...pub, ...autres];
}
function paEpisode(ep) {
  const para = (l) => (l || []).map((t) => `<p>${echap(t)}</p>`).join("");
  return `<div class="pa-episode">
    <section class="pa-une pa-une-episode">
      <div class="pa-une-img">${paVisuel(ep, "pa-une-visuel")}</div>
      <div class="pa-une-milieu">
        <span class="pa-kicker">Épisode ${echap(ep.numero)} · ${echap(ep.annee)}</span>
        <h1 class="pa-une-titre">${echap(ep.titre)}</h1>
        <p class="pa-une-chapo">${echap(ep.chapo)}</p>
        ${paLecteur(ep)}
        <p class="pa-mention">Voix générées par IA avec NotebookLM, à partir des sources de l'épisode. Texte et faits vérifiés par Iris.</p>
        ${boutonPartager("h", ep.id, ep.titre, "l'histoire")}
      </div>
    </section>
    ${ep.credit ? `<p class="pa-credit">${echap(ep.credit)}${/^https:\/\/creativecommons\.org\//.test(ep.credit_url || "") ? ` <a href="${echap(ep.credit_url)}" target="_blank" rel="noopener license">Voir la licence</a>` : ""}</p>` : ""}
    <div class="pa-texte" data-acces="plus">
      ${para(ep.texte)}
      ${(ep.aujourdhui || []).length ? `<h3><span class="barre-j"></span>Et aujourd'hui ?</h3>${para(ep.aujourdhui)}` : ""}
      ${(ep.sources || []).length ? `<h3><span class="barre-j"></span>Sources</h3>${paSources(ep)}` : ""}
      ${ep.verifie_le ? `<p class="pa-note">Faits vérifiés le ${dateLongue(ep.verifie_le)}.</p>` : ""}
    </div>
    <section class="plus-teaser" data-acces="sans-plus">
      <h3 class="display-sm">L'épisode est réservé aux membres.</h3>
      <p>Chaque semaine, une histoire qui a fait la tech, à écouter ou à lire, avec ses sources. Avec l'abonnement Membre, inclus dans l'offre Pro.</p>
      <div class="impact-ctas"><button type="button" class="btn btn-yellow" data-set-plan="plus">Devenir Membre</button></div>
    </section>
  </div>`;
}
function passeAfficher(id) {
  if (!PASSE) { PASSE_ATTENTE = id || ""; return; }
  const boite = document.getElementById("passe-page");
  if (!boite) return;
  const eps = PASSE.episodes || [];
  const ep = id && eps.find((x) => x.id === id && x.statut === "publie");
  // 30/12/2026 : comme un article, l'épisode s'ouvre sur la pastille « ← Une histoire à écouter › Épisode N »,
  // en haut de page, et sans le bandeau de présentation de la rubrique.
  const vue = document.getElementById("view-passe");
  if (vue) { vue.classList.toggle("pa-mode-episode", !!ep); vue.querySelectorAll(".fil-auto").forEach((f) => f.remove()); }
  if (ep) {
    vue && vue.insertAdjacentHTML("afterbegin", `<nav class="fil-ariane fil-auto" aria-label="Fil d'Ariane"><a href="#passe">← Une histoire à écouter</a><span>›</span>Épisode ${echap(ep.numero)}</nav>`);
    boite.innerHTML = paEpisode(ep); poserFil("#passe-" + ep.id, boite); window.scrollTo(0, 0); return;
  }
  vue && vue.insertAdjacentHTML("afterbegin", `<nav class="fil-ariane fil-auto" aria-label="Fil d'Ariane"><a href="#une">← À la une</a><span>›</span>Une histoire à écouter</nav>`);
  // La une ne dépend pas du tri choisi : c'est toujours le dernier épisode publié.
  const triAvant = PASSE_TRI; PASSE_TRI = "recent";
  const une = paTrier(eps)[0];
  PASSE_TRI = triAvant;
  // La liste suit l'ordre des épisodes (numéros) ; les épisodes « bientôt » viennent toujours après.
  const num = (x) => Number(x.numero) || 0;
  const autres = eps.filter((x) => x !== une);
  const reste = [...autres.filter((x) => x.statut === "publie").sort((a, b) => (PASSE_TRI === "ancien" ? num(a) - num(b) : num(b) - num(a))),
    ...autres.filter((x) => x.statut !== "publie").sort((a, b) => num(a) - num(b))];
  const haut = /^[\w\-./]+$/.test(PASSE.visuel_haut || "") ? PASSE.visuel_haut : "";
  boite.innerHTML = `
    <header class="pa-tete${haut ? " pa-tete-sombre" : ""}">
      <div class="pa-tete-texte">
        <h1 class="pa-h1">Ces histoires qui ont fait <span class="pa-surligne">la tech</span></h1>
        <p class="pa-intro">Des entreprises, des inventions et des paris qui expliquent la technologie d'aujourd'hui. <span class="pa-surligne-doux">À écouter en vingt minutes, ou à lire en cinq.</span></p>
      </div>
      ${haut ? `<div class="pa-tete-visuel" style="background-image:url('${echap(haut)}')" role="img" aria-label="${echap(PASSE.visuel_haut_alt || "Collage : une statue antique, une fusée et un ordinateur ancien")}"></div>` : ""}
    </header>
    ${une ? paUne(une) : `<p class="muted">Le premier épisode arrive bientôt.</p>`}
    ${reste.length ? `<div class="pa-liste-tete"><h2 class="pa-h2">Tous les épisodes</h2>
      <div class="pa-liste-outils"><label class="pa-tri">Trier : <select data-pa-tri><option value="recent"${PASSE_TRI === "recent" ? " selected" : ""}>Du plus récent</option><option value="ancien"${PASSE_TRI === "ancien" ? " selected" : ""}>Du plus ancien</option></select></label>
        ${reste.length > 3 ? `<span class="pa-fleches"><button type="button" class="pa-fleche" data-pa-defile="-1" aria-label="Épisodes précédents" disabled>←</button><button type="button" class="pa-fleche" data-pa-defile="1" aria-label="Épisodes suivants">→</button></span>` : ""}</div></div>
      <div class="pa-grille pa-carrousel" tabindex="0" aria-label="Tous les épisodes, à faire défiler">${reste.map(paCarte).join("")}</div>` : ""}
    <p class="pa-pied-page"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zm16 0h-3v6h2a1 1 0 0 0 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
      Avec l'abonnement Membre, inclus dans l'offre Pro. Un nouvel épisode chaque semaine. Rien n'est raconté sans source.</p>
    <p class="pa-mentions">Illustrations générées par IA, signalées comme telles ; photos d'archives créditées dans chaque épisode. Voix des épisodes générées par IA avec NotebookLM.</p>`;
}
// Le lecteur audio, les onglets Lire / Sources et le tri : un seul écouteur pour toute la page.
(function passeInteractions() {
  const page = document.getElementById("passe-page");
  if (!page) return;
  page.addEventListener("click", (ev) => {
    const onglet = ev.target.closest("[data-pa-onglet]");
    if (onglet) {
      const bloc = onglet.closest(".pa-une-droite");
      bloc.querySelectorAll("[data-pa-onglet]").forEach((b) => b.setAttribute("aria-selected", String(b === onglet)));
      bloc.querySelectorAll("[data-pa-panneau]").forEach((p) => {
        const cache = p.dataset.paPanneau !== onglet.dataset.paOnglet;
        p.classList.toggle("pa-cache", cache);
        p.toggleAttribute("inert", cache);
        if (cache) p.setAttribute("aria-hidden", "true"); else p.removeAttribute("aria-hidden");
      });
      return;
    }
    const fleche = ev.target.closest("[data-pa-defile]");
    if (fleche) {
      const car = page.querySelector(".pa-carrousel"), carte = car && car.querySelector(".pa-carte");
      if (car && carte) car.scrollBy({ left: Number(fleche.dataset.paDefile) * (carte.getBoundingClientRect().width + 22), behavior: "smooth" });
      return;
    }
    const play = ev.target.closest("[data-pa-play]");
    const barre = ev.target.closest("[data-pa-barre]");
    const lecteur = (play || barre) && (play || barre).closest(".pa-lecteur");
    const audio = lecteur && lecteur.querySelector("audio");
    if (!audio) return;
    if (!audio.dataset.relie) {
      audio.dataset.relie = "1";
      const maj = () => {
        const d = audio.duration || 0;
        lecteur.querySelector(".pa-rempli").style.width = d ? (100 * audio.currentTime / d) + "%" : "0";
        lecteur.querySelector("[data-pa-t]").textContent = paMinutes(audio.currentTime);
        if (d) lecteur.querySelector("[data-pa-reste]").textContent = "−" + paMinutes(d - audio.currentTime);
      };
      audio.addEventListener("timeupdate", maj);
      audio.addEventListener("loadedmetadata", maj);
      const bouton = lecteur.querySelector("[data-pa-play]");
      audio.addEventListener("play", () => { bouton.innerHTML = PA_ICONE_PAUSE; bouton.setAttribute("aria-label", "Mettre en pause"); });
      audio.addEventListener("pause", () => { bouton.innerHTML = PA_ICONE_PLAY; bouton.setAttribute("aria-label", "Écouter l'épisode"); });
    }
    if (play) { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); }
    else if (barre && audio.duration) {
      const r = barre.getBoundingClientRect();
      audio.currentTime = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * audio.duration;
    }
  });
  page.addEventListener("change", (ev) => {
    if (ev.target.matches("[data-pa-tri]")) { PASSE_TRI = ev.target.value; passeAfficher(""); }
  });
  page.addEventListener("scroll", (ev) => {
    const car = ev.target;
    if (!car.classList || !car.classList.contains("pa-carrousel")) return;
    const [g, d] = page.querySelectorAll("[data-pa-defile]");
    if (g) g.disabled = car.scrollLeft < 4;
    if (d) d.disabled = car.scrollLeft + car.clientWidth > car.scrollWidth - 4;
  }, true);
})();
// Un épisode « bientot » dont la date de sortie est arrivée s'ouvre tout seul (heure de Paris).
function passeOuvrir(d) {
  const ajd = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  ((d && d.episodes) || []).forEach((e) => { if (e.statut === "bientot" && e.audio && e.sortie_le && e.sortie_le <= ajd) { e.statut = "publie"; e.publie_le = e.publie_le || e.sortie_le; } });
  return d;
}
frais("passe.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
  PASSE = passeOuvrir(d) || { episodes: [] };
  if (PASSE_ATTENTE !== null) { passeAfficher(PASSE_ATTENTE); PASSE_ATTENTE = null; }
  else if ((location.hash || "").slice(1).startsWith("passe")) passeAfficher((location.hash || "").slice(7));
});


/* ---------- Le réglage « Temps de lecture » (cloche) ---------- */
(function reglageDuree() {
  const choix = [...document.querySelectorAll('input[name="iris-duree"]')];
  if (!choix.length) return;
  const actuel = lireDuree();
  choix.forEach((c) => {
    c.checked = c.value === actuel;
    c.addEventListener("change", () => {
      try { localStorage.setItem(DUREE_CLE, c.value); } catch (e) { /* navigation privée */ }
      Object.keys(MODES).forEach((k) => delete MODES[k]);   // le nouveau réglage vaut pour les prochains articles ouverts
    });
  });
})();

/* ---------- « L'essentiel du jour en 2 minutes » : les stories d'Iris ----------
   Seulement ce qui est nouveau depuis la dernière fois (mémorisé sur l'appareil), à son rythme :
   aucun défilement automatique. La météo dit « pas de mesure récente » quand la sonde n'a pas tourné. */
const ESS_VU = "iris-essentiel-vu";
const echapE = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const texteSeul = (h) => propre(h).replace(/<br\s*\/?>/g, " ").replace(/<\/?mark>/g, "").replace(/\s+/g, " ").replace(/ \./g, ".").trim();
function diapositivesEssentiel() {
  let vu = null;
  try { vu = localStorage.getItem(ESS_VU); } catch (e) { /* */ }
  const depuis = vu || new Date(Date.now() - 2 * 864e5).toISOString();
  const nouveau = (x) => String(x.publie_le || (x.date ? x.date + "T23:59:59" : "")) > depuis;
  const d = [];
  const m = IRIS_METEO;
  if (m && (m.fournisseurs || []).length && document.body.dataset.plan === "premium") {   // Ma Météo est réservée à Pro
    const recente = Date.now() - new Date(m.genere_le) < 3 * 3600e3;
    d.push({ type: "meteo", kicker: "La météo des IA", titre: recente ? (m.phrase || "La météo du jour") : "Pas de mesure récente",
      lignes: m.fournisseurs.map((f) => [f.nom_court || f.nom, recente ? (METEO_MOT[f.etat] || "Pas de mesure.").replace(/\.$/, "") : "pas de mesure récente"]),
      note: recente ? `Mesures de la sonde Iris, ${ilYa(m.genere_le)}.` : `Dernière mesure de la sonde ${ilYa(m.genere_le)}.`, lien: "#meteo", libelle: "Voir la météo" });
  }
  const pub = PUB || {};
  const articles = [...(pub.une || []).map((a) => ({ ...a, rub: "À la une" })), ...(pub.tous_connectes || []).map((a) => ({ ...a, rub: "Tous connectés" }))]
    .filter((a) => a.id && a.mini && a.mini.fait && nouveau(a))
    .sort((x, y) => String(y.publie_le || y.date).localeCompare(String(x.publie_le || x.date))).slice(0, 4);
  articles.forEach((a) => d.push({ type: "article", kicker: a.rub, img: a.img, titre: texteSeul(a.title),
    texte: `${a.mini.fait} ${a.mini.consequence}`, reflexe: (a.reflexes || [])[0], lien: `#article-${a.id}`, libelle: "Lire en entier", id: a.id }));
  const det = (pub.detour || []).filter(nouveau).sort((x, y) => String(y.publie_le || "").localeCompare(String(x.publie_le || "")))[0];
  if (det) d.push({ type: "detour", kicker: `Le Détour · ${det.source}`, img: `assets/photos/${det.img}.jpg`, titre: det.title, texte: det.why, lien: det.url, externe: true, libelle: "Lire chez " + det.source });
  const P = window.PLUS || {};
  const abonne = document.body.dataset.plan !== "standard";
  const ms = (P.meteo_semaine || [])[0];
  if (ms && String(ms.id || ms.au || "") + "T23:59:59" > depuis) d.push({ type: "plus", kicker: "Le bilan de la semaine", img: ms.image,
    titre: ms.titre, texte: abonne ? ms.chapo : "Réservé aux membres et aux abonnés Pro.", lien: "#plus-meteo", libelle: abonne ? "Lire le bilan" : "Devenir Membre" });
  const es = (P.et_si || [])[0];
  if (es && String(es.publie_le || "") + "T23:59:59" > depuis) d.push({ type: "plus", kicker: "Un scénario à explorer · Et si… ?", img: es.image,
    titre: es.question, texte: abonne ? (es.en_bref || []).slice(0, 2).map((x) => (x && x.texte) || x).join(" ") : "Réservé aux membres et aux abonnés Pro.", lien: abonne ? `#plus-etsi-${es.id}` : "#plus", libelle: abonne ? "Lire l'analyse" : "Découvrir les scénarios" });
  if (d.every((x) => x.type === "meteo")) d.push({ type: "rien", titre: "Rien de neuf depuis votre dernière visite.", texte: "Iris publie quand il y a quelque chose à dire. Revenez demain matin." });
  const rs = [...(pub.tous_connectes || [])].filter((a) => a.reflexe_semaine).sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")))[0];
  d.push({ type: "fin", titre: "Vous êtes à jour.", texte: rs ? `Le réflexe de la semaine : <b>${echapE(rs.reflexe_semaine.titre)}.</b> ${echapE(rs.reflexe_semaine.texte)}` : "L'essentiel d'Iris en 2 minutes, chaque jour." });
  return d;
}
(function essentiel() {
  const ecran = document.getElementById("essentiel");
  if (!ecran) return;
  const barres = document.getElementById("ess-barres");
  const zone = document.getElementById("ess-slide");
  const lire = document.getElementById("ess-lire");
  const suivant = document.getElementById("ess-suivant");
  const precedent = document.getElementById("ess-precedent");
  let d = [], i = 0, dernierFocus = null, fini = false;
  const peindre = () => {
    const s = d[i];
    barres.innerHTML = d.map((_, k) => `<span class="${k <= i ? "on" : ""}"></span>`).join("");
    const img = s.img ? `<div class="ess-img" style="background-image:url('${echapE(s.img)}')" role="img" aria-label=""></div>` : "";
    if (s.type === "meteo") zone.innerHTML = `<span class="ess-tag ess-tag-j">${s.kicker}</span><h2>${echapE(s.titre)}</h2>
      <ul class="ess-meteo">${s.lignes.map(([n, e]) => `<li><b>${echapE(n)}</b><span>${echapE(e)}</span></li>`).join("")}</ul><p class="ess-petit">${s.note}</p>`;
    else if (s.type === "fin" || s.type === "rien") zone.innerHTML = `<div class="ess-barre-j"></div><h2>${echapE(s.titre)}</h2><p>${s.texte}</p>`;
    else zone.innerHTML = `${img}<span class="ess-tag">${echapE(s.kicker)}</span><h2>${echapE(s.titre)}</h2><p>${echapE(s.texte)}</p>
      ${s.reflexe ? `<p class="ess-reflexe"><b>Le bon réflexe :</b> ${propre(s.reflexe)}</p>` : ""}`;
    lire.hidden = !s.lien;
    lire.textContent = s.libelle || "";
    precedent.disabled = i === 0;
    suivant.textContent = i === d.length - 1 ? "Terminer" : "Suivant";
    if (s.type === "fin" && !fini) {
      fini = true;
      try { localStorage.setItem(ESS_VU, new Date().toISOString()); } catch (e) { /* */ }
      compterEvenement("stories_fin", "article-essentiel");
    }
  };
  const ouvrir = () => {
    d = diapositivesEssentiel(); i = 0; fini = false;
    dernierFocus = document.activeElement;
    ecran.hidden = false;
    document.body.classList.add("ess-ouvert");
    peindre();
    compterEvenement("stories_debut", "article-essentiel");
    ecran.querySelector("[data-fermer-essentiel]").focus();
  };
  const fermer = () => {
    ecran.hidden = true;
    document.body.classList.remove("ess-ouvert");
    if (dernierFocus) dernierFocus.focus();
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-ouvrir-essentiel]")) { e.preventDefault(); ouvrir(); }
    else if (e.target.closest("[data-fermer-essentiel]")) fermer();
  });
  suivant.addEventListener("click", () => { if (i < d.length - 1) { i++; peindre(); } else fermer(); });
  precedent.addEventListener("click", () => { if (i > 0) { i--; peindre(); } });
  lire.addEventListener("click", () => {
    const s = d[i];
    if (!s || !s.lien) return;
    if (s.externe) { window.open(s.lien, "_blank", "noopener"); return; }
    if (s.id) MODES[s.id] = "long";
    fermer();
    location.hash = s.lien;
  });
  document.addEventListener("keydown", (e) => {
    if (ecran.hidden) return;
    if (e.key === "Escape") fermer();
    else if (e.key === "ArrowRight") suivant.click();
    else if (e.key === "ArrowLeft") precedent.click();
  });
})();


/* ---------- Le mercato de l'IA : qui quitte qui (encadré de l'À la une) ----------
   Une ligne = un changement de fournisseur annoncé publiquement, avec sa source (iris/mercato.json, lu en direct).
   « Ce qu'elle dit » reste ce que l'entreprise affirme : jamais présenté comme un fait. */
function htmlSur(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function moisCourt(aaaaMm) {
  const [a, m] = String(aaaaMm || "").split("-").map(Number);
  return a && m ? `${MOIS[m - 1]} ${a}` : "";
}
// L'identifiant d'un mouvement : le même calcul que sonde/cartes.py (cartes partageables, votes).
function slugIris(t) {
  return String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function idMercato(x) {   // même calcul que sonde/cartes.py (identifiant)
  return slugIris(`${x.entreprise || ""}-${x.date || ""}-${x.pour || ""}`).slice(0, 80);
}
// Une annonce de Côté fournisseurs : sa date et qui (même calcul que sonde/alerte_fournisseurs.py, ancre).
function cleAnnonce(x) {
  return slugIris(`${x.date || ""}-${x.qui || ""}`).slice(0, 60);
}
const partagerCarte = (x) => `<button type="button" class="mx-partager" data-partager-carte="${idMercato(x)}" data-nom="${htmlSur(x.entreprise)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>Partager la carte « C'est signé. »</button>`;
// Une ligne du mercato. complet : avec « Ce qu'elle dit » et la source (tableau complet).
// Un mouvement d'un mois passé, annoncé bien plus tard (31/12/2026 : contrats du Resah conclus en novembre, rendus
// publics le 31 décembre) : on le dit, sinon le « En direct » du bandeau ne se retrouve nulle part dans la liste.
function annonceTardive(x, jour = new Date()) {
  const a = String((x.source || {}).date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || a.slice(0, 7) <= String(x.date || "").slice(0, 7)) return "";
  const ecart = Math.round((Date.parse(jour.toISOString().slice(0, 10)) - Date.parse(a)) / 864e5);
  const quand = ecart === 0 ? "aujourd'hui" : ecart === 1 ? "hier"
    : "le " + new Date(a + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return ` · <em class="mx-annonce${ecart >= 0 && ecart <= 2 ? " mx-annonce-neuf" : ""}">annoncé ${quand}</em>`;
}
function ligneMercato(x, complet) {
  const tampon = x.annonce === "entreprise" ? '<span class="mx-tampon mx-officiel" title="Annoncé par l\'entreprise">Officiel</span>'
    : x.annonce === "presse" ? '<span class="mx-tampon mx-presse" title="Rapporté par un média">Presse</span>' : "";
  return `<li class="mx" data-mx="${idMercato(x)}">${tampon}
      <div class="mx-top"><b>${htmlSur(x.entreprise)}</b><span>${htmlSur(x.secteur)} · ${htmlSur(x.pays)} · ${moisCourt(x.date)}${annonceTardive(x)}</span></div>
      <div class="mx-move">${(x.quitte || []).length
        ? `<span class="mx-from">${htmlSur(x.quitte.join(", "))}</span><span class="mx-arrow" aria-label="vers">→</span>`
        : `<span class="mx-signe">Signe avec</span>`}<span class="mx-to">${htmlSur(x.pour)}</span></div>
      ${x.en_partie || complet ? `<p class="mx-how">${complet ? htmlSur(x.comment) : ""}${x.en_partie ? ' <em class="mx-partie">en partie</em>' : ""}</p>` : ""}
      ${complet ? `<div class="mx-dit">${x.dit ? `<p><b>Ce qu'elle dit.</b> ${htmlSur(x.dit)}</p>` : ""}${x.source && /^https:\/\//.test(x.source.url || "") ? `<a href="${htmlSur(x.source.url)}" target="_blank" rel="noopener">Source : ${htmlSur(x.source.media)} ↗</a>` : ""}${partagerCarte(x)}</div>` : ""}
    </li>`;
}
function constatMercato(t) {
  const noms = { chine: "chinois", usa: "américains", europe: "européens" };
  const parOrigine = {};
  t.forEach((x) => { parOrigine[x.pour_origine] = (parOrigine[x.pour_origine] || 0) + 1; });
  const [orig, nb] = Object.entries(parOrigine).sort((a, b) => b[1] - a[1])[0] || [];
  return nb > 1 && noms[orig] ? `<p class="mx-constat"><b>${nb} mouvements sur ${t.length}</b> vont vers des modèles ${noms[orig]}.</p>` : "";
}
/* ---------- Le bilan du mercato en graphiques (tableau complet) ----------
   Trois graphiques simples, calculés sur iris/mercato.json : vers où vont les entreprises (origine des modèles
   choisis), qui gagne et qui perd (arrivées et départs par fournisseur), et le rythme mois par mois.
   Des comptes, pas des pourcentages : avec une douzaine de mouvements, un pourcentage ferait croire à une mesure. */
const ORIGINES = [["usa", "États-Unis"], ["europe", "Europe"], ["chine", "Chine"], ["autre", "Autre"]];
// Modèle ou produit → fournisseur, pour compter le mercato par fournisseur quand « pour_fournisseurs » manque.
// Un mouvement vers plusieurs modèles (« ChatGPT, Gemini et Claude ») donne plusieurs fournisseurs, dans l'ordre du texte.
const MODELES_FOURNISSEURS = [
  [/\b(mistral|le chat|codestral)\b/i, "Mistral"], [/\b(claude|anthropic)\b/i, "Anthropic"],
  [/\b(chatgpt|openai|gpt-?oss)\b|\bGPT\b/i, "OpenAI"], [/\b(gemini|gemma|google|vertex)\b/i, "Google"],
  [/\b(llama|meta|muse)\b/i, "Meta"], [/\b(nemotron|nvidia)\b/i, "Nvidia"], [/\b(qwen|alibaba)\b/i, "Alibaba"],
  [/\b(glm|z\.ai|zhipu)\b/i, "Z.ai"], [/\b(kimi|moonshot)\b/i, "Moonshot"], [/\bdeepseek\b/i, "DeepSeek"],
  [/\bMAI\b|\b(microsoft|copilot)\b/, "Microsoft"], [/\b(ovhcloud|olala)\b/i, "OVHcloud"], [/\b(grok|xai)\b/i, "xAI"],
  [/\b(cohere)\b/i, "Cohere"], [/\bscaleway\b/i, "Scaleway"], [/\baleph alpha\b/i, "Aleph Alpha"],
  [/\b(amazon|bedrock)\b/i, "Amazon"], [/\b(ibm|granite)\b/i, "IBM"], [/\bperplexity\b/i, "Perplexity"],
];
function fournisseursDuPour(x) {
  if (Array.isArray(x.pour_fournisseurs) && x.pour_fournisseurs.length) return [...new Set(x.pour_fournisseurs)];
  const texte = String(x.pour || "");
  const trouves = MODELES_FOURNISSEURS
    .map(([re, nom]) => { const m = texte.match(re); return m ? [m.index, nom] : null; })
    .filter(Boolean).sort((a, b) => a[0] - b[0]).map(([, nom]) => nom);
  if (trouves.length) return [...new Set(trouves)];
  // « Praxy (France), Docnote (Suisse) et Tandem Health (Suède) » : plusieurs fournisseurs, chacun avec son pays
  // (31/12/2026 : seul Praxy marquait ses points). Même règle que sonde/mercato.py (arrivees_ligue).
  const morceaux = texte.split(/,\s*|\s+et\s+/).map((m) => m.match(/^\s*([^()]+?)\s*\([^()]*\)\s*$/));
  if (morceaux.length > 1 && morceaux.every(Boolean)) return [...new Set(morceaux.map((m) => m[1].trim()))];
  return [fournisseurDuPour(texte)];
}
function fournisseurDuPour(p) {
  const s = String(p || "");
  const m = s.match(/\(([^)]*)\)/);
  let nom = m && m[1].includes(",") ? m[1].split(",")[0] : s.replace(/\s*\(.*$/, "");
  nom = nom.trim().replace(/^Mistral AI$/, "Mistral");
  return nom;
}
function bilanMercato(tous, jour = new Date()) {
  // Le bilan de l'année en cours (en janvier, tant que l'année est vide : celui de l'année d'avant).
  let annee = jour.getFullYear();
  const deLAnnee = (a) => tous.filter((x) => String(x.date || dateMouvement(x)).startsWith(String(a)));
  if (deLAnnee(annee).length < 3 && deLAnnee(annee - 1).length >= 3) annee -= 1;
  const t = deLAnnee(annee);
  if (t.length < 3) return "";
  const debut = t.map((x) => String(x.date || dateMouvement(x)).slice(0, 7)).sort()[0];
  const depuis = debut && !debut.endsWith("-01")
    ? `, depuis ${new Date(debut + "-15T12:00").toLocaleDateString("fr-FR", { month: "long" })}` : "";
  const pc = (n) => Math.round((n / t.length) * 100) + " %";
  const orig = (x) => (ORIGINES.some(([k]) => k === x.pour_origine) ? x.pour_origine : "autre");
  // 1. Vers où
  const parOrig = {}; t.forEach((x) => { parOrig[orig(x)] = (parOrig[orig(x)] || 0) + 1; });
  const barre = ORIGINES.filter(([k]) => parOrig[k]).map(([k, nom]) =>
    `<span class="mbi-seg mbi-${k}" style="flex-grow:${parOrig[k]}" title="${nom} : ${parOrig[k]} transfert${parOrig[k] > 1 ? "s" : ""}"><b>${pc(parOrig[k])}</b> <span class="mbi-seg-nom">${nom}</span></span>`).join("");
  // 2. Qui gagne, qui perd
  const solde = {};
  const ajoute = (n, cle) => { if (!n || /mod[eè]les lou[eé]s/i.test(n)) return; solde[n] = solde[n] || { gagne: 0, perd: 0 }; solde[n][cle]++; };
  // Par fournisseur, jamais par modèle : une entreprise qui en choisit plusieurs compte pour chacun (pour_fournisseurs).
  const PAS_UN_FOURNISSEUR = /^(modèles? loués?|ses? propres? modèles?)$/i;
  t.forEach((x) => {
    fournisseursDuPour(x).forEach((f) => ajoute(f, "gagne"));
    (x.quitte || []).map((q) => String(q).replace(/^Mistral AI$/, "Mistral")).filter((q) => !PAS_UN_FOURNISSEUR.test(q.trim())).forEach((q) => ajoute(q, "perd"));
  });
  // Les 14 fournisseurs les plus concernés (arrivées + départs), du plus choisi au moins choisi.
  // Dans l'ordre du classement de la Ligue IA, pour faire écho à l'onglet Classement.
  const L = ligueMercato(t, jour);
  const rangs = Object.fromEntries((L ? L.lignes : []).map((r) => [r.nom, r.rang]));
  const lignes = Object.entries(solde).sort((a, b) => (b[1].gagne + b[1].perd) - (a[1].gagne + a[1].perd)).slice(0, 14)
    .sort((a, b) => (rangs[a[0]] ?? 99) - (rangs[b[0]] ?? 99) || b[1].gagne - a[1].gagne || a[1].perd - b[1].perd || a[0].localeCompare(b[0], "fr"));
  const max = Math.max(1, ...lignes.map(([, v]) => Math.max(v.gagne, v.perd)));
  const ligneQui = (n, v) => `<span class="mbx-n">${n}</span>
      <span class="mbx-b"><i class="mbx-g" style="width:${(v.gagne / (max + 1)) * 100}%"></i>${v.perd ? `<i class="mbx-p" style="width:${(v.perd / (max + 1)) * 100}%"></i>` : ""}</span>
      <span class="mbx-v">${v.gagne ? "+" + v.gagne : ""}</span><span class="mbx-v mbx-v-p">${v.perd ? "−" + v.perd : ""}</span>`;
  const seuls = lignes.filter(([, v]) => v.gagne === 1 && !v.perd);
  const qui = lignes.filter((l) => !seuls.includes(l)).map(([n, v]) => ligneQui(htmlSur(n), v)).join("")
    + (seuls.length > 1 ? `<span class="mbx-n mbx-promus">Les promus<small>${seuls.map(([n]) => htmlSur(n)).join(", ")} · +1 chacun</small></span>
      <span class="mbx-b"><i class="mbx-g" style="width:${(1 / (max + 1)) * 100}%"></i></span><span class="mbx-v">+1</span><span class="mbx-v mbx-v-p"></span>`
      : seuls.map(([n, v]) => ligneQui(htmlSur(n), v)).join(""));
  // 3. Mois par mois : de janvier au dernier mois de l'année, sans trou (un mois sans mouvement compte aussi)
  const parMois = {};
  t.forEach((x) => { const m = String(x.date || dateMouvement(x)).slice(0, 7); if (m.length === 7) { parMois[m] = parMois[m] || {}; parMois[m][orig(x)] = (parMois[m][orig(x)] || 0) + 1; } });
  const dernier = Object.keys(parMois).sort().pop();
  const mois = [];
  if (dernier) for (let m = 1; m <= Number(dernier.slice(5, 7)); m++) mois.push(`${annee}-${String(m).padStart(2, "0")}`);
  mois.forEach((m) => { parMois[m] = parMois[m] || {}; });
  const hautMax = Math.max(1, ...mois.map((m) => Object.values(parMois[m]).reduce((a, b) => a + b, 0)));
  const unite = Math.min(19, 150 / hautMax);
  const colonnes = mois.map((m) => {
    const tot = Object.values(parMois[m]).reduce((a, b) => a + b, 0);
    const pile = tot ? ORIGINES.filter(([k]) => parMois[m][k]).map(([k]) => `<i class="mbx-c-${k}" style="height:${Math.max(2, parMois[m][k] * unite - 2)}px"></i>`).join("") : `<i class="mbx-c-vide"></i>`;
    return `<div class="mbx-col${tot ? "" : " mbx-col-vide"}"><b>${tot}</b><span class="mbx-pile">${pile}</span></div>`;
  }).join("");
  const nomsMois = mois.map((m) => `<span>${new Date(m + "-15T12:00").toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}</span>`).join("");
  const regions = ORIGINES.filter(([k]) => parOrig[k]);
  const finMois = dernier ? new Date(dernier + "-15T12:00").toLocaleDateString("fr-FR", { month: "long" }) : "";
  const course = regions.map(([k, nom]) => `<div class="mbx-carte mbx-carte-${k}"><span class="mbx-carte-nom">${nom}</span><b>${pc(parOrig[k])}</b><small>${parOrig[k]} transfert${parOrig[k] > 1 ? "s" : ""}</small></div>`).join("");
  return `<section class="mbx" aria-label="Le bilan du mercato en graphiques">
    <p class="mbx-sur">Le bilan ${annee}${depuis} · ${t.length} transferts${finMois ? `, jusqu'à ${finMois}` : ""} <span aria-hidden="true"></span></p>
    <div class="mbx-bloc"><div class="mbx-tete"><h4>La course des régions</h4><p>Vers quels modèles partent les entreprises</p></div>
      <div class="mbx-cartes">${course}</div></div>
    <div class="mbx-deux">
      <div class="mbx-bloc"><h4>Mois par mois</h4><p class="mbx-sous">Selon la région du modèle choisi.</p>
        <div class="mbx-mois">${colonnes}</div><div class="mbx-noms">${nomsMois}</div>
        <p class="mbx-leg">${regions.map(([k, n]) => `<span><i class="mbx-c-${k}"></i>${n}</span>`).join("")}</p></div>
      <div class="mbx-bloc"><h4>Arrivées et départs</h4><p class="mbx-sous">Entreprises arrivées et parties, dans l'ordre du classement.</p>
        <div class="mbx-qui"><span></span><span></span><span class="mbx-h">Arr.</span><span class="mbx-h">Dép.</span>${qui}</div></div>
    </div>
  </section>`;
}
/* ---------- La Ligue IA (tableau complet du mercato, onglet « Classement ») ----------
   Le championnat des fournisseurs d'IA : +3 points par entreprise qui en choisit un, −3 par entreprise qui le quitte.
   Tout est calculé à partir de mercato.json : aucun point sans transfert public et sourcé. */
const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const ORIGINE_FOURNISSEUR = {
  Mistral: "europe", OVHcloud: "europe", Scaleway: "europe", "Aleph Alpha": "europe",
  Anthropic: "usa", OpenAI: "usa", Google: "usa", Meta: "usa", Microsoft: "usa", Nvidia: "usa", xAI: "usa",
  Amazon: "usa", IBM: "usa", Perplexity: "usa",
  Alibaba: "chine", DeepSeek: "chine", Moonshot: "chine", "Z.ai": "chine",
};
const LIGUE_PAS_UN_FOURNISSEUR = /^(modèles? loués?|ses? propres? modèles?)$/i;
const moisDe = (x) => String(x.date || dateMouvement(x)).slice(0, 7);
const ordreChrono = (a, b) => moisDe(a).localeCompare(moisDe(b)) || dateMouvement(a).localeCompare(dateMouvement(b));
function arriveesDe(x) {
  return fournisseursDuPour(x).filter((f) => f && !/mod[eè]les lou[eé]s/i.test(f) && !LIGUE_PAS_UN_FOURNISSEUR.test(f.trim()));
}
function departsDe(x) {
  return (x.quitte || []).map((q) => String(q).trim().replace(/^Mistral AI$/, "Mistral"))
    .filter((q) => q && !/mod[eè]les lou[eé]s/i.test(q) && !LIGUE_PAS_UN_FOURNISSEUR.test(q));
}
// Le classement d'une liste de mouvements (dans l'ordre chronologique).
function classementLigue(mouvements) {
  const s = {};
  const note = (n, r, x) => {
    s[n] = s[n] || { nom: n, arr: 0, dep: 0, matchs: [] };
    s[n][r === "V" ? "arr" : "dep"]++;
    s[n].matchs.push({ r, x });
  };
  mouvements.forEach((x) => { arriveesDe(x).forEach((f) => note(f, "V", x)); departsDe(x).forEach((f) => note(f, "D", x)); });
  const l = Object.values(s).map((v) => ({ ...v, pts: 3 * (v.arr - v.dep), mj: v.arr + v.dep }));
  const devant = (a, b) => a.pts > b.pts || (a.pts === b.pts && (a.arr > b.arr || (a.arr === b.arr && a.dep < b.dep)));
  const pareil = (a, b) => a.pts === b.pts && a.arr === b.arr && a.dep === b.dep;
  l.forEach((r) => {
    r.rang = 1 + l.filter((o) => devant(o, r)).length;
    r.egalite = l.some((o) => o !== r && pareil(o, r));
  });
  return l.sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom, "fr"));
}
// La saison (l'année en cours, ou l'année d'avant en janvier tant qu'elle est vide), son classement et ce qui l'entoure.
function ligueMercato(tous, jour = new Date()) {
  let annee = jour.getFullYear();
  const deLAnnee = (a) => tous.filter((x) => moisDe(x).startsWith(String(a)));
  if (deLAnnee(annee).length < 3 && deLAnnee(annee - 1).length >= 3) annee -= 1;
  const t = deLAnnee(annee).sort(ordreChrono);
  if (t.length < 3) return null;
  const dernierMois = moisDe(t[t.length - 1]);
  const journee = Number(dernierMois.slice(5, 7));
  const lignes = classementLigue(t);
  const avant = classementLigue(t.filter((x) => moisDe(x) !== dernierMois));
  const rangAvant = Object.fromEntries(avant.map((r) => [r.nom, r.rang]));
  lignes.forEach((r) => {
    r.ev = r.nom in rangAvant ? rangAvant[r.nom] - r.rang : null;
    // Pas dans la liste ? L'origine que donnent ses transferts (« pour_origine »), si elles disent toutes la même chose
    // (31/12/2026 : Praxy, Nabla, DrugOptimal… arrivés sans badge alors que le mercato les dit européens).
    const dits = [...new Set(r.matchs.filter((m) => m.r === "V").map((m) => m.x && m.x.pour_origine).filter((o) => ["usa", "europe", "chine"].includes(o)))];
    r.origine = ORIGINE_FOURNISSEUR[r.nom] || (dits.length === 1 ? dits[0] : null);
    r.forme = r.matchs.slice(-5);
  });
  // Le récit du mois, façon commentateur sportif mais toujours factuel : le leader, la plus forte montée,
  // la plus forte baisse, les nouveaux venus. Les tournures changent d'un mois à l'autre (v).
  const duMois = t.filter((x) => moisDe(x) === dernierMois);
  const ordinal = (n) => (n === 1 ? "1<sup>re</sup>" : `${n}<sup>e</sup>`);
  const v = (l) => l[journee % l.length];
  const nom = (r) => htmlSur(r.nom);
  const recit = [];
  const tetes = lignes.filter((r) => r.rang === 1);
  const anciennesTetes = avant.filter((r) => r.rang === 1).map((r) => r.nom);
  const nouveauLeader = avant.length && tetes.length === 1 && !anciennesTetes.includes(tetes[0].nom) ? tetes[0] : null;
  if (nouveauLeader) recit.push(v([`Coup de tonnerre : ${nom(nouveauLeader)} prend la tête de la Ligue !`, `Changement de leader : ${nom(nouveauLeader)} passe en tête !`]));
  else if (tetes.length === 1 && avant.length) recit.push(v([`${nom(tetes[0])} garde son trône.`, `Rien ne bouge en haut : ${nom(tetes[0])} reste en tête.`, `${nom(tetes[0])} tient bon en tête du classement.`]));
  const monte = lignes.filter((r) => r.ev > 0 && r !== nouveauLeader).sort((a, b) => b.ev - a.ev || a.rang - b.rang)[0];
  if (monte) {
    const par = duMois.filter((x) => arriveesDe(x).includes(monte.nom));
    const grace = par.length === 1 ? ` grâce à ${htmlSur(par[0].entreprise)}` : "";
    recit.push(v([`${nom(monte)} arrache la ${ordinal(monte.rang)} place${grace}.`, `Belle remontée de ${nom(monte)}, désormais ${ordinal(monte.rang)}${grace}.`, `${nom(monte)} grimpe à la ${ordinal(monte.rang)} place${grace}.`]));
  }
  const baisse = lignes.filter((r) => r.ev < 0).sort((a, b) => a.ev - b.ev || a.rang - b.rang)[0];
  if (baisse) {
    const rangs = baisse.ev === -1 ? "d'un rang" : `de ${-baisse.ev} rangs`;
    recit.push(v([`Coup dur pour ${nom(baisse)}, qui recule ${rangs}.`, `${nom(baisse)} glisse à la ${ordinal(baisse.rang)} place.`, `${nom(baisse)} perd du terrain et recule ${rangs}.`]));
  }
  const nouveaux = lignes.filter((r) => r.ev === null);
  if (nouveaux.length) recit.push(nouveaux.length > 1
    ? `${nouveaux.slice(0, -1).map(nom).join(", ")} et ${nom(nouveaux[nouveaux.length - 1])} font leur entrée dans la Ligue.`
    : v([`Bienvenue à ${nom(nouveaux[0])} dans la Ligue !`, `${nom(nouveaux[0])} fait son entrée dans la Ligue.`]));
  // Le tournoi des géants (modèles américains, européens, chinois) : où partent les entreprises, mois après mois (origine du modèle choisi).
  const CONT = ["usa", "europe", "chine"];
  const score = { usa: 0, europe: 0, chine: 0 }, gagnes = { usa: 0, europe: 0, chine: 0 };
  const mois = [];
  for (let m = 1; m <= journee; m++) {
    const cle = `${annee}-${String(m).padStart(2, "0")}`;
    const c = { usa: 0, europe: 0, chine: 0 };
    t.filter((x) => moisDe(x) === cle && CONT.includes(x.pour_origine)).forEach((x) => { c[x.pour_origine]++; score[x.pour_origine]++; });
    const max = Math.max(...CONT.map((k) => c[k]));
    const tete = CONT.filter((k) => c[k] === max);
    const issue = max === 0 ? "vide" : tete.length > 1 ? "egal" : tete[0];
    if (CONT.includes(issue)) gagnes[issue]++;
    mois.push({ m, issue, c });
  }
  const issue = mois.length ? mois[mois.length - 1].issue : "vide";
  const AUX = { usa: "aux États-Unis", europe: "à l'Europe", chine: "à la Chine" };
  if (AUX[issue]) recit.push(`Au tournoi des géants, ${NOMS_MOIS[journee - 1]} revient ${AUX[issue]}.`);
  else if (issue === "egal") recit.push(`Au tournoi des géants, ${NOMS_MOIS[journee - 1]} se termine sur un ex æquo.`);
  return { annee, journee, t, lignes, recit, score, gagnes, mois };
}
// Les drapeaux ronds des trois régions (dessinés ici : les drapeaux en emoji ne s'affichent pas sous Windows).
function drapeau(k) {
  const etoile = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    return `${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  let d = "";
  if (k === "europe") {
    d = `<rect width="32" height="32" fill="#1F3FA8"/>` + Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return `<polygon points="${etoile(16 + 9 * Math.cos(a), 16 + 9 * Math.sin(a), 2.1)}" fill="#FFCC00"/>`;
    }).join("");
  } else if (k === "usa") {
    d = `<rect width="32" height="32" fill="#FFFFFF"/>` + Array.from({ length: 7 }, (_, i) => `<rect y="${(i * 2 * 32 / 13).toFixed(2)}" width="32" height="${(32 / 13).toFixed(2)}" fill="#C8102E"/>`).join("")
      + `<rect width="15" height="${(7 * 32 / 13).toFixed(2)}" fill="#1F2A60"/>`
      + Array.from({ length: 9 }, (_, i) => `<circle cx="${2.5 + (i % 3) * 5}" cy="${3 + Math.floor(i / 3) * 5}" r="0.9" fill="#FFFFFF"/>`).join("");
  } else if (k === "chine") {
    d = `<rect width="32" height="32" fill="#DE2910"/><polygon points="${etoile(11, 13, 6)}" fill="#FFDE00"/>`
      + [[18.5, 6.5], [21, 10.5], [21, 15.5], [18.5, 19.5]].map(([x, y]) => `<polygon points="${etoile(x, y, 1.8)}" fill="#FFDE00"/>`).join("");
  }
  return `<span class="drap" aria-hidden="true"><svg viewBox="0 0 32 32">${d}</svg></span>`;
}
const ICONES_LIGUE = {
  barres: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-9"/></svg>',
};
// Le fil en direct (25/12/2026), sous la une, à la place de la barre « Mon équipe » : les derniers contenus publiés
// (À la une, Tous connectés, Le Détour) avec leur heure, et le dernier mouvement du mercato. Il défile ; chaque ligne
// mène à sa page. Tout vient de publies.json et mercato.json : rien à saisir à la main.
function remplirFilDirect(place, mercato) {
  const pret = PUB ? Promise.resolve(PUB) : frais("publies.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  pret.then((pub) => {
    if (!pub) { place.innerHTML = ""; return; }
    const sans = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    // Seulement les nouvelles d'hier et d'aujourd'hui (heure de l'appareil).
    const auj = new Date().toDateString(), hier = new Date(Date.now() - 864e5).toDateString();
    const recent = (q) => { const d = new Date(q); return !isNaN(d) && (d.toDateString() === auj || d.toDateString() === hier); };
    const items = [
      ...(pub.une || []).map((a) => ({ q: a.publie_le, rub: "À la une", t: sans(a.title), l: `#article-${a.id}` })),
      ...(pub.tous_connectes || []).map((a) => ({ q: a.publie_le, rub: "Tous connectés", t: sans(a.title), l: `#article-${a.id}` })),
      ...(pub.detour || []).map((a) => ({ q: a.publie_le, rub: "Le Détour" + (a.source ? " · " + a.source : ""), t: sans(a.title), l: "#detour" })),
    ].filter((x) => x.q && x.t && recent(x.q)).sort((a, b) => String(b.q).localeCompare(String(a.q))).slice(0, 16);
    // Le mercato n'entre que s'il est daté au jour près, d'hier ou d'aujourd'hui.
    const m = ((mercato && mercato.transferts) || []).find((t) => t && /^\d{4}-\d{2}-\d{2}/.test(t.date || "") && recent(t.date));
    if (m && m.entreprise && m.pour) items.push({ q: m.date, rub: "Mercato", t: `${m.entreprise} choisit ${m.pour.replace(/\s*\(.*$/, "")}`, l: "#fournisseurs" });
    if (!items.length) { place.innerHTML = ""; return; }
    const quand = (q) => {
      if (!q) return "";
      const d = new Date(q);
      if (isNaN(d)) return "";
      if (d.toDateString() === auj) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      if (d.toDateString() === hier) return "Hier";
      return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    };
    // 29/12/2026 (piste 1 choisie par Emmanuelle) : une seule ligne partout, l'heure puis le titre ; la rubrique reste pour les lecteurs d'écran.
    const ligne = (x, cache) => `<a class="fd-it" href="${echap(x.l)}"${cache ? ' tabindex="-1" aria-hidden="true"' : ""}>${quand(x.q) ? `<time>${quand(x.q)}</time>` : ""}<span class="fd-rub">${echap(x.rub)} : </span><b>${echap(x.t)}</b></a>`;
    place.innerHTML = `<section class="fd" aria-label="Le fil en direct">
      <p class="fd-tete"><span class="fd-pt" aria-hidden="true"></span><span class="fd-mot-l">En direct</span><span class="fd-mot-c" aria-hidden="true">Direct</span></p>
      <div class="fd-rail"><div class="fd-piste" style="--fd-duree:${Math.max(40, items.length * 9)}s">${items.map((x) => ligne(x)).join("")}${items.map((x) => ligne(x, true)).join("")}</div></div>
      <button type="button" class="fd-pause" aria-label="Mettre en pause le défilement" data-fd-pause>❚❚</button>
    </section>`;
  });
}
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-fd-pause]");
  if (!b) return;
  const piste = b.closest(".fd").querySelector(".fd-piste"), arret = !piste.classList.contains("fd-arret");
  piste.classList.toggle("fd-arret", arret);
  b.textContent = arret ? "▶" : "❚❚";
  b.setAttribute("aria-label", arret ? "Relancer le défilement" : "Mettre en pause le défilement");
});
function rendreLigue(L) {
  const ORIG = { usa: ["États-Unis", "or-us"], europe: ["Europe", "or-eu"], chine: ["Chine", "or-cn"] };
  const signe = (n) => (n < 0 ? "−" + -n : String(n));
  const forme = (r) => '<i class="lg-f lg-vide"></i>'.repeat(5 - r.forme.length) + r.forme.map((f) =>
    `<i class="lg-f lg-${f.r}" title="${htmlSur(f.x.entreprise)} (${f.r === "V" ? "arrivée" : "départ"})">${f.r === "V" ? "✓" : "✕"}</i>`).join("");
  const ev = (r) => (r.ev === null ? '<span class="lg-ev lg-new">nouveau</span>'
    : r.ev > 0 ? `<span class="lg-ev lg-up" title="${r.ev} rang(s) gagné(s)">▲${r.ev}</span>`
    : r.ev < 0 ? `<span class="lg-ev lg-dn" title="${-r.ev} rang(s) perdu(s)">▼${-r.ev}</span>` : '<span class="lg-ev">–</span>');
  const badge = (o) => (o ? `<em class="lg-o ${ORIG[o][1]}">${ORIG[o][0]}</em>` : "");
  const dernierRang = L.lignes.length ? L.lignes[L.lignes.length - 1].rang : 0;
  const ligne = (r) => `<div class="lg-l${r.rang === 1 ? " lg-tete" : ""}${r.rang === dernierRang && r.pts < 0 ? " lg-rouge" : ""}">
      <span class="lg-r">${r.rang}${r.egalite ? "=" : ""}</span>${ev(r)}
      <span class="lg-n">${htmlSur(r.nom)}${badge(r.origine)}</span>
      <span class="lg-c">${r.arr}</span><span class="lg-c">${r.dep}</span>
      <span class="lg-c lg-p">${signe(r.pts)}</span><span class="lg-forme">${forme(r)}</span></div>`;
  // Les « promus » (un seul transfert, une arrivée) : regroupés sur une ligne dès qu'ils sont trois.
  const promus = L.lignes.filter((r) => r.arr === 1 && r.dep === 0);
  const groupe = promus.length >= 3;
  let corps = "", place = false;
  L.lignes.forEach((r) => {
    if (groupe && promus.includes(r)) {
      if (place) return;
      place = true;
      corps += `<details class="lg-promus"><summary>
        <span class="lg-r">${r.rang}=</span><span class="lg-ev">–</span>
        <span class="lg-n">Les promus <small>${promus.length} fournisseurs · 1 transfert chacun</small></span>
        <span class="lg-c">1</span><span class="lg-c">0</span><span class="lg-c lg-p">3</span>
        <span class="lg-noms">${promus.map((p) => htmlSur(p.nom)).join(", ")} <b>Voir</b></span></summary>${promus.map(ligne).join("")}</details>`;
      return;
    }
    corps += ligne(r);
  });
  const CONT = ["usa", "europe", "chine"].sort((a, b) => L.score[b] - L.score[a]);
  return `<div class="lg-t">
      <div class="lg-l lg-h"><span>#</span><span></span><span>Fournisseur</span><span class="lg-c">Arr.</span><span class="lg-c">Dép.</span><span class="lg-c">Pts</span><span>5 derniers transferts</span></div>
      ${corps}</div>
    <p class="lg-legende-forme"><span><i class="lg-f lg-V">✓</i> une entreprise arrive</span><span><i class="lg-f lg-D">✕</i> une entreprise part</span><span>5 derniers transferts, du plus ancien au plus récent</span></p>
    <section class="lg-continents lg-tg" aria-label="Le tournoi des géants">
      <div class="tg-tete"><h3 class="tg-titre">Le tournoi<br/><span class="tg-ligne">des géants<span class="tg-trait" aria-hidden="true"></span></span></h3>
        <p class="tg-sous">Qui attire le plus d'entreprises aujourd'hui&nbsp;?</p></div>
      ${carteTournoi(L.score)}
      <div class="tg-recit"><button type="button" class="tg-voir" data-onglet="stats">Voir l'évolution →</button></div>
      <p class="tg-iceberg"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M4 21 L13 9 L18 14 L23 6 L36 21 Z" fill="none" stroke="#0A0A0A" stroke-width="2.4" stroke-linejoin="round"/><path d="M4 21 H36 L27 30 L20 37 L13 29 Z" fill="#0A0A0A"/></svg><b>La partie visible de l'iceberg.</b><span>Ces mouvements ne reflètent qu'une fraction du marché réel de l'IA en entreprise.</span></p>
      ${retenirTournoi(L)}
    </section>
    <p class="cft-pied lg-pied"><span>Méthode : +3 points par arrivée, −3 par départ. Une entreprise qui choisit plusieurs fournisseurs compte pour chacun. « = » : à égalité de points, d'arrivées et de départs. Les flèches comparent avec le classement du mois d'avant.</span><span>${L.t.length} mouvements en ${L.annee}</span></p>`;
}
// « À retenir ce mois-ci » sous le tournoi : une phrase par région, écrite à partir des mouvements du mois (jamais à la main),
// pour commenter les chiffres. Le dernier mois qui compte au moins un mouvement ; « en novembre » si ce n'est pas le mois en cours.
function retenirTournoi(L) {
  const R = ["usa", "europe", "chine"];
  const i = L.mois.map((x) => x.issue !== "vide").lastIndexOf(true);
  if (i < 0) return "";
  const mm = L.mois[i];
  const cumul = { usa: 0, europe: 0, chine: 0 };
  L.mois.slice(0, i + 1).forEach((x) => R.forEach((r) => { cumul[r] += (x.c || {})[r] || 0; }));
  const max = Math.max(...R.map((r) => cumul[r]));
  const tete = R.filter((r) => cumul[r] === max);
  const chef = tete.length === 1 ? tete[0] : null;
  const P = {   // sujet, accords
    usa: { le: "Les États-Unis", pour: "les États-Unis", pl: true },
    europe: { le: "L'Europe", pour: "l'Europe", pl: false },
    chine: { le: "La Chine", pour: "la Chine", pl: false },
  };
  const ICONES = {
    hausse: '<path d="M6 18 L18 6 M9 6 H18 V15"/>',
    stable: '<path d="M12 4 V20 M7 20 H17 M4 8 H20 M4 8 L1.5 14 H6.5 Z M20 8 L17.5 14 H22.5 Z"/>',
    remonte: '<path d="M2 18 L9 11 L13 15 L21 7 M15 7 H21 V13"/>',
  };
  const phrase = (r) => {
    const n = (mm.c || {})[r] || 0, p = P[r], v = (sg, pl) => (p.pl ? pl : sg);
    const autres = Math.max(...R.filter((x) => x !== r).map((x) => (mm.c || {})[x] || 0));
    if (n > 0 && r === chef) return n > autres ? ["hausse", `${p.le} ${v("renforce son", "renforcent leur")} avance.`] : ["stable", `${p.le} ${v("garde", "gardent")} la tête.`];
    if (n > 0 && chef && n > ((mm.c || {})[chef] || 0)) return ["remonte", `${p.le} ${v("réduit", "réduisent")} l'écart.`];
    if (n > 0) return ["remonte", `${p.le} ${v("gagne", "gagnent")} ${n} nouveau${n > 1 ? "x" : ""} client${n > 1 ? "s" : ""}.`];
    if (r === chef) return ["stable", `${p.le} ${v("garde", "gardent")} la tête.`];
    return ["stable", `${p.le} ${v("marque", "marquent")} le pas.`];
  };
  const courant = mm.m === L.journee;
  const titre = courant ? "À retenir ce mois-ci" : `À retenir en ${NOMS_MOIS[mm.m - 1].toLowerCase()}`;
  return `<div class="tg-retenir"><span class="tg-ret-titre">${titre}</span>${R.map((r) => {
    const [ic, txt] = phrase(r);
    return `<p><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[ic]}</svg>${txt}</p>`;
  }).join("")}</div>`;
}
// Le tournoi des géants en carte : l'image de la direction artistique (assets/tournoi-carte.jpg), sans étiquettes.
// Les chiffres restent lisibles pour les lecteurs d'écran.
function carteTournoi(score) {
  const N = { usa: "États-Unis", europe: "Europe", chine: "Chine" };
  const dit = Object.entries(N).map(([r, nom]) => `${nom} ${score[r] || 0}`).join(", ");
  return `<div class="tg-carte"><img src="assets/tournoi-carte.jpg?v=2" width="1045" height="470" alt="Carte : les entreprises attirées par les États-Unis, l'Europe et la Chine (${dit})"/></div>`;
}
/* ---------- L'observatoire : « Où va l'argent de l'IA » (onglet « L'argent » de la Ligue IA) ----------
   Les montants viennent d'iris/argent.json (AI Index via Our World in Data, en dollars de 2021), lu en direct.
   La carte est celle du tournoi des géants (assets/tournoi-carte.jpg) ; ses étiquettes filtrent toute la page.
   En bas, le fil d'Iris « La carte des puissances » (fils.json), en carrousel : 3 cartes à l'affiche. */
const OB = { r: "tous", p: 1, d: null };
const OB_NOMS = { tous: "Monde", usa: "États-Unis", europe: "Europe", chine: "Chine" };
const OB_COUL = { usa: "ob-bu", europe: "ob-be", chine: "ob-bk" };
// La région d'une lecture du fil, d'après son titre (sans région : elle reste visible partout).
const OB_REGIONS = {
  chine: /(^|[^a-zà-ÿ])chin(e|ois)|shanghai|p[ée]kin|huawei|deepseek|alibaba|moonshot|kimi|ta[ïi]wan/i,
  europe: /europ|france|fran[çc]ais|mistral|ovh|minitel|scaleway|bruxelles|asml|allemagne/i,
  usa: /am[ée]ric|[ée]tats-unis|washington|nvidia|openai|google|microsoft|anthropic|amazon|meta|alexnet|deep blue|ibm|xerox|apple|silicon/i,
};
function obFormat(v) {
  return (v >= 100 ? Math.round(v).toLocaleString("fr-FR") : v.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + " Md$";
}
function remplirObservatoire(page, mercato) {
  const el = page.querySelector("[data-observatoire]");
  if (!el) return;
  const pret = OB.d ? Promise.resolve(OB.d) : frais("argent.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  pret.then((d) => {
    if (!d || !d.serie) { el.innerHTML = `<p class="ob-attente">L'observatoire n'est pas disponible pour l'instant.</p>`; return; }
    OB.d = d;
    const annee = d.mercato_annee || new Date().getFullYear();
    OB.mercato = { usa: 0, europe: 0, chine: 0 };
    ((mercato && mercato.transferts) || []).filter((x) => String(x.date || "").startsWith(String(annee))).forEach((x) => { if (x.pour_origine in OB.mercato) OB.mercato[x.pour_origine]++; });
    el.innerHTML = obSquelette(d);
    obDessiner(el);
    if (window.IrisSuite) IrisSuite.charger(ARTICLES).then(() => obFil(el)).catch(() => {});
  });
}
function obSquelette(d) {
  const maj = d.mis_a_jour ? new Date(d.mis_a_jour + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
  const src = (s) => (s ? `<a href="${echap(s.url)}" target="_blank" rel="noopener">${echap(s.label)} ↗</a>` : "");
  const S = d.sources || {};
  const puce = (k, v, nom, extra = "") => `<button type="button" data-ob-${k}="${v}" aria-pressed="false">${extra}${nom}</button>`;
  return `<div class="ob-tete">
      <div><p class="ob-sur">Observatoire de l'IA en entreprise</p><h3 class="ob-titre">Où va l'argent de l'IA<span class="ob-trait" aria-hidden="true"></span></h3>
      <p class="ob-chapo">Qui investit, où, et comment les rapports de force évoluent.</p></div>
      ${maj ? `<p class="ob-maj"><b>Dernière mise à jour</b>${maj}</p>` : ""}
    </div>
    <div class="ob-filtres" role="group" aria-label="Filtrer l'observatoire">
      <span>Région</span><div class="ob-seg">${puce("r", "tous", "Monde")}${["usa", "europe", "chine"].map((r) => puce("r", r, OB_NOMS[r], `<i class="${OB_COUL[r]}"></i>`)).join("")}</div>
      <span>Période</span><div class="ob-seg">${puce("p", 1, Object.keys(d.serie).slice(-1)[0])}${puce("p", 5, "5 ans")}${puce("p", 10, "10 ans")}</div>
    </div>
    <div class="ob-grille">
      <div class="ob-col">
        <div class="ob-boite ob-carte-boite">
          <div class="ob-carte">
            <img src="assets/tournoi-carte.jpg?v=2" width="1045" height="470" alt="Carte : un cône par région, les États-Unis, l'Europe et la Chine">
            <svg class="ob-fils" viewBox="0 0 1045 470" preserveAspectRatio="none" aria-hidden="true">
              <path data-ob-l="usa" d="M145,348 C150,230 180,150 209,118"/><path data-ob-l="europe" d="M572,328 C585,240 605,170 627,128"/><path data-ob-l="chine" d="M893,382 C870,340 800,300 752,268"/>
            </svg>
            <button type="button" class="ob-etiq" data-ob-r="usa" style="left:20%;top:5%"></button>
            <button type="button" class="ob-etiq" data-ob-r="europe" style="left:60%;top:7%"></button>
            <button type="button" class="ob-etiq" data-ob-r="chine" style="left:72%;top:36%"></button>
          </div>
          <p class="ob-legende" data-ob="legende"></p>
        </div>
        <div class="ob-boite"><div class="ob-entete"><h4>Les grandes levées</h4><span>Les fournisseurs du mercato</span></div><div data-ob="levees"></div></div>
      </div>
      <div class="ob-col">
        <div class="ob-boite"><p class="ob-dt" data-ob="total-titre"></p>
          <div class="ob-total"><b data-ob="total"></b><span class="ob-pastille" data-ob="evol"></span></div>
          <p class="ob-note" data-ob="total-note"></p></div>
        <div class="ob-boite"><p class="ob-dt">Évolution, année par année (Md$)</p><div class="ob-barres" data-ob="barres"></div>
          <p class="ob-leg"><span><i class="ob-bu"></i>États-Unis</span><span><i class="ob-be"></i>Europe</span><span><i class="ob-bk"></i>Chine</span><span><i class="ob-br"></i>reste du monde</span></p>
          <p class="ob-note">En ${echap(d.unite || "milliards de dollars")} (corrigés de l'inflation). Source : ${src(S.serie)}.${S.chine ? ` ${echap(S.chine.texte)} (${src(S.chine)})` : ""}</p></div>
      </div>
    </div>
    <section class="ob-fil" data-ob="fil" hidden>
      <div class="ob-fil-tete"><div><p class="ob-sur">Le fil d'Iris</p><h3 class="ob-fil-titre" data-ob="fil-titre">La carte des puissances</h3></div>
        <div class="ob-nav"><p data-ob="fil-duree"></p><button type="button" data-ob-nav="-1" aria-label="Lectures précédentes">←</button><button type="button" data-ob-nav="1" aria-label="Lectures suivantes">→</button></div></div>
      <ol class="ob-rail" data-ob="rail" tabindex="0" aria-label="Le fil d'Iris, à faire défiler"></ol>
      <div class="ob-points" data-ob="points" aria-hidden="true"></div>
    </section>
    <div class="ob-temps">
      <h4>Comment ça se maintient dans le temps&nbsp;?</h4>
      <div><span>À chaque grande levée</span><b>Le fil des levées</b><p>La revue du matin repère les levées d'un milliard ou plus et vérifie la source ; la rédaction l'ajoute.</p></div>
      <div><span>Chaque mois</span><b>Le lien avec le mercato</b><p>Le 1er du mois, avec la Ligue : qui lève de l'argent, et qui gagne des clients.</p></div>
      <div><span>Chaque année</span><b>Le bilan des flux</b><p>Les montants et le graphique, à chaque nouvelle édition de l'AI Index (avril).</p></div>
    </div>`;
}
function obDessiner(el) {
  const d = OB.d, S = d.sources || {}, toutes = Object.keys(d.serie).map(Number).sort((a, b) => a - b);
  const ans = toutes.slice(-OB.p), der = toutes[toutes.length - 1];
  const val = (r, a) => +((d.serie[a] || {})[r === "tous" ? "monde" : r] || 0);
  const somme = (r, l) => l.reduce((s, a) => s + val(r, a), 0);
  const periode = OB.p === 1 ? `en ${der}` : `de ${ans[0]} à ${der}`;
  const $ = (k) => el.querySelector(`[data-ob="${k}"]`);
  el.querySelectorAll("[data-ob-r]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.obR === OB.r)));
  el.querySelectorAll("[data-ob-p]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.obP === OB.p)));
  // Les étiquettes de la carte
  el.querySelectorAll(".ob-etiq").forEach((b) => {
    const r = b.dataset.obR;
    b.innerHTML = `<span class="ob-n">${OB_NOMS[r]}</span><span class="ob-m">${obFormat(somme(r, ans))}</span><span class="ob-s">investis ${periode}</span>`;
    b.classList.toggle("ob-actif", OB.r === r);
    b.classList.toggle("ob-eteint", OB.r !== "tous" && OB.r !== r);
    const l = el.querySelector(`[data-ob-l="${r}"]`);
    if (l) l.style.opacity = OB.r === "tous" || OB.r === r ? 1 : 0.15;
  });
  $("legende").textContent = `Investissement privé dans l'IA ${periode}, en dollars de 2021. Cliquez sur une région pour filtrer la page.`;
  // Le total, et l'évolution par rapport à la période d'avant
  const tot = somme(OB.r, ans), avant = toutes.filter((a) => a < ans[0]).slice(-OB.p);
  $("total-titre").textContent = `Investissement privé · ${OB_NOMS[OB.r]} · ${OB.p === 1 ? der : ans[0] + "–" + der}`;
  $("total").textContent = obFormat(tot);
  const ev = $("evol");
  if (avant.length === OB.p && somme(OB.r, avant) > 0) {
    const pct = Math.round((tot / somme(OB.r, avant) - 1) * 100);
    ev.innerHTML = `<b>${pct >= 0 ? "+" : "−"}${Math.abs(pct)} %</b>par rapport à ${OB.p === 1 ? avant[0] : avant[0] + "–" + avant[avant.length - 1]}`;
    ev.hidden = false;
  } else ev.hidden = true;
  const part = OB.r === "tous" ? "" : ` Soit ${Math.round((tot / somme("tous", ans)) * 100)} % du total mondial. Au mercato ${d.mercato_annee || ""}, ${OB.mercato[OB.r]} entreprise${OB.mercato[OB.r] > 1 ? "s ont" : " a"} choisi un modèle de cette région (<a href="#ligue" data-onglet="classement">le tournoi des géants</a>).`;
  $("total-note").innerHTML = `En dollars de 2021.${part}${S.ocde ? ` ${echap(S.ocde.texte)} (<a href="${echap(S.ocde.url)}" target="_blank" rel="noopener">${echap(S.ocde.label)} ↗</a>)` : ""}`;
  // Les barres : toutes les années, la période choisie en clair, la région choisie seule
  const max = Math.max(...toutes.map((a) => val(OB.r, a))) || 1;
  $("barres").innerHTML = toutes.map((a) => {
    const x = d.serie[a], v = val(OB.r, a);
    const parts = OB.r === "tous" ? [[x.monde - x.usa - x.europe - x.chine, "ob-br"], [x.chine, "ob-bk"], [x.europe, "ob-be"], [x.usa, "ob-bu"]] : [[v, OB_COUL[OB.r]]];
    return `<div class="ob-an${ans.includes(a) ? "" : " ob-hors"}" title="${a} : ${obFormat(v)}"><em>${v >= 10 ? Math.round(v) : v.toFixed(1).replace(".", ",")}</em>
      <span class="ob-pile">${parts.map(([h, c]) => `<i class="${c}" style="height:${Math.max(0, (h / max) * 100).toFixed(2)}%"></i>`).join("")}</span><small>${a === der ? a : "’" + String(a).slice(2)}</small></div>`;
  }).join("");
  // Les grandes levées
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const quand = (l) => l.date_texte || (/^\d{4}-\d{2}-\d{2}$/.test(l.date) ? `${+l.date.slice(8)} ${MOIS[+l.date.slice(5, 7) - 1]}` : l.date);
  const lv = (d.levees || []).filter((l) => OB.r === "tous" || l.r === OB.r);
  $("levees").innerHTML = lv.length ? lv.map((l) => `<div class="ob-lv"><span class="ob-o" aria-hidden="true"></span><span class="ob-date">${echap(quand(l))}</span>
      <span><b>${echap(l.qui)}</b> ${echap(l.quoi)} <a href="${echap(l.url)}" target="_blank" rel="noopener">${echap(l.source)} ↗</a></span><span class="ob-montant">${echap(l.montant)}</span></div>`).join("")
    : `<p class="ob-vide">Pas encore de levée d'un milliard ou plus suivie ici pour cette région.</p>`;
  obFil(el);
}
function obFil(el) {
  const c = window.IrisSuite && IrisSuite.carte();
  const sec = el.querySelector('[data-ob="fil"]');
  if (!c || !sec) return;
  const fil = (c.fils || []).find((f) => f.cle === "puissances");
  const tous = (c.noeuds || []).filter((n) => (n.fils || []).includes("puissances") && (n.type !== "histoire" || n.publie || n.date))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const n = tous.filter((x) => OB.r === "tous" || !Object.values(OB_REGIONS).some((re) => re.test(x.titre)) || OB_REGIONS[OB.r].test(x.titre));
  if (!fil || !n.length) { sec.hidden = true; return; }
  sec.hidden = false;
  el.querySelector('[data-ob="fil-titre"]').textContent = fil.nom + (OB.r === "tous" ? "" : " · " + OB_NOMS[OB.r]);
  const min = n.reduce((s, x) => s + (x.temps || 0), 0);
  el.querySelector('[data-ob="fil-duree"]').innerHTML = min ? `<b>+${min} min</b> de lecture et d'écoute` : "";
  const img = (x) => x.img || "assets/photos/geopolitique.jpg";
  const rail = el.querySelector('[data-ob="rail"]');
  rail.innerHTML = n.map((x) => {
    const bientot = x.type === "histoire" && !x.publie;
    return `<li class="sl-${x.type}"><a class="sl-carte" href="${echap(x.lien)}">
      <span class="sl-img" style="background-image:url('${echap(img(x))}')${x.pos ? `;background-position:${echap(x.pos)}` : ""}"></span>
      <span class="sl-corps"><span class="sl-rub">${echap(SL_RUBRIQUE[x.type] || "À lire")}${x.acces === "membre" ? ' <em class="sl-membre" data-acces="sans-plus">Membre</em>' : ""}</span>
      <span class="sl-t">${echap(x.titre)}</span>
      <span class="sl-meta">${bientot ? `Bientôt${x.date ? " · le " + new Date(x.date + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : ""}` : x.temps ? `<span class="ob-min">+${x.temps} min</span>` : ""}</span></span></a></li>`;
  }).join("");
  rail.scrollLeft = 0;
  requestAnimationFrame(() => obNav(el));
}
function obNav(el) {
  const rail = el.querySelector('[data-ob="rail"]');
  if (!rail) return;
  const c = rail.firstElementChild, pas = c ? c.getBoundingClientRect().width + 16 : 1;
  const fin = rail.scrollWidth - rail.clientWidth - 2;
  el.querySelectorAll("[data-ob-nav]").forEach((b) => { b.disabled = b.dataset.obNav === "-1" ? rail.scrollLeft <= 2 : rail.scrollLeft >= fin; });
  const vus = Math.max(1, Math.round(rail.clientWidth / pas)), pages = Math.max(1, rail.children.length - vus + 1), ici = Math.round(rail.scrollLeft / pas);
  el.querySelector('[data-ob="points"]').innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<i class="${i === ici ? "ob-on" : ""}"></i>`).join("") : "";
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-observatoire]");
  if (!el || !OB.d) return;
  const r = e.target.closest("[data-ob-r]"), p = e.target.closest("[data-ob-p]"), nav = e.target.closest("[data-ob-nav]");
  if (r) { OB.r = r.classList.contains("ob-etiq") && OB.r === r.dataset.obR ? "tous" : r.dataset.obR; obDessiner(el); }
  else if (p) { OB.p = +p.dataset.obP; obDessiner(el); }
  else if (nav) { const rail = el.querySelector('[data-ob="rail"]'), c = rail.firstElementChild; if (c) rail.scrollBy({ left: +nav.dataset.obNav * (c.getBoundingClientRect().width + 16), behavior: "smooth" }); }
});
document.addEventListener("scroll", (e) => { const rail = e.target.closest && e.target.closest('[data-ob="rail"]'); if (rail) requestAnimationFrame(() => obNav(rail.closest("[data-observatoire]"))); }, true);
document.addEventListener("keydown", (e) => {
  const rail = e.target.closest && e.target.closest('[data-ob="rail"]');
  if (!rail || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
  const c = rail.firstElementChild;
  if (c) rail.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * (c.getBoundingClientRect().width + 16), behavior: "smooth" });
  e.preventDefault();
});
window.addEventListener("resize", () => document.querySelectorAll("[data-observatoire]").forEach((el) => obNav(el)));
// Les transferts rangés par mois, du plus récent au plus ancien.
function journeesMercato(t) {
  const parMois = {};
  t.forEach((x) => { const m = moisDe(x); (parMois[m] = parMois[m] || []).push(x); });
  const cles = Object.keys(parMois).filter((m) => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
  let h = "";
  cles.forEach((m, i) => {
    const [a, n] = m.split("-").map(Number);
    const nb = parMois[m].length;
    h += `<li class="mx-journee"><b>${NOMS_MOIS[n - 1]} ${a}</b><span>${nb} transfert${nb > 1 ? "s" : ""}</span></li>`;
    h += parMois[m].map((x) => ligneMercato(x, true)).join("");
    const suivante = cles[i + 1];
    if (suivante && suivante.slice(0, 4) === String(a)) {
      for (let v = n - 1; v > Number(suivante.slice(5, 7)); v--) h += `<li class="mx-journee mx-j-vide"><b>${NOMS_MOIS[v - 1]} ${a}</b><span>Pas de transfert ce mois-là</span></li>`;
    }
  });
  const sansMois = t.filter((x) => !/^\d{4}-\d{2}$/.test(moisDe(x)));
  return h + sansMois.map((x) => ligneMercato(x, true)).join("");
}
function rendreMercato(d, complet = false) {
  // Du plus récent au plus ancien : mois du mouvement, puis date de l'annonce (l'ordre du fichier ne compte pas).
  const t = [...((d && d.transferts) || [])].sort((a, b) =>
    String(b.date || "").localeCompare(String(a.date || "")) || dateMouvement(b).localeCompare(dateMouvement(a)));
  if (!t.length) return "";
  const maj = d.mis_a_jour ? new Date(d.mis_a_jour + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
  if (!complet) return `<div class="mx-image" role="img" aria-label="Une main robotique déplace un pion sur un échiquier"></div>
    <div class="mx-corps">
    <p class="mx-titre">Le mercato de l'IA</p>
    ${constatMercato(t)}
    <p class="mx-legende"><span class="mx-tampon mx-officiel">Officiel</span> annoncé par l'entreprise <span class="mx-tampon mx-presse">Presse</span> rapporté par un média</p>
    <ol class="mx-list">${t.slice(0, 4).map((x) => ligneMercato(x, false)).join("")}</ol>
    <button type="button" class="mx-tout" data-ouvrir-mercato>Voir le tableau complet <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg></button>
        ${deLaSemaine(d).length ? `<button type="button" class="mx-point" data-ouvrir-point>Le point de la semaine</button>` : ""}
    </div>`;
  // Le tableau complet : la Ligue IA (classement), les transferts mois par mois et les stats (le bilan en graphiques).
  const L = ligueMercato(t);
  const onglets = [L && ["classement", "Classement"], ["journees", "Transferts"], ["stats", "L'argent"]].filter(Boolean);
  const ouvert = onglets[0][0];
  const panneau = (id, html) => `<div class="lg-panneau" data-panneau="${id}" role="tabpanel"${id === ouvert ? "" : " hidden"}>${html}</div>`;
  return `<div class="mxc-filigrane" aria-hidden="true"></div>
    <div class="mx-corps lg" data-diapo-source>
    <p class="lg-sur">Le mercato de l'IA${L ? ` · Saison ${L.annee} · Classement de ${NOMS_MOIS[L.journee - 1]}` : ""}</p>
    <p class="cf-titre lg-titre" id="ligue-titre">${L ? "La Ligue IA" : "Le mercato de l'IA"}</p>
    ${L ? `<p class="lg-intro">Le championnat des fournisseurs d'IA : chaque entreprise qui en choisit un lui rapporte <b>3 points</b>, chaque entreprise qui le quitte lui en fait perdre <b>3</b>. <mark>Que des transferts publics et sourcés.</mark></p>` : ""}
    <div class="lg-onglets" role="tablist">${onglets.map(([id, nom]) => `<button type="button" role="tab" data-onglet="${id}" aria-selected="${id === ouvert}">${nom}</button>`).join("")}</div>
    ${L ? panneau("classement", rendreLigue(L) + BOUTON_DIAPO("ligue-ia", "Partager le classement")) : ""}
    ${panneau("journees", `<p class="mx-legende"><span class="mx-tampon mx-officiel">Officiel</span> annoncé par l'entreprise <span class="mx-tampon mx-presse">Presse</span> rapporté par un média</p>
      <ol class="mx-list">${journeesMercato(t)}</ol>
      <p class="mx-pied">Une entreprise, c'est une anecdote. Plusieurs, une tendance. Chaque transfert a sa source : un changement annoncé publiquement ou rapporté par un média reconnu. « Ce qu'elle dit » est ce que l'entreprise affirme, pas un fait vérifié par Iris.${maj ? ` <span>Mis à jour le ${maj}.</span>` : ""}</p>`)}
    ${panneau("stats", `<div class="ob" data-observatoire><p class="ob-attente">Chargement de l'observatoire…</p></div>`)}
    </div>`;
}
/* ---------- La barre du mercato, en haut de l'accueil ----------
   Du dimanche au jeudi (beige) : « en direct », le dernier mouvement (badge « Nouveau » pendant 48 h) ;
   toute la barre ouvre le tableau complet. Vendredi et samedi (jaune), s'il y a eu des mouvements dans la
   semaine : le point du vendredi et le bilan (« 3 mouvements sur 6 vont vers des modèles chinois »). Le vote des lecteurs
   (« Vous auriez fait le même choix ? ») a été retiré le 1er janvier 2027 : le point est un bilan, c'est tout. */
const dateMouvement = (x) => String((x.source || {}).date || x.date || "").slice(0, 10);
function dernierMouvement(t) {
  return [...t].sort((a, b) => dateMouvement(b).localeCompare(dateMouvement(a)))[0];
}
// « Cette semaine : 3 mouvements, 2 vers l'Europe et 1 vers les États-Unis » (le point du vendredi, sans vote : 01/01/2027).
function destinationsSemaine(sem) {
  const vers = { europe: "l'Europe", usa: "les États-Unis", chine: "la Chine" };
  const par = {};
  sem.forEach((x) => { if (vers[x.pour_origine]) par[x.pour_origine] = (par[x.pour_origine] || 0) + 1; });
  const cles = Object.keys(par);
  if (cles.length === 1 && par[cles[0]] === sem.length && sem.length > 1) return `tous vers ${vers[cles[0]]}`;
  const m = Object.entries(par).sort((a, b) => b[1] - a[1]).map(([o, n]) => `${n} vers ${vers[o]}`);
  return m.length > 1 ? m.slice(0, -1).join(", ") + " et " + m.slice(-1) : m.join("");
}
function resumeSemaine(sem) {
  const vers = { europe: "l'Europe", usa: "les États-Unis", chine: "la Chine" };
  const par = {};
  sem.forEach((x) => { if (vers[x.pour_origine]) par[x.pour_origine] = (par[x.pour_origine] || 0) + 1; });
  const morceaux = Object.entries(par).sort((a, b) => b[1] - a[1]).map(([o, n]) => `${n} vers ${vers[o]}`);
  const seule = Object.keys(par).length === 1 && Object.values(par)[0] === sem.length && sem.length > 1;
  const liste = seule ? `tous vers ${vers[Object.keys(par)[0]]}`
    : morceaux.length > 1 ? morceaux.slice(0, -1).join(", ") + " et " + morceaux.slice(-1) : morceaux.join("");
  return `<b>Cette semaine : ${sem.length} mouvement${sem.length > 1 ? "s" : ""}</b>${liste ? `, ${liste}` : ""}.`;
}
function constatTexte(t) {
  const noms = { chine: "chinois", usa: "américains", europe: "européens" };
  const parOrigine = {};
  t.forEach((x) => { parOrigine[x.pour_origine] = (parOrigine[x.pour_origine] || 0) + 1; });
  const [orig, nb] = Object.entries(parOrigine).sort((a, b) => b[1] - a[1])[0] || [];
  return nb > 1 && noms[orig] ? `<b>${nb} mouvements sur ${t.length}</b> vont vers des modèles ${noms[orig]}.` : "";
}
const FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
function rendreBarre(d, jour = new Date()) {
  const t = (d && d.transferts) || [];
  if (!t.length) return "";
  const image = '<span class="mxb-image" aria-hidden="true"></span>';
  const eclats = '<svg class="mxb-eclats" viewBox="0 0 40 36" aria-hidden="true"><path d="M6 22L16 6M18 26L34 14M20 34h14"/></svg>';
  // Le vendredi et le samedi : le point de la semaine, sous forme de bilan, avec le même visuel que d'habitude
  // (01/01/2027 : plus de vote, plus de fond jaune). Un clic ouvre le tableau complet, onglet Transferts.
  const sem = deLaSemaine(d, jour);
  if ([5, 6].includes(jour.getDay()) && sem.length) {
    const saison = constatTexte(t).replace(/<\/?b>/g, "");
    return `<button type="button" class="mxb-cadre mxb-direct mxb-point" data-ouvrir-mercato="transferts">
      <span class="mxb-soleil" aria-hidden="true"></span><span class="mxb-image" aria-hidden="true"></span><span class="mxb-biseau" aria-hidden="true"></span>
      <span class="mxb-titre"><span class="mxb-etiquette mxb-date">Le point du vendredi</span><span class="mxb-grand"><span>Le mercato</span><span class="mxb-jaune">de l’IA</span></span></span>
      <span class="mxb-trait" aria-hidden="true"></span>
      <span class="mxb-milieu">
        <span class="mxb-petit">Bilan de la semaine</span>
        <span class="mxb-mouvement"><b>${sem.length} mouvement${sem.length > 1 ? "s" : ""}</b> <small>cette semaine</small> ${destinationsSemaine(sem) ? `<mark>${destinationsSemaine(sem)}</mark>` : ""}</span>
        ${saison ? `<span class="mxb-saison">Saison : ${saison}</span>` : ""}
      </span>
      <span class="mxb-actions"><span class="mxb-bouton">Voir le tableau complet ${FLECHE}</span></span>
    </button>`;
  }
  const x = dernierMouvement(t);
  const age = (jour - new Date(dateMouvement(x) + "T12:00")) / 864e5;
  // « En direct » seulement si le dernier mouvement a moins de 48 h ; sinon, la date de l'annonce, tout simplement.
  const enDirect = age >= 0 && age <= 2;
  const tampon = x.annonce === "entreprise" ? '<span class="mx-tampon mx-officiel">Officiel</span>'
    : x.annonce === "presse" ? '<span class="mx-tampon mx-presse">Presse</span>' : "";
  const verbe = (x.quitte || []).length ? `passe${x.en_partie ? " en partie" : ""} à` : "signe avec";
  // Le décor (illustration, fin du soleil, grain, biseau noir) : voir .mxb-direct dans styles.css.
  // Noms longs (« Samsung Electronics (division DX) », « Son propre modèle, bâti sur… ») : version compacte,
  // pour que le tampon reste au-dessus de la bande noire. Le cas habituel garde les tailles de la maquette.
  const long = String(x.entreprise || "").length > 22 || String(x.entreprise || "").length + String(x.pour || "").length > 45;
  return `<button type="button" class="mxb-cadre mxb-direct${long ? " mxb-long" : ""}" data-ouvrir-mercato="${idMercato(x)}">
      <span class="mxb-soleil" aria-hidden="true"></span><span class="mxb-image" aria-hidden="true"></span><span class="mxb-biseau" aria-hidden="true"></span>
      <span class="mxb-titre">${enDirect ? '<span class="mxb-etiquette"><i aria-hidden="true"></i>En direct</span>'
        : `<span class="mxb-etiquette mxb-date">Annoncé le ${new Date(dateMouvement(x) + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>`}<span class="mxb-grand"><span>Le mercato</span><span class="mxb-jaune">de l’IA</span></span></span>
      <span class="mxb-trait" aria-hidden="true"></span>
      <span class="mxb-milieu">
        <span class="mxb-petit">${age >= 0 && age <= 2 ? '<span class="mxb-nouveau">Nouveau</span>' : ""}Dernier mouvement</span>
        <span class="mxb-mouvement"><b>${htmlSur(x.entreprise)}</b> <small>${verbe}</small> <mark>${htmlSur(x.pour).replace(/-/g, "\u2011")}</mark></span>
        ${tampon ? `<span class="mxb-tampon-ligne">${tampon}</span>` : ""}
      </span>
      <span class="mxb-actions"><span class="mxb-bouton">Voir le tableau complet ${FLECHE}</span></span>
    </button>`;
}

/* ---------- Le point mercato du vendredi et le vote des lecteurs ----------
   « Vous auriez fait le même choix ? » : Oui / Non, un vote par appareil (on peut changer d'avis).
   Les résultats (en pour cent, sans nombre de votes ni dates) sont réservés à l'Iris Club (Membre, Pro)
   et n'apparaissent qu'une fois assez de votes réunis (seuil côté serveur, /api/vote). */
function deLaSemaine(d, jour = new Date()) {
  const fin = jour.toISOString().slice(0, 10);
  const debut = new Date(jour.getTime() - 6 * 864e5).toISOString().slice(0, 10);
  return ((d && d.transferts) || []).filter((x) => { const s = String((x.source || {}).date || "").slice(0, 10); return s >= debut && s <= fin; });
}
function semaineIso(j) {
  const d = new Date(Date.UTC(j.getFullYear(), j.getMonth(), j.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
const votesGardes = () => { try { return JSON.parse(localStorage.getItem("iris-votes") || "{}"); } catch (e) { return {}; } };
function votant() {
  try {
    let v = localStorage.getItem("iris-votant");
    if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("iris-votant", v); }
    return v;
  } catch (e) { return ""; }
}
function barreResultat(r) {
  return r ? `<div class="pv-chiffres"><b>${r.oui} %</b><b>${r.non} %</b></div>
      <div class="pv-barre" aria-hidden="true"><i style="width:${r.oui}%"></i></div>
      <div class="pv-legende"><span>Oui</span><span>Non</span></div>`
    : `<p class="pv-attente">Les résultats s'affichent dès qu'assez de lecteurs ont voté.</p>`;
}
function rendrePoint(d) {
  const semaine = deLaSemaine(d), auj = new Date(), t = d.transferts || [];
  return `<p class="mx-label">Le point mercato · vendredi</p>
    <p class="mx-titre" id="pv-titre">Semaine ${semaineIso(auj)}</p>
    <p class="pv-resume">${resumeSemaine(semaine)}</p>
    ${semaine.map((x) => `
      <section class="pv-coup">
        <ol class="mx-list">${ligneMercato(x, false)}</ol>
        ${x.pour_vous ? `<p class="pv-pourvous"><b>Et pour vous ?</b> ${htmlSur(x.pour_vous)}</p>` : ""}
        ${partagerCarte(x)}
      </section>`).join("")}
    ${constatTexte(t) ? `<p class="pv-sous">Le bilan de la saison</p><p class="pv-resume">${constatTexte(t)}</p>` : ""}`;
}

/* ---------- Côté fournisseurs (dans le tableau complet du mercato, réservé aux membres) ----------
   Ce qui change chez ceux qui vendent l'IA, et ce que ça change pour les entreprises (iris/fournisseurs.json,
   lu en direct). Jamais un lancement de produit. Les non-membres voient le titre et une annonce floutée. */
const CF_ETIQUETTES = { prix: "Prix", fin: "Fin de service", donnees: "Données", alliance: "Alliance", confiance: "Confiance" };
const CF_FLECHE = '<svg class="cf-fleche" viewBox="0 0 22 16" aria-hidden="true"><path d="M1 8h19M13.5 1.5L20 8l-6.5 6.5"/></svg>';
function annoncesFournisseurs(f, jour = new Date()) {
  const auj = jour.toISOString().slice(0, 10);
  const a = ((f && f.annonces) || []).filter((x) => x && x.qui && x.fait && x.source && x.source.url);
  const avenir = a.filter((x) => x.date > auj).sort((p, q) => p.date.localeCompare(q.date));
  const passees = a.filter((x) => x.date <= auj).sort((p, q) => q.date.localeCompare(p.date));
  return [...avenir, ...passees];   // tout : les échéances à venir, puis toutes les annonces passées (choix du 29/12/2026)
}
function dateCf(iso) {
  const [a, m, j] = String(iso).split("-").map(Number);
  return j && MOIS[m - 1] ? `${j === 1 ? "1<sup>er</sup>" : j} ${MOIS[m - 1]}` : "";
}
function rendreFournisseurs(f, jour = new Date(), mode = "") {
  const liste = annoncesFournisseurs(f, jour);
  if (!liste.length) return "";
  const auj = Date.parse(jour.toISOString().slice(0, 10));
  const ligne = (x) => {
    const j = Math.round((Date.parse(x.date) - auj) / 864e5);
    return `<article class="cf-ligne" data-cf="${cleAnnonce(x)}" data-cf-etiquette="${htmlSur(x.etiquette)}">
      <div class="cf-quand"><p class="cf-date">${dateCf(x.date)}</p><span class="cf-tag">${htmlSur(CF_ETIQUETTES[x.etiquette] || x.etiquette)}</span>${j > 0 && j <= 60 ? `<span class="cf-jours">J−${j}</span>` : ""}</div>
      <div class="cf-corps"><div class="cf-haut"><div><h3 class="cf-qui">${htmlSur(x.qui)}</h3><p class="cf-fait">${htmlSur(x.fait)}</p></div>
        <a class="cf-ouvrir" href="${htmlSur(x.source.url)}" target="_blank" rel="noopener" aria-label="Lire la source : ${htmlSur(x.source.media)}"><svg viewBox="0 0 10 14" aria-hidden="true"><path d="M2.5 2l5 5-5 5"/></svg></a></div>
        ${x.pour ? `<p class="cf-pour">${CF_FLECHE}<span><b>Pour les entreprises.</b> ${htmlSur(x.pour)}</span></p>` : ""}
        <p class="cf-source">Source : ${htmlSur(x.source.media)}</p></div>
    </article>`;
  };
  const etiquettes = Object.keys(CF_ETIQUETTES).map((k) => `<button type="button" class="cf-filtre" data-cf-filtre="${k}" aria-pressed="false">${CF_ETIQUETTES[k]}</button>`).join("");
  const tete = `<section class="cf${mode === "apercu" ? " cf-apercu" : ""}" aria-labelledby="cf-titre${mode}">
    <div class="cf-image" aria-hidden="true"></div>
    <div class="cf-entete">
      <p class="cf-sur">Le mercato de l'IA <span aria-hidden="true"></span></p>
      <h2 class="cf-titre" id="cf-titre${mode}">Côté <br/>fournisseurs</h2>
      <p class="cf-chapo">Ce qui change chez ceux qui vendent l'IA, et ce que <mark>ça change pour les entreprises</mark> dans les prochaines semaines.</p>
    </div>`;
  if (mode === "apercu") return `${tete}
    <div class="cf-liste">${ligne(liste[0])}</div>
    <div class="cf-pied"><span>${liste.length > 1 ? `Les ${liste.length} dernières annonces` : "La dernière annonce"}</span><a class="cf-histo" href="#fournisseurs" data-view="fournisseurs">${liste.length > 1 ? "Voir les autres" : "Voir la rubrique"} ${CF_FLECHE}</a></div>
  </section>`;
  // La rubrique : un tableau de rapport (date, fournisseur, type, ce qui change, pour les entreprises), prêt à
  // être copié dans une présentation. Le cavalier du mercato en filigrane, derrière tout.
  const rangee = (x) => {
    const j = Math.round((Date.parse(x.date) - auj) / 864e5);
    return `<div class="cft-ligne" role="row" data-cf="${cleAnnonce(x)}" data-cf-etiquette="${htmlSur(x.etiquette)}">
      <div class="cft-date" role="cell">${dateCf(x.date)}${j > 0 && j <= 60 ? `<span class="cft-j">J−${j}</span>` : ""}${j > 0 ? boutonRappel(x) : ""}</div>
      <div class="cft-qui" role="cell">${htmlSur(x.qui)}</div>
      <div class="cft-type" role="cell"><span class="cft-tag cft-${htmlSur(x.etiquette)}">${htmlSur(CF_ETIQUETTES[x.etiquette] || x.etiquette)}</span></div>
      <div class="cft-fait" role="cell">${htmlSur(x.fait)} <a class="cft-source" href="${htmlSur(x.source.url)}" target="_blank" rel="noopener">Source : ${htmlSur(x.source.media)} ↗</a></div>
      <div class="cft-pour" role="cell">${x.pour ? `<b class="cft-pour-tit">Pour les entreprises</b>${htmlSur(x.pour)}` : ""}</div>
    </div>`;
  };
  const tableau = (l) => `<div class="cft" role="table" aria-label="Côté fournisseurs : les annonces">
      <div class="cft-tete" role="row"><span role="columnheader">Date</span><span role="columnheader">Fournisseur</span><span role="columnheader">Type</span><span role="columnheader">Ce qui change</span><span role="columnheader">Pour les entreprises</span></div>
      ${l.map(rangee).join("")}</div>`;
  const maj = f && f.mis_a_jour ? `Mis à jour le ${dateCf(f.mis_a_jour)} ${String(f.mis_a_jour).slice(0, 4)}` : "";
  // La prochaine échéance, en compte à rebours (jusqu'à minuit, heure de Paris, le jour J)
  const proche = liste.find((x) => Date.parse(x.date) > auj);
  const premiere = (s) => { const m = String(s || "").match(/^.*?[.!?](\s|$)/); return (m ? m[0] : String(s || "")).trim(); };
  const rebours = proche ? `<div class="cfr">
      <div class="cfr-texte"><p class="cfr-sur">Prochaine échéance · ${new Date(proche.date + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</p>
        <h3 class="cfr-titre">${htmlSur(proche.qui)} <span class="cft-tag cft-${htmlSur(proche.etiquette)}">${htmlSur(CF_ETIQUETTES[proche.etiquette] || proche.etiquette)}</span></h3>
        <p class="cfr-fait">${htmlSur(premiere(proche.pour || proche.fait))}</p></div>
      <div class="cfr-droite"><div class="cfr-horloge" data-cf-rebours="${htmlSur(proche.date)}" aria-label="Temps restant avant le ${htmlSur(proche.date)}">
        <div><b data-u="j">–</b><span>jours</span></div><div><b data-u="h">–</b><span>heures</span></div><div><b data-u="m">–</b><span>min</span></div><div><b data-u="s">–</b><span>s</span></div></div>
        ${boutonRappel(proche, true)}</div>
    </div>` : "";
  return `<section class="cf cf-tableau" aria-labelledby="cf-titre">
    <div class="cf-image" aria-hidden="true"></div>
    <div class="cf-entete">
      <p class="cf-sur">Le mercato de l'IA <span aria-hidden="true"></span></p>
      <h2 class="cf-titre" id="cf-titre">Côté <br/>fournisseurs</h2>
      <p class="cf-chapo">Ce qui change chez ceux qui vendent l'IA, et ce que <mark>ça change pour les entreprises</mark> dans les prochaines semaines.</p>
    </div>
    ${rebours}
    <div data-acces="plus">
      <div class="cf-filtres" role="group" aria-label="Filtrer par type de changement"><button type="button" class="cf-filtre" data-cf-filtre="" aria-pressed="true">Tout</button>${etiquettes}</div>
      ${tableau(liste)}
      <p class="cf-vide" hidden>Rien de ce type pour l'instant.</p>
      <div class="cft-pied"><span>Jamais de lancement de produit : seulement ce qui change un prix, un service, des données ou la confiance. Chaque annonce est vérifiée à sa source.</span><span>${maj}</span></div>
      ${BOUTON_DIAPO("cote-fournisseurs")}
    </div>
    <div data-acces="sans-plus">
      <div class="cf-floue" aria-hidden="true">${tableau(liste.slice(0, 1))}</div>
      <div class="cf-membre"><p>Réservé aux membres d'Iris : chaque changement chez les fournisseurs d'IA, et ce qu'il change pour vous.</p>
        <button type="button" class="btn btn-yellow" data-set-plan="plus">Devenir Membre</button></div>
    </div>
  </section>`;
}
/* ---------- Le compte à rebours et les rappels (Côté fournisseurs) ----------
   « Me le rappeler » : un rendez-vous dans l'agenda (fichier .ics, alerte la veille). La notification la veille viendra
   ensuite (il faut garder les rappels côté serveur et les envoyer la veille au matin). */
const CLOCHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
function lireRappels() { try { const l = JSON.parse(localStorage.getItem("iris-rappels") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
// Le titre du rendez-vous : le fournisseur et le début du fait (« Microsoft : Les utilisateurs de Copilot… »)
// Sans « lookbehind » dans l'expression : les anciens Safari (iPhone) ne la lisent pas.
function titreRappel(x) { const t = String(x.fait || ""), m = t.match(/^.*?[.!?](?=\s|$)/), f = m ? m[0] : t; return `${x.qui} : ${f.length > 90 ? f.slice(0, 88).replace(/\s+\S*$/, "") + "…" : f}`; }
function boutonRappel(x, grand) { try { return boutonRappel_(x, grand); } catch (e) { console.error("Rappel", e); return ""; } }   // un bouton raté ne cache jamais la liste
function boutonRappel_(x, grand) {
  const cle = `${x.date}|${x.qui}`, pris = lireRappels().includes(cle);
  return `<span class="rap-place${grand ? " rap-grand" : ""}"><button type="button" class="rap${pris ? " ok" : ""}" data-rappel="${htmlSur(cle)}" data-titre="${htmlSur(titreRappel(x))}" aria-expanded="false">${pris ? "✓ Rappel prévu" : CLOCHE + (grand ? " Me le rappeler" : " Rappel")}</button></span>`;
}
function icsRappel(date, titre) {
  const j = date.replace(/-/g, ""), f = new Date(date + "T12:00"); f.setDate(f.getDate() + 1);
  const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IRIS//Echeances//FR", "BEGIN:VEVENT", `UID:${j}-${Math.random().toString(36).slice(2)}@iris-club-media.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART;VALUE=DATE:${j}`, `DTEND;VALUE=DATE:${f.toISOString().slice(0, 10).replace(/-/g, "")}`,
    `SUMMARY:IRIS · ${titre}`, "DESCRIPTION:Échéance côté fournisseurs\\, repérée par IRIS. https://www.iris-club-media.com/#fournisseurs",
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:Demain : ${titre}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return URL.createObjectURL(new Blob([txt], { type: "text/calendar;charset=utf-8" }));
}
if (typeof document !== "undefined") {
  const fermerRappels = () => document.querySelectorAll(".rap-menu").forEach((m) => { const b = m.parentElement.querySelector("[data-rappel]"); if (b) b.setAttribute("aria-expanded", "false"); m.remove(); });
  const marquer = (cle, oui) => {
    const l = lireRappels().filter((c) => c !== cle); if (oui) l.push(cle);
    try { localStorage.setItem("iris-rappels", JSON.stringify(l)); } catch (e) {}
    document.querySelectorAll(`[data-rappel="${CSS.escape(cle)}"]`).forEach((b) => { b.classList.toggle("ok", oui); b.innerHTML = oui ? "✓ Rappel prévu" : CLOCHE + (b.closest(".rap-grand") ? " Me le rappeler" : " Rappel"); });
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rappel]");
    if (b) {
      const ouvert = b.getAttribute("aria-expanded") === "true"; fermerRappels(); if (ouvert) return;
      const cle = b.dataset.rappel, date = cle.split("|")[0], titre = b.dataset.titre;
      b.setAttribute("aria-expanded", "true");
      b.insertAdjacentHTML("afterend", `<div class="rap-menu" role="menu">
        <a role="menuitem" href="${icsRappel(date, titre)}" download="iris-${date}.ics" data-rappel-agenda="${htmlSur(cle)}">Ajouter à mon agenda<small>Apple, Google ou Outlook, avec une alerte la veille</small></a>
        ${lireRappels().includes(cle) ? `<button type="button" role="menuitem" data-rappel-annuler="${htmlSur(cle)}">Annuler le rappel</button>` : ""}</div>`);
      return;
    }
    const n = e.target.closest("[data-rappel-notif], [data-rappel-agenda]");
    if (n) { const cle = n.dataset.rappelNotif || n.dataset.rappelAgenda; setTimeout(() => { fermerRappels(); marquer(cle, true); }, 60); return; }
    const a = e.target.closest("[data-rappel-annuler]");
    if (a) { fermerRappels(); marquer(a.dataset.rappelAnnuler, false); return; }
    if (!e.target.closest(".rap-menu")) fermerRappels();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerRappels(); });
  // Le compte à rebours : minuit, heure de Paris, le jour J (une seule minuterie pour la page)
  const parisMinuit = (d) => { const m = +d.slice(5, 7); return Date.parse(`${d}T00:00:00${m >= 4 && m <= 10 ? "+02:00" : "+01:00"}`); };
  const deux = (n) => String(n).padStart(2, "0");
  setInterval(() => document.querySelectorAll("[data-cf-rebours]").forEach((h) => {
    if (!h.offsetParent) return;
    const s = Math.max(0, Math.floor((parisMinuit(h.dataset.cfRebours) - Date.now()) / 1000));
    const v = { j: Math.floor(s / 86400), h: deux(Math.floor(s % 86400 / 3600)), m: deux(Math.floor(s % 3600 / 60)), s: deux(s % 60) };
    h.querySelectorAll("[data-u]").forEach((b) => { b.textContent = v[b.dataset.u]; });
    h.classList.toggle("cfr-loin", s >= 7 * 86400);   // les secondes : seulement dans la dernière semaine
  }), 1000);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-cf-filtre]");
  if (!b) return;
  const cf = b.closest(".cf"), actif = b.dataset.cfFiltre !== "" && b.getAttribute("aria-pressed") !== "true";
  cf.querySelectorAll("[data-cf-filtre]").forEach((x) => x.setAttribute("aria-pressed", String(actif ? x === b : x.dataset.cfFiltre === "")));
  let vus = 0;
  cf.querySelectorAll("[data-acces='plus'] .cf-ligne, [data-acces='plus'] .cft-ligne").forEach((l) => { const ok = !actif || l.dataset.cfEtiquette === b.dataset.cfFiltre; l.hidden = !ok; vus += ok ? 1 : 0; });
  cf.querySelector(".cf-vide").hidden = vus > 0;
});


/* ---------- Télécharger pour une présentation : la rubrique en diapo 16:9 (image PNG 1920 × 1080) ----------
   On copie la rubrique telle qu'elle est à l'écran (filtres compris), sans les boutons, dans un cadre 16:9 avec
   le pied IRIS (date, adresse du site), puis on en fait une image. La bibliothèque (html-to-image, licence MIT)
   est servie par le site lui-même et chargée seulement au clic. */
function BOUTON_DIAPO(nom, texte = "Télécharger pour une présentation") { return `<div class="diapo-barre"><button type="button" class="diapo-bouton" data-diapo="${nom}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12"/></svg>${texte}</button></div>`; }
let H2I = null;
const chargerH2I = () => H2I || (H2I = new Promise((ok, ko) => {
  if (window.htmlToImage) return ok(window.htmlToImage);
  const sc = document.createElement("script");
  sc.src = "vendor/html-to-image.js";
  sc.onload = () => ok(window.htmlToImage);
  sc.onerror = () => { H2I = null; ko(new Error("bibliothèque introuvable")); };
  document.head.appendChild(sc);
}));
function cadreDiapo(source) {
  const W = 1920, H = 1080, MARGE = 70, PIED = 86;
  const cadre = document.createElement("div");
  cadre.className = "diapo";
  const fond = getComputedStyle(source).backgroundColor;
  cadre.style.background = !fond || fond === "transparent" || fond === "rgba(0, 0, 0, 0)" ? "#F6F1E7" : fond;
  const copie = source.cloneNode(true);
  copie.querySelectorAll('[data-acces="sans-plus"], .cf-filtres, .cp-choix, .cp-sources, .diapo-barre, .cf-vide, .lg-onglets, .lg-vers, [hidden]').forEach((n) => n.remove());
  copie.classList.add("diapo-rubrique");
  cadre.appendChild(copie);
  const jour = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  cadre.insertAdjacentHTML("beforeend", `<div class="diapo-pied"><span class="brand"><span class="brand-word">IRIS</span><span class="brand-dot"></span></span><span>Faits vérifiés à leur source par la rédaction d'IRIS · ${jour}</span><span>iris-club-media.com</span></div>`);
  // Le cadre reste dans la page (sinon l'image sort blanche), mais caché derrière une fenêtre de taille nulle.
  const cache = document.createElement("div");
  cache.className = "diapo-cache";
  cache.appendChild(cadre);
  document.body.appendChild(cache);
  // La rubrique occupe toute la diapo : on cherche l'échelle qui la fait tenir en entier (texte plus gros si possible).
  const largeur = W - 2 * MARGE, hauteur = H - MARGE - PIED;
  let e = 1.5;
  for (let i = 0; i < 4; i++) {
    copie.style.width = Math.round(largeur / e) + "px";
    e = Math.min(1.5, hauteur / copie.offsetHeight);
  }
  copie.style.width = Math.round(largeur / e) + "px";
  copie.style.transform = `scale(${e})`;
  return cadre;
}
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-diapo]");
  if (!b || b.disabled) return;
  const source = b.closest(".cf-tableau, .cp-rapport, [data-diapo-source]");
  if (!source) return;
  const texte = b.lastChild.textContent;
  b.disabled = true; b.lastChild.textContent = "Préparation de l'image…";
  let cadre = null;
  try {
    const h = await chargerH2I();
    cadre = cadreDiapo(source);
    await document.fonts.ready;
    const url = await h.toPng(cadre, { width: 1920, height: 1080, pixelRatio: 1 });
    const a = document.createElement("a");
    a.download = `iris-${b.dataset.diapo}-${new Date().toISOString().slice(0, 10)}.png`;
    a.href = url;
    document.body.appendChild(a); a.click(); a.remove();
    b.lastChild.textContent = texte;
  } catch (err) {
    console.warn("Diapo :", err);
    b.lastChild.textContent = "Échec, réessayez";
    setTimeout(() => { b.lastChild.textContent = texte; }, 3000);
  } finally {
    if (cadre) cadre.parentNode.remove();
    b.disabled = false;
  }
});

/* ---------- Sur qui compter ? Le comparateur des fournisseurs (#comparateur, réservé aux membres) ----------
   Les faits viennent d'iris/comparateur.json (lignes validées par la rédaction), la fiabilité de la sonde en direct. */
function carteComparateur(f, meteo) {
  const m = f.sonde && meteo ? (meteo.fournisseurs || []).find((x) => x.id === f.sonde) : null;
  const dispo = m && m.disponibilite ? m.disponibilite["30j"] : null;
  const fiab = dispo != null ? `<b>${String(Math.round(dispo * 10) / 10).replace(".", ",")} %</b> sur 30 jours <span class="cp-mesure">mesuré par IRIS</span>` : '<span class="cp-gris">pas encore mesuré par IRIS</span>';
  const ligne = (t, v) => `<div class="cp-ligne"><dt>${t}</dt><dd>${v}</dd></div>`;
  const ORIG = { eu: "Europe", us: "États-Unis", cn: "Chine" };
  return `<article class="cp-carte" data-origine="${htmlSur(f.origine)}" data-sonde="${f.sonde ? "1" : ""}">
    <div class="cp-tete"><h3 class="cf-qui">${htmlSur(f.nom)}</h3><span class="cf-tag">${htmlSur(f.siege)}</span></div>
    <dl class="cp-faits">${ligne("Fiabilité", fiab)}${ligne("Données en Europe", htmlSur(f.donnees_ue))}${ligne("Loi étrangère possible", htmlSur(f.loi))}${ligne("Modèles ouverts", htmlSur(f.ouverts))}${ligne("API standard", htmlSur(f.api))}${ligne("Mercato", htmlSur(f.mercato || "—"))}</dl>
    ${f.remarque ? `<p class="cf-pour">${CF_FLECHE}<span>${htmlSur(f.remarque)}</span></p>` : ""}
    <p class="cf-source">Sources : ${(f.sources || []).map((s) => `<a href="${htmlSur(s.url)}" target="_blank" rel="noopener">${htmlSur(s.titre)}</a>`).join(" · ")}</p>
  </article>`;
}

/* Les tableaux de « Sur qui compter ? ». Règle publique, tirée seulement des faits validés (champ grille de
   comparateur.json) et de la sonde. Pas de note d'intelligence, pas de prix : rien qu'on ne puisse prouver. */
const CP_DONNEES = { oui: 100, option: 50, non: 0 };
function cpFiabilite(f, meteo) {
  const m = f.sonde && meteo ? (meteo.fournisseurs || []).find((x) => x.id === f.sonde) : null;
  const d = m && m.disponibilite ? m.disponibilite["30j"] : null;
  return typeof d === "number" ? d : null;
}
function cpNotes(f) {
  const g = f.grille || {};
  const donnees = g.donnees_ue in CP_DONNEES ? CP_DONNEES[g.donnees_ue] : null;
  const loi = g.loi === "ue" ? 100 : g.loi === "etrangere" ? 0 : null;
  const partir = typeof g.ouverts === "boolean" && typeof g.api_standard === "boolean" ? (g.ouverts ? 50 : 0) + (g.api_standard ? 50 : 0) : null;
  const ok = [donnees, loi, partir].every((x) => x != null);
  return { donnees, loi, partir, global: ok ? Math.round((donnees + loi + partir) / 3) : null };
}
function cpAnnonce(f, annonces, jour = new Date()) {
  const auj = Date.parse(jour.toISOString().slice(0, 10));
  const nom = (f.court || f.nom).toLowerCase();
  return ((annonces && annonces.annonces) || []).filter((a) => a && ["fin", "prix", "donnees"].includes(a.etiquette) && String(a.qui).toLowerCase().includes(nom))
    .map((a) => ({ a, j: Math.round((Date.parse(a.date) - auj) / 864e5) })).filter((x) => x.j >= -30 && x.j <= 90)
    .sort((p, q) => p.j - q.j)[0] || null;
}
const pct = (x) => String(Math.round(x * 10) / 10).replace(".", ",") + " %";
// Trois couleurs, comme un feu : jaune de 80 à 100 (l'entreprise garde la main), orange de 50 à 79, rouge
// sous 50. Pour un risque, c'est l'inverse : 0 à 20 jaune, 21 à 50 orange, plus de 50 rouge.
function cpNiveauCouleur(v, risque) {
  if (v == null) return "";
  const n = risque ? 100 - v : v;
  return n >= 80 ? "cp-c-jaune" : n >= 50 ? "cp-c-orange" : "cp-c-rouge";
}
function cpChaleur(v, risque) { const c = cpNiveauCouleur(v, risque); return c ? ` class="${c}"` : ""; }
function cpNiveau(n) { return n === 2 ? '<span class="cp-niv cp-niv-h">Élevé</span>' : n === 1 ? '<span class="cp-niv cp-niv-m">Moyen</span>' : n === 0 ? '<span class="cp-niv cp-niv-b">Faible</span>' : '<span class="cp-gris">Non mesuré</span>'; }
const CP_INFO = '<svg class="cp-i" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/><path d="M8 7v4.5M8 4.6v.1"/></svg>';
function rendreMatrices(liste, meteo, annonces, jour = new Date(), seulement = "") {
  if (!liste.length) return "";
  const nom = (f) => `<th scope="row">${htmlSur(f.court || f.nom)}</th>`;
  const lignes = liste.map((f) => ({ f, n: cpNotes(f), fi: cpFiabilite(f, meteo) }))
    .sort((p, q) => (q.n.global ?? -1) - (p.n.global ?? -1) || (q.fi ?? 0) - (p.fi ?? 0));
  const cell = (v) => `<td${cpChaleur(v)}>${v == null ? '<span class="cp-gris">—</span>' : v}</td>`;
  const titre = (t, s, aide) => `<h3 class="cp-btitre">${t} <span aria-hidden="true"></span></h3><p class="cp-bsous">${s} <span class="cp-aide" tabindex="0" title="${htmlSur(aide)}">${CP_INFO}</span></p>`;
  const eval_ = `<section class="cp-bloc cp-eval">${titre("Matrice d'évaluation", "Note de 0 à 100 par critère. <span class=\"cp-leg cp-c-jaune\">80 à 100</span> l'entreprise garde la main · <span class=\"cp-leg cp-c-orange\">50 à 79</span> · <span class=\"cp-leg cp-c-rouge\">moins de 50</span>",
    "Données en Europe : 100 par défaut ou au choix de la région, 50 sur demande ou plus cher, 0 sinon. Lois étrangères : 100 pour une société européenne, 0 si le Cloud Act ou une loi chinoise peut s'appliquer. Réversibilité : 50 pour des modèles ouverts, 50 pour un format d'appel standard. Score global : moyenne des trois. Fiabilité : disponibilité mesurée par la sonde IRIS sur 30 jours, montrée à part.")}
    <div class="cp-defile"><table class="cp-table"><thead><tr><th scope="col">Fournisseur</th><th scope="col">Données<br/>en Europe</th><th scope="col">Lois<br/>étrangères</th><th scope="col">Réversi-<br/>bilité</th><th scope="col">Fiabilité<br/>(30 j)</th><th scope="col" class="cp-noir">Score<br/>global</th></tr></thead>
    <tbody>${lignes.map(({ f, n, fi }) => `<tr>${nom(f)}${cell(n.donnees)}${cell(n.loi)}${cell(n.partir)}<td${fi == null ? "" : cpChaleur(Math.max(0, (fi - 99) * 100))}>${fi == null ? '<span class="cp-gris">—</span>' : pct(fi)}</td><td class="cp-noir ${cpNiveauCouleur(n.global)}">${n.global ?? "—"}</td></tr>`).join("")}</tbody></table></div></section>`;
  if (seulement === "eval") return eval_;

  const risques = lignes.map(({ f, n, fi }) => {
    const r = [n.loi == null ? null : 100 - n.loi, n.donnees == null ? null : 100 - n.donnees, n.partir == null ? null : 100 - n.partir,
      fi == null ? null : Math.round(Math.max(0, Math.min(100, (100 - fi) * 100)))];
    const ok = r.filter((x) => x != null);
    return { f, r, global: ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : null };
  }).sort((p, q) => (q.global ?? -1) - (p.global ?? -1));
  const risque = `<section class="cp-bloc cp-risques">${titre("Matrice des risques", "Exposition par type de risque, de 0 à 100. <span class=\"cp-leg cp-c-jaune\">0 à 20</span> faible · <span class=\"cp-leg cp-c-orange\">21 à 50</span> · <span class=\"cp-leg cp-c-rouge\">plus de 50</span> élevé",
    "Juridique : une loi étrangère peut s'appliquer (100). Données : elles peuvent sortir d'Europe (100, ou 50 si l'option est payante ou réservée). Dépendance : ni modèle ouvert ni format standard (100), un seul des deux (50). Panne : 100 − disponibilité mesurée, ×100 (99 % → 100, 99,9 % → 10). Risque global : moyenne des risques connus.")}
    <div class="cp-defile"><table class="cp-table"><thead><tr><th scope="col">Fournisseur</th><th scope="col">Juridique</th><th scope="col">Données</th><th scope="col">Dépendance</th><th scope="col">Panne</th><th scope="col" class="cp-noir">Risque<br/>global</th></tr></thead>
    <tbody>${risques.map(({ f, r, global }) => `<tr>${nom(f)}${r.map((x) => `<td${cpChaleur(x, 1)}>${x == null ? '<span class="cp-gris">—</span>' : x}</td>`).join("")}<td class="cp-noir ${cpNiveauCouleur(global, 1)}">${global ?? "—"}</td></tr>`).join("")}</tbody></table></div></section>`;

  const passe = `<section class="cp-bloc cp-passage">${titre("Matrice de passage", "Changer de fournisseur sans réécrire son code.",
    "Direct : les deux fournisseurs annoncent un format d'appel compatible OpenAI, le code change peu. À adapter : l'un des deux ne l'annonce pas, le code doit être modifié. Reprendre ses données reste à vérifier dans chaque contrat.")}
    <div class="cp-passe-corps"><div class="cp-defile"><table class="cp-table cp-passe"><thead><tr><th scope="col">Depuis ↓ &nbsp;Vers →</th>${liste.map((f) => `<th scope="col">${htmlSur(f.court || f.nom)}</th>`).join("")}</tr></thead>
    <tbody>${liste.map((a) => `<tr>${nom(a)}${liste.map((b) => {
      if (a === b) return '<td class="cp-vide">—</td>';
      return (a.grille || {}).api_standard && (b.grille || {}).api_standard ? '<td class="cp-direct">Direct</td>' : '<td class="cp-adapter">À adapter</td>';
    }).join("")}</tr>`).join("")}</tbody></table></div>
    <aside class="cp-lecture"><p><span class="cp-pastille cp-direct">Direct</span> même format d'appel : on change d'adresse et de clé, le code reste.</p><p><span class="cp-pastille cp-adapter">À adapter</span> il faut modifier le code.</p></aside></div></section>`;
  return `<div class="cp-deux">${eval_}${risque}</div>${passe}`;
}
function cpChiffres(liste, maj) {   // le pied de page, comme Côté fournisseurs
  const sources = new Set(liste.flatMap((f) => (f.sources || []).map((s) => s.url))).size;
  return `<span>${liste.length} fournisseurs · 4 critères · ${sources} sources publiques. Seulement les fournisseurs validés par IRIS ; chaque note renvoie à ses sources, en bas de page.</span><span>${maj ? `Mis à jour le ${maj}` : ""}</span>`;
}

// La rubrique « Côté fournisseurs » d'IRIS raconte : le même bloc que dans le tableau complet du mercato.
(function vueFournisseurs() {
  const el = document.getElementById("cf-vue");
  if (!el) return;
  frais("fournisseurs.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`données indisponibles (${r.status})`)))).then((f) => {
    el.innerHTML = rendreFournisseurs(f) || '<p class="muted">Aucune annonce pour l\'instant.</p>';
  }).catch((e) => {   // une erreur n'est pas « aucune annonce » : on le dit, avec la cause, pour pouvoir corriger
    console.error("Côté fournisseurs", e);
    el.innerHTML = `<p class="muted">Le tableau n'a pas pu s'afficher. Rechargez la page.</p><p class="muted" style="font-size:12px">Détail : ${htmlSur(String((e && e.message) || e).slice(0, 160))}</p>`;
  });
})();
(function comparateur() {
  if (!COMPARATEUR_ACTIF) {   // retiré : ni lien dans le menu, ni page, ni chargement des données
    document.querySelectorAll('[data-view="comparateur"]').forEach((n) => n.remove());
    return;
  }
  const grille = document.getElementById("cp-grille");
  if (!grille) return;
  let tout = [], meteo = null, annonces = null;
  const per = document.getElementById("cp-perimetre"), reg = document.getElementById("cp-region");
  const garde = (f) => (per.value !== "sonde" || !!f.sonde) && (reg.value === "tous" || f.origine === reg.value);
  const dessiner = () => {
    const liste = tout.filter(garde);
    document.getElementById("cp-matrices").innerHTML = liste.length ? rendreMatrices(liste, meteo, annonces) : '<p class="muted">Aucun fournisseur validé dans ce périmètre pour l\'instant.</p>';
    grille.innerHTML = liste.map((f) => carteComparateur(f, meteo)).join("");
  };
  Promise.all([frais("comparateur.json").then((r) => (r.ok ? r.json() : null)).catch(() => null), lire("meteo.json"),
    frais("fournisseurs.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)]).then(([d, me, an]) => {
    meteo = me; annonces = an;
    tout = ((d && d.fournisseurs) || []).filter((f) => f && f.nom && (f.sources || []).length);
    if (!tout.length) { document.getElementById("cp-matrices").innerHTML = '<p class="muted">Le comparateur arrive bientôt.</p>'; return; }
    const maj = d.mis_a_jour ? new Date(d.mis_a_jour + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
    document.getElementById("cp-chiffres").innerHTML = cpChiffres(tout, maj);
    dessiner();
    const apercu = document.getElementById("cp-apercu");
    if (apercu) apercu.innerHTML = rendreMatrices(tout.slice(0, 4), meteo, annonces, new Date(), "eval");
  });
  per.addEventListener("change", () => tout.length && dessiner());
  reg.addEventListener("change", () => tout.length && dessiner());
})();

(function mercato() {
  const el = document.querySelector("[data-mercato]");
  if (!el) return;
  let donnees = null;
  // Le tableau complet ne montre que le mercato (Côté fournisseurs a sa propre rubrique dans IRIS raconte).
  // « Voir le tableau complet » mène à la page de La Ligue IA (IRIS raconte) : classement, transferts et stats.
  // id : un mouvement précis (la barre, une notification) → l'onglet Transferts, sur sa ligne (31/12/2026, Emmanuelle).
  const ouvrir = (id) => { const h = id ? "ligue-" + id : "ligue"; if (location.hash === "#" + h) show(h); else location.hash = h; };
  const ecranPoint = document.getElementById("point-mercato");
  const resultats = async (ids) => {
    try { const r = await fetch("/api/vote?ids=" + ids.join(","), { cache: "no-store" }); return r.ok ? await r.json() : {}; } catch (e) { return {}; }
  };
  const ouvrirPoint = async () => {
    if (!ecranPoint || !donnees) return;
    document.getElementById("pv-contenu").innerHTML = rendrePoint(donnees);
    ecranPoint.hidden = false; document.body.style.overflow = "hidden";
    ecranPoint.querySelector("[data-fermer-point]").focus();
  };
  const fermer = () => {
    if (ecranPoint) ecranPoint.hidden = true;
    document.body.style.overflow = "";
  };
  async function partager(bouton) {
    const id = bouton.dataset.partagerCarte, url = `/d/cartes/${id}.jpg`;
    const titre = `C'est signé · ${bouton.dataset.nom} · Le mercato de l'IA`;
    try {
      const blob = await (await fetch(url)).blob();
      const fichier = new File([blob], `iris-mercato-${id}.jpg`, { type: "image/jpeg" });
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
        await navigator.share({ files: [fichier], title: titre, text: titre + " " + location.origin + "/?mercato=1#une" });
        return;
      }
    } catch (e) { if (e && e.name === "AbortError") return; }
    window.open(url, "_blank", "noopener");          // ordinateur : la carte s'ouvre, prête à enregistrer
  }
  document.addEventListener("click", async (e) => {
    const vote = e.target.closest("[data-vote] [data-choix]");
    if (vote) {
      const bloc = vote.closest("[data-vote]"), id = bloc.dataset.vote, choix = vote.dataset.choix;
      bloc.querySelectorAll("[data-choix]").forEach((b) => b.setAttribute("aria-pressed", String(b === vote)));
      bloc.querySelector(".pv-merci").hidden = false;
      const v = votesGardes(); v[id] = choix;
      try { localStorage.setItem("iris-votes", JSON.stringify(v)); } catch (err) { /* navigation privée */ }
      fetch("/api/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, choix, votant: votant() }) }).catch(() => {});
      return;
    }
    const onglet = e.target.closest(".lg [data-onglet]");
    if (onglet) {
      const lg = onglet.closest(".lg"), id = onglet.dataset.onglet;
      lg.querySelectorAll(".lg-onglets [data-onglet]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.onglet === id)));
      lg.querySelectorAll("[data-panneau]").forEach((p) => { p.hidden = p.dataset.panneau !== id; });
      if (!onglet.closest(".lg-onglets")) lg.querySelector(".lg-onglets").scrollIntoView({ block: "start", behavior: "smooth" });
      return;
    }
    const carte = e.target.closest("[data-partager-carte]");
    if (carte) { e.preventDefault(); partager(carte); return; }
    if (e.target.closest("[data-ouvrir-point]")) { e.preventDefault(); ouvrirPoint(); }
    else if (e.target.closest("[data-ouvrir-mercato]")) { e.preventDefault(); ouvrir(e.target.closest("[data-ouvrir-mercato]").dataset.ouvrirMercato); }
    else if (e.target.closest("[data-fermer-point]") || e.target === ecranPoint) fermer();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ecranPoint && !ecranPoint.hidden) fermer(); });
  frais("mercato.json").then((r) => (r.ok ? r.json() : null)).then((d) => {
    const page = document.getElementById("lg-vue");
    const favori = document.createElement("div");
    favori.className = "fav-place";
    el.after(favori);
    const rendrePage = () => {
      if (page && d) page.innerHTML = `<div class="mxc-cadre lg-carte">${rendreMercato(d, true)}</div>`;
      if (page && d) remplirObservatoire(page, d);
      remplirFilDirect(favori, d);   // 25/12/2026 : le fil en direct remplace la barre « Mon équipe »
    };
    rendrePage();
    const h = rendreBarre(d);
    if (!h) return;
    donnees = d; el.innerHTML = h; el.hidden = false;
    // Depuis une notification du mercato : /?mercato=1#une ouvre le tableau complet.
    const q = new URLSearchParams(location.search);
    if (q.get("point") === "1") ouvrirPoint();          // la notification du vendredi
    else if (q.get("mercato") === "1") ouvrir(idMercato(dernierMouvement(d.transferts || [])));   // anciennes notifications
  }).catch(() => {});
})();

/* ---------- Mon profil (#profil) ----------
   La page de l'abonné : sa formule, son Iris Club, ses notifications, son compte. Version démo : il n'y a pas
   encore de compte ni de paiement. Les réglages passent par la cloche (mêmes boutons, même enregistrement),
   le nom et l'e-mail restent dans ce navigateur. Quand on s'abonne depuis un bouton « Passer à… », on arrive ici. */
const MOIS_PROFIL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
(function profil() {
  const el = document.getElementById("profil");
  if (!el) return;
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } };
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NOMS = Object.fromEntries([...document.querySelectorAll("[data-club]")].map((c) => [c.dataset.club, c.closest("label").textContent.trim()]));
  const INCLUS = [
    ["L'Iris Club : suivre mes fournisseurs", "plus"],
    ["La météo de la semaine, chaque dimanche", "plus"],
    ["Chaque « Et si… ? » du mois", "plus"],
    ["Ma Météo : mes fournisseurs heure par heure", "premium"],
    ["Ce que la sonde a mesuré, dans chaque article", "premium"],
  ];
  let mercato = null, confirmer = false, message = "";
  frais("mercato.json").then((r) => (r.ok ? r.json() : null)).then((d) => { mercato = d; rendre(); }).catch(() => {});

  function dernierMouvement(suivis) {
    const liste = (mercato && mercato.transferts) || [];
    const noms = suivis.map((s) => (NOMS[s] || s).toLowerCase().replace(/ ai$/, ""));
    return liste.find((m) => {
      const t = `${m.pour || ""} ${(m.quitte || []).join(" ")}`.toLowerCase();
      return noms.some((n) => t.includes(n));
    });
  }

  function rendre() {
    const plan = document.body.dataset.plan || "standard";
    const abonne = plan !== "standard";
    const premium = plan === "premium";
    const cloche = document.querySelector("[data-cloche]");
    const notifs = !!(cloche && cloche.classList.contains("on"));
    const sujets = lire("iris-sujets", ["articles"]);
    const suivis = lire("iris-fournisseurs", []);
    const moi = lire("iris-profil", {});
    const outils = mesOutils() || [];
    const initiales = (moi.nom || "").split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join("") || "?";
    let bienvenue = false;
    try { bienvenue = sessionStorage.getItem("iris-bienvenue") === "1"; } catch (e) { /* rien */ }
    const formule = (id, nom, sous) => `<button type="button" class="pf-formule${plan === id ? " on" : ""}" data-pf-plan="${id}" aria-pressed="${plan === id}">
        <b>${nom}</b><span>${plan === id ? "✓ Ma formule" : sous}</span></button>`;
    const interrupteur = (attr, valeur, titre, detail, actif, cache) => cache ? "" : `<button type="button" class="pf-ligne" role="switch" aria-checked="${actif}" ${attr}="${valeur}">
        <span><b>${titre}</b><small>${detail}</small></span><i class="pf-switch" aria-hidden="true"></i></button>`;
    const mvt = abonne && suivis.length ? dernierMouvement(suivis) : null;

    el.innerHTML = `
      ${bienvenue && abonne ? `<div class="pf-bienvenue" role="status"><p><b>Bienvenue dans l'Iris Club.</b> Votre abonnement est actif. Choisissez vos fournisseurs : Iris vous prévient dès qu'il se passe quelque chose chez eux.</p>
        <button type="button" data-pf-fermer aria-label="Fermer le message">✕</button></div>` : ""}
      <div class="pf-tete">
        <div class="pf-initiales" aria-hidden="true">${esc(initiales)}</div>
        <div>
          <span class="pf-badge">${abonne ? `Iris Club · ${premium ? "Pro" : "Membre"}` : "Lecteur Standard"}</span>
          <h1 class="pf-nom">${esc(moi.nom || "Mon profil")}</h1>
          <p class="pf-depuis">${abonne && moi.depuis ? `Membre depuis ${esc(moi.depuis)}` : "Version de démonstration : le compte et le paiement arrivent bientôt."}</p>
        </div>
      </div>

      <h2 class="pf-h2">Ma formule</h2>
      <div class="pf-formules">${formule("plus", "Membre", "IRIS raconte et le bilan de la semaine")}${formule("premium", "Pro", "Le bon rapport, au bon moment")}</div>
      <ul class="pf-inclus">${INCLUS.map(([t, niveau]) => {
        const ok = abonne && (niveau === "plus" || premium);
        return `<li class="${ok ? "ok" : ""}"><i aria-hidden="true">${ok ? "✓" : "—"}</i>${t}</li>`;
      }).join("")}</ul>

      ${abonne ? `
      <div class="pf-h2-ligne"><h2 class="pf-h2">Mes fournisseurs</h2><span>${suivis.length ? `${suivis.length} suivi${suivis.length > 1 ? "s" : ""}` : ""}</span></div>
      <div class="pf-club">${Object.entries(NOMS).map(([id, nom]) => `<button type="button" class="pf-chip${suivis.includes(id) ? " on" : ""}" data-pf-club="${id}" aria-pressed="${suivis.includes(id)}">${esc(nom)}</button>`).join("")}</div>
      <p class="pf-note">${notifs ? (mvt ? `Dernier mouvement chez vos fournisseurs : <b>${esc(mvt.entreprise)}</b> ${(mvt.quitte || []).length ? "passe à" : "signe avec"} ${esc(mvt.pour)}.` : "Vous êtes prévenu dès qu'une entreprise les rejoint ou les quitte.") : "Activez les notifications pour suivre vos fournisseurs."}</p>
      ${premium ? `<a class="pf-carte" href="#meteo"><span><b>Ma Météo</b><small>L'état de mes fournisseurs, heure par heure.</small></span><i aria-hidden="true">›</i></a>` : ""}` : ""}

      <div class="pf-h2-ligne"><h2 class="pf-h2">Mes outils</h2><span>${outils.length ? `${outils.length} choisi${outils.length > 1 ? "s" : ""}` : ""}</span></div>
      <div class="pf-club">${OUTILS.map((o) => `<button type="button" class="pf-chip${outils.includes(o.id) ? " on" : ""}" data-pf-outil="${o.id}" aria-pressed="${outils.includes(o.id)}">${esc(o.nom)}</button>`).join("")}</div>
      <p class="pf-note">Les news qui touchent ces outils portent l'étiquette « Te concerne ». Tu reçois toujours toutes les news. <button type="button" class="pf-lien" data-outils-ouvrir>Revoir les cartes</button></p>

      <h2 class="pf-h2">Mes notifications</h2>
      <div class="pf-bloc">
        ${interrupteur("data-pf-activer", "1", "Les nouveaux articles", "À la une, Tous connectés, le Détour, le mercato.", notifs)}
        ${interrupteur("data-pf-sujet", "plus", "IRIS raconte", "Le bilan du dimanche, les « Et si… ? ».", notifs && sujets.includes("plus"), !abonne)}
        ${interrupteur("data-pf-sujet", "alertes", "Les alertes de la sonde", "Une panne ou un ralentissement, dès que la sonde le voit.", notifs && sujets.includes("alertes"), !premium)}
      </div>
      <p class="pf-note" role="status">${esc(message) || (notifs ? "✓ Activées sur cet appareil." : "Désactivées sur cet appareil.")}</p>

      <h2 class="pf-h2">Mon compte</h2>
      <form class="pf-bloc pf-compte" data-pf-compte>
        <label><span>Nom</span><input name="nom" type="text" autocomplete="name" value="${esc(moi.nom || "")}" placeholder="Prénom Nom" /></label>
        <label><span>E-mail</span><input name="email" type="email" autocomplete="email" value="${esc(moi.email || "")}" placeholder="vous@exemple.fr" /></label>
        <p class="pf-note">Gardés dans ce navigateur seulement. Bientôt : connexion par un lien envoyé par e-mail, sans mot de passe, et vos factures.</p>
      </form>
      ${abonne ? `<button type="button" class="pf-desabo" data-pf-desabo>${confirmer ? "Confirmer : repasser en Standard" : "Se désabonner"}</button>` : ""}
      <p class="pf-pied">Iris n'est jamais financé par les fournisseurs qu'il mesure. Vos choix de fournisseurs restent privés.</p>`;
  }

  const plusTard = () => { rendre(); setTimeout(rendre, 800); setTimeout(rendre, 2500); };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    message = "";
    const notifs = !!document.querySelector("[data-cloche].on");
    if (b.dataset.pfPlan) {
      const moi = lire("iris-profil", {});
      if (!moi.depuis) ecrire("iris-profil", { ...moi, depuis: `${MOIS_PROFIL[new Date().getMonth()]} ${new Date().getFullYear()}` });
      setPlan(b.dataset.pfPlan); confirmer = false;
    } else if (b.dataset.pfOutil) {
      const l = mesOutils() || [];
      garderOutils(l.includes(b.dataset.pfOutil) ? l.filter((x) => x !== b.dataset.pfOutil) : [...l, b.dataset.pfOutil]);
    } else if (b.hasAttribute("data-pf-fermer")) {
      try { sessionStorage.removeItem("iris-bienvenue"); } catch (err) { /* rien */ }
    } else if (b.hasAttribute("data-pf-desabo")) {
      if (confirmer) { setPlan("standard"); confirmer = false; message = "Vous êtes repassé en Standard."; }
      else confirmer = true;
    } else if (b.dataset.pfClub || b.dataset.pfSujet) {
      if (!notifs) { message = "Activez d'abord les nouveaux articles : c'est ce qui permet à Iris de vous prévenir."; }
      else {
        const cible = document.querySelector(b.dataset.pfClub ? `[data-club="${b.dataset.pfClub}"]` : `[data-push-sujet="${b.dataset.pfSujet}"]`);
        if (cible) cible.click();
      }
    } else if (b.hasAttribute("data-pf-activer")) {
      const action = document.querySelector("[data-push-activer]");
      if (action && !action.hidden) action.click();
      else message = "Ce navigateur ne permet pas les notifications. Sur iPhone : Partager → « Sur l'écran d'accueil », puis ouvrez Iris depuis l'icône.";
    }
    plusTard();
  });
  el.addEventListener("change", (e) => {
    const f = e.target.closest("[data-pf-compte]");
    if (!f) return;
    ecrire("iris-profil", { ...lire("iris-profil", {}), nom: f.nom.value.trim().slice(0, 80), email: f.email.value.trim().slice(0, 120) });
    rendre();
  });
  el.addEventListener("submit", (e) => e.preventDefault());
  // S'abonner depuis un bouton « Devenir Membre / Passer en Pro » : on arrive sur son profil, avec un mot d'accueil.
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-set-plan]");
    if (!b || b.closest(".plan-switch") || b.dataset.setPlan === "standard" || document.body.dataset.plan !== "standard") return;
    const moi = lire("iris-profil", {});
    if (!moi.depuis) ecrire("iris-profil", { ...moi, depuis: `${MOIS_PROFIL[new Date().getMonth()]} ${new Date().getFullYear()}` });
    try { sessionStorage.setItem("iris-bienvenue", "1"); } catch (err) { /* rien */ }
    setTimeout(() => { location.hash = "profil"; }, 0);
  }, true);
  window.addEventListener("hashchange", () => { if (location.hash === "#profil") plusTard(); });
  document.addEventListener("iris-outils", rendre);
  rendre();
})();

/* ---------- Talk to my IRIS data ----------
   Une question → une réponse en tableau de bord. Uniquement des données réelles :
   le mercato (mercato.json), les mesures de la sonde (donnees/meteo.json) et les articles publiés.
   Le résumé est calculé par des règles à partir des chiffres affichés : aucune phrase inventée. */
const TALK = (function talk() {
  const zone = document.getElementById("tk-reponse");
  if (!zone) return null;
  const types = document.getElementById("tk-types"), form = document.getElementById("tk-form"), champ = document.getElementById("tk-texte");
  const aide = document.getElementById("tk-aide"), histo = document.getElementById("tk-histo"), deja = document.getElementById("tk-deja");
  const CARTE_TERRES = "M24,28 L110,20 L170,16 L200,14 L236,40 L250,60 L228,70 L220,76 L208,90 L198,110 L196,100 L180,102 L166,108 L166,118 L180,118 L186,128 L194,140 L204,144 L194,144 L176,132 L150,120 L136,100 L124,92 L112,80 L112,64 L90,44 L60,40 L30,40Z M204,144 L240,140 L260,160 L290,172 L280,204 L264,214 L244,236 L230,270 L214,260 L216,220 L220,196 L198,170 L204,144Z M340,88 L342,74 L358,68 L350,64 L366,58 L376,52 L372,44 L370,36 L390,22 L420,18 L480,20 L520,14 L580,6 L640,16 L720,24 L720,32 L680,40 L644,56 L640,70 L620,76 L604,80 L604,100 L580,120 L570,140 L560,134 L556,144 L544,116 L520,130 L514,144 L504,120 L492,110 L474,110 L460,100 L472,124 L448,136 L430,104 L424,98 L432,88 L414,86 L408,80 L400,80 L392,84 L396,76 L384,72 L376,72 L366,74 L350,88Z M326,118 L340,100 L348,88 L380,86 L400,96 L424,98 L430,104 L448,136 L462,136 L440,164 L440,190 L430,210 L400,230 L390,216 L384,190 L378,162 L376,152 L344,152 L326,132Z M588,204 L620,184 L634,184 L650,190 L666,216 L652,238 L630,230 L590,230Z M348,60 L364,58 L356,46 L350,44Z M340,56 L348,56 L348,50 L340,52Z M250,40 L320,20 L320,0 L240,0 L214,4Z M620,98 L642,88 L644,72 L636,84Z M550,150 L570,172 L590,176 L600,170 L580,156Z M448,190 L460,190 L454,210 L448,204Z";
  const CARTE_GRILLE = "M0,40 H720 M0,100 H720 M0,160 H720 M0,220 H720 M120,0 V274 M240,0 V274 M360,0 V274 M480,0 V274 M600,0 V274";
  const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const MOIS_L = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const PAYS = { "France": [2.3, 46.8], "Royaume-Uni": [-2, 53.5], "Allemagne": [10.5, 51.2], "États-Unis": [-98, 39], "Chine": [105, 35],
    "Italie": [12.5, 42.8], "Espagne": [-3.7, 40.4], "Pays-Bas": [5.3, 52.1], "Belgique": [4.5, 50.6], "Suisse": [8.2, 46.8], "Pologne": [19.4, 52],
    "Suède": [16, 62], "Irlande": [-8, 53.2], "Japon": [138, 36.5], "Corée du Sud": [127.8, 36.5], "Inde": [79, 22], "Canada": [-100, 56],
    "Brésil": [-52, -10], "Australie": [134, -25], "Israël": [35, 31.5], "Émirats arabes unis": [54, 24] };
  const ORIGINE = { usa: "États-Unis", chine: "Chine", europe: "Europe" };
  const EUROPEENS = /mistral|ovh|scaleway|ionos|aleph alpha|deepl/i;
  const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const brut = (t) => String(t || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const nb = (n, mot, motP) => `${n} ${n > 1 ? (motP || mot + "s") : mot}`;
  const pct = (x) => (x == null ? "—" : `${String(Math.round(x * 10) / 10).replace(".", ",")} %`);
  const xy = (lon, lat) => [(lon + 180) * 2, (80 - lat) * 2];

  let meteo = null, mercato = null;
  const st = { cle: "mercato", f: "mistral", q: null, per: null };
  const HISTO_CLE = "iris-talk-histo";
  const lireHisto = () => { try { return JSON.parse(localStorage.getItem(HISTO_CLE) || "[]"); } catch (e) { return []; } };
  const ecrireHisto = (h) => { try { localStorage.setItem(HISTO_CLE, JSON.stringify(h.slice(0, 8))); } catch (e) { /* navigation privée */ } };

  const fournisseurs = () => (meteo && meteo.fournisseurs) || [];
  const nomF = (id) => (fournisseurs().find((f) => f.id === id) || {}).nom || ({ mistral: "Mistral AI", ovhcloud: "OVHcloud", scaleway: "Scaleway", ionos: "IONOS" }[id] || id);
  const QUESTIONS = () => [
    { cle: "mercato", court: "Qui change d'IA ? (mercato)", longue: "Qui a changé de fournisseur d'IA ces derniers mois ?" },
    { cle: "fournisseur", f: "mistral", court: `${nomF("mistral")} est-elle fiable ?`, longue: `${nomF("mistral")} a-t-elle été fiable ces derniers jours ?` },
    { cle: "maison", court: "L'IA à la maison, on en est où ?", longue: "L'IA à la maison : qu'en dit IRIS en ce moment ?" },
  ];
  function deviner(t) {
    const p = t.toLowerCase();
    const f = fournisseurs().find((x) => new RegExp("\\b" + (x.nom_court || x.nom).toLowerCase().split(" ")[0] + "\\b").test(p) || p.includes(x.id));
    if (/mercato|transf|client|quitt|change|chang[ée]|bouge|passe[nt]? (à|aux|chez)|fournisseur d/.test(p) && !/fiable|panne|lent|marche/.test(p)) return { cle: "mercato" };
    if (f) return { cle: "fournisseur", f: f.id };
    if (/maison|jouet|famil|no[ëe]l|enfant|quotidien|soci[ée]t[ée]|tous connect|grand public/.test(p)) return { cle: "maison" };
    if (/fiable|panne|lent|rapide|marche|dispon/.test(p)) return { cle: "fournisseur", f: st.f };
    return null;
  }

  /* --- briques communes --- */
  const puce = (on, attr, nom) => `<button type="button" class="tk-puce${on ? " on" : ""}" aria-pressed="${on}" ${attr}>${esc(nom)}</button>`;
  const tuile = (titre, corps, cls = "") => `<section class="tk-tuile ${cls}"><h3>${titre}</h3>${corps}</section>`;
  function carte(points, fleches, sous) {
    const pts = points.map((p) => { const [x, y] = xy(p.lon, p.lat); return `<circle cx="${x}" cy="${y}" r="${p.arrivee ? 5 : 6}" class="${p.arrivee ? "tk-pt-g" : "tk-pt-o"}"/>`; }).join("");
    const fl = fleches.map((f) => {
      const [x1, y1] = xy(f.de[0], f.de[1]), [x2, y2] = xy(f.vers[0], f.vers[1]);
      const d = Math.hypot(x2 - x1, y2 - y1), cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - d * 0.3;
      return `<path d="M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2}" class="${f.europe ? "tk-fl-c" : "tk-fl"}" marker-end="url(#tk-fleche)"/>`;
    }).join("");
    const legende = points.filter((p) => p.texte).map((p) => `<li><i class="${p.arrivee ? "tk-pt-g" : "tk-pt-o"}"></i><b>${esc(p.nom)}</b> ${esc(p.texte)}</li>`).join("");
    return `<p class="tk-sous">${sous}</p><div class="tk-carte"><svg viewBox="0 0 720 274" role="img" aria-label="Carte du monde">
      <defs><marker id="tk-fleche" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#FFCC00"/></marker></defs>
      <path d="${CARTE_GRILLE}" class="tk-graticule"/><path d="${CARTE_TERRES}" class="tk-terres"/>${fl}${pts}</svg></div><ul class="tk-legende">${legende}</ul>`;
  }
  const barres = (liste) => `<div class="tk-barres" aria-hidden="true">${liste.map((b) => `<div><span style="height:${Math.max(6, b.h)}%" class="${b.on ? "on" : ""}"></span><em>${esc(b.nom)}</em></div>`).join("")}</div>`;
  const resume = (phrases, conseil, note) => tuile(`<span class="tk-rond" aria-hidden="true"></span>Le résumé d'Iris`,
    phrases.map((p) => `<p>${p}</p>`).join("") + (conseil ? `<p class="tk-conseil">${conseil}</p>` : "") + `<p class="tk-note">${note}</p>`, "tk-large tk-analyse");
  const exporter = () => `<section class="tk-export"><h3>Export du rapport</h3>
    <button type="button" class="btn btn-yellow" data-tk-export="pdf">Télécharger en PDF</button>
    <button type="button" class="btn btn-outline" data-tk-export="mail">L'envoyer par e-mail</button>
    <button type="button" class="btn btn-outline" data-tk-export="lien">Copier le lien</button></section>`;
  function cadre(question, periodes, titre, sources, tuiles, apres = "") {
    return `<div class="tk-tete"><p class="tk-bulle">${esc(question)}</p></div>
      <div class="tk-perimetre" role="group" aria-label="Périmètre"><span class="tk-sur">Périmètre</span>${periodes}</div>
      <p class="tk-sur tk-jaune">La réponse d'Iris · ${sources}</p><h2 class="tk-titre">${titre}</h2>
      <div class="tk-grille">${tuiles}</div>${apres}${exporter()}
      <p class="rule">${typeof RAPPEL !== "undefined" ? RAPPEL : ""}</p>`;
  }
  const periodes = (liste, actuel) => liste.map(([v, nom]) => puce(actuel === v, `data-tk-per="${v}"`, nom)).join("");

  /* --- 1. Le mercato --- */
  function repMercato(question) {
    const tous = ((mercato && mercato.transferts) || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!tous.length) return `<p class="muted">Le mercato se charge…</p>`;
    const dernier = tous[0].date;   // « AAAA-MM »
    const recul = (n) => { const [a, m] = dernier.split("-").map(Number); const d = new Date(a, m - 1 - n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
    const premier = tous[tous.length - 1].date;
    const moisTxt = (am) => `${MOIS_L[+am.slice(5) - 1]} ${am.slice(0, 4)}`;
    const PER = [["mois", `En ${MOIS_L[+dernier.slice(5) - 1]}`], ["3m", "3 mois"], ["tout", "Tout"]];
    const per = PER.some(([v]) => v === st.per) ? st.per : "tout";
    const depuis = { mois: dernier, "3m": recul(2), tout: premier }[per];
    const perTxt = per === "mois" ? `en ${moisTxt(dernier)}` : `depuis ${moisTxt(depuis)}`;
    const mv = tous.filter((m) => m.date >= depuis);
    const n = mv.length;
    const compte = (o) => mv.filter((m) => m.pour_origine === o).length;
    const ouverts = mv.filter((m) => /ouvert/i.test((m.comment || "") + " " + (m.pour || ""))).length;
    const partiels = mv.filter((m) => m.en_partie).length;
    const quittentEurope = mv.filter((m) => (m.quitte || []).some((q) => EUROPEENS.test(q))).length;
    const versEurope = compte("europe");
    const dest = ["chine", "usa", "europe"].map((o) => [o, compte(o)]).sort((a, b) => b[1] - a[1]);
    const titre = n ? `${nb(n, "mouvement")} ${perTxt}.${dest[0][1] ? ` ${dest[0][1]} vers ${dest[0][0] === "usa" ? "les États-Unis" : dest[0][0] === "chine" ? "la Chine" : "l'Europe"}.` : ""}` : `Aucun mouvement public ${perTxt}.`;

    const lignes = [["Vers la Chine", compte("chine"), "chine"], ["Vers les États-Unis", compte("usa"), "usa"], ["Vers l'Europe", versEurope, "europe"]];
    const bilan = lignes.map(([nom, c, o]) => `<div class="tk-jauge"><p><span>${nom}</span><b>${c}</b></p><div><span class="tk-j-${o}" style="width:${n ? (c / n) * 100 : 0}%"></span></div></div>`).join("")
      + (n ? `<p class="tk-encart">${ouverts} sur ${n} passent à des modèles ouverts</p><p class="tk-encart">${partiels} ne changent qu'en partie</p>` : "");

    // La carte : d'où part l'entreprise, vers le pays du nouveau modèle.
    const parPays = {};
    mv.forEach((m) => { if (PAYS[m.pays]) (parPays[m.pays] = parPays[m.pays] || []).push(m.entreprise); });
    const paysDest = (m) => Object.keys(PAYS).find((p) => (m.pour || "").includes(p)) || ORIGINE[m.pour_origine];
    const arrivees = {};
    mv.forEach((m) => { const p = paysDest(m); if (p && PAYS[p]) arrivees[p] = (arrivees[p] || 0) + 1; });
    const points = [
      ...Object.entries(parPays).map(([p, ents]) => ({ nom: p, lon: PAYS[p][0], lat: PAYS[p][1], texte: [...new Set(ents)].join(", ") })),
      ...Object.entries(arrivees).filter(([p]) => !parPays[p]).map(([p, c]) => ({ nom: p, lon: PAYS[p][0], lat: PAYS[p][1], arrivee: true, texte: nb(c, "arrivée") })),
    ];
    const fleches = mv.map((m) => ({ de: PAYS[m.pays], vers: PAYS[paysDest(m)], europe: m.pour_origine === "europe" }))
      .filter((f) => f.de && f.vers && (f.de[0] !== f.vers[0] || f.de[1] !== f.vers[1]));

    // Mois par mois
    const mois = [];
    for (let i = 0; ; i++) { const am = recul(i); mois.unshift(am); if (am <= premier || i > 23) break; }
    const parMois = mois.map((am) => [am, tous.filter((m) => m.date === am).length]);
    const mx = Math.max(1, ...parMois.map((x) => x[1]));
    const tableau = mv.map((m) => `<tr><td><b>${esc(m.entreprise)}</b><span>${esc(m.pays)}</span></td><td>${esc((m.quitte || []).join(", ") || "Nouveau client")}</td>
      <td><i class="tk-j-${esc(m.pour_origine)}"></i><b>${esc(m.pour)}</b><span>${m.en_partie ? "En partie" : "En entier"}</span></td><td>${MOIS_C[+m.date.slice(5) - 1]} ${m.date.slice(0, 4)}</td>
      <td>${m.source && m.source.url ? `<a href="${esc(m.source.url)}" target="_blank" rel="noopener">${esc(m.source.media)} ↗</a>` : esc((m.source || {}).media || "")}</td></tr>`).join("");

    const phrases = n ? [
      `${nb(n, "changement")} de fournisseur ${n > 1 ? "annoncés" : "annoncé"} publiquement ${perTxt}. Chaque ligne du tableau renvoie à sa source : pas de rumeur.`,
      dest[0][1] ? `La destination qui revient le plus : ${dest[0][0] === "usa" ? "les États-Unis" : dest[0][0] === "chine" ? "la Chine" : "l'Europe"}, ${dest[0][1]} sur ${n}.` : "",
      `${ouverts} ${ouverts > 1 ? "entreprises passent" : "entreprise passe"} à des modèles ouverts, et ${partiels} ne ${partiels > 1 ? "changent" : "change"} qu'en partie.`,
      `Côté fournisseurs européens : ${nb(versEurope, "arrivée")}, ${nb(quittentEurope, "départ")}.`,
    ].filter(Boolean) : [`Aucun changement public ${perTxt}. Essayez une période plus longue.`];
    const vendredi = [5, 6].includes(new Date().getDay());

    return cadre(question, periodes(PER, per), esc(titre), `${nb(n, "annonce")} ${n > 1 ? "publiques" : "publique"}, toutes sourcées`,
      tuile("Vers où ils partent", bilan)
      + tuile("Qui part, vers où", carte(points, fleches, "Jaune : l'entreprise qui change · Flèche : vers le pays du nouveau modèle"), "tk-large")
      + tuile("Mois par mois", `<p class="tk-chiffre"><b>${n}</b><span>${n > 1 ? "mouvements" : "mouvement"}<br/><em>${perTxt}</em></span></p>`
        + barres(parMois.map(([am, c]) => ({ nom: MOIS_C[+am.slice(5) - 1], h: (c / mx) * 100, on: am >= depuis }))) + `<a href="#une" class="tk-plus">Voir le mercato →</a>`)
      + resume(phrases, vendredi ? `Le point du mercato est en ligne : <a href="#une">le bilan de la semaine →</a>` : `Vendredi, le point du mercato : le bilan de la semaine.`,
        "Résumé calculé automatiquement à partir des seules données ci-dessus (iris/mercato.json)."),
      n ? `<section class="tk-tuile tk-tableau"><h3>Les mouvements, un par un</h3><div class="tk-defile"><table><thead><tr><th>Entreprise</th><th>Quitte</th><th>Pour</th><th>Quand</th><th>Source</th></tr></thead><tbody>${tableau}</tbody></table></div>
        <p class="tk-note">Uniquement des annonces publiques et sourcées. Pas de rumeurs.</p></section>` : "");
  }

  /* --- 2. Un fournisseur mesuré par la sonde --- */
  const ICONE = { soleil: "sun", eclaircie: "cloudsun", nuage: "fog", brouillard: "fog", averse: "rain", pluie: "rain", orage: "storm" };
  const COULEUR = { soleil: "#FFCC00", eclaircie: "#E8C34A", nuage: "#9A9A9A", brouillard: "#9A9A9A", averse: "#7FA6F5", pluie: "#7FA6F5", orage: "#FF4A3D" };
  function repFournisseur(question) {
    const fs = fournisseurs();
    if (!fs.length) return `<p class="muted">Les mesures de la sonde se chargent…</p>`;
    const f = fs.find((x) => x.id === st.f) || fs[0];
    const PER = [["24h", "24 h"], ["7j", "7 jours"], ["30j", "30 jours"]];
    const per = PER.some(([v]) => v === st.per) ? st.per : "7j";
    const perTxt = { "24h": "sur 24 heures", "7j": "sur 7 jours", "30j": "sur 30 jours" }[per];
    const dispo = (x) => ((x.disponibilite || {})[per]);
    const d = dispo(f), incidents = (f.incidents_30j || []);
    const bien = f.etat === "soleil" || f.etat === "eclaircie";
    const titre = d == null ? `${f.nom} : ${f.libelle.toLowerCase()}.`
      : bien ? `${f.nom} va bien : disponible à ${pct(d)} ${perTxt}.` : `${f.nom} : ${f.libelle.toLowerCase()}. Disponible à ${pct(d)} ${perTxt}.`;
    const meteoListe = fs.map((x) => `<button type="button" class="tk-meteo${x.id === f.id ? " on" : ""}" data-tk-f="${esc(x.id)}" aria-pressed="${x.id === f.id}">
      <svg class="wx" aria-hidden="true"><use href="#wx-${ICONE[x.etat] || "unknown"}"/></svg><span><b>${esc(x.nom_court || x.nom)}</b><em>${esc(x.libelle)}</em></span><strong>${pct(dispo(x))}</strong></button>`).join("");
    const chrono = (f.chronologie || []).slice(-24);
    const heures = chrono.map((c) => `<span title="${esc(c.heure.slice(11, 16))} : ${esc(c.etat)}${c.ttft_ms ? " · " + c.ttft_ms + " ms" : ""}" style="background:${COULEUR[c.etat] || "#2A2A2A"}"></span>`).join("");
    const arts = Object.entries(ARTICLES).filter(([, a]) => a && a.title && (SUIVIS.find((s) => s.id === f.id) || { motif: new RegExp(f.nom, "i") }).motif
      .test(brut([a.title, a.chapo, ...(a.fait || []), ...(a.consequence || []), ...(a.lien || [])].join(" "))))
      .sort(([, a], [, b]) => String(b.date || "").localeCompare(String(a.date || "")));
    const lenteur = f.lenteur ? Math.round((f.lenteur - 1) * 100) : null;
    const phrases = [
      d != null ? `La sonde a trouvé ${f.nom} disponible ${pct(d)} du temps ${perTxt}.` : `Pas assez de mesures ${perTxt} pour donner un chiffre.`,
      f.ttft_ms ? `À la dernière mesure, il fallait ${f.ttft_ms.toLocaleString("fr-FR")} ms pour obtenir le premier mot${f.reference_ttft_ms ? `, contre ${f.reference_ttft_ms.toLocaleString("fr-FR")} ms d'habitude` : ""}${lenteur != null && Math.abs(lenteur) >= 5 ? ` (${lenteur > 0 ? "+" : ""}${lenteur} %)` : ""}.` : "",
      incidents.length ? `${nb(incidents.length, "incident")} sur les 30 derniers jours.` : "Aucun incident sur les 30 derniers jours.",
      arts.length ? `IRIS en parle dans ${nb(arts.length, "article")}.` : "",
    ].filter(Boolean);
    return cadre(question, periodes(PER, per), esc(titre), `les mesures de la sonde · ${nb(arts.length, "article")}`,
      tuile("La météo de vos fournisseurs", `<div class="tk-meteos">${meteoListe}</div><p class="tk-note">Disponibilité ${perTxt}. Touchez un fournisseur pour changer de réponse.</p>`)
      + tuile(`${esc(f.nom)}, heure par heure`, `<p class="tk-sous">Les dernières heures mesurées, une case par heure</p><div class="tk-heures">${heures || '<p class="muted">Pas de mesures récentes.</p>'}</div>
        <ul class="tk-legende tk-legende-ciel"><li><i style="background:#FFCC00"></i>Tout va bien</li><li><i style="background:#9A9A9A"></i>Ça ralentit</li><li><i style="background:#FF4A3D"></i>Panne</li><li><i style="background:#2A2A2A"></i>Pas de mesure</li></ul>
        <div class="tk-dispos">${[["24h", "24 h"], ["7j", "7 jours"], ["30j", "30 jours"]].map(([k, nom]) => `<p><b>${pct((f.disponibilite || {})[k])}</b><span>disponible<br/>sur ${nom}</span></p>`).join("")}${f.ttft_ms ? `<p><b>${f.ttft_ms.toLocaleString("fr-FR")} ms</b><span>avant le premier mot<br/>(dernière mesure)</span></p>` : ""}</div>
        ${incidents.length ? `<p class="tk-sous">Incidents sur 30 jours</p><ul class="tk-incidents">${incidents.slice(0, 4).map((i) => `<li>${i.debut ? esc(etiquetteJour(i.debut.slice(0, 10))) + ", " + esc(i.debut.slice(11, 16).replace(":", " h ")) : ""}${i.duree_min ? ` · ${i.duree_min} min` : ""}${i.en_cours ? " · <b>en cours</b>" : ""}</li>`).join("")}</ul>` : ""}`, "tk-large")
      + tuile("Dans l'actualité", `<p class="tk-chiffre"><b>${arts.length}</b><span>${arts.length > 1 ? "articles" : "article"} IRIS<br/><em>citent ${esc(f.nom)}</em></span></p>
        <ul class="tk-arts">${arts.slice(0, 3).map(([id, a]) => `<li><a href="#article-${esc(id)}">${esc(brut(a.title))}</a></li>`).join("")}</ul>`)
      + resume(phrases, bien ? "" : `Voir le détail dans <a href="#alertes">Alertes</a>.`, "Résumé calculé automatiquement à partir des mesures de la sonde (donnees/meteo.json). Mesures externes, indicatives."));
  }

  /* --- 3. L'IA à la maison (Tous connectés) --- */
  function repMaison(question) {
    const idsPub = new Set(((typeof PUB !== "undefined" && PUB && PUB.tous_connectes) || []).map((a) => a && a.id));
    const arts = Object.entries(ARTICLES).filter(([id, a]) => a && a.title && (a.audience === "public" || idsPub.has(id)))
      .sort(([, a], [, b]) => String(b.date || "").localeCompare(String(a.date || "")));
    const PER = [["tout", "Toutes les histoires"]];
    const textes = arts.map(([, a]) => brut([a.title, a.tag, a.chapo, ...(a.fait || []), ...(a.consequence || []), ...(a.lien || [])].join(" ")));
    const themes = {};
    arts.forEach(([, a]) => brut(a.tag).split("·").map((x) => x.trim()).filter((x) => x && !/^(retour sur|bilan|[a-zéû]+\.? \d{4}|été \d{4}|\d{4})$/i.test(x)).forEach((t) => { themes[t] = (themes[t] || 0) + 1; }));
    const topThemes = Object.entries(themes).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const mxT = Math.max(1, ...topThemes.map((t) => t[1]));
    const paysCites = Object.keys(PAYS).map((p) => [p, textes.filter((t) => t.includes(p)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const points = paysCites.map(([p, c], i) => ({ nom: p, lon: PAYS[p][0], lat: PAYS[p][1], arrivee: i > 0, texte: nb(c, "histoire") }));
    const n = arts.length;
    const titre = n ? `${nb(n, "histoire")} dans Tous connectés.${topThemes[0] ? ` Le thème qui revient : ${topThemes[0][0].toLowerCase()}.` : ""}` : "Pas encore d'histoire publiée.";
    const dernier = arts[0] && arts[0][1];
    const phrases = [
      `Tous connectés raconte l'IA et le numérique du quotidien : ${nb(n, "histoire")} publiée${n > 1 ? "s" : ""} à ce jour.`,
      topThemes.length ? `Les thèmes qui reviennent : ${topThemes.slice(0, 3).map((t) => t[0].toLowerCase()).join(", ")}.` : "",
      dernier ? `La plus récente : « ${esc(brut(dernier.title))} »${dernier.date ? `, le ${etiquetteJour(dernier.date).toLowerCase()}` : ""}`.replace(/\.?$/, ".") : "",
      paysCites.length ? `Le pays le plus cité : ${paysCites[0][0]} (${nb(paysCites[0][1], "histoire")}).` : "",
    ].filter(Boolean);
    return cadre(question, periodes(PER, "tout"), esc(titre), `${nb(n, "histoire")} de Tous connectés`,
      tuile("Les thèmes", topThemes.map(([t, c]) => `<div class="tk-jauge"><p><span>${esc(t)}</span><b>${c}</b></p><div><span class="tk-j-chine" style="width:${(c / mxT) * 100}%"></span></div></div>`).join("") || '<p class="muted">—</p>')
      + tuile("Les pays dont on parle", carte(points, [], "Nombre d'histoires qui citent chaque pays"), "tk-large")
      + tuile("Les dernières histoires", `<p class="tk-chiffre"><b>${n}</b><span>histoires<br/><em>publiées</em></span></p>
        <ul class="tk-arts">${arts.slice(0, 3).map(([id, a]) => `<li><a href="#article-${esc(id)}">${esc(brut(a.title))}</a></li>`).join("")}</ul><a href="#vies" class="tk-plus">Ouvrir Tous connectés →</a>`)
      + resume(phrases, "", "Résumé calculé automatiquement à partir des articles publiés."));
  }

  /* --- rendu --- */
  function rendre() {
    const qs = QUESTIONS();
    const type = qs.find((q) => q.cle === st.cle && (q.cle !== "fournisseur" || q.f === st.f));
    const question = st.q || (type ? type.longue : st.cle === "fournisseur" ? `${nomF(st.f)} est-il fiable en ce moment ?` : "");
    types.innerHTML = qs.map((q) => puce(!st.q && q.cle === st.cle && (q.cle !== "fournisseur" || q.f === st.f), `data-tk-type="${q.cle}" data-tk-type-f="${q.f || ""}"`, q.court)).join("");
    const h = lireHisto();
    histo.innerHTML = h.length ? h.map((x, i) => `<li><button type="button" data-tk-histo="${i}" class="${st.q === x.q ? "on" : ""}">${esc(x.q)}<em>${esc(x.quand)}</em></button></li>`).join("")
      : `<li class="tk-vide">Vos questions apparaîtront ici.</li>`;
    zone.innerHTML = st.cle === "fournisseur" ? repFournisseur(question) : st.cle === "maison" ? repMaison(question) : repMercato(question);
  }
  function choisir(cle, f, q) {
    st.cle = cle; if (f) st.f = f; st.q = q || null; st.per = null; aide.textContent = "";
    rendre();
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tk-type]");
    if (t) return choisir(t.dataset.tkType, t.dataset.tkTypeF);
    const hb = e.target.closest("[data-tk-histo]");
    if (hb) { const x = lireHisto()[+hb.dataset.tkHisto]; if (x) choisir(x.cle, x.f, x.q); return; }
    const p = e.target.closest("[data-tk-per]");
    if (p) { st.per = p.dataset.tkPer; return rendre(); }
    const fb = e.target.closest("[data-tk-f]");
    if (fb) { st.f = fb.dataset.tkF; st.q = null; return rendre(); }
    const x = e.target.closest("[data-tk-export]");
    if (!x) return;
    const titre = (zone.querySelector(".tk-titre") || {}).textContent || "IRIS";
    const lien = location.origin + location.pathname + "#talk";
    if (x.dataset.tkExport === "pdf") { document.body.classList.add("tk-impression"); window.print(); setTimeout(() => document.body.classList.remove("tk-impression"), 500); }
    else if (x.dataset.tkExport === "mail") location.href = `mailto:?subject=${encodeURIComponent("IRIS · " + titre)}&body=${encodeURIComponent(titre + "\n\nLa réponse complète sur IRIS : " + lien)}`;
    else if (navigator.clipboard) navigator.clipboard.writeText(lien).then(() => toast("Lien copié.")).catch(() => toast(lien));
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = champ.value.trim();
    if (!q) return;
    const r = deviner(q);
    if (!r) { aide.textContent = "Pour l'instant, Iris sait répondre sur le mercato, sur un fournisseur mesuré (Mistral AI, OVHcloud, Scaleway, IONOS) et sur l'IA à la maison. Essayez une question type."; return; }
    const d = new Date();
    const quand = `${etiquetteJour(d.toISOString().slice(0, 10))}, ${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
    ecrireHisto([{ q, cle: r.cle, f: r.f, quand }, ...lireHisto().filter((x) => x.q !== q)]);
    champ.value = "";
    choisir(r.cle, r.f, q);
    if (window.matchMedia("(max-width: 1000px)").matches) zone.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  if (deja && window.matchMedia("(min-width: 900px)").matches) deja.open = true;
  lire("meteo.json").then((m) => { meteo = m; rendre(); });
  frais("mercato.json").then((r) => (r.ok ? r.json() : null)).then((d) => { mercato = d; rendre(); }).catch(() => {});
  rendre();
  return { rendre };
})();
// Les articles publiés arrivent après : on refait la réponse quand on ouvre la page.
window.addEventListener("hashchange", () => { if (location.hash === "#talk" && TALK) TALK.rendre(); });

if (typeof module !== "undefined") module.exports = { rendreBandeauSonde, rendreMercato, rendreFournisseurs, carteComparateur, rendreMatrices, cpNotes, annoncesFournisseurs, rendrePoint, rendreBarre, idMercato, deLaSemaine };
