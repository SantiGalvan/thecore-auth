import { useMemo } from "react";
import { UAParser } from "ua-parser-js";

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

const getDevice = () => {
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

const useDevice = () => useMemo(() => getDevice(), []);

export { useDevice}
