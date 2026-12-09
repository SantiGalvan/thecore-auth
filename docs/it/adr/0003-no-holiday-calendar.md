# 3. Il package non include un calendario delle festività

Data: 2026-12-09

## Stato

Accettata

## Contesto

Il package esportava `useCalendar`, un hook basato su `date-holidays` che elencava le festività
pubbliche di un paese e generava settimane, mesi e intervalli di giorni. `CalendarExample` lo
mostrava come demo, e la `Dashboard` predefinita (il `firstPrivateElement` di default di
`PackageRoutes`) renderizzava quella demo.

`date-holidays` era una dipendenza di runtime, quindi ogni app host la installava e la includeva
nel bundle: circa 675 kB minificati insieme ad `astronomia`, `moment` e `date-holidays-parser`,
che l'hook fosse usato o meno.

Durante il triage di #237 sono stati cercati i 184 progetti del gruppo GitLab aziendale (branch
predefinito e `release/3`). 15 di essi dipendono da `@dev/spot-auth`, che incapsula thecore-auth:

- `useCalendar` e `date-holidays` non compaiono in nessun file sorgente, ma solo in README,
  documenti di ricerca e lockfile.
- L'unico percorso a runtime è la demo: tre app di sviluppo/demo renderizzano `<PackageRoutes />`
  senza un `firstPrivateElement`, quindi mostrano la `Dashboard` predefinita. Ogni app di prodotto
  passa la propria pagina privata.

thecore-auth è pubblico su npm, quindi potrebbero esistere utenti esterni sconosciuti.

La suite di test (ADR 0002) aveva inoltre registrato due bug in questo codice: ricorrenze contate
come festività (#155) e una festività di un altro anno segnalata come non festiva (#157).

## Decisione

1. **Nessun calendario delle festività nel package.** `useCalendar` e `CalendarExample` vengono
   rimossi, `date-holidays` esce da `dependencies` e la `Dashboard` predefinita viene renderizzata
   senza sezione calendario.
2. **Una breaking change deliberata.** Rimuovere un export pubblico viola la regola secondo cui le
   modifiche restano retrocompatibili per le app host. L'eccezione è accettata perché nessun
   consumatore noto usa l'hook e il suo costo ricade su ogni app host.
3. **Nessuna API sostitutiva.** Un'app che ha bisogno delle festività installa `date-holidays`
   direttamente e chiama `new Holidays(country).getHolidays(year)`.
4. #155 e #157 vengono chiuse come `wontfix`: il codice che descrivono non esiste più.

## Opzioni considerate

- **Mantenere l'hook, rendendo `date-holidays` una peer dependency opzionale**: scartata; mantiene
  una API pubblica che nessuno usa e sposta l'onere dell'installazione su chi la usa.
- **Mantenere l'hook e correggere #155 e #157**: scartata; corregge codice senza utenti noti e
  mantiene il costo sul bundle.

## Conseguenze

- Le app host eliminano `date-holidays` e le sue dipendenze dall'installazione e dal bundle.
- Un utente esterno che importa `useCalendar` ottiene un errore di import all'aggiornamento; il
  changelog e le note di rilascio segnalano la rottura e indicano la migrazione.
- La `Dashboard` predefinita non mostra più un calendario come demo.
