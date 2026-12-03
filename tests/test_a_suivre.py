import json
from datetime import datetime, timezone

import httpx

from sonde.redaction import a_suivre_recents, en_markdown
from sonde.tendances import lire_pages_articles

PAGE = """<html><body><nav><a href="/articles">Articles</a></nav>
<a class="card" href="/articles/artificial-analysis-safety-index"><h3>Toward a safer future: the Artificial Analysis Safety Index</h3><span>December 1, 2026</span></a>
<a href="https://artificialanalysis.ai/articles/aa-robotics-sim"><div>Can language models drive a humanoid robot?</div></a>
<a href="/articles/artificial-analysis-safety-index">Read more</a>
<a href="/models/gpt-6">GPT-6 model page</a></body></html>"""

SRC = [{"nom": "Artificial Analysis", "url": "https://artificialanalysis.ai/articles", "motif": "/articles/[a-z0-9-]+"}]


def test_lire_la_page_d_articles():
    client = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, text=PAGE)))
    maintenant = datetime(2026, 12, 2, 4, 40, tzinfo=timezone.utc)
    vus = lire_pages_articles(client, SRC, {"https://artificialanalysis.ai/articles/aa-robotics-sim": "2026-11-25"}, maintenant)
    assert [a["url"].rsplit("/", 1)[1] for a in vus] == ["artificial-analysis-safety-index", "aa-robotics-sim"]
    assert vus[0]["titre"] == "Toward a safer future: the Artificial Analysis Safety Index" and vus[0]["vu_le"] == "2026-12-02"
    assert vus[1]["vu_le"] == "2026-11-25"          # déjà vu : garde sa première date


def test_dans_les_brouillons():
    tend = {"a_suivre": [{"media": "Artificial Analysis", "titre": "Safety Index", "url": "https://a/1", "vu_le": "2026-12-02", "langue": "anglais"},
                         {"media": "Artificial Analysis", "titre": "Robotics", "url": "https://a/2", "vu_le": "2026-11-28"},
                         {"media": "Artificial Analysis", "titre": "Vieux", "url": "https://a/3", "vu_le": "2026-11-01"}]}
    r = a_suivre_recents(tend, "2026-12-02")
    assert [a["titre"] for a in r] == ["Safety Index", "Robotics"] and r[0]["nouveau"] and not r[1]["nouveau"]
    md = en_markdown({"date": "2026-12-02", "propositions": [], "a_suivre": r})
    assert "## À suivre" in md and "🆕 2026-12-02 · **Artificial Analysis** · [Safety Index]" in md
