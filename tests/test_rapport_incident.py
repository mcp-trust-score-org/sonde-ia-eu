"""Rapport d'incident automatique : une panne mesurée devient un brouillon DORA / NIS2, signalé à la seule rédaction."""
import json
import re
import shutil
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from sonde.rapport_incident import episodes, identifiant, produire

RACINE = Path(__file__).resolve().parents[1]
T0 = datetime(2026, 12, 9, 14, 0, tzinfo=timezone.utc)
CONFIG = {"fournisseurs": [{"id": "ovhcloud", "nom": "OVHcloud AI Endpoints", "statut": {"url": "https://status.example"}},
                           {"id": "mistral", "nom": "Mistral AI"}]}
CONTRATS = {"ovhcloud": {"service": "AI Endpoints", "engagement_pct": 99.5, "periode": "mois",
                         "paliers": [{"sous_pct": 99.5, "avoir_pct": 10}, {"sous_pct": 95, "avoir_pct": 30}]}}


def _ligne(f, minute, ok, http=None):
    h = T0 + timedelta(minutes=minute)
    return {"type": "veille", "horodatage": h.isoformat(timespec="seconds"), "fournisseur": f, "succes": ok,
            "statut_http": http if http is not None else (200 if ok else None), "erreur": None if ok else "délai dépassé",
            "duree_ms": 800.0 if ok else None, "modele_id": "Mistral-Small-3.2", "hote": "exemple.ovh.net", "point": "essai"}


def _racine(tmp_path, ovh):
    """ovh : liste de (minute, ok[, http]) pour OVHcloud ; Mistral répond toujours, toutes les 10 min."""
    (tmp_path / "data" / "veille").mkdir(parents=True)
    (tmp_path / "preuves" / "incidents").mkdir(parents=True)
    lignes = [_ligne("ovhcloud", *x) for x in ovh] + [_ligne("mistral", m, True) for m in range(-60, 600, 10)]
    lignes.sort(key=lambda d: d["horodatage"])
    (tmp_path / "data" / "veille" / "2026-12-09.jsonl").write_text("\n".join(json.dumps(l) for l in lignes) + "\n")
    return tmp_path


def _faire(r, minutes):
    return produire(r, CONFIG, CONTRATS, T0 + timedelta(minutes=minutes))


def _rapports(r):
    return {p.name: json.loads(p.read_text()) for p in (r / "rapports" / "incidents").glob("IRIS-*.json")}


def test_echec_isole_et_refus_429_ne_font_pas_de_rapport(tmp_path):
    r = _racine(tmp_path, [(0, True), (10, False), (20, True), (30, False, 429), (40, True), (200, False), (210, True)])
    res = _faire(r, 400)
    assert res == {"rapports": [], "signal": None}
    assert _rapports(r) == {}


def test_la_panne_du_9_decembre(tmp_path):
    # Comme le 9 décembre : 4 échecs entre 15 h 01 et 16 h 10 (Paris), un 429 non compté, retour à 16 h 30.
    ovh = [(0, True), (1, False), (10, True), (25, False, 429), (30, False), (40, True), (50, True),
           (61, False), (70, False), (83, False, 429), (90, True), (100, True)]
    r = _racine(tmp_path, ovh)
    res = _faire(r, 300)
    (nom, x), = _rapports(r).items()
    assert nom == "IRIS-20261209-1401-ovhcloud.json" and res["rapports"] == ["IRIS-20261209-1401-ovhcloud"]
    assert x["statut"] == "terminé" and x["echecs"] == 4 and x["mesures_pendant"] == 8
    assert x["duree_min"] == 89 and x["plus_longue_min"] == 29 and not x["seuil_atteint"]
    assert x["alternatives"] == [{"fournisseur": "mistral", "mesures": 9, "reussies": 9}]
    assert x["contrat"]["engagement_pct"] == 99.5 and x["page_statut"] == "https://status.example"
    assert [m["compte"] for m in x["mesures"]].count(False) == 2          # les deux 429 sont montrés, non comptés
    assert res["signal"]["url"] == "/rapport-incident?id=IRIS-20261209-1401-ovhcloud"
    assert "4 échecs" in res["signal"]["titre"]
    index = json.loads((r / "rapports" / "incidents" / "index.json").read_text())
    assert index["rapports"][0]["identifiant"] == "IRIS-20261209-1401-ovhcloud"


