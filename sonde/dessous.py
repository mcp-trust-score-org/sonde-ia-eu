"""Le dessous d'Iris : sous la photo de chaque article, un rond jaune révèle un objet et une phrase-choc.

Le rédacteur propose le dessous avec l'article (champ « dessous » du brouillon) ; la publication le range dans
l'article de iris/publies.json, que le site lit (iris/main.js, loupeHtml). Les articles plus anciens ont leur
dessous dans iris/dessous.json. Règle : rien que l'article ne prouve ; un objet de la liste ci-dessous, jamais un autre.
"""
from __future__ import annotations

import re

# clé : (image, foyer x %, foyer y %, image créée avec un outil d'IA, quand la choisir)
OBJETS = {
    "cles": ("assets/dessous/cles.jpg", 55, 50, True, "clés d'accès, mots de passe, codes, chiffrement, données confiées"),
    "prise": ("assets/dessous/prise.jpg", 52, 46, True, "coupure, panne, électricité, se débrancher d'Internet"),
    "carte": ("assets/dessous/carte.jpg", 46, 50, True, "carte Vitale, mutuelle, banque, carte de fidélité, données personnelles"),
    "sablier": ("assets/dessous/sablier.jpg", 58, 55, True, "délai, retard, attente, durée de conservation, correctif qui tarde"),
    "bulle": ("assets/dessous/bulle.jpg", 56, 50, True, "SMS, messages, conversations, historique d'un assistant"),
    "interrupteur": ("assets/dessous/interrupteur.jpg", 55, 52, True, "une seule plateforme ou un seul logiciel qui coupe tout d'un coup"),
    "badge": ("assets/dessous/badge.jpg", 55, 60, True, "sous-traitant, prestataire, fournisseur à surveiller"),
    "boite": ("assets/dessous/boite-noire.jpg", 50, 62, True, "boîte noire : invérifiable, croire sur parole, on ne sait pas"),
    "colis": ("assets/dessous/colis.jpg", 58, 55, True, "livraison, colis, achats en ligne, logistique"),
    "manette": ("assets/dessous/manette.jpg", 52, 55, True, "jeu vidéo ou console bloqués par la plateforme"),
    "usine": ("assets/dessous/usine.jpg", 46, 45, True, "fabrication, usines, chaîne d'approvisionnement"),
    "oeil": ("assets/dessous/oeil.jpg", 62, 60, True, "surveillance, caméra, quelqu'un qui regarde ou contrôle sans être vu"),
    "fils": ("assets/dessous/fils.jpg", 57, 45, True, "une entreprise ou un fournisseur (des humains) qui décide à la place des gens"),
    "fils-robot": ("assets/dessous/fils-robot.jpg", 52, 45, True, "une IA ou un algorithme qui décide ou agit seul, à la place des gens"),
    "billets": ("assets/dessous/billets.jpg", 62, 55, True, "argent, paiement, liquide, coût d'une attaque"),
    "pellicule": ("assets/dessous/bobine.jpg", 54, 56, True, "film, série, streaming, œuvre modifiée"),
    "cable": ("assets/dessous/cable.jpg", 51, 47, True, "réseau, Internet, intermédiaire, service qui s'éteint"),
    "vendu": ("assets/dessous/vendu.jpg", 58, 50, True, "rachat, changement de propriétaire, emploi qui disparaît"),
    "peluche": ("assets/dessous/peluche.jpg", 50, 45, True, "jouet connecté, enfants, faux produits"),
    "maison": ("assets/dessous/maison.jpg", 58, 52, True, "logement, propriétaires, cadastre, immobilier, taxe foncière, objets connectés de la maison"),
    "puces": ("assets/dessous/puces.jpg", 50, 39, True, "puces, cartes graphiques, matériel"),
    "loi": ("assets/dessous/loi.jpg", 57, 60, True, "loi, juge, régulateur, obligation légale, tampon officiel"),
    "guichet": ("assets/dessous/guichet.jpg", 62, 50, True, "service public ou démarche en ligne fermé, administration, papiers d'identité, impôts"),
}

