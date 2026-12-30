"""Rédaction : les propositions d'articles du jour, selon redaction/CHARTE.md.

    python -m sonde rediger         # écrit redaction/propositions/AAAA-MM-JJ.md et .json

Chaque jour, selon le rythme de config/redaction.yaml :
  - À la une : le meilleur événement croisé avec les mesures de la sonde (un par jour),
    et le bilan de la semaine le lundi ;
  - Tous connectés : un sujet tiré des tendances (Wikipédia, presse grand public),
    retenu seulement s'il passe le test du « Et vous ? » ;
  - Le Détour : une sélection de liens vers les médias de référence ;
  - Et si… ? (Iris Plus) : le premier lundi du mois, un sujet pour réfléchir aux limites de la
    technologie (sonde/et_si.py, config/et-si.yaml).

Le rédacteur est un modèle d'IA (par défaut Mistral, clé déjà dans les secrets) qui reçoit
la charte en consigne et UNIQUEMENT les faits collectés. Sans clé, ou s'il échoue, GitHub écrit
une fiche (faits, sources, structure) à rédiger à la main.

Chaque brouillon passe les contrôles de la charte ; les écarts sont signalés, jamais corrigés
en silence. Rien n'est publié sur le site : tout part en relecture.
"""

from __future__ import annotations

import json
import os
import re
import time
import traceback
from html.parser import HTMLParser
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import httpx

from .coherence import hors_ligne, preuve_trouvee, techno_non_sourcee, titres_en_ligne

PARIS = ZoneInfo("Europe/Paris")
NIVEAUX = {"confirme": 4, "probable": 3, "possible": 2, "non_concerne": 1}
TAGS_INTERNES = {"confirme": "Confirmé", "probable": "Probable", "possible": "Possible",
                 "non_concerne": "Aucune anomalie", "non_mesure": "Non mesuré"}
TYPES_EXTERIEURS = {"meteo", "energie", "reseau", "materiel", "refroidissement", "cyberattaque"}
CATEGORIE_PAR_TYPE = {"meteo": ("Météo", "meteo"), "energie": ("Énergie", "energie"), "reseau": ("Réseau", "reseau"),
                      "materiel": ("Infrastructure", "cloud"), "refroidissement": ("Infrastructure", "cloud"),
                      "cyberattaque": ("Cybersécurité", "cyberattaque"), "incident_fournisseur": ("IA", "ia"),
                      "incident_amont": ("Réseau", "reseau"), "logiciel": ("Logiciel", "logiciel")}
CHAMPS_ARTICLE = ("tag", "title", "chapo", "fait", "consequence", "lien")
from .dessous import CONSIGNE as DESSOUS_CONSIGNE, FORMAT as DESSOUS_FORMAT, controler as controler_dessous
from .concerne import CONSIGNE as CONCERNE_CONSIGNE, FORMAT as CONCERNE_FORMAT, controler as controler_concerne, en_clair as concerne_en_clair
# Le titre (choix du 22 décembre 2026) : une seule phrase accrocheuse, ce qui donne envie de cliquer d'abord.
TITRE_ACCROCHE = ("UNE seule phrase choc (75 caractères au plus), qui donne envie de cliquer : l'enjeu le plus fort d'abord (ce qui est menacé, qui gagne, qui perd, ce qui va changer pour les gens), avec un verbe fort, souvent une question ou un retournement, jamais un titre généraliste ni descriptif. Modèles : « Une loi à Washington <mark>menace la souveraineté</mark> européenne », « Washington <mark>en guerre</mark> contre la souveraineté européenne », « Panne d'électricité : les data centers <mark>débranchés en premier</mark> ? », « Après l'euro numérique, la BCE conseille de garder du <mark>cash sur soi</mark> ». Un seul <mark>…</mark>, pas de <br/>, pas de point d'exclamation ; fort, mais vrai : rien que l'article ne tienne pas")


# ---------------------------------------------------------------- utilitaires

def _lire(chemin: Path, defaut):
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return defaut


def _date(texte):
    if not texte:
        return None
    try:
        d = datetime.fromisoformat(str(texte).replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def _paris(d: datetime | None) -> str | None:
    """« vendredi 20 novembre, 7 h 53 » : l'heure de Paris, écrite comme dans un article."""
    if not d:
        return None
    jours = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
    mois = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre",
            "octobre", "novembre", "décembre"]
    p = d.astimezone(PARIS)
    return f"{jours[p.weekday()]} {p.day} {mois[p.month - 1]}, {p.hour} h {p.minute:02d}"


def _texte(article: dict) -> str:
    morceaux = [article.get("chapo") or ""]
    for champ in ("fait", "consequence", "lien"):
        morceaux += article.get(champ) or []
    return " ".join(morceaux)


# ---------------------------------------------------------------- lecture des articles

