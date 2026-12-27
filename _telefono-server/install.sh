#!/bin/bash
# Installazione del backend App Telefono sul server Hetzner (da eseguire come root).
# I file arrivano dal repository anteprime-prototipi, cartella _telefono-server/,
# gia' clonata in /var/www/anteprime. I segreti NON stanno nel repository:
# config.json (sessionSecret) viene generato qui dal server al primo avvio.
set -e

ORIG=/var/www/anteprime/_telefono-server
DEST=/opt/telefono-server

mkdir -p "$DEST"
cp "$ORIG/server.js" "$DEST/server.js"
cp "$ORIG/package.json" "$DEST/package.json"

# Dipendenze (solo ws, niente moduli nativi).
cd "$DEST"
npm install --omit=dev

# Servizio systemd (il server genera da solo config.json con il segreto,
# permessi 600, al primo avvio).
cp "$ORIG/telefono-server.service" /etc/systemd/system/telefono-server.service
systemctl daemon-reload
systemctl enable --now telefono-server
sleep 2
systemctl is-active telefono-server

# Ingresso pubblico tramite nginx, nel sito anteprime gia' attivo.
# NB: i file in sites-enabled sono SYMLINK a sites-available: serve grep -R
# (segue i symlink). Con -r la ricerca non trova nulla e il passo nginx
# veniva saltato in silenzio (successo alla prima installazione, con i
# blocchi poi inseriti a mano sulle porte sbagliate 8095/8096).
CONF=$(grep -Rl 'anteprime.gianlucabisesisocialmediamanager.space' /etc/nginx/sites-enabled/ /etc/nginx/sites-available/ /etc/nginx/conf.d/ 2>/dev/null | head -1)
# Si modifica il file reale (sites-available), non il symlink.
[ -n "$CONF" ] && CONF=$(readlink -f "$CONF")
echo "File nginx: $CONF"
if [ -n "$CONF" ] && grep -q 'api-telefono' "$CONF" && grep -Eq '127\.0\.0\.1:(8095|8096)' "$CONF"; then
  # Blocchi gia' presenti ma con porte SBAGLIATE (8095/8096): il server
  # ascolta SOLO sulla 8094, HTTP e WebSocket insieme (WS in /ws).
  python3 - "$CONF" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
s = s.replace("127.0.0.1:8095/", "127.0.0.1:8094/")
s = s.replace("127.0.0.1:8096/ws", "127.0.0.1:8094/ws")
open(p, "w").write(s)
print("porte /api-telefono corrette: ora puntano alla 8094")
PY
  nginx -t
  systemctl reload nginx
elif [ -n "$CONF" ] && ! grep -q 'api-telefono' "$CONF"; then
  python3 - "$CONF" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()
blocco = """
    location /api-telefono/ {
        proxy_pass http://127.0.0.1:8094/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        client_max_body_size 5m;
    }

    location /api-telefono/ws {
        proxy_pass http://127.0.0.1:8094/ws;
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
print("blocchi /api-telefono/ e /api-telefono/ws aggiunti")
PY
  nginx -t
  systemctl reload nginx
else
  echo "nginx: blocchi gia' presenti e corretti, o configurazione non trovata"
fi

echo "--- Prove ---"
# Verifica esplicita del socket: deve esistere un listener sulla 8094.
ss -tlnp 2>/dev/null | grep ':8094 ' || echo "ATTENZIONE: nessun processo in ascolto sulla 8094"
curl -s http://127.0.0.1:8094/salute || true
echo
curl -s https://anteprime.gianlucabisesisocialmediamanager.space/api-telefono/salute || true
echo
echo "Installazione completata."
