"""La veille de « Côté fournisseurs » et de « Sur qui compter ? » (IRIS raconte).

Passe avec la veille du mercato (python -m sonde veille-mercato, 3 fois par jour), sur les mêmes articles :

1. Côté fournisseurs : ce qui change chez ceux qui vendent l'IA (prix, fin de service, données, alliance,
   confiance). Deux sources :
   - la presse et les blogs déjà lus par la veille du mercato : un fournisseur dans le TITRE, et un mot qui dit
     ce qui change. Jamais un lancement de produit ;
   - les pages officielles des fournisseurs (arrêts de modèles, journaux de modifications) : une ligne nouvelle
     depuis le passage précédent est signalée, avec la ligne elle-même.
2. Sur qui compter ? : une fois par semaine, les sources du comparateur (iris/comparateur.json) sont relues ;
   une page qui a changé est « à revérifier ». Et, à chaque passage, la presse qui pourrait changer une note
   (région européenne, Cloud Act, modèle ouvert, format d'appel compatible).

Des CANDIDATS seulement (public/fournisseurs-candidats.json, redaction/fournisseurs-candidats.md, et une
section dans les brouillons du matin). Rien n'entre dans iris/fournisseurs.json ni dans le comparateur sans
lecture de la source par la rédaction.
"""
from __future__ import annotations

import hashlib
import html as html_mod
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from .actualites import ENTETES, _plat
from .veille_mercato import FOURNISSEURS, HORS_SUJET, PARTENARIAT, RUMEUR, fournisseurs_cites

# Ce qu'un fournisseur bloque, limite ou interdit à ses clients (dans un titre).
USAGES = (r"\brestrict\w*|\bbrid(e|er|era|ent)\b|\bblock(s|ing)?\b|\bbloqu(e|er|era|ent|eront)\b|\binterdi(t|ra|re|sent)\b|"
          r"\bprohibit\w*|\bban(s|ning)\b|\blimit(e|er|era|s|ing)\b|\brefus(e|er|era|es|ing)\b|\bsafeguards?\b|\bgarde-fous?\b|"
          r"\busage polic\w*|\bregles d.usage\b|\bn.autorise\w* plus\b|\bno longer (allow|available|support)\w*|"
          r"\bcuts? off\b|\bcoupe l.acces\b|\bsupported (countries|regions)\b")
# Là, c'est le fournisseur qui subit (« ChatGPT bloqué par l'Italie ») : pas un changement imposé à ses clients.
USAGES_SUBIS = r"\b(bloque|interdit|restreint|blocked|banned|restricted)\w* (par|by|en|in)\b"

