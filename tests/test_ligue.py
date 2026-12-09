"""La Ligue IA : le classement des fournisseurs se calcule à partir des seuls transferts publics de mercato.json."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")


def _ligue_du_site() -> str:
    """Le calcul de la Ligue dans iris/main.js (le rendu a besoin d'un navigateur, pas le calcul)."""
    js = (RACINE / "iris" / "main.js").read_text(encoding="utf-8")
    aides = re.search(r"function htmlSur\(t\) \{.*?\n\}", js, re.S).group(0)
    aides += "\n" + re.search(r"const dateMouvement = .*", js).group(0)
    return aides + "\n" + js[js.index("const ORIGINES"):js.index("function rendreLigue")]


def _node(code: str, *args: str):
    sortie = subprocess.run(["node", "-e", _ligue_du_site() + code, *args], capture_output=True, text=True)
    assert sortie.returncode == 0, sortie.stderr[-800:]
    return json.loads(sortie.stdout)


def test_les_points_viennent_des_transferts():
    r = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      const L = ligueMercato(t, new Date("2026-12-09T12:00"));
      const arr = L.t.reduce((n, x) => n + arriveesDe(x).length, 0), dep = L.t.reduce((n, x) => n + departsDe(x).length, 0);
      console.log(JSON.stringify({
        faux: L.lignes.filter((l) => l.pts !== 3 * (l.arr - l.dep) || l.mj !== l.arr + l.dep).map((l) => l.nom),
        arr, dep, sArr: L.lignes.reduce((n, l) => n + l.arr, 0), sDep: L.lignes.reduce((n, l) => n + l.dep, 0),
        rangs: L.lignes.map((l) => l.rang), pts: L.lignes.map((l) => l.pts),
        score: L.score, nb: L.t.length, sansFournisseur: L.lignes.filter((l) => /mod[eè]les? lou|propres? mod/i.test(l.nom)).length,
      }));
    """, str(RACINE / "iris" / "mercato.json"))
    assert r["faux"] == []
    assert (r["sArr"], r["sDep"]) == (r["arr"], r["dep"])
    assert r["rangs"] == sorted(r["rangs"]) and r["pts"] == sorted(r["pts"], reverse=True)
    assert r["sansFournisseur"] == 0
    assert sum(r["score"].values()) <= r["nb"]


def test_egalites_evolution_et_tournoi():
    r = _node("""
      const m = (entreprise, date, pour, quitte, pour_origine) => ({ entreprise, date, pour, quitte, pour_origine, source: { date: date + "-10" } });
      const t = [
        m("A", "2026-01", "Mistral AI (France)", [], "europe"),
        m("B", "2026-01", "Claude (Anthropic, États-Unis)", [], "usa"),
        m("C", "2026-03", "Qwen (Alibaba, Chine)", ["Anthropic"], "chine"),
        m("D", "2026-03", "Gemini (Google, États-Unis)", [], "usa"),
      ];
      const L = ligueMercato(t, new Date("2026-03-20T12:00"));
      const l = Object.fromEntries(L.lignes.map((x) => [x.nom, { rang: x.rang, eg: x.egalite, ev: x.ev, pts: x.pts }]));
      console.log(JSON.stringify({ l, journee: L.journee, mois: L.mois.map((x) => x.issue), gagnes: L.gagnes }));
    """)
    assert r["journee"] == 3
    assert r["l"]["Mistral"] == {"rang": 1, "eg": True, "ev": 0, "pts": 3}
    assert r["l"]["Anthropic"]["pts"] == 0 and r["l"]["Anthropic"]["ev"] == -3
    assert r["l"]["Google"]["ev"] is None  # nouveau venu
    assert r["mois"] == ["egal", "vide", "egal"]
    assert r["gagnes"] == {"usa": 0, "europe": 0, "chine": 0}
