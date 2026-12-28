import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { Link, MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import PackageRoutes from "../routes/PackageRoutes";
import DefaultLayout from "../layouts/DefaultLayout";
import Loading from "../components/loading/Loading";
import LoadingComponent from "../components/loading/LoadingComponent";
import { RouteProvider } from "../contexts/route/RouteContext";
import { LoadingProvider } from "../contexts/loading/LoadingContext";
import { useLoading } from "../contexts/loading/useLoading.js";
import { AlertProvider } from "../contexts/alert/AlertContext";
import { ModalProvider } from "../contexts/modal/ModalContext";
import { LoginFormProvider } from "../contexts/login/LoginFormContext";
import { ensureHostPageChrome } from "./hostPage.js";

// AuthContext e ConfigContext mockati tramite i loro hook (seam S3), come in PackageRoutes.test.jsx. I provider
// di loading, alert, modal e login form sono quelli veri; l'orologio è finto (S4).
const fakes = vi.hoisted(() => ({ auth: {}, config: {}, loading: null }));

vi.mock("../contexts/auth/useAuth.js", () => ({
    useAuth: () => fakes.auth,
}));

vi.mock("../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const FADE_OUT = 300;
const FIRST_GRADIENT = "from-[#ff0000]/40";
const BRAND_ORANGE = "#f56907";

const HostLogo = (props) => <svg role="img" aria-label="Warehouse logo" {...props} />;
const OtherLogo = (props) => <svg role="img" aria-label="Loader logo" {...props} />;

const LandingPage = ({ startsLoading }) => {
    const { setIsLoading } = useLoading();
    useEffect(() => { if (startsLoading) setIsLoading(true); }, [startsLoading, setIsLoading]);
    return <h1>Landing page</h1>;
};

// Dà ai test lo stesso useLoading() che legge una pagina della host app.
const LoadingControls = () => {
    const loading = useLoading();
    useEffect(() => { fakes.loading = loading; });
    return null;
};

const renderHostApp = ({ props = {}, defaultComponent, startsLoading = false, routes, route = "/dashboard/7" } = {}) => render(
    <MemoryRouter initialEntries={[route]}>
        <LoadingProvider defaultComponent={defaultComponent}>
            <AlertProvider>
                <LoginFormProvider>
                    <ModalProvider>
                        <LoadingControls />
                        <Link to="/dashboard/7">Go to the landing page</Link>
                        <RouteProvider>
                            {routes ?? <PackageRoutes logoImg={HostLogo} firstPrivateElement={<LandingPage startsLoading={startsLoading} />} {...props} />}
                        </RouteProvider>
                    </ModalProvider>
                </LoginFormProvider>
            </AlertProvider>
        </LoadingProvider>
    </MemoryRouter>
);

const advance = (ms) => act(() => vi.advanceTimersByTime(ms));
const startLoading = (loadingProps) => act(() => {
    if (loadingProps) fakes.loading.setLoadingProps(loadingProps);
    fakes.loading.setIsLoading(true);
});
const stopLoading = () => act(() => fakes.loading.setIsLoading(false));
const goToLandingPage = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole("link", { name: "Go to the landing page" }));

const loader = () => screen.queryByRole("status");
// Il logo del loader è nascosto agli screen reader, quindi si cerca con hidden; quello del login sta fuori dal loader.
const loaderLogo = (name = "Warehouse logo") =>
    screen.queryAllByRole("img", { name, hidden: true }).find((logo) => loader()?.contains(logo));

const expectLogoLoader = (name) => {
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(loaderLogo(name)).toBeVisible();
};

const expectSpinner = (text = "Caricamento...") => {
    expect(loader()).toHaveClass("bg-loading-bg");
    expect(screen.getByText(text)).toBeVisible();
    expect(loaderLogo()).toBeUndefined();
};

describe("loading screen on the package routes (#533)", () => {
    beforeEach(() => {
        ensureHostPageChrome();
        localStorage.clear();
        fakes.auth = { isAuthenticated: true, autoLoginError: null, login: vi.fn(), retryAutoLogin: vi.fn() };
        fakes.config = { firstPrivatePath: "/dashboard/", alertTimeout: 10000, autoLogin: false, sileoToastEnabled: false };
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    describe("default and precedence", () => {
        it("shows the logo of the login page while a page of the host app loads", () => {
            renderHostApp();
            expect(loader()).not.toBeInTheDocument();

            startLoading();

            expectLogoLoader();
            expect(screen.getByText("Caricamento...")).toHaveClass("sr-only");
        });

        it("has the colors of the package's icon by default: a warm soft gradient on white and an orange ring", () => {
            vi.spyOn(Math, "random").mockReturnValue(0);
            renderHostApp();
            startLoading();

            expect(loader()).toHaveClass("bg-white", FIRST_GRADIENT);
            expect(loader().querySelector("circle")).toHaveAttribute("stroke", BRAND_ORANGE);
        });

        it("can pick one of the extra gradients in loaderProps", () => {
            vi.spyOn(Math, "random").mockReturnValue(0.99);
            renderHostApp({ props: { loaderProps: { moreGradients: ["bg-extra"] } } });
            startLoading();

            expect(loader()).toHaveClass("bg-extra");
        });

        it("shows it for the time asked with showLoadingFor", () => {
            renderHostApp();

            act(() => fakes.loading.showLoadingFor(1000));
            advance(999);
            expectLogoLoader();

            advance(1);
            advance(FADE_OUT);
            expect(loader()).not.toBeInTheDocument();
        });

        it("shows the package's logo when the host app passes no logoImg", () => {
            renderHostApp({ props: { logoImg: undefined } });
            startLoading();

            expect(loader().querySelector("svg[viewBox='0 0 108.413 108.413']")).toBeVisible();
        });

        it("shows the host app's loading component instead, given at the start or later", () => {
            renderHostApp({ defaultComponent: <p>Host loader</p> });
            startLoading();
            expect(screen.getByText("Host loader")).toBeVisible();
            expect(loader()).not.toBeInTheDocument();

            act(() => fakes.loading.setLoadingComponent(<p>Later loader</p>));
            expect(screen.getByText("Later loader")).toBeVisible();
            expect(loader()).not.toBeInTheDocument();
        });

        it("takes the look from loaderProps", () => {
            renderHostApp({ props: { loaderProps: { Logo: OtherLogo, spinnerColor: "#6366f1", gradients: ["bg-host"], containerSize: "h-40 w-40" } } });
            startLoading();

            expectLogoLoader("Loader logo");
            expect(loaderLogo()).toBeUndefined();
            expect(loader()).toHaveClass("bg-host");
            expect(loader().querySelector("circle")).toHaveAttribute("stroke", "#6366f1");
            expect(loader().querySelector(".h-40.w-40")).toBeInTheDocument();
        });

        it("keeps logoImg when loaderProps gives no logo", () => {
            renderHostApp({ props: { loaderProps: { Logo: undefined, spinnerColor: "#f56907" } } });
            startLoading();

            expectLogoLoader();
        });

        it("shows the host app's logo loader given in loaderProps, with the text of the loading props", () => {
            renderHostApp({ props: { loaderProps: { NewLogoLoader: () => <p>Host logo loader</p> } } });
            startLoading({ text: "Syncing data" });

            expect(loader()).toHaveTextContent("Host logo loaderSyncing data");
        });

        it("keeps the spinner on host-app routes, where the package knows no logo", () => {
            renderHostApp({
                routes: (
                    <Routes>
                        <Route element={<DefaultLayout />}>
                            <Route path="/dashboard/:id" element={<LandingPage />} />
                        </Route>
                    </Routes>
                ),
            });
            startLoading();

            expectSpinner();
        });

        // Lo stesso componente della documentazione di PackageRoutes ("Keeping the spinner").
        it("keeps the spinner with the default component of the docs", () => {
            const SpinnerLoading = () => {
                const { loadingProps } = useLoading();
                const { containerStyle = "", spinnerStyle = "", textStyle = "", overrideStyle } = loadingProps;

                return (
                    <LoadingComponent
                        {...loadingProps}
                        overrideStyle={{
                            container: `fixed top-0 bottom-0 left-0 right-0 flex items-center justify-center bg-loading-bg z-[999] ${containerStyle}`,
                            spinner: `text-[20rem] relative animate-spin text-spinner ${spinnerStyle}`,
                            text: `text-white text-2xl select-none absolute ${textStyle}`,
                            ...overrideStyle,
                        }}
                    />
                );
            };
            renderHostApp({ defaultComponent: <SpinnerLoading /> });
            startLoading({ text: "Syncing data", textStyle: "italic" });

            expectSpinner("Syncing data");
            expect(screen.getByText("Syncing data")).toHaveClass("text-white", "italic");
        });
    });

    describe("content", () => {
        it("shows the text of the loading props in place of the hidden one", () => {
            renderHostApp();
            startLoading({ text: "Syncing data" });

            expectLogoLoader();
            expect(loader()).toHaveTextContent(/^Syncing data$/);
            expect(screen.getByText("Syncing data")).not.toHaveClass("sr-only");
            expect(screen.getByText("Syncing data").closest("[aria-hidden='true']")).toBeNull();
        });

        it("shows the children of the loading props in place of the text", () => {
            renderHostApp();
            startLoading({ text: "Ignored", children: <strong>Almost there</strong> });

            expectLogoLoader();
            expect(loader()).toHaveTextContent(/^Almost there$/);
        });

        it.each([
            ["spinner", { spinner: false }],
            ["spinnerStyle", { spinnerStyle: "text-red-500" }],
            ["textStyle", { textStyle: "italic" }],
            ["containerStyle", { containerStyle: "bg-red-500" }],
            ["overrideStyle", { overrideStyle: { text: "my-text" } }],
        ])("ignores %s, a style option of the spinner", (_option, style) => {
            renderHostApp();
            startLoading({ text: "Syncing data", ...style });

            expectLogoLoader();
            expect(loader()).toHaveTextContent(/^Syncing data$/);
            expect(loader()).not.toHaveClass("bg-red-500");
            expect(screen.getByText("Syncing data")).not.toHaveClass("italic");
            expect(screen.getByText("Syncing data")).not.toHaveClass("my-text");
        });
    });

    describe("fade-out in the default layout", () => {
        it("lets the page below show and receive the clicks while the loader fades out", () => {
            renderHostApp();
            startLoading();
            advance(10);
            expect(loader()).toHaveClass("opacity-100");
            expect(loader()).not.toHaveStyle({ pointerEvents: "none" });
            expect(screen.getByRole("heading", { name: "Landing page", hidden: true })).not.toBeVisible();

            stopLoading();
            expect(loader()).toHaveClass("opacity-0");
            expect(loader()).toHaveStyle({ pointerEvents: "none" });
            expect(screen.getByRole("heading", { name: "Landing page" })).toBeVisible();

            advance(FADE_OUT);
            expect(loader()).not.toBeInTheDocument();
        });

        it.each([
            ["empties", {}],
            ["resets to null", null],
        ])("keeps the text while it fades out when the host app %s the loading props", (_case, nextProps) => {
            renderHostApp();
            startLoading({ text: "Syncing data" });
            advance(10);

            stopLoading();
            act(() => fakes.loading.setLoadingProps(nextProps));
            expect(loader()).toHaveTextContent(/^Syncing data$/);

            advance(FADE_OUT);
            expect(loader()).not.toBeInTheDocument();
        });
    });

    describe("autologin", () => {
        beforeEach(() => {
            fakes.config.autoLogin = true;
            // user-event attende un timer vero tra un'azione e l'altra: l'orologio scorre anche da solo.
            vi.useRealTimers();
            vi.useFakeTimers({ shouldAdvanceTime: true });
        });

        it("shows one logo loader, which fades out over the landing page", async () => {
            renderHostApp({ route: "/" });
            advance(1000);
            expectLogoLoader();
            expect(loader()).toHaveClass("opacity-100");

            await goToLandingPage();
            expect(screen.getByRole("heading", { name: "Landing page" })).toBeVisible();
            expectLogoLoader();
            expect(loader()).toHaveClass("opacity-0");

            advance(FADE_OUT);
            expect(loader()).not.toBeInTheDocument();
        });

        it("keeps the same loader and gradient when the landing page starts loading right after", async () => {
            vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValue(0.99);
            renderHostApp({ route: "/", startsLoading: true });
            advance(10);
            const autologinLoader = loader();
            expect(autologinLoader).toHaveClass(FIRST_GRADIENT);

            await goToLandingPage();
            advance(10);

            expect(loader()).toBe(autologinLoader);
            expect(loader()).toHaveClass(FIRST_GRADIENT, "opacity-100");
        });

        it("shows the logo loader without a layout too", async () => {
            renderHostApp({ route: "/", props: { globalLayout: "none" } });
            advance(10);
            expectLogoLoader();
            expect(loader()).toHaveClass("opacity-100");

            await goToLandingPage();
            expect(loader()).not.toBeInTheDocument();
        });

        it("shows the host app's loading component instead", () => {
            renderHostApp({ route: "/", defaultComponent: <p>Host loader</p> });

            expect(screen.getAllByText("Host loader")).toHaveLength(1);
            expect(loader()).not.toBeInTheDocument();
        });
    });

    describe("Loading drawn by the host app", () => {
        it("shows the logo loader in the host app's own layout", () => {
            const HostLayout = () => {
                const { isLoading } = useLoading();
                return <>{isLoading && <Loading />}<Outlet /></>;
            };
            renderHostApp({ props: { globalLayout: <HostLayout /> } });
            startLoading();

            expectLogoLoader();
        });

        // Una pagina può mostrare Loading con una sua condizione, senza accendere isLoading: prima vedeva lo spinner.
        it("shows the logo loader in a page that turns no loading on", () => {
            renderHostApp({ props: { firstPrivateElement: <Loading /> } });
            advance(10);

            expectLogoLoader();
            expect(loader()).toHaveClass("opacity-100");
        });
    });
});
