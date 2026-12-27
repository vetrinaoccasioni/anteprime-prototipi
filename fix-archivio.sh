#!/bin/bash
# Riparazione setup /archivio/: il backup del giro precedente era finito
# dentro sites-enabled e bloccava nginx -t. Qui il backup sta in /root.
set -u
CONF=/etc/nginx/sites-enabled/anteprime
PWFILE=/root/archivio-password.txt

if [ -f "$CONF.bak-archivio" ]; then
  mv "$CONF.bak-archivio" /root/anteprime.bak-archivio
  echo "Backup spostato in /root"
fi

if nginx -t; then
  echo "CONFIG ATTUALE VALIDA"
else
  echo "CONFIG ATTUALE NON VALIDA: STOP"
  exit 1
fi

cp "$CONF" /root/anteprime.bak-pre-archivio

if ! grep -q "archivio-protetto" "$CONF"; then
  python3 - << 'PYEOF'
import io
p = "/etc/nginx/sites-enabled/anteprime"
s = io.open(p).read()
blocco = """ location ^~ /archivio/ {
  alias /var/www/archivio-protetto/;
  auth_basic "Area riservata";
  auth_basic_user_file /etc/nginx/.htpasswd-archivio;
  autoindex on;
 }
"""
i = s.find("ssl_certificate")
s = s[:i] + blocco + "\n " + s[i:]
io.open(p, "w").write(s)
print("blocco /archivio/ inserito")
PYEOF
else
  echo "Blocco /archivio/ gia presente"
fi

if nginx -t; then
  systemctl reload nginx
  echo "NGINX RICARICATO"
else
  echo "ERRORE nginx -t: ripristino il backup da /root"
  cp /root/anteprime.bak-pre-archivio "$CONF"
  nginx -t && systemctl reload nginx
  echo "CONFIGURAZIONE RIPRISTINATA"
fi

sleep 1
COD1=$(curl -s -o /dev/null -w "%{http_code}" https://anteprime.gianlucabisesisocialmediamanager.space/archivio/)
echo "Accesso senza password: HTTP $COD1 (atteso 401)"
if [ -f "$PWFILE" ]; then
  PASS=$(cat "$PWFILE")
  COD2=$(curl -s -o /dev/null -w "%{http_code}" -u "gianluca:$PASS" https://anteprime.gianlucabisesisocialmediamanager.space/archivio/)
  echo "Accesso con password: HTTP $COD2 (atteso 200)"
fi
echo "FINE FIX ARCHIVIO"
