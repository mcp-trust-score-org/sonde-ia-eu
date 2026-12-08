"""Le mercato se compte par fournisseur : le dictionnaire du site retrouve les fournisseurs de chaque mouvement."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]


def _dictionnaire_du_site() -> str:
    """Le passage de iris/main.js qui range les modèles par fournisseur (le reste du fichier a besoin d'un navigateur)."""
    js = (RACINE / "iris" / "main.js").read_text(encoding="utf-8")
    debut, fin = js.index("const MODELES_FOURNISSEURS"), js.index("function bilanMercato")
    return js[debut:fin]


def _node(code: str, *args: str) -> list:
    sortie = subprocess.run(["node", "-e", _dictionnaire_du_site() + code, *args], capture_output=True, text=True)
    assert sortie.returncode == 0, sortie.stderr[-800:]
    return json.loads(sortie.stdout)


@pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")
def test_le_dictionnaire_retrouve_les_fournisseurs_de_chaque_mouvement():
    faux = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      const faux = t.filter((x) => x.pour_fournisseurs)
        .map((x) => [x.pour, x.pour_fournisseurs, fournisseursDuPour({ pour: x.pour })])
        .filter(([, attendu, devine]) => JSON.stringify(attendu) !== JSON.stringify(devine));
      console.log(JSON.stringify(faux));
    """, str(RACINE / "iris" / "mercato.json"))
    assert faux == []


@pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")
def test_le_mois_de_mai_n_est_pas_microsoft():
    assert _node("""
      console.log(JSON.stringify([fournisseursDuPour({ pour: "Mistral AI (France), annoncé en mai" }),
                                  fournisseursDuPour({ pour: "Ses propres modèles MAI (Microsoft, États-Unis)" })]));
    """) == [["Mistral"], ["Microsoft"]]
