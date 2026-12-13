import json
from datetime import datetime, timezone
from pathlib import Path

from sonde.horodatage import empreinte_fichier, sceller_incidents


def _ligne(h, f="ovhcloud", ok=True, statut=200):
    return json.dumps({"horodatage": h, "fournisseur": f, "succes": ok, "statut_http": statut,
                       "erreur": None if ok else "délai dépassé"}) + "\n"


def test_scelle_les_echecs_recents_une_seule_fois(tmp_path: Path):
    donnees, preuves = tmp_path / "data", tmp_path / "preuves"
    (donnees / "veille").mkdir(parents=True)
    f = donnees / "veille" / "2026-12-09.jsonl"
    f.write_text(_ligne("2026-12-09T13:40:02+00:00", ok=False)          # trop ancien : déjà passé
                 + _ligne("2026-12-09T14:01:06+00:00", ok=False, statut=None)
                 + _ligne("2026-12-09T14:01:06+00:00", f="mistral")
                 + _ligne("2026-12-09T14:02:00+00:00", ok=False, statut=429), encoding="utf-8")   # limite gratuite : ignorée
    maintenant = datetime(2026, 12, 9, 14, 3, tzinfo=timezone.utc)
    s = sceller_incidents(donnees, preuves, maintenant)
    assert s.name == "2026-12-09-1403.json" and s.parent.name == "incidents"
    d = json.loads(s.read_text(encoding="utf-8"))
    assert [e["cle"] for e in d["echecs"]] == ["ovhcloud|2026-12-09T14:01:06+00:00"]
    assert d["echecs"][0]["ligne"] == 2 and d["echecs"][0]["mesure"]["erreur"] == "délai dépassé"
    assert d["fichiers"]["veille/2026-12-09.jsonl"] == {"sha256": empreinte_fichier(f, 4)[0], "lignes": 4}
    # Passage suivant : rien de neuf, pas de second sceau.
    assert sceller_incidents(donnees, preuves, datetime(2026, 12, 9, 14, 12, tzinfo=timezone.utc)) is None


def test_un_echec_juste_apres_minuit_lit_les_deux_jours(tmp_path: Path):
    donnees, preuves = tmp_path / "data", tmp_path / "preuves"
    (donnees / "veille").mkdir(parents=True)
    (donnees / "veille" / "2026-12-09.jsonl").write_text(_ligne("2026-12-09T23:55:00+00:00", ok=False), encoding="utf-8")
    (donnees / "veille" / "2026-12-10.jsonl").write_text(_ligne("2026-12-10T00:02:00+00:00", ok=False), encoding="utf-8")
    s = sceller_incidents(donnees, preuves, datetime(2026, 12, 10, 0, 5, tzinfo=timezone.utc))
    d = json.loads(s.read_text(encoding="utf-8"))
    assert len(d["echecs"]) == 2 and set(d["fichiers"]) == {"veille/2026-12-09.jsonl", "veille/2026-12-10.jsonl"}
