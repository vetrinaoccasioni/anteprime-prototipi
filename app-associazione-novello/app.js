/* ============================================================
   App Associazione Beato Agostino Novello ODV — Gestionale
   Dati in localStorage (struttura pronta per futura sync server)
   ============================================================ */
'use strict';
const CHIAVE = 'novello_app_v1';

/* ---------- Sezioni e permessi ---------- */
const SEZIONI = [
  { id:'dashboard',    nome:'Dashboard',        ico:'🏠' },
  { id:'iscritti',     nome:'Iscritti',         ico:'📋' },
  { id:'volontari',    nome:'Volontari e turni',ico:'🙋' },
  { id:'eventi',       nome:'Eventi',           ico:'📅' },
  { id:'tornei',       nome:'Tornei',           ico:'🏆' },
  { id:'attivita',     nome:'Attività',         ico:'🌱' },
  { id:'banco',        nome:'Banco alimentare', ico:'🥫' },
  { id:'bacheca',      nome:'Bacheca',          ico:'📌' },
  { id:'donazioni',    nome:'Donazioni',        ico:'❤️' },
  { id:'contatti',     nome:'Contatti',         ico:'📞' },
  { id:'profilo',      nome:'Profilo',          ico:'👤' },
  { id:'impostazioni', nome:'Impostazioni',     ico:'⚙️' }
];
const RUOLI = ['presidente','segreteria','collaboratore','volontario','socio'];
const NOME_RUOLO = { presidente:'Presidente', segreteria:'Segreteria', collaboratore:'Collaboratore', volontario:'Volontario', socio:'Socio' };

function permessiDefault(){
  const tutti = SEZIONI.map(s=>s.id);
  return {
    presidente: tutti.slice(),
    segreteria: ['dashboard','iscritti','volontari','eventi','tornei','attivita','banco','bacheca','donazioni','contatti','profilo'],
    collaboratore: ['dashboard','volontari','eventi','tornei','attivita','banco','bacheca','contatti','profilo'],
    volontario: ['dashboard','volontari','eventi','attivita','bacheca','contatti','profilo'],
    socio: ['dashboard','eventi','tornei','attivita','bacheca','contatti','profilo']
  };
}

/* ---------- Dati di esempio (nomi di fantasia) ---------- */
function seed(){
  const utenti = [
    { id:'u1', nome:'Presidente Demo', email:'presidente@novello-esempio.it', password:'novello2026', ruolo:'presidente', consenso:true, verificato:true },
    { id:'u2', nome:'Segreteria Demo', email:'segreteria@novello-esempio.it', password:'novello2026', ruolo:'segreteria', consenso:true, verificato:true },
    { id:'u3', nome:'Collaboratore Demo', email:'collaboratore@novello-esempio.it', password:'novello2026', ruolo:'collaboratore', consenso:true, verificato:true },
    { id:'u4', nome:'Volontario Demo', email:'volontario@novello-esempio.it', password:'novello2026', ruolo:'volontario', consenso:true, verificato:true },
    { id:'u5', nome:'Socio Demo', email:'socio@novello-esempio.it', password:'novello2026', ruolo:'socio', consenso:true, verificato:true }
  ];
  const iscritti = [
    { id:'i1', nome:'Salvatore Greco', telefono:'333 000 1111', email:'s.greco@esempio.it', attivita:'Non più soli', tessera:'2026-001', quota:'Pagata', stato:'Attivo' },
    { id:'i2', nome:'Maria Concetta Rizzo', telefono:'333 000 2222', email:'mc.rizzo@esempio.it', attivita:'Non più soli', tessera:'2026-002', quota:'Pagata', stato:'Attivo' },
    { id:'i3', nome:'Giuseppe Marino', telefono:'333 000 3333', email:'g.marino@esempio.it', attivita:'Scuola calcio', tessera:'2026-003', quota:'Pagata', stato:'Attivo' },
    { id:'i4', nome:'Anna Vitale', telefono:'333 000 4444', email:'a.vitale@esempio.it', attivita:'Ragazzi insieme', tessera:'2026-004', quota:'Da saldare', stato:'Attivo' },
    { id:'i5', nome:'Francesco Serra', telefono:'333 000 5555', email:'f.serra@esempio.it', attivita:'Sport sociale', tessera:'2026-005', quota:'Pagata', stato:'Attivo' },
    { id:'i6', nome:'Rosalia Campo', telefono:'333 000 6666', email:'r.campo@esempio.it', attivita:'Banco alimentare', tessera:'2026-006', quota:'Esente', stato:'Attivo' }
  ];
  const volontari = [
    { id:'v1', nome:'Volontario Demo', email:'volontario@novello-esempio.it', telefono:'333 100 0001', ore:42 },
    { id:'v2', nome:'Lucia Ferraro', email:'l.ferraro@esempio.it', telefono:'333 100 0002', ore:67 },
    { id:'v3', nome:'Paolo Santoro', email:'p.santoro@esempio.it', telefono:'333 100 0003', ore:25 },
    { id:'v4', nome:'Elena Grasso', email:'e.grasso@esempio.it', telefono:'333 100 0004', ore:51 }
  ];
  const turni = [
    { id:'t1', attivita:'Banco alimentare', data:'2026-12-29', ora:'09:00 – 12:00', volontarioId:'v2', presente:true },
    { id:'t2', attivita:'Non più soli', data:'2026-12-30', ora:'15:30 – 18:30', volontarioId:'v1', presente:false },
    { id:'t3', attivita:'Ragazzi insieme', data:'2027-01-02', ora:'15:00 – 18:00', volontarioId:'v4', presente:false },
    { id:'t4', attivita:'Scuola calcio', data:'2027-01-03', ora:'16:00 – 18:00', volontarioId:'v3', presente:false }
  ];
  const eventi = [
    { id:'e1', titolo:'Pranzo di comunità di inizio anno', data:'2027-01-06', ora:'12:30', luogo:'Sede dell\u2019associazione', attivita:'Non più soli', posti:60, adesioni:['u5','u4'] },
    { id:'e2', titolo:'Torneo di beneficenza al campo Francesco Bartolone', data:'2027-01-10', ora:'10:00', luogo:'Campo da calcetto F. Bartolone', attivita:'Scuola calcio', posti:40, adesioni:['u3'] },
    { id:'e3', titolo:'Raccolta alimentare straordinaria', data:'2027-01-16', ora:'09:00', luogo:'Sede e punti raccolta del quartiere', attivita:'Banco alimentare', posti:30, adesioni:[] }
  ];
  const tornei = [
    { id:'to1', nome:'Torneo di Scopone di Natale', gioco:'Scopone', stato:'In corso',
      partecipanti:['Salvatore Greco','Maria Concetta Rizzo','Giuseppe Marino','Francesco Serra'],
      partite:[ {a:'Salvatore Greco', b:'Maria Concetta Rizzo', pa:2, pb:1}, {a:'Giuseppe Marino', b:'Francesco Serra', pa:1, pb:2} ] },
    { id:'to2', nome:'Coppa Bartolone — Calcetto', gioco:'Calcetto', stato:'Iscrizioni aperte',
      partecipanti:['Squadra Aquile','Squadra Leoni','Squadra Falchi'], partite:[] },
    { id:'to3', nome:'Torneo di Bocce del Quartiere', gioco:'Bocce', stato:'Iscrizioni aperte',
      partecipanti:['Paolo Santoro','Elena Grasso'], partite:[] }
  ];
  const attivita = [
    { id:'a1', nome:'Non più soli', area:'Anziani', desc:'Socializzazione e compagnia per gli anziani del quartiere: tornei di bocce, scopone, dame e scacchi, ballo, film, gite e laboratori creativi.', incontri:'Martedì e giovedì, 15:30 – 19:00', partecipanti:['Salvatore Greco','Maria Concetta Rizzo'] },
    { id:'a2', nome:'Ragazzi insieme', area:'Giovani', desc:'Doposcuola e aiuto compiti, computer, laboratori di musica, canto, teatro, cucina e ballo, sport: un pomeriggio pieno per i ragazzi del quartiere.', incontri:'Lunedì, mercoledì e venerdì, 15:00 – 18:30', partecipanti:['Anna Vitale'] },
    { id:'a3', nome:'Scuola calcio', area:'Sport', desc:'La scuola calcio del quartiere Beato Agostino Novello: sport, regole e amicizia per bambini e ragazzi.', incontri:'Mercoledì e sabato, 16:00 – 18:00', partecipanti:['Giuseppe Marino'] },
    { id:'a4', nome:'Banco alimentare', area:'Solidarietà', desc:'Raccolta e distribuzione di pacchi alimentari alle famiglie del quartiere che ne hanno bisogno.', incontri:'Distribuzione: sabato 9:00 – 12:30', partecipanti:['Rosalia Campo','Lucia Ferraro'] },
    { id:'a5', nome:'Sport sociale', area:'Sport', desc:'Lezioni di lotta libera e autodifesa per ragazzi e ragazze, e attività sportive aperte a tutti al campo da calcetto intitolato a Francesco Bartolone.', incontri:'Martedì e venerdì, 17:00 – 19:00', partecipanti:['Francesco Serra'] },
    { id:'a6', nome:'Memoria civile', area:'Territorio', desc:'La commemorazione del 12 novembre dei caduti di Nassirya e delle Missioni di Pace, con il monumento realizzato dai volontari nel 2009.', incontri:'Appuntamento annuale: 12 novembre', partecipanti:[] }
  ];
  const magazzino = [
    { id:'m1', prodotto:'Pasta (kg)', quantita:85 }, { id:'m2', prodotto:'Riso (kg)', quantita:40 },
    { id:'m3', prodotto:'Passata di pomodoro (bottiglie)', quantita:64 }, { id:'m4', prodotto:'Olio (litri)', quantita:22 },
    { id:'m5', prodotto:'Latte UHT (litri)', quantita:48 }, { id:'m6', prodotto:'Biscotti (confezioni)', quantita:37 }
  ];
  const consegne = [
    { id:'c1', data:'2026-12-19', famiglia:'Famiglia A (esempio)', pacchi:1, note:'Consegna mensile' },
    { id:'c2', data:'2026-12-19', famiglia:'Famiglia B (esempio)', pacchi:2, note:'Famiglia numerosa' },
    { id:'c3', data:'2026-12-22', famiglia:'Famiglia C (esempio)', pacchi:1, note:'Consegna natalizia' }
  ];
  const avvisi = [
    { id:'b1', data:'2026-12-23', autore:'Segreteria', titolo:'Buone feste dal quartiere', testo:'L\u2019associazione augura a tutti un sereno periodo di festa. La sede riapre con gli orari consueti: passate a trovarci per un saluto e un caffè.' },
    { id:'b2', data:'2026-12-20', autore:'Presidente', titolo:'Grazie ai volontari della raccolta alimentare', testo:'Un grazie di cuore a chi ha dato una mano nella raccolta alimentare: insieme abbiamo preparato i pacchi natalizi per le famiglie del quartiere.' }
  ];
  const donazioni = [
    { id:'d1', data:'2026-12-15', donatore:'Donatore esempio 1', importo:50, causale:'Donazione libera' },
    { id:'d2', data:'2026-12-21', donatore:'Azienda amica (esempio)', importo:200, causale:'Sostegno banco alimentare' }
  ];
  return { utenti, iscritti, volontari, turni, eventi, tornei, attivita, magazzino, consegne, avvisi, donazioni,
           permessi: permessiDefault(), sessione: null, contatorePacchi: 4 };
}

