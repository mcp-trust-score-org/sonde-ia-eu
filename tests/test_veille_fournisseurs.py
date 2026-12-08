"""La veille de Côté fournisseurs et de Sur qui compter ? : des candidats, jamais de lancement de produit."""
import json
from datetime import datetime, timedelta, timezone

import httpx

from sonde.veille_fournisseurs import (analyser, en_markdown, etiquette_de, nouveautes, notification,
                                       pistes_comparateur, texte_de_page, veiller, _empreinte)

MAINTENANT = datetime(2026, 12, 7, 18, 0, tzinfo=timezone.utc)


def art(titre, media="Next", url=None):
    return {"titre": titre, "media": media, "url": url or "https://ex.fr/" + str(abs(hash(titre))), "date": "2026-12-07", "langue": "français"}


def test_les_etiquettes():
    assert analyser(art("OpenAI retire GPT-5 de son API le 11 décembre"))["etiquette"] == "fin"
    assert analyser(art("OpenAI to deprecate custom GPTs on December 11"))["etiquette"] == "fin"
    assert analyser(art("Mistral augmente ses prix pour les entreprises"))["etiquette"] == "prix"
    assert analyser(art("AWS brings Claude to customers' own data centers"))["etiquette"] == "donnees"
    assert analyser(art("Scaleway obtient la qualification SecNumCloud"))["etiquette"] == "donnees"
    assert analyser(art("OVHcloud et Mistral signent un partenariat pour une IA européenne"))["etiquette"] == "alliance"
    assert analyser(art("Crédit Agricole : notre partenariat avec Mistral")) is None      # un client : c'est le mercato
    assert analyser(art("La CNIL inflige une amende à OpenAI"))["etiquette"] == "confiance"


def test_jamais_un_lancement_de_produit():
    assert analyser(art("OpenAI lance GPT-6.2 Sol, son nouveau modèle")) is None
    assert analyser(art("Google unveils Gemini 4 Neon")) is None
    assert analyser(art("Anthropic dévoile un partenariat et lance Claude Opus 5.5")) is None
    # … sauf si le lancement arrête un service ou change un prix
    assert analyser(art("OpenAI lance GPT-6 et retire GPT-5 de l'API"))["etiquette"] == "fin"


def test_il_faut_un_fournisseur_dans_le_titre():
    assert analyser(art("Les prix de l'électricité augmentent")) is None
    assert analyser(art("Une start-up lève 10 millions")) is None


def test_rumeur_signalee():
    c = analyser(art("OpenAI pourrait augmenter ses prix, selon des sources"))
    assert c and c["alertes"]


def test_texte_et_nouveautes_d_une_page():
    avant = texte_de_page("<nav>menu</nav><h2>Arrêts</h2><table><tr><td>2026-11-18 gpt-5.2 shutdown 2027-01-11</td></tr></table>"
                          "<p>Les modèles listés ci-dessous seront arrêtés.</p><script>x()</script>")
    assert "menu" not in " ".join(avant) and "x()" not in " ".join(avant)
    etat = {"lignes": [_empreinte(l) for l in avant]}
    apres = avant + ["2026-12-07 gpt-5.4 mini shutdown 2027-03-01"]
    assert nouveautes(apres, etat) == ["2026-12-07 gpt-5.4 mini shutdown 2027-03-01"]
    assert nouveautes(apres, None) is None          # premier passage : on note la page, on ne signale rien


COMPARATEUR = {"fournisseurs": [
    {"nom": "Mistral AI", "court": "Mistral", "sources": [{"titre": "Mistral, inférence régionale", "url": "https://docs.mistral.ai/r"}]},
    {"nom": "STACKIT (groupe Schwarz)", "court": "STACKIT", "sources": [{"titre": "STACKIT AI", "url": "https://stackit.com/ai"}]},
    {"nom": "DeepSeek", "court": "DeepSeek", "sources": []},
]}


def test_pistes_pour_le_comparateur():
    p = pistes_comparateur([art("Mistral ouvre une région européenne pour ses données"),
                            art("DeepSeek publie un modèle open-weights"),
                            art("STACKIT devient compatible avec l'API OpenAI"),
                            art("Mistral lance un nouveau logo")], COMPARATEUR)
    assert [(x["fournisseurs"][0], x["critere"]) for x in p] == [("Mistral", "donnees_ue"), ("DeepSeek", "ouverts"), ("STACKIT", "api_standard")]


def _racine(tmp_path, annonces=None):
    (tmp_path / "iris").mkdir()
    (tmp_path / "iris" / "comparateur.json").write_text(json.dumps(COMPARATEUR), encoding="utf-8")
    (tmp_path / "iris" / "fournisseurs.json").write_text(json.dumps(annonces or {"annonces": []}), encoding="utf-8")
    return tmp_path


