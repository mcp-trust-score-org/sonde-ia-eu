"""À la une hors panne : le sujet tech le plus repris par la presse (cas réel : Muse, de Meta, le 7/12/2026)."""
from datetime import datetime, timezone

from sonde.redaction import _sujet_hors_panne, placer_hors_panne
from sonde.sujet_du_jour import candidats, noms

MAINTENANT = datetime(2026, 12, 8, 4, 50, tzinfo=timezone.utc)
MOTS = ["IA", "cloud", "panne"]


def _a(media, titre, url, date="2026-12-07T15:00+00:00"):
    return {"media": media, "titre": titre, "url": url, "date": date}


TEND = {
    "detour": [
        _a("Next", "Meta lance son agent IA Muse en Europe", "https://next.ink/muse"),
        _a("Numerama", "Meta lance Muse en France : on a testé l'agent IA", "https://numerama.com/muse"),
        _a("Clubic", "Panne géante chez Cloudflare : des milliers de sites coupés", "https://clubic.com/panne"),
        _a("Clubic", "Cloudflare : la panne expliquée", "https://clubic.com/panne2"),
        _a("Next", "Cloudflare publie son rapport de panne", "https://next.ink/panne"),
        _a("Numerama", "Bon plan : Cloudflare en promotion", "https://numerama.com/bon-plan/cloudflare"),
        _a("Next", "Vieux sujet sur Muse", "https://next.ink/vieux", date="2026-12-01T10:00+00:00"),
    ],
    "themes": [_a("Blog du Modérateur", "Muse : l'agent IA de Meta est disponible gratuitement en France", "https://bdm.fr/muse")],
    "presse": [_a("franceinfo", "Élections : le second tour se précise", "https://franceinfo.fr/politique"),
               _a("Le Monde", "Muse, l'agent IA de Meta, arrive en France", "https://lemonde.fr/muse")],
}


def test_les_noms_d_un_titre():
    assert noms("Meta's Muse Ember 1.1 scores 41") >= {"Meta", "Muse", "Ember"}
    assert "Le" not in noms("Le loup revient") and "IA" not in noms("Une IA pour tous")


def test_le_sujet_le_plus_repris_sans_les_pannes_ni_le_sponsorise():
    c = candidats(TEND, MAINTENANT, mots_tech=MOTS)
    assert c[0]["nom"] in ("Meta", "Muse")
    assert c[0]["medias"] == ["Blog du Modérateur", "Le Monde", "Next", "Numerama"]
    assert all(a["url"] != "https://next.ink/vieux" for a in c[0]["articles"])   # plus de 36 heures
    assert all(x["nom"] != "Cloudflare" for x in c)   # les pannes passent par la sonde ; le bon plan est sponsorisé


def test_un_sujet_deja_propose_ou_deja_en_une_ne_revient_pas():
    assert candidats(TEND, MAINTENANT, deja={"Muse|2026-12-07", "Meta|2026-12-07"}, mots_tech=MOTS) == []
    assert candidats(TEND, MAINTENANT, en_ligne=["Muse arrive.<br/>Un agent <mark>gratuit</mark>."], mots_tech=MOTS)[0]["nom"] == "Meta"
    assert candidats(TEND, MAINTENANT, deja={"Muse|2026-11-20", "Meta|2026-11-20"}, mots_tech=MOTS)   # plus de 7 jours


class _Redacteur:
    actif, modele, journal = True, "faux-modele", []

    def __init__(self, choix):
        self.choix, self.consignes = choix, []

    def ecrire(self, consigne, fiche, rubrique=None):
        self.consignes.append(consigne)
        if "HORS PANNE" in consigne:
            return self.choix
        return {"tag": "À chaud", "title": "Un agent IA arrive.<br/>Meta le lance <mark>gratuitement</mark>.",
                "chapo": "Muse est disponible en France depuis lundi.", "fait": ["Meta a lancé Muse le 7 décembre."],
                "consequence": ["L'agent accède aux mails."], "lien": ["Et après ?"],
                "une_mini": {"fait": "a", "consequence": "b", "dependance": "c"},
                "sources": [{"label": "Next", "url": "https://next.ink/muse"}]}


def test_le_redacteur_choisit_puis_ecrit_sans_lien_invente():
    r = _Redacteur({"sujet": "Muse, l'agent IA de Meta", "dependance": "On lui confie ses mails.",
                    "urls": ["https://next.ink/muse", "https://bdm.fr/muse", "https://invente.example/x"]})
    deja = {}
    p = _sujet_hors_panne(r, None, TEND, deja, MAINTENANT, MAINTENANT, {}, {"actif": False}, [], {}, MOTS)
    assert p["origine"] == "hors_panne" and p["tag_interne"] == "Non mesuré" and p["rubrique"] == "une"
    assert [a["url"] for a in p["fiche"]["articles_de_presse"]] == ["https://next.ink/muse", "https://bdm.fr/muse"]
    assert "Sans objet" in p["fiche"]["mesures_de_la_sonde"]
    assert p["article"]["title"].startswith("Un agent IA")
    assert any(x.endswith("|2026-12-08") for x in deja["sujet_du_jour"])
    assert "vie privée" in r.consignes[0] and "deja_en_ligne" in r.consignes[0]


