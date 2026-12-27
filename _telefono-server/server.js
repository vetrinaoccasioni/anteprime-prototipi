// App Telefono di Bisesi Gianluca — backend sul server di Gianluca (Hetzner).
//
// Chiamate vocali app <-> app (WebRTC, segnalazione via WebSocket) con
// REGISTRAZIONE archiviata su QUESTO server: il client registra l'audio
// misto (microfono + voce remota) e lo carica a pezzi; il server ricompone
// il file e lo conserva nella cartella registrazioni/ con i metadati.
//
// Autenticazione autonoma: password con hash scrypt, sessione JWT HS256
// firmata con un segreto che vive SOLO in config.json su questo server
// (mai nel repository). Tutti i dati vivono in dati.json su questo server.
//
// Solo Node puro + pacchetto «ws» (niente moduli nativi).
// Ascolta su 127.0.0.1:8094; nginx lo espone come /api-telefono/.
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORTA = parseInt(process.env.PORTA || "8094", 10);
const HOST = "127.0.0.1";
const FILE_CONFIG = path.join(__dirname, "config.json");
const FILE_DATI = path.join(__dirname, "dati.json");
const DIR_REG = path.join(__dirname, "registrazioni");
const MAX_BODY_JSON = 64 * 1024;              // 64 KB per le richieste JSON
const MAX_CHUNK = 4 * 1024 * 1024;            // 4 MB per singolo pezzo audio
const MAX_FILE = 300 * 1024 * 1024;           // 300 MB per registrazione intera
const SCADENZA_SESSIONE_MS = 30 * 24 * 60 * 60 * 1000; // 30 giorni
const SUONA_MAX_MS = 2 * 60 * 1000;           // chiamata senza risposta: zombie
const TMP_MAX_MS = 60 * 60 * 1000;            // pezzi senza «fine»: da buttare

// ---------- Configurazione (segreti SOLO qui, mai nel repository) ----------
function caricaConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(FILE_CONFIG, "utf8")); } catch (e) { cfg = {}; }
  if (!cfg.sessionSecret) {
    cfg.sessionSecret = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(FILE_CONFIG, JSON.stringify(cfg, null, 2), { mode: 0o600 });
    try { fs.chmodSync(FILE_CONFIG, 0o600); } catch (e) {}
  }
  return cfg;
}
const config = caricaConfig();

// ---------- Dati (dati.json, salvataggio atomico tmp+rename) ----------
function datiVuoti() { return { utenti: {}, nomi: {}, registrazioni: {} }; }
let dati = datiVuoti();
try {
  const letti = JSON.parse(fs.readFileSync(FILE_DATI, "utf8"));
  dati = Object.assign(datiVuoti(), letti);
} catch (e) { /* primo avvio */ }
let salvaTimer = null;
function salva() {
  if (salvaTimer) return;
  salvaTimer = setTimeout(() => {
    salvaTimer = null;
    const tmp = FILE_DATI + ".tmp";
    fs.writeFile(tmp, JSON.stringify(dati), () => fs.rename(tmp, FILE_DATI, () => {}));
  }, 150);
}
fs.mkdirSync(DIR_REG, { recursive: true });

