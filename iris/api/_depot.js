// Lecture d'un fichier du dépôt GitHub d'Iris, que le dépôt soit public ou privé.
// 1. Avec une clé (GH_LECTURE_TOKEN, sinon GH_DISPATCH_TOKEN) qui a le droit « Contents : lecture » : l'API GitHub.
// 2. Sinon, ou si la clé est refusée : l'adresse publique raw.githubusercontent.com (ne marche que si le dépôt est public).
// Ainsi rien ne casse : tant que le dépôt est public, la 2e voie suffit ; une fois la clé prête, la 1re prend le relais.
// Adresse du dépôt : réglage Vercel IRIS_DEPOT (« propriétaire/nom »), sinon l'adresse historique.
// Ainsi, déménager le dépôt = changer ce réglage, sans toucher au code.
const DEPOT = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(process.env.IRIS_DEPOT || "") ? process.env.IRIS_DEPOT : "mcp-trust-score-org/sonde-ia-eu";
const BRANCHE = "main";

function cle() {
  return process.env.GH_LECTURE_TOKEN || process.env.GH_DISPATCH_TOKEN || "";
}

async function lireDepot(chemin, f = fetch) {
  const propre = String(chemin).split("/").filter(Boolean);
  if (!propre.length || propre.some((m) => m === ".." || m === ".")) return { r: { ok: false, status: 404 }, source: "refuse" };
  const encode = propre.map(encodeURIComponent).join("/");
  const jeton = cle();
  if (jeton) {
    try {
      const r = await f(`https://api.github.com/repos/${DEPOT}/contents/${encode}?ref=${BRANCHE}`, {
        headers: { Authorization: `Bearer ${jeton}`, Accept: "application/vnd.github.raw", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "iris-site" },
      });
      if (r.ok || r.status === 404 && !(await publicLisible(f))) return { r, source: "api" };
    } catch (e) { /* on tente la voie publique */ }
  }
  const r = await f(`https://raw.githubusercontent.com/${DEPOT}/${BRANCHE}/${encode}`, { cache: "no-store" });
  return { r, source: "public" };
}

// Le dépôt est-il encore lisible sans clé ? (pour distinguer « fichier absent » de « clé sans droit de lecture »)
async function publicLisible(f) {
  try {
    const r = await f(`https://raw.githubusercontent.com/${DEPOT}/${BRANCHE}/README.md`, { method: "HEAD" });
    return r.ok;
  } catch (e) { return false; }
}

module.exports = { lireDepot, DEPOT, cle };