# Ce qui change, dans l'ordre où on le cherche (le premier trouvé donne l'étiquette).
ETIQUETTES = {
    "fin": (r"\bdeprecat\w*|\bretire\w*|\bretirement\b|\bsunset\w*|\bshut(s|ting)? down\b|\bshutdown\b|\bend[- ]of[- ]life\b|"
            r"\bdiscontinu\w*|\bfin de (service|vie|support)\b|\barret\w* (de|du|des)\b|\bs.arrete\w*|\bsupprim\w*|"
            r"\bphas\w* out\b|\bwind\w* down\b|\bmet fin\b|\bmettra fin\b|\bkill\w* off\b"),
    "prix": (r"\bprix\b|\btarif\w*|\bpric(e|es|ing)\b|\bprice (hike|increase|cut)s?\b|\bplus cher\b|\bmoins cher\b|\bcheaper\b|"
             r"\bfactur\w*|\bbilling\b|\babonnement\w*|\bsubscription (price|cost|fee)s?\b|\bquotas?\b|\brate limits?\b|"
             r"\bhausse\b|\bbaisse\b|\bgratuit\w* (fin|plus)\b|\bno longer free\b|\bpaywall\w*"),
    "donnees": (r"\bdata residency\b|\bresidence des donnees\b|\blocalisation des donnees\b|\bregion (europeenne|ue)\b|"
                r"\beu (region|data|data boundary)\b|\bdata boundary\b|\bsouverain\w*|\bsovereign\w*|\bon-prem\w*|"
                r"\bsur site\b|\bcentres? de donnees (des|de ses|de leurs) clients\b|\bcustomers?. (own )?data ?cent\w*|"
                r"\bair-gapped\b|\bheberg\w* en (europe|france)\b|\bhosted in (the )?(eu|europe)\b|\bsecnumcloud\b|"
                r"\bzero data retention\b|\b(data|donnees) retention\b|\bconservation des donnees\b|"
                r"\bentrain\w* (sur|avec) (vos|les|leurs) donnees\b|\btrain\w* on (your|customer|user)s?.? data\b"),
    "confiance": (r"\bfuites?\b|\bbreach\w*|\bleak\w*|\bpiratage\b|\bhack\w*|\bfailles?\b|\bvulnerab\w*|\bproces\b|"
                  r"\blawsuits?\b|\bsued\b|\bpoursuit\w*|\bamendes?\b|\bfined\b|\bsanction\w*|\bcnil\b|\bcertifi\w*|"
                  r"\bsoc ?2\b|\biso ?27001\b|\bsub-?processors?\b|\bsous-traitants?\b|\bconditions d.utilisation\b|"
                  r"\bterms of (service|use)\b|\bprivacy policy\b|\bpolitique de confidentialite\b|\bcloud act\b"),
    "usages": USAGES,
    "alliance": PARTENARIAT + (r"|\bacqui(res?|red|sition)\b|\brach[eè]t\w*|\brachat\b|\bmerg\w*|\bfusion\w*|\balliance\b|"
                               r"\bs.allie\w*|\bjoint venture\b"),
}
POIDS = {"fin": 3, "prix": 3, "donnees": 3, "usages": 3, "confiance": 2, "alliance": 1}
# Un lancement de produit n'est jamais une annonce de Côté fournisseurs (sauf s'il change un prix, arrête un
# service ou touche aux données : « OpenAI lance… et arrête GPT-5 »).
LANCEMENT = (r"\blance\w*|\blaunch\w*|\bunveil\w*|\bdevoile\w*|\bintroduc\w*|\bnouveau modele\b|\bnew model\b|"
             r"\breleas\w*|\bdebarque\w*|\barrive (sur|dans|en)\b|\bpreview\b|\bbeta\b")
# Les critères du comparateur que la presse peut faire bouger.
CRITERES = {
    "donnees_ue": ("Données en Europe", ETIQUETTES["donnees"]),
    "loi": ("Lois étrangères", r"\bcloud act\b|\bfisa\b|\bloi (chinoise|americaine|extraterritoriale)\b|\bchinese law\b|"
                               r"\bnational (intelligence|security) law\b|\bextraterritorial\w*|\bacqui(res?|red|sition)\b|\brachat\b|\brach[eè]t\w*"),
    "ouverts": ("Réversibilité (modèles ouverts)", r"\bopen[- ]weights?\b|\bopen[- ]source\w*|\bpoids ouverts\b|\bmodeles? ouverts?\b|"
                                                  r"\bapache 2|\bmit licen[cs]e\b|\bopen model\w*"),
    "api_standard": ("Réversibilité (format d'appel)", r"\bopenai[- ]compatib\w*|\bcompatible (avec )?(l.)?api (d.)?openai\b|"
                                                       r"\bopenai api compatib\w*|\bdrop-in replacement\b"),
}
# Jamais dans IRIS : les contenus payés par une marque (« partner content », publi-rédactionnel) et les faits
# divers (la charte). Repérés à l'adresse de la page ou au titre.
SPONSORISE_URL = (r"partner-content|sponsored|/sponsor|brandvoice|brand-studio|paid-content|paidpost|advertorial|"
                  r"publi-?redactionnel|contenu-sponsorise|contenu-partenaire|/partenaire")
