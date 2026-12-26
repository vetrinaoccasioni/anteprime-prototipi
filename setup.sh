#!/bin/bash
# Setup server anteprime — Hetzner server-bisesi-1
# Uso: curl -sL https://raw.githubusercontent.com/vetrinaoccasioni/anteprime-prototipi/main/setup.sh | bash
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y nginx git certbot python3-certbot-nginx
if [ ! -d /var/www/anteprime/.git ]; then
  rm -rf /var/www/anteprime
  git clone https://github.com/vetrinaoccasioni/anteprime-prototipi.git /var/www/anteprime
else
  cd /var/www/anteprime && git pull
fi
rm -f /var/www/anteprime/setup.sh /var/www/anteprime/aggiorna.sh /var/www/anteprime/genera_siti.py
cat > /etc/nginx/sites-available/anteprime <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name anteprime.gianlucabisesisocialmediamanager.space;
    root /var/www/anteprime;
    index index.html;
    location / { try_files $uri $uri/ =404; }
    location ~* \.(css|js|jpg|jpeg|png|svg|webp|ico)$ { expires 7d; }
}
EOF
ln -sf /etc/nginx/sites-available/anteprime /etc/nginx/sites-enabled/anteprime
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
echo "SETUP_OK"
