// Localizzatore satellitare di Gianluca — ricevitore + mappa privata.
// Gira sul server Hetzner (porta locale 8090, nginx fa da ingresso pubblico).
//
// - Il telefono (app Traccar Client) manda le posizioni a:
//     GET /posizione?key=<chiave-dispositivo>&id=<id>&lat=..&lon=..&timestamp=..
// - La mappa privata (accesso con utente e password) sta a /
// - I dati del giorno per la mappa: /dati?id=..&giorno=YYYY-MM-DD
// - Per l'app Diario Tratte (chiave dispositivo, CORS aperto):
//     GET /diario?key=<chiave-dispositivo>&id=..&giorno=YYYY-MM-DD
//   restituisce le posizioni del giorno già segmentate in tratte e visite.
// Le posizioni sono salvate in data/posizioni-<id>.jsonl (una riga per punto).
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const DIR_DATI = path.join(__dirname, "data");
fs.mkdirSync(DIR_DATI, { recursive: true });

let config = { deviceKey: "", mapUser: "gianluca", mapPassword: "" };
try {
  config = Object.assign(config, JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8")));
} catch (e) {
  console.error("config.json mancante o illeggibile: il servizio non accetta richieste.");
}

function idSicuro(id) {
  return String(id || "telefono").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40) || "telefono";
}

function filePosizioni(id) {
  return path.join(DIR_DATI, "posizioni-" + idSicuro(id) + ".jsonl");
}

function salvaPosizione(p) {
  fs.appendFileSync(filePosizioni(p.id), JSON.stringify(p) + "\n");
}

function leggiPosizioni(id, giorno) {
  const f = filePosizioni(id);
  if (!fs.existsSync(f)) return [];
  const righe = fs.readFileSync(f, "utf8").split("\n");
  const out = [];
  for (const r of righe) {
    if (!r.trim()) continue;
    try {
      const p = JSON.parse(r);
      const d = new Date(p.ts);
      const g = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (!giorno || g === giorno) out.push(p);
    } catch (e) { /* riga rotta: si salta */ }
  }
  return out;
}

