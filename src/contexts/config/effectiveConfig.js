// La regola di overlay del device config (ADR 0006): un modulo puro, senza React, IndexedDB o fetch.

// Le chiavi che ConfigProvider calcola o inietta. Nessun config, né bundled né device, può
// fornirle: vengono scartate da entrambi prima dell'overlay (#443).
export const RESERVED_KEYS = Object.freeze([
    "version",
    "sessionKey",
    "activity",
    "deviceConfig",
    "saveDeviceConfig",
    "clearDeviceConfig",
    "openIndexedDB",
    "getDataIndexedDB",
    "setDataIndexedDB",
    "generateUniqueId",
    "setDataWithAutoId",
    "setCurrentDate"
]);

const withoutReservedKeys = (config) =>
    Object.fromEntries(Object.entries(config ?? {}).filter(([key]) => !RESERVED_KEYS.includes(key)));

// Il device config sovrapposto al bundled config, in modo shallow: una chiave del device config
// sostituisce la stessa chiave del bundled config, oggetti annidati compresi. Restituisce null quando
// mancano entrambi: non c'è nulla su cui far girare la host app.
export const overlayDeviceConfig = (bundled, device) => {
    if (!bundled && !device) return null;

    return { ...withoutReservedKeys(bundled), ...withoutReservedKeys(device) };
};