/* ---------- Stato ---------- */
let DB;
function salva(){ localStorage.setItem(CHIAVE, JSON.stringify(DB)); }
function carica(){
  try { const g = localStorage.getItem(CHIAVE); if (g){ DB = JSON.parse(g); return; } } catch(e){}
  DB = seed(); salva();
}
function uid(p){ return p + Date.now().toString(36) + Math.floor(Math.random()*999); }
function utenteCorrente(){ return DB.utenti.find(u=>u.id===DB.sessione) || null; }
function puo(sezione){
  const u = utenteCorrente(); if (!u) return false;
  if (u.ruolo==='presidente') return true;
  return (DB.permessi[u.ruolo]||[]).includes(sezione);
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(msg){
  const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(()=>{ t.hidden = true; }, 3200);
}
function oggi(){ return new Date().toISOString().slice(0,10); }
function dataIT(d){ if(!d) return '—'; const p = d.split('-'); return p.length===3 ? p[2]+'/'+p[1]+'/'+p[0] : d; }

/* ---------- Modale ---------- */
function apriModale(html){
  document.getElementById('modale-corpo').innerHTML = html;
  document.getElementById('modale').hidden = false;
}
function chiudiModale(){ document.getElementById('modale').hidden = true; }

/* ---------- Esportazione CSV ---------- */
function scaricaCSV(nome, righe){
  const csv = righe.map(r=>r.map(v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const blob = new Blob(['\ufeff'+csv], { type:'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function esportaIscritti(){
  const righe = [['Nome','Telefono','Email','Attività','Tessera','Quota','Stato']];
  DB.iscritti.forEach(i=>righe.push([i.nome,i.telefono,i.email,i.attivita,i.tessera,i.quota,i.stato]));
  scaricaCSV('iscritti-associazione-novello.csv', righe); toast('Elenco iscritti esportato in CSV');
}
function esportaRegistrazioni(){
  const righe = [['Nome','Email','Ruolo','Consenso ricontatti','Verificato']];
  DB.utenti.forEach(u=>righe.push([u.nome,u.email,NOME_RUOLO[u.ruolo]||u.ruolo, u.consenso?'Sì':'No', u.verificato?'Sì':'No']));
  scaricaCSV('registrazioni-app-novello.csv', righe); toast('Registro registrazioni esportato in CSV');
}

/* ---------- Accesso / registrazione ---------- */
let registrazioneInAttesa = null;
function mostraAccesso(){
  document.getElementById('vista-app').hidden = true;
  document.getElementById('vista-accesso').hidden = false;
}
function entra(u){
  DB.sessione = u.id; salva();
  document.getElementById('vista-accesso').hidden = true;
  document.getElementById('vista-app').hidden = false;
  document.getElementById('utente-nome').textContent = u.nome;
  document.getElementById('utente-ruolo').textContent = NOME_RUOLO[u.ruolo]||u.ruolo;
  document.getElementById('utente-avatar').textContent = (u.nome||'?').trim().charAt(0).toUpperCase();
  costruisciMenu(); vaiA('dashboard');
}
function initAccesso(){
  const tl = document.getElementById('tab-login'), tr = document.getElementById('tab-registrati');
  const fl = document.getElementById('form-login'), fr = document.getElementById('form-registrazione');
  tl.addEventListener('click', ()=>{ tl.classList.add('attiva'); tr.classList.remove('attiva'); fl.hidden=false; fr.hidden=true; });
  tr.addEventListener('click', ()=>{ tr.classList.add('attiva'); tl.classList.remove('attiva'); fr.hidden=false; fl.hidden=true; });

  document.querySelectorAll('.prova-grid button').forEach(b=>b.addEventListener('click', ()=>{
    document.getElementById('login-email').value = b.dataset.email;
    document.getElementById('login-password').value = 'novello2026';
    tl.click(); toast('Credenziali di prova compilate: premi «Entra nell\u2019app»');
  }));

  fl.addEventListener('submit', e=>{
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const pw = document.getElementById('login-password').value;
    const u = DB.utenti.find(x=>x.email.toLowerCase()===email && x.password===pw);
    const err = document.getElementById('login-errore');
    if (!u){ err.textContent = 'Email o password non corrette. Riprova, oppure usa un accesso di prova qui sotto.'; err.hidden=false; return; }
    err.hidden = true; entra(u);
  });

  const googleDemo = (nomeSuggerito)=>{
    const email = 'utente.google@esempio.it';
    let u = DB.utenti.find(x=>x.email===email);
    if (!u){
      u = { id:uid('u'), nome:nomeSuggerito||'Utente Google (demo)', email, password:'', ruolo:'socio', consenso:true, verificato:true };
      DB.utenti.push(u); salva();
    }
    toast('Accesso con Google (dimostrativo) completato'); entra(u);
  };
  document.getElementById('btn-google-login').addEventListener('click', ()=>googleDemo());
  document.getElementById('btn-google-reg').addEventListener('click', ()=>{
    document.getElementById('reg-nome').value = 'Utente Google (demo)';
    document.getElementById('reg-email').value = 'utente.google@esempio.it';
    toast('Dati compilati con Google (dimostrativo): scegli la password e conferma la registrazione');
    tr.click();
  });

  fr.addEventListener('submit', e=>{
    e.preventDefault();
    const err = document.getElementById('reg-errore');
    const nome = document.getElementById('reg-nome').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const pw = document.getElementById('reg-password').value;
    const ruolo = document.getElementById('reg-ruolo').value;
    const consenso = document.getElementById('reg-consenso').checked;
    if (!consenso){ err.textContent = 'Per registrarti devi spuntare l\u2019autorizzazione ai ricontatti.'; err.hidden=false; return; }
    if (DB.utenti.some(x=>x.email.toLowerCase()===email)){ err.textContent = 'Esiste già un account con questa email: usa «Accedi».'; err.hidden=false; return; }
    err.hidden = true;
    registrazioneInAttesa = { id:uid('u'), nome, email, password:pw, ruolo, consenso:true, verificato:false, codice:String(Math.floor(100000+Math.random()*900000)) };
    document.getElementById('otp-codice').textContent = registrazioneInAttesa.codice;
    document.getElementById('otp-box').hidden = false;
    toast('Codice di verifica generato (demo): inseriscilo per attivare l\u2019account');
  });

  document.getElementById('btn-otp').addEventListener('click', ()=>{
    const err = document.getElementById('otp-errore');
    const val = document.getElementById('otp-input').value.trim();
    if (!registrazioneInAttesa) return;
    if (val !== registrazioneInAttesa.codice){ err.textContent = 'Codice non corretto: controlla e riprova.'; err.hidden=false; return; }
    err.hidden = true;
    const nuovo = Object.assign({}, registrazioneInAttesa); delete nuovo.codice; nuovo.verificato = true;
    DB.utenti.push(nuovo); salva(); registrazioneInAttesa = null;
    toast('Account verificato e attivo: benvenuto/a in associazione!');
    entra(nuovo);
  });

  document.getElementById('btn-esci').addEventListener('click', ()=>{
    DB.sessione = null; salva(); mostraAccesso(); toast('Sei uscito dall\u2019app. A presto!');
  });
  document.getElementById('modale-x').addEventListener('click', chiudiModale);
  document.getElementById('modale').addEventListener('click', e=>{ if (e.target.id==='modale') chiudiModale(); });
}

/* ---------- Navigazione ---------- */
let vistaCorrente = 'dashboard';
function costruisciMenu(){
  const visibili = SEZIONI.filter(s=>puo(s.id));
  document.getElementById('menu-laterale').innerHTML = visibili.map(s=>
    '<button type="button" data-vista="'+s.id+'" class="'+(s.id===vistaCorrente?'attiva':'')+'">'+s.ico+' '+s.nome+'</button>').join('');
  const principali = ['dashboard','iscritti','eventi','tornei','bacheca'];
  const basse = visibili.filter(s=>principali.includes(s.id));
  const altre = visibili.filter(s=>!principali.includes(s.id));
  let html = basse.map(s=>'<button type="button" data-vista="'+s.id+'" class="'+(s.id===vistaCorrente?'attiva':'')+'"><span class="ico">'+s.ico+'</span>'+s.nome.split(' ')[0]+'</button>').join('');
  if (altre.length) html += '<button type="button" id="btn-altre"><span class="ico">☰</span>Altro</button>';
  document.getElementById('barra-bassa').innerHTML = html;
  document.querySelectorAll('[data-vista]').forEach(b=>b.addEventListener('click', ()=>vaiA(b.dataset.vista)));
  const ba = document.getElementById('btn-altre');
  if (ba) ba.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:12px">Tutte le sezioni</h3><div class="azioni" style="flex-direction:column;align-items:stretch">'
      + visibili.map(s=>'<button class="btn btn-secondario" type="button" data-vista="'+s.id+'">'+s.ico+' '+s.nome+'</button>').join('') + '</div>');
    document.querySelectorAll('#modale-corpo [data-vista]').forEach(b=>b.addEventListener('click', ()=>{ chiudiModale(); vaiA(b.dataset.vista); }));
  });
}
function vaiA(id){
  if (!puo(id)) id = 'dashboard';
  vistaCorrente = id;
  const sez = SEZIONI.find(s=>s.id===id);
  document.getElementById('titolo-vista').textContent = sez ? sez.nome : '';
  document.querySelectorAll('#menu-laterale button').forEach(b=>b.classList.toggle('attiva', b.dataset.vista===id));
  document.querySelectorAll('#barra-bassa button[data-vista]').forEach(b=>b.classList.toggle('attiva', b.dataset.vista===id));
  const c = document.getElementById('contenuto');
  const viste = { dashboard:vistaDashboard, iscritti:vistaIscritti, volontari:vistaVolontari, eventi:vistaEventi,
    tornei:vistaTornei, attivita:vistaAttivita, banco:vistaBanco, bacheca:vistaBacheca,
    donazioni:vistaDonazioni, contatti:vistaContatti, profilo:vistaProfilo, impostazioni:vistaImpostazioni };
  c.innerHTML = ''; (viste[id]||vistaDashboard)(c);
  window.scrollTo(0,0);
}

/* ---------- Viste ---------- */
function kpi(num, etichetta){ return '<div class="kpi"><div class="num">'+num+'</div><div class="etichetta">'+etichetta+'</div></div>'; }

function vistaDashboard(c){
  const u = utenteCorrente();
  const pacchi = DB.consegne.reduce((s,x)=>s+(+x.pacchi||0),0);
  const partecipantiTornei = DB.tornei.reduce((s,t)=>s+t.partecipanti.length,0);
  const prossimi = DB.eventi.slice().sort((a,b)=>a.data<b.data?-1:1).slice(0,3);
  let html = '<div class="griglia-kpi">'
    + kpi(DB.iscritti.length, 'Iscritti in anagrafica')
    + kpi(DB.volontari.length, 'Volontari attivi')
    + kpi(DB.eventi.length, 'Eventi in programma')
    + kpi(partecipantiTornei, 'Partecipanti ai tornei')
    + kpi(pacchi, 'Pacchi alimentari consegnati')
    + '</div>';
  html += '<div class="pannello"><div class="pannello-head"><h3>📅 Prossimi eventi</h3>'
    + (puo('eventi') ? '<button class="btn btn-piccolo" type="button" data-vai="eventi">Vai agli eventi</button>' : '') + '</div>'
    + (prossimi.length ? prossimi.map(e=>'<p style="margin-bottom:8px"><strong>'+esc(e.titolo)+'</strong><br><span class="meta">'+dataIT(e.data)+' · ore '+esc(e.ora)+' · '+esc(e.luogo)+' · '+e.adesioni.length+' adesioni</span></p>').join('') : '<p class="vuoto">Nessun evento in programma.</p>')
    + '</div>';
  html += '<div class="pannello"><h3>📌 Ultimi avvisi</h3>'
    + DB.avvisi.slice(0,3).map(a=>'<div class="avviso"><strong>'+esc(a.titolo)+'</strong> <span class="meta">· '+dataIT(a.data)+' · '+esc(a.autore)+'</span><p>'+esc(a.testo)+'</p></div>').join('')
    + '</div>';
  html += '<div class="pannello"><h3>👋 Ciao, '+esc(u.nome.split(' ')[0])+'!</h3><p>Sei entrato come <strong>'+(NOME_RUOLO[u.ruolo]||u.ruolo)+'</strong>. Dal menu trovi solo le sezioni previste per il tuo ruolo: Presidente e Segreteria coordinano iscritti, eventi e banco alimentare; volontari e soci seguono turni, eventi e tornei.</p></div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-vai]').forEach(b=>b.addEventListener('click', ()=>vaiA(b.dataset.vai)));
}

/* ----- Iscritti ----- */
function vistaIscritti(c){
  const puoGestire = ['presidente','segreteria'].includes(utenteCorrente().ruolo);
  c.innerHTML = '<div class="pannello"><div class="pannello-head"><h3>📋 Anagrafica iscritti</h3><div class="azioni">'
    + '<button class="btn btn-secondario" type="button" id="btn-csv-iscritti">⬇️ Esporta CSV</button>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuovo-iscritto">➕ Nuovo iscritto</button>' : '')
    + '</div></div>'
    + '<div class="barra-ricerca"><input type="search" id="cerca-iscritti" placeholder="Cerca per nome, attività o tessera…">'
    + '<select id="filtro-attivita"><option value="">Tutte le attività</option>' + DB.attivita.map(a=>'<option>'+esc(a.nome)+'</option>').join('') + '</select></div>'
    + '<div class="tabella-wrap"><table><thead><tr><th>Nome</th><th>Contatti</th><th>Attività</th><th>Tessera</th><th>Quota</th><th>Stato</th>' + (puoGestire?'<th>Azioni</th>':'') + '</tr></thead><tbody id="corpo-iscritti"></tbody></table></div></div>';
  const disegna = ()=>{
    const q = document.getElementById('cerca-iscritti').value.toLowerCase();
    const f = document.getElementById('filtro-attivita').value;
    const righe = DB.iscritti.filter(i=>(!f || i.attivita===f) && (!q || (i.nome+' '+i.attivita+' '+i.tessera).toLowerCase().includes(q)));
    document.getElementById('corpo-iscritti').innerHTML = righe.length ? righe.map(i=>
      '<tr><td><strong>'+esc(i.nome)+'</strong></td><td>'+esc(i.telefono)+'<br><span class="meta">'+esc(i.email)+'</span></td><td>'+esc(i.attivita)+'</td><td>'+esc(i.tessera)+'</td>'
      + '<td><span class="tag '+(i.quota==='Pagata'?'verde':i.quota==='Da saldare'?'rosso':'')+'">'+esc(i.quota)+'</span></td><td>'+esc(i.stato)+'</td>'
      + (puoGestire ? '<td><button class="btn btn-piccolo btn-secondario" type="button" data-mod="'+i.id+'">Modifica</button> <button class="btn btn-piccolo btn-pericolo" type="button" data-del="'+i.id+'">Elimina</button></td>' : '')
      + '</tr>').join('') : '<tr><td colspan="7" class="vuoto">Nessun iscritto trovato.</td></tr>';
    c.querySelectorAll('[data-mod]').forEach(b=>b.addEventListener('click', ()=>formIscritto(DB.iscritti.find(x=>x.id===b.dataset.mod))));
    c.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click', ()=>{
      DB.iscritti = DB.iscritti.filter(x=>x.id!==b.dataset.del); salva(); toast('Iscritto eliminato'); vistaIscritti(c);
    }));
  };
  document.getElementById('cerca-iscritti').addEventListener('input', disegna);
  document.getElementById('filtro-attivita').addEventListener('change', disegna);
  document.getElementById('btn-csv-iscritti').addEventListener('click', esportaIscritti);
  const bn = document.getElementById('btn-nuovo-iscritto'); if (bn) bn.addEventListener('click', ()=>formIscritto(null));
  disegna();
}
function formIscritto(i){
  const nuovo = !i; i = i || { nome:'', telefono:'', email:'', attivita:DB.attivita[0].nome, tessera:'2026-', quota:'Da saldare', stato:'Attivo' };
  apriModale('<h3 style="margin-bottom:14px">'+(nuovo?'➕ Nuovo iscritto':'✏️ Modifica iscritto')+'</h3>'
    + '<form id="f-iscritto"><div class="form-grid">'
    + '<label>Nome e cognome<input id="fi-nome" required value="'+esc(i.nome)+'"></label>'
    + '<label>Telefono<input id="fi-tel" value="'+esc(i.telefono)+'"></label>'
    + '<label>Email<input id="fi-email" type="email" value="'+esc(i.email)+'"></label>'
    + '<label>Attività<select id="fi-att">'+DB.attivita.map(a=>'<option '+(a.nome===i.attivita?'selected':'')+'>'+esc(a.nome)+'</option>').join('')+'</select></label>'
    + '<label>N. tessera<input id="fi-tess" value="'+esc(i.tessera)+'"></label>'
    + '<label>Quota<select id="fi-quota">'+['Pagata','Da saldare','Esente'].map(q=>'<option '+(q===i.quota?'selected':'')+'>'+q+'</option>').join('')+'</select></label>'
    + '<label>Stato<select id="fi-stato">'+['Attivo','Sospeso'].map(q=>'<option '+(q===i.stato?'selected':'')+'>'+q+'</option>').join('')+'</select></label>'
    + '</div><button class="pulsante pulsante-pieno" type="submit">Salva</button></form>');
  document.getElementById('f-iscritto').addEventListener('submit', e=>{
    e.preventDefault();
    const dati = { nome:document.getElementById('fi-nome').value.trim(), telefono:document.getElementById('fi-tel').value.trim(),
      email:document.getElementById('fi-email').value.trim(), attivita:document.getElementById('fi-att').value,
      tessera:document.getElementById('fi-tess').value.trim(), quota:document.getElementById('fi-quota').value, stato:document.getElementById('fi-stato').value };
    if (nuovo) DB.iscritti.push(Object.assign({ id:uid('i') }, dati)); else Object.assign(i, dati);
    salva(); chiudiModale(); toast('Iscritto salvato'); vaiA('iscritti');
  });
}

