# AGENTS.md — Guía para el Agente de IA

<!-- target-only -->
> ⚠️ **Traducción no vinculante.** Puede ir por detrás de la versión inglesa, que siempre
> prevalece: se vuelve a sincronizar en cada version bump. Si hay diferencias, sigue
> [AGENTS.md](../../AGENTS.md).
<!-- /target-only -->

> **Este archivo es ley.** Cada agente que opera en este repositorio lo lee antes de cualquier acción
> y lo sigue **sin excepciones**. No existen "casos especiales" que justifiquen desviaciones.

> **English version:** [../../AGENTS.md](../../AGENTS.md) | **Versione italiana:** [../it/AGENTS.md](../it/AGENTS.md)

---

## 0. SKILLS

Las skills vienen del plugin de Matt Pocock `skills-for-real-engineers@anthropic-plugin-directory`,
declarado en `.claude/settings.json` (`enabledPlugins`) y actualizado automáticamente desde el
directorio de plugins de Anthropic. La configuración única del repo (`/setup-matt-pocock-skills`)
ya está hecha; su resultado está abajo. Si faltan skills, pide al usuario que revise `/plugin`.

Las skills se dividen según **quién las invoca**:

- **Solo usuario** (`disable-model-invocation: true`, el agente no puede llamarlas): cuando un paso
  nombra una, detente y da al usuario el comando exacto para pegar, con el argumento ya completado
  (ej. "Ejecuta `/implement #50`"). Continúa con ese paso solo después de que el usuario lo haya
  ejecutado.

  | Skill | Cuándo |
  |-------|--------|
  | `/grill-with-docs` | Paso 1 de cada cambio: entrevista, actualiza `CONTEXT.md` + ADR |
  | `/grill-me` | Grilling solo de diseño, sin codebase |
  | `/to-spec` → `/to-tickets` | Build multisesión: issue PRD, luego issues en cortes verticales |
  | `/implement` | Ejecuta una sola issue, sesión nueva |
  | `/handoff` | Pasa el contexto a una nueva sesión |
  | `/triage` | Bug/solicitud externa entrante |
  | `/improve-codebase-architecture` | Pasada de profundización en tiempos muertos |
  | `/wayfinder` | Planifica trabajo demasiado grande para una sesión |
  | `/ask-matt` | No sabes qué skill usar |

- **Invocables por el agente** (herramienta Skill, prefijo `mattpocock-skills:`): `tdd` (cada
  implementación), `diagnosing-bugs`, `prototype`, `research`, `domain-modeling`,
  `codebase-design`, `code-review` (siempre con el prefijo: existe un `/code-review` integrado),
  `resolving-merge-conflicts`, `wizard`, `grilling`, `writing-for-agents` (antes de editar este
  archivo o una skill).

### Issue tracker

Las issues viven en GitHub Issues (github.com/SantiGalvan/thecore-auth), mediante la CLI `gh`. Las PR externas no son una superficie de triage. Ver `docs/agents/issue-tracker.md`.

### Labels de triage

Vocabulario de labels por defecto (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) — distinto de las labels de tipo de issue de GitHub en §2.5. Ver `docs/agents/triage-labels.md`.

### Documentación de dominio

Single-context: `CONTEXT.md` en la raíz del repo (creado de forma lazy), ADR en `docs/en/adr/` (primarios) con `docs/it/adr/` como traducción italiana. Ver `docs/agents/domain.md`.

---

## 1. FLUJO DE TRABAJO — OBLIGATORIO PARA CADA SOLICITUD DE CAMBIO

> ⚠️ **STOP.** Cada solicitud de añadir, modificar o eliminar **cualquier cosa** sigue el workflow
> de su clase (§1.0). El único camino ligero es `trivial`, y solo tras la confirmación del
> maintainer.

### 1.0 Clasifica la solicitud primero

| Tipo | Alcance | Workflow |
|------|---------|----------|
| `code` | `src/`, bumps major de dependencias, tests | Pasos 1–5 |
| `config` | `public/config.json`, `vite.config.js`, `.devcontainer/devcontainer.json` | Pasos 1–5 |
| `docs` | `AGENTS.md`, `docs/agents/`, `.claude/skills/`, `.claude/agents/`, hooks en `.claude/settings.json`; cambios sustanciales a `README.md`/`DOCUMENTATION_*` | Pasos 1–5 |
| `trivial` | Ningún cambio de comportamiento observable: erratas, redacción de docs, comentarios, formato, bumps patch/minor de dependencias | Solo Pasos 4 y 4.5 |

