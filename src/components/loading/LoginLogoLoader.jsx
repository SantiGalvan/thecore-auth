import { useLoading } from "../../contexts/loading/useLoading.js";
import LoaderOverlay from "./LoaderOverlay";

// Interno: il loader con il logo della pagina di login (#533). `logoLoader` viene da useLogoLoader().
const LoginLogoLoader = ({ logoLoader, isActive }) => {

    const { loadingProps } = useLoading();

    return <LoaderOverlay {...logoLoader} isActive={isActive} content={loadingProps.children || loadingProps.text} isLogoFitted />;
}

export default LoginLogoLoader;
