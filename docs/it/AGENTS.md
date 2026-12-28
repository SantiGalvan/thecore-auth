# AGENTS.md — Guida per l'Agente AI

<!-- target-only -->
> ⚠️ **Traduzione non vincolante.** Può essere in ritardo rispetto alla versione inglese, che fa
> sempre fede: viene risincronizzata a ogni version bump. In caso di differenze, segui
> [AGENTS.md](../../AGENTS.md).
<!-- /target-only -->

> **Questo file è legge.** Ogni agente che opera su questo repository lo legge prima di qualsiasi azione
> e lo segue **senza eccezioni**. Non esistono "casi speciali" che giustificano deviazioni.

> **English version:** [../../AGENTS.md](../../AGENTS.md) | **Versión española:** [../es/AGENTS.md](../es/AGENTS.md)

---

## 0. SKILL

Le skill arrivano dal plugin di Matt Pocock `skills-for-real-engineers@anthropic-plugin-directory`,
dichiarato in `.claude/settings.json` (`enabledPlugins`) e aggiornato automaticamente dalla directory
dei plugin di Anthropic. Il setup una tantum del repo (`/setup-matt-pocock-skills`) è già fatto; il
risultato è qui sotto. Se le skill mancano, chiedi all'utente di controllare `/plugin`.

Le skill si dividono in base a **chi le invoca**:

- **Solo utente** (`disable-model-invocation: true`, l'agente non può chiamarle): quando uno step ne
  nomina una, fermati e dai all'utente il comando esatto da incollare, con l'argomento già compilato
  (es. "Lancia `/implement #50`"). Prosegui con quello step solo dopo che l'utente l'ha lanciato.

  | Skill | Quando |
  |-------|--------|
  | `/grill-with-docs` | Step 1 di ogni modifica: intervista, aggiorna `CONTEXT.md` + ADR |
  | `/grill-me` | Grilling di solo design, senza codebase |
  | `/to-spec` → `/to-tickets` | Build multi-sessione: issue PRD, poi issue a fette verticali |
  | `/implement` | Esegue una singola issue, sessione nuova |
  | `/handoff` | Passa il contesto a una nuova sessione |
  | `/triage` | Bug/richiesta esterna in entrata |
  | `/improve-codebase-architecture` | Passata di approfondimento nei tempi morti |
  | `/wayfinder` | Pianifica lavoro troppo grande per una sessione |
  | `/ask-matt` | Non sai quale skill usare |

- **Invocabili dall'agente** (tool Skill, prefisso `mattpocock-skills:`): `tdd` (ogni
  implementazione), `diagnosing-bugs`, `prototype`, `research`, `domain-modeling`,
  `codebase-design`, `code-review` (sempre con il prefisso: esiste un `/code-review` built-in),
  `resolving-merge-conflicts`, `wizard`, `grilling`, `writing-for-agents` (prima di modificare
  questo file o una skill).

### Issue tracker

Le issue vivono su GitHub Issues (github.com/SantiGalvan/thecore-auth), tramite la CLI `gh`. Le PR esterne non sono una superficie di triage. Vedi `docs/agents/issue-tracker.md`.

### Label di triage

Vocabolario di label di default (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) — distinto dalle label di tipo issue di GitHub in §2.5. Vedi `docs/agents/triage-labels.md`.

### Documentazione di dominio

Single-context: `CONTEXT.md` nella root del repo (creato in modo lazy), ADR in `docs/en/adr/` (primari) con `docs/it/adr/` come traduzione italiana. Vedi `docs/agents/domain.md`.

---

## 1. FLUSSO DI LAVORO — OBBLIGATORIO PER OGNI RICHIESTA DI MODIFICA

> ⚠️ **STOP.** Ogni richiesta di aggiungere, modificare o rimuovere **qualsiasi cosa** segue il
> workflow della sua classe (§1.0). L'unico percorso leggero è `trivial`, e solo dopo la conferma
> del maintainer.

### 1.0 Classifica la richiesta prima di tutto

| Tipo | Ambito | Workflow |
|------|--------|----------|
| `code` | `src/`, bump major delle dipendenze, test | Step 1–5 |
| `config` | `public/config.json`, `vite.config.js`, `.devcontainer/devcontainer.json` | Step 1–5 |
| `docs` | `AGENTS.md`, `docs/agents/`, `.claude/skills/`, `.claude/agents/`, hook in `.claude/settings.json`; modifiche sostanziali a `README.md`/`DOCUMENTATION_*` | Step 1–5 |
| `trivial` | Nessun cambiamento di comportamento osservabile: refusi, formulazione dei docs, commenti, formattazione, bump patch/minor delle dipendenze | Solo Step 4 e 4.5 |