SPONSORISE_TITRE = r"\bsponsored\b|\bsponsoris\w*|\bpubli-?redactionnel\b|\ben partenariat avec\b|\bbrought to you by\b|\bpromoted\b"
FAITS_DIVERS = (r"\bshooting\w*|\bfusillade\w*|\bmeurtre\w*|\bmurder\w*|\bsuicid\w*|\btue\w? |\bkilled\b|\bdeaths?\b|"
                r"\bdeces\b|\bmort (de|d.un|d.une)\b|\battentat\w*|\bagression\w*|\bviol\b|\brape\b|\bkidnap\w*|\benlevement\w*|"
                r"\bhomicide\w*|\bterroris\w*|\bmassacre\w*|\bstabbing\b")


def hors_charte(article: dict) -> str | None:
    """« sponsorisé » ou « fait divers » si l'article n'a pas sa place dans IRIS, sinon None."""
    url = (article.get("url") or "").lower()
    titre = _plat(article.get("titre") or "")
    if re.search(SPONSORISE_URL, url) or re.search(SPONSORISE_TITRE, titre):
        return "sponsorisé"
    if re.search(FAITS_DIVERS, titre + " "):
        return "fait divers"
    return None


# Fournisseurs du comparateur absents de la liste du mercato.
EN_PLUS = {"Cloud Temple": r"\bcloud temple\b", "STACKIT": r"\bstackit\b"}


def _empreinte(t: str) -> str:
    return hashlib.sha256(t.encode("utf-8")).hexdigest()[:16]


def texte_de_page(html: str) -> list[str]:
    """Le texte d'une page, ligne par ligne (sans menus, scripts ni styles), pour repérer ce qui a changé."""
    h = re.sub(r"(?is)<(script|style|noscript|svg|nav|footer|header)\b.*?</\1>", " ", html or "")
    h = re.sub(r"(?i)<(br|/p|/li|/tr|/h\d|/div|/td|/th|/dt|/dd|/section|/article)\b[^>]*>", "\n", h)
    h = re.sub(r"<[^>]+>", " ", h)
    h = html_mod.unescape(h)
    lignes = []
    for l in h.split("\n"):
        l = re.sub(r"\s+", " ", l).strip()
        if 8 <= len(l) <= 400:
            lignes.append(l)
    return lignes


def _lire_page(client: httpx.Client, url: str) -> tuple[list[str] | None, str]:
    try:
        r = client.get(url)
    except httpx.HTTPError as e:
        return None, f"injoignable ({type(e).__name__})"
    if r.status_code != 200:
        return None, f"HTTP {r.status_code}"
    lignes = texte_de_page(r.text)
    if len(lignes) < 5:
        return None, "page vide pour un robot (contenu chargé par JavaScript ?)"
    return lignes, "ok"


def nouveautes(lignes: list[str], avant: dict | None, n: int = 6) -> list[str] | None:
    """Les lignes apparues depuis le passage précédent (None au premier passage : on ne fait que noter la page)."""
    if not avant or not avant.get("lignes"):
        return None
    vues = set(avant["lignes"])
    neuves, deja = [], set()
    for l in lignes:
        e = _empreinte(l)
        if e not in vues and e not in deja:
            deja.add(e)
            neuves.append(l)
    # D'abord les lignes qui parlent d'une date ou d'un arrêt : c'est ce qui intéresse la rubrique.
    neuves.sort(key=lambda l: not re.search(r"\b20\d\d\b|\b\d{1,2} (janv|f[ée]v|mars|avr|mai|juin|juil|ao[uû]t|sept|oct|nov|d[ée]c)|"
                                            r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}\b|"
                                            + ETIQUETTES["fin"], _plat(l), re.I))
    return neuves[:n]


def etiquette_de(titre: str) -> str | None:
    t = _plat(titre)
    for e, motif in ETIQUETTES.items():
        if re.search(motif, t, re.I):
            return e
    return None


def _motifs_fournisseurs() -> dict:
    # Côté fournisseurs parle aussi des clouds qui revendent l'IA : AWS (pas seulement Bedrock).
    return {**FOURNISSEURS, "Amazon (AWS)": r"\bbedrock\b|\baws\b|amazon web services", **EN_PLUS}


