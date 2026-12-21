import json
from datetime import datetime, timezone

import httpx

from sonde.redaction import en_markdown
from sonde.veille_mercato import a_signaler, analyser, deja_au_mercato, notification, veiller

MAINTENANT = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)


def rss(*items):
    corps = "".join(f"<item><title>{t}</title><link>{u}</link><pubDate>Mon, 30 Nov 2026 08:00:00 GMT</pubDate>"
                    f"<description>{d}</description></item>" for t, u, d in items)
    return f'<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>{corps}</channel></rss>'


def test_ce_qui_est_garde():
    a = analyser({"titre": "Revolut abandonne OpenAI et Anthropic au profit d'un modèle chinois", "url": "u", "media": "m"})
    assert a["type"] == "changement" and a["fournisseurs"] == ["OpenAI", "Anthropic"] and not a["alertes"]
    b = analyser({"titre": "La SNCF déploie Mistral auprès de ses agents", "url": "u", "media": "m"})
    assert b["type"] == "nouveau client" and b["fournisseurs"] == ["Mistral AI"]
    c = analyser({"titre": "AT&T reportedly in talks to replace OpenAI with open models", "url": "u", "media": "m"})
    assert c["alertes"]                                   # une rumeur est signalée, et passe derrière


def test_ce_qui_est_ecarte():
    for t in ["Mistral AI lève 2 milliards d'euros",              # levée de fonds
              "Essai : Gemini 3 face à ChatGPT",                  # test produit
              "Le mistral souffle sur la Provence : coupures",    # le vent
              "OpenAI echoes Anthropic's call to pace AI",        # pas de mouvement
              "L'équipe de France choisit son capitaine",         # pas de fournisseur
              "Confier ses peines de cœur à ChatGPT peut jeter de l'huile sur le feu",   # « confier » n'est pas un contrat
              "Claude Guéant choisit son avocat",                 # un prénom, pas Anthropic
              # Le fournisseur parle de lui-même (vraies fausses alertes du 1er décembre) :
              "AI Act : dès mercredi, ChatGPT, Claude ou encore Gemini passent au filigrane obligatoire en Europe",
              "Anthropic tue Claude Dispatch, son agent piloté depuis le smartphone, et dégaine son remplaçant",
              "OpenAI préférerait « ne jamais créer de superintelligence » plutôt que de perdre le contrôle",
              "L'IA d'Anthropic fissure la cryptographie post-quantique avant même sa mise en œuvre",
              # « lâcher » veut souvent dire « lancer » (2 décembre) :
              "AWS lâche les IA Mythos et GPT-6 Cyber sur les agents fantômes qui se cachent dans les entreprises",
              # un fournisseur qui déploie son propre produit (3 décembre) :
              "OpenAI rolls out Dots agent to ChatGPT Plus"]:
        assert analyser({"titre": t, "url": "u", "media": "m"}) is None, t


def test_partenariat_annonce_par_le_fournisseur():
    a = analyser({"titre": "Mistral AI signe un partenariat avec CMA CGM", "url": "u", "media": "m"})
    assert a and a["fournisseurs"] == ["Mistral AI"]


def test_blog_du_fournisseur():
    a = analyser({"titre": "Smart Biz iT builds a cyber coach for small businesses", "url": "u", "media": "OpenAI"}, "OpenAI")
    assert a["type"] == "annonce du fournisseur" and a["fournisseurs"] == ["OpenAI"] and a["alertes"]
    assert analyser({"titre": "People must remain in control of the future", "url": "u", "media": "OpenAI"}, "OpenAI") is None


def test_deja_au_mercato():
    mercato = {"transferts": [{"entreprise": "Groupement Mousquetaires"}, {"entreprise": "Revolut"}]}
    assert deja_au_mercato({"titre": "Revolut abandonne OpenAI"}, mercato) == "Revolut"
    assert deja_au_mercato({"titre": "Les Mousquetaires choisissent Claude"}, mercato) == "Groupement Mousquetaires"
    assert deja_au_mercato({"titre": "La SNCF déploie Mistral"}, mercato) is None


