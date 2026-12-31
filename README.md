# Tiny Arcade 🎮 (Nederlands)

Eén kleine app met een menu vol eenvoudige spelletjes voor kinderen. Geen build, geen afhankelijkheden, werkt ook offline.

Het menu heeft tabbladen (Alles, Favorieten, Maken, Leren, Spelen, Samen), een rij *Laatst gespeeld* en een 🎲-knop die een willekeurig spel kiest. Houd een tegel lang ingedrukt om er een ⭐ favoriet van te maken.

**Maken:** Tiny Band, Tiny Artist, Stickers, Piano, Aankleden, Blokken bouwen, Treintje, Gekke stemmen, Vuurwerk & zand
**Leren:** Kleuren, Ballonnenfeest (alleen of met 2 tot 4 spelers), Dierengeluiden, Vormen & sorteren, Patronen, Verbind de stippen, Puzzel, Memory, Zoek de verschillen
**Spelen:** Bellen knallen, Doolhof, Mollen meppen, Doe mij na, Autorijden, Vissen, Verstoppertje, Dieren voeren, Tuintje, Mijn huisdiertje
**Samen:** Boter, kaas en eieren, Vier op een rij

## Voor ouders (⚙️)
Houd de knop 3 seconden ingedrukt. Daar zet je *Stille plek* aan (voor in een restaurant: het geluid gaat op slot en het menu toont alleen rustige spelletjes die zonder geluid werken), en *Kleurenblind-modus* (kleuren krijgen ook een plaatje of teken), *Grote knoppen*, *Rustige modus* (minder effecten) en *Trillen* aan of uit, en kun je records wissen.

## Niveaus
De meeste spelletjes beginnen met een keuze: 🐣 Makkelijk, 🐰 Gemiddeld of 🦁 Moeilijk. Het spel onthoudt de laatste keuze; met de dierenknop bovenaan wissel je tijdens het spelen. Op Makkelijk blijft het doolhof klein en wordt het niet moeilijker.

Gekke stemmen gebruikt de microfoon: de eerste keer vraagt de telefoon toestemming (werkt alleen via https, zoals GitHub Pages).

## Online zetten (GitHub Pages)
1. Maak een nieuwe GitHub-repo en upload alles uit deze map (laat de map `games` zoals ze is).
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
3. Na een minuutje staat de site op `https://<jouw-gebruikersnaam>.github.io/<repo-naam>/`.

## Op de iPhone zetten
Open de site in **Safari** → knop Delen → **Zet op beginscherm**.
Tip: Instellingen → Toegankelijkheid → Begeleide toegang houdt een kind in de app.

## Opbouw
- `index.html` – hoofdmenu
- `shared.js` / `shared.css` – geluid, kopbalk, startscherm en effecten die de spelletjes delen
- `games/*.html` – één bestand per spel
- `sw.js` – offline cache (voeg nieuwe spelbestanden toe aan de lijst als je spelletjes toevoegt)
