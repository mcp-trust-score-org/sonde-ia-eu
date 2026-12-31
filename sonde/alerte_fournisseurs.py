"""Côté fournisseurs : une alerte prête à valider pour chaque nouvelle ligne.

À chaque dépôt de iris/fournisseurs.json (workflow « Alerte Côté fournisseurs »), on compare avec la version
précédente. Chaque annonce qui n'y était pas devient une alerte rangée dans le pilotage, « Notifications →
À valider ». RIEN ne part aux abonnés sans la rédaction : elle l'envoie, la programme ou l'annule.
Une correction de texte d'une ligne existante (même source) ne propose rien.

    python -m sonde.alerte_fournisseurs --avant /tmp/fournisseurs-avant.json [--apres iris/fournisseurs.json]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

import httpx

MAX_PAR_DEPOT = 5          # au-delà, c'est sans doute un import en masse : on n'inonde pas « À valider »
TITRE_MAX, TEXTE_MAX = 120, 240


def _lire(chemin: Path) -> dict:
    try:
        return json.loads(Path(chemin).read_text(encoding="utf-8") or "{}")
    except (OSError, ValueError):
        return {}


def _plat(texte: str) -> str:
    t = unicodedata.normalize("NFKD", str(texte or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def _cle(a: dict) -> str:
    """Une annonce = sa source (url) + sa date + qui. Le texte peut être corrigé sans créer de « nouveauté »."""
    src = (a.get("source") or {}).get("url") or ""
    return f"{src}|{a.get('date', '')}|{_plat(a.get('qui', ''))}"


def nouvelles(avant: dict, apres: dict) -> list[dict]:
    vues = {_cle(a) for a in (avant or {}).get("annonces") or []}
    return [a for a in (apres or {}).get("annonces") or [] if _cle(a) not in vues]


def _couper(texte: str, n: int) -> str:
    texte = re.sub(r"\s+", " ", str(texte or "")).strip()
    if len(texte) <= n:
        return texte
    coupe = texte[: n - 1].rsplit(" ", 1)[0].rstrip(" ,;:")
    return coupe + "…"


def _premiere_phrase(texte: str, n: int = TITRE_MAX) -> str:
    """La première phrase ; trop longue, on s'arrête avant le premier « : » (ou « ; ») plutôt qu'au milieu d'un mot."""
    plat = re.sub(r"\s+", " ", str(texte or "")).strip()
    m = re.match(r"(.+?[.?])(\s|$)", plat)
    phrase = m.group(1) if m else plat
    if len(phrase) > n:
        for sep in (" : ", " ; "):
            debut = phrase.split(sep, 1)[0]
            if sep in phrase and 25 <= len(debut) <= n - 1:
                return debut + "."
    return phrase


def ancre(a: dict) -> str:
    """L'ancre de l'annonce sur le site (/#fournisseurs-<ancre>) : même calcul que cleAnnonce() dans iris/main.js.
    La notification mène directement à la ligne qui en parle (demande d'Emmanuelle du 31 décembre 2026)."""
    brut = f"{a.get('date', '')}-{a.get('qui', '')}"
    brut = "".join(c for c in unicodedata.normalize("NFKD", brut) if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", brut).strip("-")[:60]


def proposition(a: dict) -> dict:
    """L'alerte, au format « proposer » de /api/file (type « fournisseur » : la ligne en gras dit « Côté fournisseurs »)."""
    qui = str(a.get("qui") or "").strip()
    titre = _couper(_premiere_phrase(a.get("fait")) or qui, TITRE_MAX)
    texte = _couper(a.get("pour") or a.get("fait") or "", TEXTE_MAX)
    empreinte = hashlib.sha1(_cle(a).encode("utf-8")).hexdigest()[:8]
    cle = f"fournisseur-{a.get('date', '')}-{_plat(qui)[:40]}-{empreinte}".replace("--", "-")
    fournisseurs = [_plat(x) for x in re.split(r"[,/]| et ", qui) if _plat(x)]
    return {"action": "proposer", "item": {"cle": cle, "type": "fournisseur", "titre": titre, "texte": texte,
                                           "url": f"/#fournisseurs-{ancre(a)}", "sujet": "articles", "fournisseurs": fournisseurs}}


def proposer(f_avant: Path, f_apres: Path, env: dict | None = None, client: httpx.Client | None = None) -> tuple[list[str], int]:
    """Range les alertes dans « À valider ». Renvoie (titres rangés, nombre attendu)."""
    env = env if env is not None else os.environ
    neuves = nouvelles(_lire(f_avant), _lire(f_apres))
    if len(neuves) > MAX_PAR_DEPOT:
        print(f"::warning::{len(neuves)} nouvelles lignes d'un coup : import en masse ? Aucune alerte proposée "
              "(créez-les à la main avec « + Nouvelle alerte » si besoin).")
        return [], 0
    secret = env.get("NOTIF_SECRET")
    if not neuves:
        return [], 0
    if not secret:
        print("::warning::NOTIF_SECRET absent : aucune alerte proposée.")
        return [], len(neuves)
    site = (env.get("SITE_URL") or "https://www.iris-club-media.com").rstrip("/")
    propre = client is None
    client = client or httpx.Client(timeout=20, follow_redirects=True)
    faits = []
    try:
        for a in neuves:
            p = proposition(a)
            try:
                r = client.post(f"{site}/api/file", headers={"Authorization": f"Bearer {secret}"}, json=p)
                if r.status_code < 300:
                    faits.append(p["item"]["titre"])
                else:
                    print(f"::error::Alerte « {p['item']['titre']} » refusée par le site : HTTP {r.status_code} {r.text[:200]}")
            except httpx.HTTPError as e:
                print(f"::error::Alerte « {p['item']['titre']} » : le site n'a pas répondu ({e}).")
    finally:
        if propre:
            client.close()
    return faits, len(neuves)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--avant", required=True)
    ap.add_argument("--apres", default=str(Path(__file__).resolve().parent.parent / "iris" / "fournisseurs.json"))
    args = ap.parse_args(argv)
    faits, attendues = proposer(Path(args.avant), Path(args.apres))
    print(f"  Côté fournisseurs : {len(faits)} alerte(s) rangée(s) dans « À valider » sur {attendues}. " + " · ".join(faits))
    return 1 if len(faits) < attendues else 0     # un envoi raté se voit en rouge dans Actions


if __name__ == "__main__":
    sys.exit(main())
