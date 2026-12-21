"""La veille du mercato de l'IA : repérer dans la presse les entreprises qui choisissent, changent ou quittent
un fournisseur d'IA. Elle propose des CANDIDATS ; rien n'entre au mercato (iris/mercato.json) sans relecture.

    python -m sonde veille-mercato   → public/mercato-candidats.json et redaction/mercato-candidats.md

Le tri ne lit que le titre et le résumé donnés par le flux RSS :
  1. un fournisseur ou un modèle d'IA est cité ;
  2. un verbe de mouvement est présent (choisit, adopte, passe à, quitte, remplace, signe avec…) ;
  3. pas de mot hors sujet (levée de fonds, Bourse, test produit…).
Un titre qui sent la rumeur (« selon des sources », « en discussion ») est gardé mais signalé : la charte
n'admet au mercato qu'une annonce publique ou un média reconnu.
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from .actualites import ENTETES, _plat
from .tendances import lire_flux

# Fournisseurs et modèles reconnus (on garde le nom affiché à gauche).
FOURNISSEURS = {
    "Mistral AI": r"\bmistral\b|\bcodestral\b",
    "OpenAI": r"\bopenai\b|\bchatgpt\b|\bgpt-?\d",
    # « Claude » seul est aussi un prénom (Claude Guéant…) : il faut un mot d'IA dans le même texte.
    "Anthropic": r"\banthropic\b|\bclaude (ai|code|opus|sonnet|haiku|pro|max|enterprise)\b|"
                 r"\bclaude\b(?=.*\b(ia|ai|chatbot|modeles?|models?|assistants?|agents?|llm)\b)",
    "Google": r"\bgemini\b|\bgemma\b|google cloud|\bvertex ai\b|google deepmind",
    "Microsoft": r"\bcopilot\b|azure openai|azure ai foundry",
    "Meta": r"\bllama\b|\bmeta ai\b",
    "Amazon (AWS)": r"\bbedrock\b",
    "xAI": r"\bxai\b|\bgrok\b",
    "DeepSeek": r"\bdeepseek\b",
    "Alibaba (Qwen)": r"\bqwen\b|\balibaba cloud\b",
    "Moonshot (Kimi)": r"\bkimi\b|\bmoonshot\b",
    "Zhipu (GLM)": r"\bglm-?\d|\bzhipu\b|\bz\.ai\b",
    "Nvidia": r"\bnemotron\b",
    "Cohere": r"\bcohere\b",
    "Aleph Alpha": r"\baleph alpha\b",
    "LightOn": r"\blighton\b",
    "Perplexity": r"\bperplexity\b",
    "Hugging Face": r"\bhugging ?face\b",
    "OVHcloud": r"\bovh(cloud)?\b",
    "Scaleway": r"\bscaleway\b",
    "IONOS": r"\bionos\b",
    "Cloud Temple": r"\bcloud temple\b",
    "STACKIT": r"\bstackit\b",
}
# Ce que la phrase raconte : un changement (on quitte quelqu'un) ou un nouveau client.
CHANGEMENT = (r"\bquitt\w*|\babandonn\w*|\bremplac\w*|\bdelaiss\w*|\bpass\w* (a|au|aux|sur|chez) |\bmigr\w*|"
              r"\bbascul\w*|\brenonce\w*|\bdivorce|\binternalis\w*|\bswitch\w*|\bditch\w*|\bdump\w*|\bdrop\w* |"
              r"\breplac\w*|\bmov\w* (to|away)|\bmigrat\w*|\babandon\w*|\bin-house\b|\bbreaks? up\b|\bpart\w* ways\b")
CLIENT = (r"\bchoisi\w*|\bopte\w* pour|\badopt\w*|\bsign\w* (avec|un accord|un partenariat|un contrat|with|a deal|an agreement)|"
          r"\bpartenariat\b|\bs.associe\w*|\bdeploi\w*|\bdeploy\w*|\bgeneralis\w*|\bselectionn\w*|\bretient\b|"
          r"\bs.appuie sur\b|\bchoos\w*|\bpicks?\b|\bselect\w*|\bpartner\w* with|\bpartnership\b|\bteams? up\b|"
          r"\btaps?\b|\brolls? out\b|\bsigns?\b|\bstrikes? (a )?deal\b|\binks?\b|\bpowered by\b|\bbuilds? (on|with)\b")
HORS_SUJET = (r"\blevee de fonds\b|\bleve \d|\bfundrais\w*|\bfunding round\b|\braises? \$|\bvalorisation\b|\bvaluation\b|"
              r"\bbourse\b|\bstock\b|\bshares?\b|\bearnings\b|\bresultats (trimestriels|annuels)\b|\bipo\b|"
              r"\btest\b|\bessai\b|\breview\b|\bcode promo\b|\bbon plan\b|\bblack friday\b|\bcyber monday\b|"
              r"\btutori\w*|\bhow to\b|\bcomment (utiliser|installer)\b|\brecrut\w*|\bhiring\b|\bjob\b")
PARTENARIAT = r"\bsign\w* (avec|un accord|un partenariat|un contrat|with|a deal)|\bpartenariat\b|\bs.associe\w*|\bpartner\w* with|\bpartnership\b|\bteams? up\b|\bstrikes? (a )?deal\b"
RUMEUR = (r"\bselon des sources\b|\bselon nos informations\b|\ben discussion\w*\b|\bpourrait\b|\bnegocie\w*\b|\brumeur\w*\b|"
          r"\breportedly\b|\bin talks\b|\bsources say\b|\bpeople familiar\b|\bconsidering\b|\bmay\b|\bcould\b|\bplans? to\b")


def fournisseurs_cites(texte: str) -> list[str]:
    t = _plat(texte)
    return [nom for nom, motif in FOURNISSEURS.items() if re.search(motif, t, re.I)]


# Sur le blog d'un fournisseur, ses clients se racontent sans le nommer : « Acme builds… with… ».
CLIENT_BLOG = r"\bbuilds?\b|\bbuilt\b|\buses?\b|\busing\b|\bpowers?\b|\bscales?\b|\btransforms?\b|\bbrings?\b|\bhelps?\b"


def analyser(article: dict, fournisseur_du_flux: str | None = None) -> dict | None:
    """Un article → un candidat au mercato (ou None). `fournisseur_du_flux` : le flux est le blog de ce fournisseur."""
    texte = f"{article.get('titre') or ''} {article.get('resume') or ''}"
    t = _plat(texte)
    titre = _plat(article.get("titre") or "")
    if re.search(HORS_SUJET, titre):
        return None
    fz = fournisseurs_cites(texte)
    if fournisseur_du_flux:
        if not re.search(CLIENT_BLOG + "|" + CLIENT, titre):
            return None
        return {"media": article.get("media"), "titre": article.get("titre"), "url": article.get("url"),
                "date": article.get("date"), "resume": article.get("resume"), "langue": article.get("langue"),
                "fournisseurs": [fournisseur_du_flux] + [f for f in fz if f != fournisseur_du_flux],
                "type": "annonce du fournisseur", "score": 1,
                "alertes": ["Annonce du fournisseur lui-même : vérifier que le client confirme, et ce qu'il quitte."]}
    if not fz:
        return None
    # Le verbe doit être DANS LE TITRE (le résumé seul donnait trop de fausses alertes),
    # et le fournisseur doit être celui qu'on choisit ou qu'on quitte, donc cité APRÈS le verbe :
    # « Revolut abandonne OpenAI » oui ; « Anthropic remplace Claude Dispatch » ou « ChatGPT et Gemini
    # passent au filigrane » non (le fournisseur parle de lui-même). Exception : les partenariats
    # (« Mistral signe avec CMA CGM »), où le fournisseur peut être cité en premier.
    v = re.search(CHANGEMENT, titre) or re.search(CLIENT, titre)
    if not v:
        return None
    changement = bool(re.search(CHANGEMENT, titre))
    partenariat = re.search(PARTENARIAT, titre)
    apres, avant = titre[v.start():], titre[:v.start()]
    cites_apres = {f for f in fournisseurs_cites(article.get("titre") or "") if re.search(FOURNISSEURS[f], apres, re.I)}
    cites_avant = {f for f in FOURNISSEURS if re.search(FOURNISSEURS[f], avant, re.I)}
    # Le fournisseur cité après le verbe doit être un AUTRE que celui qui parle : « OpenAI déploie son agent
    # dans ChatGPT » est un lancement de produit, pas un client.
    if not partenariat and not (cites_apres - cites_avant):
        return None
    alertes = []
    if re.search(RUMEUR, titre):
        alertes.append("Ressemble à une rumeur ou à un projet : la charte demande une annonce publique.")
    return {"media": article.get("media"), "titre": article.get("titre"), "url": article.get("url"),
            "date": article.get("date"), "resume": article.get("resume"), "langue": article.get("langue"),
            "fournisseurs": fz, "type": "changement" if changement else "nouveau client",
            "score": (3 if changement else 2) + (1 if len(fz) > 1 else 0) - (2 if alertes else 0),
            "alertes": alertes}


def deja_au_mercato(candidat: dict, mercato: dict) -> str | None:
    """Le nom d'une entreprise déjà au mercato, si le titre en parle (pour ne pas la proposer deux fois)."""
    t = _plat(candidat.get("titre") or "")
    for x in mercato.get("transferts") or []:
        nom = _plat(str(x.get("entreprise", "")))
        mots = [m for m in re.split(r"\W+", nom) if len(m) > 3 and m not in ("groupe", "groupement")]
        if mots and all(re.search(rf"\b{re.escape(m)}\b", t) for m in mots[:2]):
            return x.get("entreprise")
    return None


