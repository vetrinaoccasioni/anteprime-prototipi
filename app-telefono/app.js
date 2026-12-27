/* App Telefono di Bisesi Gianluca — client.
   Chiamate WebRTC app<->app con segnalazione sul nostro server e
   registrazione (audio misto via Web Audio API) caricata a pezzi sul server. */
"use strict";

const API = localStorage.getItem("tel-api") ||
  "https://anteprime.gianlucabisesisocialmediamanager.space/api-telefono";
const $ = (id) => document.getElementById(id);

let token = localStorage.getItem("tel-sessione") || "";
let profilo = null;
let ws = null;
let chiamata = null; // {id, altroId, altroNome, pc, localStream, remoteStream, recorder, ctxAudio, inizio, timer, secondi, latoIgnorato, codaUpload, candidatiInAttesa}

if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
  document.body.classList.add("tel-dentro");
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// ---------- API ----------
async function api(metodo, percorso, corpo, extra) {
  const opzioni = { method: metodo, headers: {} };
  if (token) opzioni.headers["Authorization"] = "Bearer " + token;
  if (corpo !== undefined) {
    opzioni.headers["Content-Type"] = "application/json";
    opzioni.body = JSON.stringify(corpo);
  }
  if (extra) Object.assign(opzioni, extra);
  const r = await fetch(API + percorso, opzioni);
  let dati = {};
  try { dati = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(dati.errore || ("Errore " + r.status));
  return dati;
}

// ---------- Accesso / registrazione ----------
$("tab-accedi").onclick = () => cambiaTab(true);
$("tab-registrati").onclick = () => cambiaTab(false);
function cambiaTab(accedi) {
  $("tab-accedi").classList.toggle("attiva", accedi);
  $("tab-registrati").classList.toggle("attiva", !accedi);
  $("form-accesso").classList.toggle("nascosto", !accedi);
  $("form-registrazione").classList.toggle("nascosto", accedi);
}
$("btn-google").onclick = () => {
  alert("«Registrati con Google» è dimostrativo in questa anteprima: crea l'account con il modulo qui sopra. L'accesso Google vero arriva con la versione ufficiale.");
};
$("form-accesso").onsubmit = async (e) => {
  e.preventDefault();
  $("err-accesso").textContent = "";
  try {
    const d = await api("POST", "/accesso", { username: $("acc-utente").value.trim(), password: $("acc-password").value });
    entra(d);
  } catch (err) { $("err-accesso").textContent = err.message; }
};
$("form-registrazione").onsubmit = async (e) => {
  e.preventDefault();
  $("err-registrazione").textContent = "";
  if (!$("reg-consenso").checked) { $("err-registrazione").textContent = "Devi spuntare l'autorizzazione per registrarti."; return; }
  try {
    const d = await api("POST", "/registrazione", {
      nome: $("reg-nome").value.trim(),
      username: $("reg-username").value.trim(),
      email: $("reg-email").value.trim(),
      password: $("reg-password").value,
      consenso: true,
    });
    entra(d);
  } catch (err) { $("err-registrazione").textContent = err.message; }
};
$("btn-esci").onclick = () => {
  token = ""; profilo = null;
  localStorage.removeItem("tel-sessione");
  if (ws) { try { ws.close(); } catch (e) {} ws = null; }
  mostraAuth();
};
function entra(d) {
  token = d.token; profilo = d.profilo;
  localStorage.setItem("tel-sessione", token);
  $("sezione-auth").classList.add("nascosto");
  $("sezione-app").classList.remove("nascosto");
  $("btn-esci").classList.remove("nascosto");
  connettiWs();
  caricaRubrica();
  caricaRegistrazioni();
}
function mostraAuth() {
  $("sezione-auth").classList.remove("nascosto");
  $("sezione-app").classList.add("nascosto");
  $("btn-esci").classList.add("nascosto");
}

// ---------- Rubrica ----------
async function caricaRubrica() {
  if (!token) return;
  try {
    const d = await api("GET", "/rubrica");
    const ul = $("rubrica");
    ul.innerHTML = "";
    $("rubrica-vuota").classList.toggle("nascosto", d.utenti.length > 0);
    for (const u of d.utenti) {
      const li = document.createElement("li");
      const pallino = document.createElement("span");
      pallino.className = "pallino" + (u.online ? " on" : "");
      const chi = document.createElement("div");
      chi.className = "chi";
      chi.innerHTML = '<div class="nome"></div><div class="user"></div>';
      chi.querySelector(".nome").textContent = u.nome;
      chi.querySelector(".user").textContent = "@" + u.username + (u.online ? " · online" : " · offline");
      const btn = document.createElement("button");
      btn.className = "btn-chiama";
      btn.type = "button";
      btn.textContent = "📞 Chiama";
      btn.disabled = !u.online || !!chiamata;
      btn.onclick = () => avviaChiamata(u);
      li.append(pallino, chi, btn);
      ul.appendChild(li);
    }
  } catch (e) { /* giro successivo */ }
}
setInterval(() => { if (token && !chiamata) caricaRubrica(); }, 15000);

// ---------- Registrazioni ----------
async function caricaRegistrazioni() {
  if (!token) return;
  try {
    const d = await api("GET", "/registrazioni");
    const ul = $("registrazioni");
    ul.innerHTML = "";
    $("registrazioni-vuote").classList.toggle("nascosto", d.registrazioni.length > 0);
    for (const r of d.registrazioni) {
      const li = document.createElement("li");
      const quando = new Date(r.inizio).toLocaleString("it-IT");
      const durata = String(Math.floor(r.durataSec / 60)).padStart(2, "0") + ":" + String(r.durataSec % 60).padStart(2, "0");
      const meta = document.createElement("div");
      meta.className = "meta";
      meta.innerHTML = "<b></b> · " + quando + " · durata " + durata + (r.direzione === "uscita" ? " · chiamata in uscita" : " · chiamata in entrata");
      meta.querySelector("b").textContent = r.conNome;
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "none";
      const a = document.createElement("a");
      a.className = "scarica";
      a.textContent = "⬇️ Scarica il file";
      a.href = "#";
      let urlOggetto = null;
      const caricaFile = async () => {
        if (urlOggetto) return urlOggetto;
        const resp = await fetch(API + "/registrazioni/" + r.id + "/file", { headers: { Authorization: "Bearer " + token } });
        if (!resp.ok) throw new Error("file non disponibile");
        urlOggetto = URL.createObjectURL(await resp.blob());
        return urlOggetto;
      };
      audio.addEventListener("play", async () => {
        if (!audio.src) { try { audio.src = await caricaFile(); audio.play(); } catch (e) {} }
      }, { once: false });
      a.onclick = async (ev) => {
        ev.preventDefault();
        try {
          const u = await caricaFile();
          const link = document.createElement("a");
          link.href = u; link.download = "registrazione-" + r.id + ".webm"; link.click();
        } catch (e) {}
      };
      li.append(meta, audio, a);
      ul.appendChild(li);
    }
  } catch (e) { /* giro successivo */ }
}

// ---------- WebSocket di segnalazione ----------
function connettiWs() {
  if (ws) { try { ws.close(); } catch (e) {} }
  const url = API.replace(/^http/, "ws") + "/ws?token=" + encodeURIComponent(token);
  ws = new WebSocket(url);
  ws.onmessage = (ev) => {
    let m;
    try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.tipo === "presenza") { caricaRubrica(); return; }
    if (m.tipo === "chiamata-in-arrivo") { chiamataInArrivo(m); return; }
    if (!chiamata) return;
    if (m.tipo === "chiamata-in-corso") {
      chiamata.id = m.chiamataId;
      for (const c of chiamata.candidatiInAttesa) inviaSegnale({ tipo: "chiamata-candidato", chiamataId: chiamata.id, candidato: c });
      chiamata.candidatiInAttesa = [];
      return;
    }
    if (m.chiamataId && chiamata.id && m.chiamataId !== chiamata.id) return;
    if (m.tipo === "chiamata-risposta") {
      chiamata.pc.setRemoteDescription(m.sdp).catch(() => {});
    } else if (m.tipo === "chiamata-candidato") {
      if (m.candidato) chiamata.pc.addIceCandidate(m.candidato).catch(() => {});
    } else if (m.tipo === "chiamata-rifiuta") {
      alert("Chiamata rifiutata.");
      fineChiamata(false);
    } else if (m.tipo === "chiamata-chiudi") {
      fineChiamata(false);
    } else if (m.tipo === "chiamata-occupato") {
      alert("L'utente è già in un'altra chiamata.");
      fineChiamata(false);
    } else if (m.tipo === "chiamata-non-raggiungibile") {
      alert("L'utente non è raggiungibile in questo momento.");
      fineChiamata(false);
    }
  };
  ws.onclose = () => {
    if (token && profilo) setTimeout(() => { if (token) connettiWs(); }, 4000);
  };
}
function inviaSegnale(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

// ---------- Chiamate ----------
function nuovaConnessione() {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
  pc.onicecandidate = (e) => {
    if (!e.candidate || !chiamata) return;
    if (chiamata.id) inviaSegnale({ tipo: "chiamata-candidato", chiamataId: chiamata.id, candidato: e.candidate.toJSON() });
    else chiamata.candidatiInAttesa.push(e.candidate.toJSON());
  };
  pc.ontrack = (e) => {
    if (!chiamata) return;
    chiamata.remoteStream = e.streams[0];
    $("audio-remoto").srcObject = e.streams[0];
  };
  pc.onconnectionstatechange = () => {
    if (!chiamata) return;
    if (pc.connectionState === "connected") chiamataConnessa();
    if (pc.connectionState === "failed" || pc.connectionState === "disconnected") fineChiamata(false);
  };
  return pc;
}

async function avviaChiamata(u) {
  if (chiamata) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { alert("Per telefonare devi consentire l'uso del microfono."); return; }
  chiamata = baseChiamata(u.id, u.nome);
  chiamata.localStream = stream;
  chiamata.pc = nuovaConnessione();
  stream.getTracks().forEach((t) => chiamata.pc.addTrack(t, stream));
  mostraCorso(u.nome, "Chiamata in corso…");
  const offerta = await chiamata.pc.createOffer();
  await chiamata.pc.setLocalDescription(offerta);
  inviaSegnale({ tipo: "chiamata-offerta", a: u.id, sdp: chiamata.pc.localDescription });
}

function chiamataInArrivo(m) {
  if (chiamata) { inviaSegnale({ tipo: "chiamata-rifiuta", chiamataId: m.chiamataId }); return; }
  chiamata = baseChiamata(m.da, m.daNome || "Utente");
  chiamata.id = m.chiamataId;
  chiamata.offerta = m.sdp;
  $("arrivo-nome").textContent = "📞 " + chiamata.altroNome + " ti sta chiamando";
  $("chiamata-arrivo").classList.remove("nascosto");
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
}
$("btn-rifiuta").onclick = () => {
  if (!chiamata) return;
  inviaSegnale({ tipo: "chiamata-rifiuta", chiamataId: chiamata.id });
  fineChiamata(false);
};
$("btn-accetta").onclick = async () => {
  if (!chiamata) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { alert("Per rispondere devi consentire l'uso del microfono."); inviaSegnale({ tipo: "chiamata-rifiuta", chiamataId: chiamata.id }); fineChiamata(false); return; }
  chiamata.localStream = stream;
  chiamata.pc = nuovaConnessione();
  stream.getTracks().forEach((t) => chiamata.pc.addTrack(t, stream));
  await chiamata.pc.setRemoteDescription(chiamata.offerta);
  const risposta = await chiamata.pc.createAnswer();
  await chiamata.pc.setLocalDescription(risposta);
  $("chiamata-arrivo").classList.add("nascosto");
  mostraCorso(chiamata.altroNome, "Connessione…");
  inviaSegnale({ tipo: "chiamata-risposta", chiamataId: chiamata.id, sdp: chiamata.pc.localDescription });
};
$("btn-chiudi").onclick = () => {
  if (!chiamata) return;
  if (chiamata.id) inviaSegnale({ tipo: "chiamata-chiudi", chiamataId: chiamata.id });
  fineChiamata(true);
};
$("btn-muto").onclick = () => {
  if (!chiamata || !chiamata.localStream) return;
  const traccia = chiamata.localStream.getAudioTracks()[0];
  if (!traccia) return;
  traccia.enabled = !traccia.enabled;
  $("btn-muto").classList.toggle("attivo", !traccia.enabled);
  $("btn-muto").textContent = traccia.enabled ? "🎙️" : "🔇";
};

function baseChiamata(altroId, altroNome) {
  return { id: null, altroId, altroNome, pc: null, localStream: null, remoteStream: null,
    recorder: null, ctxAudio: null, inizio: 0, secondi: 0, timer: null,
    latoIgnorato: false, codaUpload: Promise.resolve(), candidatiInAttesa: [], connessa: false };
}
function mostraCorso(nome, stato) {
  $("corso-nome").textContent = nome;
  $("corso-stato").textContent = stato;
  $("corso-durata").textContent = "00:00";
  $("chiamata-corso").classList.remove("nascosto");
}

// A connessione stabilita: avviso di registrazione (banner, beep, voce) e
// avvio del registratore con audio misto (mio microfono + voce remota).
function chiamataConnessa() {
  if (!chiamata || chiamata.connessa) return;
  chiamata.connessa = true;
  chiamata.inizio = Date.now();
  $("corso-stato").textContent = "In chiamata";
  chiamata.timer = setInterval(() => {
    chiamata.secondi = Math.floor((Date.now() - chiamata.inizio) / 1000);
    $("corso-durata").textContent = String(Math.floor(chiamata.secondi / 60)).padStart(2, "0") + ":" + String(chiamata.secondi % 60).padStart(2, "0");
  }, 500);
  avvisoRegistrazione();
  avviaRegistrazione();
}
function avvisoRegistrazione() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.12;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.45);
    setTimeout(() => ctx.close(), 700);
  } catch (e) {}
  try {
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance("Questa chiamata viene registrata.");
      u.lang = "it-IT";
      speechSynthesis.speak(u);
    }
  } catch (e) {}
}
function avviaRegistrazione() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    chiamata.ctxAudio = ctx;
    const dest = ctx.createMediaStreamDestination();
    ctx.createMediaStreamSource(chiamata.localStream).connect(dest);
    if (chiamata.remoteStream) ctx.createMediaStreamSource(chiamata.remoteStream).connect(dest);
    const tipo = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(dest.stream, tipo ? { mimeType: tipo } : undefined);
    chiamata.recorder = rec;
    const ch = chiamata;
    rec.ondataavailable = (e) => { if (e.data && e.data.size) caricaPezzo(ch, e.data); };
    rec.start(30000); // un pezzo ogni 30 secondi
  } catch (e) { /* se la registrazione non parte, la chiamata prosegue */ }
}
function caricaPezzo(ch, blob) {
  if (!ch || !ch.id || ch.latoIgnorato) return;
  const id = ch.id;
  ch.codaUpload = ch.codaUpload.then(async () => {
    try {
      const r = await fetch(API + "/registrazioni/chunk", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "X-Chiamata-Id": id, "Content-Type": "application/octet-stream" },
        body: blob,
      });
      const d = await r.json().catch(() => ({}));
      if (d.ignorato) ch.latoIgnorato = true;
    } catch (e) { /* pezzo perso: la registrazione prosegue */ }
  });
}

