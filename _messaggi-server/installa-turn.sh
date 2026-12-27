#!/bin/bash
# Installa e configura coturn (server TURN, il «ponte» delle chiamate
# Messaggi) sul server Hetzner di Gianluca. Da eseguire come root.
# - Aggiorna il backend Messaggi copiando server.js accanto a questo
#   script in /opt/messaggi-server/ e riavviandolo (cosi' config.json
#   genera il segreto TURN condiviso).
# - Legge il segreto da /opt/messaggi-server/config.json e lo scrive
#   in /etc/turnserver.conf (use-auth-secret).
# - Abilita e avvia coturn, apre le porte se ufw e' attivo.
set -u
export DEBIAN_FRONTEND=noninteractive
DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
DIR_SERVER="/opt/messaggi-server"

echo "== 1. Pacchetto coturn"
if ! command -v turnserver >/dev/null 2>&1; then
  apt-get update -qq && apt-get install -y -qq coturn || { echo "ERRORE installazione coturn"; exit 1; }
fi
turnserver --help >/dev/null 2>&1 && echo "coturn presente"

echo "== 2. Backend Messaggi aggiornato"
if [ -d "$DIR_SERVER" ] && [ -f "$DIR_SCRIPT/server.js" ]; then
  cp "$DIR_SCRIPT/server.js" "$DIR_SERVER/server.js"
  systemctl restart messaggi-server
  sleep 3
  systemctl is-active messaggi-server
else
  echo "ATTENZIONE: $DIR_SERVER o server.js mancanti, salto la copia"
fi

echo "== 3. Segreto TURN da config.json"
SECRET="$(python3 -c "import json;print(json.load(open('$DIR_SERVER/config.json')).get('turnSecret',''))" 2>/dev/null)"
if [ -z "$SECRET" ]; then
  echo "ERRORE: turnSecret assente in config.json (backend non aggiornato?)"
  exit 1
fi
echo "segreto presente (lunghezza ${#SECRET})"

echo "== 4. Configurazione coturn"
cat > /etc/turnserver.conf <<EOF
listening-port=3478
fingerprint
use-auth-secret
static-auth-secret=$SECRET
realm=anteprime.gianlucabisesisocialmediamanager.space
server-name=anteprime.gianlucabisesisocialmediamanager.space
min-port=49152
max-port=49252
no-cli
simple-log
log-file=/var/log/turnserver.log
EOF
if [ -f /etc/default/coturn ]; then
  sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn || true
  grep -q "TURNSERVER_ENABLED" /etc/default/coturn || echo "TURNSERVER_ENABLED=1" >> /etc/default/coturn
fi

echo "== 5. Firewall (solo se ufw attivo)"
if command -v ufw >/dev/null 2>&1 && ufw status | grep -qi "active"; then
  ufw allow 3478/udp || true
  ufw allow 3478/tcp || true
  ufw allow 49152:49252/udp || true
  echo "porte aperte in ufw"
else
  echo "ufw non attivo: nessuna regola da aggiungere"
fi

echo "== 6. Avvio coturn"
systemctl enable coturn >/dev/null 2>&1 || true
systemctl restart coturn
sleep 2
systemctl is-active coturn
ss -lunp 2>/dev/null | grep 3478 || ss -lntp 2>/dev/null | grep 3478 || echo "ATTENZIONE: porta 3478 non in ascolto"
echo "TURN-INSTALLATO"
