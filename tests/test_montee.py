



def test_un_mot_banal_ne_rattache_pas_un_sujet_a_un_article():
    """1er janvier 2027 : « janvier », « patron » ou « application » rattachaient des sujets sans rapport à un article déjà
    publié (l'annuaire belge « rattaché » à la fermeture du site des impôts), d'où de fausses « suites à vérifier »."""
    from sonde.montee import sujets_qui_montent
    jours = ("2026-12-30", "2026-12-31", "2026-12-31", "2027-01-01", "2027-01-01")
    titres = [{"media": m, "titre": f"Cyberattaque : le site des impôts fermé jusqu'en janvier ({k})", "url": f"https://{m}.fr/{k}", "date": j}
              for k, (m, j) in enumerate(zip("abcde", jours))]
    publies = {"une": [{"id": "20261216-annuaire", "date": "2026-12-16", "title": "Un annuaire s'éteint en janvier", "chapo": "…"},
                       {"id": "20261231-etat", "date": "2026-12-31", "title": "Cyberattaques : l'État coupera ses sites", "chapo": "…"}]}
    sujets = sujets_qui_montent({"presse": titres}, publies, "2027-01-01", min_medias=3)
    assert sujets
    assert not any((s["article_traite"] or {}).get("id") == "20261216-annuaire" for s in sujets)
