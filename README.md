# Schotresten Oefenen

Oefen met het beoordelen van schotresten: welke deeltjes tellen mee, wat zegt een hele bemonstering en kan er sprake zijn van besmetting? Elk antwoord wordt meteen nagekeken, met uitleg.

*English: practise judging gunshot residue: classify particles from an electron image and X-ray spectrum, read a whole sample and look for contamination in a case. Use the English button at the top right.*

![Een deeltje met de gekozen lijnen in het spectrum](docs/deeltje.png)

**Alle beelden, spectra en zaken zijn verzonnen. Er zit geen echt zaakmateriaal in.**

## Gebruiken

1. Download `Gunshot-Residue-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Deeltje*, *Bemonstering* of *Zaak*.

Installeren is niet nodig.

## Wat het kan

- **Deeltje:** zoek de elementen in een röntgenspectrum, bepaal de groep (karakteristiek, in aanmerking komend, los element of geen) en zeg of er een reden is om voorzichtig te zijn.
- **Bemonstering:** tel de karakteristieke en in aanmerking komende deeltjes op een stub en kies de bron die het best past: gewone munitie, gemarkeerde politiemunitie, remstof, vuurwerk of geen bron.
- **Zaak:** lees een tijdlijn en een tabel met stubs, ook van de agent, de politieauto en een blanco stub. Beoordeel daarna welke uitspraken volgen en welke niet.
- **Drie niveaus:** hogere niveaus hebben spectra zonder namen, meer ruis, minder deeltjes en meer mogelijke bronnen.
- **Codes:** een code zoals `P2-4821` geeft altijd dezelfde oefening, zodat je die kunt delen.

![Een zaak, nagekeken](docs/zaak.png)

## Waar je op moet letten

- Dit is oefenmateriaal. Gebruik het niet voor zaken.
- De energie van de pieken klopt met een tabel. De hoogte van de pieken, de ruis en de vorm van de deeltjes zijn een benadering.
- De aantallen deeltjes zijn eigen keuzes en zeggen niets over echte zaken.
- De groepen volgen een concept van ASTM E1588 uit 2020. De betaalde norm is niet ingezien.
- Een echt rapport geeft een waarschijnlijkheid bij twee hypothesen. Hier oefen je alleen of een uitspraak uit de gegevens volgt.
- Organische schotresten en schootsafstand zitten er niet in.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een schotrestendeskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- [NFI: Vakbijlage Schotrestenonderzoek (versie 2, april 2026)](https://www.forensischinstituut.nl/sites/default/files/bijlage/2026-05/Vakbijlage-Schotrestenonderzoek_v2-apr2026.pdf), voor categorie A en B, politiemunitie, de grens van zes uur en overdracht
- [OSAC: concept van ASTM E1588 (2020)](https://www.nist.gov/system/files/documents/2020/03/20/OSAC%20GSR%20SC%20E1588%20for%20SAC.pdf), voor de samenstellingen, de vorm en de waarschuwingen
- [SWGGSR: Guide for Primer Gunshot Residue Analysis (2011)](https://www.nist.gov/document/swggsr-guide-primer-gsr-analysis), voor hoofd- en bijelementen, overlappende pieken en vuurwerk
- [Tucker e.a. (2017)](https://doi.org/10.1016/j.forsciint.2016.11.024), voor remstof
- [Dalzell e.a. (2025)](https://doi.org/10.1111/1556-4029.70252), voor overdracht bij een aanhouding; alleen de samenvatting is gelezen
- [Dmitruk (2018)](https://problemykryminalistyki.policja.pl/download/34/458104/Studyofpossiblecontaminationofpoliceofficersandservicevehicleswithgunshotresidue.pdf), voor deeltjes op agenten en in politieauto's
- [XrayDB](https://github.com/xraypy/XrayDB), voor de energie van de pieken

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `residue.js` bevat de elementen, de groepen en het spectrum, `exercise.js` maakt de oefeningen en antwoorden, `draw.js` tekent en `app.js` doet de rest van het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter). Het lettertype is [Barlow](https://github.com/jpt/barlow) (SIL Open Font License, zie `barlow-LICENSE.txt`).

```
node --test       # tests; ze bepalen de antwoorden opnieuw uit de tabellen en het spectrum
node build.js     # maakt dist/Gunshot-Residue-Practice.html
node look.js      # maakt oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `residue.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, pas `release-notes.md` aan en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.
