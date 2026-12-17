import markup from '../assets/MyWarehouse.svg?raw';

const svgDataUri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

// Inline come data URI, così la favicon di default non richiede alcun file nella build della host app (#121).
// Nasce dallo stesso markup del logo di default (DefaultLogo.jsx): la build tiene una sola copia dell'icona (#425).
// L'annotazione copre l'intera chiamata: senza, il bundler terrebbe il markup anche in una Host app che non usa
// PackageRoutes (un template literal a livello di modulo non viene scartato).
export const defaultFavicon = /* @__PURE__ */ svgDataUri(markup);
