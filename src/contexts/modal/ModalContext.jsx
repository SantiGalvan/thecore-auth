import { createContext, useContext, useState } from "react";

const ModalContext = createContext();

const ModalProvider = ({ children }) => {

    //? -------------------------------------- State ------------------------------------------------

    const [isOpen, setIsOpen] = useState(false);
    const [content, setContent] = useState(null);
    const [title, setTitle] = useState("");
    const [onConfirm, setOnConfirm] = useState(null);
    const [cancelCallback, setCancelCallback] = useState(null);
    const [optionCancelCallback, setOptionCancelCallback] = useState(null);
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
    const openModal = ({ modalData = {}, component = null, title = "", onConfirm = null, onCancel = null, type = "submit", formId = "modal-form", item = null, style = {} } = {}) => {
        setModalData(modalData);
        setContent(() => component);
        setTitle(title);
        setOnConfirm(() => onConfirm);
        setOptionCancelCallback(() => onCancel);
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
        setOptionCancelCallback(null);
        setType("submit");
        setFormId("modal-form");
        setItem(null);
        setStyle({});
        setIsOpen(false);
        setModalData(null);
        //* Header, footer e la callback di setOnCancel appartengono alla modale per cui sono stati impostati:
        //* la modale successiva parte dai default, a meno che la pagina non li imposti di nuovo.
        setHeaderContent(null);
        setFooterContent(null);
        setCancelCallback(null);
    };

    //* Salva la callback di cancel così com'è: una semplice funzione non viene mai trattata come updater di React.
    const setOnCancel = (fn) => setCancelCallback(() => fn);

    //* L'opzione onCancel di openModal vale solo per quella modale e vince su setOnCancel. Come
    //* l'opzione onConfirm, chiude la modale dopo essere stata eseguita.
    //* Altrimenti esegue la callback di setOnCancel. La vecchia forma setOnCancel(() => fn) salva una
    //* funzione che restituisce la callback reale: se quella salvata restituisce una funzione, esegue anche quella.
    const onCancel = optionCancelCallback ? (...args) => {
        optionCancelCallback(...args);
        closeModal();
    } : cancelCallback ? (...args) => {
        const result = cancelCallback(...args);
        if (typeof result === "function") result(...args);
    } : null;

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