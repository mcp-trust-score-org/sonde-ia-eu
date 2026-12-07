"""Les thèmes d'IRIS : une liste unique (iris/themes.json), un thème sur chaque contenu publié."""
import json
from pathlib import Path

from sonde.publication import vers_le_site
from sonde.themes import cles, image_du_theme, theme_de, themes

RACINE = Path(__file__).resolve().parent.parent


def test_chaque_theme_a_une_image_qui_existe():
    for t in themes():
        assert (RACINE / "iris" / "assets" / "photos" / t["image"]).exists(), t["cle"]
        assert t["nom"] and t["mots"]
    assert len(set(cles())) == len(cles())


def test_theme_devine_d_apres_l_etiquette_puis_le_titre():
    assert theme_de("Travail", "Obligés de parler à l'IA") == "travail"
    assert theme_de("Bilan · Réseau · semaine 48", "Une semaine calme pour nos IA") == "reseau"
    assert theme_de("Cloud, À chaud") == "cloud"
    assert theme_de("Bilan · Semaine 49", "Trois de nos IA sans un raté") == "ia"
    assert theme_de(None, "Et si un ordinateur quantique lisait vos messages ?") == "science"
    assert theme_de("Énergie", "Les datacenters") == "energie"
    assert theme_de(None, "Les centres de données grossissent") == "cloud"
    assert theme_de("", "") == "innovation"


def test_tout_ce_qui_est_publie_a_un_theme_connu():
    connus = set(cles())
    pub = json.loads((RACINE / "iris" / "publies.json").read_text(encoding="utf-8"))
    for rub in ("une", "tous_connectes", "detour"):
        for a in pub.get(rub) or []:
            assert a.get("theme") in connus, (rub, a.get("title"))
    plus = json.loads((RACINE / "iris" / "plus.json").read_text(encoding="utf-8"))
    for a in plus.get("et_si") or []:
        assert a.get("theme") in connus, a.get("id")
    for x in json.loads((RACINE / "iris" / "mercato.json").read_text(encoding="utf-8")).get("transferts") or []:
        assert x.get("theme", "ia") in connus


def test_la_publication_ecrit_le_theme():
    p = {"rubrique": "tous_connectes", "image": "assets/photos/travail.jpg",
         "article": {"tag": "Travail", "title": "Obligés de parler à l'IA.<br/>Un tiers des questions.", "chapo": "…"}}
    assert vers_le_site(p, "2026-12-07")["theme"] == "travail"
    p["theme"] = "societe"
    assert vers_le_site(p, "2026-12-07")["theme"] == "societe"
    d = {"rubrique": "detour", "liens": [{"media": "Next", "categorie": "Cloud", "titre": "Panne AWS", "pourquoi": "Parce que.",
                                          "url": "https://next.ink/x"}]}
    assert vers_le_site(d, "2026-12-07")["liens"][0]["theme"] == "cloud"


def test_le_theme_s_affiche_dans_l_etiquette():
    from sonde.themes import etiquette_avec_theme
    assert etiquette_avec_theme("Bilan · Semaine 49", "ia") == "Bilan · IA · Semaine 49"
    assert etiquette_avec_theme("Bilan · Réseau · semaine 48", "reseau") == "Bilan · Réseau · semaine 48"
    assert etiquette_avec_theme("Retour sur · juillet 2024", "logiciel") == "Retour sur · Logiciel · juillet 2024"
    assert etiquette_avec_theme("Travail", "travail") == "Travail"
    assert etiquette_avec_theme("", "science") == "Science"
    p = {"rubrique": "une", "article": {"tag": "Bilan · Semaine 50", "title": "Nos IA ont tenu.<br/>Mistral sans un raté."}}
    assert vers_le_site(p, "2026-12-14")["tag"] == "Bilan · IA · Semaine 50"


def test_tout_ce_qui_est_publie_montre_son_theme_dans_l_etiquette():
    from sonde.themes import _cherche
    pub = json.loads((RACINE / "iris" / "publies.json").read_text(encoding="utf-8"))
    for rub in ("une", "tous_connectes"):
        for a in pub.get(rub) or []:
            assert _cherche(a.get("tag")), a.get("tag")


def test_le_bilan_du_lundi_est_en_cloud_comme_son_image():
    p = {"rubrique": "une", "format": "bilan", "theme": "cloud", "image": "assets/photos/cloud.jpg",
         "article": {"tag": "Bilan · Semaine 50", "title": "Nos IA ont tenu.<br/>Mistral sans un raté."}}
    art = vers_le_site(p, "2026-12-14")
    assert art["theme"] == "cloud" and art["tag"] == "Bilan · Cloud · Semaine 50"
