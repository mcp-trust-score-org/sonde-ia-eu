// GET /a/<id>, /h/<id>, /s/<id> (vercel.json renvoie ici) : l'adresse de partage d'un article,
// d'une histoire ou d'un scénario.
// LinkedIn, WhatsApp, les SMS… lisent l'en-tête de la page pour fabriquer l'aperçu : ici, il porte
// le vrai titre, le vrai résumé et la vraie image du contenu. Le lecteur, lui, est aussitôt emmené
// sur la page du site (#article-…, #passe-…, #plus-etsi-…). Rien n'est gardé sur qui partage ou qui clique.
const { lireDepot } = require("./_depot");

const BASE = "https://www.iris-club-media.com";
const DEFAUT = {
  titre: "Iris — Les tendances passent. La dépendance reste.",
  resume: "Le média qui raconte notre dépendance à la technologie, et mesure les fournisseurs d'IA européens : pannes, lenteurs, engagements tenus ou non.",
  image: `${BASE}/assets/partage.jpg`,
};
// type -> [fichier du dépôt, où trouver le contenu, adresse sur le site]
const TYPES = {
  a: ["iris/publies.json", (d, id) => [...(d.une || []), ...(d.tous_connectes || [])].find((x) => x && x.id === id), (id) => `/#article-${id}`],
  h: ["iris/passe.json", (d, id) => (d.episodes || []).find((x) => x && x.id === id && (x.statut === "publie" || (x.sortie_le && x.sortie_le <= new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })))), (id) => `/#passe-${id}`],
  s: ["iris/plus.json", (d, id) => (d.et_si || []).find((x) => x && x.id === id), (id) => `/#plus-etsi-${id}`],
};
const RUBRIQUE = { a: "Iris", h: "Iris · Une histoire à écouter", s: "Iris · Un scénario à explorer" };

const sur = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brut = (t) => String(t || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").trim();
function court(t, n = 200) {
  const s = brut(t);
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/\s+\S*$/, "") + "…";
}
function absolue(img) {
  const s = String(img || "");
  if (/^https:\/\//.test(s)) return s;
  if (!/^[\w\-./?=&]+$/.test(s) || s.includes("..")) return DEFAUT.image;
  return `${BASE}/${s.replace(/^\/+/, "")}`;
}

function page({ titre, resume, image, adresse, cible, type }) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${sur(titre)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${sur(resume)}">
<link rel="canonical" href="${sur(adresse)}">
<meta property="og:type" content="${type === "defaut" ? "website" : "article"}">
<meta property="og:site_name" content="Iris">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${sur(titre)}">
<meta property="og:description" content="${sur(resume)}">
<meta property="og:url" content="${sur(adresse)}">
<meta property="og:image" content="${sur(image)}">
<meta property="og:image:alt" content="${sur(titre)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${sur(titre)}">
<meta name="twitter:description" content="${sur(resume)}">
<meta name="twitter:image" content="${sur(image)}">
<meta name="theme-color" content="#0A0A0A">
<style>body{margin:0;background:#0A0A0A;color:#F4F1EA;font:16px/1.5 system-ui,sans-serif}main{max-width:640px;margin:0 auto;padding:48px 20px}a{color:#FFCC00}</style>
<script>location.replace(${JSON.stringify(cible)});</script>
</head>
<body>
<main>
<p>Iris</p>
<h1>${sur(titre)}</h1>
<p>${sur(resume)}</p>
<p><a href="${sur(cible)}">Lire sur Iris →</a></p>
</main>
</body>
</html>`;
}

async function handler(req, res, f = fetch) {
  const q = req.query || {};
  const type = String(q.t || "");
  const id = String(q.id || "");
  const T = TYPES[type];
  if (!T || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(id)) {
    res.setHeader("Location", "/");
    return res.status(302).end();
  }
  const [fichier, trouver, versSite] = T;
  const cible = versSite(id);
  const adresse = `${BASE}/${type}/${id}`;
  let x = null;
  try {
    const { r } = await lireDepot(fichier, f);
    if (r.ok) x = trouver(await r.json(), id);
  } catch (e) { /* aperçu par défaut, le lien marche quand même */ }

  const infos = x
    ? {
        titre: `${brut(x.title || x.titre || x.question)} · ${RUBRIQUE[type]}`,
        resume: court(x.chapo || DEFAUT.resume),
        image: absolue(x.img || x.image || x.image_entete),
        type,
      }
    : { ...DEFAUT, type: "defaut" };

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=600, stale-while-revalidate=3600");
  res.setHeader("X-Robots-Tag", "noindex");
  return res.status(200).send(page({ ...infos, adresse, cible }));
}

module.exports = (req, res) => handler(req, res);
module.exports.handler = handler;
module.exports.court = court;
module.exports.brut = brut;
