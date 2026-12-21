from sonde.veille_fournisseurs import notification


def test_les_candidats_bruts_ne_sonnent_pas_le_telephone():
    c = {"nouveau": True, "score": 5, "media": "Next", "titre": "Un fournisseur change ses règles", "url": "https://exemple.fr/a"}
    n = notification({"candidats": [c]})
    assert n and n["silencieux"] is True
