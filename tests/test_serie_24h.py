"""La veille de la série « 24 h chez… » : des vidéos candidates, jamais un épisode tout seul."""
import json
from datetime import datetime, timezone

import httpx

from sonde.serie_24h import analyser, identifiant_chaine, lignes_markdown, veiller

MAINTENANT = datetime(2026, 12, 4, 6, 0, tzinfo=timezone.utc)
CID = "UC" + "a" * 22


def video(titre, vid, jour="2026-12-01"):
    return f"""<entry><title>{titre}</title><link rel="alternate" href="https://www.youtube.com/watch?v={vid}"/>
    <published>{jour}T10:00:00+00:00</published><media:group xmlns:media="http://search.yahoo.com/mrss/">
    <media:description>Talk</media:description></media:group></entry>"""


FLUX = f"""<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
{video("How Revolut Cut AI Coding Costs 90% With Self-Hosted Open Models", "Ok6QdZHCcI8")}
{video("24 Hours Inside a $47M YC AI-native Insurance Startup", "5tjNU_hsERk")}
{video("How Acme Bank moved its support to AI agents in production", "acme1")}
{video("Opening Keynote with the CEO", "key1")}
{video("Agents 101: a tutorial", "tuto1")}
{video("A day in the life at Lumen, the AI-native law firm", "lumen1", "2026-11-01")}
</feed>"""


def transport(appels):
    def repondre(req):
        appels.append(str(req.url))
        if req.url.path == "/@aiDotEngineer":
            return httpx.Response(200, text=f'<link rel="canonical" href="https://www.youtube.com/channel/{CID}">')
        if req.url.path == "/@introuvable":
            return httpx.Response(404)
        if "feeds/videos.xml" in str(req.url):
            return httpx.Response(200, text=FLUX)
        return httpx.Response(404)
    return httpx.MockTransport(repondre)


CONF = {"serie_24h": {"jours": 14, "max": 8, "aussi_mercato": False, "chaines": [
    {"nom": "AI Engineer", "handle": "@aiDotEngineer", "ia": True},
    {"nom": "Chaîne fantôme", "handle": "@introuvable"}]}}


def test_tri_des_titres():
    assert analyser({"titre": "How Revolut Cut AI Coding Costs 90%", "url": "https://www.youtube.com/watch?v=x"})["score"] == 3
    j = analyser({"titre": "24 Hours Inside an AI-native Insurance Startup", "url": "https://www.youtube.com/watch?v=y"})
    assert j["type"] == "une journée" and j["video"] and j["score"] >= 4
    assert analyser({"titre": "Opening Keynote", "url": "https://www.youtube.com/watch?v=z"}, chaine_ia=True) is None
    assert analyser({"titre": "Mistral lève 2 milliards : levée de fonds record", "url": "u"}) is None
    # Pas d'IA, pas de candidat (sauf sur une chaîne d'IA)
    assert analyser({"titre": "Inside the new Airbus factory", "url": "u"}) is None
    assert analyser({"titre": "How we built our search at scale", "url": "https://youtu.be/a"}, chaine_ia=True)
    # Raconté par le fournisseur : gardé, mais signalé
    c = analyser({"titre": "How Intuit uses OpenAI to secure workflows", "url": "https://openai.com/x"}, fournisseur_du_flux="OpenAI")
    assert any("fournisseur" in a for a in c["alertes"]) and any("Pas une vidéo" in a for a in c["alertes"])


def test_identifiant_de_chaine():
    with httpx.Client(transport=transport([])) as cl:
        assert identifiant_chaine(cl, "@aiDotEngineer") == CID
        assert identifiant_chaine(cl, "@introuvable") is None


def test_veille_complete(tmp_path):
    (tmp_path / "iris").mkdir()
    # L'épisode 1 (Harper) est déjà publié : il ne revient pas.
    (tmp_path / "iris" / "main.js").write_text('source: { url: "https://www.youtube.com/watch?v=5tjNU_hsERk" }', encoding="utf-8")
    appels = []
    with httpx.Client(transport=transport(appels)) as cl:
        s = veiller(CONF, tmp_path, cl, MAINTENANT)
    titres = [c["titre"] for c in s["candidats"]]
    assert any("Revolut" in t for t in titres) and any("Acme" in t for t in titres)
    assert not any("Keynote" in t or "tutorial" in t or "Insurance" in t for t in titres)
    assert not any("Lumen" in t for t in titres)            # plus vieux que 14 jours
    assert s["chaines"]["@aiDotEngineer"] == CID
    assert "Chaîne fantôme" in s["flux"] and "introuvable" in s["flux"]["Chaîne fantôme"]
    # Deuxième passage : l'identifiant est gardé (pas de nouvelle visite de la page), rien n'est « nouveau »
    appels.clear()
    with httpx.Client(transport=transport(appels)) as cl:
        s2 = veiller(CONF, tmp_path, cl, MAINTENANT)
    assert not any(a.endswith("/@aiDotEngineer") for a in appels)
    assert not any(c["nouveau"] for c in s2["candidats"])
    md = "\n".join(lignes_markdown(s2["candidats"]))
    assert "🎬 vidéo" in md and "Revolut" in md


def test_section_dans_les_brouillons():
    from sonde.redaction import en_markdown
    s = {"date": "2026-12-04", "genere_le": "2026-12-04T05:00:00+00:00", "statut": "a_relire", "propositions": [],
         "serie_24h_candidats": [{"media": "AI Engineer", "titre": "How Revolut Cut AI Coding Costs 90%",
                                  "url": "https://www.youtube.com/watch?v=x", "date": "2026-12-01", "video": True,
                                  "type": "récit d'entreprise", "nouveau": True, "alertes": []}],
         "serie_24h_pannes": ["Chaîne fantôme (erreur (chaîne introuvable : vérifier son nom en @))"]}
    md = en_markdown(s)
    assert "## Candidats pour « 24 h chez… » (Le Détour)" in md
    assert "🆕" in md and "Chaînes à vérifier" in md


def test_moins_de_bruit_et_entreprises_suivies():
    assert analyser({"titre": "En immersion dans la Légion", "resume": "des agents et des modèles", "url": "u"}) is None
    assert analyser({"titre": "REPORTAGE. Un collectif réclame une convention citoyenne sur l'IA", "url": "u"}) is None
    assert analyser({"titre": "Building coding agents at Shopify", "url": "https://www.youtube.com/watch?v=2"}, chaine_ia=True)
    assert analyser({"titre": "Revolut: self-hosting open models", "url": "https://www.youtube.com/watch?v=1"}, chaine_ia=True)
    c = analyser({"titre": "Opella et Microsoft : la santé vérifiée par l'IA", "url": "u"}, surveiller=["Opella"])
    assert c["suivie"] == "Opella" and c["score"] >= 3 and "🔔" in c["alertes"][0]