def test_veiller(tmp_path):
    (tmp_path / "iris").mkdir()
    (tmp_path / "iris" / "mercato.json").write_text(json.dumps({"transferts": [{"entreprise": "Revolut"}]}), encoding="utf-8")
    flux = {
        "https://presse.test/rss": rss(("La SNCF déploie Mistral auprès de ses agents", "https://presse.test/sncf", ""),
                                       ("Revolut abandonne OpenAI pour GLM", "https://presse.test/revolut", ""),
                                       ("Mistral AI lève 2 milliards", "https://presse.test/levee", "")),
        "https://blog.test/rss": rss(("Acme builds an assistant for nurses", "https://blog.test/acme", "")),
    }
    client = httpx.Client(transport=httpx.MockTransport(
        lambda req: httpx.Response(200, content=flux[str(req.url)].encode()) if str(req.url) in flux else httpx.Response(404)))
    conf = {"mercato_veille": {"aussi_detour": False, "aussi_presse": False, "flux": [
        {"nom": "Presse", "url": "https://presse.test/rss"},
        {"nom": "Blog", "url": "https://blog.test/rss", "fournisseur": "OpenAI", "langue": "anglais"},
        {"nom": "Cassé", "url": "https://casse.test/rss"}]}}
    s = veiller(conf, tmp_path, client, MAINTENANT)
    urls = [c["url"] for c in s["candidats"]]
    assert "https://presse.test/levee" not in urls
    assert urls[0] == "https://presse.test/sncf"                       # pas encore au mercato : en premier
    revolut = next(c for c in s["candidats"] if c["url"].endswith("revolut"))
    assert revolut["deja_au_mercato"] == "Revolut"
    assert s["flux"]["Cassé"].startswith("erreur")
    md = (tmp_path / "redaction" / "mercato-candidats.md").read_text(encoding="utf-8")
    assert "SNCF" in md and "Flux injoignables" in md and "- 🆕" not in md   # premier passage : rien n'est « nouveau »

    # Deuxième passage : un nouvel article apparaît, marqué 🆕 ; l'ancien garde sa date de première vue.
    flux["https://presse.test/rss"] = rss(("Orange choisit Claude d'Anthropic pour ses conseillers", "https://presse.test/orange", ""),
                                          ("La SNCF déploie Mistral auprès de ses agents", "https://presse.test/sncf", ""))
    s2 = veiller(conf, tmp_path, client, MAINTENANT.replace(hour=15))
    orange = next(c for c in s2["candidats"] if c["url"].endswith("orange"))
    sncf = next(c for c in s2["candidats"] if c["url"].endswith("sncf"))
    assert orange["nouveau"] and not sncf["nouveau"] and sncf["vu_le"].startswith("2026-12-01T10")
    assert "https://presse.test/orange" in [c["url"] for c in a_signaler(tmp_path)]
    assert notification(s) is None                       # premier passage : on ne prévient pas pour le stock
    n = notification(s2)
    assert n["action"] == "signaler" and n["titre"] == "Mercato : un candidat à vérifier" and "Orange" in n["texte"]
    assert n["url"] == "/pilotage.html#notifications" and n["silencieux"] and n["elements"][0]["url"].endswith("orange")   # rangé dans la boîte Veille

    # La rédaction écarte la SNCF et retient Orange dans le pilotage : la SNCF disparaît, Orange passe en tête.
    (tmp_path / "public" / "mercato-boite.json").write_text(json.dumps({"boite": [
        {"url": "https://presse.test/sncf", "etat": "ecarte"}, {"url": "https://presse.test/orange", "etat": "retenu"}]}), encoding="utf-8")
    s3 = veiller(conf, tmp_path, client, MAINTENANT.replace(hour=16))
    assert [c["url"] for c in s3["candidats"]][0].endswith("orange") and not any(c["url"].endswith("sncf") for c in s3["candidats"])
    assert "retenu par la rédaction" in (tmp_path / "redaction" / "mercato-candidats.md").read_text(encoding="utf-8")
    # Une rumeur ou une entreprise déjà au mercato ne réveille personne.
    assert notification({"candidats": [{**orange, "alertes": ["rumeur"]}, {**orange, "deja_au_mercato": "Orange"}]}) is None


def test_dans_les_brouillons():
    s = {"date": "2026-12-01", "propositions": [], "mercato_candidats": [
        {"media": "Les Echos", "titre": "La SNCF déploie Mistral", "url": "https://x", "date": "2026-11-30T08:00",
         "fournisseurs": ["Mistral AI"], "type": "nouveau client", "nouveau": True, "alertes": [], "deja_au_mercato": None}]}
    md = en_markdown(s)
    assert "Candidats au mercato" in md and "🆕" in md and "La SNCF déploie Mistral" in md
