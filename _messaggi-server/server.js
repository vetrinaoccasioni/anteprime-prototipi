// Messaggi Bisesi Gianluca — backend sul server di Gianluca (Hetzner).
//
// L'accesso (login Google, email/password, verifica email) resta su
// Firebase Auth: il client presenta qui il suo token Firebase e riceve
// una sessione nostra (JWT HS256, 30 giorni). TUTTI i dati della chat
// (profili, nomi utente, richieste, conversazioni, messaggi, presenze,
// blocchi, registrazioni push, registrazioni delle chiamate) vivono
// in dati.json e nella cartella registrazioni/ su QUESTO server.
//
// Solo Node puro + pacchetti «ws» e «web-push» (niente moduli nativi).
// Ascolta su 127.0.0.1:8093; nginx espone il servizio come /api-messaggi/.
"use strict";

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");
const webPush = require("web-push");

const PORTA = 8093;
const HOST = "127.0.0.1";
const PROGETTO_FIREBASE = "vetrina-occasioni";
const FILE_CONFIG = path.join(__dirname, "config.json");
const FILE_DATI = path.join(__dirname, "dati.json");
const MAX_BODY = 6 * 1024 * 1024; // 6 MB (i file in chat arrivano in base64)
const DIR_REGISTRAZIONI = path.join(__dirname, "registrazioni"); // file audio/video delle chiamate registrate
const MAX_CHUNK_REG = 16 * 1024 * 1024; // 16 MB per singolo pezzo di registrazione
const MAX_FILE_REG = 400 * 1024 * 1024; // 400 MB per intera registrazione
try { fs.mkdirSync(DIR_REGISTRAZIONI, { recursive: true }); } catch (e) {}
const SCADENZA_SESSIONE_MS = 30 * 24 * 60 * 60 * 1000; // 30 giorni
const SOGLIA_PUSH_MS = 45 * 1000; // oltre 45 s senza presenza: push

// ---------- Configurazione (segreti SOLO qui, mai nel repository) ----------
function caricaConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(FILE_CONFIG, "utf8")); } catch (e) { cfg = {}; }
  let cambiata = false;
  if (!cfg.sessionSecret) {
    cfg.sessionSecret = crypto.randomBytes(32).toString("hex");
    cambiata = true;
  }
  if (!cfg.vapidPublic || !cfg.vapidPrivate) {
    const chiavi = webPush.generateVAPIDKeys();
    cfg.vapidPublic = chiavi.publicKey;
    cfg.vapidPrivate = chiavi.privateKey;
    cambiata = true;
  }
  if (!cfg.turnSecret) {
    // Segreto condiviso col server TURN (coturn, use-auth-secret):
    // firma le credenziali temporanee delle chiamate (rotta /turn-cred).
    cfg.turnSecret = crypto.randomBytes(24).toString("hex");
    cambiata = true;
  }
  if (cambiata) {
    fs.writeFileSync(FILE_CONFIG, JSON.stringify(cfg, null, 2), { mode: 0o600 });
    try { fs.chmodSync(FILE_CONFIG, 0o600); } catch (e) {}
  }
  return cfg;
}
const config = caricaConfig();
webPush.setVapidDetails("https://vetrinaoccasioni.site/messaggi/", config.vapidPublic, config.vapidPrivate);

// ---------- Dati (dati.json, salvataggio atomico tmp+rename) ----------
function datiVuoti() {
  return { utenti: {}, nomi: {}, richieste: {}, conversazioni: {}, messaggi: {}, stati: {}, registrazioni: {} };
}
let dati = datiVuoti();
try {
  const letti = JSON.parse(fs.readFileSync(FILE_DATI, "utf8"));
  dati = Object.assign(datiVuoti(), letti);
} catch (e) { /* primo avvio: si parte vuoti */ }

function salva() {
  const tmp = FILE_DATI + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(dati));
  fs.renameSync(tmp, FILE_DATI);
}

// ---------- Utilità ----------
function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function daB64url(testo) {
  let b64 = String(testo).replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return Buffer.from(b64, "base64");
}
function nuovoId() {
  return crypto.randomBytes(10).toString("hex");
}
function idConversazione(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}
function idRichiesta(daUid, aUid) {
  return daUid + "_" + aUid;
}
function anteprimaMessaggio(msg) {
  if (!msg) return "";
  if (msg.tipo === "foto") return "📷 Foto";
  if (msg.tipo === "audio") return "🎤 Messaggio vocale";
  if (msg.tipo === "file") return "📎 " + (msg.nomeFile || "File");
  return (msg.testo || "").slice(0, 80);
}
// Scadenza effimeri: modi «mai» | «lettura» | «24ore» (come nel client).
function scadenzaEffimeri(modo, tsInvio, tsLettura) {
  if (modo === "24ore") return tsInvio + 24 * 60 * 60 * 1000;
  if (modo === "lettura") return tsLettura ? tsLettura + 5000 : null;
  return null;
}
function normalizzaNomeUtente(testo) {
  return (testo || "").trim().toLowerCase().replace(/^@+/, "");
}
function validaNomeUtente(u) {
  if (!u) return "Scrivi un nome utente.";
  if (u.length < 3 || u.length > 20) return "Il nome utente deve avere da 3 a 20 caratteri.";
  if (!/^[a-z0-9._]+$/.test(u)) return "Usa solo lettere minuscole, numeri, punto e trattino basso.";
  if (!/^[a-z0-9]/.test(u)) return "Il nome utente deve iniziare con una lettera o un numero.";
  if (/[._]$/.test(u) || u.includes("..") || u.includes("__")) return "Niente punti o trattini doppi e niente punto alla fine.";
  return "";
}

// ---------- Sessioni nostre (JWT HS256) ----------
function emettiSessione(uid, email) {
  const adesso = Date.now();
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({
    uid: uid,
    email: email || "",
    iat: Math.floor(adesso / 1000),
    exp: Math.floor((adesso + SCADENZA_SESSIONE_MS) / 1000)
  }));
  const firma = b64url(crypto.createHmac("sha256", config.sessionSecret).update(header + "." + payload).digest());
  return header + "." + payload + "." + firma;
}

