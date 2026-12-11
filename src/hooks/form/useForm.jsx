import { useState } from "react";

const useForm = (initialValues = {}) => {
    // Snapshot degli initialValues del primo render: resetForm lo ripristina anche quando
    // la host app passa un nuovo oggetto nei render successivi (#140).
    const [initialSnapshot] = useState(initialValues);
    const [values, setValues] = useState(initialSnapshot);
    const [files, setFiles] = useState({});       // per file multipli
    const [previews, setPreviews] = useState({}); // per preview immagini

    // Gestione classica input
    const handleChange = (field, value) => {
        setValues(prev => ({
            ...prev,
            [field]: value
        }));
    };

    // Aggiunge file senza cancellare i precedenti
    const addFiles = (field, fileList) => {
        const fileArray = Array.from(fileList);

        // append dei nuovi file
        setFiles(prev => ({
            ...prev,
            [field]: [...(prev[field] || []), ...fileArray]
        }));

        // append delle nuove preview
        const previewUrls = fileArray.map(file => URL.createObjectURL(file));
        setPreviews(prev => ({
            ...prev,
            [field]: [...(prev[field] || []), ...previewUrls]
        }));
    };

    // Sostituisce completamente i file
    const replaceFiles = (field, fileList) => {
        const fileArray = Array.from(fileList);

        setFiles(prev => ({
            ...prev,
            [field]: fileArray
        }));

        const previewUrls = fileArray.map(file => URL.createObjectURL(file));
        setPreviews(prev => ({
            ...prev,
            [field]: previewUrls
        }));
    };

    // Rimuove un singolo file e la sua preview per indice.
    // Un campo senza file resta com'è: restituire prev rende la chiamata un no-op (#142).
    const removeAt = (field, index) => prev => {
        if (!prev[field]) return prev;
        return {
            ...prev,
            [field]: prev[field].filter((_, i) => i !== index)
        };
    };

    const removeFile = (field, index) => {
        setFiles(removeAt(field, index));
        setPreviews(removeAt(field, index));
    };

    // Reset totale
    const resetForm = () => {
        setValues(initialSnapshot);
        setFiles({});
        setPreviews({});
    };

    return {
        values,
        handleChange,
        files,
        previews,
        addFiles,
        replaceFiles,
        removeFile,
        setValues,
        resetForm
    };
};

export { useForm };