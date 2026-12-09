"""Le mercato de l'IA (iris/mercato.json) : préparer la notification quand un mouvement est ajouté.
Elle ne part pas toute seule : elle attend le feu vert de la rédaction dans le pilotage (/api/file, « À valider »).

Appelé par .github/workflows/mercato.yml après un dépôt qui modifie iris/mercato.json :
    python -m sonde.mercato ANCIEN.json NOUVEAU.json   → écrit la notification (JSON) ou rien.
    python -m sonde.mercato --point iris/mercato.json   → la notification du point du vendredi (ou rien).
La notification constate un fait sourcé, sans avis (CHARTE, « Le mercato de l'IA »).
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date, timedelta

# Iris Club : les fournisseurs qu'un lecteur peut suivre, et comment les reconnaître dans un mouvement.
FOURNISSEURS_CLUB = {
    "mistral": r"\bmistral\b", "ovhcloud": r"\bovh", "scaleway": r"\bscaleway\b", "ionos": r"\bionos\b",
    "anthropic": r"\banthropic\b|\bclaude\b", "openai": r"\bopenai\b|chatgpt", "google": r"\bgoogle\b|\bgemini\b|\bgemma\b",
    "meta": r"\bmeta\b|\bllama\b",
}


def fournisseurs_de(x: dict) -> list[str]:
    """Les fournisseurs suivis (Iris Club) qu'un mouvement concerne : celui qu'on quitte et celui qu'on rejoint."""
    texte = " ".join(x.get("quitte") or []) + " " + str(x.get("pour") or "")
    return [k for k, motif in FOURNISSEURS_CLUB.items() if re.search(motif, texte, re.I)]


def _cle(x: dict) -> tuple:
    return (str(x.get("entreprise", "")).strip().lower(), str(x.get("date", "")), str(x.get("pour", "")).strip().lower())


def nouveaux(ancien: dict | None, nouveau: dict) -> list[dict]:
    """Les transferts du nouveau fichier absents de l'ancien. Pas d'ancien fichier (premier dépôt) : rien,
    pour ne pas envoyer d'un coup tout le tableau de départ."""
    if not ancien:
        return []
    vus = {_cle(x) for x in ancien.get("transferts") or []}
    return [x for x in nouveau.get("transferts") or [] if _cle(x) not in vus and x.get("source", {}).get("url")]


def court(pour: str) -> str:
    """« Claude (Anthropic, États-Unis) » → « Claude (Anthropic) » (comme sur la carte partageable)."""
    return re.sub(r"\(([^,()]+),[^()]*\)", r"(\1)", str(pour or ""))


# ---------- La Ligue IA : le même classement que le site (iris/main.js, classementLigue) ----------
# +3 points par entreprise qui choisit un fournisseur, −3 par entreprise qui le quitte, sur la saison en cours.
_PAS_UN_FOURNISSEUR = re.compile(r"^(mod[eè]les? lou[eé]s?|ses? propres? mod[eè]les?)$", re.I)


def _mois(x: dict) -> str:
    return str(x.get("date") or (x.get("source") or {}).get("date") or "")[:7]


def _garde(noms) -> list[str]:
    vus = []
    for n in noms:
        n = re.sub(r"^Mistral AI$", "Mistral", str(n).strip())
        if n and not re.search(r"mod[eè]les lou[eé]s", n, re.I) and not _PAS_UN_FOURNISSEUR.match(n) and n not in vus:
            vus.append(n)
    return vus


def arrivees_ligue(x: dict) -> list[str]:
    """Les fournisseurs qu'un mouvement rejoint (« pour_fournisseurs », rempli pour chaque mouvement)."""
    if x.get("pour_fournisseurs"):
        return _garde(x["pour_fournisseurs"])
    pour = str(x.get("pour") or "")
    m = re.search(r"\(([^)]*)\)", pour)
    return _garde([m.group(1).split(",")[0] if m and "," in m.group(1) else re.sub(r"\s*\(.*$", "", pour)])


def classement_ligue(donnees: dict | None, jour: date) -> dict[str, int]:
    """Le rang de chaque fournisseur dans la Ligue (la saison de l'année, ou de l'année d'avant en janvier)."""
    tous = (donnees or {}).get("transferts") or []
    annee = jour.year
    de_l_annee = lambda a: [x for x in tous if _mois(x).startswith(str(a))]
    if len(de_l_annee(annee)) < 3 and len(de_l_annee(annee - 1)) >= 3:
        annee -= 1
    scores: dict[str, list[int]] = {}
    for x in de_l_annee(annee):
        for f in arrivees_ligue(x):
            scores.setdefault(f, [0, 0])[0] += 1
        for f in _garde(x.get("quitte") or []):
            scores.setdefault(f, [0, 0])[1] += 1
    cle = {n: (3 * (a - d), a, -d) for n, (a, d) in scores.items()}
    return {n: 1 + sum(1 for o in cle.values() if o > c) for n, c in cle.items()}


def changement_podium(ancien: dict | None, nouveau: dict, jour: date) -> str | None:
    """Une phrase quand le dépôt change le haut de la Ligue : un nouveau leader, ou un fournisseur qui monte sur le podium."""
    avant, apres = classement_ligue(ancien, jour), classement_ligue(nouveau, jour)
    if not avant or not apres:
        return None
    tetes_avant = {n for n, r in avant.items() if r == 1}
    tetes = [n for n, r in apres.items() if r == 1]
    if len(tetes) == 1 and tetes[0] not in tetes_avant:
        return f"Ligue IA : {tetes[0]} prend la tête du classement."
    montent = sorted((n for n, r in apres.items() if r <= 3 and avant.get(n, 99) > 3), key=lambda n: (apres[n], n))
    if montent:
        noms = montent[0] if len(montent) == 1 else ", ".join(montent[:-1]) + " et " + montent[-1]
        return f"Ligue IA : {noms} {'monte' if len(montent) == 1 else 'montent'} sur le podium."
    return None