// ---------- Password (scrypt) e sessioni (JWT HS256) ----------
function hashPassword(password) {
  const sale = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, sale, 64).toString("hex");
  return sale + ":" + hash;
}
function verificaPassword(password, salvato) {
  const parti = String(salvato || "").split(":");
  if (parti.length !== 2) return false;
  const hash = crypto.scryptSync(password, parti[0], 64);
  const atteso = Buffer.from(parti[1], "hex");
  return hash.length === atteso.length && crypto.timingSafeEqual(hash, atteso);
}
function b64url(x) {
  return Buffer.from(x).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function creaSessione(uid) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ uid, exp: Date.now() + SCADENZA_SESSIONE_MS }));
  const firma = b64url(crypto.createHmac("sha256", config.sessionSecret).update(header + "." + payload).digest());
  return header + "." + payload + "." + firma;
}
function leggiSessione(token) {
  const parti = String(token || "").split(".");
  if (parti.length !== 3) return null;
  const attesa = b64url(crypto.createHmac("sha256", config.sessionSecret).update(parti[0] + "." + parti[1]).digest());
  const a = Buffer.from(attesa), b = Buffer.from(parti[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(parti[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")); }
  catch (e) { return null; }
  if (!payload.uid || !payload.exp || payload.exp < Date.now()) return null;
  if (!dati.utenti[payload.uid]) return null;
  return payload.uid;
}

// ---------- Presenze e chiamate attive (solo in memoria) ----------
const connessioni = new Map(); // uid -> Set<ws>
const chiamate = new Map();    // id -> {id, da, a, stato: suona|attiva, inizio, tmp}
function online(uid) { const s = connessioni.get(uid); return !!(s && s.size); }
function invia(uid, oggetto) {
  const s = connessioni.get(uid);
  if (!s) return;
  const testo = JSON.stringify(oggetto);
  for (const ws of s) { try { ws.send(testo); } catch (e) {} }
}
function profiloPubblico(u) {
  return { id: u.id, username: u.username, nome: u.nome, online: online(u.id), ultimoAccesso: u.ultimoAccesso || null };
}

// ---------- Utilita' HTTP ----------
function json(res, codice, oggetto) {
  const corpo = JSON.stringify(oggetto);
  res.writeHead(codice, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(corpo) });
  res.end(corpo);
}
function leggiJson(req, res, cb) {
  const pezzi = []; let tot = 0;
  req.on("data", (c) => {
    tot += c.length;
    if (tot > MAX_BODY_JSON) { json(res, 413, { errore: "richiesta troppo grande" }); req.destroy(); return; }
    pezzi.push(c);
  });
  req.on("end", () => {
    let corpo = {};
    try { corpo = JSON.parse(Buffer.concat(pezzi).toString("utf8") || "{}"); } catch (e) { json(res, 400, { errore: "JSON non valido" }); return; }
    cb(corpo);
  });
  req.on("error", () => {});
}
function auth(req) {
  const h = req.headers["authorization"] || "";
  const m = /^Bearer\s+(.+)$/.exec(h);
  return m ? leggiSessione(m[1]) : null;
}
function idCasuale(prefisso) { return prefisso + crypto.randomBytes(9).toString("hex"); }
function usernameValido(u) { return /^[a-zA-Z0-9._-]{3,24}$/.test(u || ""); }

// ---------- Server HTTP ----------
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.pathname.replace(/\/+$/, "") || "/";

  if (req.method === "GET" && p === "/salute") return json(res, 200, { ok: true, servizio: "telefono" });

  // ----- Registrazione -----
  if (req.method === "POST" && p === "/registrazione") {
    return leggiJson(req, res, (c) => {
      const nome = String(c.nome || "").trim().slice(0, 60);
      const username = String(c.username || "").trim();
      const email = String(c.email || "").trim().toLowerCase().slice(0, 120);
      const password = String(c.password || "");
      if (!nome) return json(res, 400, { errore: "Inserisci il tuo nome." });
      if (!usernameValido(username)) return json(res, 400, { errore: "Nome utente non valido: 3-24 caratteri, solo lettere, numeri, punto, trattino." });
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(res, 400, { errore: "Email non valida." });
      if (password.length < 8) return json(res, 400, { errore: "La password deve avere almeno 8 caratteri." });
      if (c.consenso !== true) return json(res, 400, { errore: "Devi spuntare l'autorizzazione per registrarti." });
      const chiave = username.toLowerCase();
      if (dati.nomi[chiave]) return json(res, 409, { errore: "Nome utente gia' in uso: scegline un altro." });
      for (const u of Object.values(dati.utenti)) {
        if (u.email === email) return json(res, 409, { errore: "Email gia' registrata: usa «Accedi»." });
      }
      const id = idCasuale("u");
      dati.utenti[id] = { id, username, nome, email, passHash: hashPassword(password), creatoIl: Date.now(), ultimoAccesso: Date.now() };
      dati.nomi[chiave] = id;
      salva();
      return json(res, 201, { token: creaSessione(id), profilo: profiloPubblico(dati.utenti[id]) });
    });
  }

  // ----- Accesso -----
  if (req.method === "POST" && p === "/accesso") {
    return leggiJson(req, res, (c) => {
      const chi = String(c.username || "").trim().toLowerCase();
      const password = String(c.password || "");
      let u = dati.nomi[chi] ? dati.utenti[dati.nomi[chi]] : null;
      if (!u) { for (const x of Object.values(dati.utenti)) { if (x.email === chi) { u = x; break; } } }
      if (!u || !verificaPassword(password, u.passHash)) return json(res, 401, { errore: "Nome utente o password non corretti." });
      u.ultimoAccesso = Date.now(); salva();
      return json(res, 200, { token: creaSessione(u.id), profilo: profiloPubblico(u) });
    });
  }

  // ----- Da qui in poi serve la sessione -----
  const uid = auth(req);
  if (!uid) return json(res, 401, { errore: "Sessione non valida: accedi di nuovo." });
  const io = dati.utenti[uid];

  if (req.method === "GET" && p === "/profilo") return json(res, 200, { profilo: profiloPubblico(io) });

  if (req.method === "GET" && p === "/rubrica") {
    const elenco = Object.values(dati.utenti).filter((u) => u.id !== uid).map(profiloPubblico)
      .sort((a, b) => (b.online - a.online) || a.nome.localeCompare(b.nome));
    return json(res, 200, { utenti: elenco });
  }

  // ----- Registrazioni: carico un pezzo audio -----
  if (req.method === "POST" && p === "/registrazioni/chunk") {
    const chiamataId = String(req.headers["x-chiamata-id"] || "");
    const ch = chiamate.get(chiamataId);
    if (!ch) return json(res, 404, { errore: "Chiamata non attiva." });
    if (ch.da !== uid && ch.a !== uid) return json(res, 403, { errore: "Non sei un partecipante di questa chiamata." });
    // Il file viene composto dai pezzi di UN SOLO lato per non duplicare
    // l'audio (entrambi i client registrano e caricano): il server tiene il
    // flusso del primo lato che carica; i pezzi dell'altro lato vengono
    // letti e scartati, cosi' l'upload del client non si interrompe.
    const scarta = !!(ch.latoReg && ch.latoReg !== uid);
    if (!ch.latoReg) ch.latoReg = uid;
    const pezzi = []; let tot = 0; let troppo = false;
    req.on("data", (c) => {
      tot += c.length;
      if (tot > MAX_CHUNK) { troppo = true; req.destroy(); return; }
      if (!scarta) pezzi.push(c);
    });
    req.on("end", () => {
      if (troppo) return json(res, 413, { errore: "Pezzo troppo grande." });
      if (scarta) return json(res, 200, { ok: true, ignorato: true });
      const buf = Buffer.concat(pezzi);
      ch.dimensione = (ch.dimensione || 0) + buf.length;
      if (ch.dimensione > MAX_FILE) return json(res, 413, { errore: "Registrazione troppo lunga." });
      fs.appendFile(ch.tmp, buf, (err) => {
        if (err) return json(res, 500, { errore: "Errore di scrittura sul server." });
        return json(res, 200, { ok: true, ricevuti: ch.dimensione });
      });
    });
    req.on("error", () => {});
    return;
  }

  // ----- Registrazioni: chiudo e archivio -----
  if (req.method === "POST" && p === "/registrazioni/fine") {
    return leggiJson(req, res, (c) => {
      const cid = String(c.chiamataId || "");
      const ch = chiamate.get(cid) || tmpOrfani.get(cid);
      if (!ch) return json(res, 404, { errore: "Chiamata non trovata." });
      if (ch.da !== uid && ch.a !== uid) return json(res, 403, { errore: "Non sei un partecipante di questa chiamata." });
      const durata = Math.max(0, Math.min(60 * 60 * 8, parseInt(c.durataSec || "0", 10) || 0));
      fs.stat(ch.tmp, (err, st) => {
        if (err || !st || st.size === 0) return json(res, 404, { errore: "Nessun audio ricevuto per questa chiamata." });
        const recId = idCasuale("r");
        const file = recId + ".webm";
        fs.rename(ch.tmp, path.join(DIR_REG, file), (err2) => {
          if (err2) return json(res, 500, { errore: "Errore di archiviazione sul server." });
          chiamate.delete(cid); tmpOrfani.delete(cid);
          const altro = ch.da === uid ? ch.a : ch.da;
          dati.registrazioni[recId] = {
            id: recId, da: ch.da, a: ch.a,
            daNome: dati.utenti[ch.da] ? dati.utenti[ch.da].nome : "",
            aNome: dati.utenti[ch.a] ? dati.utenti[ch.a].nome : "",
            conNome: dati.utenti[altro] ? dati.utenti[altro].nome : "",
            inizio: ch.inizioConnessione || ch.inizio, fine: Date.now(), durataSec: durata,
            file, dimensione: st.size,
          };
          salva();
          return json(res, 201, { registrazione: dati.registrazioni[recId] });
        });
      });
    });
  }

  // ----- Registrazioni: elenco delle proprie -----
  if (req.method === "GET" && p === "/registrazioni") {
    const mie = Object.values(dati.registrazioni)
      .filter((r) => r.da === uid || r.a === uid)
      .sort((a, b) => b.inizio - a.inizio)
      .map((r) => ({ id: r.id, conNome: r.da === uid ? r.aNome : r.daNome, direzione: r.da === uid ? "uscita" : "entrata", inizio: r.inizio, durataSec: r.durataSec, dimensione: r.dimensione }));
    return json(res, 200, { registrazioni: mie });
  }

  // ----- Registrazioni: scarico/ascolto del file (solo partecipanti) -----
  const mFile = /^\/registrazioni\/([a-zA-Z0-9]+)\/file$/.exec(p);
  if (req.method === "GET" && mFile) {
    const r = dati.registrazioni[mFile[1]];
    if (!r) return json(res, 404, { errore: "Registrazione non trovata." });
    if (r.da !== uid && r.a !== uid) return json(res, 403, { errore: "Questa registrazione non e' tua." });
    const percorso = path.join(DIR_REG, path.basename(r.file));
    fs.stat(percorso, (err, st) => {
      if (err) return json(res, 404, { errore: "File non trovato sul server." });
      res.writeHead(200, { "Content-Type": "audio/webm", "Content-Length": st.size, "Content-Disposition": "inline; filename=\"" + r.id + ".webm\"" });
      fs.createReadStream(percorso).pipe(res);
    });
    return;
  }

  return json(res, 404, { errore: "Indirizzo non trovato." });
});

// ---------- WebSocket: presenze e segnalazione chiamate ----------
const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (ws, req) => {
  const url = new URL(req.url, "http://localhost");
  const uid = leggiSessione(url.searchParams.get("token") || "");
  if (!uid) { try { ws.close(4001, "sessione non valida"); } catch (e) {} return; }
  if (!connessioni.has(uid)) connessioni.set(uid, new Set());
  connessioni.get(uid).add(ws);
  const u = dati.utenti[uid];
  if (u) { u.ultimoAccesso = Date.now(); salva(); }
  ws._uid = uid;
  ws._vivo = true;
  ws.on("pong", () => { ws._vivo = true; });
  diffondiPresenza(uid);

  ws.on("message", (raw) => {
    let m;
    try { m = JSON.parse(String(raw)); } catch (e) { return; }
    if (!m || typeof m.tipo !== "string") return;

    if (m.tipo === "chiamata-offerta") {
      const dest = dati.utenti[String(m.a || "")];
      if (!dest || dest.id === uid) return;
      if (!online(dest.id)) { invia(uid, { tipo: "chiamata-non-raggiungibile", a: dest.id }); return; }
      // Una sola chiamata per utente alla volta.
      for (const ch of chiamate.values()) {
        if (ch.da === uid || ch.a === uid || ch.da === dest.id || ch.a === dest.id) {
          invia(uid, { tipo: "chiamata-occupato", a: dest.id }); return;
        }
      }
      const id = idCasuale("c");
      const tmp = path.join(DIR_REG, "tmp-" + id + ".part");
      fs.writeFile(tmp, "", () => {});
      chiamate.set(id, { id, da: uid, a: dest.id, stato: "suona", inizio: Date.now(), tmp, dimensione: 0, latoReg: null });
      invia(dest.id, { tipo: "chiamata-in-arrivo", chiamataId: id, da: uid, daNome: u ? u.nome : "", daUsername: u ? u.username : "", sdp: m.sdp });
      invia(uid, { tipo: "chiamata-in-corso", chiamataId: id, a: dest.id });
      return;
    }

    const ch = m.chiamataId ? chiamate.get(String(m.chiamataId)) : null;
    if (!ch || (ch.da !== uid && ch.a !== uid)) return;
    const altro = ch.da === uid ? ch.a : ch.da;

    if (m.tipo === "chiamata-risposta" && ch.a === uid && ch.stato === "suona") {
      ch.stato = "attiva"; ch.inizioConnessione = Date.now();
      invia(altro, { tipo: "chiamata-risposta", chiamataId: ch.id, sdp: m.sdp });
    } else if (m.tipo === "chiamata-candidato") {
      invia(altro, { tipo: "chiamata-candidato", chiamataId: ch.id, candidato: m.candidato });
    } else if (m.tipo === "chiamata-rifiuta" || m.tipo === "chiamata-chiudi") {
      invia(altro, { tipo: m.tipo, chiamataId: ch.id, da: uid });
      chiudiChiamata(ch);
    }
  });

  function scollegato() {
    const s = connessioni.get(uid);
    if (s) { s.delete(ws); if (!s.size) connessioni.delete(uid); }
    // Se cade la connessione durante una chiamata, l'altro viene avvisato.
    for (const ch of Array.from(chiamate.values())) {
      if ((ch.da === uid || ch.a === uid) && !online(uid)) {
        invia(ch.da === uid ? ch.a : ch.da, { tipo: "chiamata-chiudi", chiamataId: ch.id, da: uid });
        chiudiChiamata(ch);
      }
    }
    diffondiPresenza(uid);
  }
  ws.on("close", scollegato);
  ws.on("error", scollegato);
});

