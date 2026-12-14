"""Rapport d'incident automatique : de la panne mesurée au brouillon de déclaration DORA / NIS2.

    python -m sonde rapports-incidents

Lancé par la veille, juste après le scellement. Pour chaque fournisseur, regroupe les échecs réels
(les refus 429 de notre accès gratuit ne comptent pas) en « épisodes » : deux échecs séparés de moins
de TROU_MIN minutes appartiennent à la même panne. Un épisode devient un rapport dès qu'il compte
MIN_ECHECS échecs, ou qu'il dure depuis SEUIL_MIN minutes. Le rapport est mis à jour à chaque passage
tant que la panne dure, puis figé une fois le service revenu.

Écrit rapports/incidents/<identifiant>.json (lu par la page /rapport-incident) et l'index
rapports/incidents/index.json. Quand un rapport naît, ou franchit le seuil des 2 heures, écrit
signal-incident.json : la veille l'envoie à la seule rédaction (action « signaler »), jamais aux lecteurs.

Le rapport rassemble des faits mesurés et leurs preuves. Il ne qualifie pas l'incident : c'est
l'entité qui décide s'il est majeur et qui le déclare.
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

TROU_MIN = 60          # deux échecs à moins de 60 min d'écart = la même panne
MIN_ECHECS = 2         # un échec isolé (une mesure toutes les 10 min) ne fait pas un rapport
SEUIL_MIN = 120        # seuil DORA : plus de 2 h d'indisponibilité pour un service critique
JOURS_SCAN = 3         # on ne cherche les pannes que sur les 3 derniers jours (les anciennes sont figées)
JOURS_RECURRENCE = 7   # coupures du même fournisseur dans les 7 jours qui précèdent
BITCOIN = bytes.fromhex("0588960d73d71901")

AVERTISSEMENT = (
    "Ce document ne déclare rien à votre place. Iris apporte les faits mesurés et leurs preuves ; "
    "votre entité apporte son impact et sa décision. Il ne qualifie pas juridiquement l'incident et ne remplace "
    "ni votre propre surveillance, ni un avis juridique."
)


def _h(iso: str) -> datetime:
    return datetime.fromisoformat(str(iso).replace("Z", "+00:00"))


def lire_mesures(dossier_donnees: Path, depuis: datetime, jusqua: datetime) -> list[dict]:
    """Lignes de veille entre deux instants, avec leur fichier et leur numéro de ligne (pour les preuves)."""
    out = []
    jour = depuis.date()
    while jour <= jusqua.date():
        f = dossier_donnees / "veille" / f"{jour:%Y-%m-%d}.jsonl"
        if f.exists():
            for i, l in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
                try:
                    d = json.loads(l)
                    h = _h(d["horodatage"])
                except (ValueError, KeyError, TypeError):
                    continue
                if depuis <= h <= jusqua:
                    out.append({**d, "_h": h, "_fichier": f"veille/{f.name}", "_ligne": i})
        jour += timedelta(days=1)
    out.sort(key=lambda d: d["_h"])
    return out


def _compte(d: dict) -> bool:
    """Une mesure qui compte : ni un refus 429 de notre accès, ni une ligne sans verdict."""
    return d.get("statut_http") != 429 and d.get("succes") in (True, False)


def episodes(mesures: list[dict], maintenant: datetime) -> list[dict]:
    """Les pannes d'un fournisseur (mesures triées), avec leur état : en cours ou terminée."""
    utiles = [d for d in mesures if _compte(d)]
    eps: list[dict] = []
    for d in utiles:
        if d["succes"] is False:
            if eps and d["_h"] - eps[-1]["echecs"][-1]["_h"] <= timedelta(minutes=TROU_MIN):
                eps[-1]["echecs"].append(d)
            else:
                eps.append({"echecs": [d]})
    for e in eps:
        dernier = e["echecs"][-1]["_h"]
        apres = [d for d in utiles if d["_h"] > dernier]
        retour = next((d for d in apres if d["succes"]), None)
        e["debut"] = e["echecs"][0]["_h"]
        e["retour"] = retour
        # Terminée : le service a répondu après le dernier échec, et aucun échec depuis TROU_MIN minutes.
        e["termine"] = bool(retour) and maintenant - dernier > timedelta(minutes=TROU_MIN)
        # Plus longue coupure continue : échecs consécutifs (sans succès entre eux), jusqu'à la mesure réussie suivante.
        plus_longue, debut_serie, prec_echec = timedelta(0), None, False
        for d in [x for x in utiles if x["_h"] >= e["debut"]]:
            if d["succes"] is False and not prec_echec:
                debut_serie = d["_h"]
            if d["succes"] and prec_echec and debut_serie:
                plus_longue = max(plus_longue, d["_h"] - debut_serie)
            prec_echec = d["succes"] is False
            if retour and d["_h"] >= retour["_h"]:
                break
        if prec_echec and debut_serie and not e["termine"]:
            plus_longue = max(plus_longue, maintenant - debut_serie)
        e["plus_longue"] = plus_longue
        fin = retour["_h"] if retour else maintenant
        e["duree"] = fin - e["debut"]
    return eps


