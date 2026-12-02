from pathlib import Path

import yaml

from sonde.redaction import en_markdown, fiche_tous_connectes, themes_suivis

CONF = yaml.safe_load((Path(__file__).resolve().parents[1] / "config" / "redaction.yaml").read_text(encoding="utf-8"))


def art(titre, url, date="2026-12-01", resume=None):
    return {"titre": titre, "url": url, "media": "Test", "date": date, "resume": resume}


def test_ia_et_travail():
    tend = {"themes": [art("IA et emploi : les offres des métiers exposés décrochent", "https://a/1", "2026-11-17"),
                       art("SAP envisage 10 000 suppressions de postes au nom de l'IA", "https://a/2"),
                       art("Amazon : remplacer les jeunes recrues par l'IA, c'est sacrifier la relève", "https://a/3")],
            "presse": [art("Vous utilisez l'IA au boulot ? Racontez-nous", "https://b/1"),
                       art("Comment l'IA facilite le travail des pirates informatiques", "https://b/2"),   # pas un sujet travail
                       art("Le télétravail recule en 2026", "https://b/3")],                                 # pas d'IA
            "detour": [art("Confier ses peines de cœur à ChatGPT", "https://c/1")]}
    th = themes_suivis(tend, CONF, deja_urls={"https://a/3"})       # Amazon déjà cité par IRIS
    urls = [a["url"] for a in th[0]["articles"]]
    assert th[0]["nom"] == "IA et travail"
    assert urls == ["https://a/2", "https://b/1", "https://a/1"]     # du plus récent au plus ancien


def test_dans_la_fiche_et_les_brouillons():
    tend = {"themes_suivis": [{"id": "ia-travail", "nom": "IA et travail", "rubriques": ["tous_connectes"],
                               "articles": [{"titre": "SAP : 10 000 postes", "media": "Next", "url": "https://n", "date": "2026-11-27"}]}]}
    fiche = fiche_tous_connectes(tend, set())
    assert fiche["themes_suivis_par_la_redaction"][0]["theme"] == "IA et travail"
    md = en_markdown({"date": "2026-12-02", "propositions": [], "themes_suivis": tend["themes_suivis"]})
    assert "## Thème suivi : IA et travail" in md and "SAP : 10 000 postes" in md
