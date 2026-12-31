"""Les notifications mènent à la ligne qui en parle (31/12/2026) : mêmes ancres côté robot et côté site."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from sonde.alerte_fournisseurs import ancre
from sonde.cartes import identifiant

RACINE = Path(__file__).resolve().parent.parent


@pytest.mark.skipif(not shutil.which("node"), reason="node absent")
def test_memes_ancres_que_le_site():
    f = json.loads((RACINE / "iris" / "fournisseurs.json").read_text(encoding="utf-8"))["annonces"]
    m = json.loads((RACINE / "iris" / "mercato.json").read_text(encoding="utf-8"))["transferts"]
    js = r'''
const s = require("fs").readFileSync(process.argv[1], "utf8");
const slugIris = eval("(" + s.match(/function slugIris[\s\S]*?\n}/)[0] + ")");
const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
const ca = (x) => slugIris(`${x.date || ""}-${x.qui || ""}`).slice(0, 60);
const im = (x) => slugIris(`${x.entreprise || ""}-${x.date || ""}-${x.pour || ""}`).slice(0, 80);
console.log(JSON.stringify([...d.f.map(ca), ...d.m.map(im)]));'''
    r = subprocess.run(["node", "-e", js, str(RACINE / "iris" / "main.js")], input=json.dumps({"f": f, "m": m}),
                       capture_output=True, text=True, check=True)
    assert json.loads(r.stdout) == [ancre(a) for a in f] + [identifiant(x) for x in m]
    assert "cleAnnonce(x)" in (RACINE / "iris" / "main.js").read_text(encoding="utf-8")
