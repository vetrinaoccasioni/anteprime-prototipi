#!/usr/bin/env python3
# Invio blocco P1 dal server netcup — mittente info@invictussicilia.shop
import smtplib, time, os
from email.message import EmailMessage

DEST = [
 {
  "email": "info@giommisystem.it",
  "nome": "Vendrosella",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@albergocasetta.it",
  "nome": "Albergo Casetta",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@villalabor.it",
  "nome": "Villa Labor",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@agriturismovillarosa.com",
  "nome": "Villa Rosa",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@villadicarlo.it",
  "nome": "Thermal Residence",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@ristorantedelcastello.it",
  "nome": "Del Castello",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@agriturismocasadelsole.it",
  "nome": "Casa Del Sole",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@villacasula.com",
  "nome": "B&B Villa Casula",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@ilmontale.it",
  "nome": "Il Montale Country Resort",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@valledelmetaurocountryhouse.it",
  "nome": "Valle Del Metauro Country House",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@borgomontemaggiore.it",
  "nome": "Ristorante Albergo Borgo Montemaggiore",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@villatombolina.it",
  "nome": "Villa Tombolina",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelristoranteausonia.it",
  "nome": "Ausonia",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@piccolohotelsancristoforo.com",
  "nome": "Piccolo Hotel San Cristoforo",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@agriturismobacchiocchi.it",
  "nome": "Agriturismo Bacchiocchi Isabella",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@agriturismoilcoloredelgrano.it",
  "nome": "Il Colore Del Grano",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "ada@villafonti.com",
  "nome": "Villa Fonti",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@orizzontepeglio.it",
  "nome": "L'Orizzonte",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@sangiuseppeagriturismo.it",
  "nome": "Agriturismo San Giuseppe",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@agriturismoitremori.it",
  "nome": "I Tre Mori",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "imagnoni@imagnoni.com",
  "nome": "B&B Van Hamburg Annelies",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "contact@malatesta-maison.com",
  "nome": "Malatesta Maison",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@fattoriasantonofrio.it",
  "nome": "Agriturismo Fattoria Sant'Onofrio",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@losgorzolo.it",
  "nome": "Lo Sgorzolo",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@studiopasqui.com",
  "nome": "Ostaria La Pergola",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@vecchiaquercia.it",
  "nome": "Alla Vecchia Quercia",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@villagirasole.it",
  "nome": "Villa Girasole",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelfigaro.it",
  "nome": "Hotel Figaro",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelgala.it",
  "nome": "Hotel Gala",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "peppennadia14@vodafone.it",
  "nome": "B&B Da Peppennadia",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@immobiliaretriestepesaro.it",
  "nome": "Spada Domenico",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@ambassadorpesaro.it",
  "nome": "Hotel Ambassador",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelnautilus.it",
  "nome": "Nauhome Dependance Hotel Nautilus",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "by.corallonistaff@coppola.it",
  "nome": "Borsella Anna Maria",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@campingmarinella.it",
  "nome": "Spiaggia Camping Marinella",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "alberto@laber.it",
  "nome": "Baranova Yelena",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "expoemanuela@composit.it",
  "nome": "Beligotti Emanuela",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelmajesticpesaro.com",
  "nome": "Hotel Majestic",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hmed.it",
  "nome": "Mediterraneo",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelmetropol.it",
  "nome": "Metropol",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelnapoleonpesaro.it",
  "nome": "Hotel Napoleon",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info.nautilus@edenhotels.it",
  "nome": "Nautilus",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelnettunopesaro.it",
  "nome": "Hotel Nettuno",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelperticari.com",
  "nome": "Perticari",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelplaza.pu.it",
  "nome": "Plaza",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@rivazzurrahotel.it",
  "nome": "Rivazzurra",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "savoy@viphotels.it",
  "nome": "Savoy",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "info@hotelspiaggia.com",
  "nome": "Spiaggia",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "glauco@sylviahotel.it",
  "nome": "Sylvia",
  "slug": "hotel-bb",
  "loc": null
 },
 {
  "email": "mail@hotelathena-pesaro.com",
  "nome": "Athena",
  "slug": "hotel-bb",
  "loc": null
 }
]
FROM_ADDR = "info@invictussicilia.shop"
FROM_NAME = "Gianluca Bisesi \u2014 Siti Web & Social Media Manager"
REPLY = "gianlucabisesi01@gmail.com"
SUBJECT = "Un sito vetrina e i social gestiti per la sua attivit\u00e0 \u2014 preventivo gratuito"
SITE = "https://gianlucabisesisocialmediamanager.space"
IMG = SITE + "/img/locandine-email/"
PDF = "/root/presentazione.pdf"
ESITO = "/root/esito-p1.txt"

