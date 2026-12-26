#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generatore dei 35 siti prototipo per mestiere.
Uso: python3 genera_siti.py
Crea in questa cartella: index.html (hub) + 35 cartelle/<slug>/index.html
Nessun framework, solo HTML/CSS inline. Nessuna immagine esterna.
"""
import os
import html

BASE = os.path.dirname(os.path.abspath(__file__))
MAIN_SITE = "https://gianlucabisesisocialmediamanager.space"
EMAIL = "contatti@vetrina2027.it"

# Categorie: nome -> colore d'accento
CATEGORIE = [
    ("Commercio", "#b7791f"),
    ("Bellezza e benessere", "#c2185b"),
    ("Salute privata", "#0e7c7b"),
    ("Casa e artigiani", "#d35400"),
    ("Auto", "#1565c0"),
    ("Eventi", "#6a1b9a"),
    ("Immobiliare e professionisti", "#2e7d32"),
    ("Animali", "#6d4c41"),
]
ACCENT = dict(CATEGORIE)

# (slug, categoria, nome fittizio, titolo hero, sottotitolo hero, [servizi])
MESTIERI = [
    # COMMERCIO
    ("abbigliamento", "Commercio", "Boutique Aurora", "Lo stile che ti rappresenta",
     "Abbigliamento donna e uomo, nuove collezioni ogni stagione e consigli personalizzati in negozio.",
     ["Nuove collezioni", "Outfit su misura", "Saldi e promozioni", "Carta fedeltà", "Cambio taglia gratuito"]),
    ("gioiellerie", "Commercio", "Gioielleria Preziosa", "Brilla in ogni occasione",
     "Gioielli, orologi e idee regalo per i momenti che contano, con assistenza e garanzia.",
     ["Gioielli oro e argento", "Orologi delle migliori marche", "Incisioni personalizzate", "Riparazioni e restauri", "Valutazione usato"]),
    ("ottici", "Commercio", "Ottica Vista Chiara", "Vedere bene, vivere meglio",
     "Occhiali da vista e da sole, lenti a contatto e controllo della vista in sede.",
     ["Occhiali da vista", "Occhiali da sole", "Lenti a contatto", "Controllo vista gratuito", "Montature per bambini"]),
    ("profumerie", "Commercio", "Profumeria Essenza", "La tua fragranza, la tua firma",
     "Profumi, make-up e skincare delle migliori marche, con consulenza gratuita.",
     ["Profumi donna e uomo", "Make-up professionale", "Skincare e trattamenti viso", "Confezioni regalo", "Consulenza personalizzata"]),
    ("fiorai", "Commercio", "Fiori & Colori", "Fiori freschi per ogni emozione",
     "Composizioni floreali, bouquet e allestimenti per eventi, con consegna a domicilio.",
     ["Bouquet e mazzi personalizzati", "Allestimenti per matrimoni", "Piante da interno ed esterno", "Consegna a domicilio", "Abbonamento fiori freschi"]),
    ("negozi-sport", "Commercio", "Sport Point", "Pronto per la prossima sfida",
     "Abbigliamento e attrezzatura sportiva per ogni disciplina, con personale esperto.",
     ["Running e fitness", "Calcio e sport di squadra", "Outdoor e trekking", "Bici e accessori", "Assistenza e manutenzione"]),
    # BELLEZZA E BENESSERE
    ("parrucchieri", "Bellezza e benessere", "Salone Glamour", "Capelli sani, stile unico",
     "Taglio, colore e trattamenti professionali in un ambiente accogliente e rilassante.",
     ["Taglio e piega", "Colore e meches", "Trattamenti ricostruzione", "Acconciature sposa ed eventi", "Barba e taglio uomo"]),
    ("estetiste", "Bellezza e benessere", "Centro Estetico Armonia", "La bellezza è equilibrio",
     "Trattamenti viso e corpo, epilazione e nail art con prodotti professionali.",
     ["Trattamenti viso", "Massaggi e trattamenti corpo", "Epilazione tradizionale e laser", "Manicure e pedicure", "Pacchetti benessere"]),
    ("palestre", "Bellezza e benessere", "Palestra Energia", "Il tuo obiettivo, il nostro piano",
     "Sala pesi, corsi di gruppo e personal trainer: la prima prova è gratuita.",
     ["Sala pesi e cardio", "Corsi di gruppo", "Personal trainer", "Schede personalizzate", "Prima prova gratuita"]),
    ("scuole-danza-musica", "Bellezza e benessere", "Scuola Ritmo", "Danza e musica per tutte le età",
     "Corsi di danza e lezioni di strumento per bambini, ragazzi e adulti, dai 4 anni in su.",
     ["Danza classica e moderna", "Hip hop e balli di gruppo", "Pianoforte e chitarra", "Canto e teoria musicale", "Saggi e spettacoli di fine anno"]),
    # SALUTE PRIVATA
    ("dentisti", "Salute privata", "Studio Dentistico Sorriso", "Un sorriso sano è un sorriso felice",
     "Odontoiatria moderna e indolore per tutta la famiglia, prima visita con controllo completo.",
     ["Igiene e prevenzione", "Implantologia", "Ortodonzia invisibile", "Sbiancamento dentale", "Odontoiatria pediatrica"]),
    ("veterinari", "Salute privata", "Clinica Veterinaria Amici Fedele", "La salute dei tuoi amici animali",
     "Visite, vaccini, chirurgia e pronto soccorso veterinario con amore e professionalità.",
     ["Visite e vaccini", "Chirurgia e sterilizzazioni", "Esami e diagnostica", "Pronto soccorso", "Alimentazione e prevenzione"]),
    ("fisioterapisti", "Salute privata", "Studio Fisioterapia Movimento", "Torna a muoverti senza dolore",
     "Riabilitazione, terapia manuale e rieducazione posturale con piani personalizzati.",
     ["Riabilitazione post-infortunio", "Terapia manuale", "Rieducazione posturale", "Tecarterapia", "Massoterapia"]),
    ("studi-medici", "Salute privata", "Poliambulatorio Salute", "Specialisti vicini a te",
     "Visite specialistiche, esami diagnostici e check-up completi in un'unica struttura.",
     ["Visite specialistiche", "Ecografie ed esami diagnostici", "Check-up completi", "Certificati medici", "Prenotazioni rapide"]),
    # CASA E ARTIGIANI
    ("idraulici", "Casa e artigiani", "Idraulica Pronto Intervento", "Idraulico rapido e affidabile",
     "Installazioni, riparazioni e pronto intervento idraulico con preventivi gratuiti.",
     ["Pronto intervento perdite", "Installazione caldaie", "Ristrutturazione bagni", "Scarichi e disotturazioni", "Certificazioni e pratiche"]),
    ("elettricisti", "Casa e artigiani", "Elettro Service", "Impianti elettrici a regola d'arte",
     "Installazione, manutenzione e messa a norma di impianti elettrici civili e industriali.",
     ["Impianti elettrici nuovi", "Messa a norma e certificazioni", "Quadri e salvavita", "Illuminazione LED", "Pronto intervento guasti"]),
    ("serramentisti", "Casa e artigiani", "Serramenti Sicuri", "Finestre che isolano, casa che respira",
     "Infissi in PVC, alluminio e legno su misura, con posa certificata e detrazioni fiscali.",
     ["Finestre PVC e alluminio", "Porte blindate", "Tapparelle e zanzariere", "Sostituzione vetri", "Pratiche detrazioni fiscali"]),
    ("pulizie", "Casa e artigiani", "Pulizie Splendore", "Ambienti puliti, senza pensieri",
     "Pulizie per case, uffici e condomini: interventi una tantum o con abbonamento periodico.",
     ["Pulizie appartamenti", "Pulizie uffici e negozi", "Pulizie condominiali", "Pulizie post-ristrutturazione", "Sanificazione ambienti"]),
    ("traslochi", "Casa e artigiani", "Traslochi Rapidi", "Traslocare non è mai stato così facile",
     "Traslochi completi con smontaggio, imballaggio e trasporto in tutta Italia.",
     ["Traslochi abitazioni", "Traslochi uffici", "Imballaggio professionale", "Deposito mobili", "Trasporto pianoforti e casseforti"]),
    ("giardinieri", "Casa e artigiani", "Giardini Verdi", "Il tuo giardino, curato tutto l'anno",
     "Progettazione, realizzazione e manutenzione di giardini e aree verdi.",
     ["Progettazione aree verdi", "Manutenzione programmata", "Potature e abbattimenti", "Impianti di irrigazione", "Prati e siepi"]),
    # AUTO
    ("officine", "Auto", "Autofficina Sprint", "La tua auto in mani sicure",
     "Manutenzione, tagliandi e riparazioni multimarca con ricambi garantiti.",
     ["Tagliandi e manutenzione", "Diagnosi elettronica", "Freni e sospensioni", "Cambio olio e filtri", "Revisione pre-controllo"]),
    ("carrozzerie", "Auto", "Carrozzeria Nuova Linea", "Come nuova, in tempi rapidi",
     "Riparazioni di carrozzeria, verniciatura e gestione pratiche assicurative.",
     ["Verniciatura completa", "Riparazione ammaccature", "Lucidatura e detailing", "Gestione sinistri", "Auto sostitutiva"]),
    ("gommisti", "Auto", "Gomme & Ruote", "Sicurezza su ogni strada",
     "Vendita e montaggio pneumatici, convergenza ed equilibratura con deposito gomme.",
     ["Pneumatici nuovi e usati", "Montaggio ed equilibratura", "Convergenza", "Deposito gomme stagionale", "Riparazione forature"]),
    ("autosaloni", "Auto", "Autosalone Motori", "L'auto giusta ti sta aspettando",
     "Auto nuove e usate garantite, finanziamenti su misura e permuta del tuo usato.",
     ["Auto usate garantite", "Auto nuove e km 0", "Finanziamenti personalizzati", "Valutazione e permuta usato", "Consegna in tutta Italia"]),
    ("noleggi-auto", "Auto", "Noleggio Auto Facile", "Muoviti in libertà, senza pensieri",
     "Noleggio auto a breve e lungo termine, con consegna anche a domicilio.",
     ["Noleggio breve termine", "Noleggio lungo termine", "Furgoni e veicoli commerciali", "Consegna a domicilio", "Tariffe weekend speciali"]),
    # EVENTI
    ("location-matrimoni", "Eventi", "Villa Le Rose", "Il giorno più bello, nella cornice perfetta",
     "Location per matrimoni ed eventi con giardino, sala ricevimenti e catering interno.",
     ["Matrimoni e ricevimenti", "Eventi aziendali", "Battesimi e comunioni", "Allestimenti personalizzati", "Suite per gli sposi"]),
    ("catering", "Eventi", "Catering Sapori", "Il gusto dei tuoi momenti speciali",
     "Catering per matrimoni, eventi privati e aziendali con menu personalizzati.",
     ["Catering matrimoni", "Buffet e aperitivi", "Eventi aziendali", "Menu personalizzati", "Servizio completo con personale"]),
    ("fotografi", "Eventi", "Studio Fotografico Obiettivo", "Emozioni da rivivere per sempre",
     "Servizi fotografici e video per matrimoni, eventi e ritratti professionali.",
     ["Fotografia matrimoni", "Video e riprese con drone", "Ritratti e book fotografici", "Fotografia per aziende", "Stampe e album fine art"]),
    ("wedding-planner", "Eventi", "Sogno di Nozze", "Voi sognate, noi organizziamo",
     "Organizzazione completa del matrimonio: dal primo incontro al grande giorno.",
     ["Organizzazione completa", "Coordinamento del giorno", "Scelta fornitori", "Allestimenti e fiori", "Budget sotto controllo"]),
    # IMMOBILIARE E PROFESSIONISTI
    ("agenzie-immobiliari", "Immobiliare e professionisti", "Immobiliare Centro", "La casa giusta esiste: noi la troviamo",
     "Compravendita e affitti con valutazioni gratuite e assistenza fino al rogito.",
     ["Vendita immobili", "Affitti residenziali", "Valutazione gratuita", "Assistenza mutui", "Gestione pratiche notarili"]),
    ("amministratori-condominio", "Immobiliare e professionisti", "Amministrazioni Fiducia", "Il tuo condominio in buone mani",
     "Amministrazione condominiale trasparente, con rendiconti chiari e reperibilità reale.",
     ["Amministrazione ordinaria", "Assemblee e verbali", "Rendiconti trasparenti", "Manutenzioni programmate", "Gestione morosità"]),
    ("studi-tecnici", "Immobiliare e professionisti", "Studio Tecnico Progetto", "Dall'idea al cantiere, senza stress",
     "Progettazione, pratiche edilizie e direzione lavori per privati e aziende.",
     ["Progettazione edilizia", "Pratiche e permessi", "Direzione lavori", "Certificazioni energetiche", "Ristrutturazioni chiavi in mano"]),
    # ANIMALI
    ("toelettature", "Animali", "Toelettatura Zampe Felici", "Belli, puliti e coccolati",
     "Bagno, taglio e cura del pelo per cani e gatti, con prodotti delicati e naturali.",
     ["Bagno e asciugatura", "Taglio e tosatura", "Pulizia orecchie e unghie", "Trattamenti pelo lungo", "Toelettatura gatti"]),
    ("pensioni-cani", "Animali", "Pensione per Cani Bau Park", "Una vacanza anche per lui",
     "Pensione per cani con ampi spazi verdi, passeggiate quotidiane e tante coccole.",
     ["Soggiorni brevi e lunghi", "Asilo diurno", "Passeggiate quotidiane", "Foto e aggiornamenti ai proprietari", "Alimentazione personalizzata"]),
    ("maneggi", "Animali", "Maneggio Il Galoppo", "La libertà ha quattro zampe",
     "Lezioni di equitazione, passeggiate a cavallo e pensione completa per cavalli.",
     ["Lezioni per principianti ed esperti", "Passeggiate guidate", "Pensione cavalli", "Centri estivi per ragazzi", "Ippoterapia"]),
]

PERCHE = [
    ("Esperienza", "Anni di lavoro sul campo e clienti che tornano: la fiducia si costruisce con i fatti."),
    ("Preventivi gratuiti", "Sopralluogo e preventivo senza impegno, con prezzi chiari prima di iniziare."),
    ("Assistenza vera", "Ci trovi facilmente e rispondiamo in fretta, prima e dopo il lavoro."),
    ("Qualità garantita", "Materiali e lavorazioni selezionati, con garanzia su quanto realizzato."),
]

CSS = """
:root{--accent:ACCENT;--navy:#10243e;--ink:#1d2733;--bg:#f7f8fa;--card:#ffffff}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Georgia,'Times New Roman',serif;color:var(--ink);background:var(--bg);line-height:1.55}
a{text-decoration:none}
.topbar{position:fixed;top:0;left:0;right:0;z-index:50;background:var(--navy);color:#f3e3b3;font-size:14px;text-align:center;padding:8px 12px}
.topbar a{color:#ffd873;font-weight:bold;text-decoration:underline}
header{margin-top:52px;background:#fff;border-bottom:3px solid var(--accent);padding:16px 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
.logo{font-size:26px;font-weight:bold;color:var(--navy)}
.logo span{color:var(--accent)}
nav{display:flex;gap:16px;flex-wrap:wrap}
nav a{color:var(--navy);font-size:16px}
nav a:hover{color:var(--accent)}
.hero{background:linear-gradient(135deg,var(--navy),var(--accent));color:#fff;text-align:center;padding:64px 20px}
.hero h1{font-size:38px;margin-bottom:12px}
.hero p{font-size:18px;max-width:640px;margin:0 auto 24px}
.btn{display:inline-block;background:var(--accent);color:#fff;padding:13px 28px;border-radius:30px;font-size:17px;font-weight:bold;margin:4px}
.btn.light{background:#fff;color:var(--navy)}
section{max-width:1000px;margin:0 auto;padding:44px 20px}
h2{color:var(--navy);font-size:28px;margin-bottom:18px;text-align:center}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px}
.card{background:var(--card);border:1px solid #e2e6ec;border-top:4px solid var(--accent);border-radius:10px;padding:18px}
.card h3{color:var(--navy);font-size:18px;margin-bottom:8px}
.gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}
.tile{height:150px;border-radius:12px;background:linear-gradient(150deg,var(--accent),var(--navy));display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;padding:10px;gap:10px}
.shape{width:44px;height:44px;border:3px solid #fff;border-radius:50%}
.shape.sq{border-radius:8px}
.shape.dm{transform:rotate(45deg);border-radius:8px}
.tile p{font-size:15px}
.contact{text-align:center}
footer{background:var(--navy);color:#cfd8e3;text-align:center;padding:22px 16px;font-size:14px;margin-top:20px}
footer a{color:#ffd873}
@media(max-width:600px){.hero h1{font-size:29px}header{justify-content:center;text-align:center}nav{justify-content:center}}
"""

def pagina_sito(m):
    slug, cat, nome, hero_t, hero_s, servizi = m
    accent = ACCENT[cat]
    css = CSS.replace("ACCENT", accent)
    iniziali = "".join(w[0] for w in nome.replace("&", " ").split()[:2]).upper()
    servizi_html = "\n".join(
        f'      <div class="card"><h3>{html.escape(s)}</h3><p>Servizio professionale curato dal nostro staff, con la qualità che i nostri clienti ci riconoscono.</p></div>'
        for s in servizi)
    forme = ["", " sq", " dm"]
    galleria_html = "\n".join(
        f'      <div class="tile"><div class="shape{forme[i % 3]}"></div><p>{html.escape(s)}</p></div>'
        for i, s in enumerate(servizi[:4]))
    perche_html = "\n".join(
        f'      <div class="card"><h3>{html.escape(t)}</h3><p>{html.escape(d)}</p></div>'
        for t, d in PERCHE)
    return f"""<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(nome)} — Prototipo dimostrativo</title>
<style>{css}</style>
</head>
<body>
<div class="topbar">Prototipo dimostrativo realizzato da <strong>Siti Web &amp; Social Media Manager di Bisesi Gianluca</strong> — vuoi un sito così per la tua attività? <a href="{MAIN_SITE}">Sito vetrina 99€: scopri come</a></div>
<header>
  <div class="logo">{html.escape(nome)}</div>
  <nav>
    <a href="#home">Home</a><a href="#chi-siamo">Chi siamo</a><a href="#servizi">Servizi</a><a href="#galleria">Galleria</a><a href="#contatti">Contatti</a>
  </nav>
</header>
<div class="hero" id="home">
  <h1>{html.escape(hero_t)}</h1>
  <p>{html.escape(hero_s)}</p>
  <a class="btn" href="#contatti">Prenota / Contattaci</a>
  <a class="btn light" href="#servizi">Scopri i servizi</a>
</div>
<section id="chi-siamo">
  <h2>Chi siamo</h2>
  <p style="text-align:center;max-width:720px;margin:0 auto">{html.escape(nome)} è un'attività di esempio creata per mostrare come potrebbe essere il tuo sito: una pagina elegante, chiara e pensata per trasformare i visitatori in clienti. Qui andrebbero la tua storia, le tue foto e le recensioni dei tuoi clienti veri.</p>
</section>
<section id="servizi">
  <h2>I nostri servizi</h2>
  <div class="grid">
{servizi_html}
  </div>
</section>
<section id="galleria">
  <h2>Galleria</h2>
  <div class="gal">
{galleria_html}
  </div>
</section>
<section>
  <h2>Perché sceglierci</h2>
  <div class="grid">
{perche_html}
  </div>
</section>
<section id="contatti" class="contact">
  <h2>Contatti</h2>
  <p>{html.escape(nome)}<br>Via Esempio 12, 90018 Città (indirizzo dimostrativo)<br>Telefono: su richiesta</p>
  <p style="margin-top:16px">Vuoi anche tu un sito come questo per la tua attività?</p>
  <a class="btn" href="mailto:{EMAIL}">Scrivici: {EMAIL}</a>
  <a class="btn light" style="border:2px solid var(--accent);color:var(--navy)" href="{MAIN_SITE}">Visita il sito principale</a>
</section>
<footer>Prototipo dimostrativo — <a href="{MAIN_SITE}">Siti Web &amp; Social Media Manager di Bisesi Gianluca</a> · {EMAIL}</footer>
</body>
</html>
"""

def hub():
    blocchi = []
    for cat, accent in CATEGORIE:
        voci = [m for m in MESTIERI if m[1] == cat]
        cards = "\n".join(
            f'      <a class="card" href="{m[0]}/index.html"><h3>{html.escape(m[2])}</h3><p>{html.escape(m[3])}</p><p class="vai">Vedi il prototipo →</p></a>'
            for m in voci)
        blocchi.append(f"""  <h2 style="border-left:6px solid {accent};padding-left:10px;text-align:left">{html.escape(cat)}</h2>
  <div class="grid" style="margin-bottom:30px">
{cards}
  </div>""")
    corpo = "\n".join(blocchi)
    css = CSS.replace("ACCENT", "#b7791f") + "\n.card{display:block;color:var(--ink)}\n.vai{color:var(--accent);font-weight:bold;margin-top:8px}\n"
    return f"""<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Siti Prototipo per Categoria — Siti Web &amp; Social Media Manager di Bisesi Gianluca</title>
<style>{css}</style>
</head>
<body>
<div class="topbar">Prototipi dimostrativi realizzati da <strong>Siti Web &amp; Social Media Manager di Bisesi Gianluca</strong> — vuoi un sito così per la tua attività? <a href="{MAIN_SITE}">Sito vetrina 99€: scopri come</a></div>
<header>
  <div class="logo">Siti <span>Prototipo</span></div>
  <nav><a href="{MAIN_SITE}">Sito principale</a><a href="mailto:{EMAIL}">Contattaci</a></nav>
</header>
<div class="hero">
  <h1>35 siti prototipo, uno per ogni mestiere</h1>
  <p>Guarda come potrebbe essere il sito della tua attività: scegli la tua categoria e apri il prototipo. Il tuo, con nome, foto e testi veri, a 99€ una tantum.</p>
  <a class="btn" href="mailto:{EMAIL}">Richiedi il tuo sito</a>
</div>
<section>
{corpo}
</section>
<footer>Prototipi dimostrativi — <a href="{MAIN_SITE}">Siti Web &amp; Social Media Manager di Bisesi Gianluca</a> · {EMAIL}</footer>
</body>
</html>
"""

def main():
    assert len(MESTIERI) == 35, f"Attesi 35 mestieri, trovati {len(MESTIERI)}"
    slugs = [m[0] for m in MESTIERI]
    assert len(set(slugs)) == 35, "Slug duplicati!"
    for m in MESTIERI:
        cartella = os.path.join(BASE, m[0])
        os.makedirs(cartella, exist_ok=True)
        with open(os.path.join(cartella, "index.html"), "w", encoding="utf-8") as f:
            f.write(pagina_sito(m))
    with open(os.path.join(BASE, "index.html"), "w", encoding="utf-8") as f:
        f.write(hub())
    print(f"Creati: hub index.html + {len(MESTIERI)} siti prototipo in {BASE}")

if __name__ == "__main__":
    main()