CONSIGNE = ("« dessous » : ce que l'actualité cache, pour la loupe jaune posée sur la photo. « voit » : ce que tout le monde "
            "voit, en une phrase courte. « choc » : la dépendance que l'article révèle, en une ou deux phrases très courtes "
            "(110 caractères au plus), au tutoiement, concrète, avec un chiffre ou un nom de l'article si possible, un "
            "contraste (ce qu'on croit / ce qui se passe) ; modèles : « Tu as payé le jeu. Il ne démarre pas sans la "
            "permission de Microsoft. », « 24 villes. Un seul bouton « off ». » ; fort mais vrai : rien que l'article et ses "
            "sources ne prouvent, jamais plus loin que les faits. « source » : d'où vient le fait (organisme ou média, court). "
            "« loupe » : l'étiquette sur la photo, 45 caractères au plus. Elle ne répète PAS le titre : elle dit le "
            "dessous caché, au lecteur, au tutoiement, comme une version courte de « choc » : ce qu'on lui cache ou "
            "ce qu'on décide à sa place (« ton assistant pouvait fouiller ton PC », « tes amis n'ont rien accepté », "
            "« ce film ne t'appartient pas », « tu paies, Google décide ce que tu cherches ») ; pas le chiffre du titre "
            "repris tel quel, jamais une formule vague ou abstraite (pas « un prestataire invisible », « le chiffrement est "
            "chez les fournisseurs »). « objet » : UNE clé de cette liste, jamais une "
            "autre : " + " ; ".join(f"{k} = {v[4]}" for k, v in OBJETS.items()))

FORMAT = (',\n "dessous": {"voit": "…", "choc": "…", "source": "…", "loupe": "45 caractères au plus", '
          '"objet": "une clé de la liste"}')


def controler(d: dict | None) -> list[str]:
    """Signalé en relecture, jamais corrigé en silence ; un dessous absent ou faux n'empêche pas de publier."""
    if not d:
        return ["Le dessous (la loupe sur la photo) manque : l'article sera publié sans loupe."]
    alertes = []
    if d.get("objet") not in OBJETS:
        alertes.append(f"Le dessous : objet « {d.get('objet')} » inconnu (liste : {', '.join(OBJETS)}) ; sans objet connu, pas de loupe.")
    if not (d.get("choc") or "").strip():
        alertes.append("Le dessous : la phrase-choc manque.")
    elif len(d["choc"].strip()) > 120:
        alertes.append(f"Le dessous : la phrase-choc fait {len(d['choc'].strip())} caractères, 110 au plus.")
    if len((d.get("loupe") or "").strip()) > 45:
        alertes.append(f"Le dessous : l'étiquette de la loupe fait {len(d['loupe'].strip())} caractères, 45 au plus.")
    if "!" in (d.get("choc") or "") + (d.get("loupe") or ""):
        alertes.append("Le dessous : point d'exclamation à retirer.")
    return alertes


def pour_le_site(d: dict | None, image_article: str) -> dict | None:
    """Le dessous du brouillon → le format lu par le site. None si l'objet est inconnu, ou si son image est déjà
    celle de l'article (la loupe montrerait la même image)."""
    if not d or d.get("objet") not in OBJETS or not (d.get("choc") or "").strip():
        return None
    img, fx, fy, ia, _ = OBJETS[d["objet"]]
    if img == image_article:
        return None
    propre = lambda s: re.sub(r"<[^>]+>", "", str(s or "")).strip()
    return {"voit": propre(d.get("voit")), "dessous": propre(d.get("choc")), "source": propre(d.get("source")),
            "loupe": propre(d.get("loupe"))[:45], "objet": d["objet"], "img": img, "fx": fx, "fy": fy, "ia": ia}