def analyser(article: dict) -> dict | None:
    """Un article → une annonce candidate pour Côté fournisseurs (ou None)."""
    titre_brut = article.get("titre") or ""
    titre = _plat(titre_brut)
    if not titre or re.search(HORS_SUJET, titre) or hors_charte(article):
        return None
    fz = [n for n, m in _motifs_fournisseurs().items() if re.search(m, titre, re.I)]
    if not fz:
        return None
    e = etiquette_de(titre_brut)
    if not e:
        return None
    if re.search(LANCEMENT, titre) and e not in ("fin", "prix", "donnees"):
        return None
    # Un usage limité : il faut que ce soit le fournisseur qui limite (il est nommé avant le verbe).
    if e == "usages" and (re.search(USAGES_SUBIS, titre) or not any(
            re.search(f"(?:{_motifs_fournisseurs()[n]}).{{0,80}}?(?:{USAGES})", titre, re.I) for n in fz)):
        return None
    # Une alliance, c'est entre deux fournisseurs (OVHcloud × Qwant × Shadow). Un client qui signe avec un
    # fournisseur, c'est le mercato.
    if e == "alliance" and len(fz) < 2:
        return None
    alertes = []
    if re.search(RUMEUR, titre):
        alertes.append("Ressemble à une rumeur ou à un projet : il faut une annonce officielle ou un média reconnu.")
    if e == "confiance" and re.search(r"\bpanne\b|\boutage\b|\bdown\b", titre):
        alertes.append("Une panne : la sonde d'IRIS la mesure déjà, à garder seulement si elle change la confiance.")
    return {"source": "presse", "media": article.get("media"), "titre": titre_brut, "url": article.get("url"),
            "date": article.get("date"), "langue": article.get("langue"), "etiquette": e, "fournisseurs": fz,
            "score": POIDS[e] + (1 if len(fz) > 1 else 0) - (2 if alertes else 0), "alertes": alertes}


def deja_publie(c: dict, annonces: dict) -> str | None:
    """Une annonce déjà dans iris/fournisseurs.json : même source, ou même fournisseur avec la même étiquette."""
    for a in annonces.get("annonces") or []:
        if c.get("url") and (a.get("source") or {}).get("url") == c["url"] and c.get("source") != "page officielle":
            return f"{a.get('qui')} ({a.get('date')})"
    if c.get("source") == "annonce officielle":
        return None                       # une nouvelle annonce du même fournisseur reste une nouvelle
    for a in annonces.get("annonces") or []:
        if a.get("etiquette") != c.get("etiquette"):
            continue
        qui = _plat(str(a.get("qui", "")))
        if any(_plat(f).split(" ")[0] in qui for f in c.get("fournisseurs") or []):
            return f"{a.get('qui')} ({a.get('date')})"
    return None


def pistes_comparateur(articles: list[dict], comparateur: dict) -> list[dict]:
    """La presse qui pourrait changer une note du comparateur : un fournisseur évalué + un critère."""
    motifs = _motifs_fournisseurs()
    corresp = {"Qwen (Alibaba)": "Alibaba (Qwen)", "STACKIT (groupe Schwarz)": "STACKIT"}
    evalues = {}
    for f in comparateur.get("fournisseurs") or []:
        cle = corresp.get(f["nom"], f["nom"])
        motif = motifs.get(cle) or re.escape(_plat(f.get("court") or f["nom"]))
        evalues[f.get("court") or f["nom"]] = motif
    pistes, vus = [], set()
    for a in articles:
        titre = _plat(a.get("titre") or "")
        if not titre or re.search(HORS_SUJET, titre) or hors_charte(a) or a.get("url") in vus:
            continue
        qui = [n for n, m in evalues.items() if re.search(m, titre, re.I)]
        if not qui:
            continue
        for cle, (nom, motif) in CRITERES.items():
            if re.search(motif, titre, re.I):
                vus.add(a.get("url"))
                pistes.append({"media": a.get("media"), "titre": a.get("titre"), "url": a.get("url"), "date": a.get("date"),
                               "langue": a.get("langue"), "fournisseurs": qui, "critere": cle, "critere_nom": nom})
                break
    return pistes