function verificaSessione(token) {
  if (!token || typeof token !== "string") return null;
  const parti = token.split(".");
  if (parti.length !== 3) return null;
  const attesa = b64url(crypto.createHmac("sha256", config.sessionSecret).update(parti[0] + "." + parti[1]).digest());
  const a = Buffer.from(attesa);
  const b = Buffer.from(parti[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload;
  try { payload = JSON.parse(daB64url(parti[1]).toString("utf8")); } catch (e) { return null; }
  if (!payload.uid || !payload.exp || payload.exp * 1000 <= Date.now()) return null;
  return payload;
}

// ---------- Verifica token Firebase (RS256, certificati Google) ----------
let cacheCertificati = { perKid: {}, scadeIl: 0 };
function scaricaCertificati() {
  return new Promise((resolve, reject) => {
    https.get("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com", (res) => {
      let corpo = "";
      res.on("data", (c) => { corpo += c; });
      res.on("end", () => {
        try {
          const perKid = JSON.parse(corpo);
          let maxAge = 3600;
          const m = /max-age=(\d+)/.exec(res.headers["cache-control"] || "");
          if (m) maxAge = parseInt(m[1], 10);
          cacheCertificati = { perKid: perKid, scadeIl: Date.now() + maxAge * 1000 };
          resolve(perKid);
        } catch (e) { reject(e); }
      });
    }).on("error", reject);
  });
}
async function certificati() {
  if (Date.now() < cacheCertificati.scadeIl && Object.keys(cacheCertificati.perKid).length) {
    return cacheCertificati.perKid;
  }
  return scaricaCertificati();
}

async function verificaTokenFirebase(idToken) {
  if (!idToken || typeof idToken !== "string") return null;
  const parti = idToken.split(".");
  if (parti.length !== 3) return null;
  let header, payload;
  try {
    header = JSON.parse(daB64url(parti[0]).toString("utf8"));
    payload = JSON.parse(daB64url(parti[1]).toString("utf8"));
  } catch (e) { return null; }
  if (header.alg !== "RS256" || !header.kid) return null;
  const certs = await certificati();
  const pem = certs[header.kid];
  if (!pem) return null;
  let chiavePubblica;
  try { chiavePubblica = new crypto.X509Certificate(pem).publicKey; } catch (e) { return null; }
  const firmato = Buffer.from(parti[0] + "." + parti[1]);
  const firma = daB64url(parti[2]);
  let ok = false;
  try { ok = crypto.verify("RSA-SHA256", firmato, chiavePubblica, firma); } catch (e) { ok = false; }
  if (!ok) return null;
  const adesso = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROGETTO_FIREBASE) return null;
  if (payload.iss !== "https://securetoken.google.com/" + PROGETTO_FIREBASE) return null;
  if (!payload.sub || typeof payload.sub !== "string") return null;
  if (!payload.exp || payload.exp <= adesso) return null;
  if (payload.iat && payload.iat > adesso + 300) return null;
  return payload;
}

// ---------- Profili ----------
function profiloPubblico(p) {
  if (!p) return null;
  return {
    uid: p.uid,
    nome: p.nome || "",
    username: p.username || "",
    foto: p.foto || "",
    info: p.info || "",
    online: !!p.online,
    ultimoAccesso: p.ultimoAccesso || 0,
    bloccati: (p.bloccati || []).slice()
  };
}
function profiloProprio(p) {
  if (!p) return null;
  const base = profiloPubblico(p);
  base.email = p.email || "";
  base.emailLower = p.emailLower || "";
  base.creatoIl = p.creatoIl || 0;
  return base;
}
function mioProfilo(uid) {
  return dati.utenti[uid] || null;
}

// ---------- WebSocket: mappa uid -> connessioni ----------
const connessioni = new Map(); // uid -> Set<WebSocket>
function inviaWs(uid, evento) {
  const set = connessioni.get(uid);
  if (!set) return;
  const testo = JSON.stringify(evento);
  for (const ws of set) {
    try { if (ws.readyState === 1) ws.send(testo); } catch (e) {}
  }
}
function partnerConversazioni(uid) {
  const out = new Set();
  for (const id of Object.keys(dati.conversazioni)) {
    const c = dati.conversazioni[id];
    if ((c.partecipanti || []).includes(uid)) {
      for (const p of c.partecipanti) if (p !== uid) out.add(p);
    }
  }
  return out;
}
function trasmettiPresenza(uid) {
  const p = mioProfilo(uid);
  if (!p) return;
  const evento = { tipo: "presenza", uid: uid, online: !!p.online, ultimoAccesso: p.ultimoAccesso || 0 };
  for (const altro of partnerConversazioni(uid)) inviaWs(altro, evento);
  inviaWs(uid, evento);
}
function trasmettiProfilo(uid) {
  const p = mioProfilo(uid);
  if (!p) return;
  const evento = { tipo: "profilo", profilo: profiloPubblico(p) };
  for (const altro of partnerConversazioni(uid)) inviaWs(altro, evento);
}

// ---------- Web Push ----------
// Invia una notifica push a tutte le subscription registrate di un utente,
// rimuovendo quelle scadute (404/410). Non controlla la presenza: chi
// chiama decide se l'utente è «attivo in app» e la push va saltata.
async function mandaPush(destinatarioUid, payloadObj) {
  const dest = mioProfilo(destinatarioUid);
  if (!dest || !(dest.pushSubs || []).length) {
    console.log("[push] nessuna sottoscrizione registrata per", destinatarioUid.slice(0, 8));
    return;
  }
  const payload = JSON.stringify(payloadObj);
  const rimasti = [];
  let cambiato = false;
  for (const sub of dest.pushSubs) {
    try {
      await webPush.sendNotification(sub, payload, { TTL: 3600, urgency: "high" });
      console.log("[push] inviata a", destinatarioUid.slice(0, 8));
      rimasti.push(sub);
    } catch (e) {
      console.log("[push] errore per", destinatarioUid.slice(0, 8), "status", e && e.statusCode, String((e && e.message) || "").slice(0, 120));
      if (e && (e.statusCode === 404 || e.statusCode === 410)) {
        cambiato = true; // subscription scaduta: si rimuove
      } else {
        rimasti.push(sub);
      }
    }
  }
  if (cambiato) {
    dest.pushSubs = rimasti;
    salva();
  }
}
// «Attivo in app»: presenza fresca (heartbeat) E WebSocket aperto.
// Solo in quel caso la notifica in pagina basta e la push si salta
// (anti-spam); in tutti gli altri casi la push parte, così a ogni
// messaggio e a ogni richiesta accettata arriva una notifica.
function utenteAttivoInApp(uid) {
  const dest = mioProfilo(uid);
  if (!dest) return false;
  const recente = !!dest.online && (Date.now() - (dest.ultimoAccesso || 0) < SOGLIA_PUSH_MS);
  const connesso = connessioni.has(uid) && connessioni.get(uid).size > 0;
  return recente && connesso;
}
async function inviaPushADestinatario(destinatarioUid, mittenteProfilo, conv, msg) {
  if (utenteAttivoInApp(destinatarioUid)) {
    console.log("[push] saltata per", destinatarioUid.slice(0, 8), ": risulta attivo in app");
    return;
  }
  await mandaPush(destinatarioUid, {
    titolo: (mittenteProfilo ? mittenteProfilo.nome : "Nuovo messaggio") + " — Messaggi",
    testo: anteprimaMessaggio(msg),
    tipo: "messaggio",
    convId: conv.id,
    url: "https://vetrinaoccasioni.site/messaggi/"
  });
}

// ---------- Stati: pulizia degli scaduti (24 ore) ----------
function pulisciStati() {
  const adesso = Date.now();
  let cambiato = false;
  for (const uid of Object.keys(dati.stati || {})) {
    const tenuti = (dati.stati[uid] || []).filter((s) => s.scadeIl > adesso);
    if (tenuti.length !== (dati.stati[uid] || []).length) cambiato = true;
    if (tenuti.length) dati.stati[uid] = tenuti;
    else delete dati.stati[uid];
  }
  return cambiato;
}

// ---------- Effimeri: pulizia a ogni lettura della conversazione ----------
function pulisciEffimeri(convId) {
  const lista = dati.messaggi[convId];
  if (!lista) return false;
  const adesso = Date.now();
  const prima = lista.length;
  dati.messaggi[convId] = lista.filter((m) => !(m.scadeIl && m.scadeIl <= adesso));
  return dati.messaggi[convId].length !== prima;
}

// ---------- HTTP ----------
function rispondi(res, stato, oggetto) {
  const corpo = JSON.stringify(oggetto || {});
  res.writeHead(stato, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS"
  });
  res.end(corpo);
}
function leggiBody(req) {
  return new Promise((resolve, reject) => {
    const pezzi = [];
    let totale = 0;
    req.on("data", (c) => {
      totale += c.length;
      if (totale > MAX_BODY) {
        reject(new Error("body-troppo-grande"));
        req.destroy();
        return;
      }
      pezzi.push(c);
    });
    req.on("end", () => {
      const testo = Buffer.concat(pezzi).toString("utf8");
      if (!testo) return resolve({});
      try { resolve(JSON.parse(testo)); } catch (e) { reject(new Error("json-non-valido")); }
    });
    req.on("error", reject);
  });
}
function sessioneDa(req) {
  const h = req.headers["authorization"] || "";
  if (!h.startsWith("Bearer ")) return null;
  return verificaSessione(h.slice(7));
}