`config` y `docs` siguen el workflow completo porque cambian el comportamiento en runtime o lo que
hará cada futura sesión de IA — mismo riesgo que el código.

**`trivial`** — el agente lo propone; el maintainer lo confirma antes de empezar cualquier trabajo.

- **Excluidos, sea cual sea el tamaño**: lógica en `src/`, `public/config.json`, cada ruta de la
  fila `docs`. Los cambios sustanciales al README (secciones nuevas, API documentada por primera vez)
  son `docs`.
- **Verificación**: ningún test nuevo, pero `npm test` y `npm run lint` pasan antes del push.
- **Escalado**: si el cambio cruza el límite durante el trabajo, detente y da al maintainer
  "Ejecuta `/grill-with-docs`" listo para pegar; el trabajo continúa en el mismo branch e issue.
- **PR de Dependabot**: lee `docs/agents/dependabot.md` antes de clasificar una — cuándo es
  `trivial`, qué sigue aplicándose, cuándo escala.

### 1.1 Flujo principal: idea → entrega

```
PASO 1 ─ /grill-with-docs (solo usuario)
          Entrevista hasta resolver cada pregunta abierta; actualiza CONTEXT.md y los ADR inline.

PASO 2 ─ ¿Se puede aclarar todo en la conversación?
          NO → /prototype (desechable) → /handoff → vuelve al PASO 1

PASO 3 ─ ¿Build multisesión? (> 1 issue, > 1 componente, estimación > 2h)
          SÍ → /to-spec → /to-tickets (abre el epic, §2.10), luego una sesión NUEVA por
               issue con /implement
          NO → /implement en la misma ventana de contexto

PASO 4 ─ Git workflow (§2): issue + tarea Odoo, feature branch, commits atómicos, PR draft, stop.

PASO 4.5 ─ Changelog (§2.9) — hecho antes de cada push.

PASO 5 ─ /tdd — red-green-refactor; una issue se cierra solo con un test que pasa.
```

`trivial` omite los PASOS 1–3 y 5 y mantiene el PASO 4 (issue, tarea principal Odoo, branch, PR
draft) y el PASO 4.5 (changelog).

### 1.2 On-ramp: bugs y solicitudes entrantes

Los reportes de bugs y solicitudes de funcionalidades externas pasan primero por `/triage`; solo las
issues marcadas `ready-for-agent` entran al flujo principal en el PASO 1.

Una **vulnerabilidad** (reportada, entregada o encontrada) va a un security advisory en draft en
lugar de a `/triage` y al tracker público: **lee `docs/agents/security-incident.md` antes de
cualquier otra acción sobre ella**.

### 1.3 Mantenimiento del codebase

Entre tareas: `/improve-codebase-architecture`. Cada oportunidad encontrada vuelve a entrar en el PASO 1.

### 1.4 Reglas de higiene del contexto

- Mantén los PASOS 1–3 en **una sola ventana de contexto** sin compactar.
- Cada `/implement` parte de un contexto **nuevo**, con PRD + issue como único input.
- Cerca de los ~120k tokens, `/handoff` a una nueva sesión. `/compact` solo entre fases completadas.

---

## 2. GIT WORKFLOW — FLUJO TRUNK-BASED (OBLIGATORIO)

### 2.1 Regla cero

Cada cambio, por pequeño que sea, vive en un **feature branch** creado desde `main` y llega a `main`
solo mediante una PR draft (§2.7); un ticket de una spec multiticket llega a `main` a través de su
epic (§2.10). El version bump es la única excepción: sus commits de documentación (notas de release,
traducciones de AGENTS.md, números de versión) y el commit de versión van directamente a `main`, los
de documentación con la aprobación por escrito del maintainer (`docs/agents/release-tracking.md`
§"Version bump"). Comprueba `git branch --show-current` antes de tocar cualquier archivo. Un ruleset
de GitHub lo hace cumplir en `main`, con un bypass de admin para el version bump: **lee
`docs/agents/main-ruleset.md` antes de cambiar el ruleset o el nombre del job del workflow `test`**.

### 2.2 Naming de branches