def _charger(chemin: Path) -> dict:
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def veiller(conf: dict, racine: Path, articles: list[dict], client: httpx.Client | None = None,
            maintenant: datetime | None = None, forcer_comparateur: bool = False) -> dict:
    maintenant = maintenant or datetime.now(timezone.utc)
    v = conf.get("fournisseurs_veille") or {}
    propre = client is None
    client = client or httpx.Client(timeout=30, follow_redirects=True, headers=ENTETES)
    public = racine / "public"
    public.mkdir(parents=True, exist_ok=True)
    chemin = public / "fournisseurs-candidats.json"
    avant = _charger(chemin)
    premiere_vue = {c["url"]: c.get("vu_le") for c in avant.get("candidats") or [] if c.get("url")}
    annonces = _charger(racine / "iris" / "fournisseurs.json")
    comparateur = _charger(racine / "iris" / "comparateur.json")
    pages_avant = _charger(public / "fournisseurs-pages.json")
    try:
        # 1. La presse et les blogs
        candidats, titres = [], set()
        for a in articles:
            c = analyser(a)
            if not c or _plat(c["titre"]) in titres:
                continue
            titres.add(_plat(c["titre"]))
            candidats.append(c)

        # 2. Les pages officielles des fournisseurs
        etats, pages = {}, {}
        for p in v.get("pages") or []:
            lignes, etat = _lire_page(client, p["url"])
            etats[p["nom"]] = etat
            if lignes is None:
                if p["url"] in pages_avant:
                    pages[p["url"]] = pages_avant[p["url"]]
                continue
            neuves = nouveautes(lignes, pages_avant.get(p["url"]), n=60)
            pages[p["url"]] = {"nom": p["nom"], "lu_le": maintenant.isoformat(timespec="minutes"),
                               "lignes": sorted({_empreinte(l) for l in lignes})[:5000]}
            if neuves and not p.get("etiquette"):
                # Un journal des modifications annonce surtout des nouveautés : on ne garde que les lignes qui
                # parlent d'un arrêt, d'un prix, des données ou de la confiance (jamais d'un lancement).
                neuves = [l for l in neuves if etiquette_de(l) in ("fin", "prix", "donnees", "confiance")]
            neuves = (neuves or [])[:6]
            if neuves:
                candidats.append({"source": "page officielle", "media": p["nom"], "titre": f"{p['nom']} : la page a changé",
                                  "url": p["url"], "date": maintenant.isoformat(timespec="minutes"),
                                  "etiquette": p.get("etiquette") or (etiquette_de(" ".join(neuves)) or "fin"),
                                  "fournisseurs": [p.get("fournisseur") or p["nom"]], "lignes": neuves,
                                  "score": 4, "alertes": []})
        # 2 bis. Les annonces des fournisseurs, ouvertes une par une : le titre ne dit pas toujours ce qui change.
        if (conf.get("annonce_du_jour") or {}).get("actif"):
            from .annonce_du_jour import annonces_officielles
            neuves, pages["_annonces"], e2 = annonces_officielles(client, conf, articles, pages_avant.get("_annonces") or {}, maintenant)
            etats.update(e2)
            adresses = {c["url"] for c in neuves}
            candidats = [c for c in candidats if c["url"] not in adresses] + neuves
        elif "_annonces" in pages_avant:
            pages["_annonces"] = pages_avant["_annonces"]
        # Une page modifiée reste signalée 7 jours (le temps que la rédaction la lise).
        for c in avant.get("candidats") or []:
            if c.get("source") in ("page officielle", "annonce officielle") and c.get("url") not in {x["url"] for x in candidats}:
                vu = c.get("vu_le") or c.get("date") or ""
                try:
                    recent = maintenant - datetime.fromisoformat(vu) < timedelta(days=7)
                except ValueError:
                    recent = False
                if recent:
                    candidats.append(c)
        (public / "fournisseurs-pages.json").write_text(json.dumps(pages, ensure_ascii=False), encoding="utf-8")

        for c in candidats:
            c["deja"] = deja_publie(c, annonces)
            c["nouveau"] = bool(avant) and c["url"] not in premiere_vue
            c["vu_le"] = premiere_vue.get(c["url"]) or c.get("vu_le") or maintenant.isoformat(timespec="minutes")
        candidats.sort(key=lambda c: (c["deja"] is None, c["score"], c.get("date") or ""), reverse=True)

        # 3. Sur qui compter ? : la presse à chaque passage, les sources une fois par semaine
        cmp_chemin = public / "comparateur-veille.json"
        cmp_avant = _charger(cmp_chemin)
        actif = v.get("comparateur_actif", True)   # la rubrique peut être retirée du site (config)
        if not actif:
            comparateur = {}
        cmp = {"pistes": pistes_comparateur(articles, comparateur)[: v.get("max_pistes", 10)],
               "derniere_relecture": cmp_avant.get("derniere_relecture"),
               "a_reverifier": cmp_avant.get("a_reverifier") or [], "illisibles": cmp_avant.get("illisibles") or [],
               "sources": cmp_avant.get("sources") or {}}
        try:
            ecart = maintenant - datetime.fromisoformat(cmp["derniere_relecture"]) if cmp["derniere_relecture"] else None
        except ValueError:
            ecart = None
        if not actif:
            cmp.update(a_reverifier=[], illisibles=[])
        elif forcer_comparateur or ecart is None or ecart >= timedelta(days=v.get("relecture_jours", 7)) - timedelta(hours=6):
            a_rev, illisibles, sources = [], [], {}
            for f in comparateur.get("fournisseurs") or []:
                for s in f.get("sources") or []:
                    lignes, etat = _lire_page(client, s["url"])
                    if lignes is None:
                        illisibles.append({"fournisseur": f.get("court") or f["nom"], "titre": s.get("titre"), "url": s["url"], "etat": etat})
                        if s["url"] in cmp["sources"]:
                            sources[s["url"]] = cmp["sources"][s["url"]]
                        continue
                    neuves = nouveautes(lignes, cmp["sources"].get(s["url"]), n=5)
                    sources[s["url"]] = {"lignes": sorted({_empreinte(l) for l in lignes})[:5000]}
                    if neuves:
                        a_rev.append({"fournisseur": f.get("court") or f["nom"], "titre": s.get("titre"), "url": s["url"], "lignes": neuves})
            cmp.update(derniere_relecture=maintenant.isoformat(timespec="minutes"), a_reverifier=a_rev,
                       illisibles=illisibles, sources=sources)
        cmp_chemin.write_text(json.dumps(cmp, ensure_ascii=False), encoding="utf-8")
    finally:
        if propre:
            client.close()

    sortie = {"genere_le": maintenant.isoformat(timespec="seconds"), "pages": etats,
              "candidats": candidats[: v.get("max", 20)],
              "comparateur": {k: cmp[k] for k in ("pistes", "derniere_relecture", "a_reverifier", "illisibles")}}
    chemin.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    (racine / "redaction").mkdir(parents=True, exist_ok=True)
    (racine / "redaction" / "fournisseurs-candidats.md").write_text(en_markdown(sortie), encoding="utf-8")
    return sortie


