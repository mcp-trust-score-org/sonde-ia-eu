"""Les sujets qui montent : ce dont parlent plusieurs médias depuis quelques jours, et qu'Iris n'a pas encore traité.

Ajouté le 14 décembre 2026, après avoir raté l'affaire de la cryptographie (Anthropic et OpenAI, 2-10 décembre) :
le sujet était dans les titres de la veille trois jours de suite, mais aucun brouillon ne l'a choisi.

Méthode, volontairement simple et vérifiable :
- on prend tous les titres lus par la veille (presse, Détour, thèmes suivis, « À suivre ») des `jours` derniers jours ;
- chaque titre donne ses mots significatifs (sans les mots vides ni les mots trop courants) ;
- un sujet = une paire de mots qui reviennent ensemble ; son poids = le nombre de médias différents qui l'emploient ;
- on garde les paires citées par au moins `min_medias` médias, sur au moins `min_jours` jours, en regroupant les titres ;
- un sujet est « déjà traité » si les mots de sa paire figurent dans un article publié par Iris ces 21 derniers jours.
Rien n'est publié : la liste sert à la relecture du matin.
"""
from __future__ import annotations

import itertools
import re
import unicodedata
from collections import defaultdict
from datetime import date, timedelta

MOTS_VIDES = set("""
a au aux avec ce ces cet cette dans de des du elle en entre est et etre il ils la le les leur leurs lui mais
meme ne ni nos notre nous on ou par pas plus pour qu que qui sa sans se ses si son sont sur ta te tes ton tous
tout toute toutes tres un une vos votre vous apres avant chez comme comment contre depuis dont encore fait faire
font peut peuvent pourquoi quand quel quelle quels quelles sera seront selon sous aussi alors bien deja ete etait
avoir fois jour jours annee annees ans an mois semaine hier aujourd demain nouveau nouvelle nouveaux nouvelles
premier premiere premiers grand grande grands petit petite millions milliards euros dollars cent
the of to and in for on with from by at as is are was were be been has have had will would can could it its this
that these those an or not but about into over after more most new how why what when who your our their than says
said just now first all also still out up more amid amid via vs
intelligence artificielle ia ai ias generative generatif generatives
janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre
jamais toujours rien desormais enfin vraiment trop peu beaucoup partout personne chaque
devient deviennent devenu devenir arrive arrivent lance lancent annonce annoncent veut veulent doit doivent peuvent
passe passent reste restent prend prennent permet permettent montre montrent explique expliquent revient
january february march april june july august september october november december
""".split())


# Un même sujet s'écrit de plusieurs façons (français, anglais, pluriel) : on ramène au même mot.
CANON = {
    "cryptography": "cryptographie", "cryptographic": "cryptographie", "cryptographique": "cryptographie",
    "cryptographiques": "cryptographie", "encryption": "cryptographie", "chiffrement": "cryptographie",
    "crypto-flaws": "cryptographie", "rsa": "cryptographie", "post-quantum": "post-quantique", "quantum": "quantique",
    "data": "donnees", "datacenter": "datacenters", "data-center": "datacenters", "cyberattack": "cyberattaque",
    "cyberattacks": "cyberattaque", "cyberattaques": "cyberattaque", "outage": "panne", "outages": "panne",
    "pannes": "panne", "chips": "puces", "chip": "puces", "puce": "puces", "semiconductors": "puces",
    "copyright": "droit-auteur", "lawsuit": "proces", "sues": "proces", "plainte": "proces",
}
# La presse générale n'entre que si le titre parle de technologie : sinon la politique et les faits divers
# (exclus par la charte) prendraient toute la place.
TECH = re.compile(r"\b(ia|ai|intelligence artificielle|numerique|cyber\w*|donnees|data|cloud|algorithm\w*|chatgpt|openai|"
                  r"anthropic|claude|mistral|google|meta|apple|microsoft|amazon|nvidia|tiktok|internet|reseaux sociaux|"
                  r"ecrans?|smartphones?|applis?|applications?|logiciels?|robots?|puces?|chiffrement|cryptograph\w*|"
                  r"hackers?|pirat\w*|fuites?|panne)\b")


