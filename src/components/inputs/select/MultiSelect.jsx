import { useEffect, useId, useRef, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { useClickOutside } from "../../../hooks/ui/useClickOutside";

const EMPTY_ARRAY = [];

// Un valore da mostrare manca quando è falsy, tranne il numero 0, che viene mostrato.
const hasDisplayValue = (value) => value === 0 || Boolean(value);

const DEFAULT_CLASSNAMES = {
    container: "relative w-full mb-4",
    label: "mb-2 text-input-label font-medium text-color-label",
    trigger: "border border-gray-300 rounded-lg p-2 flex flex-wrap gap-1 cursor-pointer h-[43px] bg-white overflow-x-auto scrollbar-none",
    placeholder: "text-gray-400 text-sm",
    tag: "bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-sm flex items-center gap-1",
    tagButton: "text-blue-500 hover:text-blue-700 cursor-pointer",
    chevron: "w-5 h-5 ml-auto text-gray-500 transition-transform duration-200",
    dropdown: "absolute w-full mt-1 bg-input-bg border border-input-border rounded-lg shadow-lg max-h-50 overflow-hidden z-10",
    searchInput: "w-full p-2 border-b border-gray-200 outline-none",
    list: "max-h-40 overflow-auto",
    listItem: "px-3 py-2 cursor-pointer hover:bg-blue-50",
    listItemSelected: "bg-blue-100",
    listItemActive: "ring-2 ring-inset ring-blue-400",
    noResults: "px-3 py-2 text-gray-500 text-sm",
};

const MultiSelect = ({
    // Dati
    label,
    items,
    value = EMPTY_ARRAY,
    placeholder,
    displayKey,
    valueKey,
    idKey = "id",
    // Aggiornamento del filtro
    type,
    updateFilter,
    // Override dei testi (i18n)
    searchPlaceholder = "Cerca...",
    noResultsText = "Nessun risultato",
    // Override degli stili (uniti ai default)
    classNames = {},
}) => {

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    // Indice, nella lista filtrata, dell'opzione evidenziata da tastiera (-1 = nessuna).
    const [activeIndex, setActiveIndex] = useState(-1);

    const containerRef = useRef(null);
    const triggerRef = useRef(null);
    const activeOptionRef = useRef(null);

    const id = useId();
    const labelId = `${id}-label`;
    const listboxId = `${id}-listbox`;
    const optionId = (index) => `${id}-option-${index}`;

    const cx = { ...DEFAULT_CLASSNAMES, ...classNames };

    useClickOutside(containerRef, () => setOpen(false));

    // Mantiene visibile l'opzione evidenziata dentro la lista scrollabile.
    useEffect(() => {
        activeOptionRef.current?.scrollIntoView({ block: "nearest" });
    }, [activeIndex]);

    const openList = () => {
        setActiveIndex(-1);
        setOpen(true);
    };

    const closeList = () => {
        setOpen(false);
        triggerRef.current.focus();
    };

    const toggleOption = (option) => {
        if (type) {
            updateFilter((prev) => {
                const alreadySelected = prev[type].some((item) => item[idKey] === option[idKey]);
                return {
                    ...prev,
                    [type]: alreadySelected
                        ? prev[type].filter((item) => item[idKey] !== option[idKey])
                        : [...prev[type], option],
                };
            });
        } else {
            const alreadySelected = value.some((item) => item[idKey] === option[idKey]);
            const newValue = alreadySelected
                ? value.filter((item) => item[idKey] !== option[idKey])
                : [...value, option];
            updateFilter(newValue);
        }
    };

    const getDisplayText = (item) => {
        if (Array.isArray(displayKey)) {
            return displayKey.map((key) => item[key]).filter(hasDisplayValue).join(" ");
        }
        if (typeof displayKey === "string" && hasDisplayValue(item[displayKey])) {
            // Il filtro di ricerca porta questo testo in minuscolo: un numero deve diventare una stringa.
            return String(item[displayKey]);
        }
        const fallback = [item.code, item.name, item.label].find(hasDisplayValue);
        return String(fallback ?? item[idKey] ?? "");
    };

    const filteredItems = items?.filter((item) =>
        getDisplayText(item).toLowerCase().includes(search.toLowerCase())
    ) ?? EMPTY_ARRAY;

    const isSelected = (item) => value.some((s) => s[idKey] === item[idKey]);

    // Un highlight oltre la fine della lista (gli item sono diminuiti mentre era aperta) vale come nessuno.
    const highlighted = activeIndex < filteredItems.length ? activeIndex : -1;
    const labelledBy = label ? labelId : undefined;

    const handleTriggerKeyDown = (e) => {
        // I tasti premuti sul pulsante di rimozione di un tag appartengono a quel pulsante.
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
            e.preventDefault();
            openList();
        }
    };

    const handleSearchKeyDown = (e) => {
        const last = filteredItems.length - 1;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex(Math.min(highlighted + 1, last));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex(Math.max(highlighted - 1, 0));
        } else if (e.key === "Enter" && highlighted >= 0) {
            e.preventDefault();
            toggleOption(filteredItems[highlighted]);
        }
    };

    // Escape ovunque dentro una lista aperta la chiude. Si ferma qui, così un Modal che la contiene,
    // che si chiude quando un Escape raggiunge document, resta aperto.
    const handleKeyDown = (e) => {
        if (e.key === "Escape" && open) {
            e.stopPropagation();
            closeList();
        }
    };

    // Uscire con Tab chiude la lista, come un click fuori. Un relatedTarget null vuol dire che il focus
    // non è andato da nessuna parte (es. click su un'opzione, che non è focusable), quindi la lista resta aperta.
    const handleBlur = (e) => {
        if (e.relatedTarget && !containerRef.current.contains(e.relatedTarget)) setOpen(false);
    };

    return (
        <div ref={containerRef} className={cx.container} onBlur={handleBlur} onKeyDown={handleKeyDown}>

            {label && <div id={labelId} className={cx.label}>{label}</div>}

            {/* Trigger */}
            <div
                ref={triggerRef}
                role="combobox"
                tabIndex={0}
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-controls={open ? listboxId : undefined}
                aria-labelledby={labelledBy}
                className={cx.trigger}
                onClick={() => (open ? setOpen(false) : openList())}
                onKeyDown={handleTriggerKeyDown}
            >
                {value.length > 0 ? (
                    value.map((item) => (
                        <span key={item[idKey]} className={cx.tag}>
                            {valueKey ? item[valueKey] : getDisplayText(item)}
                            <button
                                type="button"
                                className={cx.tagButton}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    toggleOption(item);
                                    // Il pulsante viene smontato con il suo tag: mantiene il focus nel componente.
                                    triggerRef.current.focus();
                                }}
                            >
                                ✕
                            </button>
                        </span>
                    ))
                ) : (
                    <span className={cx.placeholder}>{placeholder}</span>
                )}

                <FaChevronDown className={`${cx.chevron} ${open ? "rotate-180" : "rotate-0"}`} />
            </div>

            {/* Dropdown */}
            {open && (
                <div className={cx.dropdown}>
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setActiveIndex(-1);
                        }}
                        onKeyDown={handleSearchKeyDown}
                        aria-controls={listboxId}
                        aria-activedescendant={highlighted >= 0 ? optionId(highlighted) : undefined}
                        placeholder={searchPlaceholder}
                        className={cx.searchInput}
                        autoFocus
                    />
                    <ul
                        id={listboxId}
                        role="listbox"
                        aria-multiselectable="true"
                        aria-labelledby={labelledBy}
                        className={cx.list}
                    >
                        {filteredItems.length > 0 ? (
                            filteredItems.map((item, index) => {
                                const isActive = index === highlighted;
                                return (
                                    <li
                                        key={item[idKey]}
                                        id={optionId(index)}
                                        ref={isActive ? activeOptionRef : undefined}
                                        role="option"
                                        aria-selected={isSelected(item)}
                                        // Le opzioni non prendono il focus: lo tiene nella ricerca così la tastiera continua a funzionare.
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => toggleOption(item)}
                                        className={`${cx.listItem} ${isSelected(item) ? cx.listItemSelected : ""}${isActive ? ` ${cx.listItemActive}` : ""}`}
                                    >
                                        {getDisplayText(item)}
                                    </li>
                                );
                            })
                        ) : (
                            <li role="presentation" className={cx.noResults}>{noResultsText}</li>
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default MultiSelect;