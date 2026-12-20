"""L'annonce du jour : un fournisseur change ses règles → un brouillon d'À la une le jour même."""
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from sonde.annonce_du_jour import choisir, etiquette_annonce, notification, preparer
from sonde.publication import RefusPublication, publier
from sonde.veille_fournisseurs import analyser, veiller

RACINE = Path(__file__).resolve().parent.parent
SOIR = datetime(2026, 12, 18, 21, 23, tzinfo=timezone.utc)     # 22 h 23 à Paris
MIDI = datetime(2026, 12, 18, 11, 23, tzinfo=timezone.utc)
BASE = "https://www.anthropic.com/news"
URL = BASE + "/expanding-safeguards"
CONF = {"annonce_du_jour": {"actif": True, "max_par_jour": 2, "max_lectures": 8,
                            "pages": [{"nom": "Anthropic", "fournisseur": "Anthropic", "url": BASE, "motif": "/news/[a-z0-9-]+"}]},
        "fournisseurs_veille": {"comparateur_actif": False}, "lecture": {"min_caracteres": 100},
        "redacteur": {"essais": 1, "services": [{"nom": "Faux", "base_url": "https://llm.test/v1", "cle_env": "CLE", "modeles": ["m"]}]}}
ARTICLE = {"tag": "IA", "title": "Un modèle refusera certains travaux.<br/>Le fournisseur <mark>garde la main.</mark>",
           "chapo": "Un changement de règles.", "fait": ["Le fait."], "consequence": ["La suite."],
           "lien": ["La dépendance.", "Qui s'en aperçoit ?"],
           "une_mini": {"fait": "Le fournisseur limite un usage.", "consequence": "Les clients changent d'outil.", "dependance": "Louer, c'est dépendre."},
           "sources": [{"label": "Anthropic", "url": URL}], "a_verifier": []}


def client(nouvelle=True, reponse=ARTICLE, page_ok=True, appels=None):
    def rep(req):
        u = str(req.url)
        if u == BASE:
            liens = '<a href="/news/ancienne-annonce">Une ancienne annonce de recherche</a>'
            if nouvelle:
                liens += '<a href="/news/expanding-safeguards">Expanding our safeguards on AI research</a>'
            return httpx.Response(200, html=liens)
        if u == URL:
            if not page_ok:
                return httpx.Response(403)
            return httpx.Response(200, html="<article>" + "<p>Our next model will block this kind of work for all users by default.</p>" * 5 + "</article>")
        if "llm.test" in u:
            if appels is not None:
                appels.append(u)
            return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(reponse)}}]}) if reponse else httpx.Response(500)
        return httpx.Response(404)
    return httpx.Client(transport=httpx.MockTransport(rep))


@pytest.fixture
def racine(tmp_path):
    for d in ("redaction/propositions", "iris", "public"):
        (tmp_path / d).mkdir(parents=True)
    shutil.copy(RACINE / "redaction" / "CHARTE.md", tmp_path / "redaction")
    shutil.copy(RACINE / "iris" / "themes.json", tmp_path / "iris")
    (tmp_path / "iris" / "publies.json").write_text('{"une": [], "tous_connectes": [], "detour": []}', encoding="utf-8")
    veiller(CONF, tmp_path, [], client(nouvelle=False), MIDI)      # premier passage : on note, on ne signale rien
    return tmp_path


def passage(racine, quand=SOIR, **k):
    c = client(**k)
    cf = veiller(CONF, racine, [], c, quand)
    return cf, preparer(CONF, racine, cf["candidats"], [], c, {"CLE": "x"}, quand, lambda s: None)


def test_un_brouillon_le_jour_meme_publiable(racine):
    cf, b = passage(racine)
    assert [(c["source"], c["etiquette"], c["nouveau"]) for c in cf["candidats"]] == [("annonce officielle", "usages", True)]
    assert b["numero"] == 1 and b["redige"]
    n = notification(b, {"elements": [{"url": "x"}]})
    assert "Anthropic" in n["titre"] and "numéro 1" in n["texte"] and n["elements"]
    assert "Annonce du jour" in (racine / "redaction/propositions/2026-12-18.md").read_text(encoding="utf-8")
    assert json.loads((racine / "iris/publies.json").read_text(encoding="utf-8"))["une"] == []      # rien de publié tout seul
    publier(racine, "une", "2026-12-18", b["numero"])
    une = json.loads((racine / "iris/publies.json").read_text(encoding="utf-8"))["une"][0]
    assert une["theme"] == "ia" and une["img"].endswith("/ia.jpg")


