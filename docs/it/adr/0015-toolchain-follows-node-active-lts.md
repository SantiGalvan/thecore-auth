# 15. La toolchain segue l'Active LTS di Node

Data: 2026-12-21

## Stato

Accettato. Sostituisce la scelta di "Node 24" dell'epic sulle major della toolchain di sviluppo (#398).

## Contesto

Il dev container e i quattro workflow GitHub Actions (`test`, `publish`, `supply-chain-report`,
`nightly-supply-chain`) giravano su Node 24, entrato in Maintenance il 2026-10-20. Node 26 è
diventato Active LTS il 2026-10-28 (Maintenance dal 2027-10-20, fine vita 2029-04-30). Il team
MyReservation, su Node 24, ha proposto Node 26 come base di ogni prodotto dal 2027 (Odoo #7432). Da
Node 27 in poi, Node.js rilascia una major l'anno e la promuove a LTS ogni ottobre.

Il pacchetto gira nel browser e non dichiara `engines`: la versione di Node è una scelta della
toolchain (build, test, lint, controlli di supply-chain, publish) e non raggiunge le app host.

## Decisione

1. **Active LTS.** Il dev container e ogni workflow girano sulla major di Node che è Active LTS:
   oggi Node 26. Dev e CI usano la stessa major, verificato da `scripts/workflowActions.test.js`.
2. **Major dell'immagine fissata.** Il dev container usa
   `mcr.microsoft.com/devcontainers/javascript-node:<image major>-<node major>-<debian>`
   (oggi `5-26-trixie`), così una nuova release dell'immagine non può cambiare la base o gli
   strumenti inclusi senza preavviso.
3. **Rivista ogni ottobre.** Quando una nuova major diventa Active LTS (prossima: Node 27 il
   2027-10-20), il passaggio segue il normale workflow (AGENTS.md §1). Un task Odoo di revisione
   annuale, in scadenza il 2027-10-31, lo ricorda.
4. **Nessun campo `engines`.** Le app host scelgono il proprio Node; questa decisione vincola solo
   la toolchain del repository.

## Opzioni considerate

- **Restare su Node 24 fino alla fine vita (2028-04-30)**: scartata; la Maintenance riceve solo
  fix critici e i prodotti aziendali stanno convergendo su Node 26.
- **Seguire Current (major dispari)**: scartata; una major Current vive sei mesi e le dipendenze
  spesso restano indietro.
- **Tag immagine flottante (`26-trixie`)**: scartata; la major dell'immagine può cambiare la base
  Debian o gli strumenti installati senza un commit in questo repository.

## Conseguenze

- Un solo aggiornamento della toolchain all'anno, nella revisione di ottobre; una dipendenza del
  lockfile il cui `engines` esclude la nuova major blocca il passaggio finché non viene risolta.
- `AGENTS.md` §3 indica la major corrente; le sue traduzioni IT/ES seguono al prossimo version bump.
- Il template di deploy GitLab passa a Node 26 separatamente (#448).
