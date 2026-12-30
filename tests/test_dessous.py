"""Le dessous : proposé par le rédacteur, vérifié en relecture, rangé dans l'article publié pour la loupe du site."""
import json
from pathlib import Path

from sonde.dessous import OBJETS, controler, pour_le_site
from sonde.publication import vers_le_site
from sonde.redaction import FORMAT_ARTICLE

RACINE = Path(__file__).resolve().parents[1]
BON = {"voit": "Une panne Xbox.", "choc": "Tu as payé le jeu. Il ne démarre pas sans Microsoft.", "source": "Xbox",
       "loupe": "le jeu attend un serveur", "objet": "manette"}


def test_chaque_objet_a_son_image():
    for cle, (img, fx, fy, ia, quand) in OBJETS.items():
        assert (RACINE / "iris" / img).exists(), cle
        assert 0 <= fx <= 100 and 0 <= fy <= 100 and quand


def test_le_redacteur_demande_le_dessous():
    texte = FORMAT_ARTICLE % ""
    assert '"dessous"' in texte and "manette" in texte and "45 caractères" in texte


def test_controle():
    assert controler(BON) == []
    assert controler(None)                                   # signalé, sans bloquer
    assert any("inconnu" in a for a in controler({**BON, "objet": "fusee"}))
    assert any("45" in a for a in controler({**BON, "loupe": "x" * 60}))
    assert any("exclamation" in a for a in controler({**BON, "choc": "Incroyable !"}))


def test_pour_le_site():
    d = pour_le_site(BON, "assets/photos/jeux-video.jpg")
    assert d["img"] == "assets/dessous/manette.jpg" and d["dessous"].startswith("Tu as payé") and d["ia"] is True
    assert pour_le_site({**BON, "objet": "fusee"}, "x.jpg") is None
    assert pour_le_site(BON, "assets/dessous/manette.jpg") is None   # même image : pas de loupe
    # puces et loi ont leur propre image de dessous (30 décembre 2026) : la loupe s'ouvre aussi sur la photo des puces
    assert pour_le_site({**BON, "objet": "puces"}, "assets/photos/puces.jpg")["img"] == "assets/dessous/puces.jpg"
    assert pour_le_site({**BON, "objet": "loi"}, "assets/photos/regulation.jpg")["img"] == "assets/dessous/loi.jpg"


def test_publication_range_le_dessous_dans_l_article():
    p = {"rubrique": "tous_connectes", "image": "assets/photos/jeux-video.jpg",
         "article": {"title": "Une panne Xbox et vos jeux <mark>refusent de démarrer</mark>", "tag": "Jeux vidéo",
                     "chapo": "c", "fait": ["f"], "consequence": ["c"], "lien": ["l ?"], "dessous": BON,
                     "sources": [{"label": "Xbox", "url": "https://example.org"}]}}
    art = vers_le_site(p, "2026-12-28")
    assert art["dessous"]["objet"] == "manette"
    sans = vers_le_site({**p, "article": {**p["article"], "dessous": None}}, "2026-12-28")
    assert "dessous" not in sans


def test_les_anciens_articles_ont_leur_dessous():
    d = json.loads((RACINE / "iris" / "dessous.json").read_text(encoding="utf-8"))["articles"]
    assert len(d) >= 75
    for cle, x in d.items():
        assert (RACINE / "iris" / x["img"]).exists(), cle
        assert len(x["loupe"]) <= 45, cle