/* ----- Volontari e turni ----- */
function vistaVolontari(c){
  const u = utenteCorrente();
  const puoGestire = ['presidente','segreteria','collaboratore'].includes(u.ruolo);
  const mioId = DB.volontari.find(v=>v.email.toLowerCase()===u.email.toLowerCase());
  let turni = DB.turni.slice().sort((a,b)=>a.data<b.data?-1:1);
  if (u.ruolo==='volontario' && mioId) turni = turni.filter(t=>t.volontarioId===mioId.id);
  let html = '<div class="pannello"><div class="pannello-head"><h3>🙋 Volontari</h3>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuovo-vol">➕ Nuovo volontario</button>' : '') + '</div>'
    + '<div class="tabella-wrap"><table><thead><tr><th>Nome</th><th>Contatti</th><th>Ore di volontariato</th></tr></thead><tbody>'
    + DB.volontari.map(v=>'<tr><td><strong>'+esc(v.nome)+'</strong></td><td>'+esc(v.telefono)+'<br><span class="meta">'+esc(v.email)+'</span></td><td><span class="tag">'+v.ore+' ore</span></td></tr>').join('')
    + '</tbody></table></div></div>';
  html += '<div class="pannello"><div class="pannello-head"><h3>🗓️ Turni e presenze</h3>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuovo-turno">➕ Nuovo turno</button>' : '') + '</div>'
    + (turni.length ? '<div class="tabella-wrap"><table><thead><tr><th>Data</th><th>Attività</th><th>Orario</th><th>Volontario</th><th>Presenza</th></tr></thead><tbody>'
      + turni.map(t=>{ const v = DB.volontari.find(x=>x.id===t.volontarioId);
          return '<tr><td>'+dataIT(t.data)+'</td><td>'+esc(t.attivita)+'</td><td>'+esc(t.ora)+'</td><td>'+esc(v?v.nome:'—')+'</td>'
          + '<td>'+(puoGestire || (mioId && t.volontarioId===mioId.id)
              ? '<label class="check-presenza"><input type="checkbox" data-presenza="'+t.id+'" '+(t.presente?'checked':'')+'> Presente</label>'
              : (t.presente ? '<span class="tag verde">Presente</span>' : '<span class="tag">Da confermare</span>'))+'</td></tr>'; }).join('')
      + '</tbody></table></div>' : '<p class="vuoto">Nessun turno da mostrare.</p>')
    + '<p class="meta" style="margin-top:8px">Spuntando «Presente» si aggiungono 3 ore al monte ore del volontario.</p></div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-presenza]').forEach(ch=>ch.addEventListener('change', ()=>{
    const t = DB.turni.find(x=>x.id===ch.dataset.presenza); if (!t) return;
    const v = DB.volontari.find(x=>x.id===t.volontarioId);
    if (ch.checked && !t.presente){ t.presente = true; if (v) v.ore = (+v.ore||0)+3; }
    if (!ch.checked && t.presente){ t.presente = false; if (v) v.ore = Math.max(0,(+v.ore||0)-3); }
    salva(); toast('Presenza aggiornata'); vistaVolontari(c);
  }));
  const nv = document.getElementById('btn-nuovo-vol');
  if (nv) nv.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">➕ Nuovo volontario</h3><form id="f-vol">'
      + '<label>Nome e cognome<input id="fv-nome" required></label><label>Telefono<input id="fv-tel"></label><label>Email<input id="fv-email" type="email"></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Salva volontario</button></form>');
    document.getElementById('f-vol').addEventListener('submit', e=>{ e.preventDefault();
      DB.volontari.push({ id:uid('v'), nome:document.getElementById('fv-nome').value.trim(), telefono:document.getElementById('fv-tel').value.trim(), email:document.getElementById('fv-email').value.trim(), ore:0 });
      salva(); chiudiModale(); toast('Volontario aggiunto'); vaiA('volontari'); });
  });
  const nt = document.getElementById('btn-nuovo-turno');
  if (nt) nt.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">➕ Nuovo turno</h3><form id="f-turno">'
      + '<label>Attività<select id="ft-att">'+DB.attivita.map(a=>'<option>'+esc(a.nome)+'</option>').join('')+'</select></label>'
      + '<label>Data<input id="ft-data" type="date" required value="'+oggi()+'"></label>'
      + '<label>Orario<input id="ft-ora" value="15:30 – 18:30"></label>'
      + '<label>Volontario<select id="ft-vol">'+DB.volontari.map(v=>'<option value="'+v.id+'">'+esc(v.nome)+'</option>').join('')+'</select></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Salva turno</button></form>');
    document.getElementById('f-turno').addEventListener('submit', e=>{ e.preventDefault();
      DB.turni.push({ id:uid('t'), attivita:document.getElementById('ft-att').value, data:document.getElementById('ft-data').value, ora:document.getElementById('ft-ora').value, volontarioId:document.getElementById('ft-vol').value, presente:false });
      salva(); chiudiModale(); toast('Turno creato'); vaiA('volontari'); });
  });
}