async function fineChiamata(chiudiDaMe) {
  const ch = chiamata;
  chiamata = null;
  $("chiamata-arrivo").classList.add("nascosto");
  $("chiamata-corso").classList.add("nascosto");
  if (!ch) return;
  if (ch.timer) clearInterval(ch.timer);
  const durata = ch.secondi || (ch.inizio ? Math.floor((Date.now() - ch.inizio) / 1000) : 0);
  try { if (ch.recorder && ch.recorder.state !== "inactive") ch.recorder.stop(); } catch (e) {}
  // Aspetta l'ultimo pezzo e chiudi la registrazione in archivio.
  setTimeout(async () => {
    try { await ch.codaUpload; } catch (e) {}
    if (ch.id && !ch.latoIgnorato && ch.connessa) {
      try { await api("POST", "/registrazioni/fine", { chiamataId: ch.id, durataSec: durata }); } catch (e) {}
    }
    caricaRegistrazioni();
  }, 600);
  try { if (ch.pc) ch.pc.close(); } catch (e) {}
  if (ch.localStream) ch.localStream.getTracks().forEach((t) => t.stop());
  if (ch.ctxAudio) { try { ch.ctxAudio.close(); } catch (e) {} }
  $("audio-remoto").srcObject = null;
  caricaRubrica();
}

// ---------- Avvio ----------
if (token) {
  api("GET", "/profilo").then((d) => { profilo = d.profilo; entra({ token, profilo }); }).catch(() => mostraAuth());
} else {
  mostraAuth();
}
