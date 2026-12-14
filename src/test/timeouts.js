// Budget di tempo dei test di integrazione che montano l'albero completo dei provider (#363).
// Il primo test di ogni file paga il lavoro a freddo: Vite trasforma (e la coverage strumenta) ogni modulo
// dell'albero al primo import, e il primo render e il primo user-event girano su codice V8 non ancora
// ottimizzato. Da solo vale ~2 s; sotto il carico di `npm run test:coverage`, con tutti i worker attivi,
// l'import nel beforeEach ha toccato 9,5 s (hookTimeout di default 10 s) e il corpo del primo test ~5 s
// (testTimeout di default 5 s). Dal secondo test in poi hook e corpo restano sotto 1,2 s.
// Il budget dà circa il doppio del caso peggiore misurato; un test davvero bloccato fallisce comunque.
export const PROVIDER_TREE_TIMEOUTS = { testTimeout: 20000, hookTimeout: 20000 };