/* ----- Eventi ----- */
function vistaEventi(c){
  const u = utenteCorrente();
  const puoCreare = ['presidente','segreteria'].includes(u.ruolo);
  let html = '<div class="pannello"><div class="pannello-head"><h3>📅 Eventi dell\u2019associazione</h3>'
    + (puoCreare ? '<button class="btn" type="button" id="btn-nuovo-evento">➕ Crea evento</button>' : '') + '</div>'
    + '<div class="griglia-carte">'
    + DB.eventi.slice().sort((a,b)=>a.data<b.data?-1:1).map(e=>{
        const aderito = e.adesioni.includes(u.id);
        const pieni = e.posti>0 && e.adesioni.length>=e.posti;
        return '<article class="carta-evento"><h4>'+esc(e.titolo)+'</h4>'
          + '<p class="meta">📅 '+dataIT(e.data)+' · ore '+esc(e.ora)+'<br>📍 '+esc(e.luogo)+'<br>🌱 '+esc(e.attivita)+'</p>'
          + '<p style="margin:8px 0"><span class="tag">'+e.adesioni.length+' / '+(e.posti||'∞')+' partecipanti</span></p>'
          + (aderito ? '<button class="btn btn-piccolo btn-pericolo" type="button" data-togli="'+e.id+'">Annulla adesione</button>'
                     : '<button class="btn btn-piccolo" type="button" data-aderisci="'+e.id+'" '+(pieni?'disabled style="opacity:.5"':'')+'>'+(pieni?'Posti esauriti':'Aderisco')+'</button>')
          + (puoCreare ? ' <button class="btn btn-piccolo btn-secondario" type="button" data-partecipanti="'+e.id+'">Partecipanti</button> <button class="btn btn-piccolo btn-pericolo" type="button" data-del-evento="'+e.id+'">Elimina</button>' : '')
          + '</article>';
      }).join('')
    + '</div></div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-aderisci]').forEach(b=>b.addEventListener('click', ()=>{
    const e = DB.eventi.find(x=>x.id===b.dataset.aderisci); if (e && !e.adesioni.includes(u.id)){ e.adesioni.push(u.id); salva(); toast('Adesione registrata: ci vediamo all\u2019evento!'); vistaEventi(c); }
  }));
  c.querySelectorAll('[data-togli]').forEach(b=>b.addEventListener('click', ()=>{
    const e = DB.eventi.find(x=>x.id===b.dataset.togli); if (e){ e.adesioni = e.adesioni.filter(x=>x!==u.id); salva(); toast('Adesione annullata'); vistaEventi(c); }
  }));
  c.querySelectorAll('[data-del-evento]').forEach(b=>b.addEventListener('click', ()=>{
    DB.eventi = DB.eventi.filter(x=>x.id!==b.dataset.delEvento); salva(); toast('Evento eliminato'); vistaEventi(c);
  }));
  c.querySelectorAll('[data-partecipanti]').forEach(b=>b.addEventListener('click', ()=>{
    const e = DB.eventi.find(x=>x.id===b.dataset.partecipanti); if (!e) return;
    const nomi = e.adesioni.map(id=>{ const p = DB.utenti.find(x=>x.id===id); return p ? p.nome+' ('+(NOME_RUOLO[p.ruolo]||p.ruolo)+')' : 'Utente rimosso'; });
    apriModale('<h3 style="margin-bottom:10px">👥 Partecipanti</h3><p><strong>'+esc(e.titolo)+'</strong></p>'
      + (nomi.length ? '<ul style="margin:12px 0 0 18px">'+nomi.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>' : '<p class="vuoto">Ancora nessuna adesione.</p>'));
  }));
  const ne = document.getElementById('btn-nuovo-evento');
  if (ne) ne.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">➕ Crea evento</h3><form id="f-evento">'
      + '<label>Titolo<input id="fe-titolo" required></label><div class="form-grid">'
      + '<label>Data<input id="fe-data" type="date" required value="'+oggi()+'"></label><label>Ora<input id="fe-ora" value="15:30"></label></div>'
      + '<label>Luogo<input id="fe-luogo" value="Sede dell\u2019associazione"></label>'
      + '<label>Attività<select id="fe-att">'+DB.attivita.map(a=>'<option>'+esc(a.nome)+'</option>').join('')+'</select></label>'
      + '<label>Posti disponibili<input id="fe-posti" type="number" min="0" value="30"></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Crea evento</button></form>');
    document.getElementById('f-evento').addEventListener('submit', e=>{ e.preventDefault();
      DB.eventi.push({ id:uid('e'), titolo:document.getElementById('fe-titolo').value.trim(), data:document.getElementById('fe-data').value,
        ora:document.getElementById('fe-ora').value, luogo:document.getElementById('fe-luogo').value.trim(), attivita:document.getElementById('fe-att').value,
        posti:+document.getElementById('fe-posti').value||0, adesioni:[] });
      salva(); chiudiModale(); toast('Evento creato'); vaiA('eventi'); });
  });
}

