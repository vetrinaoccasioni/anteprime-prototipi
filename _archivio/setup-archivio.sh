#!/bin/bash
# Cartella protetta da password sul server Hetzner: /archivio/
# Uso: bash setup-archivio.sh  (da root, sul server)
set -u
CONF=/etc/nginx/sites-enabled/anteprime
ROOT=/var/www/archivio-protetto
HTP=/etc/nginx/.htpasswd-archivio
PWFILE=/root/archivio-password.txt

mkdir -p "$ROOT"
if [ ! -f "$ROOT/LEGGIMI.txt" ]; then
  echo "Cartella riservata di Gianluca Bisesi." > "$ROOT/LEGGIMI.txt"
fi
chown -R www-data:www-data "$ROOT" 2>/dev/null || true

if [ ! -f "$HTP" ]; then
  PASS=$(tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 14)
  HASH=$(openssl passwd -apr1 "$PASS")
  printf 'gianluca:%s\n' "$HASH" > "$HTP"
  chmod 644 "$HTP"
  printf '%s' "$PASS" > "$PWFILE"
  chmod 600 "$PWFILE"
  echo "PASSWORD CREATA E SALVATA IN $PWFILE"
  echo "PASSWORD ARCHIVIO: $PASS"
else
  echo "Password gia presente: nessuna modifica (vedi $PWFILE)"
fi

if ! grep -q "archivio-protetto" "$CONF"; then
  cp "$CONF" "$CONF.bak-archivio"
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
  echo "Blocco /archivio/ gia presente in nginx"
fi

if nginx -t; then
  systemctl reload nginx
  echo "NGINX RICARICATO"
else
  echo "ERRORE nginx -t: ripristino il backup"
  cp "$CONF.bak-archivio" "$CONF"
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
echo "FINE SETUP ARCHIVIO"
