import json

import httpx

from sonde.alerte_fournisseurs import MAX_PAR_DEPOT, nouvelles, proposer, proposition

A = {"date": "2026-12-23", "etiquette": "alliance", "qui": "Cohere, Aleph Alpha",
     "fait": "Le rapprochement de Cohere et d'Aleph Alpha est finalisé. Suite du texte.",
     "pour": "Demander par écrit ce que deviennent les produits utilisés.",
     "source": {"media": "Aleph Alpha", "url": "https://exemple.fr/cohere", "date": "2026-12-23"}}
B = {"date": "2027-01-22", "etiquette": "fin", "qui": "Anthropic", "fait": "Anthropic arrête un modèle.", "pour": "Migrer.",
     "source": {"media": "Anthropic", "url": "https://exemple.fr/arret", "date": "2026-11-23"}}


def test_seules_les_nouvelles_lignes_comptent():
    assert nouvelles({"annonces": [B]}, {"annonces": [A, B]}) == [A]


def test_une_correction_de_texte_ne_propose_rien():
    corrige = dict(B, fait="Anthropic arrête un modèle, texte corrigé.")
    assert nouvelles({"annonces": [B]}, {"annonces": [corrige]}) == []


def test_la_proposition_attend_la_redaction():
    p = proposition(A)
    it = p["item"]
    assert p["action"] == "proposer"          # « À valider » dans le pilotage, jamais un envoi direct
    assert it["type"] == "fournisseur" and it["url"] == f"/#fournisseurs-{A['date']}-cohere-aleph-alpha"   # la ligne qui en parle (31/12/2026)
    assert it["titre"] == "Le rapprochement de Cohere et d'Aleph Alpha est finalisé."
    assert len(it["titre"]) <= 120 and len(it["texte"]) <= 240
    assert it["fournisseurs"] == ["cohere", "aleph-alpha"]
    assert proposition(A)["item"]["cle"] == it["cle"]      # même ligne, même clé : pas de doublon si on redépose


def test_titre_long_arrete_avant_les_deux_points():
    a = dict(A, fait="Le rapprochement de Cohere et d'Aleph Alpha est finalisé : l'allemand Aleph Alpha opère désormais "
                     "sous la marque du canadien Cohere, avec des sièges au Canada et en Allemagne. Suite.")
    assert proposition(a)["item"]["titre"] == "Le rapprochement de Cohere et d'Aleph Alpha est finalisé."


def test_textes_longs_coupes():
    long = dict(A, fait="mot " * 80 + ".", pour="mot " * 120)
    it = proposition(long)["item"]
    assert len(it["titre"]) <= 120 and len(it["texte"]) <= 240 and it["texte"].endswith("…")


def _fichiers(tmp_path, avant, apres):
    fa, fb = tmp_path / "avant.json", tmp_path / "apres.json"
    fa.write_text(json.dumps({"annonces": avant}), encoding="utf-8")
    fb.write_text(json.dumps({"annonces": apres}), encoding="utf-8")
    return fa, fb


def test_envoi_au_pilotage(tmp_path):
    recus = []

    def site(req):
        recus.append((req.url.path, req.headers["authorization"], json.loads(req.content)))
        return httpx.Response(200, json={"ok": True})

    fa, fb = _fichiers(tmp_path, [B], [A, B])
    client = httpx.Client(transport=httpx.MockTransport(site))
    faits, attendues = proposer(fa, fb, env={"NOTIF_SECRET": "s", "SITE_URL": "https://iris.test"}, client=client)
    assert attendues == 1 and len(faits) == 1
    chemin, auth, corps = recus[0]
    assert chemin == "/api/file" and auth == "Bearer s" and corps["action"] == "proposer"


def test_import_en_masse_ne_propose_rien(tmp_path):
    lignes = [dict(B, source={"url": f"https://exemple.fr/{i}"}) for i in range(MAX_PAR_DEPOT + 1)]
    fa, fb = _fichiers(tmp_path, [], lignes)
    assert proposer(fa, fb, env={"NOTIF_SECRET": "s"}) == ([], 0)
