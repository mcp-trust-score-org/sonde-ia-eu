"""Une histoire, un seul article (30/12/2026) : les banques du 28 décembre ne passent plus deux fois."""
import json
from pathlib import Path

from sonde.coherence import meme_histoire

RACINE = Path(__file__).resolve().parent.parent


def _a(ident, date, urls, titre="Un titre"):
    return {"id": ident, "date": date, "title": titre, "sources": [{"label": u, "url": u} for u in urls]}


def test_memes_sources_dans_l_autre_rubrique_refuse():
    publies = {"une": [_a("u1", "2026-12-28", ["https://www.rtbf.be/a", "https://cyprus-mail.com/b", "https://ecb.europa.eu/c"],
                          "Par crainte des pirates, des banques éteignent leurs services")], "tous_connectes": []}
    nouveau = _a("t1", "2026-12-28", ["https://rtbf.be/a/", "http://cyprus-mail.com/b?utm=x", "https://nagelmackers.be"])
    msg = meme_histoire(nouveau, publies)
    assert msg and "À la une" in msg and "2 sources en commun" in msg


def test_une_source_commune_ou_vieille_histoire_passe():
    publies = {"une": [_a("u1", "2026-12-28", ["https://a.fr/1", "https://b.fr/2"])],
               "tous_connectes": [_a("t0", "2026-12-10", ["https://c.fr/3", "https://d.fr/4"])]}
    assert meme_histoire(_a("n1", "2026-12-29", ["https://a.fr/1", "https://e.fr/5", "https://f.fr/6"]), publies) is None
    assert meme_histoire(_a("n2", "2026-12-29", ["https://c.fr/3", "https://d.fr/4"]), publies) is None   # plus de 7 jours
    assert meme_histoire(_a("u1", "2026-12-28", ["https://a.fr/1", "https://b.fr/2"]), publies) is None   # lui-même


def test_plus_de_doublon_en_ligne_et_redirection_valide():
    pub = json.loads((RACINE / "iris" / "publies.json").read_text(encoding="utf-8"))
    ids = {a["id"] for r in ("une", "tous_connectes") for a in pub.get(r) or []}
    for ancien, garde in (pub.get("redirections") or {}).items():
        assert ancien not in ids and garde in ids
    for r in ("une", "tous_connectes"):
        for a in pub.get(r) or []:
            reste = {**pub, r: [x for x in pub[r] if x["id"] != a["id"]]}
            autres = {k: [x for x in v if x.get("date", "") <= a.get("date", "")] for k, v in reste.items() if k in ("une", "tous_connectes")}
            if a["date"] >= "2026-12-28":
                assert meme_histoire(a, autres) is None, a["id"]
