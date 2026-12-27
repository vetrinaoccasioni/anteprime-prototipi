#!/usr/bin/env python3
# Diagnostica dati Messaggi (sola lettura): profili, doppioni di nome
# utente, registrazioni notifiche per profilo, conversazioni.
# Non stampa segreti ne' gli indirizzi delle sottoscrizioni push:
# solo conteggi.
import json, sys, datetime, collections

PERCORSO = "/opt/messaggi-server/dati.json"
try:
    dati = json.load(open(PERCORSO))
except Exception as e:
    print("ERRORE lettura dati:", e)
    sys.exit(1)

utenti = dati.get("utenti", {})
conv = dati.get("conversazioni", {})
msg = dati.get("messaggi", {})

def ora(ts):
    if not ts:
        return "-"
    return datetime.datetime.fromtimestamp(ts / 1000).strftime("%d/%m %H:%M")

print("PROFILI:", len(utenti))
per_username = collections.Counter()
per_nome = collections.Counter()
for uid, p in sorted(utenti.items(), key=lambda kv: (kv[1].get("nome") or "").lower()):
    username = p.get("username") or ""
    nome = p.get("nome") or ""
    per_username[username] += 1
    per_nome[nome.lower()] += 1
    subs = p.get("pushSubs") or []
    print("- %s (@%s) uid=%s push=%d ultimo=%s online=%s" % (
        nome, username, uid[:8], len(subs), ora(p.get("ultimoAccesso") or 0), bool(p.get("online"))))

doppi_u = [u for u, n in per_username.items() if n > 1]
doppi_n = [n for n, c in per_nome.items() if c > 1]
print("USERNAME DOPPI:", doppi_u or "nessuno")
print("NOMI DOPPI:", doppi_n or "nessuno")

print("CONVERSAZIONI:", len(conv))
for cid, c in sorted(conv.items()):
    membri = c.get("membri") or []
    nomi = []
    for uid in membri:
        p = utenti.get(uid) or {}
        nomi.append(p.get("nome") or uid[:8])
    nmsg = len(msg.get(cid) or [])
    print("- %s <-> %s (messaggi: %d)" % (" + ".join(nomi), "", nmsg) if False else "- %s (messaggi: %d)" % (" <-> ".join(nomi), nmsg))
print("FINE CONTROLLO")
