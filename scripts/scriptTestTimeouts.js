// Budget di tempo dei test di script che lanciano npm o caricano ESLint (#365). Generare l'SBOM runtime
// lancia `npm sbom` con spawnSync, e importare ESLint carica tutti i plugin: da soli stanno sotto 0,5 s,
// sotto il carico di `npm run test:coverage` ~1,5 s, e con altri processi attivi sulla macchina il file
// della licence policy ha toccato 6,3 s e il suo test ha superato il testTimeout di default (5 s).
// spawnSync blocca il worker: vitest segnala il timeout solo quando il processo figlio è uscito, il lavoro
// finisce comunque.
// Circa il triplo del caso peggiore visto; un test davvero bloccato fallisce comunque. Va applicato con
// vi.setConfig, che vale solo per il file che lo chiama: gli unit test restano a 5 s.
export const SCRIPT_TIMEOUTS = { testTimeout: 20000, hookTimeout: 20000 };