def test_en_cours_puis_seuil_puis_fige_et_un_seul_signal_par_etape(tmp_path):
    ovh = [(0, True)] + [(m, False) for m in range(10, 150, 10)] + [(150, True), (160, True)]
    r = _racine(tmp_path, ovh)
    # 30 min après le début : 2 échecs, en cours → rapport et signal.
    res = _faire(r, 25)
    x = next(iter(_rapports(r).values()))
    assert x["statut"] == "en cours" and res["signal"] and "2 échecs" in res["signal"]["titre"]
    # Toujours en cours, rien de nouveau à dire : pas de second signal.
    assert _faire(r, 45)["signal"] is None
    # Au-delà de 2 h : un second et dernier signal.
    res = _faire(r, 135)
    assert res["signal"] and "plus de 2 h" in res["signal"]["titre"]
    assert _faire(r, 145)["signal"] is None
    # Retour à 150, puis plus d'une heure sans échec : figé.
    _faire(r, 230)
    x = next(iter(_rapports(r).values()))
    assert x["statut"] == "terminé" and x["signale"] == ["cree", "seuil"] and x["duree_min"] == 140
    fige = (r / "rapports" / "incidents" / "IRIS-20261209-1410-ovhcloud.json").read_text()
    assert _faire(r, 300) == {"rapports": [], "signal": None}
    assert (r / "rapports" / "incidents" / "IRIS-20261209-1410-ovhcloud.json").read_text() == fige


def test_preuves_rattachees_au_sceau_et_au_manifeste(tmp_path):
    r = _racine(tmp_path, [(0, True), (10, False), (20, False), (30, True)])
    f = r / "data" / "veille" / "2026-12-09.jsonl"
    n = len(f.read_text().splitlines())
    (r / "preuves" / "2026-12-10.json").write_text(json.dumps({"fichiers": {"veille/2026-12-09.jsonl": {"sha256": "abc", "lignes": n}}}))
    (r / "preuves" / "2026-12-10.json.ots").write_bytes(b"x" + bytes.fromhex("0588960d73d71901"))
    cle = f"ovhcloud|{(T0 + timedelta(minutes=10)).isoformat(timespec='seconds')}"
    (r / "preuves" / "incidents" / "2026-12-09-1411.json").write_text(json.dumps({"echecs": [{"cle": cle}]}))
    _faire(r, 200)
    p = next(iter(_rapports(r).values()))["preuves"]
    assert p["immediates"] == [{"sceau": "preuves/incidents/2026-12-09-1411.json", "echecs": 1, "ots": None, "bitcoin": False}]
    assert p["quotidiennes"][0]["manifeste"] == "preuves/2026-12-10.json" and p["quotidiennes"][0]["bitcoin"] is True


def test_identifiant_accepte_par_la_page():
    page = (RACINE / "iris" / "rapport-incident.html").read_text(encoding="utf-8")
    motif = re.search(r"if \(!/(\^IRIS-.*?\$)/\.test\(id\)\)", page).group(1)
    assert re.match(motif, identifiant("ovhcloud", T0)) and not re.match(motif, "IRIS-x/../a")


@pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")
def test_le_site_sert_les_rapports_mais_rien_d_autre():
    code = ("const {regle}=require(process.argv[1]+'/iris/api/d.js');"
            "const c=['incidents/IRIS-20261209-1401-ovhcloud.json','incidents/index.json','incidents/../x.json','incidents/a/b.json'];"
            "console.log(c.map(x=>{const r=regle(x);return r?r[1](x):'non'}).join(','))")
    r = subprocess.run(["node", "-e", code, str(RACINE)], capture_output=True, text=True, check=True)
    assert r.stdout.strip() == "rapports/incidents/IRIS-20261209-1401-ovhcloud.json,rapports/incidents/index.json,non,non"
