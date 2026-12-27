# App Telefono di Bisesi Gianluca — backend

Chiamate vocali **app ↔ app** con **registrazione archiviata sul server di
Gianluca** (Hetzner, dominio `anteprime.gianlucabisesisocialmediamanager.space`,
ingresso pubblico `/api-telefono/`).

## Architettura

- **Client** (cartella `../client/`): PWA vanilla. Si registra sul nostro
  server, vede la rubrica degli utenti con la presenza online e chiama via
  **WebRTC** (audio peer-to-peer, STUN pubblico).
- **Segnalazione**: WebSocket su questo server (`/ws`, sessione JWT). Il
  server inoltra offerta/risposta/candidati ICE **solo tra utenti registrati**
  e solo al partecipante dell'altra parte.
- **Registrazione**: a chiamata connessa, il client mescola microfono locale
  e voce remota con la Web Audio API e registra con `MediaRecorder`. I pezzi
  (uno ogni ~30 secondi) salgono su `POST /registrazioni/chunk`; a fine
  chiamata `POST /registrazioni/fine` chiude e il server ricompone il file
  `.webm` nella cartella `registrazioni/`, con metadati in `dati.json`
  (chi, quando, durata). Il server accetta i pezzi da **un solo lato** della
  chiamata (il primo che carica), per non duplicare l'audio.
  All'avvio della registrazione entrambi i partecipanti vedono il banner
  «🔴 Registrazione in corso» e sentono beep + avviso vocale del browser:
  «Questa chiamata viene registrata».
- **Autenticazione autonoma**: registrazione con nome utente unico, email e
  password (hash **scrypt** con sale, mai in chiaro); sessione **JWT HS256**
  (30 giorni) firmata con `sessionSecret` generato all'installazione e
  conservato solo in `config.json` (permessi 600, mai nel repository).
- **Dati**: `dati.json` (utenti, indice nomi utente, metadati registrazioni)
  con salvataggio atomico; file audio in `registrazioni/`. Elenco e download
  delle registrazioni sono visibili **solo ai due partecipanti**.
- **Pulizia**: chiamate che suonano oltre 2 minuti senza risposta vengono
  chiuse; i pezzi temporanei senza chiusura vengono eliminati dopo 1 ora;
  limite 4 MB per pezzo e 300 MB per registrazione.

## Endpoint

| Metodo | Percorso | Note |
|---|---|---|
| POST | `/registrazione` | nome, username, email, password, consenso=true |
| POST | `/accesso` | username o email + password → token |
| GET | `/profilo` | sessione richiesta |
| GET | `/rubrica` | utenti registrati + presenza online |
| GET | `/salute` | controllo di vita |
| WS | `/ws?token=...` | presenze + segnalazione chiamata |
| POST | `/registrazioni/chunk` | header `X-Chiamata-Id`, corpo binario audio |
| POST | `/registrazioni/fine` | `{chiamataId, durataSec}` → archivia |
| GET | `/registrazioni` | solo le proprie |
| GET | `/registrazioni/:id/file` | solo i due partecipanti |

Messaggi WS: `chiamata-offerta`, `chiamata-in-arrivo`, `chiamata-risposta`,
`chiamata-candidato`, `chiamata-rifiuta`, `chiamata-chiudi`,
`chiamata-occupato`, `chiamata-non-raggiungibile`, `presenza`.

## Limiti dichiarati

1. **Solo chiamate app ↔ app** tra utenti registrati nell'app. Per chiamare e
   ricevere da **numeri telefonici veri** serve un **trunk VoIP esterno**
   (numero + linea SIP di un operatore) collegato a un centralino (es.
   Asterisk) sul server: è il passo successivo, l'app e l'archivio
   registrazioni restano questi.
2. **Registrazione lato client con upload a pezzi**: se l'app viene chiusa di
   colpo (crash, telefono spento), i pezzi già caricati (ogni ~30 s) si
   salvano, ma **l'ultimo pezzo può mancare** e la registrazione potrebbe non
   venire chiusa in archivio.
3. Con NAT molto restrittivi la connessione audio diretta potrebbe non
   stabilirsi (manca un server TURN): in quel caso la chiamata non parte.
4. L'avviso vocale usa la sintesi del browser (`speechSynthesis`): dove non
   è disponibile restano banner visivo e beep.

## Passo futuro

Media server **Janus** (o mediasoup) sul server Hetzner: instradando
l'audio attraverso il media server, la registrazione diventa **interamente
lato server** (niente upload dal client, nessun pezzo perso) e si apre la
strada al trunk VoIP per i numeri veri.

## Installazione

Vedi `install.sh`: copia da `_telefono-server/` del repo anteprime-prototipi,
`npm install` (solo `ws`), servizio systemd `telefono-server.service`,
location nginx `/api-telefono/` + `/api-telefono/ws`, prove `curl` finali.
Il servizio ascolta su `127.0.0.1:8094`.
