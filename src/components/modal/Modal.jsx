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

    //* Escape and backdrop click share one rule: onCancel replaces onClose when given
    const dismiss = onCancel || onClose;

    //* Focus trap: Tab past the last focusable element wraps to the first, Shift+Tab the other way
    //* React events bubble through portals: a key pressed in a nested modal's portal reaches this
    //* overlay too, so the DOM check leaves it to that modal's own trap.
    const trapFocus = (e) => {
        if (e.key !== 'Tab' || !e.currentTarget.contains(e.target)) return;

        const panel = modalRef.current;
        const focusables = [...panel.querySelectorAll(FOCUSABLE_SELECTOR)];
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        //* The panel itself and the overlay around it come before the first focusable element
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

    //? -------------------------------------- useEffect --------------------------------------------
    //* useEffect per l'apertura della modale
    useEffect(() => {
        if (isOpen) setShow(true);
    }, [isOpen]);

    //* The only Escape handler: it sees every press wherever the focus is, and runs dismiss once.
    //* DefaultLayout keeps a closed modal mounted: listening only while open keeps Escape inert.
    useEffect(() => {
        if (!isOpen) return;

        const handleEsc = (e) => {
            if (e.key === 'Escape') dismiss();
        };

        document.addEventListener("keydown", handleEsc);
        return () => document.removeEventListener("keydown", handleEsc);
    }, [isOpen, dismiss]);

    //* Moves the focus into the dialog on open and gives it back on close. It waits for show too:
    //* a modal mounted closed (as DefaultLayout keeps it) has no portal yet when isOpen turns true.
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