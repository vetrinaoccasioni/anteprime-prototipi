// Servizio caricamento archivio protetto — Bisesi Gianluca
// Riceve i PDF giornalieri (liste contatti e report) e li salva in
// /var/www/archivio-protetto/, la cartella servita da nginx con password.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORTA = 8095;
const CARTELLA = "/var/www/archivio-protetto";
const MAX_BYTE = 40 * 1024 * 1024;

let CHIAVE = "";
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
  CHIAVE = cfg.chiaveCaricamento || "";
} catch (e) {
  console.error("config.json non leggibile:", e.message);
}

function json(res, codice, obj) {
  const corpo = JSON.stringify(obj);
  res.writeHead(codice, { "Content-Type": "application/json; charset=utf-8" });
  res.end(corpo);
}

function nomeValido(nome) {
  if (typeof nome !== "string" || !nome) return false;
  if (nome.includes("/") || nome.includes("\\") || nome.includes("..")) return false;
  if (!/^[A-Za-z0-9À-ÿ ._-]+\.pdf$/i.test(nome)) return false;
  return true;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/salute") {
    return json(res, 200, { ok: true, servizio: "archivio" });
  }

  if (req.headers["x-chiave"] !== CHIAVE || !CHIAVE) {
    return json(res, 401, { ok: false, errore: "chiave non valida" });
  }

  if (req.method === "GET" && url.pathname === "/elenco") {
    const files = fs.readdirSync(CARTELLA)
      .filter((f) => f.toLowerCase().endsWith(".pdf"))
      .map((f) => ({ nome: f, byte: fs.statSync(path.join(CARTELLA, f)).size }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    return json(res, 200, { ok: true, files });
  }

  if (req.method === "POST" && url.pathname === "/carica") {
    const pezzi = [];
    let totale = 0;
    req.on("data", (c) => {
      totale += c.length;
      if (totale > MAX_BYTE * 1.4) { req.destroy(); }
      else pezzi.push(c);
    });
    req.on("end", () => {
      try {
        const body = JSON.parse(Buffer.concat(pezzi).toString("utf8"));
        if (!nomeValido(body.nome)) return json(res, 400, { ok: false, errore: "nome file non valido" });
        const dati = Buffer.from(body.dati || "", "base64");
        if (!dati.length || dati.length > MAX_BYTE) return json(res, 400, { ok: false, errore: "contenuto non valido" });
        if (dati.slice(0, 4).toString("latin1") !== "%PDF") return json(res, 400, { ok: false, errore: "il file non e un PDF" });
        fs.mkdirSync(CARTELLA, { recursive: true });
        fs.writeFileSync(path.join(CARTELLA, body.nome), dati);
        console.log("caricato:", body.nome, dati.length, "byte");
        return json(res, 200, { ok: true, nome: body.nome, byte: dati.length });
      } catch (e) {
        return json(res, 400, { ok: false, errore: e.message });
      }
    });
    return;
  }

  return json(res, 404, { ok: false, errore: "rotta non trovata" });
});

server.listen(PORTA, "127.0.0.1", () => {
  console.log("archivio-server in ascolto sulla porta", PORTA);
});
