# 11. Audit a ogni severità, con VEX

Data: 2026-12-15

## Stato

Accettata

## Contesto

L'ADR 0007 blocca il publish e la run notturna sugli advisory high e critical delle dipendenze
runtime. Il CRA (Allegato I) richiede che un prodotto sia immesso sul mercato senza vulnerabilità
note sfruttabili, quindi nemmeno gli advisory low e moderate possono essere ignorati in silenzio.
Bloccare a ogni severità senza un modo per registrare "presente ma non sfruttabile qui" fermerebbe i
rilasci per advisory che non si applicano. Il 2026-12-15 le dipendenze runtime non hanno alcun
advisory, a nessuna severità.

## Decisione

1. **Soglia**: `npm run audit:runtime` fallisce su qualsiasi advisory, di qualsiasi severità, su una
   dipendenza runtime non coperta da una dichiarazione VEX valida. Le pull request restano in sola
   segnalazione, il publish e la run notturna bloccano, come nell'ADR 0007.
2. **File VEX**: `vex.cdx.json` nella radice del repository, in CycloneDX VEX. Ogni dichiarazione
   indica l'advisory, il pacchetto interessato, `analysis.state` (`not_affected`,
   `false_positive`, …), `analysis.justification` e `analysis.detail`, e una property
   `thecore:expires` con una data.
   *(Modificata il 2026-12-15, #379: l'advisory è il suo id GHSA e il pacchetto un purl npm
   `pkg:npm/<nome>[@<versione>]` in `affects`. Solo `not_affected` e `false_positive` coprono un
   advisory; una dichiarazione valida in un altro stato, come `exploitable` o `in_triage`, lo lascia
   bloccante.)*
3. **Il VEX viene controllato come la policy sulle licenze**: una dichiarazione scaduta, o senza
   justification, detail o scadenza, fa fallire l'audit; una dichiarazione scaduta va rivalutata.
4. **Release evidence**: il file VEX è allegato alla GitHub Release come
   `thecore-auth-X.Y.Z.vex.cdx.json`, il quinto asset dell'ADR 0008.
   *(Modificata il 2026-12-22: viene allegato anche il report dell'audit,
   `thecore-auth-X.Y.Z-audit.json`, che elenca le dichiarazioni applicate; gli asset sono ora sette,
   vedi ADR 0008.)*

## Opzioni considerate

- **Bloccare da moderate in su, segnalare low**: scartata; lascia advisory noti non gestiti.
- **Ogni severità senza VEX**: scartata; un advisory che non si applica potrebbe essere rimosso solo
  da un aggiornamento che potrebbe non esistere.
- **OpenVEX**: scartata; l'SBOM è già CycloneDX, e un unico formato mantiene unico il tooling.

## Conseguenze

- Ogni advisory su una dipendenza runtime è o corretto o spiegato, con una scadenza, in un file
  rivisto.
- I downstream product ricevono, con ogni versione, le dichiarazioni di cui hanno bisogno per la
  propria gestione delle vulnerabilità.
- L'audit blocca più spesso; la issue notturna `supply-chain` lo segnala la mattina dopo.
- L'elenco degli asset della Release dell'ADR 0008 sale a cinque nomi, e restano un contratto.
  *(2026-12-22: sette, con i report dell'audit e delle licenze; vedi ADR 0008.)*
