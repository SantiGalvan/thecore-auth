import { useMemo } from "react";
import { UAParser } from "ua-parser-js";

let cachedDevice = null;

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
    // A masked iPad sends a Mac user agent, which the parser reads as "Macintosh" on "macOS".
    os: isIPad ? "iOS" : os.name,
    browser: browser.name,
    vendor: device.vendor || null,
    model: isIPad ? "iPad" : device.model || null,
    isMobile,
    isTablet,
    // Smart TVs, consoles, wearables, XR and embedded devices keep their own `type`, but count as desktops.
    isDesktop: !isMobile && !isTablet,
    isIPhone: device.model === "iPhone",
    isIPad: isIPad,
    isAndroid: os.name === "Android",
  };

  return cachedDevice;
};

const useDevice = () => useMemo(() => getDevice(), []);

export { useDevice}
