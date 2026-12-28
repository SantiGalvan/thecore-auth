# 10. Prontezza del manufacturer per il CRA

Data: 2026-12-15

## Stato

Accettata

## Contesto

Il Cyber Resilience Act (Regolamento (UE) 2024/2847) applica i propri obblighi di segnalazione
(art. 14) dall'11 settembre 2026 e il resto dall'11 dicembre 2027. thecore-auth è MIT e pubblico su
npm, ma l'azienda lo incorpora, tramite SPOT-AUTH, nei prodotti che vende ai propri clienti: MyTask
Planner, MyTask Manutentore, MyReservation e MyTrack (i **downstream product**, `CONTEXT.md`).
L'azienda è quindi il manufacturer, e thecore-auth è un componente che deve mantenere sicuro per
tutto il tempo in cui quei prodotti sono supportati.

Prima di questa decisione il repository non aveva un `SECURITY.md`, né un support period
dichiarato, né una procedura per le vulnerabilità sfruttate attivamente, né protezioni su `main`.
La segnalazione privata di vulnerabilità di GitHub era già attiva. L'azienda non ha ancora indicato
chi invia le notifiche CRA.

MyTrack (Florim e Bancolini) usa l'autologin con il backend token e resterà su una versione 0.0.x
mentre viene costruito un nuovo MyTrack sui metodi di login sicuri previsti per la 1.0.0.

## Decisione

1. **Ruolo.** Il repository è mantenuto come componente di un manufacturer: produce ciò che i
   downstream product richiedono per la propria conformità (SBOM, VEX, support period, gestione
   delle vulnerabilità). La qualificazione giuridica è un'ipotesi che il responsabile CRA
   dell'azienda deve validare.
2. **Canali di segnalazione** in `SECURITY.md` (EN, con traduzioni IT ed ES sotto `docs/`):
   segnalazione privata di vulnerabilità di GitHub, più gli indirizzi del maintainer
   `santiagogalvancolorado@gmail.com` e `s.galvancolorado@bancolini.com`, finché un alias aziendale
   condiviso non li sostituisce o li affianca. Presa in carico entro 5 giorni lavorativi.
3. **Support period** (`CONTEXT.md`): ogni major riceve correzioni di sicurezza per cinque anni dalla
   sua prima release, anche dopo l'uscita di una major più recente; esteso se un downstream product
   viene venduto con un impegno più lungo.
4. **Maintenance line 0.0.x** (`CONTEXT.md`): l'ultima versione 0.0.x prima della 1.0.0 avvia un
   branch `maintenance/0.0.x`, pubblicato con un proprio dist-tag npm, che riceve correzioni di
   sicurezza e bug fix critici per cinque anni da quella versione, o meno se MyTrack migra prima.
   Branch e pubblicazione vengono configurati insieme alla 1.0.0.
   *(Modificata il 2026-12-28, #539: dalla 0.1.0 la linea precedente alla 1.0.0 è la 0.x (ADR 0009,
   decisione 6). L'ultima versione 0.x avvia la linea, su un branch `maintenance/0.x`. In tutto questo
   ADR, leggi "0.0.x" come "0.x".)*
5. **Gestione delle vulnerabilità** in `docs/en/security/` (traduzioni IT ed ES): triage e
   punteggio CVSS, tempistiche, GitHub Security Advisory e CVE, la comunicazione ai downstream
   product, un threat model e il percorso dell'art. 14: per una vulnerabilità sfruttata attivamente
   o un incidente grave il maintainer avvisa il responsabile CRA dell'azienda entro 24 ore, in modo
   che l'allerta precoce (24 h), la notifica (72 h) e il rapporto finale (14 giorni dopo la
   correzione) arrivino alla piattaforma unica di segnalazione ENISA. Finché il responsabile non è
   nominato, la procedura lo dichiara.
   *(Modificata il 2026-12-22: l'azienda ha un contatto CRA. Il maintainer riceve la segnalazione e
   la inoltra a quel contatto entro 24 ore dal momento in cui ne viene a conoscenza. I documenti
   pubblici indicano il ruolo, mai la persona o l'indirizzo.)*
6. **Ruleset su `main`**: pull request obbligatoria, check `test` verde e branch aggiornato, niente
   force push, niente cancellazione; nessuna approvazione obbligatoria (un solo maintainer non può
   approvare la propria pull request) e nessuna cronologia lineare (le pull request delle epic usano
   merge commit). L'admin del repository può aggirarlo, quindi `npm run increment-version*`
   continua a fare push del bump direttamente su `main` e `publish.yml` non cambia. Il ruleset è
   versionato come JSON nel repository.

## Opzioni considerate

- **Trattare thecore-auth come componente open source non monetizzato fuori dal CRA**: scartata.
  L'azienda vende prodotti che lo incorporano.
- **Supportare solo l'ultima major**: scartata. È sotto il minimo del CRA quando una major dura meno
  di cinque anni.
- **Nessuna manutenzione della linea 0.0.x**: scartata. MyTrack è un prodotto venduto e resterebbe
  senza correzioni.
- **Bump tramite pull request, o publish su tag `v*`**: scartata. Il bypass dell'admin lascia
  invariata la procedura di bump e publish.
- **Commit firmati obbligatori**: rimandata a un ticket successivo; richiede una chiave di firma in
  ogni ambiente che esegue commit, quello dell'agente compreso.

## Conseguenze

- Chi segnala può trovare come farlo, e i downstream product possono mostrare ai propri clienti come
  vengono gestite le vulnerabilità di questo componente.
- Ogni major costa cinque anni di correzioni di sicurezza; con l'ADR 0009 le major restano poche.
- Dalla 1.0.0 vengono mantenute due linee: la major corrente e `maintenance/0.0.x`.
- Nulla arriva su `main` senza una pull request e un check `test` verde, eccetto il bump dell'admin.
- La procedura dell'art. 14 resta incompleta finché l'azienda non nomina il proprio responsabile
  CRA. *(Risolto il 2026-12-22, vedi la decisione 5.)*
