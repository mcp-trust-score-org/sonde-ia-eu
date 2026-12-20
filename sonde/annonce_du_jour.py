"""L'annonce du jour : quand un fournisseur d'IA impose quelque chose à ses clients, À la une le jour même.

Le 18 décembre 2026, Anthropic annonce que Claude refusera certains travaux. IRIS ne l'a publié que le 20 :
l'annonce dormait dans « À suivre » et son titre ne contenait aucun mot guetté. Ce module, appelé à chaque passage
de la veille (python -m sonde veille-mercato) :

1. lit les pages d'annonces des fournisseurs (config `annonce_du_jour.pages`) et leurs blogs déjà suivis, et ouvre
   chaque NOUVELLE annonce : le titre ne suffit pas (« Expanding our safeguards on AI research ») ;
2. si l'annonce change un usage, un prix, un arrêt ou les données, fait écrire un brouillon d'À la une, ajouté
   aux brouillons du jour, sans attendre ceux de 4 h 41.

Jamais un lancement de produit. Rien n'est publié : la rédaction est prévenue, relit et lance « Publier un brouillon ».
"""
from __future__ import annotations

import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from .actualites import ENTETES, _plat
from .veille_fournisseurs import LANCEMENT, USAGES, _motifs_fournisseurs, etiquette_de, hors_charte

# Dans le texte d'une annonce (pas son titre), seulement des tournures nettes : « we will block… », « ne pourront plus… ».
USAGES_TEXTE = (r"\bwill (now |also |no longer )?(block|restrict|prohibit|refuse|allow|be (blocked|restricted|prohibited))\b|"
                r"\bwill no longer (be )?(available|able|allowed|supported|support)\b|"
                r"\bno longer (allow|permit|offer)\w*|\bupdat\w* (to )?our (usage polic|terms|supported (countries|regions))\w*|"
                r"\bne (sera|seront|pourra|pourrez|pourront) plus\b|\bnous (bloqu|limit|interdi|restreign)\w+")
AUTORISE = re.compile(r"\bwill (now |also )?allow\b")     # « will allow » n'est pas une limite
ETIQUETTES_UNE = ("usages", "fin", "prix", "donnees")


def etiquette_annonce(titre: str, texte: str | None) -> str | None:
    """Ce que l'annonce officielle change pour les clients, ou None (lancement, recherche, vie de l'entreprise…)."""
    t = _plat(titre)
    if re.search(LANCEMENT, t):
        return None
    e = etiquette_de(titre)
    if e in ("fin", "prix", "donnees"):
        return e
    corps = AUTORISE.sub(" ", re.sub(r"\s+", " ", _plat(texte or "")))
    return "usages" if re.search(USAGES, t) or re.search(USAGES_TEXTE, corps) else None


def annonces_officielles(client, conf: dict, articles: list[dict], vus_avant: dict, maintenant: datetime) -> tuple[list, dict, dict]:
    """(candidats, adresses déjà vues par source, état de chaque page). Au premier passage d'une source, on note ce qui
    est en ligne sans rien signaler."""
    from .redaction import lire_article
    from .tendances import lire_pages_articles
    a = conf.get("annonce_du_jour") or {}
    lecture, etats, vus = conf.get("lecture") or {}, {}, dict(vus_avant or {})
    blogs = {f["nom"]: f["fournisseur"] for f in (conf.get("mercato_veille") or {}).get("flux") or [] if f.get("fournisseur")}
    sources = []
    for p in a.get("pages") or []:
        try:
            lus = lire_pages_articles(client, [p], {}, maintenant)
            etats[f"{p['nom']} · annonces"] = "ok" if lus else "page vide pour un robot"
        except httpx.HTTPError as e:
            lus = []
            etats[f"{p['nom']} · annonces"] = f"injoignable ({type(e).__name__})"
        sources.append((p["nom"], p.get("fournisseur") or p["nom"], lus))
    for nom, fournisseur in blogs.items():
        sources.append((f"{nom} (blog)", fournisseur, [x for x in articles if x.get("media") == nom]))
    candidats, reste = [], a.get("max_lectures", 8)
    for cle, fournisseur, lus in sources:
        if not lus:
            continue
        avant = vus.get(cle)
        connus = set(avant or [])
        neufs = [x for x in lus if x.get("url") and x["url"] not in connus]
        if avant is None:
            vus[cle] = [x["url"] for x in neufs][:400]
            continue
        traites = []
        for x in neufs:
            if reste <= 0:
                break                              # le reste attend le passage suivant (pas noté comme vu)
            reste -= 1
            traites.append(x["url"])
            if hors_charte(x):
                continue
            page = lire_article(client, x["url"], lecture)
            e = etiquette_annonce(x["titre"], page.get("texte") or x.get("resume"))
            if e:
                candidats.append({"source": "annonce officielle", "media": x.get("media") or fournisseur, "titre": x["titre"],
                                  "url": x["url"], "date": x.get("date") or maintenant.isoformat(timespec="minutes"),
                                  "langue": x.get("langue"), "etiquette": e, "fournisseurs": [fournisseur],
                                  "score": 5, "alertes": []})
        vus[cle] = (traites + list(avant))[:400]
    return candidats, vus, etats