class _Extracteur(HTMLParser):
    """Garde le texte des paragraphes d'une page, sans menus, pieds de page ni scripts."""
    IGNORES = {"script", "style", "nav", "footer", "aside", "header", "form", "noscript", "figure"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.pile, self.dans_p, self.dans_article = [], 0, 0
        self.p_article, self.p_tous, self.courant = [], [], []

    def handle_starttag(self, tag, attrs):
        if tag in ("br", "img", "meta", "link", "hr", "input"):
            return
        self.pile.append(tag)
        if tag == "article":
            self.dans_article += 1
        if tag == "p":
            self.dans_p += 1
            self.courant = []

    def handle_endtag(self, tag):
        if tag not in self.pile:
            return
        while self.pile:
            t = self.pile.pop()
            if t == "article":
                self.dans_article -= 1
            if t == "p" and self.dans_p:
                self.dans_p -= 1
                texte = re.sub(r"\s+", " ", "".join(self.courant)).strip()
                if len(texte) >= 60:
                    (self.p_article if self.dans_article else self.p_tous).append(texte)
            if t == tag:
                break

    def handle_data(self, data):
        if self.dans_p and not any(t in self.IGNORES for t in self.pile):
            self.courant.append(data)


def lire_article(client, url: str, conf: dict) -> dict:
    """Le texte d'un article de presse, pour que le rédacteur en tire les faits (jamais pour le recopier)."""
    if not url:
        return {"url": url, "etat": "pas de lien"}
    try:
        r = client.get(url, timeout=conf.get("delai_s", 15), follow_redirects=True,
                       headers={"User-Agent": conf.get("agent", "Mozilla/5.0 (compatible; IrisRedaction/1.0)")})
    except httpx.HTTPError as e:
        return {"url": url, "etat": f"injoignable ({type(e).__name__})"}
    if r.status_code != 200:
        return {"url": url, "etat": f"illisible (HTTP {r.status_code})"}
    if "html" not in r.headers.get("content-type", "html"):
        return {"url": url, "etat": "pas une page web"}
    ex = _Extracteur()
    try:
        ex.feed(r.text)
    except Exception:   # page mal formée : on garde ce qui a été lu
        pass
    titre = titre_de_page(r.text)
    paragraphes = ex.p_article or ex.p_tous
    texte = "\n".join(paragraphes)[: conf.get("max_caracteres", 6000)]
    if len(texte) < conf.get("min_caracteres", 400):
        return {"url": url, "etat": "texte trop court (article payant ou page protégée ?)", "texte": texte or None,
                "titre": titre}
    return {"url": url, "etat": "lu", "texte": texte, "titre": titre}


def titre_de_page(html: str) -> str | None:
    """Le titre d'une page web (balise og:title, sinon <title>), sans le nom du site collé à la fin."""
    import html as _html
    m = (re.search(r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)', html or "", re.I)
         or re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:title', html or "", re.I)
         or re.search(r"<title[^>]*>(.*?)</title>", html or "", re.I | re.S))
    if not m:
        return None
    t = re.sub(r"\s+", " ", _html.unescape(m.group(1))).strip()
    t = re.sub(r"\s+[|–—-]\s+[^|–—-]{2,40}$", "", t)   # « Titre – Nom du média » → « Titre »
    return t or None


def _mots(texte: str) -> list[str]:
    import unicodedata
    t = unicodedata.normalize("NFKD", texte or "").lower()
    return re.findall(r"[a-z0-9]+", "".join(c for c in t if not unicodedata.combining(c)))


def passages_recopies(article: dict, textes: list[str], n: int = 12) -> list[str]:
    """Suites de n mots identiques entre le brouillon et les articles lus : signe d'un passage recopié."""
    sources = set()
    for t in textes:
        m = _mots(t)
        sources |= {" ".join(m[i:i + n]) for i in range(len(m) - n + 1)}
    if not sources:
        return []
    m = _mots(_texte(article) + " " + " ".join(article.get("reflexes") or []))
    trouves, i = [], 0
    while i <= len(m) - n:
        g = " ".join(m[i:i + n])
        if g in sources:
            trouves.append(g)
            i += n
        else:
            i += 1
    return trouves


def placer_hors_panne(propositions: list, p: dict) -> None:
    """Le sujet hors panne passe en n° 1 de À la une si la sonde n'a rien de mesuré à raconter (aucune anomalie,
    ou rien du tout) et s'il est écrit ; sinon il vient après le sujet de la sonde."""
    une = [i for i, x in enumerate(propositions) if x.get("rubrique") == "une"]
    fort = bool(une) and propositions[une[0]].get("tag_interne") in ("Confirmé", "Probable", "Possible")
    if p.get("article") and not fort:
        propositions.insert(une[0] if une else 0, p)
    else:
        propositions.append(p)


# Le choix du sujet du jour hors panne : une fiche courte, pour tenir dans la limite de Groq (8 000 jetons par
# minute en offre gratuite). Les 10 et 11 décembre 2026, la fiche entière (8 sujets, tous leurs articles et résumés)
# dépassait cette limite (erreur 413) et aucun brouillon n'était écrit.
def fiche_du_choix(sujets: list[dict], titres_une: list[str], n: int = 6, par_sujet: int = 3, resume: int = 140) -> dict:
    import html as _html
    court = []
    for s_ in sujets[:n]:
        arts = []
        for a in s_.get("articles", [])[:par_sujet]:
            r = re.sub(r"\s*\[(…|&#8230;|\.\.\.)\]\s*$", "", _html.unescape(str(a.get("resume") or ""))).strip()
            arts.append({"media": a.get("media"), "titre": _html.unescape(str(a.get("titre") or ""))[:160], "url": a.get("url"),
                         **({"resume": r[:resume] + ("…" if len(r) > resume else "")} if r else {})})
        court.append({"nom": s_.get("nom"), "medias": sorted(s_.get("medias") or [])[:8], "articles": arts})
    return {"sujets_repris_par_la_presse": court, "deja_en_ligne": [t[:120] for t in titres_une[:10]]}


def consigne_du_choix(aujourd_hui: str) -> str:
    return (
        f"Nous sommes le {aujourd_hui}. Rubrique : À la une (édition entreprises), sujet du jour HORS PANNE. "
        "La fiche liste les sujets technologiques les plus repris par la presse ces dernières heures. Choisis LE sujet "
        "qui révèle le mieux une dépendance à la technologie, des gens ou des entreprises : un service dont on ne "
        "pourra plus se passer, l'accès à nos données, des règles qui changent, un fournisseur qui devient "
        "incontournable. Un lancement de produit n'est retenu que s'il change cette dépendance. Écarte la vie "
        "privée, les affaires judiciaires ou politiques qui visent une personne nommée, la politique, la Bourse, "
        "les faits divers, et tout sujet de la liste « deja_en_ligne ». Mieux vaut aucun sujet qu'un sujet hors charte. "
        "Réponds : {\"sujet\": \"…\", \"dependance\": \"la dépendance révélée, en une phrase\", "
        "\"urls\": [\"3 liens d'articles de la fiche sur CE sujet, de médias différents si possible\"]} "
        "ou {\"aucun\": true, \"raison\": \"…\"}.")


def _sujet_hors_panne(redacteur, client, tend, deja, jour, maintenant, images, lecture, en_ligne, conf_sujet,
                      mots_tech) -> dict | None:
    """À la une, hors panne : le sujet tech le plus repris par la presse (sonde/sujet_du_jour.py), choisi puis écrit
    par le rédacteur. None s'il n'y a aucun sujet assez repris ; une fiche à la main si le rédacteur ne répond pas."""
    from .sujet_du_jour import candidats
    # Ce qui est déjà en une ces 7 derniers jours (l'identifiant commence par la date : 20261209-…). Au-delà, un
    # nouveau chapitre d'une même histoire peut revenir.
    depuis = (jour.date() - timedelta(days=7)).strftime("%Y%m%d")
    titres_une = [x["titre"] for x in en_ligne or [] if not re.match(r"\d{8}-", x.get("id") or "") or x["id"][:8] >= depuis]
    sujets = candidats(tend, maintenant, deja.get("sujet_du_jour", set()), titres_une, mots_tech,
                       heures=conf_sujet.get("heures", 36), min_medias=conf_sujet.get("min_medias", 3))
    if not sujets:
        return None
    fiche = {"sujets_repris_par_la_presse": sujets, "deja_en_ligne": titres_une[:15]}
    fiche_choix = fiche_du_choix(sujets, titres_une)   # la version courte, envoyée au rédacteur pour choisir
    base = {"rubrique": "une", "format": "a_chaud", "origine": "hors_panne", "tag_interne": "Non mesuré"}
    if not redacteur.actif:
        return {**base, "auteur": "fiche", "article": {}, "fiche": fiche,
                "alertes_charte": ["Sujet du jour hors panne : pas de rédacteur configuré, choisir un sujet dans la fiche."]}
    aujourd_hui = date_en_toutes_lettres(jour)
    # 1) Choisir
    try:
        choix = redacteur.ecrire(consigne_du_choix(aujourd_hui), fiche_choix, "choix_une")
    except RuntimeError as e:
        return {**base, "auteur": "fiche", "article": {}, "fiche": fiche,
                "alertes_charte": [f"Sujet du jour hors panne : le rédacteur n'a pas répondu ({e}), choisir dans la fiche."]}
    if choix.get("aucun"):
        return {**base, "auteur": redacteur.modele, "article": {}, "fiche": fiche,
                "alertes_charte": [f"Sujet du jour hors panne : aucun sujet retenu ({choix.get('raison', 'sans raison')})."]}
    connus = {a["url"]: a for s_ in sujets for a in s_["articles"]}
    urls = [u for u in choix.get("urls") or [] if u in connus]   # jamais un lien inventé
    alertes = []
    if len({connus[u].get("media") for u in urls}) < 2:
        alertes.append("Sujet du jour hors panne : moins de deux médias différents parmi les sources choisies.")
    # 2) Lire
    lus = _lire_sources(client, [connus[u] for u in urls], lecture) if lecture.get("actif", True) else \
        [{**connus[u], "etat": "lecture désactivée"} for u in urls]
    fiche_sujet = {"sujet": choix.get("sujet"), "dependance": choix.get("dependance"), "articles_de_presse": lus,
                   "mesures_de_la_sonde": "Sans objet : ce sujet ne vient pas d'une panne. N'invente aucune mesure de la sonde."}
    # 3) Écrire
    art, auteur, alertes_art = _brouillon(redacteur, (
        f"Nous sommes le {aujourd_hui}. Si l'événement a déjà eu lieu, dis-le au passé.\n"
        "Rubrique : À la une (édition entreprises). Format : À chaud. Ce sujet vient de la presse, pas de notre sonde : "
        "ne parle d'aucune mesure. Écris l'article à partir des articles de presse de la fiche, reformulés avec tes mots, "
        "et cite-les en sources. Quand deux articles se contredisent, attribue chaque version à son média. Titre "
        "sans « vous » : " + TITRE_ACCROCHE + ". "
        "Étape 3 : « La dépendance révélée »."), fiche_sujet, "une", "a_chaud",
        contexte={"date": jour.date(), "en_ligne": en_ligne})
    alertes += alertes_art
    if art:
        alertes += _alertes_lecture(lus, art)
    if not urls:
        alertes.append("Le rédacteur n'a indiqué aucun article de la fiche : sujet sans source vérifiable.")
    if choix.get("sujet"):
        deja.setdefault("sujet_du_jour", set()).update(
            f"{n['nom']}|{jour.date().isoformat()}" for n in sujets if any(a["url"] in urls for a in n["articles"]))
    from .themes import image_du_theme, theme_de
    theme = theme_de(art.get("tag"), art.get("title"), art.get("chapo"), choix.get("sujet"))
    return {**base, "auteur": auteur, "theme": theme, "image": f"assets/photos/{image_du_theme(theme)}",
            "article": art, "fiche": {**fiche_sujet, "sujets": fiche}, "alertes_charte": alertes}


def _lire_sources(client, sources: list[dict], conf: dict) -> list[dict]:
    lus = []
    for src in sources[: conf.get("max_articles", 3)]:
        a = lire_article(client, src.get("url"), conf)
        lus.append({**{k: v for k, v in src.items() if k in ("titre", "label", "media", "url")}, **a})
    return lus


def _alertes_lecture(lus: list[dict], article: dict) -> list[str]:
    alertes = [f"Article non lu ({a['etat']}) : {a.get('url')} — vérifier à la main ce qui en vient."
               for a in lus if a.get("etat") != "lu"]
    if lus and not [a for a in lus if a.get("etat") == "lu"]:
        alertes.append("Aucun article n'a pu être lu : le brouillon ne repose que sur des titres.")
    inventes = techno_non_sourcee(article, [a.get("texte") or "" for a in lus if a.get("etat") == "lu"])
    if inventes:
        alertes.append("Ligne éditoriale : lien technologique non sourcé. Le texte parle de « " + " », « ".join(inventes)
                       + " », mais aucun article lu n'en parle. Le lien avec la technologie doit venir des articles.")
    copies = passages_recopies(article, [a.get("texte") or "" for a in lus])
    if copies:
        alertes.append(f"{len(copies)} passage(s) recopié(s) d'un article (12 mots identiques ou plus) : à reformuler. "
                       f"Exemple : « {copies[0]} »")
    return alertes


# ---------------------------------------------------------------- contrôles de la charte

IMPACT_AFFIRME = re.compile(r"\b(touch[ée]s?|impact[ée]s?|affect[ée]s?|perturb[ée]s?|ralenti[es]?|en panne|hors service)\b", re.I)


def _sans_anomalie_mesuree(fiche: dict | None) -> bool:
    if not fiche or "mesures_de_la_sonde" not in fiche:
        return False
    m = fiche["mesures_de_la_sonde"]
    return isinstance(m, str) or not any(x.get("anomalies") for x in m)


PRONOM_SEUL = re.compile(r"^(il|elle|ils|elles|cela|ça|ce|cette|ces|celui|celle|ceux|lui|leur|eux)\b", re.I)


def controler_essentiel(mini: dict) -> list[str]:
    """Le résumé en trois lignes (« L'essentiel en 2 min », notifications) doit se lire seul et rester court."""
    alertes = []
    noms = {"fait": "Le fait", "consequence": "La conséquence", "dependance": "La dépendance"}
    if not (mini.get("fait") and mini.get("consequence")):
        return ["L'essentiel en 2 min : « le fait » et « la conséquence » sont obligatoires (une_mini)."]
    for cle, nom in noms.items():
        t = re.sub(r"<[^>]+>", "", mini.get(cle) or "").strip()
        if not t:
            continue
        if len(t) > 140:
            alertes.append(f"L'essentiel en 2 min : « {nom} » fait {len(t)} caractères, 140 au plus (une phrase).")
        if PRONOM_SEUL.match(t):
            alertes.append(f"L'essentiel en 2 min : « {nom} » commence par « {t.split()[0]} » : nommez qui ou quoi, la ligne doit se lire seule.")
    return alertes


def controler(article: dict, rubrique: str, fiche: dict | None = None, contexte: dict | None = None) -> list[str]:
    """Écarts à la charte (section 5). Signalés en relecture, jamais corrigés en silence.
    contexte : {"date": jour de rédaction, "en_ligne": ce qui est déjà sur le site dans la rubrique}."""
    from .coherence import doublon, titre_perime
    alertes = []
    contexte = contexte or {}
    if contexte.get("date") and article.get("title"):
        perime = titre_perime(article["title"], contexte["date"], contexte["date"])
        if perime:
            alertes.append(perime)
    if contexte.get("en_ligne") and article.get("title"):
        deja = doublon(article["title"], contexte["en_ligne"])
        if deja:
            alertes.append(deja)
    if rubrique == "une" and _sans_anomalie_mesuree(fiche):
        fournisseurs = [f for f in (fiche.get("fournisseurs_concernes") or []) if f]
        texte = re.sub(r"<[^>]+>", " ", " ".join([article.get("title") or ""] + [_texte(article)]))
        for phrase in re.split(r"(?<=[.!?])\s+", texte):
            if IMPACT_AFFIRME.search(phrase) and any(f.lower() in phrase.lower() for f in fournisseurs):
                alertes.append(f"Affirmation non soutenue par les mesures : la sonde n'a vu aucune anomalie, "
                               f"mais le texte dit qu'un fournisseur a été touché : « {phrase.strip()[:140]} »")
                break
    titre = article.get("title") or ""
    if titre.count("<mark>") != 1:
        alertes.append(f"Le titre doit avoir un seul élément surligné (<mark>) : il en a {titre.count('<mark>')}.")
    titre_plat = re.sub(r"<[^>]+>", " ", titre).lower()
    if rubrique == "une" and re.search(r"\b(vous|votre|vos)\b", titre_plat):
        alertes.append("À la une : le titre ne doit pas interpeller le lecteur (pas de « vous »).")
    if len(re.sub(r"\s+", " ", titre_plat).strip()) > 80:
        alertes.append("Titre long (plus de 80 caractères) : une seule phrase accrocheuse.")
    if re.search(r"<br\s*/?>", titre, re.I) or re.search(r"[.?…]\s+\S", re.sub(r"\s+", " ", titre_plat).strip()):
        alertes.append("Le titre doit tenir en une seule phrase accrocheuse (pas deux phrases, pas de <br/>).")
    corps = _texte(article)
    if "!" in titre + corps:
        alertes.append("Point d'exclamation : à retirer.")
    derniere = ((article.get("lien") or [""])[-1] or "").strip()
    if not derniere.endswith("?"):
        alertes.append("Le texte doit se terminer par une question au lecteur.")
    chiffres = re.findall(r"\d+(?:[.,]\d+)?", re.sub(r"\b(19|20)\d{2}\b", "", corps))
    if len(chiffres) > 3:
        alertes.append(f"Trop de chiffres dans le texte ({len(chiffres)}) : en garder 3 au plus, le détail va dans l'encadré Pro.")
    if not [s for s in article.get("sources") or [] if s.get("url")]:
        alertes.append("Aucune source avec un lien.")
    alertes += controler_essentiel(article.get("une_mini") or {})
    alertes += controler_dessous(article.get("dessous"))
    alertes += controler_concerne(article.get("concerne"))
    if rubrique == "tous_connectes":
        if len(article.get("reflexes") or []) != 3:
            alertes.append("Tous connectés : il faut exactement 3 bons réflexes.")
        if re.search(r"\bvos fournisseurs\b", corps.lower()):
            alertes.append("Tous connectés : ne pas parler de « vos fournisseurs ».")
    for champ in CHAMPS_ARTICLE:
        if not article.get(champ):
            alertes.append(f"Champ manquant : {champ}.")
    a_verifier = [x for x in article.get("a_verifier") or [] if str(x).strip()]
    if a_verifier:
        alertes.append(f"Le rédacteur signale {len(a_verifier)} point(s) à vérifier (liste en bas de la fiche) : "
                       "la publication est bloquée tant qu'ils restent, sauf avec « forcer ».")
    if "[À VÉRIFIER" in json.dumps(article, ensure_ascii=False).upper():
        alertes.append("Le brouillon contient des points [À VÉRIFIER] : à compléter avant publication.")
    return alertes


# ---------------------------------------------------------------- le rédacteur (modèle d'IA)

class Redacteur:
    """Appelle un modèle compatible OpenAI avec la charte en consigne.

    Plusieurs services sont essayés dans l'ordre de config/redaction.yaml (`services`) :
    ceux qui demandent une clé absente sont sautés ; si un modèle ne répond pas, on passe
    au suivant, puis au service suivant. Le premier qui répond est gardé pour la suite.
    """

    def __init__(self, conf: dict, charte: str, client: httpx.Client, env: dict, attendre=None):
        self.charte, self.client, self.attendre = charte, client, attendre or time.sleep
        self.conf = conf
        services = conf.get("services")
        if not services:   # ancien format : un service principal et un secours
            services = [{k: v for k, v in conf.items() if k in ("base_url", "cle_env", "modele", "modeles", "pause_s")}]
            if conf.get("secours"):
                services.append(conf["secours"])
        self.services = []
        for sv in services:
            cle = env.get(sv["cle_env"]) if sv.get("cle_env") else None
            if cle or sv.get("sans_cle"):
                modeles = list(sv.get("modeles") or [sv.get("modele", "mistral-medium-latest")])
                self.services.append({**sv, "cle": cle, "modeles": modeles, "appels": 0})
        self.essais = [(sv, m) for sv in self.services for m in sv["modeles"]]
        self.modele = self.essais[0][1] if self.essais else None
        self.journal = []                       # chaque appel : service, modèle, résultat (lisible dans le brouillon)
        self.budget_s = conf.get("budget_s", 600)
        self.debut = time.monotonic()
        self.horloge = time.monotonic

    @property
    def actif(self) -> bool:
        return bool(self.essais)

    def charte_pour(self, rubrique: str | None) -> str:
        """Les règles communes et la section de la rubrique : une consigne plus courte."""
        if not rubrique:
            return self.charte
        morceaux = re.split(r"(?m)^(?=## )", self.charte)
        if rubrique == "choix_une":
            # Choisir le sujet du jour (pas l'écrire) : la section À la une suffit ; les règles d'écriture viendront
            # avec la consigne de rédaction. Sans cela, la requête dépasse la limite de Groq.
            return "".join(m for m in morceaux if not m.startswith("## ") or m.startswith(("## 0.", "## 2.")))
        garde = {"une": "## 2.", "tous_connectes": "## 3.", "detour": "## 4.", "et_si": "## 6."}[rubrique]
        texte = "".join(m for m in morceaux if not m.startswith("## ") or m.startswith(("## 0.", "## 1.", "## 5.", garde)))
        if rubrique != "et_si":
            # « Les sujets qui font réfléchir » (mercato, marchés publics, panier) ne sert pas à écrire un article
            # du jour : ces pistes sont repérées par le code. Sans ce retrait, la consigne de Tous connectés
            # dépasse la limite de Groq (erreur 413 tous les jours depuis le 12 décembre 2026). Et si… la garde.
            texte = re.sub(r"(?ms)^### Les sujets qui font réfléchir\b.*?(?=^### |^## |\Z)", "", texte)
        return texte

    def ecrire(self, consigne: str, fiche: dict, rubrique: str | None = None) -> dict:
        """Essaie le modèle qui a répondu en dernier, puis les autres dans l'ordre ; garde celui qui répond."""
        erreurs = []
        ordre = sorted(self.essais, key=lambda e: e[1] != self.modele)
        for sv, modele in ordre:
            if self.horloge() - self.debut > self.budget_s:
                erreurs.append(f"temps écoulé ({self.budget_s // 60} min) : arrêt des essais pour aujourd'hui")
                break
            if sv.get("sature"):
                erreurs.append(f"{modele} : {sv.get('nom')} saturé, non réessayé")
                continue
            try:
                rep = self._ecrire(consigne, fiche, modele, sv, rubrique)
                self.modele = modele
                return rep
            except RuntimeError as e:
                erreurs.append(f"{modele} : {e}")
        raise RuntimeError(" ; ".join(erreurs)[:400])

    def _ecrire(self, consigne: str, fiche: dict, modele: str, sv: dict, rubrique: str | None = None) -> dict:
        systeme = (
            "Tu es rédacteur pour Iris, un média français. Tu écris en français, en respectant STRICTEMENT "
            "la charte ci-dessous.\n\nRègle absolue : tu n'utilises QUE les faits fournis dans la fiche. "
            "Tu n'inventes aucun fait, chiffre, date, citation, nom ou source. Tu n'écris JAMAIS qu'un fournisseur "
            "a été touché, impacté ou ralenti si la fiche ne contient pas d'anomalie mesurée : dis seulement qu'il "
            "dépend de l'acteur en cause, et que la sonde n'a rien vu ou n'a pas mesuré. "
            "Si une information te manque "
            "pour raconter l'histoire, écris « [À VÉRIFIER : ce qui manque] » à la place.\n"
            "Les heures de la fiche sont déjà en heure de Paris.\n"
            "Quand la fiche contient le texte d'articles de presse (« texte »), c'est ta source de faits : "
            "tu les reformules entièrement avec tes mots. Tu ne recopies jamais une phrase, ni une suite de plus "
            "de quelques mots ; une citation, si elle est indispensable, fait moins de 15 mots, entre guillemets, "
            "avec le nom du média. Un article marqué non lu ne t'apporte que son titre.\n"
            "Tu réponds uniquement par un objet JSON valide, sans texte autour.\n\n"
            "=== CHARTE ===\n" + self.charte_pour(rubrique)
        )
        if sv.get("max_caracteres_entree"):
            # Certains services gratuits limitent la taille d'une requête : on raccourcit les textes d'articles.
            fiche = alleger(fiche, sv["max_caracteres_entree"] - len(systeme) - len(consigne))
        corps = {"model": modele, "temperature": self.conf.get("temperature", 0.4),
                 "response_format": {"type": "json_object"},
                 "messages": [{"role": "system", "content": systeme},
                              {"role": "user", "content": consigne + "\n\n=== FICHE ===\n" + json.dumps(fiche, ensure_ascii=False, indent=1)}]}
        derniere = None
        refus = 0
        entetes = {**(sv.get("entetes") or {}), **({"Authorization": f"Bearer {sv['cle']}"} if sv.get("cle") else {})}

        def noter(resultat):
            self.journal.append({"service": sv.get("nom") or sv["base_url"], "modele": modele, "rubrique": rubrique,
                                 "resultat": resultat[:160]})
        for essai in range(self.conf.get("essais", 2)):
            if sv["appels"] and sv.get("pause_s"):
                self.attendre(sv["pause_s"])           # services gratuits : quelques requêtes par minute
            sv["appels"] += 1
            try:
                r = self.client.post(f"{sv['base_url'].rstrip('/')}/chat/completions", json=corps,
                                     headers=entetes, timeout=self.conf.get("delai_s", 90))
                if r.status_code == 429:
                    refus += 1
                    noter("HTTP 429 (trop de requêtes)")
                    if refus >= 2:
                        sv["sature"] = True               # inutile d'insister sur ce service aujourd'hui
                if r.status_code == 429 and essai + 1 < self.conf.get("essais", 2) and not sv.get("sature"):
                    # Trop de requêtes : on attend le délai demandé par le service (ou une minute), puis on réessaie.
                    try:
                        delai = float(r.headers.get("retry-after") or sv.get("attente_429_s", 65))
                    except ValueError:
                        delai = sv.get("attente_429_s", 65)
                    self.attendre(min(delai, 120))
                    derniere = "HTTP 429 (trop de requêtes)"
                    continue
                if r.status_code in (400, 422) and "response_format" in corps:
                    corps.pop("response_format")       # modèle qui ne connaît pas le mode JSON : on réessaie sans
                    derniere = f"HTTP {r.status_code}"
                    continue
                if r.status_code >= 400:
                    noter(f"HTTP {r.status_code} {r.text.strip()[:100]}")
                r.raise_for_status()
                try:
                    donnees = r.json()
                except ValueError:
                    detail = f"réponse illisible (HTTP {r.status_code}, {r.headers.get('content-type', '?')}) : {r.text.strip()[:120]!r}"
                    noter(detail)
                    derniere = detail
                    continue
                choix = (donnees.get("choices") or [{}])[0]
                message = choix.get("message") or {}
                texte = message.get("content") or ""
                if isinstance(texte, list):   # certains services renvoient le texte en morceaux
                    texte = "".join(m.get("text", "") for m in texte if isinstance(m, dict))
                if not texte.strip():
                    detail = (f"réponse vide (fin : {choix.get('finish_reason')}, refus : {message.get('refusal')}, "
                              f"début : {json.dumps(donnees, ensure_ascii=False)[:160]})")
                    noter(detail)
                    derniere = detail
                    if "response_format" in corps:
                        corps.pop("response_format")   # on réessaie sans le mode JSON imposé
                    continue
                texte = re.sub(r"^```(?:json)?|```$", "", texte.strip()).strip()
                debut, fin = texte.find("{"), texte.rfind("}")
                try:
                    rep = json.loads(texte[debut:fin + 1] if debut >= 0 else texte)
                except ValueError:
                    detail = f"texte qui n'est pas du JSON : {texte[:120]!r}"
                    noter(detail)
                    derniere = detail
                    continue
                noter("ok")
                return rep
            except (httpx.HTTPError, KeyError, IndexError) as e:
                derniere = f"{type(e).__name__}: {e}"[:200]
                if not isinstance(e, httpx.HTTPStatusError):
                    noter(derniere)
        raise RuntimeError(derniere or "réponse vide")


def alleger(fiche, budget: int):
    """Raccourcit les textes d'articles (puis les listes) jusqu'à tenir dans `budget` caractères."""
    import copy
    f = copy.deepcopy(fiche)
    longs = ("texte", "debut_de_l_article", "resume")

    def taille():
        return len(json.dumps(f, ensure_ascii=False, indent=1))

    def parcourir(x, action):
        if isinstance(x, dict):
            for k, v in x.items():
                if k in longs and isinstance(v, str):
                    x[k] = action(v)
                else:
                    parcourir(v, action)
        elif isinstance(x, list):
            for v in x:
                parcourir(v, action)

    for _ in range(12):
        if taille() <= budget:
            return f
        parcourir(f, lambda t: t[: max(300, int(len(t) * 0.7))] + ("…" if len(t) > 300 else ""))
    def couper_listes(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if isinstance(v, list) and len(v) > 5:
                    x[k] = v[: max(5, int(len(v) * 0.6))]
                couper_listes(x[k])
        elif isinstance(x, list):
            for v in x:
                couper_listes(v)
    for _ in range(6):
        if taille() <= budget:
            break
        couper_listes(f)
    return f


FORMAT_ARTICLE = """Réponds avec ce JSON :
{
 "tag": "catégorie, avec le format si besoin (ex. « Réseau », « Bilan · Réseau · semaine 47 »)",
 "title": "une seule phrase accrocheuse, 75 caractères au plus, un seul <mark>…</mark>, sans <br/>",
 "chapo": "2 ou 3 phrases",
 "fait": ["paragraphe court", "phrase de recul"],
 "consequence": ["paragraphe court", "phrase de recul"],
 "lien": ["paragraphe", "question finale au lecteur, terminée par ?"],
 "une_mini": {"fait": "une phrase qui se lit seule, 140 caractères au plus, qui nomme qui ou quoi (jamais « il » ou « cela » en tête)", "consequence": "idem", "dependance": "idem"},
 "sources": [{"label": "Média ou organisme : de quoi il s'agit", "url": "…"}],
 "a_verifier": ["ce que la rédaction doit vérifier avant publication"]""" + DESSOUS_FORMAT + CONCERNE_FORMAT + """%s
}
""" + DESSOUS_CONSIGNE.replace("%", "%%") + ".\n" + CONCERNE_CONSIGNE.replace("%", "%%") + "."


# ---------------------------------------------------------------- À la une

FAMILLES_DE_MODELES = r"(deepseek|glm|qwen|llama|mistral|mixtral|codestral|devstral|magistral|pixtral|gpt|gemma|phi|kimi|bge|whisper|flux|minimax|claude|gemini)"


def modele_non_suivi(titre: str, suivis: list[str]) -> str | None:
    """Le modèle cité par un incident, s'il n'est pas l'un de ceux que la sonde mesure (sinon None).
    Un incident sur « DeepSeek v4.1 Flash » ne dit rien des modèles mesurés : « Aucune anomalie » serait trompeur."""
    plat = " ".join(_mots(titre))
    cite = re.search(FAMILLES_DE_MODELES + r"[\w .\-]*", titre, re.I)
    if not cite:
        return None
    for nom in suivis:
        mots = [m for m in _mots(nom) if len(m) > 1][:2]
        if mots and all(m in plat.split() for m in mots):
            return None
    return " ".join(cite.group(0).split()[:3])


def vaut_un_brouillon(c: dict) -> bool:
    """Un incident devient un brouillon À la une s'il a eu un effet mesuré, ou s'il fait parler de lui.
    Un incident mineur sans aucun effet chez nos fournisseurs (« aucune anomalie ») n'est pas un sujet : il reste
    dans la réserve, et le sujet du jour hors panne prend la place (décision du 9/12/2026)."""
    if c.get("niveau") != "non_concerne":
        return True
    e = c.get("evenement") or {}
    grave = (e.get("gravite") or "") in ("major", "critical", "rouge")
    repris = ((e.get("presse") or {}).get("nb_medias") or 0) >= 2
    return grave or repris


def candidats_une(actus: dict, croisement: dict, maintenant: datetime, deja: set, suivis: list[str] | None = None) -> list[dict]:
    """Événements de la semaine, classés : niveau de corrélation, cause extérieure, reprise presse, fraîcheur."""
    par_id: dict[str, dict] = {}
    for e in actus.get("evenements") or []:
        par_id[e["id"]] = {"evenement": e, "impacts": []}
    for i in croisement.get("impacts") or []:
        ev = i["evenement"]
        par_id.setdefault(ev["id"], {"evenement": {**ev, "fournisseurs": []}, "impacts": []})["impacts"].append(i)
    candidats = []
    for eid, c in par_id.items():
        if eid in deja or c["evenement"].get("exemple"):
            continue
        debut = _date(c["evenement"].get("debut"))
        if not debut or debut < maintenant - timedelta(days=7) or debut > maintenant:
            continue
        niveaux = [i["correlation"]["niveau"] for i in c["impacts"]]
        meilleur = max(niveaux, key=lambda n: NIVEAUX.get(n, 0)) if niveaux else "non_mesure"
        e = c["evenement"]
        hors_sonde = modele_non_suivi(e.get("titre") or "", suivis or [])
        if hors_sonde and meilleur == "non_concerne":
            meilleur = "non_mesure"          # « aucune anomalie » ne vaut que pour les modèles mesurés
            c["modele_non_suivi"] = hors_sonde
        if meilleur == "non_mesure" and ((e.get("presse") or {}).get("nb_medias") or 0) < 2:
            # Ni mesure de la sonde, ni reprise par au moins deux médias : il n'y a rien de vérifié à raconter.
            # (Sinon le rédacteur finit par écrire « la sonde n'a rien vu », alors qu'elle n'a rien mesuré.)
            continue
        score = NIVEAUX.get(meilleur, 0) * 10
        score += 6 if e.get("type") in TYPES_EXTERIEURS else 0
        score += min(4, ((e.get("presse") or {}).get("nb_medias") or 0))
        score += {"major": 3, "critical": 4, "rouge": 4, "orange": 2, "repris": 2}.get(e.get("gravite") or "", 0)
        score -= (maintenant - debut).total_seconds() / 86400 * 2   # 2 points de moins par jour d'ancienneté
        candidats.append({"id": eid, "score": round(score, 1), "niveau": meilleur, **c})
    return sorted(candidats, key=lambda c: c["score"], reverse=True)


def fiche_une(c: dict) -> dict:
    """Les faits d'un événement, et seulement eux, à donner au rédacteur."""
    e = c["evenement"]
    debut, fin = _date(e.get("debut")), _date(e.get("fin"))
    mesures = []
    for i in c["impacts"]:
        m = i["mesures"]
        mesures.append({
            "fournisseur": i["evenement"]["fournisseur"],
            "ce_que_la_sonde_a_vu": i["correlation"]["texte_propose"],
            "anomalies": [{"heure": _paris(_date(a["heure"])), "detail": a["detail"]} for a in m.get("anomalies") or []],
            "nombre_de_mesures_pendant_l_evenement": m.get("mesures_dans_la_fenetre"),
            "incident_officiel": bool(m.get("incident_officiel")),
        })
    if c.get("modele_non_suivi"):
        for m in mesures:
            m["ce_que_la_sonde_a_vu"] = (f"La sonde ne mesure pas le modèle {c['modele_non_suivi']} : "
                                         "impossible de dire si des utilisateurs ont été touchés.")
    return {
        "evenement": e.get("titre"), "type": e.get("type"),
        "debut": _paris(debut), "fin": _paris(fin) if fin and fin > (debut or fin) else None,
        "fournisseurs_concernes": sorted({i["evenement"]["fournisseur"] for i in c["impacts"]}) or e.get("fournisseurs"),
        "pourquoi_ce_fournisseur": e.get("pourquoi"),
        "mesures_de_la_sonde": mesures or ("AUCUNE mesure de la sonde pendant l'événement : impossible de dire si le "
                                           "fournisseur a été touché. N'écris jamais que la sonde « n'a rien vu », "
                                           "« n'a rien relevé » ou « aucune anomalie » : elle n'a pas mesuré."),
        "presse": e.get("presse"),
        "sources": [{"label": s.get("titre"), "url": s.get("url")} for s in e.get("sources") or [] if s.get("url")],
    }


def fiche_bilan(actus: dict, croisement: dict, maintenant: datetime) -> dict:
    """Les chiffres de la semaine écoulée : le bilan du lundi."""
    depuis = maintenant - timedelta(days=7)
    evts = [e for e in actus.get("evenements") or [] if (_date(e.get("debut")) or depuis) >= depuis]
    par_acteur, par_type = {}, {}
    for e in evts:
        acteur = (e.get("titre") or "").split(" : ")[0] if e.get("source_auto") not in ("meteoalarm", "gdelt") else e.get("source_auto")
        par_acteur[acteur] = par_acteur.get(acteur, 0) + 1
        par_type[e.get("type") or "autre"] = par_type.get(e.get("type") or "autre", 0) + 1
    impacts = [i for i in croisement.get("impacts") or [] if (_date(i["evenement"]["debut"]) or depuis) >= depuis]
    niveaux = {}
    for i in impacts:
        n = i["correlation"]["niveau"]
        niveaux[TAGS_INTERNES.get(n, n)] = niveaux.get(TAGS_INTERNES.get(n, n), 0) + 1
    anomalies = [{"fournisseur": i["evenement"]["fournisseur"], "evenement": i["evenement"]["titre"],
                  "anomalies": [a["detail"] for a in i["mesures"]["anomalies"]]}
                 for i in impacts if i["mesures"]["anomalies"]]
    return {
        "semaine": f"du {_paris(depuis).rsplit(',', 1)[0]} au {_paris(maintenant - timedelta(days=1)).rsplit(',', 1)[0]}",
        "numero_de_semaine": (maintenant - timedelta(days=1)).astimezone(PARIS).isocalendar().week,
        "evenements_collectes": len(evts), "par_acteur": dict(sorted(par_acteur.items(), key=lambda x: -x[1])),
        "par_type": par_type, "croisements_par_niveau": niveaux, "anomalies_mesurees": anomalies,
        "non_couverts": len(croisement.get("non_couverts") or []),
        "evenements_ecartes_pages_de_statut": len(actus.get("ecartes_pages_de_statut") or []),
    }


# ---------------------------------------------------------------- Tous connectés et Détour

def _parle_de(sujet: str, titre: str) -> bool:
    """Le titre parle-t-il du sujet ? Les deux premiers mots significatifs, ou le sigle
    (« Grand Theft Auto VI » → « GTA VI »). Le complément entre parenthèses est ignoré."""
    sujet = re.sub(r"\s*\(.*\)", "", sujet)
    plat = " " + " ".join(_mots(titre)) + " "
    mots = [m for m in _mots(sujet) if len(m) > 3]
    if mots and all(f" {m} " in plat for m in mots[:2]):
        return True
    brut = sujet.split()
    suite = [x for x in brut if re.fullmatch(r"[IVX]+|\d+", x)]
    initiales = [x for x in brut if x not in suite and x[:1].isupper()]
    if len(initiales) >= 2:
        sigle = "".join(x[0] for x in initiales).lower() + "".join(" " + x.lower() for x in suite)
        return f" {sigle} " in plat
    return False


def a_suivre_recents(tend: dict, jour: str, jours: int = 7) -> list[dict]:
    """Les articles « à suivre » vus pour la première fois ces `jours` derniers jours (🆕 = vus aujourd'hui)."""
    from datetime import date as _date
    try:
        j = _date.fromisoformat(str(jour)[:10])
    except ValueError:
        return []
    garde = []
    for a in tend.get("a_suivre") or []:
        try:
            age = (j - _date.fromisoformat(a.get("vu_le", "")[:10])).days
        except ValueError:
            continue
        if 0 <= age <= jours:
            garde.append(dict(a, nouveau=age == 0))
    return garde


def themes_suivis(tend: dict, conf: dict, deja_urls: set | None = None) -> list[dict]:
    """Les thèmes que la rédaction ne veut plus rater (config `themes`) : articles récents qui croisent
    le lien avec l'IA ET le thème, lus dans les flux du thème, la presse grand public et le Détour."""
    from .actualites import _plat
    deja_urls = deja_urls or set()
    pool, vus = [], set()
    for a in (tend.get("themes") or []) + (tend.get("presse") or []) + (tend.get("detour") or []):
        if a.get("url") and a["url"] not in vus:
            vus.add(a["url"])
            pool.append(a)
    sortie = []
    for th in conf.get("themes") or []:
        try:
            rx_ia, rx_mots = re.compile(th["ia"], re.I), re.compile(th["mots"], re.I)
        except (KeyError, re.error):
            continue
        garde, titres = [], set()
        for a in sorted(pool, key=lambda x: x.get("date") or "", reverse=True):
            t = _plat(f"{a.get('titre') or ''} {a.get('resume') or ''}")
            if a["url"] in deja_urls or hors_ligne(a["url"]) or _plat(a.get("titre") or "") in titres:
                continue
            if rx_ia.search(t) and rx_mots.search(_plat(a.get("titre") or "")):
                titres.add(_plat(a.get("titre") or ""))
                garde.append({"titre": a.get("titre"), "media": a.get("media"), "url": a["url"],
                              "date": (a.get("date") or "")[:10], "langue": a.get("langue")})
        sortie.append({"id": th.get("id"), "nom": th.get("nom"), "rubriques": th.get("rubriques") or [],
                       "articles": garde[: th.get("max", 12)]})
    return sortie


def fiche_tous_connectes(tend: dict, deja: set, n: int = 25, en_ligne: list[str] | None = None,
                         rdv: list[dict] | None = None) -> dict:
    """Ce qui occupe les gens, avec les titres de presse qui en parlent (seules sources de faits).
    Les sujets déjà en ligne dans la rubrique sont écartés : pas deux fois GTA VI sur la même page."""
    presse = tend.get("presse") or []
    en_ligne = en_ligne or []
    sujets = []
    for w in tend.get("wikipedia") or []:
        if w["sujet"].lower() in deja or any(_parle_de(w["sujet"], t) for t in en_ligne):
            continue
        # 2 titres par sujet et 25 titres de presse : au-delà, le rédacteur gratuit refuse la fiche (erreur 413, 14 décembre).
        lies = [p for p in presse if _parle_de(w["sujet"], p["titre"]) and not hors_ligne(p["url"])][:2]
        sujets.append({"sujet": w["sujet"], "langue": w["projet"][:2], "rang_wikipedia": w["rang"], "page": w["url"],
                       "titres_de_presse": [{"titre": p["titre"], "media": p["media"], "url": p["url"]} for p in lies]})
    gardes = [p for p in presse if not hors_ligne(p["url"])]       # faits divers, justice, politique : jamais
    presse_seule = [{"titre": p["titre"], "media": p["media"], "url": p["url"]} for p in gardes[:25]]
    fiche = {"tendances_wikipedia": sujets[:n], "presse_grand_public": presse_seule}
    if len(gardes) < len(presse):
        fiche["ecartes_hors_ligne"] = len(presse) - len(gardes)
    if en_ligne:
        fiche["deja_en_ligne"] = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)).strip() for t in en_ligne]
    if rdv:
        fiche["rendez_vous_du_calendrier"] = rdv
    themes = [{"theme": t["nom"], "articles": t["articles"][:6]} for t in tend.get("themes_suivis") or []
              if "tous_connectes" in t.get("rubriques", []) and t["articles"]]
    if themes:
        fiche["themes_suivis_par_la_redaction"] = themes
    return fiche