def _manifeste_couvrant(dossier_preuves: Path, fichier: str, ligne: int) -> dict | None:
    """Le premier manifeste quotidien qui scelle cette ligne du fichier de mesures."""
    for m in sorted(dossier_preuves.glob("*.json")):
        try:
            f = json.loads(m.read_text(encoding="utf-8")).get("fichiers", {}).get(fichier)
        except (OSError, ValueError):
            continue
        if f and f.get("lignes", 0) >= ligne:
            ots = m.with_name(m.name + ".ots")
            return {"manifeste": f"preuves/{m.name}", "sha256": f.get("sha256"), "lignes": f.get("lignes"),
                    "fichier": fichier, "ots": f"preuves/{ots.name}" if ots.exists() else None,
                    "bitcoin": ots.exists() and BITCOIN in ots.read_bytes()}
    return None


def _sceaux_immediats(dossier_preuves: Path, cles: set[str]) -> list[dict]:
    out = []
    for s in sorted((dossier_preuves / "incidents").glob("*.json")):
        try:
            echecs = json.loads(s.read_text(encoding="utf-8")).get("echecs", [])
        except (OSError, ValueError):
            continue
        n = sum(1 for e in echecs if e.get("cle") in cles)
        if n:
            ots = s.with_name(s.name + ".ots")
            out.append({"sceau": f"preuves/incidents/{s.name}", "echecs": n,
                        "ots": f"preuves/incidents/{ots.name}" if ots.exists() else None,
                        "bitcoin": ots.exists() and BITCOIN in ots.read_bytes()})
    return out


def _mesure_publique(d: dict) -> dict:
    return {"h": d["_h"].isoformat(timespec="seconds"), "succes": d.get("succes"), "statut_http": d.get("statut_http"),
            "erreur": (d.get("erreur") or None) and str(d["erreur"])[:90],
            "duree_ms": d.get("duree_ms"), "compte": _compte(d)}


def identifiant(fournisseur: str, debut: datetime) -> str:
    return f"IRIS-{debut:%Y%m%d-%H%M}-{fournisseur}"