function chiudiChiamata(ch) {
  chiamate.delete(ch.id);
  // Il file temporaneo resta: chi ha registrato chiama /registrazioni/fine
  // entro pochi secondi; la pulizia periodica elimina gli orfani.
  ch.tmpScadenza = Date.now() + 5 * 60 * 1000;
  tmpOrfani.set(ch.id, ch);
}
const tmpOrfani = new Map();

function diffondiPresenza(uid) {
  const u = dati.utenti[uid];
  if (!u) return;
  const msg = { tipo: "presenza", utente: profiloPubblico(u) };
  for (const altro of connessioni.keys()) { if (altro !== uid) invia(altro, msg); }
}

// Ping periodico + pulizia chiamate zombie e pezzi orfani.
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws._vivo === false) { try { ws.terminate(); } catch (e) {} continue; }
    ws._vivo = false;
    try { ws.ping(); } catch (e) {}
  }
  const ora = Date.now();
  for (const ch of Array.from(chiamate.values())) {
    if (ch.stato === "suona" && ora - ch.inizio > SUONA_MAX_MS) {
      invia(ch.da, { tipo: "chiamata-chiudi", chiamataId: ch.id, da: ch.a });
      invia(ch.a, { tipo: "chiamata-chiudi", chiamataId: ch.id, da: ch.da });
      chiudiChiamata(ch);
    }
  }
  for (const [id, ch] of Array.from(tmpOrfani.entries())) {
    if (ora > (ch.tmpScadenza || 0)) {
      tmpOrfani.delete(id);
      // Se nel frattempo e' stata archiviata, il tmp non esiste piu': ok.
      fs.unlink(ch.tmp, () => {});
    }
  }
  // Pezzi tmp rimasti da avvii precedenti / chiamate mai chiuse.
  fs.readdir(DIR_REG, (err, files) => {
    if (err) return;
    for (const f of files) {
      if (!f.startsWith("tmp-")) continue;
      const pieno = path.join(DIR_REG, f);
      fs.stat(pieno, (e2, st) => {
        if (!e2 && ora - st.mtimeMs > TMP_MAX_MS) fs.unlink(pieno, () => {});
      });
    }
  });
}, 30 * 1000);

server.on("error", (err) => {
  // Errori di ascolto (es. porta gia' occupata): vanno nel journal in
  // chiaro, cosi' la diagnosi non dipende da letture a video incerte.
  console.error("telefono-server ERRORE server HTTP:", err && err.code, err && err.message);
});
server.listen(PORTA, HOST, () => {
  // Logga l'indirizzo REALMENTE legato (da server.address()), non solo
  // quello richiesto: il journal dice sempre la porta vera.
  const a = server.address();
  console.log("telefono-server in ascolto su " + a.address + ":" + a.port);
});