# Noms de médias pour les liens collés dans le panier (sinon : le nom de domaine).
MEDIAS_CONNUS = {"francetvinfo.fr": "franceinfo", "franceinfo.fr": "franceinfo", "lemondedudroit.fr": "Le Monde du Droit",
                 "youtube.com": "YouTube", "youtu.be": "YouTube", "ouest-france.fr": "Ouest-France",
                 "itforbusiness.fr": "IT for Business", "usine-digitale.fr": "L'Usine Digitale",
                 "conseil-ia-numerique.fr": "Conseil de l'IA et du numérique", "next.ink": "Next",
                 "numerama.com": "Numerama", "usbeketrica.com": "Usbek & Rica", "lemonde.fr": "Le Monde",
                 "lemondeinformatique.fr": "Le Monde Informatique", "cnil.fr": "CNIL", "arcep.fr": "Arcep",
                 "inria.fr": "Inria", "cnrs.fr": "CNRS", "polytechnique.edu": "École polytechnique",
                 "dauphine.psl.eu": "Université Paris Dauphine-PSL", "insee.fr": "Insee"}


def media_de(url: str) -> str:
    from urllib.parse import urlparse
    hote = (urlparse(url or "").hostname or "").removeprefix("www.").removeprefix("m.")
    for dom, nom in MEDIAS_CONNUS.items():
        if hote == dom or hote.endswith("." + dom):
            return nom
    return hote or "lien"


