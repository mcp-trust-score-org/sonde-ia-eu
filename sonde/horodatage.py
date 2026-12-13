"""Preuves horodatées : rendre les mesures opposables.

Chaque jour, on écrit un manifeste qui donne, pour chaque fichier de mesures, son nombre de
lignes et l'empreinte SHA-256 de son contenu à cet instant. Le manifeste est ensuite ancré
dans la blockchain Bitcoin via OpenTimestamps (gratuit, sans portefeuille) : on obtient un
fichier .ots qui prouve que le manifeste existait à cette date, donc que les mesures n'ont
pas été modifiées depuis.

Vérifier une preuve plus tard :
  1. tronquer le fichier de mesures au nombre de lignes indiqué dans le manifeste ;
  2. recalculer son SHA-256 et le comparer au manifeste ;
  3. `ots verify preuves/AAAA-MM-JJ.json.ots` (atteste la date du manifeste).
Un manifeste n'est jamais réécrit : un deuxième passage le même jour écrit AAAA-MM-JJ-HHMM.json.

Scellement dès la panne : à chaque passage de la veille (toutes les 10 minutes), les échecs
réels des 15 dernières minutes (pas les refus « limite d'accès gratuit », HTTP 429) sont recopiés
dans preuves/incidents/AAAA-MM-JJ-HHMM.json, avec l'empreinte du fichier de veille à cet instant,
et ce sceau est envoyé aussitôt à OpenTimestamps. Les serveurs d'horodatage l'enregistrent en
quelques secondes ; l'ancrage dans un bloc Bitcoin suit en quelques heures, et chaque passage
suivant de la veille complète les sceaux encore en attente.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path


def empreinte_fichier(chemin: Path, nb_lignes: int | None = None) -> tuple[str, int]:
    """SHA-256 des nb_lignes premières lignes (toutes si None)."""
    h, n = hashlib.sha256(), 0
    with open(chemin, "rb") as f:
        for ligne in f:
            if nb_lignes is not None and n >= nb_lignes:
                break
            h.update(ligne)
            n += 1
    return h.hexdigest(), n


def ecrire_manifeste(dossier_donnees: Path, dossier_preuves: Path, quand: datetime | None = None) -> Path:
    quand = quand or datetime.now(timezone.utc)
    dossier_preuves.mkdir(parents=True, exist_ok=True)
    fichiers = {}
    # Mesures horaires (data/*.jsonl) et veille à la minute (data/veille/*.jsonl).
    for f in sorted(dossier_donnees.glob("*.jsonl")) + sorted(dossier_donnees.glob("veille/*.jsonl")):
        sha, n = empreinte_fichier(f)
        fichiers[f.relative_to(dossier_donnees).as_posix()] = {"sha256": sha, "lignes": n}
    manifeste = {
        "genere_le": quand.isoformat(timespec="seconds"),
        "methode": "SHA-256 du contenu des N premières lignes de chaque fichier de mesures",
        "fichiers": fichiers,
    }
    chemin = dossier_preuves / f"{quand:%Y-%m-%d}.json"
    if chemin.exists() or chemin.with_name(chemin.name + ".ots").exists():
        # Ne jamais réécrire un manifeste déjà ancré : sa preuve .ots ne correspondrait plus.
        # Un deuxième passage le même jour écrit son propre manifeste, ancré à son tour.
        chemin = dossier_preuves / f"{quand:%Y-%m-%d-%H%M}.json"
    chemin.write_text(json.dumps(manifeste, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return chemin


def ancrer(chemin: Path) -> str:
    """Demande l'horodatage OpenTimestamps. Renvoie un statut lisible, ne lève jamais."""
    ots = shutil.which("ots")
    if not ots:
        return "ots absent (pip install opentimestamps-client)"
    try:
        r = subprocess.run([ots, "stamp", str(chemin)], capture_output=True, text=True, timeout=120)
        return "ancrage demandé" if r.returncode == 0 else f"échec : {r.stderr.strip()[:160]}"
    except Exception as e:
        return f"échec : {e}"


BITCOIN = bytes.fromhex("0588960d73d71901")   # marque d'une attestation Bitcoin dans un fichier .ots


