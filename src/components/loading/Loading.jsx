import { ImSpinner9 } from "react-icons/im";
import { useLoading } from "../../contexts/loading/useLoading.js";
import { useDefaultLoader } from "../../contexts/loading/useDefaultLoader.js";
import { AutologinRunningContext } from "../../contexts/loading/useAutologinRunning.js";

const Loading = () => {

    const { loadingProps, loadingComponent } = useLoading();
    const { spinner = true, spinnerStyle, text, textStyle, children, containerStyle, overrideStyle = {} } = loadingProps;
    const defaultLoader = useDefaultLoader();

    // Una pagina può montare Loading con una sua condizione, senza isLoading: qui il loader è sempre visibile,
    // come durante l'autologin.
    if (defaultLoader) return <AutologinRunningContext.Provider value={true}>{defaultLoader}</AutologinRunningContext.Provider>;

    return (
        loadingComponent ?
            loadingComponent :
            (<div role="status" className={overrideStyle.container || `fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999] ${containerStyle}`}>
                {spinner && <ImSpinner9 aria-hidden="true" className={overrideStyle.spinner || `text-[20rem] relative animate-spin text-spinner ${spinnerStyle}`} />}
                {children ? children : <p className={overrideStyle.text || `text-white text-2xl select-none absolute ${textStyle}`}>{text || 'Caricamento...'}</p>}
            </div>)
    )
}

export default Loading;