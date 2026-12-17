import markup from '../assets/MyWarehouse.svg?raw';

// Inline come data URI, così la favicon di default non richiede alcun file nella build della host app (#121).
// Nasce dallo stesso markup del logo di default (DefaultLogo.jsx): la build tiene una sola copia dell'icona (#425).
// La chiamata è pura: senza l'annotazione il bundler la terrebbe anche in una Host app che non usa PackageRoutes.
export const defaultFavicon = `data:image/svg+xml,${/* @__PURE__ */ encodeURIComponent(markup)}`;
