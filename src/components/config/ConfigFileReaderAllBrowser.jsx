import { useRef } from "react";

// Safari su iPadOS 13+ invia di default uno user agent macOS: il touch screen distingue quell'iPad da un Mac.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// Testi italiani di default (#456): un'app host li sostituisce con le prop title, iosHint e buttonLabel.
const DEFAULT_TITLE = <>Seleziona il file <strong>config.json</strong> per recuperare le chiavi univoche del dispositivo</>;
const DEFAULT_IOS_HINT = <>Su iPhone/iPad: ricevi il file <strong>config.json</strong> e salvalo nell&apos;app <strong>File</strong> prima di selezionarlo.</>;
const DEFAULT_BUTTON_LABEL = "Seleziona file";

const ConfigFileReaderAllBrowser = ({
    show,
    isConfigPage,
    handleFileChange,
    title = DEFAULT_TITLE,
    iosHint = DEFAULT_IOS_HINT,
    buttonLabel = DEFAULT_BUTTON_LABEL,
}) => {

    const fileInputRef = useRef(null);

    const handleSelectFile = () => {
        // I browser emettono change solo se la selezione cambia: azzera la scelta precedente così
        // lo stesso config.json può essere scelto di nuovo. Azzerata qui, non dopo onChange, così
        // handleFileChange dell'host legge ancora event.target.files dopo un await.
        fileInputRef.current.value = "";
        fileInputRef.current.click();
    };

    return (
        <div className={`${isConfigPage ? `${show ? "opacity-100 translate-y-0 delay-200" : "opacity-0 translate-y-10"}` : ''}  p-4 text-center transition-all duration-700 transform`}>

            <h2 className="text-xl my-4">{title}</h2>

            {isIOS && (
                <p className="text-sm text-gray-500 mb-2">
                    {iosHint}
                </p>
            )}

            <div>
                {/* Input nascosto */}
                <input
                    type="file"
                    accept=".json"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                />

                {/* Bottone visibile */}
                <button
                    onClick={handleSelectFile}
                    className="my-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow hover:bg-blue-600 transition-colors"
                >
                    {buttonLabel}
                </button>
            </div>

        </div>
    );
}

export default ConfigFileReaderAllBrowser;