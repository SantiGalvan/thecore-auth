import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { sileo } from "sileo";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import DefaultLayout from "./DefaultLayout";
import { LoadingProvider } from "../contexts/loading/LoadingContext";
import { useLoading } from "../contexts/loading/useLoading.js";
import { AlertProvider } from "../contexts/alert/AlertContext";
import { useAlert } from "../contexts/alert/useAlert.js";
import { ModalProvider } from "../contexts/modal/ModalContext";
import { useModal } from "../contexts/modal/useModal.js";
import { ensureTailwindHidden, stubResizeObserver } from "../test/hostPage.js";
import { useToast } from "../hooks/toast/useToast";

// ConfigContext mockato tramite il suo hook (seam S3). I provider di loading, alert e modal sono quelli
// veri: una pagina nel layout li pilota tramite i loro hook, come fa una pagina di una host app.
const fakes = vi.hoisted(() => ({ config: {} }));

vi.mock("../contexts/config/useConfig.js", () => ({
    useConfig: () => fakes.config,
}));

const HEADER = "App header";
const FOOTER = "App footer";

// Una pagina di una host app che usa i servizi del layout.
const Page = ({ name }) => {
    const { setIsLoading } = useLoading();
    const { activeAlert } = useAlert();
    const { openModal } = useModal();
    const toast = useToast();
    return (
        <>
            <h1>{name}</h1>
            <button onClick={() => setIsLoading(true)}>Start loading</button>
            <button onClick={() => activeAlert("info", "Saved")}>Save</button>
            <button onClick={() => { activeAlert("info", "Saving"); setIsLoading(true); }}>Save in background</button>
            <button onClick={() => openModal({ title: "Delete item", component: <p>Really delete?</p> })}>Open modal</button>
            <button onClick={() => toast.success("Saved to the cloud")}>Notify</button>
            <nav>
                <Link to="/">Login</Link>
                <Link to="/dashboard/7">Dashboard</Link>
                <Link to="/settings/7">Settings</Link>
            </nav>
        </>
    );
};

const renderLayout = ({ props = {}, route = "/dashboard/7" } = {}) => render(
    <MemoryRouter initialEntries={[route]}>
        <LoadingProvider>
            <AlertProvider>
                <ModalProvider>
                    <Routes>
                        <Route element={<DefaultLayout {...props} />}>
                            <Route path="/" element={<Page name="Login" />} />
                            <Route path="/dashboard/:id" element={<Page name="Dashboard" />} />
                            <Route path="/settings/:id" element={<Page name="Settings" />} />
                        </Route>
                    </Routes>
                </ModalProvider>
            </AlertProvider>
        </LoadingProvider>
    </MemoryRouter>
);

const frame = { headerComponent: <div>{HEADER}</div>, footerComponent: <div>{FOOTER}</div> };

