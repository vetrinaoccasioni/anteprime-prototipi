#!/bin/bash
# Installa il servizio di caricamento dell'archivio protetto e la rotta nginx.
# Da eseguire sul server, dalla cartella del repo anteprime (/var/www/anteprime).
set -u
SRC=/var/www/anteprime/_archivio-server
DEST=/opt/archivio-server
CONF=/etc/nginx/sites-enabled/anteprime

mkdir -p "$DEST"
cp "$SRC/server.js" "$DEST/server.js"

if [ ! -f "$DEST/config.json" ]; then
  CHIAVE=$(openssl rand -hex 24)
  printf '{\n  "chiaveCaricamento": "%s"\n}\n' "$CHIAVE" > "$DEST/config.json"
  chmod 600 "$DEST/config.json"
  echo "CHIAVE CARICAMENTO ARCHIVIO: $CHIAVE"
else
  echo "Chiave caricamento gia esistente (non la ristampo)"
fi

cat > /etc/systemd/system/archivio-server.service << 'EOF'
[Unit]
Description=Servizio caricamento archivio protetto Bisesi
After=network.target

[Service]
ExecStart=/usr/bin/node /opt/archivio-server/server.js
WorkingDirectory=/opt/archivio-server
Restart=always
User=root

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable archivio-server
systemctl restart archivio-server
sleep 1
echo "Stato servizio: $(systemctl is-active archivio-server)"
curl -s http://127.0.0.1:8095/salute
echo ""

if ! grep -q "api-archivio" "$CONF"; then
  cp "$CONF" /root/anteprime.bak-pre-api-archivio
  python3 - << 'PYEOF'
import io
p = "/etc/nginx/sites-enabled/anteprime"
s = io.open(p).read()
blocco = """ location /api-archivio/ {
  proxy_pass http://127.0.0.1:8095/;
  proxy_set_header Host $host;
  client_max_body_size 60m;
 }
"""
i = s.find("ssl_certificate")
s = s[:i] + blocco + "\n " + s[i:]
io.open(p, "w").write(s)
print("rotta /api-archivio/ inserita")
PYEOF
  if nginx -t; then
    systemctl reload nginx
    echo "NGINX RICARICATO"
  else
    echo "ERRORE nginx -t: ripristino il backup da /root"
    cp /root/anteprime.bak-pre-api-archivio "$CONF"
    nginx -t && systemctl reload nginx
    echo "CONFIGURAZIONE RIPRISTINATA"
  fi
else
  echo "Rotta /api-archivio/ gia presente"
fi

sleep 1
curl -s https://anteprime.gianlucabisesisocialmediamanager.space/api-archivio/salute
echo ""
echo "FINE INSTALLAZIONE ARCHIVIO SERVER"
