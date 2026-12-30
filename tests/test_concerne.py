"""« Et toi, tu dépends de quoi ? » : la liste des services, le robot, la publication et le site (30/12/2026)."""
import json
import re
from pathlib import Path

from sonde.concerne import CONSIGNE, FORMAT, SERVICES, controler, en_clair, nettoyer
from sonde.publication import vers_le_site
from sonde.redaction import FORMAT_ARTICLE

RACINE = Path(__file__).resolve().parent.parent


def test_la_liste_du_site_est_celle_du_robot():
    js = (RACINE / "iris" / "main.js").read_text(encoding="utf-8")
    bloc = js[js.index("const OUTILS = ["):js.index("];", js.index("const OUTILS = ["))]
    site = re.findall(r'\{ id: "([a-z]+)", nom: "([^"]+)", cat: "[a-z]+" \}', bloc)
    assert site == [(k, v[0]) for k, v in SERVICES.items()]
    assert len(site) == 12


def test_nettoyer_garde_les_cles_connues_trois_au_plus():
    assert nettoyer(["Gemini", "gemini", "inconnu", "banque", "netflix", "whatsapp"]) == ["gemini", "banque", "netflix"]
    assert nettoyer(None) == [] and nettoyer("gemini") == []


def test_controler_signale_sans_bloquer():
    assert controler(None) == [] and controler([]) == []
    assert any("inconnu" in a for a in controler(["twitter"]))
    assert any("plus de 3" in a for a in controler(["gmail", "outlook", "banque", "netflix"]))
    assert en_clair(["gemini", "banque"]) == "Gemini, Ma banque" and en_clair([]) == "aucun"


def test_le_robot_recoit_la_consigne():
    assert '"concerne"' in FORMAT and FORMAT in FORMAT_ARTICLE.replace("%%", "%")
    assert "dans le doute" in CONSIGNE.lower()


def _brouillon(concerne):
    return {"rubrique": "tous_connectes", "image": "assets/photos/ia.jpg", "article": {
        "title": "Gemini peut lire vos SMS", "chapo": "…", "fait": ["…"], "consequence": ["…"], "lien": ["Et vous ?"],
        "sources": [{"label": "Google", "url": "https://example.org"}], "concerne": concerne}}


def test_la_publication_garde_la_liste_nettoyee():
    assert vers_le_site(_brouillon(["gemini", "bidule"]), "2026-12-30")["concerne"] == ["gemini"]
    assert "concerne" not in vers_le_site(_brouillon([]), "2026-12-30")
    assert "concerne" not in vers_le_site(_brouillon(None), "2026-12-30")


def test_les_etiquettes_posees_a_la_main_sont_valides():
    pub = json.loads((RACINE / "iris" / "publies.json").read_text(encoding="utf-8"))
    ids = {a["id"] for rub in ("une", "tous_connectes") for a in pub.get(rub) or []}
    main = json.loads((RACINE / "iris" / "concerne.json").read_text(encoding="utf-8"))["articles"]
    for ident, liste in main.items():
        assert liste == nettoyer(liste), ident
        assert ident in ids, f"{ident} : article inconnu"
    for rub in ("une", "tous_connectes"):
        for a in pub.get(rub) or []:
            if "concerne" in a:
                assert a["concerne"] and a["concerne"] == nettoyer(a["concerne"]), a["id"]


def test_le_site_lit_concerne_json_en_direct():
    assert "dessous|concerne)" in (RACINE / "iris" / "api" / "d.js").read_text(encoding="utf-8")