def _client(pages):
    def rep(req):
        txt = pages.get(str(req.url))
        return httpx.Response(200, text=txt) if txt is not None else httpx.Response(404)
    return httpx.Client(transport=httpx.MockTransport(rep))


CONF = {"fournisseurs_veille": {"pages": [{"nom": "OpenAI · arrêts", "fournisseur": "OpenAI", "etiquette": "fin",
                                            "url": "https://openai.test/deprecations"},
                                           {"nom": "Mistral · journal", "fournisseur": "Mistral AI", "url": "https://mistral.test/changelog"}]}}
PAGE = "".join(f"<p>Ligne ancienne numéro {i} de la page officielle</p>" for i in range(8))
SRC = "".join(f"<p>Hébergement des données, paragraphe {i}</p>" for i in range(8))


def test_un_passage_complet(tmp_path):
    racine = _racine(tmp_path, {"annonces": [{"qui": "OpenAI", "etiquette": "alliance", "date": "2026-11-19"}]})
    pages = {"https://openai.test/deprecations": PAGE, "https://mistral.test/changelog": PAGE,
             "https://docs.mistral.ai/r": SRC}
    s1 = veiller(CONF, racine, [art("OpenAI retire GPT-5 de son API le 11 décembre")], _client(pages), MAINTENANT)
    assert [c["etiquette"] for c in s1["candidats"]] == ["fin"]          # 1er passage : pages notées, pas signalées
    assert s1["comparateur"]["derniere_relecture"].startswith("2026-12-07")
    assert [x["titre"] for x in s1["comparateur"]["illisibles"]] == ["STACKIT AI"]

    pages["https://openai.test/deprecations"] = PAGE + "<p>2026-12-08 : gpt-5.4 mini shutdown le 1er mars 2027</p>"
    pages["https://mistral.test/changelog"] = PAGE + "<p>December 8, 2026 : Vibe Slides public preview</p>"
    pages["https://docs.mistral.ai/r"] = SRC + "<p>Nouveau : les données peuvent aussi être traitées aux États-Unis</p>"
    s2 = veiller(CONF, racine, [], _client(pages), MAINTENANT + timedelta(hours=5))
    page = [c for c in s2["candidats"] if c["source"] == "page officielle"]
    assert len(page) == 1 and page[0]["fournisseurs"] == ["OpenAI"] and "gpt-5.4 mini" in page[0]["lignes"][0]
    assert page[0]["nouveau"]                     # le changelog de Mistral (un lancement) n'est pas signalé
    assert s2["comparateur"]["a_reverifier"] == []        # relecture hebdomadaire : pas avant 7 jours
    s3 = veiller(CONF, racine, [], _client(pages), MAINTENANT + timedelta(days=7))
    assert [x["fournisseur"] for x in s3["comparateur"]["a_reverifier"]] == ["Mistral"]
    assert any(c["source"] == "page officielle" for c in s3["candidats"])   # reste signalée 7 jours
    md = (racine / "redaction" / "fournisseurs-candidats.md").read_text(encoding="utf-8")
    assert "Côté fournisseurs : à valider" in md and "Sur qui compter ? : à revérifier" in md and "traitées aux États-Unis" in md


def test_notification_seulement_pour_du_nouveau_serieux():
    s = {"candidats": [{"nouveau": True, "deja": None, "alertes": [], "score": 3, "media": "Next", "titre": "OpenAI retire GPT-5",
                        "url": "u", "etiquette": "fin", "fournisseurs": ["OpenAI"]},
                       {"nouveau": True, "deja": None, "alertes": [], "score": 1, "media": "X", "titre": "Alliance", "url": "v",
                        "etiquette": "alliance", "fournisseurs": ["Mistral AI"]}]}
    n = notification(s)
    assert n["titre"] == "Côté fournisseurs : une annonce à vérifier"
    assert notification({"candidats": [dict(s["candidats"][0], nouveau=False)]}) is None


def test_markdown_vide():
    md = en_markdown({"genere_le": "2026-12-07T18:00:00", "candidats": [], "pages": {}, "comparateur": {}})
    assert "Rien de nouveau" in md and "Rien à revérifier" in md


def test_ni_contenu_sponsorise_ni_fait_divers():
    assert analyser(art("AWS European Sovereign Cloud: architecture, assurance, and compliance", media="The Register",
                        url="https://www.theregister.com/paas-and-iaas/2026/12/04/partner-content-aws-european-sovereign-cloud")) is None
    assert analyser(art("OpenAI seeks to dismiss school shooting lawsuits as judge rejects bid")) is None
    assert analyser(art("Contenu sponsorisé : Scaleway et la souveraineté des données")) is None
    # … mais un vrai procès sur les données reste
    assert analyser(art("La CNIL inflige une amende à OpenAI pour ses données d'entraînement"))["etiquette"] == "confiance"
