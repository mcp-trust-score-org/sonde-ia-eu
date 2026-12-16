"""La suite logique : fils.json bien formé, lu en direct, et chargé avant main.js."""
import json
import re
from pathlib import Path

IRIS = Path(__file__).resolve().parent.parent / "iris"


def test_fils_json_bien_forme():
    d = json.loads((IRIS / "fils.json").read_text(encoding="utf-8"))
    cles = [f["cle"] for f in d["fils"]]
    assert len(cles) == len(set(cles)) and cles
    for f in d["fils"]:
        assert f["nom"].strip()
        for champ in ("mots", "contenus", "exclus"):
            assert isinstance(f[champ], list)
        assert isinstance(f.get("a_ecrire", ""), str)


def test_fils_lu_en_direct_par_le_proxy():
    code = (IRIS / "api" / "d.js").read_text(encoding="utf-8")
    ligne = next(l for l in code.splitlines() if "publies|plus" in l)
    assert "fils" in re.search(r"\(([^)]*)\)", ligne).group(1).split("|")


def test_suite_chargee_avant_main():
    for page, apres in (("index.html", "<script src=\"main.js\">"), ("pilotage.html", "const echap")):
        h = (IRIS / page).read_text(encoding="utf-8")
        assert '<script src="suite.js"></script>' in h
        assert h.index("<script src=\"suite.js\">") < h.index(apres)


def test_rien_sur_le_lecteur():
    """Seul ce qui a été lu aujourd'hui, sur l'appareil : pas d'envoi au serveur."""
    js = (IRIS / "suite.js").read_text(encoding="utf-8")
    assert "sendBeacon" not in js and "/api/" not in js
    assert "jour: aujourdhui()" in js


def test_compteur_du_fil_anonyme():
    vue = (IRIS / "api" / "vue.js").read_text(encoding="utf-8")
    assert "fil_vu" in vue and "iris:fil:" in vue
    assert "(article|plus|passe)-" in vue
    stats = (IRIS / "api" / "stats.js").read_text(encoding="utf-8")
    assert "fil_7_jours" in stats
    js = (IRIS / "main.js").read_text(encoding="utf-8")
    assert "sessionStorage" in js and "fil_clic_" in js