describe("DefaultLayout", () => {
    beforeAll(ensureTailwindHidden);

    beforeEach(() => {
        fakes.config = { alertTimeout: 10000, sileoToastEnabled: false };
    });

    it("shows the page inside the main landmark", () => {
        renderLayout();

        expect(within(screen.getByRole("main")).getByRole("heading", { name: "Dashboard" })).toBeVisible();
    });

    it("shows the page without a main landmark when isMain is false", () => {
        renderLayout({ props: { isMain: false } });

        expect(screen.getByRole("heading", { name: "Dashboard" })).toBeVisible();
        expect(screen.queryByRole("main")).not.toBeInTheDocument();
    });

    it("covers the page with the loading overlay while loading", async () => {
        const user = userEvent.setup();
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Start loading" }));

        expect(screen.getByText("Loading...")).toBeVisible();
        expect(screen.getByRole("heading", { name: "Dashboard", hidden: true })).not.toBeVisible();
    });

    it("keeps the page visible under the loading overlay when isMain is false", async () => {
        const user = userEvent.setup();
        renderLayout({ props: { isMain: false } });

        await user.click(screen.getByRole("button", { name: "Start loading" }));

        expect(screen.getByText("Loading...")).toBeVisible();
        expect(screen.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    });

    it("shows the alert a page raises", async () => {
        const user = userEvent.setup();
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Save" }));

        const [alert, ...others] = await screen.findAllByRole("alert", { hidden: true });
        expect(others).toHaveLength(0);
        expect(alert).toHaveTextContent("Saved");
        expect(alert).toBeVisible();
    });

    it("keeps the alert visible while the loading overlay covers the page", async () => {
        const user = userEvent.setup();
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Save in background" }));

        const [alert, ...others] = await screen.findAllByRole("alert", { hidden: true });
        expect(others).toHaveLength(0);
        expect(alert).toHaveTextContent("Saving");
        expect(alert).toBeVisible();
    });

    it("shows the modal a page opens, and closes it", async () => {
        const user = userEvent.setup();
        renderLayout();

        await user.click(screen.getByRole("button", { name: "Open modal" }));

        const dialog = screen.getByRole("dialog");
        expect(within(dialog).getByRole("heading", { name: "Delete item" })).toBeVisible();
        expect(within(dialog).getByText("Really delete?")).toBeVisible();

        await user.keyboard("{Escape}");

        expect(screen.queryByText("Really delete?")).not.toBeInTheDocument();
    });

    describe("header and footer", () => {
        it("frame every page but the login page", async () => {
            const user = userEvent.setup();
            renderLayout({ props: frame });

            expect(screen.getByText(HEADER)).toBeVisible();
            expect(screen.getByText(FOOTER)).toBeVisible();

            await user.click(screen.getByRole("link", { name: "Login" }));

            expect(screen.getByRole("heading", { name: "Login" })).toBeVisible();
            expect(screen.queryByText(HEADER)).not.toBeInTheDocument();
            expect(screen.queryByText(FOOTER)).not.toBeInTheDocument();
        });

        it("frame the login page too when asked", () => {
            renderLayout({ route: "/", props: { ...frame, showHeaderOnLogin: true, showFooterOnLogin: true } });

            expect(screen.getByText(HEADER)).toBeVisible();
            expect(screen.getByText(FOOTER)).toBeVisible();
        });

        it("are hidden, each on its own, on the excluded routes", async () => {
            const user = userEvent.setup();
            renderLayout({
                props: { ...frame, headerExcludedRoutes: ["/settings/:id"], footerExcludedRoutes: ["/dashboard/:id"] },
            });

            expect(screen.getByText(HEADER)).toBeVisible();
            expect(screen.queryByText(FOOTER)).not.toBeInTheDocument();

            await user.click(screen.getByRole("link", { name: "Settings" }));

            expect(screen.queryByText(HEADER)).not.toBeInTheDocument();
            expect(screen.getByText(FOOTER)).toBeVisible();
        });

        it("are absent when the host app gives none", () => {
            renderLayout();

            expect(screen.queryByText(HEADER)).not.toBeInTheDocument();
            expect(screen.queryByText(FOOTER)).not.toBeInTheDocument();
        });
    });

    describe("PWA install prompt", () => {
        const promptComponent = <div>Install the app</div>;

        it("is shown when the config enables the custom prompt", () => {
            fakes.config.pwa = { enabled: true, customPrompt: true };
            renderLayout({ props: { promptComponent } });

            expect(screen.getByText("Install the app")).toBeVisible();
        });

        it.each([
            ["the config has no PWA section", undefined],
            ["the custom prompt is disabled", { enabled: true, customPrompt: false }],
        ])("is not shown when %s", (_case, pwa) => {
            fakes.config.pwa = pwa;
            renderLayout({ props: { promptComponent } });

            expect(screen.queryByText("Install the app")).not.toBeInTheDocument();
        });
    });

    describe("toasts", () => {
        // Un OS in dark mode: sileo 0.1.6 legge prefers-color-scheme tramite matchMedia.
        beforeEach(() => {
            stubResizeObserver();
            vi.stubGlobal("matchMedia", (query) => ({
                media: query,
                matches: query === "(prefers-color-scheme: dark)",
                addEventListener: () => {},
                removeEventListener: () => {},
            }));
        });

        afterEach(() => {
            // Lo store dei toast di sileo è a livello di modulo: senza clear il toast passa ai test successivi (#419).
            act(() => sileo.clear());
            vi.unstubAllGlobals();
        });

        it("look the same in every host app, even on a dark-mode OS (#311)", async () => {
            const user = userEvent.setup();
            renderLayout();

            await user.click(screen.getByRole("button", { name: "Notify" }));

            expect(await screen.findByText("Saved to the cloud")).toBeInTheDocument();
            // Il colore del toast non ha ruolo né testo: si legge dagli attributi che sileo mette nel DOM.
            // #000000 è il fill di default del pacchetto (defaultOptions in DefaultLayout), non quello dell'OS.
            const viewport = document.querySelector("[data-sileo-viewport]");
            expect(viewport).not.toHaveAttribute("data-theme");
            expect(viewport.querySelector("[data-sileo-pill]")).toHaveAttribute("fill", "#000000");
        });
    });
});
