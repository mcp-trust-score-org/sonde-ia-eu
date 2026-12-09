"""La Ligue IA : le classement des fournisseurs se calcule à partir des seuls transferts publics de mercato.json."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node absent")


def _ligue_du_site() -> str:
    """Le calcul de la Ligue dans iris/main.js (le rendu a besoin d'un navigateur, pas le calcul)."""
    js = (RACINE / "iris" / "main.js").read_text(encoding="utf-8")
    aides = re.search(r"function htmlSur\(t\) \{.*?\n\}", js, re.S).group(0)
    aides += "\n" + re.search(r"const dateMouvement = .*", js).group(0)
    return aides + "\n" + js[js.index("const ORIGINES"):js.index("function rendreLigue")]


def _node(code: str, *args: str):
    sortie = subprocess.run(["node", "-e", _ligue_du_site() + code, *args], capture_output=True, text=True)
    assert sortie.returncode == 0, sortie.stderr[-800:]
    return json.loads(sortie.stdout)


def test_les_points_viennent_des_transferts():
    r = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      const L = ligueMercato(t, new Date("2026-12-09T12:00"));
      const arr = L.t.reduce((n, x) => n + arriveesDe(x).length, 0), dep = L.t.reduce((n, x) => n + departsDe(x).length, 0);
      console.log(JSON.stringify({
        faux: L.lignes.filter((l) => l.pts !== 3 * (l.arr - l.dep) || l.mj !== l.arr + l.dep).map((l) => l.nom),
        arr, dep, sArr: L.lignes.reduce((n, l) => n + l.arr, 0), sDep: L.lignes.reduce((n, l) => n + l.dep, 0),
        rangs: L.lignes.map((l) => l.rang), pts: L.lignes.map((l) => l.pts),
        score: L.score, nb: L.t.length, sansFournisseur: L.lignes.filter((l) => /mod[eè]les? lou|propres? mod/i.test(l.nom)).length,
      }));
    """, str(RACINE / "iris" / "mercato.json"))
    assert r["faux"] == []
    assert (r["sArr"], r["sDep"]) == (r["arr"], r["dep"])
    assert r["rangs"] == sorted(r["rangs"]) and r["pts"] == sorted(r["pts"], reverse=True)
    assert r["sansFournisseur"] == 0
    assert sum(r["score"].values()) <= r["nb"]


def test_egalites_evolution_et_tournoi():
    r = _node("""
      const m = (entreprise, date, pour, quitte, pour_origine) => ({ entreprise, date, pour, quitte, pour_origine, source: { date: date + "-10" } });
      const t = [
        m("A", "2026-01", "Mistral AI (France)", [], "europe"),
        m("B", "2026-01", "Claude (Anthropic, États-Unis)", [], "usa"),
        m("C", "2026-03", "Qwen (Alibaba, Chine)", ["Anthropic"], "chine"),
        m("D", "2026-03", "Gemini (Google, États-Unis)", [], "usa"),
      ];
      const L = ligueMercato(t, new Date("2026-03-20T12:00"));
      const l = Object.fromEntries(L.lignes.map((x) => [x.nom, { rang: x.rang, eg: x.egalite, ev: x.ev, pts: x.pts }]));
      console.log(JSON.stringify({ l, journee: L.journee, mois: L.mois.map((x) => x.issue), gagnes: L.gagnes }));
    """)
    assert r["journee"] == 3
    assert r["l"]["Mistral"] == {"rang": 1, "eg": True, "ev": 0, "pts": 3}
    assert r["l"]["Anthropic"]["pts"] == 0 and r["l"]["Anthropic"]["ev"] == -3
    assert r["l"]["Google"]["ev"] is None  # nouveau venu
    assert r["mois"] == ["egal", "vide", "egal"]
    assert r["gagnes"] == {"usa": 0, "europe": 0, "chine": 0}


def test_la_notification_suit_le_meme_classement_que_le_site():
    from datetime import date
    from sonde.mercato import classement_ligue
    donnees = json.loads((RACINE / "iris" / "mercato.json").read_text(encoding="utf-8"))
    site = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      console.log(JSON.stringify(Object.fromEntries(ligueMercato(t, new Date("2026-12-09T12:00")).lignes.map((l) => [l.nom, l.rang]))));
    """, str(RACINE / "iris" / "mercato.json"))
    assert classement_ligue(donnees, date(2026, 12, 9)) == site


def test_podium_nouveau_leader_et_montee():
    from datetime import date
    from sonde.mercato import changement_podium, notification
    m = lambda e, pour, f, quitte=(): {"entreprise": e, "date": "2026-11", "pour": pour, "pour_fournisseurs": [f],
                                       "quitte": list(quitte), "source": {"url": "https://x", "media": "X"}}
    # Mistral 4 arrivées (1er), Anthropic 3 (2e), Google 2 (3e), Alibaba 1 (4e).
    base = {"transferts": [m(f"M{i}", "Mistral", "Mistral") for i in range(4)] + [m(f"A{i}", "Claude", "Anthropic") for i in range(3)]
            + [m(f"G{i}", "Gemini", "Google") for i in range(2)] + [m("E", "Qwen", "Alibaba")]}
    jour = date(2026, 12, 9)
    # Une arrivée de plus pour Qwen : Alibaba monte sur le podium (3e, à égalité avec Google).
    un = {"transferts": base["transferts"] + [m("F", "Qwen", "Alibaba")]}
    assert changement_podium(base, un, jour) == "Ligue IA : Alibaba monte sur le podium."
    # Trois de plus, dont une prise à Mistral : Alibaba (5 arrivées) passe devant Mistral (4 arrivées, 1 départ).
    deux = {"transferts": un["transferts"] + [m(f"Q{i}", "Qwen", "Alibaba") for i in range(2)] + [m("Q9", "Qwen", "Alibaba", ["Mistral AI"])]}
    assert changement_podium(un, deux, jour) == "Ligue IA : Alibaba prend la tête du classement."
    # Rien ne bouge en haut : pas de phrase.
    assert changement_podium(base, {"transferts": base["transferts"] + [m("H", "Llama", "Meta")]}, jour) is None
    n = notification([deux["transferts"][-1]], "Ligue IA : Alibaba prend la tête du classement.")
    assert n["texte"].startswith("Ligue IA : Alibaba prend la tête")


