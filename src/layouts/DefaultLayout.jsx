import { matchPath, Outlet, useLocation } from "react-router-dom";
import Loading from "../components/loading/Loading";
import { useLoading } from "../contexts/loading/useLoading.js";
import { useDefaultLoader } from "../contexts/loading/useDefaultLoader.js";
import { useAlert } from "../contexts/alert/useAlert.js";
import Alert from "../components/alert/Alert";
import Modal from "../components/modal/Modal";
import { useModal } from "../contexts/modal/useModal.js";
import { useConfig } from "../contexts/config/useConfig.js";
import { useEffect, useSyncExternalStore } from "react";
import { loadToastLibrary, getLoadedToastLibrary, subscribeToastLibrary } from "../hooks/toast/toastLoader.js";

const DefaultLayout = (props) => {

    const { isLoading } = useLoading();
    const defaultLoader = useDefaultLoader();
    const { showAlert } = useAlert();
    const { sileoToastConfig, sileoToastEnabled, pwa } = useConfig();
    const { isOpen, closeModal, onCancel, content, title, onConfirm, item, type, formId, style, headerContent, footerContent } = useModal();

    const location = useLocation();

    // Il viewport dei toast si monta quando la libreria è caricata, da qui o da un toast diretto (ADR 0013).
    const toastLibrary = useSyncExternalStore(subscribeToastLibrary, getLoadedToastLibrary);

    // Con i toast abilitati la libreria si carica all'avvio. Un fallimento qui non si segnala: il prossimo toast riprova.
    useEffect(() => {
        if (sileoToastEnabled) loadToastLibrary().catch(() => {});
    }, [sileoToastEnabled]);

    const {
        isMain = true,
        headerComponent = null,
        showHeaderOnLogin = false,
        headerExcludedRoutes = [],
        footerComponent = null,
        showFooterOnLogin = false,
        footerExcludedRoutes = [],
        promptComponent = null,
    } = props;

    // Recupero i dati per i toast si Sileo
    const defaultOptions = {
        fill: "#000000",
        duration: 2000,
        styles: {
            title: "text-white font-semibold",
            description: "text-white/75",
            badge: "bg-white/20"
        }
    }
    const toastPosition = sileoToastConfig?.position;
    const toastOptions = sileoToastConfig?.options || defaultOptions;

    // Funzione per verificare se il percorso attuale è escluso
    const isExcluded = headerExcludedRoutes.some(path => matchPath(path, location.pathname));

    // Se siamo in "/" (login), mostriamo l'header solo se showHeaderOnLogin è true altrimenti lo mostriamo solo se c'è un componente e la rotta non è esclusa
    let showHeader;
    if (location.pathname === "/") {
        showHeader = headerComponent && showHeaderOnLogin;
    } else {
        showHeader = headerComponent && !isExcluded;
    }

    // Funzione per verificare se il percorso attuale è escluso
    const footerIsExcluded = footerExcludedRoutes.some(path => matchPath(path, location.pathname));

    // Se siamo in "/" (login), mostriamo il footer solo se showHeaderOnLogin è true altrimenti lo mostriamo solo se c'è un componente e la rotta non è esclusa
    let showFooter;
    if (location.pathname === '/') {
        showFooter = footerComponent && showFooterOnLogin;
    } else {
        showFooter = footerComponent && !footerIsExcluded;
    }

    return (
        <>
            {(pwa && pwa.customPrompt) && promptComponent}

            {/* Loader legge isLoading da sé: resta montato, così alla fine fa il suo fade-out. */}
            {defaultLoader ?? (isLoading && <Loading />)}

            {showAlert && <Alert />}

            {/* Nessuna prop theme (sileo >= 0.1.6): senza theme sileo non imposta data-theme né un fill
                legato allo schema colori dell'OS, quindi i toast restano uguali per ogni host app (#311). */}
            {toastLibrary && (
                <toastLibrary.Toaster
                    position={toastPosition || "bottom-right"} // posizione di default
                    options={toastOptions} // opzioni
                />
            )}

            <Modal
                isOpen={isOpen}
                onClose={closeModal}
                onCancel={onCancel}
                title={title}
                formId={formId}
                onConfirm={onConfirm}
                type={type}
                item={item}
                style={style}
                headerContent={headerContent}
                footerContent={footerContent}
            >
                {content}
            </Modal>

            {showHeader && headerComponent}

            {isMain ?
                <main className={isLoading ? 'hidden' : ''}>
                    <Outlet />
                </main>
                :
                <Outlet />
            }

            {showFooter && footerComponent}
        </>
    )
}

export default DefaultLayout;