// ---------- Registrazioni chiamate: corpo grezzo e file ----------
// I pezzi di registrazione arrivano come corpo binario (octet-stream),
// non JSON: si leggono così come sono e si accodano al file.
function leggiBodyGrezzo(req) {
  return new Promise((resolve, reject) => {
    const pezzi = [];
    let totale = 0;
    req.on("data", (c) => {
      totale += c.length;
      if (totale > MAX_CHUNK_REG) {
        reject(new Error("body-troppo-grande"));
        req.destroy();
        return;
      }
      pezzi.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(pezzi)));
    req.on("error", reject);
  });
}
// L'id registrazione lo genera il client: solo caratteri sicuri,
// così il nome del file non può mai uscire dalla cartella.
function idRegistrazioneValido(id) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(id);
}
function fileRegistrazione(id) {
  return path.join(DIR_REGISTRAZIONI, id + ".webm");
}
function registrazionePubblica(rec, mioUid) {
  return {
    id: rec.id,
    convId: rec.convId,
    altroUid: (rec.partecipanti || []).find((x) => x !== mioUid) || "",
    tipo: rec.tipo || "voce",
    registrataDa: rec.registrataDa,
    registrataDaMe: rec.registrataDa === mioUid,
    inizio: rec.inizio || 0,
    durataSec: rec.durataSec || 0,
    byte: rec.byte || 0
  };
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS"
      });
      return res.end();
    }
    const u = new URL(req.url, "http://localhost");
    const percorso = u.pathname.replace(/\/+$/, "") || "/";
    const parti = percorso.split("/").filter(Boolean);

    // Chiave pubblica VAPID (pubblica per natura: serve al client per iscriversi).
    if (req.method === "GET" && percorso === "/chiave-push") {
      return rispondi(res, 200, { chiave: config.vapidPublic });
    }

    // Scambio sessione: token Firebase -> sessione nostra.
    if (req.method === "POST" && percorso === "/sessione") {
      const body = await leggiBody(req);
      const payload = await verificaTokenFirebase(body.idToken);
      if (!payload) return rispondi(res, 401, { errore: "token-non-valido" });
      const token = emettiSessione(payload.sub, payload.email || "");
      return rispondi(res, 200, { token: token, uid: payload.sub });
    }

    const sess = sessioneDa(req);
    if (!sess) return rispondi(res, 401, { errore: "sessione-mancante-o-scaduta" });
    const mioUid = sess.uid;
    const io = mioProfilo(mioUid);

    // ----- Profilo proprio -----
    if (req.method === "GET" && percorso === "/profilo") {
      if (!io) return rispondi(res, 404, { errore: "profilo-inesistente" });
      return rispondi(res, 200, profiloProprio(io));
    }

    // ----- Ponte chiamate (TURN): credenziali temporanee -----
    // Tra due telefoni sulle reti mobili il collegamento diretto
    // quasi mai si apre: il server TURN (coturn, sullo stesso server)
    // fa da ponte. Credenziali valide 1 ora firmate col segreto
    // condiviso (use-auth-secret): username = «scadenza:uid».
    if (req.method === "GET" && percorso === "/turn-cred") {
      const scadenza = Math.floor(Date.now() / 1000) + 3600;
      const username = scadenza + ":" + mioUid;
      const credential = crypto.createHmac("sha1", config.turnSecret).update(username).digest("base64");
      return rispondi(res, 200, {
        username: username,
        credential: credential,
        urls: [
          "turn:anteprime.gianlucabisesisocialmediamanager.space:3478?transport=udp",
          "turn:anteprime.gianlucabisesisocialmediamanager.space:3478?transport=tcp"
        ]
      });
    }
    if (req.method === "POST" && percorso === "/profilo") {
      const body = await leggiBody(req);
      const nome = (body.nome || "").trim();
      if (!nome) return rispondi(res, 400, { errore: "nome-mancante", messaggio: "Scrivi il nome da mostrare agli altri." });
      if (io) {
        // Modifica: nome, info e foto (il nome utente NON si cambia).
        io.nome = nome;
        if (typeof body.info === "string") io.info = body.info.trim().slice(0, 120);
        if (typeof body.foto === "string") io.foto = body.foto;
        if (!io.email && sess.email) {
          io.email = sess.email.trim();
          io.emailLower = sess.email.trim().toLowerCase();
        }
        salva();
        trasmettiProfilo(mioUid);
        return rispondi(res, 200, profiloProprio(io));
      }
      // Creazione: nome utente univoco (case-insensitive).
      const username = normalizzaNomeUtente(body.nomeUtente || "");
      const errU = validaNomeUtente(username);
      if (errU) return rispondi(res, 400, { errore: "username-non-valido", messaggio: errU });
      const occupatoDa = dati.nomi[username];
      if (occupatoDa && occupatoDa !== mioUid) {
        return rispondi(res, 409, { errore: "username-occupato", messaggio: "Questo nome utente è già preso da un'altra persona: provane un altro." });
      }
      const email = (sess.email || "").trim();
      const nuovo = {
        uid: mioUid,
        nome: nome,
        username: username,
        email: email,
        emailLower: email.toLowerCase(),
        info: typeof body.info === "string" ? body.info.trim().slice(0, 120) : "",
        foto: typeof body.foto === "string" ? body.foto : "",
        bloccati: [],
        pushSubs: [],
        creatoIl: Date.now(),
        ultimoAccesso: Date.now(),
        online: true
      };
      dati.utenti[mioUid] = nuovo;
      dati.nomi[username] = mioUid;
      salva();
      return rispondi(res, 201, profiloProprio(nuovo));
    }

    // Per tutto il resto serve il profilo Messaggi.
    if (!io) return rispondi(res, 404, { errore: "profilo-inesistente" });

    // ----- Profilo pubblico di un utente -----
    if (req.method === "GET" && parti.length === 2 && parti[0] === "utenti") {
      const p = mioProfilo(parti[1]);
      if (!p) return rispondi(res, 404, { errore: "utente-inesistente" });
      return rispondi(res, 200, profiloPubblico(p));
    }

    // ----- Ricerca esatta (nome utente o email) -----
    if (req.method === "GET" && percorso === "/cerca") {
      const esatto = (u.searchParams.get("esatto") || "").trim();
      if (!esatto) return rispondi(res, 400, { errore: "parametro-mancante" });
      let trovato = null;
      if (esatto.includes("@")) {
        const emailLower = esatto.toLowerCase();
        for (const uid of Object.keys(dati.utenti)) {
          if (dati.utenti[uid].emailLower === emailLower) { trovato = dati.utenti[uid]; break; }
        }
      } else {
        const uid = dati.nomi[normalizzaNomeUtente(esatto)];
        if (uid) trovato = dati.utenti[uid] || null;
      }
      if (!trovato) return rispondi(res, 404, { errore: "utente-inesistente" });
      return rispondi(res, 200, profiloPubblico(trovato));
    }

    // ----- Richieste di connessione -----
    if (req.method === "GET" && percorso === "/richieste") {
      const inArrivo = [];
      const inUscita = [];
      for (const id of Object.keys(dati.richieste)) {
        const r = dati.richieste[id];
        if (r.aUid === mioUid) inArrivo.push(r);
        if (r.daUid === mioUid) inUscita.push(r);
      }
      inArrivo.sort((a, b) => (b.tsMs || 0) - (a.tsMs || 0));
      inUscita.sort((a, b) => (b.tsMs || 0) - (a.tsMs || 0));
      return rispondi(res, 200, { inArrivo: inArrivo, inUscita: inUscita });
    }
    if (req.method === "POST" && percorso === "/richieste") {
      const body = await leggiBody(req);
      const aUid = body.aUid || "";
      const target = mioProfilo(aUid);
      if (!target) return rispondi(res, 404, { errore: "utente-inesistente" });
      if (aUid === mioUid) return rispondi(res, 400, { errore: "richiesta-a-se-stesso" });
      if ((target.bloccati || []).includes(mioUid)) return rispondi(res, 403, { errore: "bloccato" });
      if ((io.bloccati || []).includes(aUid)) return rispondi(res, 403, { errore: "hai-bloccato" });
      const convId = idConversazione(mioUid, aUid);
      if (dati.conversazioni[convId]) {
        return rispondi(res, 409, { errore: "gia-collegati", convId: convId });
      }
      const inversa = dati.richieste[idRichiesta(aUid, mioUid)];
      if (inversa && inversa.stato === "in-attesa") {
        return rispondi(res, 409, { errore: "richiesta-inversa", richiesta: inversa });
      }
      const id = idRichiesta(mioUid, aUid);
      const esistente = dati.richieste[id];
      if (esistente && esistente.stato === "in-attesa") {
        return rispondi(res, 200, { richiesta: esistente, giaInAttesa: true });
      }
      const richiesta = {
        id: id,
        daUid: mioUid,
        aUid: aUid,
        daNome: io.nome || "",
        daUsername: io.username || "",
        daFoto: io.foto || "",
        stato: "in-attesa",
        tsMs: Date.now()
      };
      dati.richieste[id] = richiesta;
      salva();
      inviaWs(aUid, { tipo: "richiesta" });
      // Notifica push al destinatario (segnalazione di Gianluca 27/12/2026):
      // la richiesta di connessione deve suonare sul telefono anche ad app
      // chiusa, come i messaggi e le accettazioni. Se il destinatario è
      // attivo in app in questo momento basta l'avviso in pagina.
      if (!utenteAttivoInApp(aUid)) {
        mandaPush(aUid, {
          titolo: (io.nome || "Un contatto") + " — Messaggi",
          testo: "Ti ha inviato una richiesta di connessione: apri l'app per rispondere!",
          tipo: "richiesta",
          tag: "richiesta-connessione",
          url: "https://vetrinaoccasioni.site/messaggi/"
        }).catch(() => {});
      }
      return rispondi(res, 201, { richiesta: richiesta });
    }
    if (parti.length === 3 && parti[0] === "richieste" && req.method === "POST" && (parti[2] === "accetta" || parti[2] === "rifiuta")) {
      const r = dati.richieste[parti[1]];
      if (!r || r.aUid !== mioUid) return rispondi(res, 404, { errore: "richiesta-inesistente" });
      if (r.stato !== "in-attesa") return rispondi(res, 409, { errore: "richiesta-gia-chiusa", richiesta: r });
      if (parti[2] === "rifiuta") {
        r.stato = "rifiutata";
        salva();
        inviaWs(r.daUid, { tipo: "richiesta" });
        return rispondi(res, 200, { richiesta: r });
      }
      // Accetta: crea la conversazione se manca e chiude l'eventuale richiesta inversa.
      r.stato = "accettata";
      const convId = idConversazione(mioUid, r.daUid);
      let conv = dati.conversazioni[convId];
      if (!conv) {
        conv = {
          id: convId,
          partecipanti: [mioUid, r.daUid].sort(),
          effimeriModo: "mai",
          ultimoMessaggio: null,
          nonLetti: { [mioUid]: 0, [r.daUid]: 0 },
          creataIl: Date.now(),
          aggiornatoIl: Date.now()
        };
        dati.conversazioni[convId] = conv;
        dati.messaggi[convId] = dati.messaggi[convId] || [];
      }
      const inversaId = idRichiesta(mioUid, r.daUid);
      if (dati.richieste[inversaId]) delete dati.richieste[inversaId];
      salva();
      inviaWs(r.daUid, { tipo: "richiesta" });
      inviaWs(r.daUid, { tipo: "richiesta-accettata", daUid: mioUid, nome: io.nome || "", convId: convId });
      inviaWs(r.daUid, { tipo: "conversazione", conversazione: conv });
      inviaWs(mioUid, { tipo: "conversazione", conversazione: conv });
      // Notifica push a chi aveva inviato la richiesta (richiesta di
      // Gianluca 27/12/2026): se non è attivo in app in questo momento,
      // gli suona il telefono con l'avviso dell'accettazione.
      if (!utenteAttivoInApp(r.daUid)) {
        mandaPush(r.daUid, {
          titolo: (io.nome || "Un contatto") + " — Messaggi",
          testo: "Ha accettato la tua richiesta di connessione: ora potete scrivervi!",
          tipo: "richiesta-accettata",
          tag: "richiesta-accettata",
          convId: convId,
          url: "https://vetrinaoccasioni.site/messaggi/"
        }).catch(() => {});
      }
      return rispondi(res, 200, { richiesta: r, conversazione: conv });
    }
    if (parti.length === 2 && parti[0] === "richieste" && req.method === "DELETE") {
      const r = dati.richieste[parti[1]];
      if (!r || r.daUid !== mioUid) return rispondi(res, 404, { errore: "richiesta-inesistente" });
      delete dati.richieste[parti[1]];
      salva();
      inviaWs(r.aUid, { tipo: "richiesta" });
      return rispondi(res, 200, { ok: true });
    }

    // ----- Conversazioni -----
    if (req.method === "GET" && percorso === "/conversazioni") {
      const mie = Object.values(dati.conversazioni)
        .filter((c) => (c.partecipanti || []).includes(mioUid))
        .sort((a, b) => (b.aggiornatoIl || 0) - (a.aggiornatoIl || 0));
      return rispondi(res, 200, { conversazioni: mie });
    }
    if (parti.length >= 2 && parti[0] === "conversazioni") {
      const conv = dati.conversazioni[parti[1]];
      if (!conv || !(conv.partecipanti || []).includes(mioUid)) {
        return rispondi(res, 404, { errore: "conversazione-inesistente" });
      }
      const altroUid = conv.partecipanti.find((x) => x !== mioUid);

      if (req.method === "GET" && parti.length === 3 && parti[2] === "messaggi") {
        if (pulisciEffimeri(conv.id)) salva();
        let lista = (dati.messaggi[conv.id] || []).slice();
        const primaTs = parseInt(u.searchParams.get("primaTs") || "", 10);
        if (isFinite(primaTs)) lista = lista.filter((m) => m.tsMs < primaTs);
        lista = lista.slice(-200);
        return rispondi(res, 200, { messaggi: lista });
      }

      if (req.method === "POST" && parti.length === 3 && parti[2] === "messaggi") {
        const altro = mioProfilo(altroUid);
        if (altro && (altro.bloccati || []).includes(mioUid)) {
          return rispondi(res, 403, { errore: "bloccato", messaggio: "Non puoi inviare messaggi a questo contatto." });
        }
        if ((io.bloccati || []).includes(altroUid)) {
          return rispondi(res, 403, { errore: "hai-bloccato", messaggio: "Hai bloccato questo contatto: sbloccalo per scrivere." });
        }
        const body = await leggiBody(req);
        const tipo = ["testo", "foto", "audio", "file"].includes(body.tipo) ? body.tipo : "testo";
        // File e foto viaggiano in base64 nel campo «dati»: tetto di
        // circa 2 MB di file vero (il base64 lo gonfia di un terzo).
        if ((tipo === "file" || tipo === "foto") && typeof body.dati === "string" && body.dati.length > 4 * 1024 * 1024) {
          return rispondi(res, 413, { errore: "file-troppo-grande", messaggio: "Il file è troppo pesante: il limite è di circa 2 MB." });
        }
        const adesso = Date.now();
        const modo = conv.effimeriModo || "mai";
        const msg = {
          id: nuovoId(),
          mittente: mioUid,
          tipo: tipo,
          testo: typeof body.testo === "string" ? body.testo : "",
          dati: typeof body.dati === "string" ? body.dati : "",
          nomeFile: tipo === "file" ? String(body.nomeFile || "file").slice(0, 120) : "",
          dimensione: tipo === "file" && typeof body.dimensione === "number" ? body.dimensione : 0,
          durataSec: typeof body.durataSec === "number" ? body.durataSec : 0,
          tsMs: adesso,
          lettoDa: [mioUid],
          ricevutoDa: [mioUid],
          effimero: modo,
          scadeIl: scadenzaEffimeri(modo, adesso, null)
        };
        if (!dati.messaggi[conv.id]) dati.messaggi[conv.id] = [];
        dati.messaggi[conv.id].push(msg);
        conv.ultimoMessaggio = {
          tipo: tipo,
          testo: tipo === "testo" ? msg.testo : anteprimaMessaggio(msg),
          mittente: mioUid,
          tsMs: adesso
        };
        conv.aggiornatoIl = adesso;
        if (!conv.nonLetti) conv.nonLetti = {};
        conv.nonLetti[altroUid] = (conv.nonLetti[altroUid] || 0) + 1;
        salva();
        inviaWs(altroUid, { tipo: "messaggio", convId: conv.id, messaggio: msg });
        inviaWs(altroUid, { tipo: "conversazione", conversazione: conv });
        inviaWs(mioUid, { tipo: "conversazione", conversazione: conv });
        // Push se il destinatario non è in linea da oltre 45 secondi.
        inviaPushADestinatario(altroUid, io, conv, msg).catch(() => {});
        return rispondi(res, 201, { messaggio: msg });
      }

      if (req.method === "POST" && parti.length === 3 && (parti[2] === "letto" || parti[2] === "ricevuto")) {
        const campo = parti[2] === "letto" ? "lettoDa" : "ricevutoDa";
        const cambiati = [];
        const lista = dati.messaggi[conv.id] || [];
        for (const m of lista) {
          if (m.mittente === mioUid) continue;
          if (!(m[campo] || []).includes(mioUid)) {
            if (!m[campo]) m[campo] = [];
            m[campo].push(mioUid);
            cambiati.push(m);
          }
        }
        if (parti[2] === "letto") {
          if (!conv.nonLetti) conv.nonLetti = {};
          conv.nonLetti[mioUid] = 0;
          // Effimeri «dopo la lettura»: chi doveva leggere ha letto -> scade tra 5 s.
          const adesso = Date.now();
          for (const m of lista) {
            if (m.effimero === "lettura" && !m.scadeIl) {
              const destinatario = m.mittente === mioUid ? altroUid : mioUid;
              if ((m.lettoDa || []).includes(destinatario)) {
                m.scadeIl = scadenzaEffimeri("lettura", m.tsMs, adesso);
                if (!cambiati.includes(m)) cambiati.push(m);
              }
            }
          }
          inviaWs(altroUid, { tipo: "letto", convId: conv.id, daUid: mioUid, ids: cambiati.map((m) => m.id) });
          inviaWs(mioUid, { tipo: "conversazione", conversazione: conv });
        } else {
          inviaWs(altroUid, { tipo: "ricevuto", convId: conv.id, daUid: mioUid, ids: cambiati.map((m) => m.id) });
        }
        if (cambiati.length) salva();
        return rispondi(res, 200, { ok: true, messaggi: cambiati });
      }

      if (req.method === "POST" && parti.length === 3 && parti[2] === "effimeri") {
        const body = await leggiBody(req);
        const modo = body.modo;
        if (!["mai", "lettura", "24ore"].includes(modo)) {
          return rispondi(res, 400, { errore: "modo-non-valido" });
        }
        conv.effimeriModo = modo;
        salva();
        inviaWs(altroUid, { tipo: "conversazione", conversazione: conv });
        inviaWs(mioUid, { tipo: "conversazione", conversazione: conv });
        return rispondi(res, 200, { conversazione: conv });
      }
    }

    // ----- Stati (stile WhatsApp: testo o foto, visibili ai contatti per 24 ore) -----
    if (req.method === "POST" && percorso === "/stati") {
      const body = await leggiBody(req);
      const tipo = body.tipo === "foto" ? "foto" : "testo";
      const adesso = Date.now();
      const stato = {
        id: nuovoId(),
        tipo: tipo,
        testo: "",
        dati: "",
        tsMs: adesso,
        scadeIl: adesso + 24 * 60 * 60 * 1000,
        vistiDa: []
      };
      if (tipo === "foto") {
        if (typeof body.dati !== "string" || !body.dati.startsWith("data:image/")) {
          return rispondi(res, 400, { errore: "foto-mancante", messaggio: "Per lo stato con foto serve un'immagine." });
        }
        if (body.dati.length > 4 * 1024 * 1024) {
          return rispondi(res, 413, { errore: "file-troppo-grande", messaggio: "La foto è troppo pesante per uno stato." });
        }
        stato.dati = body.dati;
        stato.testo = typeof body.testo === "string" ? body.testo.trim().slice(0, 200) : "";
      } else {
        stato.testo = typeof body.testo === "string" ? body.testo.trim().slice(0, 700) : "";
        if (!stato.testo) {
          return rispondi(res, 400, { errore: "testo-mancante", messaggio: "Scrivi qualcosa per il tuo stato." });
        }
      }
      if (!dati.stati[mioUid]) dati.stati[mioUid] = [];
      dati.stati[mioUid].push(stato);
      if (dati.stati[mioUid].length > 20) dati.stati[mioUid] = dati.stati[mioUid].slice(-20);
      salva();
      for (const altro of partnerConversazioni(mioUid)) inviaWs(altro, { tipo: "stato", uid: mioUid });
      return rispondi(res, 201, { stato: stato });
    }
    if (req.method === "GET" && percorso === "/stati") {
      if (pulisciStati()) salva();
      // Visibili: i miei stati e quelli dei miei contatti (le persone
      // con cui ho una conversazione). Nessun elenco pubblico.
      const visibili = new Set([mioUid]);
      for (const altro of partnerConversazioni(mioUid)) visibili.add(altro);
      const out = [];
      for (const uid of visibili) {
        const p = mioProfilo(uid);
        if (!p) continue;
        const lista = (dati.stati[uid] || []).slice().sort((a, b) => a.tsMs - b.tsMs);
        if (!lista.length && uid !== mioUid) continue;
        out.push({
          uid: uid,
          profilo: profiloPubblico(p),
          stati: lista.map((s) => ({
            id: s.id,
            tipo: s.tipo,
            testo: s.testo,
            dati: s.dati,
            tsMs: s.tsMs,
            scadeIl: s.scadeIl,
            giaVisto: (s.vistiDa || []).includes(mioUid),
            // Solo l'autore vede chi ha guardato i suoi stati.
            vistiDa: uid === mioUid ? (s.vistiDa || []).slice() : undefined
          }))
        });
      }
      // Prima io, poi i contatti con lo stato più recente.
      out.sort((a, b) => {
        if (a.uid === mioUid) return -1;
        if (b.uid === mioUid) return 1;
        const ta = a.stati.length ? a.stati[a.stati.length - 1].tsMs : 0;
        const tb = b.stati.length ? b.stati[b.stati.length - 1].tsMs : 0;
        return tb - ta;
      });
      return rispondi(res, 200, { stati: out });
    }
    if (req.method === "POST" && percorso === "/stati/visto") {
      const body = await leggiBody(req);
      const lista = dati.stati[body.autoreUid] || [];
      const s = lista.find((x) => x.id === body.statoId);
      if (!s) return rispondi(res, 404, { errore: "stato-inesistente" });
      if (!s.vistiDa) s.vistiDa = [];
      if (!s.vistiDa.includes(mioUid)) {
        s.vistiDa.push(mioUid);
        salva();
        inviaWs(body.autoreUid, { tipo: "stato", uid: mioUid });
      }
      return rispondi(res, 200, { ok: true });
    }
    if (req.method === "DELETE" && parti.length === 2 && parti[0] === "stati") {
      const lista = dati.stati[mioUid] || [];
      const prima = lista.length;
      dati.stati[mioUid] = lista.filter((x) => x.id !== parti[1]);
      if (dati.stati[mioUid].length === prima) {
        return rispondi(res, 404, { errore: "stato-inesistente" });
      }
      if (!dati.stati[mioUid].length) delete dati.stati[mioUid];
      salva();
      for (const altro of partnerConversazioni(mioUid)) inviaWs(altro, { tipo: "stato", uid: mioUid });
      return rispondi(res, 200, { ok: true });
    }

    // ----- Registrazioni delle chiamate (audio/video) -----
    // Il client registra sul telefono (mix audio, o video composto su
    // canvas) e carica il file a pezzi; qui i pezzi si accodano al
    // file della registrazione e i metadati stanno in dati.json.
    // Solo i due partecipanti della conversazione possono caricare,
    // elencare e scaricare le registrazioni di quella conversazione.
    if (req.method === "POST" && percorso === "/registrazioni/chunk") {
      const regId = u.searchParams.get("id") || "";
      const convId = u.searchParams.get("convId") || "";
      if (!idRegistrazioneValido(regId)) return rispondi(res, 400, { errore: "id-non-valido" });
      const conv = dati.conversazioni[convId];
      if (!conv || !(conv.partecipanti || []).includes(mioUid)) {
        return rispondi(res, 404, { errore: "conversazione-inesistente" });
      }
      let rec = dati.registrazioni[regId];
      if (rec) {
        if (rec.convId !== convId) return rispondi(res, 400, { errore: "registrazione-altra-conversazione" });
        if (!(rec.partecipanti || []).includes(mioUid)) return rispondi(res, 403, { errore: "non-partecipante" });
        if (rec.stato !== "in-corso") return rispondi(res, 409, { errore: "registrazione-gia-chiusa" });
      }
      const buf = await leggiBodyGrezzo(req);
      if (!rec) {
        rec = {
          id: regId,
          convId: convId,
          partecipanti: (conv.partecipanti || []).slice(),
          registrataDa: mioUid,
          tipo: u.searchParams.get("tipo") === "video" ? "video" : "voce",
          inizio: Date.now(),
          fine: 0,
          durataSec: 0,
          byte: 0,
          stato: "in-corso"
        };
        dati.registrazioni[regId] = rec;
      }
      if ((rec.byte || 0) + buf.length > MAX_FILE_REG) {
        // Oltre il tetto: la registrazione si scarta del tutto.
        delete dati.registrazioni[regId];
        salva();
        try { fs.unlinkSync(fileRegistrazione(regId)); } catch (e) {}
        return rispondi(res, 413, { errore: "registrazione-troppo-grande", messaggio: "La registrazione ha superato la dimensione massima." });
      }
      fs.appendFileSync(fileRegistrazione(regId), buf);
      rec.byte = (rec.byte || 0) + buf.length;
      salva();
      return rispondi(res, 200, { ok: true, byte: rec.byte });
    }
    if (req.method === "POST" && percorso === "/registrazioni/fine") {
      const body = await leggiBody(req);
      const regId = body.id || "";
      if (!idRegistrazioneValido(regId)) return rispondi(res, 400, { errore: "id-non-valido" });
      const rec = dati.registrazioni[regId];
      if (!rec) return rispondi(res, 404, { errore: "registrazione-inesistente" });
      if (!(rec.partecipanti || []).includes(mioUid)) return rispondi(res, 403, { errore: "non-partecipante" });
      if (body.convId && body.convId !== rec.convId) return rispondi(res, 400, { errore: "registrazione-altra-conversazione" });
      if (body.tipo === "video" || body.tipo === "voce") rec.tipo = body.tipo;
      if (typeof body.inizio === "number" && body.inizio > 0) rec.inizio = body.inizio;
      if (typeof body.durataSec === "number" && body.durataSec >= 0) rec.durataSec = Math.round(body.durataSec);
      rec.fine = Date.now();
      rec.stato = "pronta";
      salva();
      const altroUid = (rec.partecipanti || []).find((x) => x !== mioUid);
      if (altroUid) inviaWs(altroUid, { tipo: "registrazione-pronta", convId: rec.convId, regId: rec.id });
      return rispondi(res, 200, { registrazione: registrazionePubblica(rec, mioUid) });
    }
    if (req.method === "GET" && percorso === "/registrazioni") {
      const mie = Object.values(dati.registrazioni || {})
        .filter((r) => r.stato === "pronta" && (r.partecipanti || []).includes(mioUid))
        .sort((a, b) => (b.inizio || 0) - (a.inizio || 0))
        .map((r) => registrazionePubblica(r, mioUid));
      return rispondi(res, 200, { registrazioni: mie });
    }
    if (req.method === "GET" && parti.length === 3 && parti[0] === "registrazioni" && parti[2] === "file") {
      const rec = (dati.registrazioni || {})[parti[1]];
      if (!rec) return rispondi(res, 404, { errore: "registrazione-inesistente" });
      if (!(rec.partecipanti || []).includes(mioUid)) return rispondi(res, 403, { errore: "non-partecipante" });
      const percorsoFile = fileRegistrazione(rec.id);
      let grandezza = 0;
      try { grandezza = fs.statSync(percorsoFile).size; } catch (e) {
        return rispondi(res, 404, { errore: "file-inesistente" });
      }
      const nomeFile = "registrazione-" + (rec.tipo === "video" ? "videochiamata" : "chiamata") + "-" +
        new Date(rec.inizio || Date.now()).toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".webm";
      const intestazioni = {
        "Content-Type": rec.tipo === "video" ? "video/webm" : "audio/webm",
        "Access-Control-Allow-Origin": "*",
        "Accept-Ranges": "bytes"
      };
      // Supporto Range: serve al player del browser per riprodurre e
      // saltare avanti/indietro nel file.
      let inizio = 0;
      let fine = grandezza - 1;
      let statoHttp = 200;
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
      if (range) {
        if (range[1]) inizio = parseInt(range[1], 10);
        if (range[2]) fine = Math.min(parseInt(range[2], 10), grandezza - 1);
        if (!isFinite(inizio) || !isFinite(fine) || inizio > fine || inizio >= grandezza) {
          res.writeHead(416, { "Content-Range": "bytes */" + grandezza, "Access-Control-Allow-Origin": "*" });
          return res.end();
        }
        statoHttp = 206;
        intestazioni["Content-Range"] = "bytes " + inizio + "-" + fine + "/" + grandezza;
      } else {
        intestazioni["Content-Disposition"] = "attachment; filename=\"" + nomeFile + "\"";
      }
      intestazioni["Content-Length"] = fine - inizio + 1;
      res.writeHead(statoHttp, intestazioni);
      const flusso = fs.createReadStream(percorsoFile, { start: inizio, end: fine });
      flusso.on("error", () => { try { res.end(); } catch (e) {} });
      return flusso.pipe(res);
    }

    // ----- Presenza -----
    if (req.method === "POST" && percorso === "/presenza") {
      const body = await leggiBody(req);
      io.online = !!body.online;
      io.ultimoAccesso = Date.now();
      salva();
      trasmettiPresenza(mioUid);
      return rispondi(res, 200, { ok: true });
    }

    // ----- Blocchi -----
    if (req.method === "POST" && (percorso === "/blocco" || percorso === "/sblocco")) {
      const body = await leggiBody(req);
      const uid = body.uid || "";
      if (!mioProfilo(uid)) return rispondi(res, 404, { errore: "utente-inesistente" });
      if (!io.bloccati) io.bloccati = [];
      if (percorso === "/blocco") {
        if (!io.bloccati.includes(uid)) io.bloccati.push(uid);
        // Le richieste in sospeso tra i due si chiudono (come nel vecchio client).
        for (const id of [idRichiesta(mioUid, uid), idRichiesta(uid, mioUid)]) {
          const r = dati.richieste[id];
          if (r && r.stato === "in-attesa") r.stato = "rifiutata";
        }
        inviaWs(uid, { tipo: "richiesta" });
        inviaWs(mioUid, { tipo: "richiesta" });
      } else {
        io.bloccati = io.bloccati.filter((x) => x !== uid);
      }
      salva();
      trasmettiProfilo(mioUid);
      return rispondi(res, 200, { profilo: profiloProprio(io) });
    }

    // ----- Registrazione push -----
    if (req.method === "POST" && percorso === "/push/registra") {
      const body = await leggiBody(req);
      const sub = body.sub;
      if (!sub || typeof sub.endpoint !== "string" || !sub.keys) {
        return rispondi(res, 400, { errore: "subscription-non-valida" });
      }
      if (!io.pushSubs) io.pushSubs = [];
      io.pushSubs = io.pushSubs.filter((s) => s.endpoint !== sub.endpoint);
      io.pushSubs.push({ endpoint: sub.endpoint, expirationTime: sub.expirationTime || null, keys: sub.keys });
      if (io.pushSubs.length > 10) io.pushSubs = io.pushSubs.slice(-10);
      salva();
      return rispondi(res, 200, { ok: true });
    }

    return rispondi(res, 404, { errore: "percorso-inesistente" });
  } catch (e) {
    if (e && e.message === "body-troppo-grande") return rispondi(res, 413, { errore: "corpo-troppo-grande" });
    if (e && e.message === "json-non-valido") return rispondi(res, 400, { errore: "json-non-valido" });
    console.error("Errore richiesta:", e);
    return rispondi(res, 500, { errore: "errore-interno" });
  }
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  const u = new URL(req.url, "http://localhost");
  if (u.pathname !== "/ws") { socket.destroy(); return; }
  const sess = verificaSessione(u.searchParams.get("token") || "");
  if (!sess) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws._uid = sess.uid;
    if (!connessioni.has(sess.uid)) connessioni.set(sess.uid, new Set());
    connessioni.get(sess.uid).add(ws);
    // Chiamata in attesa per questo utente (arrivata mentre era fuori
    // dall'app): gliela consegniamo appena si collega, così vede la
    // schermata di chiamata in arrivo.
    const pend = chiamateInAttesa.get(sess.uid);
    if (pend) {
      if (Date.now() - pend.tsMs < DURATA_CHIAMATA_MS) {
        setTimeout(() => {
          inviaWs(sess.uid, {
            tipo: "chiamata-offerta", convId: pend.convId, daUid: pend.daUid,
            sdp: pend.sdp, candidato: null, video: pend.video,
            regId: "", recTipo: "voce"
          });
        }, 600);
      } else {
        chiamateInAttesa.delete(sess.uid);
      }
    }
    ws.on("close", () => {
      const set = connessioni.get(sess.uid);
      if (set) {
        set.delete(ws);
        if (!set.size) connessioni.delete(sess.uid);
      }
    });
    ws.on("error", () => {});
    wss.emit("connection", ws, req);
  });
});

