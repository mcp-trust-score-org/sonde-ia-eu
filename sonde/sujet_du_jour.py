"""Le sujet du jour hors panne : ce dont la presse tech parle le plus, quand ce n'est pas une panne.

À la une part des incidents mesurés par la sonde. Un grand sujet sans panne (le lancement de Muse, de Meta, le
7 décembre 2026) n'y entre jamais : il est passé à côté. Ici, on cherche dans les articles déjà collectés
(public/tendances.json : médias tech, thèmes suivis, presse grand public filtrée sur la technologie) le nom
cité par le plus de médias différents sur les dernières 36 heures.

Le code regroupe les sujets repris par au moins trois médias ; le rédacteur choisit celui qui passe la charte
(ou aucun), comme pour Tous connectés. Pas de panne (elles passent par la sonde), pas de fait divers ni de
contenu sponsorisé, pas un sujet déjà proposé ces 7 derniers jours ni déjà en une.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timedelta

from .veille_fournisseurs import hors_charte

# Les mots à majuscule qui ne désignent pas un sujet (débuts de phrase, pays, sigles trop larges).
MOTS_VIDES = {
    "le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "au", "aux", "a", "à", "ce", "cet", "cette", "ces",
    "et", "ou", "en", "pour", "par", "sur", "dans", "avec", "sans", "sous", "chez", "vers", "entre", "après", "avant",
    "comment", "pourquoi", "quand", "quel", "quelle", "quels", "quelles", "qui", "que", "quoi", "selon", "face",
    "plus", "moins", "tout", "tous", "toute", "toutes", "voici", "voilà", "non", "oui", "pas", "si", "on", "il",
    "elle", "ils", "elles", "nous", "vous", "je", "mais", "donc", "car", "c", "qu", "n", "s", "y", "ça", "cela",
    "son", "sa", "ses", "leur", "leurs", "notre", "nos", "votre", "vos", "mon", "ma", "mes", "ici", "enfin",
    "the", "an", "how", "why", "what", "when", "who", "is", "are", "its", "this", "that", "new", "to", "of", "in",
    "for", "and", "with", "on", "it", "as", "at", "from", "by", "be", "can", "will", "not", "now", "your", "you",
    "ia", "ai", "iag", "france", "europe", "européen", "européenne", "européens", "français", "française",
    "françaises", "monde", "états-unis", "usa", "chine", "ue", "union", "paris", "pdg", "ceo", "pro", "max", "mini",
    "exclusif", "test", "vidéo", "vidéos", "podcast", "interview", "entretien", "édito", "tribune", "brief",
    "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche", "janvier", "février", "mars", "avril",
    "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre", "noël",
}
# Les pannes passent par la sonde, pas par ici.
PANNE = re.compile(r"\b(pannes?|outages?|coupures?|incidents?|indisponib\w*|down|en rade|plant[ée]e?s?|bug\w*)\b", re.I)
MOT = re.compile(r"[A-ZÀ-ÖØ-Ý][\w\-.]*\w|\b[A-Z]{2,}\b")


def _plat(t: str) -> str:
    return unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()


def _date(t: str | None) -> datetime | None:
    try:
        d = datetime.fromisoformat((t or "").replace("Z", "+00:00"))
        return d if d.tzinfo else None
    except ValueError:
        return None


def noms(titre: str) -> set[str]:
    """Les noms propres d'un titre (« Meta », « Muse », « OpenAI »…), sans les mots vides."""
    titre = re.sub(r"[’']s\b", "", titre or "")   # « Meta's » → « Meta »
    vus = set()
    for m in MOT.finditer(titre):
        mot = m.group(0).strip(".-")
        if len(mot) < 2 or mot.lower() in MOTS_VIDES or _plat(mot) in MOTS_VIDES or mot.isdigit():
            continue
        vus.add(mot)
    return vus


