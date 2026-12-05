import { Outlet, Route, Routes } from "react-router-dom";
import DefaultLayout from "../layouts/DefaultLayout";
import Login from "../pages/login/Login";
import AuthPage from "../middlewares/auth/AuthPage";
import Dashboard from "../pages/user/Dashboard";
import Logo from '../assets/MyWarehouse.svg?react';
// Inlined as a data URI, so the default favicon needs no file in the host app's build (#121).
import defaultFavicon from '../assets/MyWarehouse.svg?url&inline';
import React, { useEffect, useMemo } from "react";
import { useRoutesInjection } from "../contexts/route/RouteContext";
import { useConfig } from "../contexts/config/ConfigContext";
import { UsePageTitle } from "../hooks/title/UsePageTitle";
import ErrorPage from "../pages/error/ErrorPage";

const PackageRoutes = (props) => {

    const { publicRoutes, privateRoutes } = useRoutesInjection();
    const { firstPrivatePath, routes, defaultTitle } = useConfig();
    UsePageTitle(routes, defaultTitle);

    const {
        logoImg = Logo,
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

        // A host page without a favicon link keeps its head as it is.
        if (favicon && pathImg) favicon.href = pathImg;
    }

    useEffect(() => {
        iconUpdater();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Routes>

            <Route element={layout}>

                {/* Rotte pubbliche */}
                <Route path="/">

                    <Route index element={<Login Logo={logoImg} />} />
                    {/* <Route index element={<SmartLogin Logo={logoImg} />} /> */}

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

                {/* Unknown routes: declared last so a host app's own "*" route still takes precedence */}
                <Route path="*" element={<ErrorPage errorShow errorMessage="Pagina non trovata" />} />

            </Route>

        </Routes>
    )
}

export default PackageRoutes;