NOMS = {"prix": "prix", "fin": "fin de service", "donnees": "données", "alliance": "alliance", "confiance": "confiance",
        "usages": "usages limités"}


def lignes_candidats(candidats: list[dict]) -> list[str]:
    l = []
    for i, c in enumerate(candidats, 1):
        neuf = "🆕 " if c.get("nouveau") else ""
        lang = " (en anglais)" if c.get("langue") == "anglais" else ""
        l.append(f"{i}. {neuf}{(c.get('date') or '')[:10]} · **{NOMS.get(c['etiquette'], c['etiquette'])}** · "
                 f"{', '.join(c['fournisseurs'])} · {c['media']} : [{c['titre']}]({c['url']}){lang}")
        for x in c.get("lignes") or []:
            l.append(f"   ↳ nouveau sur la page : « {x[:220]} »")
        if c.get("deja"):
            l.append(f"   ↳ déjà dans Côté fournisseurs : {c['deja']}. Vérifier s'il y a du nouveau.")
        for a in c.get("alertes") or []:
            l.append(f"   ⚠ {a}")
    return l


def lignes_comparateur(cmp: dict) -> list[str]:
    l = []
    if cmp.get("a_reverifier"):
        l += ["**Sources qui ont changé depuis la dernière relecture** (à revérifier dans le Sheet « faits à valider ») :", ""]
        for x in cmp["a_reverifier"]:
            l.append(f"- **{x['fournisseur']}** · [{x['titre']}]({x['url']})")
            l += [f"  ↳ « {y[:220]} »" for y in x.get("lignes") or []]
        l.append("")
    if cmp.get("pistes"):
        l += ["**Dans la presse, ce qui pourrait changer une note :**", ""]
        l += [f"- {(p.get('date') or '')[:10]} · **{', '.join(p['fournisseurs'])}** · critère « {p['critere_nom']} » · "
              f"{p['media']} : [{p['titre']}]({p['url']})" + (" (en anglais)" if p.get("langue") == "anglais" else "")
              for p in cmp["pistes"]]
        l.append("")
    if cmp.get("illisibles"):
        l.append("_Sources que le robot n'a pas pu lire (à vérifier à la main) : "
                 + " · ".join(f"{x['fournisseur']}, {x['titre']} ({x['etat']})" for x in cmp["illisibles"]) + "._")
        l.append("")
    if not l:
        l = ["Rien à revérifier : les sources n'ont pas changé, et la presse ne parle d'aucun critère.", ""]
    return l


