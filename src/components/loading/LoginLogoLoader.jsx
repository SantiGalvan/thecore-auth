import { useLoading } from "../../contexts/loading/useLoading.js";
import LoaderOverlay from "./LoaderOverlay";
import { LOGIN_LOADER_GRADIENTS } from "./loginLoaderGradients.js";

// L'arancione dell'icona del package, come --color-primary di default.
const RING_COLOR = "#f56907";

// Interno: il loader con il logo della pagina di login (#533). `logoLoader` viene da useLogoLoader().
const LoginLogoLoader = ({ logoLoader, isActive }) => {

    const { loadingProps } = useLoading();
    const { gradients, moreGradients, spinnerColor } = logoLoader;

    // Montato anche a riposo nel layout di default: lì la host app può aver azzerato le loading props.
    return (
        <LoaderOverlay
            {...logoLoader}
            gradients={gradients ?? [...LOGIN_LOADER_GRADIENTS, ...(moreGradients ?? [])]}
            spinnerColor={spinnerColor ?? RING_COLOR}
            isActive={isActive}
            content={loadingProps?.children || loadingProps?.text}
            keepsLogoRatio
        />
    );
}

export default LoginLogoLoader;
