import { useEffect } from "react";

// Deprecato in favore di ConfigFileReaderAllBrowser (#456, ADR 0016): un solo warning per
// caricamento pagina, anche con più render o più mount, e nessun cambio di comportamento.
const DEPRECATION_MESSAGE = "[ConfigFileReader]: il componente ConfigFileReader è deprecato, usa ConfigFileReaderAllBrowser. Verrà rimosso nella 1.0.0.";
let hasWarnedDeprecation = false;

const ConfigFileReader = ({ show, isConfigPage, handleSelectFile }) => {

    useEffect(() => {
        if (hasWarnedDeprecation) return;

        hasWarnedDeprecation = true;
        console.warn(DEPRECATION_MESSAGE);
    }, []);

    return (
        <div className={`${isConfigPage ? `${show ? "opacity-100 translate-y-0 delay-200" : "opacity-0 translate-y-10"}` : ''}  p-4 text-center transition-all duration-700 transform`}>

            <h2 className="text-xl my-4">Seleziona il file <strong>config.json</strong> per recuperare le chiavi univoche del dispositivo</h2>

            <button onClick={handleSelectFile} className="my-4 bg-blue-500 text-white px-4 py-2 rounded-lg">
                Seleziona file
            </button>

        </div>
    );
}

export default ConfigFileReader;