def test_aucun_sujet_retenu_est_dit():
    r = _Redacteur({"aucun": True, "raison": "affaire visant une personne"})
    p = _sujet_hors_panne(r, None, TEND, {}, MAINTENANT, MAINTENANT, {}, {"actif": False}, [], {}, MOTS)
    assert p["article"] == {} and "affaire visant une personne" in p["alertes_charte"][0]


def test_place_en_numero_un_seulement_sans_panne_mesuree():
    hp = {"rubrique": "une", "origine": "hors_panne", "article": {"title": "x"}}
    sans = [{"rubrique": "une", "tag_interne": "Aucune anomalie"}, {"rubrique": "tous_connectes"}]
    placer_hors_panne(sans, hp)
    assert sans[0] is hp
    avec = [{"rubrique": "une", "tag_interne": "Confirmé"}]
    placer_hors_panne(avec, hp)
    assert avec[1] is hp
    vide = [{"rubrique": "tous_connectes"}]
    placer_hors_panne(vide, hp)
    assert vide[0] is hp


def test_seuls_les_titres_en_une_des_7_derniers_jours_ecartent_un_sujet():
    r = _Redacteur({"aucun": True, "raison": "x"})
    vieux = [{"id": "20261101-muse", "titre": "Muse et Meta"}]
    assert _sujet_hors_panne(r, None, TEND, {}, MAINTENANT, MAINTENANT, {}, {"actif": False}, vieux, {}, MOTS) is not None
    recent = [{"id": "20261207-muse", "titre": "Muse et Meta, encore"}]
    assert _sujet_hors_panne(r, None, TEND, {}, MAINTENANT, MAINTENANT, {}, {"actif": False}, recent, {}, MOTS) is None


def test_un_incident_sans_effet_ne_devient_plus_un_brouillon():
    from sonde.redaction import vaut_un_brouillon
    mineur = {"niveau": "non_concerne", "evenement": {"gravite": "minor", "presse": {"nb_medias": 0}}}
    assert not vaut_un_brouillon(mineur)                     # Cloudflare, 0 minute chez Mistral : non
    assert vaut_un_brouillon({**mineur, "evenement": {"gravite": "major"}})                 # grave : oui
    assert vaut_un_brouillon({**mineur, "evenement": {"presse": {"nb_medias": 3}}})         # repris : oui
    assert vaut_un_brouillon({"niveau": "confirme", "evenement": {}})                       # mesuré : oui
    assert vaut_un_brouillon({"niveau": "non_mesure", "evenement": {}})


def test_le_choix_du_sujet_tient_dans_la_limite_de_groq():
    """10 et 11 décembre 2026 : la fiche entière (8 sujets, tous leurs articles) dépassait la limite de Groq (413).
    Le choix part maintenant avec une fiche courte, qui tient dans la même limite que les autres requêtes."""
    import json
    import httpx
    from pathlib import Path
    import yaml
    from sonde.redaction import Redacteur, consigne_du_choix, fiche_du_choix
    racine = Path(__file__).resolve().parents[1]
    conf = yaml.safe_load((racine / "config" / "redaction.yaml").read_text(encoding="utf-8"))
    envoyes = []

    def repondre(req):
        envoyes.append(json.loads(req.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"aucun": true, "raison": "test"}'}}]})
    client = httpx.Client(transport=httpx.MockTransport(repondre))
    charte = (racine / "redaction" / "CHARTE.md").read_text(encoding="utf-8")
    r = Redacteur(conf["redacteur"], charte, client, {"GROQ_API_KEY": "cle"}, attendre=lambda s: None)
    sujets = [{"nom": f"Entreprise {i}", "medias": {f"Média {k}" for k in range(9)},
               "articles": [{"media": f"Média {k}", "titre": "Un titre d'article assez long " * 4,
                             "url": f"https://exemple.fr/{i}/{k}", "date": "2026-12-10T08:00+00:00",
                             "resume": "Un résumé détaillé de l'article, avec des chiffres et des noms. " * 8 + "[&#8230;]"}
                            for k in range(10)]} for i in range(8)]
    fiche = fiche_du_choix(sujets, ["Un titre déjà en une " * 3] * 15)
    assert len(fiche["sujets_repris_par_la_presse"]) == 6
    assert all(len(s["articles"]) == 3 for s in fiche["sujets_repris_par_la_presse"])
    assert "&#8230;" not in json.dumps(fiche, ensure_ascii=False)
    r.ecrire(consigne_du_choix("jeudi 10 décembre 2026"), fiche, "choix_une")
    assert "À la une : l'édition pour les entreprises" in envoyes[0]["messages"][0]["content"]
    assert sum(len(m["content"]) for m in envoyes[0]["messages"]) <= 17000