function distanzaMetri(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Segmenta le posizioni di una giornata (già ordinate per ts) in visite e tratte.
// - Visita: gruppo di punti entro 75 m dal centroide per almeno 10 minuti.
// - Tratta: movimento tra la fine di una visita e l'inizio della successiva
//   (oppure tra inizio/fine giornata e la visita più vicina).
function segmentaGiornata(punti) {
  const tratte = [], visite = [];
  if (!punti.length) return { tratte, visite };

  // Raggruppa i punti: un punto entra nel gruppo se resta entro 75 m dal centroide.
  const gruppi = [];
  let corrente = null;
  for (const p of punti) {
    if (!corrente) {
      corrente = { punti: [p], sommaLat: p.lat, sommaLon: p.lon };
      gruppi.push(corrente);
      continue;
    }
    const cLat = corrente.sommaLat / corrente.punti.length;
    const cLon = corrente.sommaLon / corrente.punti.length;
    if (distanzaMetri(p.lat, p.lon, cLat, cLon) <= 75) {
      corrente.punti.push(p);
      corrente.sommaLat += p.lat;
      corrente.sommaLon += p.lon;
    } else {
      corrente = { punti: [p], sommaLat: p.lat, sommaLon: p.lon };
      gruppi.push(corrente);
    }
  }
  for (const g of gruppi) {
    g.lat = g.sommaLat / g.punti.length;
    g.lon = g.sommaLon / g.punti.length;
    g.inizio = g.punti[0].ts;
    g.fine = g.punti[g.punti.length - 1].ts;
    g.visita = (g.fine - g.inizio) >= 10 * 60 * 1000;
  }

  function faiTratta(percorso, gruppoDa, gruppoA) {
    if (percorso.length < 2) return;
    let metri = 0;
    for (let i = 1; i < percorso.length; i++)
      metri += distanzaMetri(percorso[i - 1].lat, percorso[i - 1].lon, percorso[i].lat, percorso[i].lon);
    const km = metri / 1000;
    const inizio = percorso[0].ts, fine = percorso[percorso.length - 1].ts;
    const ore = (fine - inizio) / 3600000;
    const velMedia = ore > 0 ? km / ore : 0;
    const primo = percorso[0], ultimo = percorso[percorso.length - 1];
    tratte.push({
      inizio, fine,
      daLat: gruppoDa ? gruppoDa.lat : primo.lat,
      daLng: gruppoDa ? gruppoDa.lon : primo.lon,
      aLat: gruppoA ? gruppoA.lat : ultimo.lat,
      aLng: gruppoA ? gruppoA.lon : ultimo.lon,
      km: Math.round(km * 1000) / 1000,
      mezzo: velMedia < 7 ? "piedi" : "auto",
    });
  }

  const idxVisite = [];
  gruppi.forEach((g, i) => { if (g.visita) idxVisite.push(i); });

  if (!idxVisite.length) {
    // Giornata di solo movimento: un'unica tratta con tutti i punti.
    let tutti = [];
    for (const g of gruppi) tutti = tutti.concat(g.punti);
    faiTratta(tutti, null, null);
    return { tratte, visite };
  }

  for (const i of idxVisite) {
    const g = gruppi[i];
    visite.push({ inizio: g.inizio, fine: g.fine, lat: g.lat, lng: g.lon });
  }

  // Tratta prima della prima visita (dall'inizio della giornata).
  const prima = idxVisite[0];
  if (prima > 0) {
    let percorso = [];
    for (let i = 0; i < prima; i++) percorso = percorso.concat(gruppi[i].punti);
    percorso.push(gruppi[prima].punti[0]);
    faiTratta(percorso, null, gruppi[prima]);
  }
  // Tratte tra una visita e la successiva.
  for (let k = 0; k + 1 < idxVisite.length; k++) {
    const i = idxVisite[k], j = idxVisite[k + 1];
    let percorso = [gruppi[i].punti[gruppi[i].punti.length - 1]];
    for (let m = i + 1; m < j; m++) percorso = percorso.concat(gruppi[m].punti);
    percorso.push(gruppi[j].punti[0]);
    faiTratta(percorso, gruppi[i], gruppi[j]);
  }
  // Tratta dopo l'ultima visita (fino a fine giornata).
  const ultima = idxVisite[idxVisite.length - 1];
  if (ultima < gruppi.length - 1) {
    let percorso = [gruppi[ultima].punti[gruppi[ultima].punti.length - 1]];
    for (let i = ultima + 1; i < gruppi.length; i++) percorso = percorso.concat(gruppi[i].punti);
    faiTratta(percorso, gruppi[ultima], null);
  }

  tratte.sort((a, b) => a.inizio - b.inizio);
  visite.sort((a, b) => a.inizio - b.inizio);
  return { tratte, visite };
}

function autorizzato(req) {
  const h = req.headers.authorization || "";
  if (!h.startsWith("Basic ")) return false;
  const dec = Buffer.from(h.slice(6), "base64").toString("utf8");
  const i = dec.indexOf(":");
  if (i < 0) return false;
  return dec.slice(0, i) === config.mapUser && dec.slice(i + 1) === config.mapPassword;
}

const PAGINA_MAPPA = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Localizzatore — Gianluca</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
  html,body{margin:0;height:100%;font-family:system-ui,sans-serif}
  #mappa{position:absolute;inset:0;top:52px}
  header{height:52px;display:flex;gap:8px;align-items:center;padding:0 10px;background:#0a2547;color:#fff}
  header b{font-size:1rem}
  header input,header button{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #33507a}
  header button{background:#f5a623;border:0;font-weight:700;cursor:pointer}
  #info{margin-left:auto;font-size:.85rem;color:#cfe0f2}
</style>
</head>
<body>
<header>
  <b>📍 Localizzatore</b>
  <input type="date" id="giorno">
  <button id="vai">Mostra</button>
  <span id="info">caricamento…</span>
</header>
<div id="mappa"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var mappa = L.map('mappa').setView([37.98, 13.70], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(mappa);
  var linea = null, marcatore = null;
  function oggi() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  document.getElementById('giorno').value = oggi();
  async function carica() {
    var g = document.getElementById('giorno').value || oggi();
    var punti = await (await fetch('dati?id=a57-gianluca&giorno=' + g)).json();
    if (linea) { mappa.removeLayer(linea); linea = null; }
    if (marcatore) { mappa.removeLayer(marcatore); marcatore = null; }
    var info = document.getElementById('info');
    if (!punti.length) { info.textContent = 'Nessuna posizione per questo giorno'; return; }
    var coord = punti.map(function(p){ return [p.lat, p.lon]; });
    linea = L.polyline(coord, { color: '#e07b00', weight: 4 }).addTo(mappa);
    var ultimo = punti[punti.length - 1];
    marcatore = L.marker([ultimo.lat, ultimo.lon]).addTo(mappa)
      .bindPopup('Ultima posizione: ' + new Date(ultimo.ts).toLocaleString('it-IT')).openPopup();
    mappa.fitBounds(linea.getBounds(), { padding: [30, 30] });
    info.textContent = punti.length + ' posizioni — ultima alle ' + new Date(ultimo.ts).toLocaleTimeString('it-IT');
  }
  document.getElementById('vai').addEventListener('click', carica);
  carica();
  setInterval(function(){ if (document.getElementById('giorno').value === oggi()) carica(); }, 30000);
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const u = url.parse(req.url, true);
  const q = u.query || {};

  if (u.pathname === "/posizione") {
    if (!config.deviceKey || q.key !== config.deviceKey) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      return res.end("chiave non valida");
    }
    const lat = parseFloat(q.lat), lon = parseFloat(q.lon);
    if (!isFinite(lat) || !isFinite(lon)) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      return res.end("coordinate mancanti");
    }
    let ts = Date.now();
    if (q.timestamp) {
      const t = Number(q.timestamp);
      if (isFinite(t) && t > 0) ts = t < 1e12 ? t * 1000 : t;
    }
    salvaPosizione({
      id: idSicuro(q.id),
      lat, lon, ts,
      vel: q.speed != null ? Number(q.speed) : null,
      batt: q.batt != null ? Number(q.batt) : null,
      prec: q.accuracy != null ? Number(q.accuracy) : null,
    });
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("ok");
  }

  // Dati giornalieri per l'app Diario Tratte: si autentica con la chiave
  // dispositivo (come /posizione), non con la password della mappa.
  // CORS aperto: l'app Diario sta su un altro sottodominio.
  if (u.pathname === "/diario") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (!config.deviceKey || q.key !== config.deviceKey) {
      res.writeHead(403, { "Content-Type": "text/plain" });
      return res.end("chiave non valida");
    }
    if (!q.giorno || !/^\d{4}-\d{2}-\d{2}$/.test(q.giorno)) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      return res.end("giorno mancante o non valido (YYYY-MM-DD)");
    }
    const punti = leggiPosizioni(q.id || "a57-gianluca", q.giorno)
      .slice()
      .sort((a, b) => a.ts - b.ts);
    const seg = segmentaGiornata(punti);
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ giorno: q.giorno, tratte: seg.tratte, visite: seg.visite }));
  }

  if (!autorizzato(req)) {
    res.writeHead(401, { "WWW-Authenticate": 'Basic realm="Localizzatore"' });
    return res.end("accesso riservato");
  }

  if (u.pathname === "/" || u.pathname === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(PAGINA_MAPPA);
  }

  if (u.pathname === "/dati") {
    const punti = leggiPosizioni(q.id || "a57-gianluca", q.giorno || "");
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(punti));
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("non trovato");
});

server.listen(8090, "127.0.0.1", () => {
  console.log("Localizzatore in ascolto su 127.0.0.1:8090");
});