def test_il_s_ajoute_aux_brouillons_du_matin(racine):
    f = racine / "redaction/propositions/2026-12-18.json"
    f.write_text(json.dumps({"date": "2026-12-18", "propositions": [
        {"rubrique": "une", "auteur": "m", "article": {}, "statut": "publie"}]}), encoding="utf-8")
    _, b = passage(racine)
    props = json.loads(f.read_text(encoding="utf-8"))["propositions"]
    assert b["numero"] == 2 and props[0]["statut"] == "publie" and props[1]["origine"] == "jour_meme"


def test_jamais_deux_fois_la_meme(racine):
    assert passage(racine)[1]
    assert passage(racine)[1] is None


def test_le_redacteur_ecarte_ce_qui_ne_s_impose_pas(racine):
    assert passage(racine, reponse={"aucun": True, "raison": "une étude"})[1] is None
    assert not (racine / "redaction/propositions/2026-12-18.json").exists()


def test_redacteur_muet_ou_page_fermee_on_previent_quand_meme(racine):
    b = passage(racine, reponse=None)[1]
    assert b and not b["redige"] and "n'a pas pu écrire" in notification(b)["texte"]
    with pytest.raises(RefusPublication):
        publier(racine, "une", "2026-12-18", 1)


def test_pas_d_article_ecrit_sur_un_simple_titre(racine):
    appels = []
    cands = [{"source": "annonce officielle", "etiquette": "usages", "url": URL, "titre": "Expanding our safeguards", "media": "Anthropic",
              "fournisseurs": ["Anthropic"], "nouveau": True, "score": 5, "alertes": []}]
    b = preparer(CONF, racine, cands, [], client(page_ok=False, appels=appels), {"CLE": "x"}, SOIR, lambda s: None)
    assert not b["redige"] and appels == []


def test_un_passage_de_la_redaction_ne_l_efface_pas(racine):
    from sonde.redaction import rediger
    assert passage(racine)[1]
    rediger({"redacteur": {"services": []}, "rythme": {"sujet_du_jour": {"actif": False}}}, racine,
            httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(404))), {}, SOIR, lambda s: None)
    props = json.loads((racine / "redaction/propositions/2026-12-18.json").read_text(encoding="utf-8"))["propositions"]
    assert props[0]["origine"] == "jour_meme" and sum(p.get("origine") == "jour_meme" for p in props) == 1


def presse(titre):
    return analyser({"titre": titre, "url": "https://ex.fr/a", "media": "X", "date": "2026-12-18T20:00+00:00"})


def test_les_titres_de_presse_du_19_decembre():
    for t in ("Is Anthropic restricting AI research for safety — or to ‘kneecap’ its competitors?",
              "accusée de « sabotage », Anthropic va brider davantage Claude pour freiner la course à l’IA"):
        assert presse(t)["etiquette"] == "usages", t


def test_ce_qui_n_est_pas_un_usage_limite():
    for t in ("Italy bans DeepSeek from app stores", "ChatGPT bloqué en Italie par le régulateur", "OpenAI lance un mode qui limite les erreurs",
              "Anthropic is becoming one of the greatest threats to scientific freedom"):
        assert presse(t) is None, t
    assert etiquette_annonce("Introducing Claude Opus 5.6", "The model will block some requests.") is None
    assert etiquette_annonce("A new study on work", "This will allow teams to go faster.") is None


def test_la_presse_ne_relance_pas_un_sujet_deja_en_une():
    c = {**presse("Anthropic va brider Claude"), "nouveau": True, "deja": None}
    assert choisir([c], {"une": []}, set(), SOIR)
    assert choisir([c], {"une": [{"date": "2026-12-18", "title": "Sauf chez Anthropic."}]}, set(), SOIR) is None
    assert choisir([c], {"une": []}, {"Anthropic|2026-12-18"}, SOIR) is None