/* ----- Tornei ----- */
function classifica(t){
  const punti = {};
  t.partecipanti.forEach(p=>punti[p] = { nome:p, punti:0, vinte:0, giocate:0 });
  t.partite.forEach(m=>{
    if (!punti[m.a]) punti[m.a] = { nome:m.a, punti:0, vinte:0, giocate:0 };
    if (!punti[m.b]) punti[m.b] = { nome:m.b, punti:0, vinte:0, giocate:0 };
    punti[m.a].giocate++; punti[m.b].giocate++;
    if (m.pa>m.pb){ punti[m.a].punti+=3; punti[m.a].vinte++; }
    else if (m.pb>m.pa){ punti[m.b].punti+=3; punti[m.b].vinte++; }
    else { punti[m.a].punti+=1; punti[m.b].punti+=1; }
  });
  return Object.values(punti).sort((x,y)=> y.punti-x.punti || y.vinte-x.vinte || x.nome.localeCompare(y.nome));
}
function vistaTornei(c){
  const puoGestire = ['presidente','segreteria','collaboratore'].includes(utenteCorrente().ruolo);
  let html = '<div class="pannello"><div class="pannello-head"><h3>🏆 Tornei</h3>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuovo-torneo">➕ Crea torneo</button>' : '') + '</div>'
    + DB.tornei.map(t=>{
        const cl = classifica(t);
        return '<div class="carta-progetto" style="margin-bottom:14px"><div class="pannello-head"><h4>'+esc(t.nome)+'</h4><span class="tag">'+esc(t.gioco)+' · '+esc(t.stato)+'</span></div>'
        + '<p class="meta">Partecipanti: '+t.partecipanti.map(esc).join(', ')+'</p>'
        + '<div class="azioni" style="margin:10px 0">'
        + '<button class="btn btn-piccolo" type="button" data-iscrivi="'+t.id+'">Iscrivimi</button>'
        + (puoGestire ? '<button class="btn btn-piccolo btn-secondario" type="button" data-partecipante="'+t.id+'">➕ Partecipante/squadra</button>'
          + '<button class="btn btn-piccolo btn-secondario" type="button" data-partita="'+t.id+'">➕ Risultato partita</button>'
          + '<button class="btn btn-piccolo btn-pericolo" type="button" data-del-torneo="'+t.id+'">Elimina</button>' : '')
        + '</div>'
        + (t.partite.length ? '<p class="meta" style="margin-bottom:8px">Ultime partite: '+t.partite.slice(-3).map(m=>esc(m.a)+' '+m.pa+'–'+m.pb+' '+esc(m.b)).join(' · ')+'</p>' : '')
        + '<div class="tabella-wrap"><table><thead><tr><th>#</th><th>Partecipante</th><th>Punti</th><th>Vinte</th><th>Giocate</th></tr></thead><tbody>'
        + cl.map((r,i)=>'<tr><td>'+(i+1)+'</td><td><strong>'+esc(r.nome)+'</strong></td><td>'+r.punti+'</td><td>'+r.vinte+'</td><td>'+r.giocate+'</td></tr>').join('')
        + '</tbody></table></div></div>';
      }).join('')
    + '</div>';
  c.innerHTML = html;
  const nomeUtente = utenteCorrente().nome;
  c.querySelectorAll('[data-iscrivi]').forEach(b=>b.addEventListener('click', ()=>{
    const t = DB.tornei.find(x=>x.id===b.dataset.iscrivi);
    if (t && !t.partecipanti.includes(nomeUtente)){ t.partecipanti.push(nomeUtente); salva(); toast('Iscrizione al torneo registrata'); vistaTornei(c); }
    else toast('Sei già iscritto a questo torneo');
  }));
  c.querySelectorAll('[data-partecipante]').forEach(b=>b.addEventListener('click', ()=>{
    const t = DB.tornei.find(x=>x.id===b.dataset.partecipante);
    apriModale('<h3 style="margin-bottom:14px">➕ Partecipante o squadra</h3><form id="f-part">'
      + '<label>Nome partecipante / squadra<input id="fp-nome" required></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Aggiungi a «'+esc(t.nome)+'»</button></form>');
    document.getElementById('f-part').addEventListener('submit', e=>{ e.preventDefault();
      const n = document.getElementById('fp-nome').value.trim();
      if (n && !t.partecipanti.includes(n)) t.partecipanti.push(n);
      salva(); chiudiModale(); toast('Partecipante aggiunto'); vaiA('tornei'); });
  }));
  c.querySelectorAll('[data-partita]').forEach(b=>b.addEventListener('click', ()=>{
    const t = DB.tornei.find(x=>x.id===b.dataset.partita);
    if (t.partecipanti.length<2){ toast('Servono almeno 2 partecipanti per registrare una partita'); return; }
    const opz = t.partecipanti.map(p=>'<option>'+esc(p)+'</option>').join('');
    apriModale('<h3 style="margin-bottom:14px">🏆 Risultato partita</h3><form id="f-match">'
      + '<label>Partecipante A<select id="fm-a">'+opz+'</select></label>'
      + '<label>Partecipante B<select id="fm-b">'+opz+'</select></label><div class="form-grid">'
      + '<label>Punti A<input id="fm-pa" type="number" min="0" value="0"></label><label>Punti B<input id="fm-pb" type="number" min="0" value="0"></label></div>'
      + '<button class="pulsante pulsante-pieno" type="submit">Salva risultato</button></form>');
    document.getElementById('f-match').addEventListener('submit', e=>{ e.preventDefault();
      const a = document.getElementById('fm-a').value, b2 = document.getElementById('fm-b').value;
      if (a===b2){ toast('Scegli due partecipanti diversi'); return; }
      t.partite.push({ a, b:b2, pa:+document.getElementById('fm-pa').value||0, pb:+document.getElementById('fm-pb').value||0 });
      if (t.stato==='Iscrizioni aperte') t.stato='In corso';
      salva(); chiudiModale(); toast('Risultato salvato: classifica aggiornata'); vaiA('tornei'); });
  }));
  c.querySelectorAll('[data-del-torneo]').forEach(b=>b.addEventListener('click', ()=>{
    DB.tornei = DB.tornei.filter(x=>x.id!==b.dataset.delTorneo); salva(); toast('Torneo eliminato'); vistaTornei(c);
  }));
  const nt = document.getElementById('btn-nuovo-torneo');
  if (nt) nt.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">➕ Crea torneo</h3><form id="f-torneo">'
      + '<label>Nome del torneo<input id="ftor-nome" required placeholder="Es. Torneo di Dame di primavera"></label>'
      + '<label>Gioco<select id="ftor-gioco">'+['Bocce','Scopone','Dame','Scacchi','Calcetto'].map(g=>'<option>'+g+'</option>').join('')+'</select></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Crea torneo</button></form>');
    document.getElementById('f-torneo').addEventListener('submit', e=>{ e.preventDefault();
      DB.tornei.push({ id:uid('to'), nome:document.getElementById('ftor-nome').value.trim(), gioco:document.getElementById('ftor-gioco').value, stato:'Iscrizioni aperte', partecipanti:[], partite:[] });
      salva(); chiudiModale(); toast('Torneo creato'); vaiA('tornei'); });
  });
}

