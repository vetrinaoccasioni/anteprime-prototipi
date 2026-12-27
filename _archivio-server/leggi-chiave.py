#!/usr/bin/env python3
"""Legge la chiave di caricamento archivio e la stampa in gruppi da 8,
poi la prova subito sull'endpoint locale /elenco."""
import json
import urllib.request

cfg = json.load(open("/opt/archivio-server/config.json"))
k = cfg["chiaveCaricamento"]
print("LUNGHEZZA CHIAVE:", len(k))
print("CHIAVE A GRUPPI:", " ".join(k[i:i + 8] for i in range(0, len(k), 8)))
req = urllib.request.Request("http://127.0.0.1:8095/elenco", headers={"x-chiave": k})
with urllib.request.urlopen(req, timeout=15) as r:
    print("PROVA ELENCO:", r.read().decode("utf-8")[:200])
print("FINE LETTURA CHIAVE")