# Des mots qui reviennent tout le temps sans faire un sujet à eux seuls.
GENERIQUES = set("""
openai google microsoft meta apple amazon anthropic nvidia chatgpt claude gemini mistral tiktok x
agent agents donnee donnees modele modeles monde france europe europeen europeenne americain americaine
internet numerique tech technologie technologies entreprise entreprises societe utilisateurs utilisateur
estime appel appelle ouvert echappe veut annonce devoile lance face selon nouvel outil outils service services
securite risque risques chiffre chiffres milliard million etude rapport projet plan reseau reseaux
patron patronne dirigeant humain application appli app ios android site web ligne compte
francais francaise propre adresse moins choisir critique humain controle premiere derniere grande nouvelle
presidentielle election elections electoral electorale campagne candidat candidate parti depute deputes senat
gouvernement ministre president presidente politique politiques
""".split())


def _plat(texte: str) -> str:
    t = unicodedata.normalize("NFD", (texte or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def mots_du_titre(titre: str) -> set[str]:
    sortie = set()
    for m in re.findall(r"[a-z0-9][a-z0-9-]{2,}", _plat(titre)):
        m = m.strip("-")
        m = CANON.get(m, m)
        if len(m) > 5 and m.endswith("s") and not m.endswith(("ss", "ais", "ois", "us")):
            m = CANON.get(m[:-1], m[:-1])
        if m not in MOTS_VIDES and not m.isdigit() and len(m) >= 3:
            sortie.add(m)
    return sortie


def _jour(a: dict) -> str:
    return str(a.get("date") or a.get("vu_le") or "")[:10]


def _deja_traites(publies: dict, depuis: str) -> list[tuple[str, set[str], str, str]]:
    """(date, mots, id, titre) de chaque article publié depuis `depuis`."""
    sortie = []
    for rubrique, liste in (publies or {}).items():
        if not isinstance(liste, list):
            continue
        for a in liste:
            if str(a.get("date") or "")[:10] < depuis:
                continue
            texte = " ".join(str(a.get(k) or "") for k in ("titre", "title", "chapo", "tag"))
            texte = re.sub(r"<[^>]+>", " ", texte)
            titre = re.sub(r"<[^>]+>", "", str(a.get("title") or a.get("titre") or "")).strip()
            sortie.append((str(a.get("date"))[:10], mots_du_titre(texte), str(a.get("id") or ""), titre))
    return sortie


def sujets_qui_montent(tend: dict, publies: dict | None, aujourd_hui: str, jours: int = 4, min_medias: int = 4,
                       min_jours: int = 2, n: int = 6, frequence_max: float = 0.06) -> list[dict]:
    debut = (date.fromisoformat(aujourd_hui) - timedelta(days=jours - 1)).isoformat()
    titres, vus, avant = [], set(), defaultdict(int)
    for cle in ("presse", "detour", "themes", "a_suivre"):
        for a in tend.get(cle) or []:
            j, url = _jour(a), a.get("url")
            if j and j < debut and url not in vus:   # le fond : ce dont on parlait déjà avant
                for m in mots_du_titre(a.get("titre") or ""):
                    avant[m] += 1
            if not (debut <= j <= aujourd_hui) or not url or url in vus:
                continue
            if cle == "presse" and not TECH.search(_plat(a.get("titre") or "")):
                continue
            vus.add(url)
            titres.append({"media": a.get("media") or "?", "titre": a.get("titre") or "", "url": url, "jour": j,
                           "mots": mots_du_titre(a.get("titre") or "")})
    if not titres:
        return []
    # Un mot présent dans trop de titres (« openai », « google »…) ne fait pas un sujet à lui seul : il doit
    # être accompagné d'un mot plus rare dans la paire.
    freq = defaultdict(int)
    for t in titres:
        for m in t["mots"]:
            freq[m] += 1
    courant = {m for m, k in freq.items() if k > max(3, frequence_max * len(titres))}
    # Un sujet part d'un mot assez rare repris par plusieurs médias (« cryptographie »), ou d'une paire de mots
    # (« huang + nvidia ») quand chacun seul est trop courant.
    groupes = defaultdict(set)
    for i, t in enumerate(titres):
        for m in t["mots"]:
            # Un mot seul fait un sujet s'il est précis (pas générique, assez long) et nouveau : on en parle
            # bien plus pendant ces jours-ci qu'avant (« cryptographie » début décembre).
            if m not in GENERIQUES and len(m) >= 6 and avant[m] * 2 < freq[m]:
                groupes[(m,)].add(i)
        for a, b in itertools.combinations(sorted(t["mots"]), 2):
            if (a in courant or a in GENERIQUES) and (b in courant or b in GENERIQUES):
                continue
            groupes[(a, b)].add(i)

    def poids(idx):
        return len({titres[i]["media"] for i in idx}), len({titres[i]["jour"] for i in idx})

    candidates = sorted(((p, idx) for p, idx in groupes.items() if poids(idx)[0] >= min_medias and poids(idx)[1] >= min_jours),
                        key=lambda x: (-poids(x[1])[0], -len(x[1]), len(x[0]), x[0]))
    deja = _deja_traites(publies, (date.fromisoformat(aujourd_hui) - timedelta(days=21)).isoformat())
    sujets, pris = [], set()
    for cle, idx in candidates:
        if len(idx & pris) >= len(idx) / 2:   # déjà couvert par un sujet plus fort
            continue
        groupe = sorted(idx, key=lambda i: titres[i]["jour"], reverse=True)
        pris |= set(groupe)
        medias, nb_jours = poids(groupe)
        jours_vus = sorted({titres[i]["jour"] for i in groupe})
        mots = list(cle)
        if len(mots) == 1:   # pour la lecture : le mot qui l'accompagne le plus souvent
            voisins = defaultdict(int)
            for i in groupe:
                for m in titres[i]["mots"] - {mots[0]}:
                    voisins[m] += 1
            if voisins and max(voisins.values()) >= 2:
                mots.append(max(sorted(voisins), key=lambda m: voisins[m]))
        # Déjà traité : TOUS les mots du sujet figurent dans un article publié (1er janvier 2027 : un seul mot,
        # « janvier », « patron » ou « application », rattachait des sujets sans rapport et créait de fausses suites).
        art = next(((d, i, t) for d, mots_pub, i, t in deja if all(m in mots_pub for m in cle)), None)
        traite = art[0] if art else None
        sujets.append({
            "mots": mots, "medias": medias, "titres": len(groupe), "jours": nb_jours,
            "du": jours_vus[0], "au": jours_vus[-1], "deja_traite_le": traite,
            "article_traite": {"date": art[0], "id": art[1], "titre": art[2]} if art else None,
            "exemples": [{k: titres[i][k] for k in ("media", "titre", "url", "jour")} for i in groupe[:4]],
        })
        if len(sujets) >= n:
            break
    # Les sujets pas encore traités d'abord.
    return sorted(sujets, key=lambda s: (s["deja_traite_le"] is not None, -s["medias"]))


def en_markdown(sujets: list[dict]) -> list[str]:
    if not sujets:
        return []
    l = ["## 🔥 Sujets qui montent (plusieurs médias, plusieurs jours)", "",
         "_À regarder en premier : un sujet repris partout et qu'Iris n'a pas encore traité. "
         "Une fois traité ou écarté, il descend dans la liste._", ""]
    for s in sujets:
        etat = f"déjà traité le {s['deja_traite_le']}" if s["deja_traite_le"] else "**pas encore traité par Iris**"
        l.append(f"- **{' + '.join(s['mots'])}** : {s['medias']} médias, {s['titres']} titres, du {s['du']} au {s['au']} · {etat}")
        for e in s["exemples"]:
            l.append(f"    - {e['jour']} · {e['media']} : [{e['titre']}]({e['url']})")
    return l + [""]
