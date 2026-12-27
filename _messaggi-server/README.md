# Messaggi-server — i dati di Messaggi sul server di Gianluca

Backend dell'app **Messaggi Bisesi Gianluca**: dal 27/12/2026 tutti i dati
della chat (profili, nomi utente, richieste, conversazioni, messaggi,
presenze, blocchi, registrazioni push) vivono **qui**, sul server Hetzner
di Gianluca — non più su Google Firestore.

Firebase resta solo come **chiave d'ingresso**: login Google,
email/password e verifica email sono Firebase Auth. Il client presenta
il token Firebase a `POST /sessione` e riceve una sessione nostra
(JWT HS256, 30 giorni) con cui chiama tutte le API.

## Come è fatto

- `server.js` — Node puro + soli pacchetti `ws` e `web-push` (niente
  moduli nativi). Ascolta su `127.0.0.1:8093`.
- `dati.json` — tutti i dati, caricati all'avvio e salvati in modo
  atomico (file temporaneo + rename) a ogni modifica. **Non è nel
  repository**: nasce sul server.
- `config.json` — segreti locali, **mai nel repository**: `sessionSecret`
  (generato da `install.sh`) e la coppia VAPID `vapidPublic` /
  `vapidPrivate` (generata dal server al primo avvio e salvata qui,
  permessi 600).
- nginx espone il servizio sul sito anteprime:
  `https://anteprime.gianlucabisesisocialmediamanager.space/api-messaggi/`
  con la rotta WebSocket `/api-messaggi/ws` per gli aggiornamenti in
  tempo reale.

## Endpoint (JSON, `Authorization: Bearer <sessione>` salvo i primi due)

- `GET /chiave-push` — chiave pubblica VAPID (pubblica).
- `POST /sessione` `{idToken}` — verifica il token Firebase (RS256,
  certificati Google, progetto «vetrina-occasioni») ed emette la
  sessione nostra.
- `GET /profilo` — il mio profilo (404 se non l'ho ancora creato).
- `POST /profilo` `{nome, nomeUtente, foto, info}` — crea (409 se il
  nome utente è occupato) o aggiorna nome/info/foto (il nome utente non
  si cambia).
- `GET /utenti/:uid` — profilo pubblico minimo + presenza.
- `GET /cerca?esatto=` — ricerca per nome utente o email esatti.
- `GET /richieste` — richieste in arrivo e in uscita.
- `POST /richieste` `{aUid}` — nuova richiesta di connessione.
- `POST /richieste/:id/accetta` · `POST /richieste/:id/rifiuta` ·
  `DELETE /richieste/:id` (annulla la mia richiesta in uscita).
- `GET /conversazioni` — le mie conversazioni con ultimo messaggio e
  conteggio non letti.
- `GET /conversazioni/:id/messaggi?primaTs=` — messaggi, pagine da 200
  in ordine crescente; gli effimeri scaduti vengono cancellati a ogni
  lettura.
- `POST /conversazioni/:id/messaggi` `{tipo, testo, dati, durataSec}` —
  invia (testo/foto/audio con dati base64), aggiorna ultimo messaggio e
  non letti, avvisa l'altro via WebSocket e, se è offline da oltre 45
  secondi, via Web Push.
- `POST /conversazioni/:id/letto` · `POST /conversazioni/:id/ricevuto`
- `POST /conversazioni/:id/effimeri` `{modo}` — `mai` | `lettura` | `24ore`.
- `POST /presenza` `{online}` — battito di presenza (ogni 25 s).
- `POST /blocco` `{uid}` · `POST /sblocco` `{uid}`
- `POST /push/registra` `{sub}` — salva la subscription Web Push sul
  profilo (deduplica per endpoint).

WebSocket: `wss://…/api-messaggi/ws?token=<sessione>` con eventi
`messaggio`, `conversazione`, `presenza`, `profilo`, `richiesta`,
`letto`, `ricevuto`.

## Installazione (sul server, come root)

I file stanno nel repository `anteprime-prototipi`, cartella
`_messaggi-server/`, clonata in `/var/www/anteprime`:

```bash
cd /var/www/anteprime && git pull
bash _messaggi-server/install.sh
```

Lo script copia in `/opt/messaggi-server`, installa le dipendenze,
crea `config.json`, registra e avvia il servizio systemd
`messaggi-server`, aggiunge a nginx le location `/api-messaggi/` e
`/api-messaggi/ws`, ricarica nginx e stampa la **chiave pubblica
VAPID**: va copiata in `firebase-config.js` del sito Messaggi come
`window.PUSH_VAPID_KEY`.
