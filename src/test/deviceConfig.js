// Il database in cui ConfigProvider salva il device config (#36, ADR 0006): sopravvive a un mount,
// come su un dispositivo reale, quindi ogni test che lo usa parte senza (#419).
export const DEVICE_CONFIG_DB = "thecore-auth-device-config";

export const deleteDeviceConfig = () => new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DEVICE_CONFIG_DB);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
});
