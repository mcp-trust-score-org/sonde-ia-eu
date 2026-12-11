"""Le site lit ses données dans le dépôt, qu'il soit public ou privé (iris/api/d.js et _depot.js)."""
import shutil
import subprocess
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")


def _sortie():
    r = subprocess.run(["node", str(RACINE / "tests" / "donnees" / "essai_proxy_depot.js"), str(RACINE)],
                       capture_output=True, text=True, check=True)
    return {l.split(" -> ")[0]: l.split(" -> ")[1] for l in r.stdout.splitlines() if " -> " in l}


def test_les_cinq_situations():
    s = _sortie()
    assert s["public, sans clé"].startswith("200 public")
    assert s["public, clé sans droit"].startswith("200 public")
    assert s["privé, clé ok"].startswith("200 api")
    assert s["privé, sans clé"].startswith("404")
    assert s["privé, clé fichier absent"].startswith("404")


def test_jamais_les_brouillons_ni_la_charte():
    code = ("const {regle}=require(process.argv[1]+'/iris/api/d.js');"
            "console.log(['redaction/propositions/2026-12-11.json','../x','CHARTE.md','donnees/../a.json',"
            "'publies.json','donnees/meteo.json','preuves/2026-12-11.json.ots','themes.json','mentions.json'].map(c=>!!regle(c)).join(','))")
    r = subprocess.run(["node", "-e", code, str(RACINE)], capture_output=True, text=True, check=True)
    assert r.stdout.strip() == "false,false,false,false,true,true,true,true,true"
