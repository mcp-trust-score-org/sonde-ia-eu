import json
from datetime import datetime, timezone
from pathlib import Path

from sonde.horodatage import ecrire_manifeste


def test_un_manifeste_ancre_n_est_jamais_reecrit(tmp_path: Path):
    donnees, preuves = tmp_path / "data", tmp_path / "preuves"
    (donnees / "veille").mkdir(parents=True)
    f = donnees / "veille" / "2026-12-09.jsonl"
    f.write_text('{"a": 1}\n', encoding="utf-8")
    matin = ecrire_manifeste(donnees, preuves, datetime(2026, 12, 9, 4, 52, tzinfo=timezone.utc))
    (preuves / "2026-12-09.json.ots").write_bytes(b"preuve")
    avant = matin.read_bytes()
    f.write_text('{"a": 1}\n{"b": 2}\n', encoding="utf-8")
    soir = ecrire_manifeste(donnees, preuves, datetime(2026, 12, 9, 17, 41, tzinfo=timezone.utc))
    assert matin.read_bytes() == avant                    # le manifeste ancré ne bouge pas
    assert soir.name == "2026-12-09-1741.json"
    assert json.loads(soir.read_text())["fichiers"]["veille/2026-12-09.jsonl"]["lignes"] == 2
