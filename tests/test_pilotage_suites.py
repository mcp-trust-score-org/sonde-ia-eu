"""Suites à vérifier : un article publié dont le sujet continue de monter dans la presse après sa publication."""
import json
from pathlib import Path

from sonde.montee import sujets_qui_montent
from sonde.pilotage import suites

ARTICLE = {"id": "20261225-pas-de-veto", "date": "2026-12-25", "title": "Pas de veto de Trump : la loi sur les <mark>puces</mark>"}


def test_le_sujet_qui_monte_nomme_l_article_deja_publie():
    titres = [("Next", "Chiffrement : faut-il paniquer ?", "2026-12-08"),
              ("franceinfo", "Anthropic bride son IA face aux craintes pour le chiffrement", "2026-12-08"),
              ("Clubic", "Anthropic interdit Claude pour attaquer la cryptographie", "2026-12-09"),
              ("Le Monde Informatique", "Anthropic et OpenAI révèlent des faiblesses en cryptographie", "2026-12-09"),
              ("France 24", "Le chiffrement sur internet en danger", "2026-12-10")]
    tend = {"detour": [{"media": m, "titre": t, "url": f"https://ex.org/{i}", "date": f"{j}T08:00+00:00"} for i, (m, t, j) in enumerate(titres)]}
    publies = {"une": [{"id": "20261207-crypto", "date": "2026-12-07", "title": "La cryptographie d'Internet <mark>fragilisée</mark>"}]}
    s = sujets_qui_montent(tend, publies, "2026-12-10")[0]
    assert s["article_traite"] == {"date": "2026-12-07", "id": "20261207-crypto", "titre": "La cryptographie d'Internet fragilisée"}


def _racine(tmp_path, sujets, article):
    (tmp_path / "redaction" / "propositions").mkdir(parents=True)
    (tmp_path / "iris").mkdir()
    (tmp_path / "redaction" / "propositions" / "2026-12-28.json").write_text(json.dumps({"sujets_qui_montent": sujets}))
    (tmp_path / "iris" / "publies.json").write_text(json.dumps({"une": [article]}))
    return tmp_path


def test_suite_a_verifier_puis_plus_rien_une_fois_corrige(tmp_path):
    sujet = {"mots": ["puces", "trump"], "medias": 5, "du": "2026-12-27", "au": "2026-12-28", "deja_traite_le": "2026-12-25",
             "article_traite": {"date": "2026-12-25", "id": "20261225-pas-de-veto", "titre": "Pas de veto de Trump"},
             "exemples": [{"media": "Le Monde", "titre": "t", "url": "https://ex.org", "jour": "2026-12-28"}]}
    r = _racine(tmp_path, [sujet], ARTICLE)
    s = suites(r, "2026-12-28")
    assert len(s) == 1 and s[0]["medias"] == 5 and s[0]["exemples"][0]["media"] == "Le Monde"
    corrige = {**ARTICLE, "mis_a_jour": {"date": "2026-12-28", "texte": "…"}}
    assert suites(_racine(tmp_path / "b", [sujet], corrige), "2026-12-28") == []
    ancien = {**sujet, "au": "2026-12-25"}       # rien de nouveau depuis la publication
    assert suites(_racine(tmp_path / "c", [ancien], ARTICLE), "2026-12-28") == []
