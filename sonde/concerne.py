"""« Et toi, tu dépends de quoi ? » (30 décembre 2026) : les services qu'un article touche directement.

Le lecteur choisit ses outils une fois sur le site (cartes à glisser, gardées dans son téléphone). Chaque article
porte la liste « concerne » des services dont les utilisateurs sont directement touchés ; le site affiche alors
« Te concerne · … » sur l'article. Tout le monde reçoit toutes les news : rien n'est caché ni trié.

Règle : rien que l'article ne prouve. Un service n'entre dans la liste que si ses utilisateurs sont eux-mêmes
touchés, ou ont quelque chose à faire. Dans le doute, la liste reste vide.

La même liste est recopiée dans iris/main.js (OUTILS) : tests/test_concerne.py vérifie qu'elles sont identiques.
"""
from __future__ import annotations

# clé : (nom affiché sur le site, quand la choisir)
SERVICES = {
    "whatsapp": ("WhatsApp", "les utilisateurs de WhatsApp (messages, appels, comptes)"),
    "gmail": ("Gmail", "les boîtes Gmail ou les comptes Google de particuliers"),
    "outlook": ("Outlook", "les boîtes Outlook, Hotmail ou les comptes Microsoft de particuliers"),
    "chatgpt": ("ChatGPT", "les utilisateurs de ChatGPT ou des assistants d'OpenAI"),
    "gemini": ("Gemini", "les utilisateurs de l'assistant Gemini de Google"),
    "copilot": ("Copilot", "les utilisateurs de l'assistant Copilot de Microsoft"),
    "banque": ("Ma banque", "les clients d'une banque en ligne ou d'une appli bancaire (comptes, virements, cartes)"),
    "operateur": ("Mon opérateur", "les abonnés d'un opérateur mobile ou Internet (Orange, SFR, Bouygues, Free, La Poste Mobile…)"),
    "mutuelle": ("Ma mutuelle", "les assurés d'une mutuelle ou d'une complémentaire santé, le numéro de Sécurité sociale"),
    "impots": ("Les impôts", "les usagers d'impots.gouv.fr ou de la DGFiP (déclaration, prélèvement, espace particulier)"),
    "netflix": ("Netflix", "les abonnés de Netflix"),
    "playstation": ("PlayStation", "les joueurs PlayStation (console, compte, PlayStation Store)"),
}

MAX = 3   # au-delà, l'étiquette ne veut plus rien dire

CONSIGNE = ("« concerne » : 0 à 3 clés de cette liste, les services dont les UTILISATEURS sont directement touchés ou "
            "ont quelque chose à faire ; une entreprise citée ne suffit pas ; dans le doute, [] (le cas le plus fréquent). "
            "Clés : " + ", ".join(SERVICES) + ".")

FORMAT = ',\n "concerne": ["0 à 3 clés de la liste, [] si aucune"]'


def nettoyer(liste) -> list[str]:
    """Les clés connues, sans doublon, dans l'ordre, trois au plus. Tout le reste est écarté."""
    if not isinstance(liste, (list, tuple)):
        return []
    vus: list[str] = []
    for x in liste:
        k = str(x or "").strip().lower()
        if k in SERVICES and k not in vus:
            vus.append(k)
    return vus[:MAX]


def controler(liste) -> list[str]:
    """Signalé en relecture, jamais bloquant : une clé inconnue est simplement écartée à la publication."""
    if liste is None:
        return []
    if not isinstance(liste, (list, tuple)):
        return ["« Te concerne » : la liste « concerne » est illisible ; l'article sera publié sans étiquette."]
    inconnues = [str(x) for x in liste if str(x or "").strip().lower() not in SERVICES]
    alertes = []
    if inconnues:
        alertes.append(f"« Te concerne » : service(s) inconnu(s) {', '.join(inconnues)} (liste : {', '.join(SERVICES)}) ; écarté(s).")
    if len({str(x or "").strip().lower() for x in liste} & set(SERVICES)) > MAX:
        alertes.append(f"« Te concerne » : plus de {MAX} services ; seuls les {MAX} premiers sont gardés.")
    return alertes


def en_clair(liste) -> str:
    """Pour les brouillons lus par la rédaction : « Gemini, Ma banque » (ou « aucun »)."""
    noms = [SERVICES[k][0] for k in nettoyer(liste)]
    return ", ".join(noms) if noms else "aucun"
