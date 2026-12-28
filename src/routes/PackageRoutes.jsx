import { Outlet, Route, Routes } from "react-router-dom";
import DefaultLayout from "../layouts/DefaultLayout";
import Login from "../pages/login/Login";
import AuthPage from "../middlewares/auth/AuthPage";
import Dashboard from "../pages/user/Dashboard";
import Logo from './DefaultLogo';
import { defaultFavicon } from './defaultFavicon.js';
import React, { useEffect, useMemo } from "react";
import { useRoutesInjection } from "../contexts/route/useRoutesInjection.js";
import { DefaultLoaderContext } from "../contexts/loading/useDefaultLoader.js";
import Loader from "../components/loading/Loader";
import { DEFAULT_LOADER_GRADIENTS, DEFAULT_LOADER_RING_COLOR } from "./defaultLoaderLook.js";
import { useConfig } from "../contexts/config/useConfig.js";
import { UsePageTitle } from "../hooks/title/UsePageTitle";
import ErrorPage from "../pages/error/ErrorPage";

const PackageRoutes = (props) => {

    const { publicRoutes, privateRoutes } = useRoutesInjection();
    const { firstPrivatePath, routes, defaultTitle } = useConfig();
    UsePageTitle(routes, defaultTitle);

    const {
        logoImg = Logo,
        loginProps,
        loaderProps,
        pathImg = defaultFavicon,
        firstPrivateElement = <Dashboard />,
        globalLayout,
        isMain,
        headerComponent,
        showHeaderOnLogin,
        headerExcludedRoutes,
        footerComponent,
        showFooterOnLogin,
        footerExcludedRoutes,
        privateProvider,
        customProvider,
        promptComponent
    } = props;

    let layout;

    if (globalLayout === "none") {
        layout = null;
    } else if (React.isValidElement(globalLayout)) {
        layout = globalLayout;
    } else {
        layout = (
            <DefaultLayout
                isMain={isMain}
                headerComponent={headerComponent}
                showHeaderOnLogin={showHeaderOnLogin}
                headerExcludedRoutes={headerExcludedRoutes}
                footerComponent={footerComponent}
                showFooterOnLogin={showFooterOnLogin}
                footerExcludedRoutes={footerExcludedRoutes}
                promptComponent={promptComponent}
            />
        );
    }

    const providerElement = useMemo(() => {
        // Se c’è privateProvider, lo avvolgo con customProvider o AuthPage
        if (privateProvider) {
            return React.cloneElement(
                privateProvider,
                {},
                customProvider ? (
                    React.cloneElement(customProvider, {}, <AuthPage><Outlet /></AuthPage>)
                ) : (
                    <AuthPage><Outlet /></AuthPage>
                )
            );
        }

        // Se non c’è privateProvider ma c’è customProvider
        if (customProvider) {
            return React.cloneElement(customProvider, {}, <AuthPage><Outlet /></AuthPage>);
        }

        // fallback semplice
        return <AuthPage><Outlet /></AuthPage>;
    }, [privateProvider, customProvider]);

    const iconUpdater = () => {
        const favicon = document.querySelector("link[rel='icon']");

        // Una pagina host senza link alla favicon mantiene il suo head così com'è.
        if (favicon && pathImg) favicon.href = pathImg;
    }

    useEffect(() => {
        iconUpdater();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Lo stesso logo della pagina di login: la host app cambia solo colori e testo.
    const { gradients = DEFAULT_LOADER_GRADIENTS, spinnerColor = DEFAULT_LOADER_RING_COLOR, text } = loaderProps ?? {};

    return (
        <DefaultLoaderContext.Provider value={<Loader Logo={logoImg} gradients={gradients} spinnerColor={spinnerColor} text={text} />}>
            <Routes>

                <Route element={layout}>

                    {/* Rotte pubbliche */}
                    <Route path="/">

                        <Route index element={<Login {...loginProps} Logo={logoImg} />} />

                        {/* Nuove rotte da inserire con il Context */}
                        {publicRoutes.map((route, i) => (
                            <Route key={`public-${i}`} path={route.path} element={route.element} />
                        ))}

                    </Route>

                    {/* Rotte private */}
                    <Route element={providerElement} >

                        <Route path={`${firstPrivatePath ?? '/dashboard/'}:id`} element={firstPrivateElement} />

                        {/* Nuove rotte da inserire con il Context */}
                        {privateRoutes.map((route, i) => (
                            <Route key={`private-${i}`} path={route.path} element={route.element} />
                        ))}

                    </Route>

                    {/* Rotte sconosciute: dichiarate per ultime così la route "*" della host app ha comunque la precedenza */}
                    <Route path="*" element={<ErrorPage errorShow errorMessage="Pagina non trovata" />} />

                </Route>

            </Routes>
        </DefaultLoaderContext.Provider>
    )
}

export default PackageRoutes;