def test_mon_equipe_situation():
    r = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      const L = ligueMercato(t, new Date("2026-12-09T12:00"));
      const nu = (s) => s && (s.titre + " " + s.suite).replace(/<[^>]+>/g, "");
      console.log(JSON.stringify({
        mistral: nu(situationEquipe(L, { genre: "f", nom: "Mistral" })),
        openai: nu(situationEquipe(L, { genre: "f", nom: "OpenAI" })),
        europe: nu(situationEquipe(L, { genre: "camp", nom: "europe" })),
        cles: [cleEquipe({ genre: "f", nom: "Z.ai" }), cleEquipe({ genre: "camp", nom: "europe" })],
      }));
    """, str(RACINE / "iris" / "mercato.json"))
    assert r["mistral"].startswith("1re place, 24 points. 15 points d'avance sur Google")
    assert "Dernier match : une défaite, Qwant est passé chez OVHcloud en novembre." in r["mistral"]
    assert r["openai"].startswith("12e place, −3 points. 27 points derrière Mistral")
    assert r["europe"].startswith("2e du tournoi des géants, 11 entreprises. 2 de moins que les États-Unis (13) et 7 de plus que la Chine (4). Mois gagnés : 2. Vos équipes : Mistral (1re) et OVHcloud (6e).")
    assert r["cles"] == ["z.ai", "camp:europe"]


def test_les_equipes_d_un_mouvement():
    from sonde.mercato import equipes_de
    x = {"entreprise": "Qwant", "date": "2026-11", "pour": "Olala (OVHcloud, France)", "pour_fournisseurs": ["OVHcloud"],
         "quitte": ["Mistral AI"], "pour_origine": "europe"}
    assert equipes_de([x]) == ["mistral", "ovhcloud", "camp:europe"]
    y = {"entreprise": "Revolut", "date": "2026-10", "pour": "GLM-5.3 (Z.ai, Chine)", "pour_fournisseurs": ["Z.ai"],
         "quitte": ["Anthropic", "OpenAI"], "pour_origine": "chine"}
    assert equipes_de([y]) == ["anthropic", "openai", "z.ai", "camp:chine", "camp:usa"]


def test_le_site_garde_l_equipe_du_lecteur():
    """api/abonner.js : une équipe connue est gardée, une inconnue refusée, null l'enlève."""
    script = r"""
      const path = require("path");
      const dossier = path.join(process.argv[1], "iris", "api");
      const base = {};
      require.cache[require.resolve(path.join(dossier, "_stockage.js"))] = { exports: {
        un: async (e) => base[e] || null, ajouter: async (a) => { base[a.endpoint] = a; } } };
      const abonner = require(path.join(dossier, "abonner.js"));
      const appel = (corps) => new Promise((ok) => abonner({ method: "POST", headers: {}, body: corps },
        { status: (c) => ({ json: () => ok(c) }), setHeader: () => {} }));
      const abo = { endpoint: "https://push.example/1", keys: { p256dh: "a", auth: "b" }, sujets: ["articles"] };
      (async () => {
        const vu = [];
        await appel({ ...abo, equipe: "z.ai" }); vu.push(base[abo.endpoint].equipe);
        await appel({ ...abo, equipe: "<script>" }); vu.push(base[abo.endpoint].equipe);
        await appel({ ...abo }); vu.push(base[abo.endpoint].equipe);
        await appel({ ...abo, equipe: null }); vu.push(base[abo.endpoint].equipe || null);
        await appel({ ...abo, equipe: "camp:europe" }); vu.push(base[abo.endpoint].equipe);
        console.log(JSON.stringify(vu));
      })();
    """
    sortie = subprocess.run(["node", "-e", script, str(RACINE)], capture_output=True, text=True)
    assert sortie.returncode == 0, sortie.stderr[-800:]
    assert json.loads(sortie.stdout) == ["z.ai", "z.ai", "z.ai", None, "camp:europe"]


def test_la_ligne_favoris_de_l_a_la_une():
    r = _node("""
      const t = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).transferts;
      const L = ligueMercato(t, new Date("2026-12-09T12:00"));
      const nu = (h) => h.replace(/<sup>/g, "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim();
      global.localStorage = { v: null, getItem() { return this.v; } };
      const defaut = nu(rendreFavori(L));
      localStorage.v = JSON.stringify({ genre: "f", nom: "Mistral" });
      const mistral = nu(rendreFavori(L));
      console.log(JSON.stringify({ defaut, mistral }));
    """, str(RACINE / "iris" / "mercato.json"))
    assert r["defaut"].startswith("Team Europe Europe 11 – 13 États-Unis · Chine 4 · 2e du tournoi des géants")
    assert "Décembre : ✕ revient aux États-Unis" in r["defaut"] and r["defaut"].endswith("Choisir mon équipe →")
    assert r["mistral"].startswith("Mon équipe Mistral Europe 1re 24 pts · 15 d'avance sur Google")
    assert "Dernier match ✕ Qwant est passé chez OVHcloud" in r["mistral"] and r["mistral"].endswith("Voir la Ligue IA →")
