import { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import ModalFooter from "./footer/ModalFooter";
import ModalHeader from "./header/ModalHeader";
import ModalMain from "./main/ModalMain";

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Modal = ({ isOpen, onClose, onCancel, title, formId, children, item, onConfirm, type = 'submit', style = {}, headerContent, footerContent }) => {

    const modalRef = useRef(null);

    const [show, setShow] = useState(isOpen);

    const handleTransitionEnd = () => {
        if (!isOpen) setShow(false);
    };

    //* Calcolo dello style della modale
    const modalWidth = style.width ?? (type === 'delete' ? 'max-w-md w-auto' : 'w-full max-w-4xl');
    const bgModal = style.bgModal ?? 'bg-white';
    const bgOverlay = style.bgOverlay ?? 'bg-black/50';
    const zIndex = style.zIndex ?? "z-50";

    //* Escape e click sul backdrop seguono la stessa regola: onCancel sostituisce onClose se presente
    const dismiss = onCancel || onClose;

    //* Focus trap: Tab dopo l'ultimo elemento focusable torna al primo, Shift+Tab al contrario
    //* Gli eventi React risalgono attraverso i portal: un tasto premuto nel portal di una modale
    //* annidata raggiunge anche questo overlay, quindi il controllo sul DOM lo lascia al trap di quella modale.
    const trapFocus = (e) => {
        if (e.key !== 'Tab' || !e.currentTarget.contains(e.target)) return;

        const panel = modalRef.current;
        const focusables = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)];
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        //* Il pannello stesso e l'overlay intorno vengono prima del primo elemento focusable
        const atStart = active === first || active === panel || !panel.contains(active);

        if (!focusables.length) {
            e.preventDefault();
            panel.focus();
        } else if (e.shiftKey && atStart) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && active === last) {
            e.preventDefault();
            first.focus();
        }
    };

    //* Apertura della modale: show segue isOpen già durante il render, così il portal compare
    //* nello stesso commit dell'apertura, senza un render in più causato da un setState in un effect.
    if (isOpen && !show) setShow(true);

    //? -------------------------------------- useEffect --------------------------------------------
    //* L'unico handler di Escape: vede ogni pressione ovunque sia il focus, ed esegue dismiss una volta.
    //* DefaultLayout tiene montata una modale chiusa: ascoltare solo quando è aperta rende Escape inerte.
    useEffect(() => {
        if (!isOpen) return;

        const handleEsc = (e) => {
            if (e.key === 'Escape') dismiss();
        };

        document.addEventListener("keydown", handleEsc);
        return () => document.removeEventListener("keydown", handleEsc);
    }, [isOpen, dismiss]);

    //* Sposta il focus nel dialog all'apertura e lo restituisce alla chiusura. Aspetta anche show:
    //* una modale montata chiusa (come la tiene DefaultLayout) non ha ancora il portal quando isOpen diventa true.
    useEffect(() => {
        if (!isOpen || !show) return;

        const previouslyFocused = document.activeElement;
        modalRef.current?.focus();
        return () => previouslyFocused?.focus();
    }, [isOpen, show]);
    //? -------------------------------------- useEffect --------------------------------------------

    return show ? ReactDOM.createPortal(
        <div
            className={style.overlayStyle || `fixed inset-0 ${zIndex} flex items-center justify-center transition-opacity duration-200 ${isOpen ? `${bgOverlay} opacity-100` : 'opacity-0'}`}
            onClick={dismiss}
            onTransitionEnd={handleTransitionEnd}
            onKeyDown={trapFocus}
            role="button"
            tabIndex={0}
            aria-label="Chiudi modale"
        >
            <div
                ref={modalRef}
                className={style.modalStyle || `relative ${bgModal} rounded-lg p-6 shadow-xl ${modalWidth} transform transition-transform duration-200 ${isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                tabIndex={-1}
            >

                {/* Header */}
                {headerContent ?
                    headerContent :
                    <ModalHeader
                        onClose={onClose}
                        onCancel={onCancel}
                        type={type}
                        title={title}
                        name={item?.name}
                    />
                }

                {/* Main */}
                <ModalMain
                    type={type}
                    item={item}
                    overrideStyle={style.overrideStyle}
                >
                    {children}
                </ModalMain>

                {/* Footer */}
                {footerContent ?
                    footerContent :
                    <ModalFooter
                        onClose={onClose}
                        onCancel={onCancel}
                        onConfirm={onConfirm}
                        type={type}
                        formId={formId}
                        style={style}
                    />
                }

            </div>

        </div >,
        document.body
    ) : null;
}

export default Modal;