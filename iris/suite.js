/* ---------- La suite logique ----------
   En bas de chaque article, trois contenus qui prolongent la lecture, toujours dans cet ordre :
   comprendre (un autre article), creuser (une Histoire ou un scénario « Et si »), qui bouge
   (le mercato, Côté fournisseurs ou le bilan de la semaine).
   Les liens viennent des fils rouges (fils.json, écrit par la rédaction) et des fournisseurs cités.
   Iris ne garde rien sur le lecteur : seulement ce qu'il a lu aujourd'hui, sur cet appareil,
   pour ne pas le lui reproposer. Affiché sous le nom « le fil d'Iris ». Utilisé par le site (main.js) et par le pilotage. */
(function () {
  "use strict";

  const norm = (t) => " " + String(t || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const brut = (t) => String(t || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").replace(/([’'])\s+/g, "$1").trim();
  const plat = (x) => (Array.isArray(x) ? x.map(plat).join(" ") : x && typeof x === "object" ? Object.values(x).map(plat).join(" ") : String(x == null ? "" : x));
  const minutes = (t) => { const m = String(t || "").match(/\d+/); return m ? +m[0] : 0; };
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const moisAnnee = (d) => { const m = String(d || "").match(/^(\d{4})-(\d{2})/); return m ? `${MOIS[+m[2] - 1]} ${m[1]}` : ""; };

  // Les fournisseurs repérés dans un texte : deux contenus qui parlent du même se répondent.
  const FOURN = {
    "OVHcloud": "ovh|ovhcloud", "Mistral": "mistral", "Scaleway": "scaleway", "IONOS": "ionos",
    "Google": "google|gemini|alphabet", "Microsoft": "microsoft|azure|copilot", "OpenAI": "openai|chatgpt|gpt",
    "Anthropic": "anthropic|claude", "AWS": "aws|amazon", "Nvidia": "nvidia", "Meta": "meta|llama|whatsapp|instagram",
    "Apple": "apple|siri|iphone", "Cloudflare": "cloudflare", "Salesforce": "salesforce", "IBM": "ibm", "Oracle": "oracle",
    "DeepSeek": "deepseek", "Alibaba": "alibaba|qwen", "Huawei": "huawei", "CrowdStrike": "crowdstrike", "Shadow": "shadow", "TSMC": "tsmc",
  };
  const MOTIFS = Object.entries(FOURN).map(([nom, m]) => [nom, new RegExp(` (${m}) `)]);
  const fournisseursDe = (t) => MOTIFS.filter(([, re]) => re.test(t)).map(([nom]) => nom);

  // Les données vivantes, lues sur GitHub via /d/ (repli : la copie du site).
  const frais = (c) => fetch("/d/" + c + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" })
    .then((r) => (r.ok ? r : Promise.reject(r)))
    .catch(() => fetch(c, { cache: "no-store" }))
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);

  /* ---------- Ce que le lecteur a déjà lu aujourd'hui (sur cet appareil seulement) ---------- */
  const CLE_LUS = "iris_lus_jour";
  const aujourdhui = () => new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
  function lus() {
    try {
      const x = JSON.parse(localStorage.getItem(CLE_LUS) || "null");
      return x && x.jour === aujourdhui() && Array.isArray(x.liens) ? x.liens : [];
    } catch (e) { return []; }
  }
  function marquerLu(lien) {
    if (!lien || !/^#(article|passe|plus)-/.test(lien)) return;
    try {
      const l = lus();
      if (!l.includes(lien)) l.push(lien);
      localStorage.setItem(CLE_LUS, JSON.stringify({ jour: aujourdhui(), liens: l.slice(-200) }));
    } catch (e) { /* navigation privée : tant pis */ }
  }

  /* ---------- La carte : tous les contenus, leurs fils rouges, leurs suites ---------- */
  const CRENEAUX = [
    { cle: "comprendre", types: ["article", "tous_connectes"] },
    { cle: "creuser", types: ["histoire", "scenario"] },
    { cle: "bouger", types: ["mercato", "annonce", "bilan"] },
  ];
  let PROMESSE = null, CARTE = null;

  function construire(d, articlesEnPlus) {
    const N = [];
    const ajoute = (n) => { if (n.id && !N.some((x) => x.id === n.id)) N.push(n); };
    const article = (a, id) => ajoute({
      id, type: a.audience === "public" || a.rubrique === "tous_connectes" ? "tous_connectes" : "article",
      titre: brut(a.title), lien: `#article-${id}`, img: a.img || "", temps: minutes(a.time), date: String(a.date || "").slice(0, 10), acces: "libre",
      _t: norm([a.title, a.chapo, plat(a.fait), plat(a.consequence), plat(a.lien), a.tag].join(" ")), _titre: norm(a.title),
    });
    const pub = d.publies || {};
    (pub.une || []).forEach((a) => a && a.id && article(a, a.id));
    (pub.tous_connectes || []).forEach((a) => a && a.id && article({ ...a, rubrique: "tous_connectes" }, a.id));
    Object.entries(articlesEnPlus || {}).forEach(([id, a]) => a && !a.demo && a.title && article(a, id));
    const ajd = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    ((d.passe && d.passe.episodes) || []).forEach((e) => ajoute({
      id: "histoire-" + e.id, type: "histoire", titre: brut(e.titre), img: e.image || "", pos: e.image_position || "", lien: `#passe-${e.id}`, temps: +e.duree_min || 0,
      date: String(e.publie_le || e.sortie_le || "").slice(0, 10), acces: "membre", publie: e.statut === "publie" || !!(e.audio && e.sortie_le && e.sortie_le <= ajd),
      _t: norm([e.titre, e.chapo, e.extrait].join(" ")), _titre: norm(e.titre),
    }));
    const plus = d.plus || {};
    (plus.et_si || []).forEach((e) => ajoute({
      id: "etsi-" + e.id, type: "scenario", titre: brut(e.question), img: e.image || "", lien: `#plus-etsi-${e.id}`, temps: minutes(e.temps_lecture),
      date: String(e.publie_le || "").slice(0, 10), acces: "membre", _t: norm(plat(e)), _titre: norm(e.question),
    }));
    (plus.meteo_semaine || []).forEach((e) => ajoute({
      id: "bilan-" + e.id, type: "bilan", titre: brut(e.titre), lien: `#plus-meteo-${e.id}`, temps: 4, img: e.image || "",
      date: String(e.publie_le || "").slice(0, 10), acces: "membre",
      _t: norm(plat([e.titre, e.chapo, e.temps, e.touche, e.prevision, e.essentiel, e.coup_doeil])), _titre: norm(e.titre),
    }));
    ((d.mercato && d.mercato.transferts) || []).forEach((t) => {
      const quitte = (Array.isArray(t.quitte) ? t.quitte : [t.quitte]).filter(Boolean);
      const pour = brut(t.pour).replace(/\s*\([^)]*\)\s*$/, "");
      ajoute({
        id: "mercato-" + norm(t.entreprise + " " + t.date + " " + t.pour).trim().replace(/ /g, "-"), type: "mercato", lien: "#ligue", temps: 1, mois: moisAnnee(t.date), entreprise: brut(t.entreprise), pour: pour, date: String(t.date || ""), acces: "libre",
        titre: quitte.length ? `${t.entreprise} quitte ${quitte.join(" et ")} pour ${pour}` : `${t.entreprise} devient client ${/^[aeiouyhéèêâîôûAEIOUYHÉ]/.test(pour) ? "d'" : "de "}${pour}`,
        sous: [moisAnnee(t.date), brut(t.enjeu)].filter(Boolean).join(" · "),
        europe: /\((France|Europe|Allemagne|Belgique|Pays-Bas|Italie|Espagne)/.test(String(t.pour || "")),
        _t: norm(plat(t)), _titre: "", _fixes: [...quitte, t.pour],
      });
    });
    ((d.fournisseurs && d.fournisseurs.annonces) || []).forEach((a) => {
      const phrase = brut(a.fait).split(/(?<=[.!?])\s/)[0];
      ajoute({
        id: "annonce-" + norm(a.qui + " " + a.date + " " + a.etiquette + " " + brut(a.fait).slice(0, 40)).trim().replace(/ /g, "-"), type: "annonce", lien: "#fournisseurs", temps: 1, qui: brut(a.qui), date: String(a.date || ""), acces: "libre",
        titre: phrase.length > 110 ? phrase.slice(0, 108).replace(/\s+\S*$/, "") + "…" : phrase, sous: brut(a.qui),
        _t: norm([a.qui, a.fait, a.pour].join(" ")), _titre: "", _fixes: [a.qui],
      });
    });

    // Étiquettes : fournisseurs, puis fils rouges (liste de la rédaction, ou mots du fil).
    const FILS = (d.fils && d.fils.fils) || [];
    N.forEach((n) => {
      const f = new Set(fournisseursDe(n._t));
      (n._fixes || []).forEach((x) => fournisseursDe(norm(x)).forEach((y) => f.add(y)));
      n.fournisseurs = [...f];
      n.fils = []; n.filsAuto = [];
      FILS.forEach((fil) => {
        if ((fil.exclus || []).some((p) => n.id.startsWith(p))) return;
        const liste = (fil.contenus || []).some((p) => n.id.startsWith(p));
        const regle = (fil.cle === "changer" && (n.type === "mercato" || n.type === "annonce")) || (fil.cle === "europe" && n.europe);
        const parMots = n.type === "article" || n.type === "tous_connectes";
        let auto = false;
        if (!liste && !regle && parMots) {
          const mots = (fil.mots || []).map((m) => " " + norm(m).trim() + " ");
          const dansTitre = mots.some((m) => n._titre.includes(m));
          const fois = mots.reduce((s, m) => s + n._t.split(m).length - 1, 0);
          auto = dansTitre || fois >= 2;
        }
        if (liste || regle || auto) { n.fils.push(fil.cle); if (auto) n.filsAuto.push(fil.cle); }
      });
      delete n._t; delete n._titre; delete n._fixes;
    });
    const NOMS = Object.fromEntries(FILS.map((f) => [f.cle, f.nom]));

    const score = (a, b) => {
      const f = a.fournisseurs.filter((x) => b.fournisseurs.includes(x));
      const r = a.fils.filter((x) => b.fils.includes(x));
      return { s: 3 * f.length + 3.5 * r.length, f, r };
    };
    const visible = (y) => y.type !== "histoire" || y.publie;
    // Pour chaque contenu, chaque créneau : les meilleurs candidats, du plus fort au plus faible.
    // Un contenu déjà proposé ailleurs perd un peu de poids : pas toujours les mêmes suggestions.
    const usage = {};
    const ordre = [...N].sort((x, y) => String(y.date).localeCompare(String(x.date)));
    ordre.forEach((x) => {
      x.suites = {};
      CRENEAUX.forEach((c) => {
        const cands = N.filter((y) => y !== x && c.types.includes(y.type) && visible(y)).map((y) => {
          const { s, f, r } = score(x, y);
          return { y, brut: s, s: s / (1 + 0.12 * (usage[y.id] || 0)), f, r };
        }).filter((k) => k.brut >= 3).sort((p, q) => q.s - p.s).slice(0, 5);
        if (cands[0]) usage[cands[0].y.id] = (usage[cands[0].y.id] || 0) + 1;
        x.suites[c.cle] = cands.map((k) => ({
          id: k.y.id,
          pourquoi: k.r.length ? `Même fil : ${NOMS[k.r[0]]}${k.f.length ? " · " + k.f.slice(0, 2).join(" et ") : ""}` : `Vous lisez sur ${k.f.slice(0, 2).join(" et ")}`,
        }));
      });
    });
    return { noeuds: N, fils: FILS, parId: Object.fromEntries(N.map((n) => [n.id, n])) };
  }

  function charger(articlesEnPlus) {
    if (!PROMESSE) {
      PROMESSE = Promise.all(["fils.json", "publies.json", "passe.json", "plus.json", "mercato.json", "fournisseurs.json"].map(frais))
        .then(([fils, publies, passe, plus, mercato, fournisseurs]) => {
          if (!fils) return null;
          CARTE = construire({ fils, publies, passe, plus, mercato, fournisseurs }, articlesEnPlus);
          return CARTE;
        }).catch(() => null);
    }
    return PROMESSE;
  }

  // Les trois suites d'un contenu, sans ce que le lecteur a déjà lu aujourd'hui.
  function suites(lien) {
    if (!CARTE) return [];
    const x = CARTE.noeuds.find((n) => n.lien === lien);
    if (!x) return [];
    const deja = lus();
    const libre = (k, pris) => !pris.includes(k.id) && (!deja.includes(CARTE.parId[k.id].lien) || /^#(ligue|fournisseurs)$/.test(CARTE.parId[k.id].lien));
    const pris = [];
    const res = CRENEAUX.map((c) => {
      const k = (x.suites[c.cle] || []).find((y) => libre(y, pris));
      if (k) pris.push(k.id);
      return k ? { creneau: c.cle, ...k, n: CARTE.parId[k.id] } : null;
    });
    // Un créneau vide (tout déjà lu, ou rien sur ce fil) : on le remplit avec la meilleure lecture restante.
    res.forEach((r, i) => {
      if (r) return;
      for (const c of CRENEAUX) {
        const k = (x.suites[c.cle] || []).find((y) => libre(y, pris));
        if (k) { pris.push(k.id); res[i] = { creneau: c.cle, ...k, n: CARTE.parId[k.id] }; break; }
      }
    });
    // Toujours dans l'ordre de lecture : articles, puis histoires et scénarios, puis ce qui bouge.
    const rang = { article: 0, tous_connectes: 0, histoire: 1, scenario: 1, bilan: 2, mercato: 2, annonce: 2 };
    return res.filter(Boolean).sort((p, q) => rang[p.n.type] - rang[q.n.type]);
  }

  window.IrisSuite = { charger, suites, lus, marquerLu, carte: () => CARTE };
})();
