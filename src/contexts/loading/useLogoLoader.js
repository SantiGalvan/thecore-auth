import { createContext, useContext } from "react";
import { useLoading } from "./useLoading.js";

// Interno, non esportato dal package. Le prop del loader con il logo della pagina di login: le fornisce
// PackageRoutes, l'unico che conosce quel logo. Sulle route della host app manca, e resta lo spinner (#533).
const LogoLoaderContext = createContext(null);

// Le prop del loader con il logo, o null quando la host app ha un suo componente o proprie route. Le opzioni di
// stile dello spinner nelle loading props non contano: chi vuole un altro loader passa il suo componente.
const useLogoLoader = () => {
    const logoLoader = useContext(LogoLoaderContext);
    const { loadingComponent } = useLoading();

    return loadingComponent ? null : logoLoader;
}

export { LogoLoaderContext, useLogoLoader }