def _flux(conf: dict) -> list[dict]:
    """Les flux propres au mercato, puis ceux du Détour et de la presse grand public (déjà vérifiés)."""
    m = conf.get("mercato_veille") or {}
    vus, flux = set(), []
    sources = list(m.get("flux") or [])
    if m.get("aussi_detour", True):
        sources += [{"nom": x["nom"], "url": x["flux"], "langue": x.get("langue", "français")}
                    for x in (conf.get("detour") or {}).get("medias") or [] if x.get("flux")]
    if m.get("aussi_presse", True):
        sources += [{"nom": x["nom"], "url": x["url"], "langue": x.get("langue", "français")}
                    for x in (conf.get("tendances") or {}).get("flux") or []]
    for f in sources:
        url = f.get("url") or f.get("flux")
        if url and url not in vus:
            vus.add(url)
            flux.append({"nom": f["nom"], "url": url, "langue": f.get("langue", "français"), "tout": True,
                         "fournisseur": f.get("fournisseur")})
    return flux


def veiller(conf: dict, racine: Path, client: httpx.Client | None = None, maintenant: datetime | None = None) -> dict:
    """Lit les flux, garde les candidats, écrit public/mercato-candidats.json et redaction/mercato-candidats.md."""
    maintenant = maintenant or datetime.now(timezone.utc)
    m = conf.get("mercato_veille") or {}
    propre = client is None
    client = client or httpx.Client(timeout=30, follow_redirects=True, headers=ENTETES)
    tous = _flux(conf)
    blog_de = {f["nom"]: f["fournisseur"] for f in tous if f.get("fournisseur")}
    try:
        articles, etats = lire_flux(client, tous, maintenant - timedelta(days=m.get("jours", 4)))
    finally:
        if propre:
            client.close()
    chemin = racine / "public" / "mercato-candidats.json"
    try:
        avant = json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        avant = {}
    vus_avant = {c["url"] for c in avant.get("candidats") or []}
    premiere_vue = {c["url"]: c.get("vu_le") for c in avant.get("candidats") or []}
    try:
        mercato = json.loads((racine / "iris" / "mercato.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        mercato = {}
    # Les choix faits dans le pilotage (onglet Veille), relus avant chaque passage par le workflow.
    try:
        boite = json.loads((racine / "public" / "mercato-boite.json").read_text(encoding="utf-8")).get("boite") or []
    except (OSError, ValueError, AttributeError):
        boite = []
    choix = {b.get("url"): b.get("etat") for b in boite if b.get("url")}
    candidats, titres = [], set()
    for a in articles:
        c = analyser(a, blog_de.get(a.get("media")))
        if not c or _plat(c["titre"]) in titres:
            continue
        titres.add(_plat(c["titre"]))
        c["deja_au_mercato"] = deja_au_mercato(c, mercato)
        c["nouveau"] = bool(avant) and c["url"] not in vus_avant
        c["vu_le"] = premiere_vue.get(c["url"]) or maintenant.isoformat(timespec="minutes")
        c["choix"] = choix.get(c["url"]) or "nouveau"
        if c["choix"] == "ecarte":
            continue
        candidats.append(c)
    candidats.sort(key=lambda c: (c["choix"] == "retenu", c["deja_au_mercato"] is None, c["score"], c.get("date") or ""), reverse=True)
    sortie = {"genere_le": maintenant.isoformat(timespec="seconds"), "flux": etats,
              "candidats": candidats[: m.get("max", 25)]}
    (racine / "public").mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    (racine / "redaction").mkdir(parents=True, exist_ok=True)
    (racine / "redaction" / "mercato-candidats.md").write_text(en_markdown(sortie), encoding="utf-8")
    sortie["_articles"] = articles      # pour la veille de Côté fournisseurs (même passage), jamais écrit
    return sortie


def lignes_markdown(candidats: list[dict]) -> list[str]:
    l = []
    for c in candidats:
        marque = ("✅ **retenu par la rédaction** · " if c.get("choix") == "retenu" else "") + ("🆕 " if c.get("nouveau") else "")
        quoi = {"changement": "**changement**"}.get(c["type"], c["type"])
        lang = " (en anglais)" if c.get("langue") == "anglais" else ""
        l.append(f"- {marque}{(c.get('date') or '')[:10]} · **{c['media']}** · {quoi} · {', '.join(c['fournisseurs'])} : "
                 f"[{c['titre']}]({c['url']}){lang}")
        if c.get("deja_au_mercato"):
            l.append(f"  ↳ déjà au mercato ({c['deja_au_mercato']}) : vérifier s'il y a du nouveau.")
        for a in c.get("alertes") or []:
            l.append(f"  ⚠ {a}")
    return l


def en_markdown(s: dict) -> str:
    cand = s.get("candidats") or []
    ok = sum(1 for e in (s.get("flux") or {}).values() if str(e).startswith("ok"))
    l = ["# Veille du mercato de l'IA", "",
         f"Dernier passage : {s['genere_le'][:16].replace('T', ' à ')} UTC · {ok} flux lus sur {len(s.get('flux') or {})}.", "",
         "_Des candidats, pas des mouvements : rien n'entre au mercato (`iris/mercato.json`) sans lecture de la source. "
         "Une annonce publique ou un média reconnu, jamais une rumeur. 🆕 = apparu depuis le passage précédent._", ""]
    l += lignes_markdown(cand) if cand else ["Aucun candidat sur la période."]
    erreurs = {k: v for k, v in (s.get("flux") or {}).items() if not str(v).startswith("ok")}
    if erreurs:
        l += ["", "**Flux injoignables** (à vérifier ou à remplacer) : " + " · ".join(f"{k} ({v})" for k, v in erreurs.items())]
    return "\n".join(l) + "\n"


def a_signaler(racine: Path, n: int = 12) -> list[dict]:
    """Pour les brouillons du matin : les candidats du dernier passage, absents du mercato en priorité."""
    try:
        s = json.loads((racine / "public" / "mercato-candidats.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return (s.get("candidats") or [])[:n]


def notification(s: dict) -> dict | None:
    """Les candidats à ranger (sans déranger la rédaction : « silencieux ») quand un passage trouve de NOUVEAUX candidats sérieux
    (ni rumeur, ni entreprise déjà au mercato, ni simple annonce d'un fournisseur). Sinon : rien."""
    neufs = [c for c in s.get("candidats") or []
             if c.get("nouveau") and not c.get("deja_au_mercato") and not c.get("alertes")]
    if not neufs:
        return None
    premier = neufs[0]
    titre = "Mercato : un candidat à vérifier" if len(neufs) == 1 else f"Mercato : {len(neufs)} candidats à vérifier"
    texte = f"{premier['media']} · {premier['titre']}"
    if len(neufs) > 1:
        texte += f" (et {len(neufs) - 1} autre{'s' if len(neufs) > 2 else ''})"
    elements = [{k: c.get(k) for k in ("media", "titre", "url", "date", "type", "fournisseurs", "alertes")} for c in neufs]
    return {"action": "signaler", "titre": titre, "texte": texte[:240], "url": "/pilotage.html#notifications", "elements": elements,
            "silencieux": True}      # rangés sans notification : la revue du matin les vérifie d'abord