def lire_panier(racine, pour: str = "detour") -> list[dict]:
    """Les trouvailles collées à la main dans redaction/panier.yaml (« pour: detour » par défaut).
    Les « idées » (pour: idee) ne sont pas proposées automatiquement : elles restent un pense-bête.
    « pour: tous_connectes » : une étude gardée pour un rendez-vous du calendrier (champ rendez_vous)."""
    try:
        import yaml
        brut = yaml.safe_load((racine / "redaction" / "panier.yaml").read_text(encoding="utf-8")) or {}
    except (OSError, ValueError, ImportError):
        return []
    sortie = []
    for x in brut.get("liens") or []:
        x = {"url": x} if isinstance(x, str) else dict(x or {})
        if not str(x.get("url", "")).startswith("http") or (x.get("pour") or "detour") != pour:
            continue
        sortie.append({"url": x["url"].strip(), "media": x.get("media") or media_de(x["url"]),
                       "titre": x.get("titre"), "note": x.get("note"), "langue": x.get("langue", "français"),
                       "date": None, "panier": True, **({"rendez_vous": x["rendez_vous"]} if x.get("rendez_vous") else {})})
    return sortie


def lire_calendrier(racine) -> list[dict]:
    """Les rendez-vous de redaction/calendrier.yaml (dates en AAAA-MM-JJ, mots en expression régulière)."""
    from datetime import date as _date
    try:
        import yaml
        brut = yaml.safe_load((racine / "redaction" / "calendrier.yaml").read_text(encoding="utf-8")) or {}
    except (OSError, ValueError, ImportError):
        return []
    sortie = []
    for x in brut.get("rendez_vous") or []:
        try:
            debut = x["debut"] if isinstance(x["debut"], _date) else _date.fromisoformat(str(x["debut"]))
            fin = x.get("fin") or debut
            fin = fin if isinstance(fin, _date) else _date.fromisoformat(str(fin))
            motif = re.compile(x["mots"], re.I) if x.get("mots") else None
        except (KeyError, ValueError, TypeError, re.error):
            continue
        sortie.append({**x, "debut": debut, "fin": fin, "veille": int(x.get("veille", 14)), "_motif": motif})
    return sortie