def corpo(nome, slug):
    if slug:
        proto = ("Per farle vedere un esempio concreto, ho preparato una pagina di esempio "
                 "per il suo settore: https://anteprime.gianlucabisesisocialmediamanager.space/"
                 + slug + "/ \u2014 e qui trova tutti i settori: " + SITE + "/prototipi.html")
    else:
        proto = ("Per farle vedere esempi concreti, nella pagina Prototipi del mio sito trova "
                 "le pagine di esempio gi\u00e0 pronte per ogni settore: " + SITE +
                 "/prototipi.html \u2014 quella del suo settore le mostra subito come potrebbe "
                 "presentarsi la sua attivit\u00e0.")
    return f"""Buongiorno {nome},

sono Gianluca Bisesi, Siti Web & Social Media Manager. Aiuto le attivit\u00e0 come la sua a farsi trovare dai clienti su internet, con strumenti semplici e prezzi chiari, senza sorprese.

Ecco cosa posso fare per lei:
\u2022 Sito web vetrina professionale: 99 euro per sempre (non un abbonamento: il sito \u00e8 suo), con 3 caselle email incluse
\u2022 Gestione dei social (Facebook, Instagram, TikTok): 99 euro al mese
\u2022 Pacchetto completo sito + social: 150 euro al mese
Tutti i prezzi sono IVA inclusa, con fattura.

{proto}

Novit\u00e0 fino al 31 dicembre: email marketing con 5.000 invii al mese a 30 euro al mese.

Se vuole, le preparo un preventivo gratuito e senza impegno, su misura per la sua attivit\u00e0: basta rispondere a questa email.

In allegato trova la mia presentazione completa.

Un cordiale saluto
Gianluca Bisesi \u2014 Siti Web & Social Media Manager
Telefono: 379 160 7767
Email: gianlucabisesi01@gmail.com
Sito: {SITE}

\U0001F512 I tuoi dati sono al sicuro: li uso solo per rispondere alla tua richiesta e per proporti i miei servizi. Non li cedo a nessuno, per nessun motivo.
Per non ricevere pi\u00f9 email come questa, risponda con la parola STOP.
Per autorizzarmi a ricontattarla con offerte e novit\u00e0, risponda con S\u00cc, AUTORIZZO: in questo modo posso scriverle ancora per proporle i miei servizi.

Non vuole pi\u00f9 ricevere le nostre email? Risponda a questa email scrivendo STOP e non le scriveremo pi\u00f9."""

def html_body(testo, loc):
    import html as H, re
    esc = H.escape(testo)
    esc = re.sub(r"(https://[^\s<]+)", r'<a href="\1">\1</a>', esc)
    parti = esc.split("\U0001F512")
    prima = parti[0].replace("\n", "<br>\n")
    blocco = ""
    if loc:
        blocco = ('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;"><tr>'
                  '<td width="50%" style="padding:4px;"><a href="' + SITE + '/"><img src="' + IMG + 'locandina-servizi.jpg" alt="Siti Web &amp; Social Media Manager - di Bisesi Gianluca" width="300" style="width:100%;max-width:300px;height:auto;border:0;display:block;"></a></td>'
                  '<td width="50%" style="padding:4px;"><a href="https://anteprime.gianlucabisesisocialmediamanager.space/' + loc + '/"><img src="' + IMG + 'locandina-' + loc + '.jpg" alt="Esempio per il suo settore" width="300" style="width:100%;max-width:300px;height:auto;border:0;display:block;"></a></td>'
                  '</tr></table>')
    else:
        blocco = ('<div style="text-align:center;margin:18px 0;"><a href="' + SITE + '/"><img src="' + IMG + 'locandina-servizi.jpg" alt="Siti Web &amp; Social Media Manager - di Bisesi Gianluca" width="300" style="width:100%;max-width:300px;height:auto;border:0;"></a></div>')
    resto = ("\U0001F512" + parti[1]).replace("\n", "<br>\n") if len(parti) > 1 else ""
    return ('<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222;max-width:640px;">'
            + prima + blocco + resto + "</div>")

ok = err = 0
with open(ESITO, "a") as log:
    for r in DEST:
        msg = EmailMessage()
        msg["From"] = f"{FROM_NAME} <{FROM_ADDR}>"
        msg["To"] = r["email"]
        msg["Reply-To"] = REPLY
        msg["Subject"] = SUBJECT
        txt = corpo(r["nome"], r["slug"])
        msg.set_content(txt)
        msg.add_alternative(html_body(txt, r["loc"]), subtype="html")
        if os.path.exists(PDF):
            with open(PDF, "rb") as f:
                msg.add_attachment(f.read(), maintype="application", subtype="pdf",
                                   filename="Presentazione Gianluca Bisesi.pdf")
        try:
            with smtplib.SMTP("localhost", 25, timeout=30) as s:
                s.send_message(msg)
            print("OK", r["email"]); log.write("OK " + r["email"] + "\n"); ok += 1
        except Exception as e:
            print("ERR", r["email"], repr(e)); log.write("ERR " + r["email"] + " " + repr(e) + "\n"); err += 1
        log.flush()
        time.sleep(25)
print("FINE ok=%d err=%d" % (ok, err))