`config` e `docs` seguono il workflow completo perché cambiano il comportamento a runtime o ciò che
farà ogni futura sessione AI — stesso rischio del codice.

**`trivial`** — l'agente lo propone; il maintainer lo conferma prima di iniziare qualsiasi lavoro.

- **Esclusi, qualunque sia la dimensione**: logica in `src/`, `public/config.json`, ogni percorso
  della riga `docs`. Le modifiche sostanziali al README (nuove sezioni, API documentata per la prima volta)
  sono `docs`.
- **Verifica**: nessun nuovo test, ma `npm test` e `npm run lint` passano prima del push.
- **Escalation**: se la modifica supera il confine durante il lavoro, fermati e dai al maintainer
  "Esegui `/grill-with-docs`" pronto da incollare; il lavoro continua sullo stesso branch e issue.
- **PR di Dependabot**: leggi `docs/agents/dependabot.md` prima di classificarne una — quando è
  `trivial`, cosa vale ancora, quando va in escalation.

### 1.1 Flusso principale: idea → rilascio

```
STEP 1 ─ /grill-with-docs (solo utente)
          Intervista finché ogni domanda aperta è risolta; aggiorna CONTEXT.md e ADR inline.

STEP 2 ─ Si può chiarire tutto in conversazione?
          NO → /prototype (usa e getta) → /handoff → torna allo STEP 1

STEP 3 ─ Build multi-sessione? (> 1 issue, > 1 componente, stima > 2h)
          SÌ → /to-spec → /to-tickets (apre l'epic, §2.10), poi una NUOVA sessione per
                issue con /implement
          NO → /implement nella stessa finestra di contesto

STEP 4 ─ Git workflow (§2): issue + task Odoo, feature branch, commit atomici, PR draft, stop.

STEP 4.5 ─ Changelog (§2.9) — fatto prima di ogni push.

STEP 5 ─ /tdd — red-green-refactor; una issue si chiude solo con un test che passa.
```

`trivial` salta gli STEP 1–3 e 5 e mantiene lo STEP 4 (issue, task principale Odoo, branch, PR
draft) e lo STEP 4.5 (changelog).

### 1.2 On-ramp: bug e richieste in entrata

Bug report e richieste di funzionalità esterne passano prima da `/triage`; solo le issue marcate
`ready-for-agent` entrano nel flusso principale allo STEP 1.

Una **vulnerabilità** (segnalata, consegnata o trovata) va in una draft security advisory invece
che in `/triage` e nel tracker pubblico: **leggi `docs/agents/security-incident.md` prima di
qualsiasi altra azione su di essa**.

### 1.3 Manutenzione del codebase

Tra un task e l'altro: `/improve-codebase-architecture`. Ogni opportunità trovata rientra allo STEP 1.

### 1.4 Regole di igiene del contesto

- Mantieni gli STEP 1–3 in **una sola finestra di contesto** senza compattare.
- Ogni `/implement` parte da un contesto **nuovo**, con PRD + issue come unico input.
- Vicino ai ~120k token, `/handoff` verso una nuova sessione. `/compact` solo tra fasi completate.

---

## 2. GIT WORKFLOW — FLUSSO TRUNK-BASED (OBBLIGATORIO)

### 2.1 Regola zero

Ogni modifica, per quanto piccola, vive su un **feature branch** creato da `main` e arriva su `main`
solo tramite una PR draft (§2.7); un ticket di una spec multi-ticket arriva su `main` tramite il
suo epic (§2.10). Il version bump è l'unica eccezione: i suoi commit di documentazione (note di
rilascio, traduzioni di AGENTS.md, numeri di versione) e il commit della versione vanno direttamente
su `main`, i docs con l'approvazione scritta del maintainer (`docs/agents/release-tracking.md`
§"Version bump"). Controlla `git branch --show-current` prima di toccare qualsiasi file. Un ruleset
GitHub lo impone su `main`, con un bypass admin per il version bump: **leggi
`docs/agents/main-ruleset.md` prima di modificare il ruleset o il nome del job del workflow `test`**.

### 2.2 Naming dei branch