def rendez_vous(calendrier: list[dict], jour, horizon: int | None = None) -> list[dict]:
    """Les rendez-vous en cours ou qui approchent (dans leur période de veille, ou dans « horizon » jours).
    Chacun avec sa phase : « avant » (dans N jours) ou « pendant »."""
    jour = jour.date() if hasattr(jour, "date") and callable(jour.date) else jour
    sortie = []
    for r in calendrier:
        avance = r["veille"] if horizon is None else max(horizon, r["veille"])
        if (r["debut"] - jour).days <= avance and jour <= r["fin"]:
            phase = "pendant" if r["debut"] <= jour else "avant"
            sortie.append({**r, "phase": phase, "dans_jours": max((r["debut"] - jour).days, 0)})
    return sorted(sortie, key=lambda r: r["debut"])


def fiche_rendez_vous(actifs: list[dict], presse: list[dict], etudes: list[dict]) -> list[dict]:
    """Pour la fiche du rédacteur : chaque rendez-vous, les titres de presse qui en parlent, les études du panier."""
    sortie = []
    for r in actifs:
        lies = [p for p in presse if r["_motif"] and r["_motif"].search(p.get("titre") or "") and not hors_ligne(p["url"])][:4]
        siennes = [e for e in etudes if e.get("rendez_vous") == r["id"]]
        sortie.append({"rendez_vous": r["nom"], "phase": r["phase"],
                       **({"dans_jours": r["dans_jours"]} if r["phase"] == "avant" else {}),
                       "dates": f"du {r['debut'].isoformat()} au {r['fin'].isoformat()}" + (" (à confirmer)" if r.get("a_confirmer") else ""),
                       "angle": r.get("angle"), "ou_chercher": r.get("etudes"),
                       "titres_de_presse": [{"titre": p["titre"], "media": p["media"], "url": p["url"]} for p in lies],
                       "etudes_du_panier": [{"titre": e.get("titre") or e.get("note"), "media": e["media"], "url": e["url"],
                                             "note": e.get("note")} for e in siennes]})
    return sortie


def choisir_detour(tend: dict, deja: set, n: int) -> list[dict]:
    """Les plus récents, en variant les médias (2 par média au plus)."""
    choix, par_media = [], {}
    for a in tend.get("detour") or []:
        if a["url"] in deja or hors_ligne(a["url"]) or par_media.get(a["media"], 0) >= 2:
            continue
        par_media[a["media"]] = par_media.get(a["media"], 0) + 1
        choix.append(a)
    return choix[: n * 2]


# ---------------------------------------------------------------- production

MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
           "novembre", "décembre"]


def date_en_toutes_lettres(jour) -> str:
    from .coherence import JOURS
    return f"{JOURS[jour.weekday()]} {jour.day} {MOIS_FR[jour.month - 1]} {jour.year}"


def _brouillon(redacteur, consigne, fiche, rubrique, format_, extra_format="", contexte=None) -> tuple[dict, str, list]:
    """(article, auteur, alertes). Repli sur une fiche à rédiger si le rédacteur n'est pas disponible."""
    if redacteur and redacteur.actif:
        try:
            art = redacteur.ecrire(consigne + "\n\n" + (FORMAT_ARTICLE % extra_format), fiche, rubrique)
            if art.get("aucun"):
                return art, redacteur.modele, []
            return art, redacteur.modele, controler(art, rubrique, fiche, contexte)
        except RuntimeError as e:
            return {}, "fiche", [f"Le rédacteur n'a pas répondu ({e}) : fiche à rédiger à la main."]
    return {}, "fiche", ["Pas de rédacteur disponible : fiche à rédiger à la main."]


def _tous_connectes(redacteur, client, tend, deja, tc, jour, images, lecture, en_ligne=None, rdv=None) -> dict:
    en_ligne = en_ligne or []
    fiche = fiche_tous_connectes(tend, deja.get("tous_connectes", set()), en_ligne=[x["titre"] for x in en_ligne],
                                 rdv=[r for r in rdv or [] if r["phase"] == "pendant" or r.get("dans_jours", 99) <= 3])
    aujourd_hui = date_en_toutes_lettres(jour)
    if not fiche["tendances_wikipedia"] and not fiche["presse_grand_public"]:
        return {"rubrique": "tous_connectes", "auteur": "fiche", "article": {}, "fiche": fiche,
                "alertes_charte": ["Aucune tendance collectée (lancer « python -m sonde tendances ») : pas de sujet proposé."]}
    if not redacteur.actif:
        return {"rubrique": "tous_connectes", "auteur": "fiche", "article": {}, "fiche": fiche,
                "alertes_charte": ["Pas de rédacteur configuré (clé absente) : choisir un sujet dans la fiche."]}
    # 1) Choisir le sujet
    try:
        choix = redacteur.ecrire(
            f"Nous sommes le {aujourd_hui}. "
            "Rubrique : Tous connectés (édition grand public). Parmi les tendances de la fiche, choisis LE sujet "
            "qui passe le test : on peut écrire le « Et vous ? » en une phrase (une dépendance à la technologie "
            "dans la vie de tous les jours). Pas de filtre par thème : pop culture, achats, société, monde. "
            "Il faut au moins un article de presse de la fiche qui en parle, et la technologie doit être DANS ces "
            "articles (une appli, un compte, un réseau, une panne, un écran…) : si tu dois la supposer, le sujet ne "
            "passe pas le test. Écarte les affaires judiciaires ou politiques qui visent une personne nommée. "
            "Ne choisis jamais un sujet de la liste « deja_en_ligne » : il est déjà sur la page. "
            "Si la fiche contient « rendez_vous_du_calendrier » (un moment où tout le monde se sert de la technologie "
            "en même temps : achats de Noël, soldes, Parcoursup…), préfère-le, mais SEULEMENT si un titre de presse "
            "ou une étude du panier de ce rendez-vous en parle : la date seule n'est pas une preuve. Applique les trois questions "
            "de la charte (section 3) et ses exclusions : faits divers criminels, affaires judiciaires ou politiques visant "
            "une personne nommée, technologie en simple décor. Mieux vaut aucun sujet qu'un sujet hors ligne. "
            "Réponds : {\"sujet\": \"…\", \"technologie\": \"ce qui lâche, sature, change les règles ou surprend\", "
            "\"preuve\": \"le titre ou la phrase de presse de la fiche qui montre cette technologie\", "
            "\"et_vous\": \"la phrase du test\", \"urls\": [\"jusqu'à 3 liens d'articles de la fiche sur ce sujet\"]} "
            "ou {\"aucun\": true, \"raison\": \"…\"}.", fiche, "tous_connectes")
    except RuntimeError as e:
        return {"rubrique": "tous_connectes", "auteur": "fiche", "article": {}, "fiche": fiche,
                "alertes_charte": [f"Le rédacteur n'a pas répondu ({e}) : choisir un sujet dans la fiche."]}
    if choix.get("aucun"):
        return {"rubrique": "tous_connectes", "auteur": redacteur.modele, "article": {}, "fiche": fiche,
                "alertes_charte": [f"Aucun sujet retenu : {choix.get('raison', 'sans raison')}"]}
    connus = {x["url"]: x for x in fiche["presse_grand_public"]}
    for t in fiche["tendances_wikipedia"]:
        connus.update({x["url"]: x for x in t["titres_de_presse"]})
    for r in fiche.get("rendez_vous_du_calendrier") or []:
        connus.update({x["url"]: x for x in r["titres_de_presse"] + r["etudes_du_panier"]})
    urls = [u for u in choix.get("urls") or [] if u in connus]   # jamais un lien inventé
    # 2) Lire les articles
    lus = _lire_sources(client, [connus[u] for u in urls], lecture) if lecture.get("actif", True) else \
        [{**connus[u], "etat": "lecture désactivée"} for u in urls]
    fiche_sujet = {"sujet": choix.get("sujet"), "technologie": choix.get("technologie"), "preuve": choix.get("preuve"),
                   "et_vous": choix.get("et_vous"), "articles_de_presse": lus}
    ligne = []
    if not (choix.get("technologie") or "").strip() or not (choix.get("preuve") or "").strip():
        ligne.append("Ligne éditoriale : le rédacteur n'a pas nommé la technologie en jeu, ni la phrase de presse qui la montre.")
    else:
        textes = [a.get("texte") or "" for a in lus if a.get("etat") == "lu"]
        titres = [connus[u].get("titre") or "" for u in urls]
        if (textes or titres) and not preuve_trouvee(choix["preuve"], textes + titres):
            ligne.append(f"Ligne éditoriale : la preuve donnée (« {choix['preuve'][:120]} ») ne se retrouve dans aucun article "
                         "lu. La technologie en jeu est peut-être supposée.")
    if urls and all(hors_ligne(u) for u in urls):
        ligne.append("Ligne éditoriale : toutes les sources sont des rubriques faits divers, justice ou politique.")
    # 3) Écrire
    reflexe = jour.weekday() == tc.get("reflexe_de_la_semaine", 0)
    art, auteur, alertes = _brouillon(redacteur, (
        f"Nous sommes le {aujourd_hui}. "
        "Rubrique : Tous connectés (édition grand public). Écris l'article sur ce sujet à partir des articles de "
        "presse de la fiche, reformulés avec tes mots, et cite-les en sources. Le titre peut interpeller le lecteur ; "
        "c'est " + TITRE_ACCROCHE + ". Si l'événement a déjà eu lieu, le titre le dit au passé "
        "(« est sorti jeudi », jamais « sort ce jeudi ») : vérifie la date dans les articles. Le tag commence par une majuscule (« Jeux vidéo », « Savoir »…). "
        "N'oublie aucun fait de contexte qui change la lecture (par exemple, qui est la personne citée). "
        "Le lien avec la technologie vient des articles : n'invente jamais un usage du numérique qui n'y figure pas, "
        "et ne prête à personne des propos qu'il n'a pas tenus. "
        "Étape 3 : « Et vous ? ». Ajoute exactement 3 bons réflexes."
        + (" Ajoute aussi le bon réflexe de la semaine (une phrase-titre et une phrase d'explication)." if reflexe else "")),
        fiche_sujet, "tous_connectes", "a_chaud",
        ',\n "sujet": "le sujet",\n "categorie": "jeux-video, musique, cinema, societe, travail, science, sante, politique, medias, savoir, innovation ou autre",\n "reflexes": ["…", "…", "…"],\n "reflexes_intro": "une phrase qui présente les 3 gestes, par exemple : Trois gestes simples pour garder le contrôle sur vos jeux, aujourd\'hui et demain."'
        + (',\n "reflexe_de_la_semaine": {"titre": "…", "texte": "…"}' if reflexe else ""),
        {"date": jour.date(), "en_ligne": en_ligne})
    if not urls:
        alertes.append("Le rédacteur n'a indiqué aucun article de la fiche : sujet sans source vérifiable.")
    alertes = ligne + alertes
    if art:
        alertes += _alertes_lecture(lus, art)
        if choix.get("sujet"):
            deja.setdefault("tous_connectes", set()).add(choix["sujet"].lower())
    cat = art.get("categorie") or "autre"
    return {"rubrique": "tous_connectes", "format": "a_chaud", "auteur": auteur,
            "image": f"assets/photos/{images.get(cat, images.get('autre', 'innovation.jpg'))}",
            "article": art, "fiche": {**fiche_sujet, "tendances": fiche}, "alertes_charte": alertes}