def _date(t) -> datetime | None:
    try:
        d = datetime.fromisoformat(str(t).replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _cite(titre: str, fournisseurs: list[str]) -> bool:
    motifs = _motifs_fournisseurs()
    t = _plat(re.sub(r"<[^>]+>", " ", titre or ""))
    return any(re.search(motifs.get(f) or re.escape(_plat(f)), t, re.I) for f in fournisseurs)


def choisir(candidats: list[dict], publies: dict, deja: set, maintenant: datetime) -> dict | None:
    """L'annonce qui mérite un brouillon maintenant : nouvelle, ni rumeur, ni déjà traitée. L'annonce officielle d'abord."""
    en_ligne = json.dumps(publies, ensure_ascii=False)
    depuis = (maintenant - timedelta(days=4)).strftime("%Y-%m-%d")
    unes = [x.get("title") or "" for x in publies.get("une") or [] if str(x.get("date") or "") >= depuis]
    recents = {x.split("|")[0] for x in deja if "|" in x and x.split("|")[1] >= depuis}
    bons = []
    for c in candidats:
        if not c.get("nouveau") or c.get("deja") or c.get("alertes") or c["etiquette"] not in ETIQUETTES_UNE:
            continue
        if c["url"] in deja or c["url"] in en_ligne:
            continue
        if c["source"] == "presse":
            # La presse ne suffit seule que pour un usage limité, le jour même, et si IRIS n'a pas déjà l'histoire.
            d = _date(c.get("date"))
            if c["etiquette"] != "usages" or not d or maintenant - d > timedelta(hours=24):
                continue
            if any(_cite(t, c["fournisseurs"]) for t in unes) or recents & set(c["fournisseurs"]):
                continue
        elif c["source"] != "annonce officielle":
            continue                                    # une ligne changée sur une page technique : à lire à la main
        bons.append(c)
    return max(bons, key=lambda c: (c["source"] == "annonce officielle", c["etiquette"] == "usages", c["score"])) if bons else None


def _sources(c: dict, articles: list[dict], maintenant: datetime) -> list[dict]:
    """L'annonce, puis deux articles de presse récents de médias différents sur le même fournisseur et le même changement."""
    sortie, medias = [{"media": c["media"], "titre": c["titre"], "url": c["url"]}], {c["media"]}
    for a in sorted(articles, key=lambda x: x.get("date") or "", reverse=True):
        d = _date(a.get("date"))
        if (not d or maintenant - d > timedelta(hours=48) or a.get("media") in medias or a.get("url") == c["url"]
                or hors_charte(a) or etiquette_de(a.get("titre") or "") != c["etiquette"] or not _cite(a.get("titre"), c["fournisseurs"])):
            continue
        medias.add(a.get("media"))
        sortie.append({k: a.get(k) for k in ("media", "titre", "url")})
        if len(sortie) == 3:
            break
    return sortie


CONSIGNE = (
    "Nous sommes le {jour}.\n"
    "Rubrique : À la une (édition entreprises). Format : À chaud. Un fournisseur d'IA vient d'annoncer un changement.\n"
    "D'abord, vérifie dans les textes de la fiche que ce changement S'IMPOSE à ses clients (un usage bloqué ou limité, un "
    "prix, un arrêt, le sort des données). Si c'est un lancement de produit, une étude, un partenariat, une prise de "
    "position politique, ou si ce n'est pas clair, réponds seulement {{\"aucun\": true, \"raison\": \"…\"}}.\n"
    "Sinon, écris l'article. Ce que le fournisseur dit est présenté comme ce qu'il dit, pas comme un fait. Donne les "
    "critiques si la fiche en contient. Dis à partir de quand, pour qui, et ce qui ne change pas ; ce que les textes ne "
    "disent pas va dans « a_verifier ». Ne parle d'aucune mesure de la sonde. Titre factuel, sans « vous », en deux "
    "phrases courtes (90 caractères au plus). Étape 3 : « La dépendance révélée ».")


def preparer(conf: dict, racine: Path, candidats: list[dict], articles: list[dict], client=None, env: dict | None = None,
             maintenant: datetime | None = None, attendre=None) -> dict | None:
    """Écrit le brouillon du jour s'il y a lieu. Renvoie {"numero", "titre", "fournisseur", "redige"} ou None."""
    from . import redaction as r
    from .coherence import titres_en_ligne
    from .themes import image_du_theme, theme_de
    a = conf.get("annonce_du_jour") or {}
    if not a.get("actif", False):
        return None
    maintenant = maintenant or datetime.now(timezone.utc)
    jour = maintenant.astimezone(r.PARIS)
    chemin_deja = racine / "redaction" / "deja-proposes.json"
    deja = r._lire(chemin_deja, {})
    c = choisir(candidats, r._lire(racine / "iris" / "publies.json", {}), set(deja.get("annonces") or []), maintenant)
    if not c:
        return None
    date = jour.date().isoformat()
    chemin = racine / "redaction" / "propositions" / f"{date}.json"
    s = r._lire(chemin, None) or {"date": date, "genere_le": maintenant.isoformat(timespec="seconds"),
                                  "statut": "annonce_seule", "propositions": []}
    if sum(1 for p in s["propositions"] if p.get("origine") == "jour_meme") >= a.get("max_par_jour", 2):
        return None
    propre = client is None
    client = client or httpx.Client(timeout=90, follow_redirects=True, headers=ENTETES)
    try:
        lus = r._lire_sources(client, _sources(c, articles, maintenant), conf.get("lecture") or {})
        fiche = {"fournisseur": c["fournisseurs"][0], "ce_qui_change": c["etiquette"], "articles_de_presse": lus,
                 "mesures_de_la_sonde": "Sans objet : ce sujet ne vient pas d'une panne. N'invente aucune mesure de la sonde."}
        redacteur = None
        if lus and lus[0].get("etat") == "lu":          # jamais d'article écrit sur un simple titre
            charte = (racine / "redaction" / "CHARTE.md").read_text(encoding="utf-8")
            redacteur = r.Redacteur({**(conf.get("redacteur") or {}), "budget_s": a.get("budget_s", 420)}, charte, client,
                                    env if env is not None else os.environ, attendre)
            art, auteur, alertes = r._brouillon(redacteur, CONSIGNE.format(jour=r.date_en_toutes_lettres(jour)), fiche, "une",
                                                "a_chaud", contexte={"date": jour.date(), "en_ligne": titres_en_ligne(racine, "une")})
        else:
            art, auteur, alertes = {}, "fiche", ["L'annonce n'a pas pu être lue par le robot : à ouvrir et à rédiger à la main."]
    finally:
        if propre:
            client.close()
    deja["annonces"] = ((deja.get("annonces") or []) + [c["url"], f"{c['fournisseurs'][0]}|{date}"])[-500:]
    ecarte = bool(art.get("aucun"))
    if not ecarte:
        if art:
            alertes += r._alertes_lecture(lus, art)
        theme = theme_de(art.get("tag"), art.get("title"), art.get("chapo"), "IA")
        s["propositions"].append({
            "rubrique": "une", "format": "a_chaud", "origine": "jour_meme", "tag_interne": "Non mesuré", "auteur": auteur,
            "theme": theme, "image": f"assets/photos/{image_du_theme(theme)}", "article": art, "fiche": fiche,
            "alertes_charte": alertes})
        if redacteur:
            s["journal_redacteur"] = (s.get("journal_redacteur") or []) + redacteur.journal
        chemin.parent.mkdir(parents=True, exist_ok=True)
        texte = r.en_markdown(s)                        # avant d'écrire : une erreur ici ne laisse pas un fichier sans l'autre
        chemin.write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
        chemin.with_suffix(".md").write_text(texte, encoding="utf-8")
    chemin_deja.write_text(json.dumps(deja, ensure_ascii=False, indent=1), encoding="utf-8")
    if ecarte:
        print(f"  Annonce du jour : {c['titre']} · pas de brouillon ({art.get('raison', 'sans raison')})")
        return None
    return {"numero": sum(1 for p in s["propositions"] if p["rubrique"] == "une"), "fournisseur": c["fournisseurs"][0],
            "titre": re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", art.get("title") or c["titre"])).strip(), "redige": bool(art)}


def notification(b: dict, autre: dict | None = None) -> dict:
    """Le message pour le téléphone de la rédaction (jamais les lecteurs). Les candidats de la veille restent joints."""
    if b["redige"]:
        titre = f"À la une du jour : un brouillon sur {b['fournisseur']}"
        texte = f"{b['titre']} À relire, puis Publier un brouillon → À la une, numéro {b['numero']}."
    else:
        titre = f"{b['fournisseur']} : une annonce à traiter aujourd'hui"
        texte = f"{b['titre']} Le robot n'a pas pu écrire le brouillon : demandez-le à Claude."
    return {"action": "signaler", "titre": titre[:120], "texte": texte[:240], "url": "/pilotage.html",
            "elements": (autre or {}).get("elements") or []}