/* ----- Attività / progetti ----- */
function vistaAttivita(c){
  const puoGestire = ['presidente','segreteria','collaboratore'].includes(utenteCorrente().ruolo);
  c.innerHTML = '<div class="pannello"><h3 style="margin-bottom:14px">🌱 I progetti dell\u2019associazione</h3><div class="griglia-carte">'
    + DB.attivita.map(a=>'<article class="carta-progetto"><span class="tag">'+esc(a.area)+'</span><h4 style="margin-top:8px">'+esc(a.nome)+'</h4>'
      + '<p>'+esc(a.desc)+'</p><p class="meta" style="margin-top:8px">🗓️ '+esc(a.incontri)+'</p>'
      + '<p class="meta">👥 '+a.partecipanti.length+' partecipanti registrati</p>'
      + '<div class="azioni" style="margin-top:10px"><button class="btn btn-piccolo" type="button" data-unisciti="'+a.id+'">Partecipa</button>'
      + (puoGestire ? '<button class="btn btn-piccolo btn-secondario" type="button" data-elenco="'+a.id+'">Elenco partecipanti</button>' : '') + '</div></article>').join('')
    + '</div></div>';
  const nomeUtente = utenteCorrente().nome;
  c.querySelectorAll('[data-unisciti]').forEach(b=>b.addEventListener('click', ()=>{
    const a = DB.attivita.find(x=>x.id===b.dataset.unisciti);
    if (a && !a.partecipanti.includes(nomeUtente)){ a.partecipanti.push(nomeUtente); salva(); toast('Partecipazione registrata a «'+a.nome+'»'); vistaAttivita(c); }
    else toast('Partecipi già a questa attività');
  }));
  c.querySelectorAll('[data-elenco]').forEach(b=>b.addEventListener('click', ()=>{
    const a = DB.attivita.find(x=>x.id===b.dataset.elenco);
    apriModale('<h3 style="margin-bottom:10px">👥 Partecipanti — '+esc(a.nome)+'</h3>'
      + (a.partecipanti.length ? '<ul style="margin-left:18px">'+a.partecipanti.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ul>' : '<p class="vuoto">Nessun partecipante registrato.</p>'));
  }));
}

/* ----- Banco alimentare ----- */
function vistaBanco(c){
  const puoGestire = ['presidente','segreteria','collaboratore'].includes(utenteCorrente().ruolo);
  const totPacchi = DB.consegne.reduce((s,x)=>s+(+x.pacchi||0),0);
  let html = '<div class="griglia-kpi">' + kpi(DB.magazzino.reduce((s,m)=>s+(+m.quantita||0),0), 'Prodotti in magazzino (totale)') + kpi(totPacchi, 'Pacchi consegnati') + kpi(DB.consegne.length, 'Consegne registrate') + '</div>';
  html += '<div class="pannello"><div class="pannello-head"><h3>🥫 Magazzino</h3>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuovo-prodotto">➕ Prodotto</button>' : '') + '</div>'
    + '<div class="tabella-wrap"><table><thead><tr><th>Prodotto</th><th>Quantità</th>' + (puoGestire?'<th>Aggiorna</th>':'') + '</tr></thead><tbody>'
    + DB.magazzino.map(m=>'<tr><td><strong>'+esc(m.prodotto)+'</strong></td><td>'+m.quantita+'</td>'
      + (puoGestire ? '<td><button class="btn btn-piccolo btn-secondario" type="button" data-qta="'+m.id+'" data-d="-1">−1</button> <button class="btn btn-piccolo btn-secondario" type="button" data-qta="'+m.id+'" data-d="1">+1</button> <button class="btn btn-piccolo btn-secondario" type="button" data-qta="'+m.id+'" data-d="10">+10</button></td>' : '') + '</tr>').join('')
    + '</tbody></table></div></div>';
  html += '<div class="pannello"><div class="pannello-head"><h3>📦 Consegne alle famiglie</h3>'
    + (puoGestire ? '<button class="btn" type="button" id="btn-nuova-consegna">➕ Registra consegna</button>' : '') + '</div>'
    + '<div class="tabella-wrap"><table><thead><tr><th>Data</th><th>Famiglia</th><th>Pacchi</th><th>Note</th></tr></thead><tbody>'
    + DB.consegne.slice().sort((a,b)=>a.data<b.data?1:-1).map(x=>'<tr><td>'+dataIT(x.data)+'</td><td>'+esc(x.famiglia)+'</td><td>'+x.pacchi+'</td><td>'+esc(x.note)+'</td></tr>').join('')
    + '</tbody></table></div></div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-qta]').forEach(b=>b.addEventListener('click', ()=>{
    const m = DB.magazzino.find(x=>x.id===b.dataset.qta); if (!m) return;
    m.quantita = Math.max(0, (+m.quantita||0) + (+b.dataset.d)); salva(); vistaBanco(c);
  }));
  const np = document.getElementById('btn-nuovo-prodotto');
  if (np) np.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">➕ Nuovo prodotto</h3><form id="f-prod">'
      + '<label>Prodotto (con unità)<input id="fp-prod" required placeholder="Es. Zucchero (kg)"></label>'
      + '<label>Quantità iniziale<input id="fp-qta" type="number" min="0" value="0"></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Aggiungi al magazzino</button></form>');
    document.getElementById('f-prod').addEventListener('submit', e=>{ e.preventDefault();
      DB.magazzino.push({ id:uid('m'), prodotto:document.getElementById('fp-prod').value.trim(), quantita:+document.getElementById('fp-qta').value||0 });
      salva(); chiudiModale(); toast('Prodotto aggiunto'); vaiA('banco'); });
  });
  const nc = document.getElementById('btn-nuova-consegna');
  if (nc) nc.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">📦 Registra consegna</h3><form id="f-cons">'
      + '<label>Data<input id="fc-data" type="date" required value="'+oggi()+'"></label>'
      + '<label>Famiglia (nome in codice, es. «Famiglia D»)<input id="fc-fam" required></label>'
      + '<label>Numero pacchi<input id="fc-pacchi" type="number" min="1" value="1"></label>'
      + '<label>Note<input id="fc-note"></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Registra consegna</button></form>');
    document.getElementById('f-cons').addEventListener('submit', e=>{ e.preventDefault();
      DB.consegne.push({ id:uid('c'), data:document.getElementById('fc-data').value, famiglia:document.getElementById('fc-fam').value.trim(), pacchi:+document.getElementById('fc-pacchi').value||1, note:document.getElementById('fc-note').value.trim() });
      salva(); chiudiModale(); toast('Consegna registrata'); vaiA('banco'); });
  });
}