def sceller_incidents(dossier_donnees: Path, dossier_preuves: Path, maintenant: datetime | None = None,
                      fenetre_min: int = 15) -> Path | None:
    """Écrit un sceau pour les échecs réels récents qui n'en ont pas encore. Renvoie son chemin (ou None)."""
    maintenant = maintenant or datetime.now(timezone.utc)
    sortie = dossier_preuves / "incidents"
    deja = set()
    for m in sortie.glob("*.json"):
        try:
            deja |= {e["cle"] for e in json.loads(m.read_text(encoding="utf-8"))["echecs"]}
        except (OSError, ValueError, KeyError, TypeError):
            pass
    limite = maintenant - timedelta(minutes=fenetre_min)
    echecs, fichiers = [], {}
    for jour in sorted({limite.date(), maintenant.date()}):
        f = dossier_donnees / "veille" / f"{jour:%Y-%m-%d}.jsonl"
        if not f.exists():
            continue
        nom = f.relative_to(dossier_donnees).as_posix()
        lignes = f.read_text(encoding="utf-8").splitlines()
        for i, l in enumerate(lignes, 1):
            try:
                d = json.loads(l)
                h = datetime.fromisoformat(str(d["horodatage"]).replace("Z", "+00:00"))
            except (ValueError, KeyError, TypeError):
                continue
            if d.get("succes") is not False or d.get("statut_http") == 429 or not (limite <= h <= maintenant):
                continue
            cle = f"{d.get('fournisseur')}|{d['horodatage']}"
            if cle in deja:
                continue
            echecs.append({"cle": cle, "fichier": nom, "ligne": i, "mesure": d})
            sha, n = empreinte_fichier(f, len(lignes))
            fichiers[nom] = {"sha256": sha, "lignes": n}
    if not echecs:
        return None
    sortie.mkdir(parents=True, exist_ok=True)
    chemin = sortie / f"{maintenant:%Y-%m-%d-%H%M}.json"
    k = 2
    while chemin.exists():
        chemin = sortie / f"{maintenant:%Y-%m-%d-%H%M}-{k}.json"
        k += 1
    sceau = {
        "genere_le": maintenant.isoformat(timespec="seconds"),
        "objet": "Échecs mesurés par la sonde Iris, scellés dès leur détection",
        "methode": "Mesures recopiées telles quelles ; SHA-256 des N premières lignes de chaque fichier de veille",
        "echecs": echecs,
        "fichiers": fichiers,
    }
    chemin.write_text(json.dumps(sceau, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return chemin


def completer_incidents(dossier_preuves: Path, jours: int = 2) -> list[str]:
    """Complète les sceaux d'incident récents encore en attente de leur bloc Bitcoin."""
    ots = shutil.which("ots")
    if not ots:
        return []
    statuts, depuis = [], f"{datetime.now(timezone.utc) - timedelta(days=jours):%Y-%m-%d}"
    for p in sorted((dossier_preuves / "incidents").glob("*.json.ots")):
        if p.name[:10] < depuis or BITCOIN in p.read_bytes():
            continue
        try:
            r = subprocess.run([ots, "upgrade", str(p)], capture_output=True, text=True, timeout=30)
            fait = r.returncode == 0 and BITCOIN in p.read_bytes()
            statuts.append(f"{p.name}: {'ancré dans Bitcoin' if fait else 'en attente du bloc Bitcoin'}")
        except Exception:
            statuts.append(f"{p.name}: en attente du bloc Bitcoin")
        for bak in p.parent.glob(p.name + ".bak"):
            bak.unlink(missing_ok=True)
    return statuts


def completer_preuves(dossier_preuves: Path) -> list[str]:
    """Les preuves OTS se complètent après quelques heures (confirmation Bitcoin)."""
    ots = shutil.which("ots")
    if not ots:
        return []
    statuts = []
    for p in sorted(dossier_preuves.glob("*.ots")) + sorted(dossier_preuves.glob("incidents/*.ots")):
        try:
            r = subprocess.run([ots, "upgrade", str(p)], capture_output=True, text=True, timeout=120)
            statuts.append(f"{p.name}: {'complète' if r.returncode == 0 else 'en attente'}")
        except Exception:
            statuts.append(f"{p.name}: en attente")
    return statuts


def verifier_manifeste(chemin_manifeste: Path, dossier_donnees: Path) -> dict[str, bool]:
    m = json.loads(chemin_manifeste.read_text(encoding="utf-8"))
    resultat = {}
    for nom, info in m["fichiers"].items():
        f = dossier_donnees / nom
        resultat[nom] = f.exists() and empreinte_fichier(f, info["lignes"])[0] == info["sha256"]
    return resultat
