from sonde.montee import en_markdown, mots_du_titre, sujets_qui_montent


def _a(media, titre, jour, i):
    return {"media": media, "titre": titre, "url": f"https://exemple.org/{i}", "date": f"{jour}T08:00+00:00"}


def test_repere_un_sujet_repris_partout_et_dit_s_il_est_deja_traite():
    titres = [("Next", "Chiffrement : faut-il paniquer ?", "2026-12-08"),
              ("franceinfo", "Anthropic bride son IA face aux craintes pour le chiffrement", "2026-12-08"),
              ("Clubic", "Anthropic interdit Claude pour attaquer la cryptographie", "2026-12-09"),
              ("Le Monde Informatique", "Anthropic et OpenAI révèlent des faiblesses en cryptographie", "2026-12-09"),
              ("France 24", "Le chiffrement sur internet en danger", "2026-12-10"),
              ("Numerama", "Une nouvelle console sort en mars", "2026-12-10")]
    tend = {"detour": [_a(m, t, j, i) for i, (m, t, j) in enumerate(titres)]}
    s = sujets_qui_montent(tend, {"une": []}, "2026-12-10")
    assert s and s[0]["mots"][0] == "cryptographie" and s[0]["medias"] == 5 and s[0]["deja_traite_le"] is None
    publies = {"une": [{"date": "2026-12-10", "titre": "La cryptographie d'Internet <mark>fragilisée</mark>"}]}
    assert sujets_qui_montent(tend, publies, "2026-12-10")[0]["deja_traite_le"] == "2026-12-10"
    assert "pas encore traité" in "\n".join(en_markdown(s))


def test_les_variantes_d_un_meme_mot_se_rejoignent():
    assert "cryptographie" in mots_du_titre("Encryption flaws found") & mots_du_titre("Le chiffrement menacé")
    assert "francais" in mots_du_titre("Un assistant français")