def _detour(redacteur, client, tend, deja, dt, lecture, panier=None) -> dict:
    n = dt.get("liens", 6)
    vus = deja.get("detour", set())
    # Les trouvailles du panier passent en premier (une seule fois : ensuite elles sont « déjà proposées »).
    du_panier = [a for a in (panier or []) if a["url"] not in vus]
    urls_panier = {a["url"] for a in du_panier}
    choix = du_panier + [a for a in choisir_detour(tend, vus, n) if a["url"] not in urls_panier]
    liens, auteur, alertes = [], "fiche", []
    if choix and lecture.get("actif", True):
        for a in choix:
            lu = lire_article(client, a["url"], lecture)
            a["debut_de_l_article"] = (lu.get("texte") or "")[: lecture.get("detour_caracteres", 1500)] or None
            a["etat_lecture"] = lu["etat"]
            if not a.get("titre"):
                a["titre"] = lu.get("titre") or a.get("note") or a["url"]
    if choix and redacteur.actif:
        try:
            rep = redacteur.ecrire(
                f"Rubrique : Le Détour. Parmi ces articles d'autres médias, choisis-en {n} qui éclairent une "
                "dépendance à la technologie et apprennent quelque chose. Les articles marqués « panier » ont été "
                "repérés par la rédactrice : garde-les en priorité, sauf s'ils sont hors ligne éditoriale (alors, "
                "ajoute-les dans « ecartes » avec la raison). Une étude ou un sondage d'un cabinet de conseil ou d'une "
                "entreprise : la phrase nomme toujours qui l'a faite (« selon le cabinet… »). Varie les médias et les sujets. Mêmes "
                "exclusions que la charte : pas de politique, pas de faits divers, pas de sujet où la technologie "
                "n'est qu'un décor. Pour chacun, écris UNE phrase « pourquoi le lire », avec tes mots, qui dit quelle "
                "dépendance l'article éclaire, d'après le début de l'article (ou le titre seul s'il n'a pas pu être "
                "lu), sans rien inventer. Réponds : {\"liens\": [{\"url\": \"…\", "
                "\"categorie\": \"…\", \"pourquoi\": \"…\"}], \"ecartes\": [{\"url\": \"…\", \"raison\": \"…\"}]}", {"articles": choix}, "detour")
            par_url = {a["url"]: a for a in choix}
            liens = [{**{k: v for k, v in par_url[l["url"]].items() if k != "debut_de_l_article"},
                      "categorie": l.get("categorie"), "pourquoi": l.get("pourquoi")}
                     for l in rep.get("liens") or [] if l.get("url") in par_url][:n]
            auteur = redacteur.modele
            gardes = {l["url"] for l in liens}
            for e in rep.get("ecartes") or []:
                if e.get("url") in urls_panier and e["url"] not in gardes:
                    alertes.append(f"Panier : « {e['url'][:90]} » écarté par le rédacteur ({e.get('raison', 'sans raison')}).")
            oublies = [u for u in urls_panier if u not in gardes
                       and u not in {e.get("url") for e in rep.get("ecartes") or []}]
            if oublies:
                alertes.append(f"Panier : {len(oublies)} trouvaille(s) non retenue(s) par le rédacteur, à regarder vous-même.")
        except RuntimeError as e:
            alertes.append(f"Le rédacteur n'a pas répondu ({e}).")
    if not liens:
        liens = [{**{k: v for k, v in a.items() if k != "debut_de_l_article"}, "categorie": None, "pourquoi": None}
                 for a in choix[:n]]
        if not choix:
            alertes.append("Aucun article récent trouvé chez les médias de référence.")
    non_lus = [l for l in liens if l.get("etat_lecture") and l["etat_lecture"] != "lu"]
    if non_lus:
        alertes.append(f"{len(non_lus)} article(s) non lu(s) (payant ou protégé ?) : leur « pourquoi le lire » vient du titre seul.")
    for l in liens:
        if l.get("langue") == "anglais":
            l["mention"] = "(en anglais)"
        if l.get("etat_lecture") and "payant" in l["etat_lecture"]:
            l["mention"] = (l.get("mention", "") + " (payant ?)").strip()
        deja.setdefault("detour", set()).add(l["url"])
    deja.setdefault("detour", set()).update(urls_panier)   # une trouvaille du panier n'est proposée qu'une fois
    return {"rubrique": "detour", "auteur": auteur, "liens": liens, "alertes_charte": alertes}


class _Liste(list):
    """Une liste qui enregistre les brouillons à chaque ajout."""
    apres_ajout = None

    def append(self, x):
        super().append(x)
        if self.apres_ajout:
            self.apres_ajout()

    def insert(self, i, x):
        super().insert(i, x)
        if self.apres_ajout:
            self.apres_ajout()


# Les sujets « qui font réfléchir » (charte, section 2) : paradoxes et débats sur nos dépendances
# (souveraineté, modèles ouverts, interdictions, rapatriement…). Repérés chaque jour dans les articles lus,
# sans rédacteur : ce sont des pistes pour Iris Plus ou un « Et si… ? », jamais publiées telles quelles.
THEMES_REFLEXION = {
    "souveraineté": r"souverain\w*|sovereign\w*|ind[ée]pendance (num[ée]rique|technologique)",
    "modèles ouverts": r"open[- ]?source|open[- ]weights?|poids ouverts?|mod[èe]les? ouverts?",
    "modèles chinois": r"mod[èe]les? chinois|chinese (ai|models?|open)|deepseek|qwen|\bglm\b|z\.ai|moonshot|minimax",
    "lois étrangères": r"cloud act|extraterritorial\w*|export (control|ban)|contr[ôo]le des exportations|interdi\w+ (d'|de )?(export|acc[èe]s)",
    "changer de fournisseur": r"lock-?in|verrouillage|r[ée]versibilit[ée]|rapatri\w+|quitte[rnt]* (openai|anthropic|google|microsoft|aws|amazon)|in-?house|en interne|sur (ses|nos|leurs) propres serveurs",
    "IA chez soi": r"en local|hors ligne|offline|on-?device|sur l'appareil|edge ai",
    "concentration": r"monopole|concentration|d[ée]pend\w* (d'un|d'une|de quelques)|single point of failure|point unique",
    # Les tendances : ce que font les gens et les entreprises, et les choix qu'elles font.
    "usages": r"sondage|barom[èe]tre|enqu[êe]te|\d+ ?% des (fran[çc]ais|salari[ée]s|entreprises|utilisateurs|jeunes|dirigeants|d[ée]veloppeurs)|shadow ai|en cachette|sans le dire",
    "stratégies": r"strat[ée]gie|abandonn\w+|bascul\w+|migr\w+ vers|se tourn\w+ vers|pari\w* sur|internalis\w+|r[ée]embauch\w+|fait machine arri[èe]re|revien\w+ (sur|en arri[èe]re)",
}


def lire_sujets(racine) -> list[dict]:
    """Les idées de sujets notées dans redaction/panier.yaml (rubrique « sujets ») :
    une question, l'angle, la preuve à trouver, et des mots pour les reconnaître dans l'actualité."""
    try:
        import yaml
        brut = yaml.safe_load((racine / "redaction" / "panier.yaml").read_text(encoding="utf-8")) or {}
    except (OSError, ValueError, ImportError):
        return []
    sortie = []
    for x in brut.get("sujets") or []:
        if not isinstance(x, dict) or not x.get("question") or not x.get("mots"):
            continue
        try:
            sortie.append({**x, "_motif": re.compile(x["mots"], re.I)})
        except re.error:
            continue
    return sortie


def pistes_reflexion(tend: dict, maintenant: datetime, vus: set, n: int = 5, sujets: list | None = None) -> list[dict]:
    """Les articles de la semaine qui touchent au moins deux de ces thèmes (les plus « débat »),
    ou qui rejoignent une idée de sujet notée dans le panier (on la signale : l'actualité s'en approche)."""
    depuis = (maintenant - timedelta(days=7)).date().isoformat()
    pistes, urls = [], set()
    for a in (tend.get("detour") or []) + (tend.get("presse") or []):
        url = a.get("url")
        if not url or url in vus or url in urls or str(a.get("date") or "") < depuis or hors_ligne(url):
            continue                                       # faits divers, justice, politique : jamais
        texte = f"{a.get('titre') or ''} {a.get('resume') or ''}".lower()
        themes = [t for t, motif in THEMES_REFLEXION.items() if re.search(motif, texte)]
        sujet = next((x["question"] for x in sujets or [] if x["_motif"].search(texte)), None)
        if len(themes) >= 2 or sujet:
            urls.add(url)
            piste = {"titre": a.get("titre"), "url": url, "media": a.get("media"), "date": a.get("date"), "themes": themes}
            if sujet:
                piste["sujet"] = sujet
            pistes.append(piste)
    pistes.sort(key=lambda p: (bool(p.get("sujet")), len(p["themes"]), str(p.get("date") or "")), reverse=True)
    return pistes[:n]


