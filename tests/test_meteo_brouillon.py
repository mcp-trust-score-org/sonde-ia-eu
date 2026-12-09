"""La météo de la semaine : le brouillon du dimanche, puis sa publication dans Le Récit de la semaine."""
import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from sonde.meteo_brouillon import bornes, preparer
from sonde.publication import RefusPublication, publier

DIMANCHE = datetime(2026, 12, 6, 5, 0, tzinfo=timezone.utc)
SEMAINE = {
    "suivis": ["mistral", "ovhcloud"], "methode": "Veille de la sonde Iris.",
    "jours": [{"date": d, "etat": "soleil", "fournisseurs": {"mistral": {"etat": "soleil", "mesures": 140, "echecs": 0},
                                                             "ovhcloud": {"etat": "averse" if d == "2026-12-02" else "soleil",
                                                                          "mesures": 140, "echecs": 2 if d == "2026-12-02" else 0}}}
              for d in ("2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06")],
    "coupures": [{"fournisseur": "ovhcloud", "nom": "OVHcloud", "debut": "2026-12-02T19:50:40+00:00", "fin": "2026-12-02T20:10:47+00:00",
                  "mesures_en_echec": 2, "jour": "2026-12-02", "de": "20 h 50", "a": "21 h 10"},
                 {"fournisseur": "ovhcloud", "jour": "2026-12-06", "debut": "2026-12-06T16:00:00+00:00", "fin": "2026-12-06T16:10:00+00:00"}],
}
ACTUS = {"evenements": [
    {"titre": "Oracle : panne de courant à Ashburn", "type": "energie", "gravite": "major", "debut": "2026-12-01T22:07+00:00",
     "sources": [{"url": "https://status.kinsta.com/history", "titre": "Kinsta : historique"}]},
    {"titre": "Hors semaine", "debut": "2026-11-20T10:00+00:00", "sources": [{"url": "https://x.example/a"}]},
]}


def _racine(tmp_path: Path) -> Path:
    (tmp_path / "iris" / "donnees").mkdir(parents=True)
    (tmp_path / "public").mkdir()
    (tmp_path / "redaction" / "propositions").mkdir(parents=True)
    (tmp_path / "iris" / "donnees" / "semaine.json").write_text(json.dumps(SEMAINE), encoding="utf-8")
    (tmp_path / "public" / "actualites.json").write_text(json.dumps(ACTUS), encoding="utf-8")
    (tmp_path / "iris" / "plus.json").write_text(json.dumps({"meteo_semaine": [{"id": "2026-11-22", "titre": "Ancienne."}],
                                                             "et_si": []}), encoding="utf-8")
    return tmp_path


class _Redacteur:
    actif, modele = True, "faux-modele"

    def __init__(self):
        self.fiches = []

    def ecrire(self, consigne, fiche, rubrique=None):
        self.fiches.append(fiche)
        return {"titre": "Presque au beau fixe.", "chapo": "Une coupure chez OVHcloud.", "temps": ["Mercredi soir…"],
                "touche": [{"titre": "Oracle", "texte": "Panne de courant.", "source": {"label": "Kinsta", "url": "https://status.kinsta.com/history"}},
                           {"titre": "Inventé", "texte": "…", "source": {"label": "?", "url": "https://invente.example"}}],
                "prevision": "Rien trouvé.", "geste": "Demandez une copie.", "essentiel": [{"categorie": "IA", "icone": "bizarre", "texte": "x"}],
                "coup_doeil": [{"chiffre": "1", "texte": "coupure"}]}


def test_la_semaine_racontee_va_du_lundi_au_samedi():
    assert bornes(DIMANCHE.date()) == ("2026-11-30", "2026-12-05")


def test_le_brouillon_ne_garde_que_ce_qui_est_prouve(tmp_path):
    r = _Redacteur()
    p = preparer(r, _racine(tmp_path), DIMANCHE)
    e = p["entree"]
    assert p["rubrique"] == "meteo_semaine" and e["id"] == "2026-12-06" and (e["du"], e["au"]) == ("2026-11-30", "2026-12-05")
    assert [j["date"] for j in e["mesures"]["jours"]][0] == "2026-11-30" and len(e["mesures"]["jours"]) == 6
    assert [c["jour"] for c in e["mesures"]["coupures"]] == ["2026-12-02"]   # dimanche 6 : semaine suivante
    assert [t["titre"] for t in e["touche"]] == ["Oracle"]                      # la source inventée est retirée
    assert any("Inventé" in a for a in p["alertes_charte"])
    assert e["essentiel"][0]["icone"] == "services"
    fiche = r.fiches[0]
    assert [i["titre"] for i in fiche["incidents_ailleurs"]] == ["Oracle : panne de courant à Ashburn"]
    ovh = next(b for b in fiche["bilan_par_fournisseur"] if b["fournisseur"] == "OVHcloud")
    assert ovh["coupures"][0]["debut"] == "mercredi 2 à 20 h 50"


def test_sans_redacteur_un_brouillon_minimal_bloque_par_a_verifier(tmp_path):
    racine = _racine(tmp_path)
    p = preparer(None, racine, DIMANCHE)
    assert p["entree"]["titre"] == "1 coupure(s) cette semaine, chez OVHcloud."
    assert "Mistral : aucune coupure mesurée de la semaine." in p["entree"]["temps"]
    (racine / "redaction" / "propositions" / "2026-12-06.json").write_text(json.dumps({"propositions": [p]}), encoding="utf-8")
    with pytest.raises(RefusPublication, match="À VÉRIFIER"):
        publier(racine, "meteo_semaine", "2026-12-06", maintenant=DIMANCHE)


def test_publier_la_meteo_l_ajoute_en_tete_du_recit(tmp_path):
    racine = _racine(tmp_path)
    p = preparer(_Redacteur(), racine, DIMANCHE)
    (racine / "redaction" / "propositions" / "2026-12-06.json").write_text(json.dumps({"propositions": [{"rubrique": "une"}, p]}), encoding="utf-8")
    res = publier(racine, "La météo de la semaine", "2026-12-06", maintenant=DIMANCHE)
    plus = json.loads((racine / "iris" / "plus.json").read_text(encoding="utf-8"))
    assert [x["id"] for x in plus["meteo_semaine"]] == ["2026-12-06", "2026-11-22"]
    assert res["url"] == "/#plus-meteo" and res["rubrique"] == "meteo_semaine"
    publier(racine, "meteo", "2026-12-06", maintenant=DIMANCHE)   # republier : remplacée, pas doublée
    plus = json.loads((racine / "iris" / "plus.json").read_text(encoding="utf-8"))
    assert [x["id"] for x in plus["meteo_semaine"]] == ["2026-12-06", "2026-11-22"]
