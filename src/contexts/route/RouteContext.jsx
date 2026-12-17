import { RouteContext } from "./useRoutesInjection.js";

const RouteProvider = ({ children, publicRoutes = [], privateRoutes = [] }) => {
    return (
        <RouteContext.Provider value={{publicRoutes, privateRoutes}} >
            {children}
        </RouteContext.Provider>
    )
}

export { RouteProvider }
