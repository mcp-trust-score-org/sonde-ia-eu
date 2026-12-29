// La file des notifications à valider (pilotage → Notifications). Rien de ce qui passe ici ne part vers les lecteurs
// sans le feu vert de la rédaction.
//
// Depuis GitHub (secret NOTIF_SECRET) :
//   POST { action: "proposer", item: { cle, type, titre, texte, url, sujet, fournisseurs, details } }
//        → la notification attend dans « À valider », et la rédaction est prévenue sur son téléphone (sujet « redaction »).
//   POST { action: "signaler", titre, texte, url, elements? } → prévient SEULEMENT la rédaction sur ses appareils
//        (sujet « redaction »). Avec `elements` (la veille du mercato a trouvé des candidats), ils sont rangés dans la
//        boîte « Veille » du pilotage, où ils restent jusqu'à ce que la rédaction les retienne ou les écarte.
//   (« proposer » marche aussi avec la clé de pilotage : le formulaire « Nouvelle alerte » du pilotage.)
//   GET ?boite=1 → { boite } : les choix de la rédaction, relus par la veille du mercato à chaque passage.
//   POST { action: "tic" } → envoie ce qui était programmé et dont l'heure est passée (appelé toutes les 15 min).
// Depuis le pilotage (clé PILOTAGE_CLE) :
//   GET → { a_valider, a_venir, envoyees, boite } (et fait partir au passage ce qui est programmé et dû)
//   POST { action: "trier", id, decision: "retenu" | "ecarte" | "nouveau" } → range un candidat de la boîte « Veille »
//   POST { action: "envoyer" | "programmer" (avec quand) | "annuler" | "tester", id }
//   « tester » : envoie la notification aux seuls appareils de la rédaction, avec « [Test] » devant.
const crypto = require("crypto");
const stockage = require("./_stockage");
const { envoyer } = require("./_envoi");

const FILE = "iris:file";
const BOITE = "iris:boite";          // la boîte « Veille » : candidats au mercato repérés dans la presse
const lireBoite = async () => {
  const plat = (await stockage.commande("HGETALL", BOITE)) || [];
  const items = [];
  const limite = Date.now() - 60 * 864e5;            // on oublie au bout de 60 jours
  for (let i = 1; i < plat.length; i += 2) {
    try {
      const it = JSON.parse(plat[i]);
      if (Date.parse(it.recu_le) < limite) await stockage.commande("HDEL", BOITE, it.id);
      else items.push(it);
    } catch (e) { /* abîmé */ }
  }
  return items.sort((a, b) => String(b.recu_le).localeCompare(String(a.recu_le)));
};
const TYPES = { mercato: "Mercato", fournisseur: "Côté fournisseurs", point: "Point du vendredi", autre: "Notification" };

const lire = async () => {
  const plat = (await stockage.commande("HGETALL", FILE)) || [];
  const items = [];
  for (let i = 1; i < plat.length; i += 2) { try { items.push(JSON.parse(plat[i])); } catch (e) { /* abîmé */ } }
  return items;
};
const garder = (it) => stockage.commande("HSET", FILE, it.id, JSON.stringify(it));

async function partir(it) {
  // Côté fournisseurs, sur le modèle d'À la une (29/12/2026) : en gras la rubrique, dessous le fait en une phrase.
  const notif = it.type === "fournisseur" ? { titre: "Côté fournisseurs", texte: it.titre } : { titre: it.titre, texte: it.texte };
  const r = await envoyer({ ...notif, url: it.url, sujet: it.sujet, fournisseurs: it.fournisseurs },
    { type: TYPES[it.type] || "Notification" });
  Object.assign(it, { etat: "envoye", envoye_le: new Date().toISOString(), recus: r.envoyes });
  await garder(it);
  return r;
}

