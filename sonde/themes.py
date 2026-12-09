"""Les thèmes d'IRIS (iris/themes.json) : un thème par article, lien du Détour, « Et si… ? » ou mouvement du mercato.

Le thème choisit l'image par défaut et sert de filtre dans la recherche du site. Quand la rédaction ne l'a pas
écrit, on le devine : le premier thème (dans l'ordre du fichier) dont un mot apparaît dans l'étiquette ; sinon dans
le titre ; sinon « innovation ».
"""
from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

FICHIER = Path(__file__).resolve().parent.parent / "iris" / "themes.json"
DEFAUT = "innovation"


def _plat(t: str | None) -> str:
    t = "".join(c for c in unicodedata.normalize("NFD", (t or "").lower()) if unicodedata.category(c) != "Mn")
    t = re.sub(r"<[^>]+>", " ", t)
    return " " + re.sub(r"[^a-z0-9]+", " ", t).strip() + " "


@lru_cache(maxsize=1)
def themes() -> list[dict]:
    return json.loads(FICHIER.read_text(encoding="utf-8"))["themes"]


def cles() -> list[str]:
    return [t["cle"] for t in themes()]


def _cherche(texte: str | None) -> str | None:
    p = _plat(texte)
    if not p.strip():
        return None
    for t in themes():
        if any(f" {_plat(m).strip()} " in p for m in t["mots"]) or f" {_plat(t['nom']).strip()} " in p:
            return t["cle"]
    return None


def theme_de(etiquette: str | None = None, *autres: str | None) -> str:
    """Le thème d'après l'étiquette (« Bilan · Réseau · semaine 48 », « Travail »…), puis les autres textes."""
    for texte in (etiquette, *autres):
        c = _cherche(texte)
        if c:
            return c
    return DEFAUT


def image_du_theme(cle: str) -> str:
    return next((t["image"] for t in themes() if t["cle"] == cle), "innovation.jpg")


def nom_du_theme(cle: str) -> str:
    return next((t["nom"] for t in themes() if t["cle"] == cle), cle)


def court_du_theme(cle: str) -> str:
    return next((t.get("court") or t["nom"] for t in themes() if t["cle"] == cle), cle)


FORMATS = re.compile(r"^\s*(bilan|retour sur|24 h chez…?|à chaud)\b", re.I)


def etiquette_avec_theme(etiquette: str | None, cle: str) -> str:
    """Ajoute le thème à l'étiquette s'il n'y est pas : « Bilan · Semaine 49 » → « Bilan · IA · Semaine 49 »."""
    e = (etiquette or "").strip()
    if _cherche(e) or not cle:
        return e
    nom = court_du_theme(cle)
    if not e:
        return nom
    morceaux = [m.strip() for m in e.split("·")]
    if FORMATS.match(morceaux[0]):
        return " · ".join([morceaux[0], nom, *morceaux[1:]])
    return f"{nom} · {e}"
