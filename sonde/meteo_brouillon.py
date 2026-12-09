"""La météo de la semaine (Le Récit de la semaine) : le brouillon du dimanche, prêt à relire et à publier.

Le dimanche matin, avec les autres brouillons : la semaine du lundi au samedi, d'après la veille de la sonde
(iris/donnees/semaine.json : les refus « limite de débit » de l'accès gratuit n'y sont jamais comptés).

Les chiffres (jours, coupures, heures) viennent tous des mesures : le rédacteur ne fait que les raconter. « Ce qui
a pu vous toucher » ne cite qu'un incident de la liste fournie, avec sa source (sinon il est retiré). Sans
rédacteur, un brouillon minimal est écrit avec des [À VÉRIFIER] : la publication reste bloquée tant qu'ils sont là.

Publication : « Publier un brouillon » → « La météo de la semaine » (sonde/publication.py), qui l'ajoute en tête de
iris/plus.json et prévient les abonnés du Récit de la semaine.
"""
from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

PARIS = ZoneInfo("Europe/Paris")
NOMS = {"mistral": "Mistral", "scaleway": "Scaleway", "ovhcloud": "OVHcloud", "ionos": "IONOS"}
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
IMAGE = "assets/photos/meteo-semaine.jpg"
ICONES = {"ia", "reseau", "services", "securite", "prevision"}


