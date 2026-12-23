"""Ligne de commande.

    python -m sonde mesurer                 # toutes les tâches, tous les fournisseurs avec clé
    python -m sonde mesurer --echantillon 3 # 3 tâches par exécution, en rotation (usage horaire)
    python -m sonde mesurer --fournisseurs scaleway ovhcloud
    python -m sonde rapport --jours 7       # écrit public/classement.md et public/resume.json
    python -m sonde chemin                  # relevé du chemin réseau réel de chaque API
    python -m sonde empreinte               # empreinte quotidienne des modèles
    python -m sonde horodater               # manifeste du jour + ancrage OpenTimestamps
    python -m sonde sceller                 # sceau immédiat des échecs récents (lancé par la veille)
    python -m sonde rapports-incidents      # brouillons DORA / NIS2 des pannes récentes (lancé par la veille)
    python -m sonde dossiers                # un dossier de surveillance par fournisseur
    python -m sonde rapport-public          # brouillon du rapport public

    python -m sonde veille [--boucle]       # appel minimal par fournisseur, chaque minute
    python -m sonde meteo                   # public/meteo.json : la météo de l'IA
    python -m sonde alertes                 # envoie les changements de temps (ntfy, webhook)
    python -m sonde avoirs --mois 2026-10 [--facture scaleway=2400] [--ticket ovhcloud=2026-10-08T09:20]
    python -m sonde attestation --fournisseur ovhcloud --debut 2026-11-16T14:00 --fin 2026-11-16T16:00
    python -m sonde bulletin                # image et texte du bulletin du matin
    python -m sonde direct                  # meteo + alertes (à lancer après chaque veille)
    python -m sonde actualites              # événements inattendus collectés (public/actualites.json)
    python -m sonde croiser                 # croise événements et mesures (rapports/croisement.md)
    python -m sonde tendances               # sujets grand public et liens du Détour (public/tendances.json)
    python -m sonde marches                 # marchés publics de l'IA, BOAMP et TED (public/marches.json)
    python -m sonde rediger                 # propositions d'articles du jour (redaction/propositions/)
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

import json
import re
import os
from datetime import datetime, timezone

from .mesure import RACINE, charger_yaml, executer
from .rapport import lire_lignes, produire


def _ajouter(lignes: list[dict], dossier: Path) -> None:
    dossier.mkdir(parents=True, exist_ok=True)
    with open(dossier / f"{datetime.now(timezone.utc):%Y-%m}.jsonl", "a", encoding="utf-8") as f:
        for l in lignes:
            f.write(json.dumps(l, ensure_ascii=False) + "\n")


def _utc(texte: str) -> datetime:
    d = datetime.fromisoformat(texte)
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def _direct(donnees: Path) -> None:
    from .alertes import traiter
    from .meteo import produire_meteo
    config = charger_yaml(RACINE / "config" / "fournisseurs.yaml")
    conf_v = charger_yaml(RACINE / "config" / "veille.yaml")
    meteo = produire_meteo(donnees, RACINE / "public", config, conf_v)
    print("  météo :", meteo["phrase"])
    for a in traiter(donnees, RACINE / "public", charger_yaml(RACINE / "config" / "contrats.yaml")):
        print(f"  alerte : {a['titre']} ({', '.join(a['canaux']) or 'aucun canal configuré'})")
    from .statuts import produire_statuts
    statuts = produire_statuts(config, RACINE / "public")
    lus = [k for k, v in statuts["fournisseurs"].items() if v.get("etat_officiel")]
    print(f"  pages de statut lues : {', '.join(lus) or 'aucune'}")
    from .sla import publier_contrats
    publier_contrats(charger_yaml(RACINE / "config" / "contrats.yaml"), RACINE / "public")
    from .retours import relever, totaliser
    n = relever(donnees)
    totaliser(donnees, RACINE / "public")
    if n:
        print(f"  retours des membres : {n} nouveau(x)")


def _commandes_direct(args, donnees: Path, preuves: Path) -> int:
    config = charger_yaml(RACINE / "config" / "fournisseurs.yaml")
    if args.commande == "veille":
        from .veille import boucle, veiller
        conf_v = charger_yaml(RACINE / "config" / "veille.yaml")
        point = os.environ.get("POINT_DE_MESURE", "local")
        apres = (lambda _l: _direct(donnees)) if args.avec_meteo else None
        if args.boucle:
            print(f"Veille à la minute depuis « {point} ». Ctrl+C pour arrêter.", flush=True)
            boucle(config, conf_v, donnees, point, apres)
            return 0
        lignes = asyncio.run(veiller(config, conf_v, donnees, point=point, fournisseurs_filtre=args.fournisseurs))
        for l in lignes:
            etat = f"ok en {l['ttft_ms']} ms" if l["succes"] else f"ÉCHEC ({l['erreur']})"
            print(f"  - {l['fournisseur']} · {l['modele_id'] or '?'} : {etat}")
        if apres:
            apres(lignes)
        return 0
    if args.commande in ("meteo", "direct"):
        if args.commande == "direct":
            _direct(donnees)
            return 0
        from .meteo import produire_meteo
        meteo = produire_meteo(donnees, RACINE / "public", config, charger_yaml(RACINE / "config" / "veille.yaml"))
        print(meteo["phrase"])
        for f in meteo["fournisseurs"]:
            print(f"  - {f['nom_court']} : {f['ciel']} ({f['libelle']}), vigilance {f['vigilance']}")
        return 0
    if args.commande == "alertes":
        from .alertes import traiter
        alertes = traiter(donnees, RACINE / "public", charger_yaml(RACINE / "config" / "contrats.yaml"))
        for a in alertes:
            print(f"  - {a['titre']} ({', '.join(a['canaux']) or 'aucun canal configuré'})")
        if not alertes:
            print("  aucun changement")
        return 0
    if args.commande == "avoirs":
        from .sla import mois_precedent, produire_avoirs
        mois = args.mois or mois_precedent()
        factures = {k: float(v.replace(",", ".")) for k, v in (x.split("=", 1) for x in args.facture)}
        tickets: dict[str, list[datetime]] = {}
        for x in args.ticket:
            k, v = x.split("=", 1)
            tickets.setdefault(k, []).append(_utc(v))
        res = produire_avoirs(donnees, RACINE / "public", RACINE / "reclamations", config,
                              charger_yaml(RACINE / "config" / "contrats.yaml"), mois, factures, tickets)
        if not res:
            print(f"  aucune mesure de veille pour {mois}")
        for r in res:
            dispo = "—" if r["disponibilite_pct"] is None else f"{r['disponibilite_pct']:.3f} %"
            ligne = f"  - {r['fournisseur']} : {dispo} mesurés (couverture {r['couverture_pct']} %), palier {r['avoir_pct']:g} %"
            if "avoir_eur" in r:
                ligne += f", avoir {r['avoir_eur']:.2f} € → reclamations/{mois}/{r['fournisseur']}.md"
            if r["minutes_non_decomptees_faute_de_ticket"]:
                ligne += (f", {r['minutes_non_decomptees_faute_de_ticket']} min de panne non décomptées faute de ticket "
                          f"(avec ticket immédiat : {r['disponibilite_si_ticket_immediat_pct']} %)")
            if r["engagement_pct"] is None:
                ligne += ", pas d'engagement renseigné dans config/contrats.yaml"
            ligne += f", à réclamer avant le {r['echeance']}" + ("" if r["verifie"] else " (contrat non vérifié)")
            print(ligne)
        return 0
    if args.commande == "dossier-client":
        from .dossier_client import assembler, ecrire
        from .sla import mois_precedent
        client = charger_yaml(Path(args.client_fichier)) if args.client_fichier else {}
        if args.client:
            client["nom"] = args.client
        if args.facture is not None:
            client.setdefault("factures", {}).setdefault(args.fournisseur, {})[args.mois or mois_precedent()] = args.facture
        d = assembler(donnees, RACINE / "public", RACINE / "preuves", config,
                      charger_yaml(RACINE / "config" / "contrats.yaml"), client, args.fournisseur, args.mois or mois_precedent())
        chemin = ecrire(d, Path(args.sortie))
        print(f"  dossier écrit : {chemin} ({len(d['pannes'])} panne(s))")
        return 0
    if args.commande == "attestation":
        from .attestation import attester, ecrire
        a = attester(donnees, preuves, config, args.fournisseur, _utc(args.debut), _utc(args.fin))
        chemin = ecrire(a, RACINE / "attestations")
        print(f"  - {chemin.relative_to(RACINE)} : {a['minutes_en_echec']} minutes en échec sur {a['minutes_mesurees']} mesurées")
        return 0
    if args.commande == "bulletin":
        from .bulletin import produire_bulletin
        for c in produire_bulletin(RACINE / "public", args.signature, args.adresse):
            print("  -", c.relative_to(RACINE))
        return 0
    return 1




def _couper(t: str, n: int = 120) -> str:
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= n else t[: n - 1].rsplit(" ", 1)[0] + "…"


def accroche(titre: str) -> str:
    """Le titre accrocheur d'un article, sans balises. Depuis le 22 décembre 2026, le titre tient en une phrase.
    Un ancien titre en deux phrases : on garde la 2e (« Les data centers coupés en premier ? »), plus accrocheuse,
    sauf si elle ne se lit pas seule (« Elle vise… ») : alors le titre entier."""
    titre = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", titre or "")).replace(" .", ".").replace(" ?", " ?").strip()
    m = re.match(r"^(.+?[.!?…])\s+(.+)$", titre)
    if not m:
        return titre
    suite = m.group(2)
    if re.match(r"(?i)^(il|elle|ils|elles|on|ce|cela|ça|c'|lui|leur|eux|son|sa|ses|celui|celle)\b", suite):
        return titre
    return suite


def notification_article(res: dict) -> dict:
    """La notification d'un article (À la une, Tous connectés), choix du 23 décembre 2026 : en gras, la rubrique
    et « 2 min » (court : sur iPhone, cette ligne tient sur une seule ligne et se coupe) ; dessous, le titre
    accrocheur en entier (jusqu'à 4 lignes). Sans ligne en gras, l'iPhone affichait « Iris from Iris ».
    « deux_modes » ajoute les boutons « 2 min » / « En entier » là où le téléphone les affiche (Android, ordinateur)."""
    rubrique = "À la une" if res["rubrique"] == "une" else "Tous connectés"
    return {"titre": f"{rubrique} · 2 min", "texte": _couper(accroche(res["titre"]), 170), "url": res["url"], "deux_modes": True}


def notification_detour(res: dict) -> dict:
    """Le Détour (style B) : le titre du lien en gras, coupé au « : » s'il est long ; puis la suite et la source.
    Plusieurs liens nouveaux : « Le Détour : 3 nouvelles lectures » et le premier titre."""
    n = res.get("nouveaux") or 0
    premier = re.sub(r"\s+", " ", res.get("premier") or "").strip()
    if n == 1 and premier:
        tete, _, suite = premier.partition(" : ") if len(premier) > 60 else (premier, "", "")
        texte = (suite[:1].upper() + suite[1:] + " · " if suite else "") + "Le Détour" + (f" · {res['source']}" if res.get("source") else "")
        return {"titre": _couper(tete, 70), "texte": _couper(texte), "url": res.get("url") or "/#detour"}
    return {"titre": f"Le Détour : {n} nouvelles lectures", "texte": _couper(premier or "Une sélection d'IRIS."),
            "url": res.get("url") or "/#detour"}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="sonde", description="Mesure des API d'IA européennes")
    sous = p.add_subparsers(dest="commande", required=True)

    m = sous.add_parser("mesurer", help="lancer une série de mesures")
    m.add_argument("--config", type=Path, default=RACINE / "config" / "fournisseurs.yaml")
    m.add_argument("--taches", type=Path, default=RACINE / "config" / "taches.yaml")
    m.add_argument("--donnees", type=Path, default=RACINE / "data")
    m.add_argument("--echantillon", type=int, default=None, help="nombre de tâches par exécution")
    m.add_argument("--fournisseurs", nargs="*", default=None)

    pn = sous.add_parser("plus-notifier", help="prévenir les abonnés du Récit de la semaine des nouveautés de iris/plus.json")
    pn.add_argument("--avant", required=True, help="la version précédente de iris/plus.json")
    pn.add_argument("--renvoyer", action="store_true", help="renvoyer la dernière météo (et le dernier « Et si… ? » s'il est plus récent)")
    r = sous.add_parser("rapport", help="produire le classement")
    r.add_argument("--donnees", type=Path, default=RACINE / "data")
    r.add_argument("--sortie", type=Path, default=RACINE / "public")
    r.add_argument("--jours", type=int, default=7)

    c = sous.add_parser("chemin", help="relever le chemin réseau réel")
    c.add_argument("--fournisseurs", nargs="*", default=None)
    e = sous.add_parser("empreinte", help="prendre l'empreinte des modèles")
    e.add_argument("--fournisseurs", nargs="*", default=None)
    sous.add_parser("horodater", help="manifeste du jour et ancrage OpenTimestamps")
    sous.add_parser("sceller", help="sceller tout de suite les échecs récents de la veille (OpenTimestamps)")
    sous.add_parser("rapports-incidents", help="brouillons DORA / NIS2 des pannes récentes (lancé par la veille)")
    d = sous.add_parser("dossiers", help="dossiers de surveillance par fournisseur")
    d.add_argument("--jours", type=int, default=30)
    rp = sous.add_parser("rapport-public", help="brouillon du rapport public")
    rp.add_argument("--jours", type=int, default=30)

    v = sous.add_parser("veille", help="appel minimal par fournisseur (à la minute)")
    v.add_argument("--boucle", action="store_true", help="tourner en continu, un passage par minute")
    v.add_argument("--avec-meteo", action="store_true", help="recalculer la météo et les alertes après chaque passage")
    v.add_argument("--fournisseurs", nargs="*", default=None)
    sous.add_parser("meteo", help="calculer la météo de l'IA")
    sous.add_parser("alertes", help="envoyer les alertes de changement de temps")
    sous.add_parser("direct", help="météo puis alertes")
    sous.add_parser("actualites", help="collecter les événements inattendus")
    sous.add_parser("croiser", help="croiser les événements avec les mesures")
    sous.add_parser("tendances", help="sujets grand public et articles pour le Détour")
    sous.add_parser("marches", help="marchés publics de l'IA (BOAMP, TED) pour le mercato (public/marches.json)")
    sous.add_parser("veille-mercato", help="candidats au mercato de l'IA dans la presse (public/mercato-candidats.json)")
    sous.add_parser("rediger", help="propositions d'articles du jour, selon la charte")
    sous.add_parser("site", help="données des onglets Premium du site (iris/donnees/)")
    pub = sous.add_parser("publier", help="publier un brouillon validé sur le site (iris/publies.json)")
    pub.add_argument("--rubrique", default="une")
    pub.add_argument("--date", default="")
    pub.add_argument("--numero", type=int, default=1)
    pub.add_argument("--forcer", action="store_true")
    pub.add_argument("--carte", action="store_true", help="dans les cartes seulement, pas en grand titre")
    pub.add_argument("--liens", default="", help="Détour : numéros des liens à garder, par exemple « 1, 3, 4 » (vide : tous)")
    pub.add_argument("--retirer", default="", help="dernier-une, dernier-tous_connectes, dernier-detour ou un identifiant")
    av = sous.add_parser("avoirs", help="avoirs dus selon les contrats")
    av.add_argument("--mois", default=None, help="AAAA-MM (par défaut : le mois précédent)")
    av.add_argument("--facture", nargs="*", default=[], help="fournisseur=montant en euros")
    av.add_argument("--ticket", nargs="*", default=[], help="fournisseur=AAAA-MM-JJTHH:MM (UTC), une par ticket")
    at = sous.add_parser("attestation", help="attestation de panne sur un créneau")
    at.add_argument("--fournisseur", required=True)
    at.add_argument("--debut", required=True, help="AAAA-MM-JJTHH:MM (UTC)")
    at.add_argument("--fin", required=True, help="AAAA-MM-JJTHH:MM (UTC)")
    dc = sous.add_parser("dossier-client", help="dossier d'incident complet pour un client")
    dc.add_argument("--fournisseur", required=True)
    dc.add_argument("--mois", default=None, help="AAAA-MM (par défaut : le mois précédent)")
    dc.add_argument("--client-fichier", default=None, help="fichier YAML du client (dépôt privé)")
    dc.add_argument("--client", default=None, help="nom du client, si pas de fichier")
    dc.add_argument("--facture", type=float, default=None, help="facture du mois en euros, si pas de fichier")
    dc.add_argument("--sortie", default=str(RACINE / "dossiers-clients"))
    b = sous.add_parser("bulletin", help="bulletin du matin (image + texte)")
    b.add_argument("--signature", default=os.environ.get("BULLETIN_SIGNATURE"))
    b.add_argument("--adresse", default=os.environ.get("BULLETIN_ADRESSE"))

    args = p.parse_args(argv)
    donnees, preuves = RACINE / "data", RACINE / "preuves"

    if args.commande in ("veille", "meteo", "alertes", "direct", "avoirs", "attestation", "bulletin", "dossier-client"):
        return _commandes_direct(args, donnees, preuves)

    if args.commande == "actualites":
        from .actualites import produire_actualites
        res = produire_actualites(charger_yaml(RACINE / "config" / "actualites.yaml"), RACINE)
        for nom, etat in res["sources"].items():
            print(f"  - {nom} : {etat['etat']}" + (f" ({etat['raison']})" if etat.get("raison") else ""))
        print(f"  {len(res['evenements'])} événement(s), {len(res['angles_morts_sonde'])} angle(s) mort(s) de la sonde")
        return 0

    if args.commande == "croiser":
        from .croisement import croiser
        res = croiser(RACINE / "public", [RACINE / "public" / "actualites.json", RACINE / "config" / "evenements.json"],
                      RACINE / "rapports")
        print(f"  {len(res['impacts'])} impact(s) à relire dans rapports/croisement.md")
        for i in res["impacts"]:
            print(f"  [{i['correlation']['niveau']:<12}] {i['evenement']['fournisseur']:<10} {i['evenement']['titre'][:70]}")
        return 0

    if args.commande == "tendances":
        from .tendances import produire_tendances
        res = produire_tendances(charger_yaml(RACINE / "config" / "redaction.yaml"), RACINE)
        for nom, etat in res["sources"].items():
            print(f"  - {nom} : {etat['etat']}" + (f" ({etat.get('nombre')})" if "nombre" in etat else f" ({etat.get('raison')})"))
        return 0

    if args.commande == "site":
        from .site import produire as produire_site
        res = produire_site(RACINE)
        print(f"  iris/donnees : {', '.join(res['copies'])} · {res['dossiers']} dossier(s) · {res['preuves']} preuve(s)")
        return 0

    if args.commande == "publier":
        from .publication import RefusPublication, publier, retirer
        if args.retirer:
            n = retirer(RACINE, args.retirer)
            print(f"  {n} élément(s) retiré(s) du site.")
            return 0 if n else 1
        try:
            res = publier(RACINE, args.rubrique, args.date, args.numero, args.forcer, carte=args.carte, liens=args.liens)
        except RefusPublication as e:
            print(f"::error::Publication refusée : {e}")
            print(f"  Publication refusée : {e}")
            return 1
        print(f"  Publié sur le site : {res['titre']} ({res['rubrique']}, brouillon du {res['date']})")
        if res["archive"]:
            print(f"  Article daté du {res['date']} : ajouté aux archives, sans notification.")
        elif res["rubrique"] == "meteo_semaine":   # publier.yml prévient avec plus-notifier
            pass
        elif res["rubrique"] != "detour":   # pour la notification envoyée par GitHub (publier.yml)
            (RACINE / "notification.json").write_text(json.dumps(
                notification_article(res), ensure_ascii=False), encoding="utf-8")
        elif res.get("nouveaux"):           # Le Détour : seulement s'il y a de vraies nouveautés
            (RACINE / "notification.json").write_text(json.dumps(notification_detour(res), ensure_ascii=False), encoding="utf-8")
        for a in res["alertes"]:
            print(f"::warning::{a}")
        return 0

    if args.commande == "plus-notifier":
        from .plus import notifier_nouveautes
        from .plus import nouveautes, _lire
        avant = Path(args.avant)
        if args.renvoyer:   # on fait comme si la dernière météo n'existait pas encore
            d = _lire(RACINE / "iris" / "plus.json") or {}
            d = dict(d, meteo_semaine=(d.get("meteo_semaine") or [])[1:])
            avant = Path("/tmp/plus-sans-derniere.json")
            avant.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
        attendues = nouveautes(_lire(avant), _lire(RACINE / "iris" / "plus.json"))
        envoyes = notifier_nouveautes(avant, RACINE / "iris" / "plus.json")
        print(f"  Le Récit de la semaine : {len(envoyes)} notification(s) envoyée(s) sur {len(attendues)}. " + " · ".join(envoyes))
        return 1 if len(envoyes) < len(attendues) else 0   # un envoi raté se voit en rouge dans Actions

    if args.commande == "marches":
        from .marches import collecter
        res = collecter(RACINE)
        for nom, etat in res["sources"].items():
            print(f"  - {nom} : {etat['etat']}" + (f" ({etat.get('nombre')})" if "nombre" in etat else f" ({etat.get('raison')})"))
        print(f"  → public/marches.json : {len(res['avis'])} avis sur 60 jours")
        return 0

    if args.commande == "veille-mercato":
        from .veille_mercato import veiller
        res = veiller(charger_yaml(RACINE / "config" / "redaction.yaml"), RACINE)
        for nom, etat in res["flux"].items():
            print(f"  - {nom} : {etat}")
        print(f"  → {len(res['candidats'])} candidat(s) · redaction/mercato-candidats.md")
        from .veille_mercato import notification
        notif = notification(res)
        # Le même passage nourrit Côté fournisseurs et Sur qui compter ? (sur les mêmes articles).
        conf = charger_yaml(RACINE / "config" / "redaction.yaml")
        if conf.get("fournisseurs_veille"):
            from .veille_fournisseurs import notification as notif_fournisseurs, veiller as veiller_fournisseurs
            try:
                cf = veiller_fournisseurs(conf, RACINE, res.get("_articles") or [])
                for nom, etat in cf["pages"].items():
                    print(f"  - page officielle {nom} : {etat}")
                cmp = cf["comparateur"]
                print(f"  → Côté fournisseurs : {len(cf['candidats'])} candidat(s) · Sur qui compter ? : "
                      f"{len(cmp['a_reverifier'])} source(s) à revérifier, {len(cmp['pistes'])} piste(s) · redaction/fournisseurs-candidats.md")
                n2 = notif_fournisseurs(cf)
                if n2 and not notif:
                    notif = n2
                elif n2:
                    notif["titre"] = f"Veille : {notif['titre'].split(' : ')[-1]} au mercato, {n2['titre'].split(' : ')[-1]} côté fournisseurs"
                    notif["elements"] = (notif.get("elements") or []) + n2["elements"]
                # Un fournisseur impose quelque chose à ses clients : un brouillon d'À la une tout de suite.
                from .annonce_du_jour import notification as notif_annonce, preparer as preparer_annonce
                brouillon = preparer_annonce(conf, RACINE, cf["candidats"], res.get("_articles") or [])
                if brouillon:
                    print(f"  → annonce du jour : À la une n° {brouillon['numero']} · {brouillon['titre']}")
                    notif = notif_annonce(brouillon, notif)
            except Exception as e:   # une veille en panne ne bloque pas celle du mercato
                print(f"  ⚠ veille de Côté fournisseurs en panne : {type(e).__name__}: {e}")
        (RACINE / "public" / "mercato-notification.json").write_text(json.dumps(notif or {}, ensure_ascii=False), encoding="utf-8")
        print("  → téléphone de la rédaction : " + (notif["titre"] if notif else "rien de nouveau"))
        return 0

    if args.commande == "rediger":
        from .redaction import rediger
        res = rediger(charger_yaml(RACINE / "config" / "redaction.yaml"), RACINE)
        for prop in res["propositions"]:
            titre = (prop.get("article") or {}).get("title") or f"{len(prop.get('liens') or [])} lien(s)"
            print(f"  [{prop['rubrique']:<14}] {prop['auteur']:<22} {titre[:70]} · {len(prop['alertes_charte'])} alerte(s)")
        print(f"  → redaction/propositions/{res['date']}.md")
        return 0

    if args.commande == "chemin":
        from .chemin import tracer
        config = charger_yaml(RACINE / "config" / "fournisseurs.yaml")
        point = os.environ.get("POINT_DE_MESURE", "GitHub Actions (" + os.environ.get("RUNNER_OS", "local") + ")")
        lignes = asyncio.run(tracer(config, args.fournisseurs, point))
        _ajouter(lignes, donnees)
        for l in lignes:
            print(f"  - {l['fournisseur']} ({l['hote']}) : {l['verdict']} · " + " ; ".join(l["constats"]))
        return 0

    if args.commande == "empreinte":
        from datetime import timedelta
        from .empreinte import executer_empreintes
        config = charger_yaml(RACINE / "config" / "fournisseurs.yaml")
        conf_e = charger_yaml(RACINE / "config" / "empreinte.yaml")
        anciennes = [l for l in lire_lignes(donnees, datetime(2000, 1, 1, tzinfo=timezone.utc)) if l.get("type") == "empreinte"]
        lignes = asyncio.run(executer_empreintes(config, conf_e, anciennes, os.environ, args.fournisseurs))
        _ajouter(lignes, donnees)
        for l in lignes:
            etat = "référence" if l["est_reference"] else f"similarité {l['similarite_reference']}"
            print(f"  - {l['fournisseur']} · {l['modele']} : {etat}" + (" · ALERTE changement probable" if l.get("alerte") else ""))
        return 0

    if args.commande == "rapports-incidents":
        from .rapport_incident import produire as produire_rapports
        contrats = charger_yaml(RACINE / "config" / "contrats.yaml") or {}
        res = produire_rapports(RACINE, charger_yaml(RACINE / "config" / "fournisseurs.yaml"),
                                contrats.get("contrats", contrats) if isinstance(contrats, dict) else {})
        for r in res["rapports"]:
            print("  -", r)
        if res["signal"]:
            Path("signal-incident.json").write_text(json.dumps(res["signal"], ensure_ascii=False), encoding="utf-8")
            print("  - à signaler à la rédaction :", res["signal"]["titre"])
        return 0

    if args.commande == "sceller":
        from .horodatage import ancrer, completer_incidents, sceller_incidents
        for s_ in completer_incidents(preuves):
            print("  -", s_)
        m = sceller_incidents(donnees, preuves)
        print(f"  - {m.relative_to(preuves)} : {ancrer(m)}" if m else "  - aucun nouvel échec à sceller")
        return 0

    if args.commande == "horodater":
        from .horodatage import ancrer, completer_preuves, ecrire_manifeste
        for s_ in completer_preuves(preuves):
            print("  -", s_)
        m = ecrire_manifeste(donnees, preuves)
        print(f"  - {m.name} : {ancrer(m)}")
        return 0

    if args.commande == "dossiers":
        from .dossier import produire_dossiers
        for chemin in produire_dossiers(donnees, RACINE / "dossiers", preuves, args.jours):
            print("  -", chemin.relative_to(RACINE))
        return 0

    if args.commande == "rapport-public":
        from .rapport_public import brouillon
        sortie = RACINE / "rapports"
        sortie.mkdir(exist_ok=True)
        f = sortie / "brouillon-courant.md"
        f.write_text(brouillon(donnees, preuves, args.jours), encoding="utf-8")
        print("  -", f.relative_to(RACINE))
        return 0

    if args.commande == "mesurer":
        config = charger_yaml(args.config)
        taches = charger_yaml(args.taches)["taches"]
        lignes = asyncio.run(executer(config, taches, args.donnees, args.echantillon, args.fournisseurs))
        mesures = [l for l in lignes if l["type"] == "mesure"]
        ok = sum(l["succes"] for l in mesures)
        print(f"{len(mesures)} appels, {ok} réussis, {len(mesures) - ok} échecs.")
        for l in lignes:
            if l["type"] == "absent":
                print(f"  - {l['fournisseur']} : modèle {l['modele']} introuvable dans le catalogue")
            elif l["type"] == "catalogue" and l["erreur"]:
                print(f"  - {l['fournisseur']} : catalogue illisible ({l['erreur'][:80]})")
        return 0

    print(produire(args.donnees, args.sortie, args.jours))
    return 0


if __name__ == "__main__":
    sys.exit(main())