/* ----- Bacheca ----- */
function vistaBacheca(c){
  const puoPubblicare = ['presidente','segreteria'].includes(utenteCorrente().ruolo);
  let html = '<div class="pannello"><div class="pannello-head"><h3>📌 Bacheca dell\u2019associazione</h3>'
    + (puoPubblicare ? '<button class="btn" type="button" id="btn-nuovo-avviso">➕ Pubblica avviso</button>' : '') + '</div>'
    + DB.avvisi.slice().sort((a,b)=>a.data<b.data?1:-1).map(a=>'<div class="avviso"><strong>'+esc(a.titolo)+'</strong> <span class="meta">· '+dataIT(a.data)+' · '+esc(a.autore)+'</span><p>'+esc(a.testo)+'</p>'
      + (puoPubblicare ? '<p style="margin-top:6px"><button class="btn btn-piccolo btn-pericolo" type="button" data-del-avviso="'+a.id+'">Elimina avviso</button></p>' : '') + '</div>').join('')
    + '</div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-del-avviso]').forEach(b=>b.addEventListener('click', ()=>{
    DB.avvisi = DB.avvisi.filter(x=>x.id!==b.dataset.delAvviso); salva(); toast('Avviso eliminato'); vistaBacheca(c);
  }));
  const na = document.getElementById('btn-nuovo-avviso');
  if (na) na.addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">📌 Nuovo avviso</h3><form id="f-avviso">'
      + '<label>Titolo<input id="fa-titolo" required></label><label>Testo<textarea id="fa-testo" rows="4" required></textarea></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Pubblica in bacheca</button></form>');
    document.getElementById('f-avviso').addEventListener('submit', e=>{ e.preventDefault();
      DB.avvisi.unshift({ id:uid('b'), data:oggi(), autore:NOME_RUOLO[utenteCorrente().ruolo], titolo:document.getElementById('fa-titolo').value.trim(), testo:document.getElementById('fa-testo').value.trim() });
      salva(); chiudiModale(); toast('Avviso pubblicato'); vaiA('bacheca'); });
  });
}

/* ----- Donazioni / Sostienici ----- */
function vistaDonazioni(c){
  const totale = DB.donazioni.reduce((s,d)=>s+(+d.importo||0),0);
  let html = '<div class="box-5x1000"><h3>🎁 Sostienici con il 5x1000</h3>'
    + '<p>Nella dichiarazione dei redditi, firma nel riquadro del volontariato e indica il codice fiscale dell\u2019associazione:</p>'
    + '<p class="cf">96014640823</p><p class="meta">Associazione Beato Agostino Novello ODV — iscritta RUNTS rep. 26376. Il 5x1000 non costa nulla al contribuente.</p></div>';
  html += '<div class="pannello"><div class="pannello-head"><h3>❤️ Donazioni registrate — totale € '+totale.toFixed(2).replace('.',',')+'</h3>'
    + '<button class="btn" type="button" id="btn-nuova-donazione">➕ Registra donazione</button></div>'
    + '<div class="tabella-wrap"><table><thead><tr><th>Data</th><th>Donatore</th><th>Importo</th><th>Causale</th></tr></thead><tbody>'
    + DB.donazioni.slice().sort((a,b)=>a.data<b.data?1:-1).map(d=>'<tr><td>'+dataIT(d.data)+'</td><td>'+esc(d.donatore)+'</td><td><strong>€ '+(+d.importo).toFixed(2).replace('.',',')+'</strong></td><td>'+esc(d.causale)+'</td></tr>').join('')
    + '</tbody></table></div></div>';
  c.innerHTML = html;
  document.getElementById('btn-nuova-donazione').addEventListener('click', ()=>{
    apriModale('<h3 style="margin-bottom:14px">❤️ Registra donazione</h3><form id="f-don">'
      + '<label>Data<input id="fd-data" type="date" required value="'+oggi()+'"></label>'
      + '<label>Donatore<input id="fd-don" required></label>'
      + '<label>Importo (€)<input id="fd-imp" type="number" min="0" step="0.01" required></label>'
      + '<label>Causale<input id="fd-cau" value="Donazione libera"></label>'
      + '<button class="pulsante pulsante-pieno" type="submit">Registra</button></form>');
    document.getElementById('f-don').addEventListener('submit', e=>{ e.preventDefault();
      DB.donazioni.push({ id:uid('d'), data:document.getElementById('fd-data').value, donatore:document.getElementById('fd-don').value.trim(), importo:+document.getElementById('fd-imp').value||0, causale:document.getElementById('fd-cau').value.trim() });
      salva(); chiudiModale(); toast('Donazione registrata: grazie!'); vaiA('donazioni'); });
  });
}

