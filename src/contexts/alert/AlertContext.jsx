import { useEffect, useRef, useState } from "react";
import { AlertContext } from "./useAlert.js";
import DangerLogo from '../../assets/danger.svg?react';
import InfoLogo from '../../assets/info.svg?react';
import WarningLogo from '../../assets/warning.svg?react';
import { GiCheckMark } from "react-icons/gi";
import { useConfig } from "../config/useConfig.js";
import { loadToastLibrary, loadDeviceType } from "../../hooks/toast/toastLoader.js";

// Dispositivi su cui, con i toast abilitati, l'alert diventa un toast.
const TOAST_DEVICES = ["mobile", "tablet"];

// Variante sileo e titolo del toast che sostituisce ciascun tipo di alert; un tipo sconosciuto usa info.
const TOASTS = {
    danger: { variant: "error", title: "Errore" },
    info: { variant: "info", title: "Info" },
    success: { variant: "success", title: "Successo" },
    warning: { variant: "warning", title: "Attenzione" },
};

// Ritardo prima che il banner compaia.
const BANNER_DELAY = 50;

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

    // Al massimo un timer del banner pending: un nuovo banner lo sostituisce (vince l'ultimo) e smontare
    // il provider lo cancella, così non scatta dopo il teardown (#446).
    const bannerTimer = useRef(null);

    useEffect(() => () => clearTimeout(bannerTimer.current), []);

    const showBanner = (type, message) => {
        clearTimeout(bannerTimer.current);
        bannerTimer.current = setTimeout(() => {
            setTypeAlert(type);
            setMessageAlert(message);
            setShowAlert(true);
        }, BANNER_DELAY);
    }

    // La libreria dei toast se l'alert va mostrato come toast, altrimenti null. Il device type dal config,
    // se presente, evita di caricare il rilevamento; sileo si carica solo per mobile e tablet (ADR 0013).
    const toastLibraryFor = async (customType) => {
        if (!sileoToastEnabled || customType) return null;
        const deviceType = customDeviceType || await loadDeviceType();
        if (!TOAST_DEVICES.includes(deviceType)) return null;
        return loadToastLibrary();
    }

    // Gli alert passano in coda, così uno che aspetta il chunk non sovrascrive uno lanciato dopo.
    const queue = useRef(Promise.resolve());

    // Funzione per settare l'alert
    const activeAlert = (type, message, customType = null) => {

        setShowAlert(false);

        // Se il chunk non si carica o il toast fallisce, l'alert diventa un banner: nessun alert va perso.
        queue.current = queue.current
            .then(() => toastLibraryFor(customType))
            .then((library) => {
                if (!library) {
                    showBanner(type, message);
                    return;
                }
                const { variant, title } = Object.hasOwn(TOASTS, type) ? TOASTS[type] : TOASTS.info;
                library.sileo[variant]({ title, description: message });
            })
            .catch(() => showBanner(type, message));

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
