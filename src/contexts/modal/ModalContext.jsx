import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ModalContext = createContext();

const ModalProvider = ({ children }) => {

    //? -------------------------------------- State ------------------------------------------------

    const [isOpen, setIsOpen] = useState(false);
    const [content, setContent] = useState(null);
    const [title, setTitle] = useState("");
    const [onConfirm, setOnConfirm] = useState(null);
    const [cancelCallback, setCancelCallback] = useState(null);
    const [item, setItem] = useState(null);
    const [formId, setFormId] = useState("modal-form");
    const [type, setType] = useState("submit");
    const [style, setStyle] = useState({});
    const [modalData, setModalData] = useState(null);
    const [headerContent, setHeaderContent] = useState(null);
    const [footerContent, setFooterContent] = useState(null);

    //? -------------------------------------- State ------------------------------------------------


    //? ------------------------------------- Funzioni ----------------------------------------------

    //* Funzione per aprire la modale
    const openModal = ({ modalData = {}, component = null, title = "", onConfirm = null, type = "submit", formId = "modal-form", item = null, style = {} } = {}) => {
        setModalData(modalData);
        setContent(() => component);
        setTitle(title);
        setOnConfirm(() => onConfirm);
        setType(type);
        setFormId(formId);
        setItem(item);
        setStyle(style);
        setIsOpen(true);
    };

    //* Funzione per chiudere la modale
    const closeModal = () => {
        setContent(null);
        setTitle("");
        setOnConfirm(null);
        setType("submit");
        setFormId("modal-form");
        setItem(null);
        setStyle({});
        setIsOpen(false);
        setModalData(null);
    };

    //* Stores the cancel callback as given: a plain function is never treated as a React updater.
    const setOnCancel = useCallback((fn) => setCancelCallback(() => fn), []);

    //* Runs the cancel callback. The older form setOnCancel(() => fn) stores a function that returns
    //* the real callback: when the stored one returns a function, that function runs too.
    const onCancel = useMemo(() => {
        if (!cancelCallback) return null;
        return (...args) => {
            const result = cancelCallback(...args);
            if (typeof result === "function") result(...args);
        };
    }, [cancelCallback]);

    //* Funzione per controllare il cambio degli input
    const handleChange = (e) => {
        const { name, value } = e.target;
        setModalData((prev) => ({
            ...prev,
            [name]: value,
        }));
    }

    //* Funzione di invio del form che restituisce i valori del form
    const handleSubmit = (e) => {
        e.preventDefault();
        if (onConfirm) {
            onConfirm(modalData);
            closeModal();
        }
    }

    //? ------------------------------------- Funzioni ----------------------------------------------


    const value = {
        isOpen,
        openModal,
        closeModal,
        content,
        title,
        onConfirm,
        type,
        item,
        formId,
        style,
        modalData,
        setModalData,
        handleChange,
        handleSubmit,
        headerContent,
        setHeaderContent,
        footerContent,
        setFooterContent,
        onCancel,
        setOnCancel
    }

    return (
        <ModalContext.Provider value={value}>
            {children}
        </ModalContext.Provider>
    )
}

const useModal = () => {
    const value = useContext(ModalContext);

    if (value === undefined) throw new Error('Non sei all\'interno del ModalProvider');

    return value;
}

export { ModalProvider, useModal }