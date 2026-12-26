#!/bin/bash
# Aggiorna i siti anteprime dal repo GitHub e ricarica nginx
cd /var/www/anteprime && git pull && rm -f setup.sh aggiorna.sh genera_siti.py && systemctl reload nginx && echo "AGGIORNATO_OK"
