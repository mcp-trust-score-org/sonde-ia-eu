"""Notifications IRIS Plus : seuls une nouvelle météo de la semaine ou un nouveau « Et si… ? » préviennent."""

import json

import httpx

from sonde.plus import notifier_nouveautes, nouveautes

AVANT = {"meteo_semaine": [{"id": "2026-11-22", "titre": "Une semaine qui finit à l'orage."}],
         "et_si": [{"id": "edge", "question": "Et si votre IA marchait même quand Internet tombe ?"}]}


def test_nouveautes():
    assert nouveautes(AVANT, AVANT) == []                                   # correction de texte : rien
    apres = {"meteo_semaine": [{"id": "2026-11-29", "titre": "Beau fixe."}] + AVANT["meteo_semaine"],
             "et_si": [{"id": "post-quantique", "question": "Et si un ordinateur quantique lisait vos messages ?"}] + AVANT["et_si"]}
    n = nouveautes(AVANT, apres)
    assert [x["url"] for x in n] == ["/#plus-meteo", "/#plus-etsi-post-quantique"]
    assert all(x["sujet"] == "plus" for x in n) and n[0]["texte"] == "Beau fixe."
    assert nouveautes(None, apres) == [] and nouveautes({}, apres) == []    # première installation : rien


def test_envoi(tmp_path):
    avant, apres = tmp_path / "avant.json", tmp_path / "apres.json"
    avant.write_text(json.dumps(AVANT))
    apres.write_text(json.dumps({**AVANT, "et_si": [{"id": "gps", "question": "Et si le GPS s'arrêtait ?"}] + AVANT["et_si"]}))
    recus = []
    client = httpx.Client(transport=httpx.MockTransport(
        lambda r: recus.append((str(r.url), r.headers["authorization"], json.loads(r.content))) or httpx.Response(200)))
    faits = notifier_nouveautes(avant, apres, {"NOTIF_SECRET": "s", "SITE_URL": "https://iris.example"}, client)
    assert faits == ["Le Récit de la semaine · Et si… ?"]
    assert recus[0][0] == "https://iris.example/api/notifier" and recus[0][1] == "Bearer s" and recus[0][2]["sujet"] == "plus"
    assert notifier_nouveautes(avant, apres, {}, client) == []               # sans secret : rien


def test_envoi_suit_la_redirection_et_signale_un_refus(tmp_path, capsys):
    avant, apres = tmp_path / "a.json", tmp_path / "b.json"
    avant.write_text(json.dumps({"meteo_semaine": []}), encoding="utf-8")
    apres.write_text(json.dumps({"meteo_semaine": [{"id": "2026-12-13", "titre": "Météo"}]}), encoding="utf-8")
    def rep(req):
        if req.url.host == "iris.example":
            return httpx.Response(308, headers={"location": "https://www.iris.example/api/notifier"})
        return httpx.Response(200, json={"envoyes": 1})
    client = httpx.Client(transport=httpx.MockTransport(rep), follow_redirects=True)
    assert notifier_nouveautes(avant, apres, {"NOTIF_SECRET": "s", "SITE_URL": "https://iris.example"}, client) == ["Le Récit de la semaine · La météo"]
    refus = httpx.Client(transport=httpx.MockTransport(lambda req: httpx.Response(401, json={"erreur": "Non autorisé."})))
    assert notifier_nouveautes(avant, apres, {"NOTIF_SECRET": "s", "SITE_URL": "https://iris.example"}, refus) == []
    assert "HTTP 401" in capsys.readouterr().out