def rediger(conf: dict, racine: Path, client: httpx.Client | None = None, env: dict | None = None,
            maintenant: datetime | None = None, attendre=None) -> dict:
    env = env if env is not None else os.environ
    maintenant = maintenant or datetime.now(timezone.utc)
    jour = maintenant.astimezone(PARIS)
    rythme = conf.get("rythme") or {}
    images = conf.get("images") or {}
    charte = (racine / "redaction" / "CHARTE.md").read_text(encoding="utf-8")
    actus = _lire(racine / "public" / "actualites.json", {})
    croisement = _lire(racine / "rapports" / "croisement.json", {})
    tend = _lire(racine / "public" / "tendances.json", {})
    chemin_deja = racine / "redaction" / "deja-proposes.json"
    deja_brut = _lire(chemin_deja, {"une": [], "tous_connectes": [], "detour": []})
    deja = {k: set(v) for k, v in deja_brut.items()}
    # Thèmes suivis (IA et travail…) : sans les articles déjà cités par IRIS.
    try:
        deja_urls = set(re.findall(r'https?://[^"\s]+', (racine / "iris" / "publies.json").read_text(encoding="utf-8")))
    except OSError:
        deja_urls = set()
    tend["themes_suivis"] = themes_suivis(tend, conf, deja_urls)
    # Sujets qui montent : repris par plusieurs médias depuis quelques jours, pas encore traités par IRIS.
    try:
        from .montee import sujets_qui_montent
        tend["sujets_qui_montent"] = sujets_qui_montent(tend, _lire(racine / "iris" / "publies.json", {}),
                                                         jour.date().isoformat())
    except Exception as e:   # la liste aide la relecture : elle ne doit jamais bloquer les brouillons
        print(f"  Sujets qui montent : {type(e).__name__}: {e}")
        tend["sujets_qui_montent"] = []

    propre = client is None
    client = client or httpx.Client(timeout=90)
    redacteur = Redacteur(conf.get("redacteur") or {}, charte, client, env, attendre)
    lecture = conf.get("lecture") or {}
    # Un brouillon « annonce du jour » (sonde/annonce_du_jour.py) déjà là survit à un passage tardif ou relancé.
    avant = _lire(racine / "redaction" / "propositions" / f"{jour.date().isoformat()}.json", {})
    propositions = _Liste(p for p in avant.get("propositions") or [] if p.get("origine") == "jour_meme")
    reserve_une = []
    etat = {"jour": jour, "maintenant": maintenant, "propositions": propositions, "reserve_une": reserve_une,
            "tend": tend, "redacteur": redacteur, "racine": racine, "deja": deja, "chemin_deja": chemin_deja}
    propositions.apres_ajout = lambda: enregistrer(etat, "en_cours")
    enregistrer(etat, "en_cours")

    try:
        # ---- À la une : un sujet par jour
        suivis = []
        try:
            import yaml
            fz = yaml.safe_load((racine / "config" / "fournisseurs.yaml").read_text(encoding="utf-8")) or {}
            suivis = [m.get("nom") or m.get("id") for m in fz.get("modeles") or []]
        except (OSError, ValueError, ImportError):
            pass
        candidats = candidats_une(actus, croisement, maintenant, deja.get("une", set()), suivis)
        retenus = [c for c in candidats if vaut_un_brouillon(c)]
        for c in retenus[: (rythme.get("une") or {}).get("par_jour", 1)]:
            fiche = fiche_une(c)
            presse = [{"titre": x.get("titre"), "url": x.get("url")} for x in c["evenement"].get("sources") or []
                      if x.get("type") == "presse"]
            lus = _lire_sources(client, presse, lecture) if presse and lecture.get("actif", True) else []
            if lus:
                fiche["articles_de_presse"] = lus
            label, cle_img = CATEGORIE_PAR_TYPE.get(c["evenement"].get("type"), ("Cloud", "cloud"))
            art, auteur, alertes = _brouillon(redacteur, (
                f"Nous sommes le {date_en_toutes_lettres(jour)}. Si l'événement a déjà eu lieu, dis-le au passé.\n"
                "Rubrique : À la une (édition entreprises). Format : À chaud. Catégorie suggérée : " + label + ".\n"
                "Écris l'article à partir de la fiche. Titre sans « vous » : " + TITRE_ACCROCHE + " (modèle pour une "
                "panne : « Une clim en panne fait taire Azure <mark>47 minutes</mark> »). Si la sonde n'a rien mesuré, "
                "dis-le honnêtement dans la conséquence. Étape 3 : « La dépendance révélée »."), fiche, "une", "a_chaud",
                contexte={"date": jour.date(), "en_ligne": titres_en_ligne(racine, "une")})
            if art and lus:
                alertes += _alertes_lecture(lus, art)
            propositions.append({"rubrique": "une", "format": "a_chaud", "evenement_id": c["id"],
                                 "tag_interne": TAGS_INTERNES.get(c["niveau"], c["niveau"]), "score": c["score"],
                                 "auteur": auteur, "image": f"assets/photos/{images.get(cle_img, images.get('autre', 'innovation.jpg'))}",
                                 "article": art, "fiche": fiche, "alertes_charte": alertes})
            deja.setdefault("une", set()).add(c["id"])
        rediges = {c["id"] for c in retenus[: (rythme.get("une") or {}).get("par_jour", 1)]}
        reserve_une[:] = [{"titre": c["evenement"].get("titre"), "tag_interne": TAGS_INTERNES.get(c["niveau"]), "score": c["score"]}
                          for c in candidats if c["id"] not in rediges][: rythme.get("candidats_affiches", 10)]

        # ---- À la une : le sujet du jour hors panne (le plus repris par la presse tech). Il passe en n° 1 quand
        # la sonde n'a rien de mesuré à raconter (aucune anomalie, ou rien du tout) ; sinon il vient après.
        sj = rythme.get("sujet_du_jour") or {}
        if sj.get("actif", True):
            p = _sujet_hors_panne(redacteur, client, tend, deja, jour, maintenant, images, lecture,
                                  titres_en_ligne(racine, "une"), sj, (conf.get("detour") or {}).get("mots"))
            if p:
                placer_hors_panne(propositions, p)

        # ---- À la une : le bilan du lundi
        if jour.weekday() == (rythme.get("une") or {}).get("bilan_le", 0):
            fiche = fiche_bilan(actus, croisement, maintenant)
            art, auteur, alertes = _brouillon(redacteur, (
                "Rubrique : À la une (édition entreprises). Format : Bilan de la semaine. "
                "Raconte la semaine comme une histoire, avec UN chiffre fort dans le titre. "
                "Tag au format « Bilan · Cloud · semaine N »."), fiche, "une", "bilan")
            propositions.append({"rubrique": "une", "format": "bilan", "theme": "cloud", "auteur": auteur, "image": f"assets/photos/{images.get('bilan', 'cloud.jpg')}",
                                 "article": art, "fiche": fiche, "alertes_charte": alertes})

        # ---- Tous connectés : 1) choisir le sujet, 2) lire les articles, 3) écrire
        tc = rythme.get("tous_connectes") or {}
        actifs = rendez_vous(lire_calendrier(racine), jour, horizon=21)
        etudes = lire_panier(racine, "tous_connectes")
        rdv = fiche_rendez_vous(actifs, tend.get("presse") or [], etudes)
        etat["rendez_vous"] = rdv
        if jour.weekday() in tc.get("jours", [0, 2, 4, 5]):
            propositions.append(_tous_connectes(redacteur, client, tend, deja, tc, jour, images, lecture,
                                                titres_en_ligne(racine, "tous_connectes"),
                                                [r for r in rdv if r["phase"] == "pendant" or r.get("dans_jours", 99) <= 3]))

        # ---- Le Détour
        dt = rythme.get("detour") or {}
        if jour.weekday() in dt.get("jours", [4]):
            propositions.append(_detour(redacteur, client, tend, deja, dt, lecture, lire_panier(racine)))

        # ---- La météo de la semaine (Le Récit de la semaine) : le dimanche, d'après les mesures de la sonde
        if jour.weekday() == (rythme.get("meteo_semaine") or {}).get("jour", 6):
            from .meteo_brouillon import preparer as preparer_meteo
            propositions.append(preparer_meteo(redacteur, racine, jour))

        # ---- Les sujets qui font réfléchir : des pistes, pas des brouillons
        etat["pistes"] = pistes_reflexion(tend, maintenant, deja.get("pistes", set()), sujets=lire_sujets(racine))
        deja.setdefault("pistes", set()).update(p["url"] for p in etat["pistes"])

        # ---- Les marchés publics de l'IA (BOAMP, TED) : candidats au mercato, jamais ajoutés tout seuls
        from .marches import a_signaler
        etat["marches"] = a_signaler(racine, deja.get("marches", set()))
        deja.setdefault("marches", set()).update(a["id"] for a in etat["marches"])

        # ---- La veille du mercato (presse et blogs) : candidats, jamais ajoutés tout seuls
        from .veille_mercato import a_signaler as candidats_mercato
        etat["mercato"] = candidats_mercato(racine)

        # ---- Côté fournisseurs et Sur qui compter ? (même veille) : candidats, jamais ajoutés tout seuls
        from .veille_fournisseurs import a_signaler as candidats_fournisseurs
        etat["fournisseurs"] = candidats_fournisseurs(racine)

        # ---- La série « 24 h chez… » (Le Détour) : des vidéos candidates, l'épisode reste choisi à la main
        if conf.get("serie_24h"):
            from .serie_24h import veiller as veille_24h
            try:
                etat["serie_24h"] = veille_24h(conf, racine, client, maintenant)
            except Exception as e:   # une veille en panne ne doit pas bloquer les brouillons
                etat["serie_24h"] = {"erreur": f"{type(e).__name__}: {e}"}

        # ---- Et si… ? (Iris Plus) : le premier lundi du mois, et la revérification des anciens sujets
        from .et_si import preparer
        for p in preparer(redacteur, client, racine, tend, jour, maintenant, lecture):
            propositions.append(p)
    except Exception as e:   # jamais de passage muet : l'erreur est écrite dans le fichier des brouillons
        etat["erreur"] = f"{type(e).__name__}: {e}\n" + traceback.format_exc()[-1500:]
        print(etat["erreur"])
    finally:
        if propre:
            client.close()

    return enregistrer(etat, "a_relire" if not etat.get("erreur") else "erreur")


def _pannes_24h(s: dict) -> list[str]:
    if s.get("erreur"):
        return [s["erreur"]]
    from .serie_24h import flux_en_panne
    return flux_en_panne(s)


