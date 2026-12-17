// Rilevamento del dispositivo condiviso da useDevice e dall'alert provider. Modulo interno: non è
// esportato dall'entry del pacchetto e non importa ua-parser-js, che gli arriva come parametro.

let cachedDevice = null;

// ua-parser-js 1.x (MIT) usa nomi diversi dalla 2.x (AGPL): li riporta alla forma della 2.x,
// così il valore restituito da useDevice non cambia per le app host (#276).
const OS_NAMES = { "Mac OS": "macOS", "Chromium OS": "Chrome OS" };

const normalizeOs = (name) => OS_NAMES[name] ?? name;

// Stesse regole della 2.x: Chrome con CriOS/CrMo o con il token "Mobile" diventa "Mobile Chrome",
// Firefox con FxiOS o preceduto da "Mobile;"/"Tablet;" diventa "Mobile Firefox".
const normalizeBrowser = (name, userAgent) => {
  if (name === "Chrome" && /\b(?:crmo|crios)\/|chrome\/[\w.]+ mobile/i.test(userAgent)) return "Mobile Chrome";
  if (name === "Firefox" && /fxios\/|(?:mobile|tablet);.*firefox\//i.test(userAgent)) return "Mobile Firefox";
  return name;
};

// Riceve la classe UAParser da chi la importa: useDevice la importa staticamente, l'alert provider on
// demand (ADR 0013). Il risultato è in cache, così entrambi vedono lo stesso dispositivo.
const detectDevice = (UAParser) => {
  if (cachedDevice) return cachedDevice;

  const parser = new UAParser();
  const result = parser.getResult();
  const { device, os, browser } = result;

  // Riconoscimento iPad anche se Safari lo maschera da desktop
  const isIPad =
    device.model === "iPad" ||
    (/iPad/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && "ontouchend" in document));

  const isMobile = device.type === "mobile";
  const isTablet = device.type === "tablet" || isIPad;

  cachedDevice = {
    type: device.type || (isIPad ? "tablet" : "desktop"),
    // Un iPad mascherato invia uno user agent Mac, che il parser legge come "Macintosh" su "macOS".
    os: isIPad ? "iOS" : normalizeOs(os.name),
    browser: normalizeBrowser(browser.name, navigator.userAgent),
    vendor: device.vendor || null,
    model: isIPad ? "iPad" : device.model || null,
    isMobile,
    isTablet,
    // Smart TV, console, wearable, XR e dispositivi embedded mantengono il proprio `type`, ma contano come desktop.
    isDesktop: !isMobile && !isTablet,
    isIPhone: device.model === "iPhone",
    isIPad: isIPad,
    isAndroid: os.name === "Android",
  };

  return cachedDevice;
};

export { detectDevice };