def _contient(titre: str, nom: str) -> bool:
    return re.search(r"(?<![\w-])" + re.escape(nom) + r"(?![\w-])", re.sub(r"[’']s\b", "", titre or "")) is not None


def articles_du_pool(tend: dict, mots_tech: list[str] | None = None) -> list[dict]:
    """Les articles où chercher : médias tech et thèmes suivis en entier, presse grand public si elle parle de technologie."""
    tech = re.compile(r"(?<!\w)(" + "|".join(re.escape(m) for m in mots_tech) + r")(?!\w)", re.I) if mots_tech else None
    vus, pool = set(), []
    for cle in ("detour", "themes", "presse"):
        for a in tend.get(cle) or []:
            if not a.get("url") or a["url"] in vus or not a.get("titre"):
                continue
            if cle == "presse" and not (tech and tech.search(a["titre"] + " " + (a.get("resume") or ""))):
                continue
            vus.add(a["url"])
            pool.append(a)
    return pool


def candidats(tend: dict, maintenant: datetime, deja: set | None = None, en_ligne: list[str] | None = None,
              mots_tech: list[str] | None = None, heures: int = 36, min_medias: int = 3, n: int = 8,
              titres_par_sujet: int = 6) -> list[dict]:
    """Les sujets repris par au moins `min_medias` médias différents ces dernières heures, du plus repris au moins
    repris : [{"nom", "medias", "articles"}]. Le choix final (charte : pas de vie privée, pas d'affaire visant une
    personne, pas de politique ni de Bourse) revient au rédacteur, puis à la rédaction."""
    pool = articles_du_pool(tend, mots_tech)
    recents = []
    for a in pool:
        d = _date(a.get("date"))
        if not d or not (maintenant - timedelta(hours=heures) <= d <= maintenant + timedelta(hours=1)):
            continue
        if PANNE.search(a["titre"]) or hors_charte(a):
            continue
        recents.append(a)
    # Un sujet déjà proposé ces 7 derniers jours (« Muse|2026-12-08 »), ou déjà dans un titre en une, ne revient pas.
    ecartes = set()
    for x in deja or set():
        nom, _, jour = str(x).partition("|")
        d = _date(jour + "T00:00+00:00") if jour else None
        if d is None or maintenant - d < timedelta(days=7):
            ecartes.add(_plat(nom))
    titres_une = " ".join(en_ligne or [])
    par_nom: dict[str, dict] = {}
    for a in recents:
        for nm in noms(a["titre"]):
            e = par_nom.setdefault(nm, {"medias": set(), "articles": []})
            e["medias"].add(a.get("media") or "")
            e["articles"].append(a)
    gardes = [(nm, e) for nm, e in par_nom.items()
              if len(e["medias"]) >= min_medias and _plat(nm) not in ecartes and not _contient(titres_une, nm)]
    gardes.sort(key=lambda x: (-len(x[1]["medias"]), -len(x[1]["articles"]), x[0]))
    sortie, deja_vus = [], []
    for nm, e in gardes:
        urls = {a["url"] for a in e["articles"]}
        # Deux noms qui désignent la même histoire (« Jensen » et « Huang ») : on garde le premier.
        if any(len(urls & u) >= 0.6 * min(len(urls), len(u)) for u in deja_vus):
            continue
        deja_vus.append(urls)
        articles = sorted(e["articles"], key=lambda a: a.get("date") or "", reverse=True)
        uniques, autres, medias = [], [], set()
        for a in articles:   # un article par média d'abord
            (autres if a.get("media") in medias else uniques).append(a)
            medias.add(a.get("media"))
        sortie.append({"nom": nm, "medias": sorted(m for m in e["medias"] if m),
                       "articles": [{k: a.get(k) for k in ("media", "titre", "url", "date", "resume") if a.get(k)}
                                    for a in (uniques + autres)[:titres_par_sujet]]})
        if len(sortie) >= n:
            break
    return sortie
