import { useState } from "react";
import { AlertContext } from "./useAlert.js";
import DangerLogo from '../../assets/danger.svg?react';
import InfoLogo from '../../assets/info.svg?react';
import WarningLogo from '../../assets/warning.svg?react';
import { GiCheckMark } from "react-icons/gi";
import { useConfig } from "../config/useConfig.js";
import { loadToastLibrary, loadDeviceType } from "../../hooks/toast/toastLoader.js";

// Dispositivi su cui, con i toast abilitati, l'alert diventa un toast.
const TOAST_DEVICES = ["mobile", "tablet"];

// Titolo e variante sileo del toast che sostituisce ciascun tipo di alert; un tipo sconosciuto usa info.
const TOASTS = {
    danger: ["error", "Errore"],
    info: ["info", "Info"],
    success: ["success", "Successo"],
    warning: ["warning", "Attenzione"],
};

const AlertProvider = ({ children }) => {

    const { sileoToastEnabled, customDeviceType } = useConfig();

    const [showAlert, setShowAlert] = useState(false);
    const [typeAlert, setTypeAlert] = useState();
    const [messageAlert, setMessageAlert] = useState();

    // Variabile con i colori dell'alert
    const alertConfig = {
        danger: {
            bgColor: "bg-danger",
            textColor: "text-danger-text",
            buttonBg: "bg-danger",
            hoverBg: "hover:bg-danger-hover",
            focusRing: "focus:ring-danger-progress",
            progressColor: "bg-danger-progress"
        },
        info: {
            bgColor: "bg-info",
            textColor: "text-info-text",
            buttonBg: "bg-info",
            hoverBg: "hover:bg-info-hover",
            focusRing: "focus:ring-info-progress",
            progressColor: "bg-info-progress"
        },
        success: {
            bgColor: "bg-success",
            textColor: "text-success-text",
            buttonBg: "bg-success",
            hoverBg: "hover:bg-success-hover",
            focusRing: "focus:ring-success-progress",
            progressColor: "bg-success-progress"
        },
        warning: {
            bgColor: "bg-warning",
            textColor: "text-warning-text",
            buttonBg: "bg-warning",
            hoverBg: "hover:bg-warning-hover",
            focusRing: "focus:ring-warning-progress",
            progressColor: "bg-warning-progress"
        }
    }

    // Restituisce l'icona giusta
    const getIcon = (type) => {
        switch (type) {
            case 'danger':
                return <DangerLogo className="w-[20px] h-[20px]" />
            case 'info':
                return <InfoLogo className="w-[20px] h-[20px]" />
            case 'success':
                return <GiCheckMark className="text-xl" />
            case 'warning':
                return <WarningLogo className="w-[20px] h-[20px]" />
        }
    }

    // Nasconde sempre il banner: un toggle riaprirebbe l'ultimo alert, o uno vuoto (#132).
    const closeAlert = () => {
        setShowAlert(false);
    }

    const showBanner = (type, message) => {
        setTimeout(() => {
            setTypeAlert(type);
            setMessageAlert(message);
            setShowAlert(true);
        }, 50);
    }

    // Funzione per settare l'alert
    const activeAlert = (type, message, customType = null) => {

        setShowAlert(false);

        // Toast disabilitati, tipo custom o dispositivo forzato dal config su desktop: banner, come prima.
        if (!sileoToastEnabled || customType || (customDeviceType && !TOAST_DEVICES.includes(customDeviceType))) {
            showBanner(type, message);
            return;
        }

        // Il device type dal config, se presente, evita di caricare il rilevamento (ADR 0013). L'alert aspetta
        // il chunk; se non si carica diventa un banner, così nessun alert va perso.
        const deviceType = customDeviceType ? Promise.resolve(customDeviceType) : loadDeviceType();
        Promise.all([deviceType, loadToastLibrary()]).then(([device, { sileo }]) => {
            if (!TOAST_DEVICES.includes(device)) {
                showBanner(type, message);
                return;
            }
            const [variant, title] = Object.hasOwn(TOASTS, type) ? TOASTS[type] : TOASTS.info;
            sileo[variant]({ title, description: message });
        }, () => showBanner(type, message));

    }

    const value = {
        showAlert,
        setShowAlert,
        typeAlert,
        setTypeAlert,
        messageAlert,
        setMessageAlert,
        alertConfig,
        getIcon,
        closeAlert,
        activeAlert
    }

    return (
        <AlertContext.Provider value={value}>
            {children}
        </AlertContext.Provider>
    )
}

export { AlertProvider }
