#!/bin/bash
# Installazione del backend Messaggi sul server Hetzner (da eseguire come root).
# I file arrivano dal repository anteprime-prototipi, cartella _messaggi-server/,
# gia' clonata in /var/www/anteprime. I segreti NON stanno nel repository:
# config.json (sessionSecret) viene generato qui; le chiavi VAPID le genera
# il server al primo avvio e le salva in config.json (permessi 600).
set -e

ORIG=/var/www/anteprime/_messaggi-server
DEST=/opt/messaggi-server

mkdir -p "$DEST"
cp "$ORIG/server.js" "$DEST/server.js"
cp "$ORIG/package.json" "$DEST/package.json"

# Dipendenze (solo ws e web-push, niente moduli nativi).
cd "$DEST"
npm install --omit=dev

# Configurazione con segreto di sessione casuale (VAPID: li genera il server).
if [ ! -f "$DEST/config.json" ]; then
  SESSION_SECRET=$(openssl rand -hex 32)
  printf '{\n  "sessionSecret": "%s"\n}\n' "$SESSION_SECRET" > "$DEST/config.json"
  chmod 600 "$DEST/config.json"
  echo "config.json creato (sessionSecret generato; VAPID al primo avvio del server)"
else
  echo "config.json gia' presente: segreti invariati"
fi

# Servizio systemd.
cp "$ORIG/messaggi-server.service" /etc/systemd/system/messaggi-server.service
systemctl daemon-reload
systemctl enable --now messaggi-server
sleep 2
systemctl is-active messaggi-server

# Ingresso pubblico tramite nginx, nel sito anteprime gia' attivo.
CONF=$(grep -rl 'anteprime.gianlucabisesisocialmediamanager.space' /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null | head -1)
echo "File nginx: $CONF"
if [ -n "$CONF" ] && ! grep -q 'api-messaggi' "$CONF"; then
  python3 - "$CONF" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
blocco = """
    location /api-messaggi/ {
        proxy_pass http://127.0.0.1:8093/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /api-messaggi/ws {
        proxy_pass http://127.0.0.1:8093/ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
"""
# Inserisce i blocchi prima dell'ultima parentesi graffa del blocco server.
i = s.rstrip().rfind("}")
s = s[:i] + blocco + s[i:]
open(p, "w").write(s)
print("blocchi /api-messaggi/ e /api-messaggi/ws aggiunti")
PY
  nginx -t
  systemctl reload nginx
else
  echo "nginx: blocchi gia' presenti o configurazione non trovata"
fi

echo "--- Prove ---"
curl -s http://127.0.0.1:8093/chiave-push || true
echo
echo "CHIAVE_PUBBLICA_VAPID (da mettere in firebase-config.js come PUSH_VAPID_KEY):"
curl -s http://127.0.0.1:8093/chiave-push | python3 -c 'import sys,json; print(json.load(sys.stdin)["chiave"])' || true
echo "Installazione completata."