def construire(e: dict, fournisseur: str, toutes: dict[str, list[dict]], dossier_donnees: Path, dossier_preuves: Path,
               config: dict, contrats: dict, maintenant: datetime) -> dict:
    nom = next((f.get("nom") for f in config.get("fournisseurs", []) if f.get("id") == fournisseur), fournisseur)
    statut = next((f.get("statut") for f in config.get("fournisseurs", []) if f.get("id") == fournisseur), None)
    page_statut = statut.get("url") if isinstance(statut, dict) else None
    mes = toutes[fournisseur]
    debut, retour = e["debut"], e["retour"]
    fin = retour["_h"] if retour else maintenant
    echecs = e["echecs"]
    autour = [d for d in mes if debut - timedelta(minutes=60) <= d["_h"] <= fin + timedelta(minutes=30)]
    if len(autour) > 60:
        autour = autour[:60]
    erreurs: dict[str, int] = {}
    for d in echecs:
        k = (d.get("erreur") or "échec sans message")[:60]
        erreurs[k] = erreurs.get(k, 0) + 1
    # Pendant la panne, les autres fournisseurs répondaient-ils ?
    alternatives = []
    for autre, lignes in toutes.items():
        if autre == fournisseur:
            continue
        pendant = [d for d in lignes if debut <= d["_h"] <= fin and _compte(d)]
        if len(pendant) >= 2:
            ok = sum(1 for d in pendant if d["succes"])
            alternatives.append({"fournisseur": autre, "mesures": len(pendant), "reussies": ok})
    # Coupures du même fournisseur dans les jours qui précèdent (même un échec isolé).
    avant = [d for d in mes if debut - timedelta(days=JOURS_RECURRENCE) <= d["_h"] < debut]
    recurrence = [x["debut"].isoformat(timespec="minutes") for x in episodes(avant, debut)]
    # Preuves : le sceau immédiat de chaque échec, et le manifeste quotidien qui couvre la dernière ligne concernée.
    preuves_jour, par_fichier = [], {}
    for d in echecs:
        par_fichier[d["_fichier"]] = max(par_fichier.get(d["_fichier"], 0), d["_ligne"])
    for fichier, ligne in sorted(par_fichier.items()):
        m = _manifeste_couvrant(dossier_preuves, fichier, ligne)
        preuves_jour.append(m or {"fichier": fichier, "manifeste": None})
    cles = {f"{fournisseur}|{d['horodatage']}" for d in echecs}
    contrat = contrats.get(fournisseur) if isinstance(contrats, dict) else None
    derniere = mes[-1] if mes else {}
    rapport = {
        "identifiant": identifiant(fournisseur, debut),
        "version": maintenant.isoformat(timespec="seconds"),
        "statut": "terminé" if e["termine"] else "en cours",
        "fournisseur": fournisseur, "nom": nom, "page_statut": page_statut,
        "service": (contrat or {}).get("service"),
        "debut": debut.isoformat(timespec="seconds"),
        "dernier_echec": echecs[-1]["_h"].isoformat(timespec="seconds"),
        "retour": retour["_h"].isoformat(timespec="seconds") if retour else None,
        "retour_duree_ms": retour.get("duree_ms") if retour else None,
        "duree_min": round(e["duree"].total_seconds() / 60),
        "plus_longue_min": round(e["plus_longue"].total_seconds() / 60),
        "echecs": len(echecs),
        "mesures_pendant": sum(1 for d in mes if debut <= d["_h"] <= fin and _compte(d)),
        "seuil_min": SEUIL_MIN,
        "seuil_atteint": e["duree"] >= timedelta(minutes=SEUIL_MIN),
        "erreurs": dict(sorted(erreurs.items(), key=lambda kv: -kv[1])),
        "attaque": False,
        "modele": derniere.get("modele_id") or derniere.get("modele"),
        "hote": derniere.get("hote"), "point": derniere.get("point"),
        "intervalle_min": 10,
        "alternatives": alternatives,
        "recurrence": recurrence,
        "mesures": [_mesure_publique(d) for d in autour],
        "preuves": {"immediates": _sceaux_immediats(dossier_preuves, cles), "quotidiennes": preuves_jour},
        "contrat": ({"engagement_pct": contrat.get("engagement_pct"), "periode": contrat.get("periode"),
                     "paliers": contrat.get("paliers")} if contrat and contrat.get("engagement_pct") else None),
        "avertissement": AVERTISSEMENT,
    }
    return rapport


def _paris(h: datetime) -> str:
    try:
        from zoneinfo import ZoneInfo
        h = h.astimezone(ZoneInfo("Europe/Paris"))
    except Exception:          # pas de base de fuseaux : l'heure UTC, dite comme telle
        return f"{h:%H} h {h:%M} UTC"
    return f"{h:%H} h {h:%M}".lstrip("0")


def _duree(minutes: int) -> str:
    h, m = divmod(int(minutes), 60)
    return f"{h} h {m:02d}" if h else f"{m} min"