# Le camp de chaque fournisseur (comme ORIGINE_FOURNISSEUR dans iris/main.js), pour « Mon équipe » en camp.
ORIGINE_FOURNISSEUR = {
    "Mistral": "europe", "OVHcloud": "europe", "Scaleway": "europe", "Aleph Alpha": "europe",
    "Anthropic": "usa", "OpenAI": "usa", "Google": "usa", "Meta": "usa", "Microsoft": "usa", "Nvidia": "usa", "xAI": "usa",
    "Amazon": "usa", "IBM": "usa", "Perplexity": "usa",
    "Alibaba": "chine", "DeepSeek": "chine", "Moonshot": "chine", "Z.ai": "chine",
}


def equipes_de(ajouts: list[dict]) -> list[str]:
    """Les équipes de la Ligue IA concernées par ces mouvements (Mon équipe) : les fournisseurs rejoints ou quittés,
    en minuscules (« mistral », « z.ai »), et les camps (« camp:europe ») : celui du modèle choisi, ceux des fournisseurs quittés."""
    noms, camps = set(), set()
    for x in ajouts:
        arrivees, departs = arrivees_ligue(x), _garde(x.get("quitte") or [])
        noms.update(n.lower() for n in arrivees + departs)
        if x.get("pour_origine") in ("usa", "europe", "chine"):
            camps.add(x["pour_origine"])
        camps.update(ORIGINE_FOURNISSEUR[n] for n in arrivees + departs if n in ORIGINE_FOURNISSEUR)
    return sorted(noms) + sorted("camp:" + c for c in camps)


def notification(ajouts: list[dict], ligue: str | None = None) -> dict | None:
    """La notification d'un ou plusieurs mouvements, avec la signature d'Iris « C'est signé ». `cle` et `type` servent
    à la file de validation (une même cle n'est jamais proposée deux fois). `ligue` : la phrase de changement_podium,
    ajoutée en tête du texte quand le haut du classement bouge."""
    n = _notification(ajouts)
    if n:
        n["equipes"] = equipes_de(ajouts)
    if n and ligue:
        n["texte"] = f"{ligue} {n['texte']}"
    return n


def _notification(ajouts: list[dict]) -> dict | None:
    if not ajouts:
        return None
    from .cartes import identifiant
    base = {"url": "/?mercato=1#une", "sujet": "articles", "type": "mercato",
            "cle": "mercato-" + "-".join(identifiant(x) for x in ajouts)[:90],
            "fournisseurs": sorted({f for x in ajouts for f in fournisseurs_de(x)})}
    if len(ajouts) == 1:
        x = ajouts[0]
        source = x.get("source", {}).get("media")
        if not x.get("quitte"):          # une signature : on ne sait pas ce que l'entreprise utilisait avant
            return {**base, "titre": f"Le mercato de l'IA · C'est signé · {x['entreprise']} signe avec {court(x.get('pour'))}",
                    "texte": f"{(x.get('comment') or '').rstrip('.')}. Source : {source}.".lstrip(". ")}
        quitte = " et ".join(x["quitte"])
        partie = " en partie" if x.get("en_partie") else ""
        return {**base, "titre": f"Le mercato de l'IA · C'est signé · {x['entreprise']} quitte{partie} {quitte}",
                "texte": f"Pour {court(x.get('pour'))}. Source : {source}."}
    noms = ", ".join(dict.fromkeys(x["entreprise"] for x in ajouts))
    return {**base, "titre": f"Le mercato de l'IA · {len(ajouts)} nouveaux mouvements",
            "texte": f"{noms}. Qui quitte qui, chaque mouvement avec sa source."}


def de_la_semaine(donnees: dict, jour: date) -> list[dict]:
    """Les mouvements des 7 derniers jours (date de la source), du plus récent au plus ancien."""
    debut = (jour - timedelta(days=6)).isoformat()
    return [x for x in donnees.get("transferts") or []
            if debut <= str((x.get("source") or {}).get("date") or "")[:10] <= jour.isoformat()]


def point_du_vendredi(donnees: dict, jour: date) -> dict | None:
    """La notification du point mercato du vendredi. Pas de mouvement dans la semaine : pas de notification."""
    semaine = de_la_semaine(donnees, jour)
    if not semaine:
        return None
    n = jour.isocalendar()[1]
    x = semaine[0]
    coup = f"{x['entreprise']} × {x.get('pour', '').split(' (')[0]}"
    autres = f" et {len(semaine) - 1} autre{'s' if len(semaine) > 2 else ''} mouvement{'s' if len(semaine) > 2 else ''}" if len(semaine) > 1 else ""
    return {"titre": f"Le point mercato · semaine {n}",
            "texte": f"C'est signé : {coup}{autres}. La semaine en 2 min.",
            "url": "/?point=1#une", "sujet": "articles", "type": "point", "cle": f"point-{jour.isocalendar()[0]}-{n}"}


def _lire(chemin: str) -> dict | None:
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


if __name__ == "__main__":
    if sys.argv[1] == "--point":                     # python -m sonde.mercato --point iris/mercato.json
        n = point_du_vendredi(_lire(sys.argv[2]) or {}, date.today())
    else:
        ancien, nouveau = _lire(sys.argv[1]), _lire(sys.argv[2]) or {}
        n = notification(nouveaux(ancien, nouveau), changement_podium(ancien, nouveau, date.today()))
    if n:
        print(json.dumps(n, ensure_ascii=False))
