import { createContext, useContext } from "react";
import { useLoading } from "./useLoading.js";

// Interno, non esportato dal package. Il Loader con il logo della pagina di login, creato da PackageRoutes, che è
// l'unico a conoscere quel logo: sulle route della host app manca, e resta lo spinner (#533).
const DefaultLoaderContext = createContext(null);

// null quando la host app ha un suo componente di loading, che vince sempre.
const useDefaultLoader = () => {
    const defaultLoader = useContext(DefaultLoaderContext);
    const { loadingComponent } = useLoading();

    return loadingComponent ? null : defaultLoader;
}

export { DefaultLoaderContext, useDefaultLoader }