def en_markdown(s: dict) -> str:
    cmp = s.get("comparateur") or {}
    rel = (cmp.get("derniere_relecture") or "")[:16].replace("T", " à ")
    l = ["# Veille de Côté fournisseurs et de Sur qui compter ?", "",
         f"Dernier passage : {s['genere_le'][:16].replace('T', ' à ')} UTC.", "",
         "## Côté fournisseurs : à valider", "",
         "_Des candidats, pas des annonces : rien n'entre dans `iris/fournisseurs.json` sans lecture de la source. "
         "Jamais un lancement de produit : seulement ce qui change un prix, un service, des données ou la confiance. "
         "Pour en ajouter un, donnez son numéro à Claude. 🆕 = apparu depuis le passage précédent._", ""]
    l += lignes_candidats(s.get("candidats") or []) or ["Rien de nouveau sur la période."]
    pannes = {k: e for k, e in (s.get("pages") or {}).items() if e != "ok"}
    if pannes:
        l += ["", "_Pages officielles non lues : " + " · ".join(f"{k} ({e})" for k, e in pannes.items()) + "._"]
    l += ["", "## Sur qui compter ? : à revérifier", "",
          f"_Les sources du comparateur sont relues une fois par semaine (dernière relecture : {rel or 'pas encore'} UTC). "
          "Une note ne change qu'après validation dans le Sheet « faits à valider »._", ""]
    l += lignes_comparateur(cmp)
    return "\n".join(l) + "\n"


def a_signaler(racine: Path, n: int = 10) -> dict:
    """Pour les brouillons du matin."""
    s = _charger(racine / "public" / "fournisseurs-candidats.json")
    return {"candidats": (s.get("candidats") or [])[:n], "comparateur": s.get("comparateur") or {}}


def notification(s: dict) -> dict | None:
    neufs = [c for c in s.get("candidats") or [] if c.get("nouveau") and not c.get("deja") and not c.get("alertes")
             and c.get("score", 0) >= 3]
    if not neufs:
        return None
    p = neufs[0]
    titre = ("Côté fournisseurs : une annonce à vérifier" if len(neufs) == 1
             else f"Côté fournisseurs : {len(neufs)} annonces à vérifier")
    texte = f"{p['media']} · {p['titre']}" + (f" (et {len(neufs) - 1} autre{'s' if len(neufs) > 2 else ''})" if len(neufs) > 1 else "")
    return {"action": "signaler", "titre": titre, "texte": texte[:240], "url": "/pilotage.html#veille",
            "elements": [{k: c.get(k) for k in ("media", "titre", "url", "date", "etiquette", "fournisseurs")} for c in neufs],
            "silencieux": True}      # rangés sans notification : la revue du matin les vérifie d'abord, comme pour le mercato