/* ----- Contatti ----- */
function vistaContatti(c){
  c.innerHTML = '<div class="griglia-carte">'
    + '<article class="carta-progetto"><h4>📍 La sede</h4><p>Associazione Beato Agostino Novello ODV<br>via Beato Agostino Novello<br>90018 Termini Imerese (PA)</p>'
    + '<p class="meta" style="margin-top:8px">Alcune attività si svolgono anche nei locali della Parrocchia San Nicola di Bari, in piazza Duomo.</p></article>'
    + '<article class="carta-progetto"><h4>📞 Contatti diretti</h4><p style="display:grid;gap:10px;margin-top:6px">'
    + '<a class="pulsante pulsante-pieno" href="tel:+393760461006">📞 Chiama l\u2019associazione</a>'
    + '<a class="pulsante pulsante-pieno" style="background:linear-gradient(135deg,#1faa55,#128c4a);color:#fff;box-shadow:0 6px 18px rgba(18,140,74,.35)" href="https://wa.me/393246909056" target="_blank" rel="noopener">💬 Scrivici su WhatsApp</a>'
    + '<a class="pulsante pulsante-pieno pulsante-contorno" href="mailto:ass.novello.termini@alice.it?subject=Informazioni%20associazione">📧 Scrivici via email</a></p></article>'
    + '<article class="carta-progetto"><h4>🕐 Orari della sede</h4>'
    + '<table><tbody>'
    + '<tr><td>Lunedì</td><td style="text-align:right"><strong>9:00 – 13:00 · 15:30 – 19:00</strong></td></tr>'
    + '<tr><td>Martedì</td><td style="text-align:right"><strong>9:00 – 13:00 · 15:30 – 19:00</strong></td></tr>'
    + '<tr><td>Mercoledì</td><td style="text-align:right"><strong>9:00 – 13:00 · 15:30 – 19:00</strong></td></tr>'
    + '<tr><td>Giovedì</td><td style="text-align:right"><strong>9:00 – 13:00 · 15:30 – 19:00</strong></td></tr>'
    + '<tr><td>Venerdì</td><td style="text-align:right"><strong>9:00 – 13:00 · 15:30 – 19:00</strong></td></tr>'
    + '<tr><td>Sabato</td><td style="text-align:right"><strong>9:00 – 12:30</strong></td></tr>'
    + '<tr><td>Domenica</td><td style="text-align:right"><strong>Chiuso</strong></td></tr>'
    + '</tbody></table><p class="meta" style="margin-top:8px">Le attività con anziani e ragazzi seguono calendari propri: passa in sede o scrivici per giorni e orari di ogni progetto.</p></article>'
    + '</div>'
    + '<div class="box-5x1000"><h3>🎁 Il 5x1000 all\u2019associazione</h3><p>Indica il codice fiscale <span class="cf" style="font-size:1.25rem">96014640823</span> nella tua dichiarazione dei redditi: un gesto gratuito che sostiene anziani, ragazzi e famiglie del quartiere.</p></div>';
}

/* ----- Profilo ----- */
function vistaProfilo(c){
  const u = utenteCorrente();
  const mieAdesioni = DB.eventi.filter(e=>e.adesioni.includes(u.id));
  const mioVol = DB.volontari.find(v=>v.email.toLowerCase()===u.email.toLowerCase());
  const mieiTurni = mioVol ? DB.turni.filter(t=>t.volontarioId===mioVol.id) : [];
  c.innerHTML = '<div class="pannello"><h3>👤 Il mio profilo</h3>'
    + '<p style="margin-top:8px"><strong>Nome:</strong> '+esc(u.nome)+'<br><strong>Email:</strong> '+esc(u.email)+'<br><strong>Ruolo:</strong> '+(NOME_RUOLO[u.ruolo]||u.ruolo)
    + '<br><strong>Account verificato:</strong> '+(u.verificato?'Sì':'No')+'<br><strong>Consenso ricontatti:</strong> '+(u.consenso?'Sì':'No')+'</p></div>'
    + '<div class="pannello"><h3>📅 Le mie adesioni agli eventi</h3>'
    + (mieAdesioni.length ? mieAdesioni.map(e=>'<p style="margin-bottom:6px"><strong>'+esc(e.titolo)+'</strong> <span class="meta">· '+dataIT(e.data)+'</span></p>').join('') : '<p class="vuoto">Non hai ancora aderito a nessun evento: guarda la sezione Eventi!</p>') + '</div>'
    + (mioVol ? '<div class="pannello"><h3>🙋 I miei turni</h3><p class="meta" style="margin-bottom:8px">Ore di volontariato totali: <strong>'+mioVol.ore+'</strong></p>'
      + (mieiTurni.length ? mieiTurni.map(t=>'<p style="margin-bottom:6px">'+dataIT(t.data)+' · '+esc(t.attivita)+' · '+esc(t.ora)+' — '+(t.presente?'<span class="tag verde">Presente</span>':'<span class="tag">Da confermare</span>')+'</p>').join('') : '<p class="vuoto">Nessun turno assegnato.</p>') + '</div>' : '')
    + '<div class="pannello"><h3>🔐 Cambia password</h3><form id="f-pw" style="margin-top:10px"><label>Nuova password<input id="fp-pw" type="password" minlength="6" required></label><button class="btn" type="submit">Aggiorna password</button></form></div>';
  document.getElementById('f-pw').addEventListener('submit', e=>{ e.preventDefault();
    u.password = document.getElementById('fp-pw').value; salva(); toast('Password aggiornata'); });
}

/* ----- Impostazioni (matrice permessi) ----- */
function vistaImpostazioni(c){
  const modificabili = RUOLI.filter(r=>r!=='presidente');
  let html = '<div class="pannello"><div class="pannello-head"><h3>⚙️ Matrice dei permessi</h3>'
    + '<button class="btn btn-secondario" type="button" id="btn-csv-reg">⬇️ Esporta registro registrazioni (CSV)</button></div>'
    + '<p class="meta" style="margin-bottom:12px">Il Presidente ha sempre accesso a tutto. Spunta le sezioni visibili per ogni ruolo: la modifica ha effetto immediato sui menu degli utenti. ('+DB.utenti.length+' account registrati nell\u2019app.)</p>'
    + '<div class="tabella-wrap"><table class="matrice"><thead><tr><th>Sezione</th>' + modificabili.map(r=>'<th>'+NOME_RUOLO[r]+'</th>').join('') + '</tr></thead><tbody>'
    + SEZIONI.map(s=>'<tr><td>'+s.ico+' '+s.nome+'</td>' + modificabili.map(r=>'<td><input type="checkbox" data-perm="'+r+':'+s.id+'" '+((DB.permessi[r]||[]).includes(s.id)?'checked':'')+'></td>').join('') + '</tr>').join('')
    + '</tbody></table></div></div>'
    + '<div class="pannello"><h3>👥 Account registrati</h3><div class="tabella-wrap"><table><thead><tr><th>Nome</th><th>Email</th><th>Ruolo</th><th>Verificato</th><th>Consenso</th></tr></thead><tbody>'
    + DB.utenti.map(x=>'<tr><td>'+esc(x.nome)+'</td><td>'+esc(x.email)+'</td><td>'+(NOME_RUOLO[x.ruolo]||x.ruolo)+'</td><td>'+(x.verificato?'Sì':'No')+'</td><td>'+(x.consenso?'Sì':'No')+'</td></tr>').join('')
    + '</tbody></table></div></div>'
    + '<div class="pannello"><h3>🧹 Dati dell\u2019app</h3><p class="meta" style="margin-bottom:10px">I dati sono salvati solo in questo browser (localStorage). Il pulsante qui sotto ripristina i dati di esempio iniziali.</p>'
    + '<button class="btn btn-pericolo" type="button" id="btn-reset">Ripristina dati di esempio</button></div>';
  c.innerHTML = html;
  c.querySelectorAll('[data-perm]').forEach(ch=>ch.addEventListener('change', ()=>{
    const parti = ch.dataset.perm.split(':'); const ruolo = parti[0], sez = parti[1];
    DB.permessi[ruolo] = DB.permessi[ruolo] || [];
    if (ch.checked && !DB.permessi[ruolo].includes(sez)) DB.permessi[ruolo].push(sez);
    if (!ch.checked) DB.permessi[ruolo] = DB.permessi[ruolo].filter(x=>x!==sez);
    salva(); costruisciMenu(); toast('Permessi aggiornati');
  }));
  document.getElementById('btn-csv-reg').addEventListener('click', esportaRegistrazioni);
  document.getElementById('btn-reset').addEventListener('click', ()=>{
    localStorage.removeItem(CHIAVE); DB = seed(); salva(); toast('Dati di esempio ripristinati'); vaiA('impostazioni');
  });
}

/* ---------- Avvio ---------- */
carica();
initAccesso();
if (DB.sessione){ const u = utenteCorrente(); if (u) entra(u); }