def produire(racine: Path, config: dict, contrats: dict, maintenant: datetime | None = None,
             jours: int = JOURS_SCAN) -> dict:
    """Crée ou met à jour les rapports des pannes récentes. Renvoie {rapports, signal}."""
    maintenant = maintenant or datetime.now(timezone.utc)
    donnees, preuves = racine / "data", racine / "preuves"
    sortie = racine / "rapports" / "incidents"
    toutes: dict[str, list[dict]] = {}
    for d in lire_mesures(donnees, maintenant - timedelta(days=jours + JOURS_RECURRENCE), maintenant):
        toutes.setdefault(d.get("fournisseur"), []).append(d)
    limite = maintenant - timedelta(days=jours)
    faits, a_signaler = [], []
    for fournisseur, mes in toutes.items():
        for e in episodes(mes, maintenant):
            if e["debut"] < limite:
                continue
            assez = len(e["echecs"]) >= MIN_ECHECS or e["duree"] >= timedelta(minutes=SEUIL_MIN)
            if not assez:
                continue
            ident = identifiant(fournisseur, e["debut"])
            chemin = sortie / f"{ident}.json"
            ancien = {}
            if chemin.exists():
                try:
                    ancien = json.loads(chemin.read_text(encoding="utf-8"))
                except ValueError:
                    ancien = {}
                if ancien.get("statut") == "terminé":
                    continue          # figé : on ne réécrit jamais un rapport terminé
            r = construire(e, fournisseur, toutes, donnees, preuves, config, contrats, maintenant)
            signale = list(ancien.get("signale", []))
            if "cree" not in signale:
                signale.append("cree")
                a_signaler.append((r, "cree"))
            elif r["seuil_atteint"] and "seuil" not in signale:
                a_signaler.append((r, "seuil"))
            if r["seuil_atteint"] and "seuil" not in signale:
                signale.append("seuil")
            r["signale"] = signale
            r["cree_le"] = ancien.get("cree_le") or r["version"]
            sortie.mkdir(parents=True, exist_ok=True)
            chemin.write_text(json.dumps(r, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            faits.append(ident)
    if faits or not (sortie / "index.json").exists():
        _ecrire_index(sortie, maintenant)
    signal = None
    if a_signaler:
        r, pourquoi = a_signaler[0]
        if len(a_signaler) == 1:
            en_cours = "en cours" if r["statut"] == "en cours" else f"revenu à {_paris(_h(r['retour']))}"
            titre = (f"Rapport d'incident · {r['nom']} : plus de 2 h de panne" if r["seuil_atteint"]
                     else f"Rapport d'incident · {r['nom']} : {r['echecs']} échecs")
            texte = (f"Début {_paris(_h(r['debut']))}, {en_cours}. Le brouillon DORA / NIS2 est prêt, avec ses preuves. "
                     f"À toi de voir s'il sert.")
            url = f"/rapport-incident?id={r['identifiant']}"
        else:
            titre = f"Rapports d'incident · {len(a_signaler)} pannes"
            texte = ", ".join(dict.fromkeys(x["nom"] for x, _ in a_signaler)) + ". Les brouillons DORA / NIS2 sont prêts."
            url = "/rapport-incident"
        signal = {"titre": titre[:120], "texte": texte[:240], "url": url}
    return {"rapports": faits, "signal": signal}


def _ecrire_index(sortie: Path, maintenant: datetime) -> None:
    liste = []
    for f in sorted(sortie.glob("IRIS-*.json"), reverse=True):
        try:
            r = json.loads(f.read_text(encoding="utf-8"))
        except ValueError:
            continue
        liste.append({k: r.get(k) for k in ("identifiant", "nom", "fournisseur", "debut", "retour", "statut",
                                            "duree_min", "plus_longue_min", "echecs", "seuil_atteint")})
    sortie.mkdir(parents=True, exist_ok=True)
    (sortie / "index.json").write_text(json.dumps({"genere_le": maintenant.isoformat(timespec="seconds"),
                                                   "rapports": liste[:200]}, ensure_ascii=False, indent=1) + "\n",
                                       encoding="utf-8")
