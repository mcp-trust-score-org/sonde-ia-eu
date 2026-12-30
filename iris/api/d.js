// GET /d/... (vercel.json renvoie ici) : les données vivantes du site, lues dans le dépôt GitHub.
// Seuls les fichiers de cette liste sont servis : jamais les brouillons, la charte ou le code.
// Le dépôt peut être public ou privé (voir _depot.js). /api/d?etat=1 dit quelle voie est utilisée.
const { lireDepot, cle } = require("./_depot");

const JSON_ = "application/json; charset=utf-8";
const NOM = "[A-Za-z0-9._-]+";
// [motif du chemin demandé, chemin dans le dépôt, type, cache CDN en secondes]
const PERMIS = [
  [new RegExp(`^donnees/${NOM}\\.json$`), (c) => `iris/${c}`, JSON_, 60],
  [/^(publies|plus|passe|mercato|comparateur|fournisseurs|themes|mentions|fils|programme|alertes|argent|dessous|concerne)\.json$/, (c) => `iris/${c}`, JSON_, 60],
  [/^marches\.json$/, () => "public/marches.json", JSON_, 60],
  [new RegExp(`^cartes/${NOM}\\.jpg$`), (c) => `iris/${c}`, "image/jpeg", 3600],
  [new RegExp(`^dossiers/${NOM}\\.md$`), (c) => c, "text/plain; charset=utf-8", 300],
  [new RegExp(`^preuves/${NOM}\\.json$`), (c) => c, JSON_, 3600],
  [new RegExp(`^preuves/${NOM}\\.json\\.ots$`), (c) => c, "application/octet-stream", 3600],
  [new RegExp(`^preuves/incidents/${NOM}\\.json$`), (c) => c, JSON_, 300],
  [new RegExp(`^preuves/incidents/${NOM}\\.json\\.ots$`), (c) => c, "application/octet-stream", 300],
  // Brouillons de déclaration DORA / NIS2 préparés par la veille (page /rapport-incident).
  [new RegExp(`^incidents/${NOM}\\.json$`), (c) => `rapports/${c}`, JSON_, 60],
];

function regle(chemin) {
  if (!chemin || chemin.includes("..")) return null;
  return PERMIS.find(([motif]) => motif.test(chemin)) || null;
}

async function handler(req, res, f = fetch) {
  const q = req.query || {};
  if (q.etat) {
    const essai = await lireDepot("iris/publies.json", f);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ cle_presente: !!cle(), voie: essai.source, lisible: !!essai.r.ok });
  }
  const chemin = String(q.chemin || "");
  const r0 = regle(chemin);
  if (!r0) return res.status(404).json({ erreur: "Introuvable." });
  const [, versDepot, type, cache] = r0;
  try {
    const { r, source } = await lireDepot(versDepot(chemin), f);
    if (!r.ok) {
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30");
      return res.status(r.status === 404 ? 404 : 502).json({ erreur: r.status === 404 ? "Introuvable." : `GitHub a répondu ${r.status}.` });
    }
    const corps = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", type);
    res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${cache}, stale-while-revalidate=${cache * 5}`);
    res.setHeader("X-Iris-Source", source);
    return res.status(200).send(corps);
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ erreur: "Données indisponibles pour le moment." });
  }
}

module.exports = (req, res) => handler(req, res);
module.exports.handler = handler;
module.exports.regle = regle;