`<tipo>/<descripcion-corta-kebab-case>`, con tipo entre `feature/`, `fix/`, `chore/`, `refactor/`,
`docs/`, `test/`, `hotfix/` (fix urgente en producción, requiere aprobación humana).
Ejemplo: `fix/autologin-fallback-redirect`.

### 2.3 Workflow paso a paso

1. Haz el staging con `git add -p` (nunca `git add .`); un commit = un cambio lógico.
2. Antes del push: `git fetch origin main && git rebase origin/main`.
3. `git push -u origin <branch>`, luego `gh pr create --base main --draft`.

### 2.4 Conventional Commits — formato obligatorio

```
<type>(<scope>): <descripción imperativa en inglés>

types: feat | fix | chore | refactor | docs | test | ci | perf | revert
scope: módulo o área (ej. auth, config, modal, login, hooks, deps)
breaking: feat(auth)!: … o un footer BREAKING CHANGE:
```

### 2.5 GitHub Issues — seguimiento de issues y tareas (OBLIGATORIO)

Cada cambio tiene una GitHub Issue (ver `docs/agents/issue-tracker.md` para el uso de `gh`), **y**
una tarea Odoo (§2.6) — ambas, nunca una en lugar de la otra.
Hasta que se publique su advisory, la corrección de una vulnerabilidad tiene su security advisory en
draft en lugar de la GitHub Issue (`docs/agents/security-incident.md`).

- **Label de tipo**: `bug`, `enhancement`, `documentation`, `refactor` o `chore`.
- **Ciclo de vida**: verifica o crea la issue antes de empezar; referénciala en los commits (`#123`);
  ciérrala desde la descripción de la PR (`Closes #123`).
- **Trazabilidad**: antes de terminar una sesión, comprueba que cada cambio esté registrado en ambos
  sistemas y crea lo que falte.

### 2.6 Odoo Project — seguimiento de sprints (OBLIGATORIO)

