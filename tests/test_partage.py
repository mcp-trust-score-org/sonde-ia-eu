"""Les adresses de partage /a/, /h/, /s/ (iris/api/partage.js) : le bon aperçu pour les réseaux sociaux."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")

# Faux GitHub : renvoie les fichiers du dépôt lui-même ; puis on appelle la fonction et on lit l'en-tête.
SCRIPT = r"""
const fs = require('fs'), racine = process.argv[1];
const { handler } = require(racine + '/iris/api/partage.js');
const f = async (u) => {
  const m = u.match(/(iris\/[\w.]+\.json)/); const p = m && racine + '/' + m[1];
  return p && fs.existsSync(p) ? { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } : { ok: false, status: 404 };
};
(async () => {
  const sortie = {};
  for (const [t, id] of JSON.parse(process.argv[2])) {
    const r = { h: {}, c: 0, b: '', setHeader(k, v) { r.h[k] = v; }, status(c) { r.c = c; return r; }, send(b) { r.b = b; return r; }, end() { return r; } };
    await handler({ query: { t, id } }, r, f);
    const og = (k) => (r.b.match(new RegExp(`property="${k}" content="([^"]*)"`)) || [])[1] || '';
    sortie[t + '/' + id] = { code: r.c, lieu: r.h.Location || '', titre: og('og:title'), image: og('og:image'), url: og('og:url'),
      cible: (r.b.match(/location\.replace\(("[^"]*")\)/) || [])[1] || '', html: r.b };
  }
  console.log(JSON.stringify(sortie));
})();
"""


def _appeler(cas):
    r = subprocess.run(["node", "-e", SCRIPT, str(RACINE), json.dumps(cas)], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def test_un_article_a_son_propre_apercu():
    pub = json.loads((RACINE / "iris" / "publies.json").read_text(encoding="utf-8"))
    a = (pub.get("une") or pub.get("tous_connectes"))[0]
    s = _appeler([["a", a["id"]]])["a/" + a["id"]]
    assert s["code"] == 200
    assert s["titre"].endswith("· Iris") and "<" not in s["titre"]
    assert s["image"].startswith("https://www.iris-club-media.com/")
    assert s["url"] == "https://www.iris-club-media.com/a/" + a["id"]
    assert s["cible"] == json.dumps("/#article-" + a["id"])


def test_une_histoire_publiee_et_une_pas_encore():
    passe = json.loads((RACINE / "iris" / "passe.json").read_text(encoding="utf-8"))
    publie = next(e for e in passe["episodes"] if e["statut"] == "publie")
    bientot = [e for e in passe["episodes"] if e["statut"] != "publie"]
    cas = [["h", publie["id"]]] + ([["h", bientot[0]["id"]]] if bientot else [])
    s = _appeler(cas)
    assert "Une histoire à écouter" in s["h/" + publie["id"]]["titre"]
    if bientot:  # pas encore publiée : l'aperçu général d'Iris, jamais le texte réservé
        assert s["h/" + bientot[0]["id"]]["titre"].startswith("Iris —")


def test_les_adresses_piegees_renvoient_a_l_accueil():
    s = _appeler([["a", "../../etc"], ["x", "edge"], ["a", "<script>"], ["h", "A" * 300]])
    for v in s.values():
        assert v["code"] == 302 and v["lieu"] == "/"


def test_rien_n_est_injecte_dans_la_page():
    """Le titre vient du dépôt : il est toujours échappé, jamais recopié tel quel dans le HTML."""
    code = ("const {brut}=require(process.argv[1]+'/iris/api/partage.js');"
            "console.log(brut('Un titre<br/>avec <mark>du gras</mark> .'))")
    r = subprocess.run(["node", "-e", code, str(RACINE)], capture_output=True, text=True, check=True)
    assert r.stdout.strip() == "Un titre avec du gras."
    js = (RACINE / "iris" / "api" / "partage.js").read_text(encoding="utf-8")
    assert "${sur(titre)}" in js and "JSON.stringify(cible)" in js


def test_les_trois_adresses_sont_branchees():
    v = json.loads((RACINE / "iris" / "vercel.json").read_text(encoding="utf-8"))
    sources = {r["source"]: r["destination"] for r in v["rewrites"]}
    for t in "ahs":
        assert sources[f"/{t}/:id"] == f"/api/partage?t={t}&id=:id"
