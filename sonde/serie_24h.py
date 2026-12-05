"""La veille de la série « 24 h chez… » (Le Détour) : des vidéos et des reportages où une entreprise montre
son travail quotidien avec l'IA. Des CANDIDATS seulement : l'épisode reste choisi à la main par la rédaction.

Appelée chaque matin par la rédaction (python -m sonde rediger) : section « Candidats pour 24 h chez… » des
brouillons, et public/serie-24h-candidats.json (pour savoir ce qui est nouveau d'un jour à l'autre).

Où l'on cherche (config/redaction.yaml, bloc serie_24h) :
  - des chaînes YouTube de conférences et de start-up (YouTube donne un flux par chaîne ; on retrouve
    l'identifiant de la chaîne à partir de son nom en @, une fois, puis on le garde) ;
  - les flux déjà lus pour le mercato (presse informatique, blogs des fournisseurs), le Détour et la presse.

Le tri ne lit que le titre (et le résumé) :
  1. ça parle d'IA (toujours vrai pour une chaîne marquée ia: true) ;
  2. ça raconte une entreprise de l'intérieur : « 24 hours inside », « a day in the life », « how Revolut cut… »,
     « dans les coulisses », « retour d'expérience »… ;
  3. pas de levée de fonds, de Bourse, de test produit ni de tutoriel.
Une histoire publiée par le fournisseur lui-même est gardée mais signalée : à recouper avec la presse.
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from .actualites import ENTETES, _plat
from .tendances import lire_flux
from .veille_mercato import HORS_SUJET, _flux as flux_mercato, fournisseurs_cites

YOUTUBE_FLUX = "https://www.youtube.com/feeds/videos.xml?channel_id={id}"
YOUTUBE_CHAINE = "https://www.youtube.com/{handle}"

IA = (r"\b(ia|ai|intelligence artificielle|artificial intelligence|llms?|genai|gen ai|agentic|chatgpt|copilot|claude|gemini|"
      r"mistral|machine learning|agents? (ia|ai|intelligents?|d.ia)|ai agents?|modeles? (d.ia|de langage)|language models?)\b")
# Une journée, ou l'intérieur d'une entreprise : le cœur de la série.
IMMERSION = (r"\b24 ?h(ours|eures)?\b|\ba day (in the life|at|inside|with)\b|\bday in the life\b|\binside\b|\bbehind the scenes\b|"
             r"\bcoulisses\b|\bimmersion\b|\bune journee (chez|avec|dans|a)\b|\bdans les murs\b|\bfly on the wall\b")
# Une entreprise raconte comment elle fait (souvent en conférence).
RECIT = (r"\bhow (\w+ ){1,4}(uses?|used|built|builds|cut|cuts|scaled|scales|runs?|ran|moved|deployed|deploys|replaced|ships?|shipped|automated|went)\b|"
         r"\bhow we\b|\bour journey\b|\blessons (learned|from)\b|\bcase study\b|\bcustomer story\b|\bin production\b|"
         r"\bcomment (\w+ ){1,4}(utilise|a construit|a deploye|deploie|a divise|a remplace|automatise|a automatise)\b|"
         r"\bretour d.experience\b|\brex\b|\bon a passe\b")
# Sur une chaîne de conférences : « Revolut: … », « Building agents at Shopify », « Stripe's journey… » (titre avec majuscules).
CONFERENCE = r"^[A-Z][\w&.-]+( [A-Z][\w&.-]+)?: |\b(at|chez) (?!Scale\b|Work\b|Home\b)[A-Z][\w&.-]+|\b[A-Z][\w&.-]+'s (journey|story|path|approach|playbook)\b"
TUTO = r"\btutorial\b|\bwebinar\b|\bkeynote\b|\bpodcast\b|\bep(isode)?\.? ?\d+\b|\bshorts?\b|\bteaser\b|\btrailer\b|\blive ?stream\b"


def est_video(url: str) -> bool:
    return bool(re.search(r"(youtube\.com/watch|youtu\.be/|vimeo\.com/\d)", url or ""))


def analyser(article: dict, chaine_ia: bool = False, fournisseur_du_flux: str | None = None,
             surveiller: list[str] | None = None) -> dict | None:
    """Un article ou une vidéo → un candidat pour « 24 h chez… » (ou None).
    surveiller : des entreprises dont on attend une vidéo (config serie_24h.surveiller) : tout ce qui les cite remonte."""
    brut = article.get("titre") or ""
    titre = _plat(brut)
    texte = _plat(f"{brut} {article.get('resume') or ''}")
    if not titre or re.search(HORS_SUJET, titre) or re.search(TUTO, titre):
        return None
    suivie = next((n for n in surveiller or [] if re.search(rf"\b{re.escape(_plat(n))}\b", texte)), None)
    if not suivie and not chaine_ia and not re.search(IA, texte) and not fournisseurs_cites(texte):
        return None
    video = est_video(article.get("url") or "")
    immersion, recit = re.search(IMMERSION, titre), re.search(RECIT, titre)
    conference = video and re.search(CONFERENCE, brut)
    if not (immersion or recit or conference or suivie):
        return None
    alertes = []
    if suivie:
        alertes.append(f"🔔 Cite {suivie}, une entreprise que vous suivez pour la série.")
    if fournisseur_du_flux:
        alertes.append(f"Raconté par {fournisseur_du_flux}, le fournisseur lui-même : à recouper avec la presse ou l'entreprise.")
    if not video:
        alertes.append("Pas une vidéo : un reportage écrit, à lire en entier avant de choisir.")
    return {"media": article.get("media"), "titre": article.get("titre"), "url": article.get("url"),
            "date": article.get("date"), "resume": article.get("resume"), "langue": article.get("langue"),
            "video": video, "type": "une journée" if immersion else "récit d'entreprise", "suivie": suivie,
            "score": (2 if video else 0) + (2 if immersion else 0) + (1 if recit or conference else 0) + (3 if suivie else 0)
                     - (1 if fournisseur_du_flux else 0),
            "alertes": alertes}


def identifiant_chaine(client, handle: str) -> str | None:
    """@aiDotEngineer → UCxxxxxxxxxxxxxxxxxxxxxx (lu dans la page de la chaîne)."""
    try:
        r = client.get(YOUTUBE_CHAINE.format(handle=handle if handle.startswith("@") else "@" + handle),
                       headers={**ENTETES, "Accept-Language": "fr-FR,fr;q=0.9", "Cookie": "CONSENT=YES+1"},
                       timeout=20, follow_redirects=True)
        r.raise_for_status()
    except httpx.HTTPError:
        return None
    m = (re.search(r'<link rel="canonical" href="https://www\.youtube\.com/channel/(UC[\w-]{22})"', r.text)
         or re.search(r'"(?:externalId|channelId)":"(UC[\w-]{22})"', r.text))
    return m.group(1) if m else None


def _flux(conf: dict, client, connus: dict) -> tuple[list[dict], dict, dict]:
    """Les chaînes YouTube (identifiants retrouvés au besoin), puis les flux du mercato, du Détour et de la presse."""
    s = conf.get("serie_24h") or {}
    flux, etats, ids = [], {}, dict(connus)
    for c in s.get("chaines") or []:
        cid = c.get("channel_id") or ids.get(c.get("handle"))
        if not cid and c.get("handle"):
            cid = identifiant_chaine(client, c["handle"])
            if cid:
                ids[c["handle"]] = cid
        if not cid:
            etats[c.get("nom") or c.get("handle")] = "erreur (chaîne introuvable : vérifier son nom en @)"
            continue
        flux.append({"nom": c.get("nom") or c["handle"], "url": YOUTUBE_FLUX.format(id=cid),
                     "langue": c.get("langue", "anglais"), "tout": True, "ia": bool(c.get("ia"))})
    if s.get("aussi_mercato", True):
        vus = {f["url"] for f in flux}
        flux += [f for f in flux_mercato(conf) if f["url"] not in vus]
    return flux, etats, ids


def deja_dans_la_serie(racine: Path) -> set:
    """Les adresses déjà citées par IRIS (épisodes publiés dans iris/main.js, articles de publies.json)."""
    urls = set()
    for f in ("iris/main.js", "iris/publies.json"):
        try:
            urls |= set(re.findall(r'https?://[^"\'\s)]+', (racine / f).read_text(encoding="utf-8")))
        except OSError:
            pass
    return urls


def veiller(conf: dict, racine: Path, client: httpx.Client | None = None, maintenant: datetime | None = None) -> dict:
    """Lit les chaînes et les flux, garde les candidats, écrit public/serie-24h-candidats.json."""
    maintenant = maintenant or datetime.now(timezone.utc)
    s = conf.get("serie_24h") or {}
    chemin = racine / "public" / "serie-24h-candidats.json"
    try:
        avant = json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        avant = {}
    propre = client is None
    client = client or httpx.Client(timeout=30, follow_redirects=True, headers=ENTETES)
    try:
        flux, etats_chaines, ids = _flux(conf, client, avant.get("chaines") or {})
        articles, etats = lire_flux(client, flux, maintenant - timedelta(days=s.get("jours", 14)))
    finally:
        if propre:
            client.close()
    etats = {**etats_chaines, **etats}
    ia_de = {f["nom"]: f.get("ia") for f in flux}
    blog_de = {f["nom"]: f.get("fournisseur") for f in flux if f.get("fournisseur")}
    deja = deja_dans_la_serie(racine)
    premiere_vue = {c["url"]: c.get("vu_le") for c in avant.get("candidats") or []}
    candidats, titres = [], set()
    for a in articles:
        if a.get("url") in deja:
            continue
        c = analyser(a, bool(ia_de.get(a.get("media"))), blog_de.get(a.get("media")), s.get("surveiller"))
        if not c or _plat(c["titre"]) in titres:
            continue
        titres.add(_plat(c["titre"]))
        c["nouveau"] = bool(avant) and c["url"] not in premiere_vue
        c["vu_le"] = premiere_vue.get(c["url"]) or maintenant.isoformat(timespec="minutes")
        candidats.append(c)
    candidats.sort(key=lambda c: (c["score"], c.get("date") or ""), reverse=True)
    sortie = {"genere_le": maintenant.isoformat(timespec="seconds"), "chaines": ids, "flux": etats,
              "noms_chaines": [c.get("nom") or c.get("handle") for c in s.get("chaines") or []],
              "candidats": candidats[: s.get("max", 8)]}
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    return sortie


def lignes_markdown(candidats: list[dict]) -> list[str]:
    l = []
    for c in candidats:
        quoi = ("🎬 vidéo" if c.get("video") else "📰 reportage") + f" · {c['type']}"
        lang = " (en anglais)" if c.get("langue") == "anglais" else ""
        l.append(f"- {'🔔 ' if c.get('suivie') else ''}{'🆕 ' if c.get('nouveau') else ''}{(c.get('date') or '')[:10]} · **{c['media']}** · {quoi} : "
                 f"[{c['titre']}]({c['url']}){lang}")
        for a in c.get("alertes") or []:
            l.append(f"  ⚠ {a}")
    return l


def flux_en_panne(s: dict) -> list[str]:
    """Les chaînes YouTube injoignables ou introuvables (à corriger dans config/redaction.yaml)."""
    noms = set(s.get("noms_chaines") or [])
    return [f"{k} ({v})" for k, v in (s.get("flux") or {}).items() if k in noms and not str(v).startswith("ok")]