// Ce qui est programmé et dont l'heure est passée part maintenant. Les envois et annulations de plus de 30 jours s'effacent.
async function tic() {
  // Verrou d'une minute : GitHub, cron-job.org et le pilotage peuvent appeler tic() en même temps ;
  // sans verrou, une notification programmée pourrait partir deux fois aux lecteurs.
  const libre = await stockage.commande("SET", "iris:file:verrou", String(Date.now()), "NX", "EX", 60);
  if (libre !== "OK") return 0;
  try {
    const maintenant = Date.now();
    let partis = 0;
    for (const it of await lire()) {
      if (it.etat === "programme" && Date.parse(it.quand) <= maintenant) { await partir(it); partis++; }
      else if (["envoye", "annule"].includes(it.etat) && maintenant - Date.parse(it.envoye_le || it.annule_le || it.cree_le) > 30 * 864e5) {
        await stockage.commande("HDEL", FILE, it.id);
      }
    }
    return partis;
  } finally {
    await stockage.commande("DEL", "iris:file:verrou");
  }
}

module.exports = async (req, res) => {
  const auth = req.headers.authorization || "";
  const github = process.env.NOTIF_SECRET && auth === `Bearer ${process.env.NOTIF_SECRET}`;
  const redaction = process.env.PILOTAGE_CLE && auth === `Bearer ${process.env.PILOTAGE_CLE}`;
  if (!github && !redaction) return res.status(401).json({ erreur: "Non autorisé." });
  try {
    if (req.method === "GET") {
      res.setHeader("Cache-Control", "no-store");
      if (req.query && req.query.boite) return res.status(200).json({ boite: await lireBoite() });
      if (!redaction) return res.status(401).json({ erreur: "Clé de pilotage attendue." });
      await tic();
      const items = (await lire()).sort((a, b) => String(b.cree_le).localeCompare(String(a.cree_le)));
      const plat = (await stockage.commande("LRANGE", "iris:envois", 0, 29)) || [];
      const envoyees = plat.map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({
        a_valider: items.filter((i) => i.etat === "a_valider"),
        a_venir: items.filter((i) => i.etat === "programme").sort((a, b) => a.quand.localeCompare(b.quand)),
        envoyees,
        traitees: items.filter((i) => ["envoye", "annule"].includes(i.etat)).map((i) => ({ id: i.id, titre: i.titre })),
        boite: (await lireBoite()).filter((b) => b.etat !== "ecarte"),
      });
    }
    if (req.method !== "POST") return res.status(405).json({ erreur: "Méthode non permise." });
    const c = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

    if (c.action === "tic") return res.status(200).json({ partis: await tic() });

    if (c.action === "signaler") {
      // GitHub (veille du mercato) ou la rédaction elle-même (bouton « Envoyer un essai » du pilotage).
      if (github && Array.isArray(c.elements)) {
        for (const x of c.elements.slice(0, 30)) {
          if (!x || !x.url) continue;
          const id = crypto.createHash("sha1").update(String(x.url)).digest("hex").slice(0, 16);
          if (await stockage.commande("HEXISTS", BOITE, id)) continue;
          await stockage.commande("HSET", BOITE, id, JSON.stringify({ id, genre: "mercato",
            titre: String(x.titre || "").slice(0, 200), media: String(x.media || "").slice(0, 60), url: String(x.url).slice(0, 500),
            date: String(x.date || "").slice(0, 25), type: String(x.type || "").slice(0, 30),
            fournisseurs: Array.isArray(x.fournisseurs) ? x.fournisseurs.slice(0, 6).map(String) : [],
            alertes: Array.isArray(x.alertes) ? x.alertes.slice(0, 3).map(String) : [],
            recu_le: new Date().toISOString(), etat: "nouveau" }));
        }
      }
      // Des candidats bruts, pas encore triés : ils sont rangés, sans déranger la rédaction. La revue du matin les vérifie.
      if (c.silencieux) return res.status(200).json({ ok: true, recus: 0 });
      const r = await envoyer({ titre: String(c.titre || "IRIS").slice(0, 120), texte: String(c.texte || "").slice(0, 240),
        url: c.url || "/pilotage.html", sujet: "redaction" }, { journal: false });
      return res.status(200).json({ ok: true, recus: r.envoyes });
    }

    if (c.action === "proposer") {
      // GitHub (mercato, point du vendredi, « Proposer une alerte ») ou la rédaction elle-même (« Nouvelle alerte » du pilotage).
      const x = c.item || {};
      const id = String(x.cle || crypto.randomUUID()).replace(/[^a-z0-9-]/gi, "-").slice(0, 100);
      if (await stockage.commande("HEXISTS", FILE, id)) return res.status(200).json({ ok: true, deja: true, id });
      const it = { id, type: TYPES[x.type] ? x.type : "autre", titre: String(x.titre || "").slice(0, 120), texte: String(x.texte || "").slice(0, 240),
        url: x.url || "/", sujet: x.sujet || "articles", fournisseurs: Array.isArray(x.fournisseurs) ? x.fournisseurs : [],
        details: x.details || null, etat: "a_valider", cree_le: new Date().toISOString() };
      await garder(it);
      if (!github) return res.status(200).json({ ok: true, id });   // écrite depuis le pilotage : inutile de la prévenir
      // La rédaction est prévenue sur son téléphone (rappels de pilotage activés).
      const court = it.type === "mercato" || it.type === "point" ? it.texte.replace(/\. Source : .*$/, "") : it.titre;
      await envoyer({ titre: `Prête à envoyer · ${TYPES[it.type]}`, texte: `${court}. Maintenant, ou programmée ? À vous de choisir.`,
        url: "/pilotage.html#notifications", sujet: "redaction" }, { journal: false }).catch(() => null);
      return res.status(200).json({ ok: true, id });
    }

    if (!redaction) return res.status(401).json({ erreur: "Clé de pilotage attendue." });
    if (c.action === "trier") {
      const b = await stockage.commande("HGET", BOITE, String(c.id || ""));
      if (!b) return res.status(404).json({ erreur: "Candidat introuvable." });
      if (!["retenu", "ecarte", "nouveau"].includes(c.decision)) return res.status(400).json({ erreur: "Décision inconnue." });
      const it = Object.assign(JSON.parse(b), { etat: c.decision, trie_le: new Date().toISOString() });
      await stockage.commande("HSET", BOITE, it.id, JSON.stringify(it));
      return res.status(200).json({ ok: true, etat: it.etat });
    }
    const brut = await stockage.commande("HGET", FILE, String(c.id || ""));
    if (!brut) return res.status(404).json({ erreur: "Notification introuvable." });
    const it = JSON.parse(brut);
    if (it.etat === "envoye") return res.status(409).json({ erreur: "Déjà envoyée." });

    if (c.action === "envoyer") return res.status(200).json(await partir(it));
    if (c.action === "tester") {
      const r = await envoyer({ titre: `[Test] ${it.titre}`, texte: it.texte, url: it.url, sujet: "redaction" }, { journal: false });
      return res.status(200).json(r);
    }
    if (c.action === "programmer") {
      const quand = Date.parse(c.quand);
      if (!quand || quand < Date.now() - 60e3) return res.status(400).json({ erreur: "Choisissez une date à venir." });
      Object.assign(it, { etat: "programme", quand: new Date(quand).toISOString() });
      await garder(it);
      return res.status(200).json({ ok: true, quand: it.quand });
    }
    if (c.action === "annuler") {
      Object.assign(it, { etat: "annule", annule_le: new Date().toISOString() });
      await garder(it);
      return res.status(200).json({ ok: true });
    }
    if (c.action === "remettre") {                // une programmation qu'on reprend : retour dans « À valider »
      Object.assign(it, { etat: "a_valider", quand: null });
      await garder(it);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ erreur: "Action inconnue." });
  } catch (e) {
    return res.status(e.code || 500).json({ erreur: e.message });
  }
};