def _lire(chemin: Path, defaut):
    try:
        return json.loads(chemin.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return defaut


def bornes(dimanche: date) -> tuple[str, str]:
    """La semaine racontée : du lundi au samedi qui précèdent ce dimanche."""
    lundi = dimanche - timedelta(days=6)
    return lundi.isoformat(), (dimanche - timedelta(days=1)).isoformat()


def _heure(iso: str | None) -> str | None:
    try:
        d = datetime.fromisoformat((iso or "").replace("Z", "+00:00")).astimezone(PARIS)
    except ValueError:
        return None
    return f"{JOURS[d.weekday()]} {d.day} à {d.hour} h {d.minute:02d}"


def _plage(c: dict) -> str:
    """« mercredi 2, de 20 h 50 à 21 h 10 » (heures de Paris)."""
    try:
        d = datetime.fromisoformat((c.get("debut") or "").replace("Z", "+00:00")).astimezone(PARIS)
    except ValueError:
        return f"{c.get('jour')}, de {c.get('de')} à {c.get('a')}"
    debut = c.get("de") or f"{d.hour} h {d.minute:02d}"
    fin = c.get("a") or (_heure(c.get("fin")) or "").split(" à ")[-1]
    return f"{JOURS[d.weekday()]} {d.day}, de {debut} à {fin}"


def mesures_de_la_semaine(semaine: dict, du: str, au: str) -> dict:
    """Ce que la sonde a vu, jour par jour, et les coupures : la partie « mesures » de l'entrée, telle quelle."""
    return {"jours": [j for j in semaine.get("jours") or [] if du <= j.get("date", "") <= au],
            "coupures": [c for c in semaine.get("coupures") or [] if du <= c.get("jour", "") <= au],
            "suivis": semaine.get("suivis"), "methode": semaine.get("methode")}


def bilan_par_fournisseur(mesures: dict) -> list[dict]:
    res = []
    for f in mesures.get("suivis") or list(NOMS):
        etats = [((j.get("fournisseurs") or {}).get(f) or {}).get("etat", "inconnu") for j in mesures["jours"]]
        coupures = [c for c in mesures["coupures"] if c.get("fournisseur") == f]
        res.append({"fournisseur": NOMS.get(f, f), "jours": dict((e, etats.count(e)) for e in sorted(set(etats))),
                    "coupures": [{"quand": _plage(c), "debut": _heure(c.get("debut")), "fin": _heure(c.get("fin")),
                                  "mesures_en_echec": c.get("mesures_en_echec")} for c in coupures]})
    return res


def incidents_ailleurs(actus: dict, du: str, au: str, n: int = 8) -> list[dict]:
    """Les incidents publics de la semaine hors de nos fournisseurs mesurés (pages de statut, presse) : candidats
    pour « Ce qui a pu vous toucher ». Les plus graves d'abord ; seulement ceux qui ont une source."""
    rang = {"critical": 0, "major": 1, "minor": 2}
    res = []
    for e in actus.get("evenements") or []:
        jour = (e.get("debut") or "")[:10]
        src = next((s for s in e.get("sources") or [] if s.get("url")), None)
        if not (du <= jour <= au) or not src:
            continue
        res.append({"titre": e.get("titre"), "debut": _heure(e.get("debut")), "fin": _heure(e.get("fin")),
                    "gravite": e.get("gravite"), "type": e.get("type"),
                    "source": {"label": src.get("titre") or e.get("titre"), "url": src["url"]}})
    res.sort(key=lambda x: (rang.get(x.get("gravite"), 3), x.get("debut") or ""))
    return res[:n]


def fiche(racine: Path, dimanche: date) -> dict:
    du, au = bornes(dimanche)
    semaine = _lire(racine / "iris" / "donnees" / "semaine.json", {})
    mesures = mesures_de_la_semaine(semaine, du, au)
    return {"du": du, "au": au, "mesures": mesures, "bilan_par_fournisseur": bilan_par_fournisseur(mesures),
            "incidents_ailleurs": incidents_ailleurs(_lire(racine / "public" / "actualites.json", {}), du, au)}


CONSIGNE = (
    "Rubrique : La météo de la semaine (Le Récit de la semaine, réservé aux membres). Raconte la semaine du {du} au "
    "{au} comme un bulletin météo, d'après la fiche, et SEULEMENT d'après elle. Soleil = toutes les mesures ont "
    "réussi ; averse = une mesure en échec dans la journée ; orage = plusieurs ; brouillard = réponses lentes. "
    "Chaque heure et chaque nombre que tu écris doit être dans la fiche. N'invente aucune cause à une coupure. "
    "« touche » (Ce qui a pu vous toucher) : 0 à 2 incidents, choisis UNIQUEMENT dans « incidents_ailleurs », avec "
    "leur source telle quelle ; s'il n'y a rien d'important, laisse la liste vide. « prevision » : n'annonce aucune "
    "maintenance que la fiche ne donne pas (écris plutôt que nous n'en avons pas trouvé). « geste » : un conseil "
    "simple et concret pour une petite entreprise, lié à la semaine. Réponds en JSON : "
    '{{"titre": "une phrase courte qui finit par un point", "chapo": "…", "temps": ["2 ou 3 paragraphes"], '
    '"touche": [{{"titre": "…", "texte": "…", "source": {{"label": "…", "url": "…"}}, "marque": "le nom du service"}}], '
    '"prevision": "…", "geste": "…", '
    '"essentiel": [{{"categorie": "IA|Réseau|Services|Sécurité|Prévision", "icone": "ia|reseau|services|securite|prevision", "texte": "…"}}], '
    '"coup_doeil": [{{"chiffre": "…", "texte": "…"}}]}}'
)


def _minimal(f: dict) -> dict:
    """Sans rédacteur : un brouillon qui ne dit que ce que les mesures disent, avec des [À VÉRIFIER] à remplacer."""
    touches = [b for b in f["bilan_par_fournisseur"] if b["coupures"]]
    sans = [b["fournisseur"] for b in f["bilan_par_fournisseur"] if not b["coupures"]]
    if touches:
        titre = f"{len(sum((b['coupures'] for b in touches), []))} coupure(s) cette semaine, chez " + \
            ", ".join(b["fournisseur"] for b in touches) + "."
    else:
        titre = "Une semaine au beau fixe."
    temps = []
    if sans:
        temps.append(f"{', '.join(sans)} : aucune coupure mesurée de la semaine.")
    for b in touches:
        temps.append(f"{b['fournisseur']} : " + " ; ".join(c["quand"] for c in b["coupures"]) + ".")
    return {"titre": titre, "chapo": "[À VÉRIFIER] chapô à écrire.", "temps": temps, "touche": [],
            "prevision": "[À VÉRIFIER] prévision à écrire.", "geste": "[À VÉRIFIER] geste à écrire.",
            "essentiel": [], "coup_doeil": []}


def controler_entree(e: dict, f: dict) -> tuple[dict, list[str]]:
    """Retire ce qui n'est pas prouvé par la fiche, et dit pourquoi."""
    alertes = []
    urls = {i["source"]["url"] for i in f["incidents_ailleurs"]}
    gardes = []
    for t in e.get("touche") or []:
        if ((t.get("source") or {}).get("url")) in urls:
            gardes.append(t)
        else:
            alertes.append(f"« Ce qui a pu vous toucher » : « {t.get('titre', '…')} » retiré, sa source n'est pas dans la veille.")
    e["touche"] = gardes
    for x in e.get("essentiel") or []:
        if x.get("icone") not in ICONES:
            x["icone"] = "services"
    if not f["mesures"]["jours"]:
        alertes.append("Aucune mesure de la sonde pour cette semaine (semaine.json vide ?) : brouillon à refaire à la main.")
    return e, alertes


def preparer(redacteur, racine: Path, jour: datetime) -> dict:
    """La proposition « meteo_semaine » du dimanche."""
    dimanche = jour.date()
    f = fiche(racine, dimanche)
    alertes = []
    if redacteur and redacteur.actif:
        try:
            texte = redacteur.ecrire(CONSIGNE.format(du=f["du"], au=f["au"]), f, "une")
            auteur = redacteur.modele
        except RuntimeError as e:
            texte, auteur = _minimal(f), "fiche"
            alertes.append(f"Le rédacteur n'a pas répondu ({e}) : brouillon minimal, à compléter.")
    else:
        texte, auteur = _minimal(f), "fiche"
        alertes.append("Pas de rédacteur disponible : brouillon minimal, à compléter.")
    champs = ("titre", "chapo", "temps", "touche", "prevision", "geste", "essentiel", "coup_doeil")
    entree = {"id": dimanche.isoformat(), "publie_le": dimanche.isoformat(), "du": f["du"], "au": f["au"],
              **{k: texte.get(k) for k in champs if texte.get(k) is not None},
              "image": IMAGE, "mesures": f["mesures"]}
    entree, a2 = controler_entree(entree, f)
    return {"rubrique": "meteo_semaine", "auteur": auteur, "entree": entree,
            "fiche": {k: f[k] for k in ("bilan_par_fournisseur", "incidents_ailleurs")}, "alertes_charte": alertes + a2}


def en_markdown(p: dict) -> list[str]:
    e = p.get("entree") or {}
    l = ["_Pour publier : Publier un brouillon → La météo de la semaine. Elle s'ajoute au Récit de la semaine et "
         "les abonnés sont prévenus._", "", f"### {e.get('titre', '')}", "", e.get("chapo", ""), ""]
    l += ["**Le temps qu'il a fait**", ""] + [f"{x}\n" for x in e.get("temps") or []]
    for t in e.get("touche") or []:
        l += [f"**Ce qui a pu vous toucher : {t.get('titre')}** {t.get('texte')} "
              f"([{(t.get('source') or {}).get('label')}]({(t.get('source') or {}).get('url')}))", ""]
    l += [f"**Prévision** : {e.get('prevision', '')}", "", f"**Le geste** : {e.get('geste', '')}", ""]
    if e.get("essentiel"):
        l += ["**L'essentiel**", ""] + [f"- {x.get('categorie')} : {x.get('texte')}" for x in e["essentiel"]] + [""]
    if e.get("coup_doeil"):
        l += ["**Coup d'œil**", ""] + [f"- {x.get('chiffre') or x.get('fort', '')} {x.get('texte')}" for x in e["coup_doeil"]] + [""]
    l += ["<details><summary>Ce que la sonde a mesuré (fourni au rédacteur)</summary>", "", "```json",
          json.dumps(p.get("fiche"), ensure_ascii=False, indent=1)[:6000], "```", "</details>", ""]
    return l