// ---------- Segnalazione chiamate vocali/video (WebRTC) ----------
// Il server NON tocca audio e video: inoltra solo i messaggi di
// segnalazione (offerta, risposta, candidati ICE, rifiuto, chiusura)
// tra i due partecipanti della conversazione, come un centralino.
// Chiamate in attesa (segnalazione di Gianluca 27/12/2026): se chi riceve
// non è in app, l'offerta NON va persa: resta in attesa 90 secondi e una
// notifica push fa suonare il suo telefono; quando apre l'app, l'offerta
// gli viene consegnata e vede la chiamata in arrivo.
const DURATA_CHIAMATA_MS = 90 * 1000;
const chiamateInAttesa = new Map(); // uid destinatario -> { convId, daUid, sdp, video, tsMs }
const TIPI_SEGNALAZIONE = ["chiamata-offerta", "chiamata-risposta", "chiamata-candidato", "chiamata-rifiuta", "chiamata-chiudi", "registrazione-avviata", "registrazione-fermata"];
wss.on("connection", (ws) => {
  ws.on("message", (grezzo) => {
    let ev;
    try { ev = JSON.parse(String(grezzo)); } catch (e) { return; }
    if (!ev || !TIPI_SEGNALAZIONE.includes(ev.tipo) || !ev.convId) return;
    const conv = dati.conversazioni[ev.convId];
    if (!conv || !(conv.partecipanti || []).includes(ws._uid)) return;
    const altroUid = conv.partecipanti.find((x) => x !== ws._uid);
    if (!altroUid) return;
    if (ev.tipo === "chiamata-offerta") {
      chiamateInAttesa.set(altroUid, {
        convId: ev.convId, daUid: ws._uid,
        sdp: ev.sdp || null, video: !!ev.video, tsMs: Date.now()
      });
      // Notifica push di chiamata in arrivo: se il destinatario non è
      // attivo in app, il telefono deve suonare come per una chiamata.
      if (!utenteAttivoInApp(altroUid)) {
        const chiamante = mioProfilo(ws._uid);
        mandaPush(altroUid, {
          titolo: "📞 " + ((chiamante && chiamante.nome) || "Un contatto") + " ti sta chiamando",
          testo: ev.video
            ? "Videochiamata in arrivo: tocca per aprire l'app e rispondere!"
            : "Chiamata vocale in arrivo: tocca per aprire l'app e rispondere!",
          tipo: "chiamata",
          tag: "chiamata-" + ev.convId,
          convId: ev.convId,
          url: "https://vetrinaoccasioni.site/messaggi/"
        }).catch(() => {});
      }
    }
    if (ev.tipo === "chiamata-risposta" || ev.tipo === "chiamata-rifiuta" || ev.tipo === "chiamata-chiudi") {
      chiamateInAttesa.delete(altroUid);
      chiamateInAttesa.delete(ws._uid);
    }
    inviaWs(altroUid, {
      tipo: ev.tipo,
      convId: ev.convId,
      daUid: ws._uid,
      sdp: ev.sdp || null,
      candidato: ev.candidato || null,
      video: !!ev.video,
      regId: typeof ev.regId === "string" ? ev.regId : "",
      recTipo: ev.recTipo === "video" ? "video" : "voce"
    });
  });
});

// Pulizia automatica degli stati scaduti (ogni 15 minuti).
setInterval(() => { if (pulisciStati()) salva(); }, 15 * 60 * 1000);

server.listen(PORTA, HOST, () => {
  console.log("Messaggi-server in ascolto su " + HOST + ":" + PORTA);
});