Cada GitHub Issue tiene también una tarea Odoo en el proyecto **"Sviluppo Sprint"**. **Delega cada
operación Odoo al subagente `odoo-tracker`**: dale una acción de alto nivel ("create main task for
issue #N titled X", "close task #N and create the release subtask with branch/commit/PR") y usa los
ids y enlaces que devuelve en commits, changelog y PR. El subagente lee por sí mismo las
convenciones en `docs/agents/release-tracking.md`; abre ese archivo solo para cambiarlas. Reglas
básicas, para saber qué pedirle:

- Prefijo `THECORE-AUTH: `; toca solo las tareas con este prefijo.
- Tarea principal por implementación + una subtarea por GitHub Issue, en italiano, asignadas al
  usuario Odooly autenticado, en la columna del sprint actual (nunca Backlog). Un cambio `trivial`
  tiene solo la tarea principal.
- Al cerrar una tarea principal, crea también su subtarea en el contenedor abierto
  `THECORE-AUTH: Release X.Y.Z`. La tarea principal de un epic se cierra solo después de que el
  maintainer haga el merge del epic en `main`.
- `~/.odooly/odooly.ini` contiene las credenciales: úsalo solo como argumento `-c`, nunca imprimas,
  pidas ni copies su contenido.

### 2.7 Reglas para las PR

- PR hacia `main`, abierta como **draft**, con `Closes #<issue>` y los enlaces a la tarea/subtareas
  Odoo en la descripción.
- Después de abrirla, devuelve la URL al usuario y detente. El merge en `main` es siempre una decisión humana.
- Flujo epic (§2.10): la PR de un ticket apunta a su epic, se abre ready, y el agente hace el merge
  una vez que el merge gate está en verde; la PR del epic hacia `main` sigue las reglas anteriores.

### 2.8 Comandos PROHIBIDOS (sin aprobación humana explícita)

```bash
git push --force
git push --force-with-lease
git reset --hard
git clean -fd
git push origin main
git commit --no-verify
npm publish
```

Si necesitas uno de ellos, explica el motivo al usuario y espera una confirmación por escrito.

### 2.9 Plantilla de entrada de changelog (OBLIGATORIO — paso 4.5)

Antes de cada push: ejecuta `npm run changelog -- "<Title>" --issue N --odoo N` para crear los
esqueletos EN + IT en `docs/en/changelog/` y `docs/it/changelog/` y la línea de índice en
`CHANGELOG.md`, y luego escribe las secciones de contenido. **Lee `docs/agents/changelog.md` antes
de escribir la entrada** — contiene el comando, la plantilla y las reglas de naming.

### 2.10 Flujo epic (specs multiticket)

Cuando `/to-tickets` publica más de un ticket, la spec vive en un branch **epic**
`epic/<descripcion-corta-kebab-case>` creado desde `main`: cada branch de ticket se crea desde el
epic, se rebasa sobre él y el agente lo mergea en el epic tras un merge gate (`npm test`,
`npm run lint`, coverage, `/code-review`). El epic llega a `main` mediante una sola PR draft que solo
mergea el maintainer. **Lee `docs/agents/epic-flow.md` al abrir un epic o al empezar un ticket de
uno** — contiene los pasos, el merge gate y las reglas de cierre de issue/Odoo.

---

## 3. TECH STACK

Solo versiones major: `package.json` es la fuente de verdad de las versiones exactas.

- **Tipo de paquete**: librería npm (publicada como `thecore-auth`)
- **Runtime (peer dependencies de la app host)**: React 19, React Router 7
- **Build/dev**: Vite 8 — solo devDependency, nunca llega a la app host
- **Toolchain**: Node 26, el actual Active LTS (devcontainer y CI; ADR 0015)
- **Estilos**: Tailwind CSS v4
- **Cliente HTTP**: Axios
- **Auth**: JWT mediante `jwt-decode`
- **Notificaciones**: Sileo (toasts optimizados para móvil)
- **Detección de dispositivo**: `ua-parser-js`
- **Assets SVG**: `vite-plugin-svgr` (importa archivos `.svg` como componentes React)
- **Lint**: ESLint 10, flat config (`eslint.config.js`) con los plugins `react-hooks` y
  `react-refresh`
- **Tests**: Vitest 5 + jsdom 31 + React Testing Library + `user-event`. **Lee
  `docs/agents/testing.md` antes de escribir o modificar cualquier test** — seams, layout, registro
  de bugs, exclusiones de coverage, trampas de aislamiento.

## Estructura del proyecto

Consulta la estructura con `ls`; las convenciones que no se ven desde ahí:

- `src/index.js` es el entry point del paquete — **cada** export público se declara ahí.
- `src/contexts/<name>/` contiene un par provider + hook `use<Name>`.
- `src/hooks/visibility/useUserActivity` es interno — no se exporta.
- `src/components/SPOT RFID/` tiene un espacio en el nombre — pon la ruta entre comillas.
- `dist/` es salida de build — nunca lo edites a mano. `package-lock.json` cambia solo mediante npm.
- `public/config.json` es la config runtime dev/test de la app demo — no se distribuye en el paquete npm.
- `docs/en/` es la referencia primaria (componentes, contexts, hooks, páginas, utils, `adr/`,
  `changelog/`, `releases/`); `docs/it/` lo refleja todo; `docs/es/` refleja solo la documentación
  de referencia (§4).

### Convenciones React

- **Un componente por archivo**, nombre de archivo = nombre del componente (`ModalHeader.jsx` → `export default ModalHeader`).
- Solo componentes funcionales + hooks. PascalCase para componentes, camelCase `useXxx` para hooks.
- Los tests verifican el comportamiento del usuario, no los detalles internos. Cada componente no trivial con props tiene un test.

### Regla de exports del paquete

Un nuevo símbolo público en `src/index.js` se entrega junto con su documentación en `README.md`,
`DOCUMENTATION_IT.md` y `DOCUMENTATION_ES.md`.

### Secretos y configuración

Haz commit solo de valores de ejemplo: nunca credenciales reales, API keys, certificados privados,
valores de `.env` ni valores de `backendToken`. El hook `.githooks/pre-commit` bloquea los formatos
más comunes en cada commit; marca un falso positivo confirmado con `secret-check: allow` en esa línea.

---

## 4. REGLAS DE IDIOMA (OBLIGATORIO)

**Inglés** para el código (identificadores, archivos, carpetas), los mensajes de commit y las PR.
Excepciones: textos de UI para el usuario final requeridos en un idioma específico, y
nombres/descripciones/comentarios de tareas Odoo (siempre en italiano, §2.6).

**Italiano** para los comentarios en el código, en todos los archivos del repositorio (fuentes,
tests, scripts, hooks, config, plantillas de CI y de deploy):

- Los términos técnicos y los identificadores quedan en inglés dentro de la frase italiana ("Rinnova
  il token quando l'interceptor riceve un 401").
- Las directivas de las herramientas (`eslint-disable…`, `v8 ignore…`, `secret-check: allow`)
  mantienen su palabra clave sin cambios; solo la explicación va en italiano.
- Las URL, los encabezados de licencia y los fragmentos de terceros quedan como están.

**Traducciones Markdown** — la documentación pública es trilingüe; la documentación de proceso
interna es solo EN+IT:

| Primario (inglés) | Italiano | Español |
|---|---|---|
| `AGENTS.md` | `docs/it/AGENTS.md` *(sincronizado en el version bump)* | `docs/es/AGENTS.md` *(sincronizado en el version bump)* |
| `README.md` | `DOCUMENTATION_IT.md` | `DOCUMENTATION_ES.md` |
| `SECURITY.md` | `docs/it/SECURITY.md` | `docs/es/SECURITY.md` |
| `docs/en/**` (referencia de componentes/hooks/contexts, `security/`) | `docs/it/**` | `docs/es/**` |
| `docs/en/adr/*.md` | `docs/it/adr/*.md` | *(ninguna)* |
| `docs/en/changelog/*.md` | `docs/it/changelog/*.md` | *(ninguna)* |
| `docs/en/releases/RELEASES.md` | `docs/it/releases/RELEASES.md` | *(ninguna)* |

Cada fila, excepto `AGENTS.md`, se mantiene sincronizada tras cada actualización. Las traducciones de
`AGENTS.md` pueden ir por detrás (lo indica un banner; prevalece el inglés) y se vuelven a sincronizar
en el version bump (§5). `docs/agents/*.md` está solo en inglés.

**Delega las traducciones al subagente `translator`**: dale la(s) ruta(s) de origen, la(s) ruta(s) de
destino y el idioma de destino; escribe los archivos y devuelve solo la finalización más las dudas
terminológicas. Transmite las dudas al usuario.

---

## 5. VERSIONADO

La versión vive en `package.json` y se incrementa **solo cuando el usuario lo pide**. El agente
propone entonces patch o minor con sus razones y lo acuerda con el usuario; una major es decisión
exclusiva del usuario, con el consejo del agente (ADR 0009). Ante esa solicitud,
**lee `docs/agents/release-tracking.md` §"Version bump" y síguelo en orden** (versión, notas de
release, conciliación del contenedor Odoo, sincronización de las traducciones de AGENTS.md, números
de versión en la documentación, documentación enviada a `main`, luego el script
`npm run increment-version*` como último commit, y la aprobación por parte del maintainer de la
staged version en npm).

---

## 6. ARCHITECTURE DECISION RECORDS

Las decisiones arquitectónicas viven en `docs/en/adr/NNNN-<kebab-title>.md` (Lightweight ADR,
Michael Nygard), con la traducción italiana en `docs/it/adr/`. Haz commit de ambos en la misma PR
que el cambio que motivó la decisión, y actualiza `CONTEXT.md` si la decisión introduce nuevo
lenguaje de dominio.

---

## 7. CHECKLIST PRE-PUSH

- [ ] En un feature branch, rebasado sobre `origin/main`, o sobre su epic para un ticket de uno
      (§2.1, §2.3, §2.10)
- [ ] Workflow seguido: grilling → spec/implement → `/tdd`, tests pasando; para `trivial`,
      confirmación del maintainer + `npm test` y `npm run lint` en verde (§1)
- [ ] Conventional Commits; código y commits en inglés, comentarios en italiano (§2.4, §4)
- [ ] Sin credenciales en el diff; hook de secretos superado sin `--no-verify` (§3)
- [ ] GitHub Issue (security advisory en draft para una vulnerabilidad no divulgada) + tarea/subtarea
      Odoo existen, en la columna del sprint actual (§2.5, §2.6)
- [ ] Changelog EN + IT + línea de índice en `CHANGELOG.md` (§2.9)
- [ ] Documentación actualizada: README + IT + ES si cambian API pública/props/hooks/config;
      AGENTS.md (solo EN) si cambian las convenciones; ADR EN + IT si hay una decisión
      arquitectónica (§4, §6)
- [ ] PR draft hacia `main` con `Closes #<issue>` (§2.7) o, para un ticket de un epic, PR hacia el
      epic con la salida del merge gate (§2.10)