def enregistrer(etat: dict, statut: str) -> dict:
    """Écrit les brouillons tels qu'ils sont. Appelé à chaque étape : un passage coupé laisse quand même
    un fichier qui dit où il s'est arrêté."""
    sortie = {"date": etat["jour"].date().isoformat(), "genere_le": etat["maintenant"].isoformat(timespec="seconds"),
              "statut": statut,
              # L'annonce du jour garde son numéro (celui donné à la rédaction) : elle reste en tête.
              "propositions": sorted(etat["propositions"], key=lambda p: p.get("origine") != "jour_meme"),
              "reserve_une": etat["reserve_une"],
              "sources_tendances": etat["tend"].get("sources"), "journal_redacteur": etat["redacteur"].journal,
              "pistes_reflexion": etat.get("pistes") or [], "marches_publics": etat.get("marches") or [],
              "mercato_candidats": etat.get("mercato") or [],
              "fournisseurs_veille": etat.get("fournisseurs") or {},
              "serie_24h_candidats": (etat.get("serie_24h") or {}).get("candidats") or [],
              "serie_24h_pannes": _pannes_24h(etat.get("serie_24h") or {}),
              "themes_suivis": (etat.get("tend") or {}).get("themes_suivis") or [],
              "a_suivre": a_suivre_recents(etat.get("tend") or {}, etat["jour"].date().isoformat()),
              "rendez_vous": etat.get("rendez_vous") or [],
              "sujets_qui_montent": (etat.get("tend") or {}).get("sujets_qui_montent") or []}
    if etat.get("erreur"):
        sortie["erreur"] = etat["erreur"]
    dossier = etat["racine"] / "redaction" / "propositions"
    dossier.mkdir(parents=True, exist_ok=True)
    (dossier / f"{sortie['date']}.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    (dossier / f"{sortie['date']}.md").write_text(en_markdown(sortie), encoding="utf-8")
    etat["chemin_deja"].write_text(json.dumps({k: sorted(v)[-500:] for k, v in etat["deja"].items()}, ensure_ascii=False, indent=1),
                                   encoding="utf-8")
    return sortie


# ---------------------------------------------------------------- lecture humaine

NOMS = {"une": "À la une", "tous_connectes": "Tous connectés", "detour": "Le Détour",
        "meteo_semaine": "La météo de la semaine (Le Récit de la semaine)",
        "et_si": "Et si… ? (Le Récit de la semaine)", "et_si_verif": "Et si… ? · revérification à six mois"}
FORMATS = {"a_chaud": "À chaud", "bilan": "Bilan"}


def en_markdown(s: dict) -> str:
    l = [f"# Propositions du {s['date']}", "",
         "Brouillons préparés par GitHub selon `redaction/CHARTE.md`. **Rien n'est publié** : à relire, retravailler ou écarter.", ""]
    if s.get("statut") == "en_cours":
        l += ["> ⚠ **Passage interrompu** : la rédaction n'est pas allée au bout (temps dépassé ?). "
              "Voici ce qui était prêt.", ""]
    if s.get("erreur"):
        l += ["> ⚠ **Erreur pendant la rédaction** (détail en bas de page).", ""]
    from .montee import en_markdown as montee_md
    l += montee_md(s.get("sujets_qui_montent") or [])
    for p in s["propositions"]:
        entete = f"## {NOMS[p['rubrique']]}" + (f" · {FORMATS.get(p.get('format'), '')}" if p.get("format") else "")
        if p.get("origine") == "hors_panne":
            entete += " · Sujet du jour (hors panne, repris par la presse)"
        if p.get("origine") == "jour_meme":
            entete += " · Annonce du jour (un fournisseur change ses règles)"
        l += [entete, ""]
        meta = [f"Rédigé par : {p['auteur']}"]
        if p.get("tag_interne"):
            meta.append(f"Tag interne : **{p['tag_interne']}** (jamais affiché sur le site)")
        if p.get("image"):
            meta.append(f"Image : `{p['image']}`")
        l += [" · ".join(meta), ""]
        if p.get("alertes_charte"):
            l += ["**À vérifier**", ""] + [f"- ⚠ {a}" for a in p["alertes_charte"]] + [""]
        a = p.get("article") or {}
        if p["rubrique"] in ("et_si", "et_si_verif"):
            from .et_si import en_markdown as et_si_md
            l += et_si_md(p)
            l += ["<details><summary>Faits fournis au rédacteur</summary>", "", "```json",
                  json.dumps(p.get("fiche"), ensure_ascii=False, indent=1)[:6000], "```", "</details>", ""]
            continue
        if p["rubrique"] == "meteo_semaine":
            from .meteo_brouillon import en_markdown as meteo_md
            l += meteo_md(p)
            continue
        if p["rubrique"] == "detour":
            l += ["_Pour publier : Publier un brouillon → Le Détour, et indiquez les numéros à garder (par exemple 1, 3, 4)._", ""]
            for k, x in enumerate(p.get("liens") or [], 1):
                l.append(f"{k}. **{x['media']}** · {x.get('categorie') or '…'} · [{x['titre']}]({x['url']}) {x.get('mention', '')}".rstrip())
                l.append(f"  {x.get('pourquoi') or '_Pourquoi le lire : à écrire._'}")
            l.append("")
            continue
        if a:
            l += [f"*{a.get('tag', '')}*", "", f"### {re.sub(r'<br/?>', ' / ', a.get('title', ''))}", "", a.get("chapo", ""), ""]
            for titre, champ in (("Le fait inattendu", "fait"), ("La conséquence technologique", "consequence"),
                                 ("Et vous ?" if p["rubrique"] == "tous_connectes" else "La dépendance révélée", "lien")):
                l += [f"**{titre}**", ""] + [f"{x}\n" for x in a.get(champ) or []]
            if a.get("reflexes"):
                l += ["**Le bon réflexe**", ""] + ([a["reflexes_intro"], ""] if a.get("reflexes_intro") else []) \
                    + [f"{i}. {r}" for i, r in enumerate(a["reflexes"], 1)] + [""]
            if a.get("reflexe_de_la_semaine"):
                r = a["reflexe_de_la_semaine"]
                l += [f"**Bon réflexe de la semaine** : {r.get('titre')} {r.get('texte')}", ""]
            if a.get("une_mini"):
                m = a["une_mini"]
                l += ["**En une** : " + " / ".join(f"{k} : {v}" for k, v in m.items()), ""]
            if a.get("dessous"):
                d = a["dessous"]
                l += [f"**Le dessous** (objet : {d.get('objet')}) : {d.get('choc')} — *{d.get('source')}* · loupe : « {d.get('loupe')} »", ""]
            if "concerne" in a:
                l += [f"**Te concerne** : {concerne_en_clair(a.get('concerne'))}", ""]
            if a.get("sources"):
                l += ["**Sources**", ""] + [f"- [{x.get('label')}]({x.get('url')})" for x in a["sources"]] + [""]
            if a.get("a_verifier"):
                l += ["**Points à vérifier signalés par le rédacteur**", ""] + [f"- {x}" for x in a["a_verifier"]] + [""]
        l += [f"<details{' open' if p['auteur'] == 'fiche' else ''}><summary>Faits fournis au rédacteur</summary>", "", "```json",
              json.dumps(p.get("fiche"), ensure_ascii=False, indent=1)[:6000], "```", "</details>", ""]
    if s.get("journal_redacteur"):
        l += ["## Journal du rédacteur", "", "| Service | Modèle | Rubrique | Résultat |", "|---|---|---|---|"]
        l += [f"| {j['service']} | {j['modele']} | {j.get('rubrique') or ''} | {j['resultat'].replace('|', '/')} |"
              for j in s["journal_redacteur"]] + [""]
    if s.get("erreur"):
        l += ["## Erreur", "", "```", s["erreur"], "```", ""]
    if s.get("rendez_vous"):
        l += ["## Le calendrier de Tous connectés", "",
              "_Les rendez-vous où tout le monde se sert de la technologie en même temps (`redaction/calendrier.yaml`). "
              "Une étude trouvée : collez-la dans `redaction/panier.yaml` avec `pour: tous_connectes` et `rendez_vous: <id>`. "
              "Le rédacteur ne le choisit que si la presse ou une étude en parle._", ""]
        for r in s["rendez_vous"]:
            quand = "**en cours**" if r["phase"] == "pendant" else f"dans {r['dans_jours']} jour{'s' if r['dans_jours'] > 1 else ''}"
            l.append(f"- **{r['rendez_vous']}** · {quand} · {r['dates']}")
            l.append(f"  Angle : {r.get('angle') or '…'}")
            if r.get("etudes_du_panier"):
                l += [f"  Étude du panier : [{e['titre'] or e['media']}]({e['url']})" for e in r["etudes_du_panier"]]
            else:
                l.append("  ⚠ Aucune étude dans le panier" + (f" : chercher {r['ou_chercher']}" if r.get("ou_chercher") else "."))
            l += [f"  Presse : [{p['titre']}]({p['url']}) ({p['media']})" for p in r["titres_de_presse"][:2]]
        l.append("")
    if s.get("pistes_reflexion"):
        l += ["## Sujets qui font réfléchir (pistes pour Le Récit de la semaine ou un « Et si… ? »)", "",
              "_Repérés automatiquement : des articles qui touchent à plusieurs débats sur nos dépendances. "
              "Rien n'est rédigé. Une piste qui vous plaît : ajoutez-la à `redaction/panier.yaml` avec `pour: idee`._", ""]
        l += [f"- **{p.get('media') or '?'}** · [{p['titre']}]({p['url']})" + (f" · _{', '.join(p['themes'])}_" if p['themes'] else "")
              + (f" · **rejoint l'idée : {p['sujet']}**" if p.get("sujet") else "") for p in s["pistes_reflexion"]] + [""]
    if s.get("a_suivre"):
        l += ["## À suivre (sites de référence)", "",
              "_Nouveaux articles des 7 derniers jours sur des sites sans flux RSS. Un sujet pour À la une ou Le Détour ; "
              "leurs chiffres se citent toujours avec leur nom._", ""]
        l += [f"- {'🆕 ' if a.get('nouveau') else ''}{a['vu_le']} · **{a['media']}** · [{a['titre']}]({a['url']})"
              + (" (en anglais)" if a.get("langue") == "anglais" else "") for a in s["a_suivre"]]
        l.append("")
    for th in s.get("themes_suivis") or []:
        l += [f"## Thème suivi : {th['nom']}", "",
              "_Articles récents qui croisent l'IA et ce thème (flux du thème, presse grand public, Détour), "
              "hors articles déjà cités par IRIS. Un sujet pour Tous connectés ou À la une : le dire à Claude au « on publie ? »._", ""]
        l += [f"- {a['date']} · **{a['media']}** · [{a['titre']}]({a['url']})" + (" (en anglais)" if a.get("langue") == "anglais" else "")
              for a in th["articles"]] or ["Rien de neuf sur la période."]
        l.append("")
    if s.get("mercato_candidats"):
        from .veille_mercato import lignes_markdown
        l += ["## Candidats au mercato de l'IA (presse et blogs)", "",
              "_Repérés par la veille du mercato (passages à 7 h 23, 12 h 23 et 17 h 23, détail dans `redaction/mercato-candidats.md`). "
              "Un candidat n'est pas un mouvement : lire la source, vérifier que l'annonce est publique, puis l'ajouter "
              "à `iris/mercato.json`. 🆕 = apparu depuis le passage précédent._", ""]
        l += lignes_markdown(s["mercato_candidats"]) + [""]
    fv = s.get("fournisseurs_veille") or {}
    if fv.get("candidats") or any((fv.get("comparateur") or {}).get(k) for k in ("a_reverifier", "pistes")):
        from .veille_fournisseurs import lignes_candidats, lignes_comparateur
        l += ["## Côté fournisseurs : à valider", "",
              "_Repérés par la veille (presse, blogs et pages officielles d'arrêt des modèles ; détail dans "
              "`redaction/fournisseurs-candidats.md`). Jamais un lancement de produit. Pour en ajouter un à la rubrique, "
              "donner son numéro à Claude, qui lit la source et écrit l'annonce. 🆕 = apparu depuis le passage précédent._", ""]
        l += lignes_candidats(fv.get("candidats") or []) or ["Rien de nouveau."]
        l += ["", "## Sur qui compter ? : à revérifier", ""] + lignes_comparateur(fv.get("comparateur") or {})
    if s.get("serie_24h_candidats") or s.get("serie_24h_pannes"):
        from .serie_24h import lignes_markdown as lignes_24h
        l += ["## Candidats pour « 24 h chez… » (Le Détour)", "",
              "_Des vidéos et des reportages où une entreprise montre son travail avec l'IA. Un épisode toutes les deux "
              "semaines, choisi à la main : une vidéo vous plaît, envoyez-la à Claude, qui rédige l'épisode en trois temps. "
              "🆕 = apparu depuis la veille._", ""]
        l += lignes_24h(s.get("serie_24h_candidats") or []) or ["Rien de neuf sur les 14 derniers jours."]
        if s.get("serie_24h_pannes"):
            l.append("")
            l.append("**Chaînes à vérifier** (dans `config/redaction.yaml`, bloc `serie_24h`) : " + " · ".join(s["serie_24h_pannes"]))
        l.append("")
    if s.get("marches_publics"):
        attrib = [a for a in s["marches_publics"] if a["type"] == "attribution"]
        appels = [a for a in s["marches_publics"] if a["type"] != "attribution"]
        l += ["## Marchés publics de l'IA (BOAMP, TED)", "",
              "_Un marché attribué est une signature officielle : candidat au mercato (« C'est signé. », OFFICIEL), "
              "après lecture de l'avis. Un appel d'offres en cours n'est pas un choix : rien n'est signé._", ""]
        def ligne(a):
            qui = f" · cite : **{', '.join(a['fournisseurs'])}**" if a.get("fournisseurs") else ""
            tit = f" · titulaire : {a['titulaire']}" if a.get("titulaire") else ""
            lim = f" · réponses jusqu'au {a['date_limite']}" if a.get("date_limite") else ""
            return f"- {a['date']} · **{a['acheteur'] or '?'}** ({a['base']}{', ' + a['pays'] if a.get('pays') else ''}) : [{a['objet']}]({a['url']}){tit}{qui}{lim}"
        if attrib:
            l += ["**Attribués : candidats au mercato**", ""] + [ligne(a) for a in attrib] + [""]
        if appels:
            l += ["**Appels d'offres en cours : à surveiller**", ""] + [ligne(a) for a in appels] + [""]
    if s.get("reserve_une"):
        l += ["## En réserve pour À la une", ""] + [f"- {r['titre']} ({r['tag_interne']})" for r in s["reserve_une"]] + [""]
    return "\n".join(l)
