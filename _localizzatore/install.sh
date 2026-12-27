#!/bin/bash
# Installazione del localizzatore sul server Hetzner (da eseguire come root).
# I file arrivano dal repository anteprime-prototipi, cartella _localizzatore/,
# gia' clonata in /var/www/anteprime. Nessun segreto sta nel repository:
# chiave dispositivo e password mappa vengono generate qui e stampate a video.
set -e

ORIG=/var/www/anteprime/_localizzatore
DEST=/opt/localizzatore

mkdir -p "$DEST/data"
cp "$ORIG/server.js" "$DEST/server.js"

if [ ! -f "$DEST/config.json" ]; then
  DEVICE_KEY=$(openssl rand -hex 12)
  MAP_PASS=$(openssl rand -base64 9 | tr -d '/+=' | cut -c1-12)
  printf '{\n  "deviceKey": "%s",\n  "mapUser": "gianluca",\n  "mapPassword": "%s"\n}\n' "$DEVICE_KEY" "$MAP_PASS" > "$DEST/config.json"
  chmod 600 "$DEST/config.json"
  echo "CHIAVE_DISPOSITIVO=$DEVICE_KEY"
  echo "PASSWORD_MAPPA=$MAP_PASS"
else
  echo "config.json gia' presente: chiavi invariate"
  grep -o '"deviceKey": "[^"]*"' "$DEST/config.json" | sed 's/.*: "/CHIAVE_DISPOSITIVO=/; s/"//'
  grep -o '"mapPassword": "[^"]*"' "$DEST/config.json" | sed 's/.*: "/PASSWORD_MAPPA=/; s/"//'
fi

cat > /etc/systemd/system/localizzatore.service <<'UNIT'
[Unit]
Description=Localizzatore satellitare di Gianluca (ricevitore + mappa)
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/localizzatore
ExecStart=/usr/bin/node /opt/localizzatore/server.js
Restart=always
RestartSec=5
User=root

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now localizzatore
sleep 1
systemctl is-active localizzatore

# Ingresso pubblico tramite nginx, nel sito anteprime gia' attivo.
CONF=$(grep -rl 'anteprime.gianlucabisesisocialmediamanager.space' /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null | head -1)
echo "File nginx: $CONF"
if [ -n "$CONF" ] && ! grep -q 'localizzatore' "$CONF"; then
  python3 - "$CONF" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
blocco = """
    location /localizzatore/ {
        proxy_pass http://127.0.0.1:8090/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
"""
# Inserisce il blocco prima dell'ultima parentesi graffa di chiusura del server.
i = s.rstrip().rfind("}")
s = s[:i] + blocco + s[i:]
open(p, "w").write(s)
print("blocco /localizzatore/ aggiunto")
PY
  nginx -t
  systemctl reload nginx
else
  echo "nginx: blocco gia' presente o configurazione non trovata"
fi

echo "--- Prove ---"
curl -s "http://127.0.0.1:8090/posizione?key=sbagliata&id=a57-gianluca&lat=37.98&lon=13.69" || true
echo
curl -s -o /dev/null -w "mappa senza password: HTTP %{http_code}\n" "http://127.0.0.1:8090/"
echo "Installazione completata."
