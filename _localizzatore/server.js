// Localizzatore satellitare di Gianluca — ricevitore + mappa privata.
// Gira sul server Hetzner (porta locale 8090, nginx fa da ingresso pubblico).
//
// - Il telefono (app Traccar Client) manda le posizioni a:
//     GET /posizione?key=<chiave-dispositivo>&id=<id>&lat=..&lon=..&timestamp=..
// - La mappa privata (accesso con utente e password) sta a /
// - I dati del giorno per la mappa: /dati?id=..&giorno=YYYY-MM-DD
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