`<tipo>/<descrizione-breve-kebab-case>`, con tipo tra `feature/`, `fix/`, `chore/`, `refactor/`,
`docs/`, `test/`, `hotfix/` (fix urgente in produzione, richiede approvazione umana).
Esempio: `fix/autologin-fallback-redirect`.

### 2.3 Workflow step-by-step

1. Fai lo staging con `git add -p` (mai `git add .`); un commit = una modifica logica.
2. Prima del push: `git fetch origin main && git rebase origin/main`.
3. `git push -u origin <branch>`, poi `gh pr create --base main --draft`.

### 2.4 Conventional Commits — formato obbligatorio

```
<type>(<scope>): <descrizione imperativa in inglese>

types: feat | fix | chore | refactor | docs | test | ci | perf | revert
scope: modulo o area (es. auth, config, modal, login, hooks, deps)
breaking: feat(auth)!: … oppure un footer BREAKING CHANGE:
```

### 2.5 GitHub Issues — tracciamento di issue e task (OBBLIGATORIO)

Ogni modifica ha una GitHub Issue (vedi `docs/agents/issue-tracker.md` per l'uso di `gh`), **e** un
task Odoo (§2.6) — entrambi, mai uno al posto dell'altro.
Finché la sua advisory non è pubblicata, il fix di una vulnerabilità ha la sua draft security
advisory al posto della GitHub Issue (`docs/agents/security-incident.md`).

- **Label di tipo**: `bug`, `enhancement`, `documentation`, `refactor` o `chore`.
- **Ciclo di vita**: verifica o crea la issue prima di iniziare; referenziala nei commit (`#123`);
  chiudila dalla descrizione della PR (`Closes #123`).
- **Tracciabilità**: prima di chiudere una sessione, verifica che ogni modifica sia tracciata in
  entrambi i sistemi e crea ciò che manca.

### 2.6 Odoo Project — tracciamento sprint (OBBLIGATORIO)

Ogni GitHub Issue ha anche un task Odoo nel progetto **"Sviluppo Sprint"**. **Delega ogni
operazione Odoo al subagent `odoo-tracker`**: dagli un'azione di alto livello ("create main task for
issue #N titled X", "close task #N and create the release subtask with branch/commit/PR") e usa gli id
e i link che restituisce in commit, changelog e PR. Il subagent legge da sé le convenzioni in
`docs/agents/release-tracking.md`; apri quel file solo per modificarle. Regole base, per sapere cosa
chiedergli:

- Prefisso `THECORE-AUTH: `; tocca solo i task con questo prefisso.
- Task principale per implementazione + un subtask per GitHub Issue, in italiano, assegnati
  all'utente Odooly autenticato, nella colonna dello sprint corrente (mai Backlog). Una modifica
  `trivial` ha solo il task principale.
- Alla chiusura di un task principale, crea anche il suo subtask nel container aperto
  `THECORE-AUTH: Release X.Y.Z`. Il task principale di un epic si chiude solo dopo che il maintainer
  ha fatto il merge dell'epic in `main`.
- `~/.odooly/odooly.ini` contiene le credenziali: usalo solo come argomento `-c`, non stamparne,
  richiederne o copiarne mai il contenuto.

### 2.7 Regole per le PR

- PR verso `main`, aperta come **draft**, con `Closes #<issue>` e i link al task/subtask Odoo nella
  descrizione.
- Dopo averla aperta, restituisci l'URL all'utente e fermati. Il merge in `main` è sempre una decisione umana.
- Flusso epic (§2.10): la PR di un ticket ha come target il suo epic, si apre ready, e l'agente ne fa
  il merge quando il merge gate è verde; la PR dell'epic verso `main` segue le regole sopra.

### 2.8 Comandi VIETATI (senza esplicita approvazione umana)

```bash
git push --force
git push --force-with-lease
git reset --hard
git clean -fd
git push origin main
git commit --no-verify
npm publish
```

Se te ne serve uno, spiega il motivo all'utente e attendi una conferma scritta.

### 2.9 Template entry di changelog (OBBLIGATORIO — step 4.5)

Prima di ogni push: esegui `npm run changelog -- "<Title>" --issue N --odoo N` per creare gli
scheletri EN + IT in `docs/en/changelog/` e `docs/it/changelog/` e la riga di indice in
`CHANGELOG.md`, poi scrivi le sezioni di contenuto. **Leggi `docs/agents/changelog.md` prima di
scrivere la entry** — contiene il comando, il template e le regole di naming.

### 2.10 Flusso epic (spec multi-ticket)

Quando `/to-tickets` pubblica più di un ticket, la spec vive su un branch **epic**
`epic/<descrizione-breve-kebab-case>` creato da `main`: ogni branch di ticket parte dall'epic, viene
ribasato su di esso e ne viene fatto il merge nell'epic dall'agente dietro un merge gate (`npm test`,
`npm run lint`, coverage, `/code-review`). L'epic arriva su `main` con una sola PR draft di cui solo
il maintainer fa il merge. **Leggi `docs/agents/epic-flow.md` quando apri un epic o inizi un ticket di
un epic** — contiene i passaggi, il merge gate e le regole di chiusura di issue/Odoo.

---

## 3. TECH STACK

Solo le versioni major: la fonte di verità per le versioni esatte è `package.json`.

- **Tipo di pacchetto**: libreria npm (pubblicata come `thecore-auth`)
- **Runtime (peer dependency dell'app host)**: React 19, React Router 7
- **Build/dev**: Vite 8 — solo devDependency, non arriva mai all'app host
- **Toolchain**: Node 26, l'attuale Active LTS (devcontainer e CI; ADR 0015)
- **Stili**: Tailwind CSS v4
- **Client HTTP**: Axios
- **Auth**: JWT tramite `jwt-decode`
- **Notifiche**: Sileo (toast ottimizzati per mobile)
- **Rilevamento dispositivo**: `ua-parser-js`
- **Asset SVG**: `vite-plugin-svgr` (importa i file `.svg` come componenti React)
- **Lint**: ESLint 10, flat config (`eslint.config.js`) con i plugin `react-hooks` e
  `react-refresh`
- **Test**: Vitest 5 + jsdom 31 + React Testing Library + `user-event`. **Leggi
  `docs/agents/testing.md` prima di scrivere o modificare qualsiasi test** — seam, layout,
  registrazione dei bug, esclusioni dalla coverage, trappole di isolamento.

## Struttura del progetto

Consulta la struttura con `ls`; le convenzioni che non si vedono da lì:

- `src/index.js` è l'entry point del pacchetto — **ogni** export pubblico è dichiarato lì.
- `src/contexts/<name>/` contiene una coppia provider + hook `use<Name>`.
- `src/hooks/visibility/useUserActivity` è interno — non esportato.
- `src/components/SPOT RFID/` ha uno spazio nel nome — metti il percorso tra virgolette.
- `dist/` è output di build — non modificarlo mai a mano. `package-lock.json` cambia solo tramite npm.
- `public/config.json` è la config runtime dev/test dell'app demo — non viene distribuita nel pacchetto npm.
- `docs/en/` è il riferimento primario (componenti, context, hook, pagine, utils, `adr/`,
  `changelog/`, `releases/`); `docs/it/` lo rispecchia tutto; `docs/es/` rispecchia solo la
  documentazione di riferimento (§4).

### Convenzioni React

- **Un componente per file**, nome file = nome componente (`ModalHeader.jsx` → `export default ModalHeader`).
- Solo componenti funzionali + hook. PascalCase per i componenti, camelCase `useXxx` per gli hook.
- I test verificano il comportamento utente, non i dettagli interni. Ogni componente non banale con props ha un test.

### Regola degli export del pacchetto

Un nuovo simbolo pubblico in `src/index.js` va rilasciato insieme alla sua documentazione in
`README.md`, `DOCUMENTATION_IT.md` e `DOCUMENTATION_ES.md`.

### Segreti e configurazione

Fai commit solo di valori segnaposto: mai credenziali reali, API key, certificati privati, valori di
`.env` o valori di `backendToken`. L'hook `.githooks/pre-commit` blocca i formati più comuni a ogni
commit; segna un falso positivo confermato con `secret-check: allow` su quella riga.

---

## 4. REGOLE DI LINGUA (OBBLIGATORIO)

**Inglese** per il codice (identificatori, file, cartelle), i messaggi di commit e le PR. Eccezioni:
stringhe UI per l'utente finale richieste in una lingua specifica, e nomi/descrizioni/commenti dei
task Odoo (sempre in italiano, §2.6).

**Italiano** per i commenti nel codice, in ogni file del repository (sorgenti, test, script, hook,
config, template di CI e di deploy):

- Termini tecnici e identificatori restano in inglese dentro la frase italiana ("Rinnova il token
  quando l'interceptor riceve un 401").
- Le direttive degli strumenti (`eslint-disable…`, `v8 ignore…`, `secret-check: allow`) mantengono
  la parola chiave invariata; solo la spiegazione è in italiano.
- URL, intestazioni di licenza e snippet di terzi restano come sono.

**Traduzioni Markdown** — la documentazione pubblica è trilingue; la documentazione di processo
interna è solo EN+IT:

| Primario (inglese) | Italiano | Spagnolo |
|---|---|---|
| `AGENTS.md` | `docs/it/AGENTS.md` *(sincronizzato al version bump)* | `docs/es/AGENTS.md` *(sincronizzato al version bump)* |
| `README.md` | `DOCUMENTATION_IT.md` | `DOCUMENTATION_ES.md` |
| `SECURITY.md` | `docs/it/SECURITY.md` | `docs/es/SECURITY.md` |
| `docs/en/**` (riferimento componenti/hook/context, `security/`) | `docs/it/**` | `docs/es/**` |
| `docs/en/adr/*.md` | `docs/it/adr/*.md` | *(nessuna)* |
| `docs/en/changelog/*.md` | `docs/it/changelog/*.md` | *(nessuna)* |
| `docs/en/releases/RELEASES.md` | `docs/it/releases/RELEASES.md` | *(nessuna)* |

Ogni riga, tranne `AGENTS.md`, resta sincronizzata dopo ogni aggiornamento. Le traduzioni di
`AGENTS.md` possono restare indietro (un banner lo segnala; fa fede l'inglese) e vengono
risincronizzate a ogni version bump (§5). `docs/agents/*.md` è solo in inglese.

**Delega le traduzioni al subagent `translator`**: dagli il/i path sorgente, il/i path di
destinazione e la lingua di destinazione; scrive i file e restituisce solo il completamento più i
dubbi terminologici. Riporta i dubbi all'utente.

---

## 5. VERSIONAMENTO

La versione vive in `package.json` e si aggiorna **solo quando lo chiede l'utente**. L'agente propone
quindi patch o minor con le sue motivazioni e lo decide insieme all'utente; una major è decisione
del solo utente, su consiglio dell'agente (ADR 0009). A quella richiesta,
**leggi `docs/agents/release-tracking.md` §"Version bump" e seguilo in ordine** (versione, note di
rilascio, riconciliazione del container Odoo, sincronizzazione delle traduzioni di AGENTS.md, numeri
di versione nella documentazione, docs pushati su `main`, poi lo script `npm run increment-version*`
come ultimo commit, e l'approvazione da parte del maintainer della staged version su npm).

---

## 6. ARCHITECTURE DECISION RECORDS

Le decisioni architetturali vivono in `docs/en/adr/NNNN-<kebab-title>.md` (Lightweight ADR, Michael
Nygard), con la traduzione italiana in `docs/it/adr/`. Fai commit di entrambi nella stessa PR della
modifica che ha motivato la decisione, e aggiorna `CONTEXT.md` se la decisione introduce nuovo
linguaggio di dominio.

---

## 7. CHECKLIST PRE-PUSH

- [ ] Su un feature branch, ribasato su `origin/main`, o sul suo epic per un ticket di un epic (§2.1,
      §2.3, §2.10)
- [ ] Workflow seguito: grilling → spec/implement → `/tdd`, test che passano; per `trivial`,
      conferma del maintainer + `npm test` e `npm run lint` verdi (§1)
- [ ] Conventional Commits; codice e commit in inglese, commenti in italiano (§2.4, §4)
- [ ] Nessuna credenziale nel diff; hook dei segreti superato senza `--no-verify` (§3)
- [ ] GitHub Issue (draft advisory per una vulnerabilità non divulgata) + task/subtask Odoo
      esistono, nella colonna dello sprint corrente (§2.5, §2.6)
- [ ] Changelog EN + IT + riga di indice in `CHANGELOG.md` (§2.9)
- [ ] Documentazione aggiornata: README + IT + ES se cambiano API pubblica/props/hook/config;
      AGENTS.md (solo EN) se cambiano le convenzioni; ADR EN + IT se c'è una decisione
      architetturale (§4, §6)
- [ ] PR draft verso `main` con `Closes #<issue>` (§2.7) oppure, per un ticket di un epic, PR verso
      l'epic con l'output del merge gate (§2.10)
