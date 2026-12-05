# 2. Politica della suite di test per il codice esistente

Data: 2026-12-02

## Stato

Accettata

## Contesto

Ogni modifica futura passa da `/tdd`, ma il codice esistente in `src/` aveva solo due
file di test. Senza test su ciò che esiste già, una modifica TDD non ha nulla che
protegga il comportamento circostante, e i bug esistenti restano invisibili. Abbiamo
deciso di scrivere una suite di test per il codice esistente prima di ulteriori
modifiche, e abbiamo dovuto scegliere quanto sia rigorosa, come fa il mocking e cosa
succede quando un test scopre un bug.

## Decisione

1. **Copertura totale, raggiunta a cricchetto.** Ogni file in `src/` è nel perimetro,
   inclusi `App.jsx`, `main.jsx`, il codice demo e la pagina sperimentale Smart login;
   sono esclusi solo SVG, CSS e helper di test (`src/test/**`). La copertura è
   misurata con `@vitest/coverage-v8`. Le soglie salgono con
   `coverage.thresholds.autoUpdate` durante la costruzione della suite, così la
   copertura non può mai calare; l'ultimo ticket fissa il 100% su linee, funzioni,
   statement e branch e rimuove `autoUpdate`.
2. **Le esclusioni devono essere giustificate.** `/* v8 ignore */` è ammesso solo
   accanto a un commento che spieghi perché il codice non può girare sotto jsdom, o
   perché non può girare affatto. Il codice irraggiungibile viene escluso solo con un
   commento che rimanda alla sua issue `needs-triage`, `found-by-tests`, e l'esclusione
   viene rimossa quando quella issue è risolta.
   *(Modificata il 2026-12-03, #80: fissare il 100% prima delle correzioni richiede che
   nel frattempo venga escluso il codice irraggiungibile che la decisione 4 rimanda.)*
3. **Mock a livelli più integrazione con provider reali.** I test unitari di context,
   pagine e hook fanno il mock di `axiosInstance.js`, e fanno il mock dei context
   collaboratori tramite i loro hook. I flussi principali (login, autologin, logout,
   sessione con scadenza e infinita, route protette e admin, caricamento fallito di
   `config.json`) ricevono anche test di integrazione con l'albero di provider reale,
   mockato solo a livello di rete: `fetch` globale è sostituito da uno stub (carica
   `config.json`, fuori da axios), e `axios` è mockato in modo che la libreria reale e i
   suoi interceptor reali girino contro un adapter finto. Anche i test di
   `axiosInstance.js` usano la stessa giunzione di rete. L'integrazione quindi esercita
   i percorsi guidati dagli interceptor (ad es. 401 → logout) che un
   `axiosInstance.js` mockato nasconderebbe.
4. **La suite non modifica `src/`.** L'unica eccezione è un commento `v8 ignore`
   giustificato. Lo stato a livello di modulo (come l'istanza axios in cache) si
   reimposta con `vi.resetModules()` e import dinamici, non con export usati solo nei
   test. Il codice che non si può testare senza modificarlo riceve una issue
   `needs-triage`, `found-by-tests` e viene gestito insieme alle correzioni dei bug,
   dopo la suite.
5. **I bug vengono registrati, non corretti, mentre la suite viene scritta.**
   - Un *bug evidente* riceve un test `it.fails` che asserisce il comportamento
     corretto, con il numero di issue nel titolo, e una issue con label `bug`,
     `ready-for-agent`, `found-by-tests`. Quando la correzione arriva, `it.fails`
     diventa rosso e deve essere rimosso.
   - Un *comportamento dubbio* riceve un test normale che fissa il comportamento
     attuale, con un commento che rimanda a una issue con label `needs-triage`,
     `found-by-tests`; il maintainer decide se è voluto.
   - Le correzioni iniziano solo dopo il completamento della suite; il task Odoo
     viene creato quando inizia una correzione, non quando la issue viene aperta.
6. **I test girano in CI.** Un workflow `test.yml` esegue la suite a ogni PR verso
   `main`, e `publish.yml` esegue `npm test` prima della build.

## Opzioni considerate

- **Soglia ridotta o assente**: scartata; il maintainer vuole ogni file con logica o
  interazione testato, e un gate è l'unico modo per mantenerlo tale.
- **Soglia fissa al 100% fin dal primo giorno**: scartata; `npm test` resterebbe rosso
  per tutta la durata dell'attività.
- **Correggere i bug man mano che vengono trovati**: scartata; mescola la
  caratterizzazione con le modifiche di comportamento, quindi un test potrebbe essere
  scritto sul codice corretto senza mai dimostrare il bug originale.
- **Mock HTTP con MSW**: scartata a favore di `vi.mock`, coerente con i test esistenti.

## Conseguenze

- Ogni PR futura deve mantenere il 100% di copertura, quindi il nuovo codice arriva
  con i suoi test.
- I test `it.fails` nella suite sono intenzionali: ognuno è un bug aperto e tracciato.
- Le regole operative stanno in `docs/agents/testing.md`; questo ADR ne registra il
  perché.
