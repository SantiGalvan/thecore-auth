# Politica di sicurezza

> **English version:** [SECURITY.md](../../SECURITY.md) | **Versión española:** [docs/es/SECURITY.md](../es/SECURITY.md)

thecore-auth è un componente di prodotti venduti ai clienti, quindi le vulnerabilità che lo
riguardano vengono gestite come il Cyber Resilience Act dell'UE richiede a un manufacturer. Come
viene gestita una segnalazione, passo per passo:
[gestione delle vulnerabilità](./security/vulnerability-handling.md).

## Segnalare una vulnerabilità

Segnala in privato. Non aprire una issue, una pull request o una discussione pubblica.

1. **Segnalazione privata di vulnerabilità di GitHub** (consigliata):
   [Segnala una vulnerabilità](https://github.com/SantiGalvan/thecore-auth/security/advisories/new).
   La segnalazione resta privata e viene tracciata come draft security advisory.
2. **Email**, se non hai un account GitHub: scrivi a entrambi gli indirizzi
   `santiagogalvancolorado@gmail.com` e `s.galvancolorado@bancolini.com`.

Includi, per quanto possibile:

- la o le versioni di thecore-auth interessate;
- una descrizione della vulnerabilità e del suo impatto;
- i passaggi o una proof of concept per riprodurla;
- se sai che viene sfruttata attivamente.

## Cosa succede dopo

| Passo | Entro |
|-------|-------|
| Presa in carico della segnalazione | 5 giorni lavorativi |
| Valutazione: confermata o respinta, con una severità (CVSS) | 10 giorni lavorativi |
| Correzione rilasciata, per severità critica e alta | 30 giorni dalla valutazione |

Le vulnerabilità di severità media e bassa vengono corrette in una release successiva. Ti teniamo
aggiornato fino all'uscita della correzione, pubblichiamo un GitHub Security Advisory (con un CVE
quando applicabile) e ti citiamo come autore della segnalazione, salvo tua richiesta contraria.

## Versioni supportate

| Versione | Correzioni di sicurezza |
|----------|-------------------------|
| Ultima versione 0.x | Sì, fino al rilascio della 1.0.0 |
| Qualsiasi versione precedente, 0.0.x compresa | No: aggiorna all'ultima versione 0.x |

Le correzioni escono come nuova patch dell'ultima versione; aggiorna a quella invece di aspettarti una
correzione su una minor o una patch più vecchia.

## Periodo di supporto

- **Ogni versione major** (dalla 1.0.0 in poi) riceve correzioni di sicurezza per **cinque anni
  dalla sua prima release**, anche dopo l'uscita di una major più recente.
- **Maintenance line 0.x**: quando esce la 1.0.0, l'ultima versione 0.x avvia una maintenance
  line, pubblicata con un proprio dist-tag npm, che riceve correzioni di sicurezza e bug fix critici
  per **cinque anni da quell'ultima versione 0.x**, o finché nessun prodotto supportato incorpora
  più la linea 0.x, se accade prima.

Un support period può essere esteso se un prodotto che incorpora thecore-auth viene venduto con un
impegno di supporto più lungo; questo file viene aggiornato quando accade.
