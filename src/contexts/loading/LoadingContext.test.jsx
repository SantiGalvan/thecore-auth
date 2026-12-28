import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoadingProvider } from "./LoadingContext";
import { useLoading } from "./useLoading.js";
import Loading from "../../components/loading/Loading";

// Una pagina di una host app che mostra l'overlay di loading globale come fa DefaultLayout.
const Page = ({ duration, props }) => {
    const { isLoading, setIsLoading, showLoadingFor, setLoadingComponent } = useLoading();
    return (
        <>
            {isLoading && <Loading />}
            <button onClick={() => setIsLoading(true)}>Start loading</button>
            <button onClick={() => setIsLoading(false)}>Stop loading</button>
            <button onClick={() => showLoadingFor(duration, props)}>Load briefly</button>
            <button onClick={() => showLoadingFor(2000, { text: "Long job" })}>Load longer</button>
            <button onClick={() => showLoadingFor(100, { text: "Quick job" })}>Load quickly</button>
            <button onClick={() => setLoadingComponent(<p>Please wait</p>)}>Use custom loader</button>
        </>
    );
};

const renderPage = ({ duration, props, defaultComponent } = {}) => render(
    <LoadingProvider defaultComponent={defaultComponent}>
        <Page duration={duration} props={props} />
    </LoadingProvider>
);

describe("LoadingProvider", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts with no loading, no loading props and the default component", () => {
        const custom = <p>Custom loader</p>;
        const { result } = renderHook(() => useLoading(), {
            wrapper: ({ children }) => <LoadingProvider defaultComponent={custom}>{children}</LoadingProvider>,
        });

        expect(result.current.isLoading).toBe(false);
        expect(result.current.loadingProps).toEqual({});
        expect(result.current.loadingComponent).toBe(custom);
    });

    it("shows and hides the loading overlay on demand", async () => {
        const user = userEvent.setup();
        renderPage();

        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Start loading" }));
        expect(screen.getByText("Caricamento...")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Stop loading" }));
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("shows the loading component a page sets in place of the default overlay", async () => {
        const user = userEvent.setup();
        renderPage();

        await user.click(screen.getByRole("button", { name: "Use custom loader" }));
        await user.click(screen.getByRole("button", { name: "Start loading" }));

        expect(screen.getByText("Please wait")).toBeInTheDocument();
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("shows the default component given to the provider while loading", async () => {
        const user = userEvent.setup();
        renderPage({ defaultComponent: <p>Host loader</p> });

        await user.click(screen.getByRole("button", { name: "Start loading" }));

        expect(screen.getByText("Host loader")).toBeInTheDocument();
    });

    describe("showLoadingFor", () => {
        beforeEach(() => {
            // L'orologio finto scorre comunque in tempo reale, così Testing Library e user-event continuano a funzionare;
            // i controlli prima della scadenza lasciano un margine per questa deriva.
            vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "clearTimeout", "Date"] });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("shows the overlay with the given props for the given duration", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage({ duration: 500, props: { text: "Syncing" } });

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            expect(screen.getByText("Syncing")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(300));
            expect(screen.getByText("Syncing")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(200));
            expect(screen.queryByText("Syncing")).not.toBeInTheDocument();
        });

        it("shows the default overlay for two seconds when called without arguments", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage();

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            expect(screen.getByText("Caricamento...")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(1700));
            expect(screen.getByText("Caricamento...")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(300));
            expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
        });

        it("keeps a later, longer loading until its own time is up", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage({ duration: 500, props: { text: "Syncing" } });

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            act(() => vi.advanceTimersByTime(200));
            await user.click(screen.getByRole("button", { name: "Load longer" }));
            expect(screen.getByText("Long job")).toBeInTheDocument();

            // Intenzionale (#136): il timer precedente non termina più il loading successivo; vince la scadenza più lontana.
            act(() => vi.advanceTimersByTime(400));
            expect(screen.getByText("Long job")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(1600));
            expect(screen.queryByText("Long job")).not.toBeInTheDocument();
        });

        it("does not cut an earlier, longer loading short when a shorter one starts", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage();

            await user.click(screen.getByRole("button", { name: "Load longer" }));
            act(() => vi.advanceTimersByTime(200));
            await user.click(screen.getByRole("button", { name: "Load quickly" }));
            expect(screen.getByText("Quick job")).toBeInTheDocument();

            // Intenzionale (#136): la chiamata più breve mostra le sue prop ma mantiene la scadenza precedente, più lontana.
            act(() => vi.advanceTimersByTime(200));
            expect(screen.getByText("Quick job")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(1600));
            expect(screen.queryByText("Quick job")).not.toBeInTheDocument();
        });

        it("moves the end to a shorter loading that starts late enough to end last", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage({ duration: 500, props: { text: "Syncing" } });

            await user.click(screen.getByRole("button", { name: "Load longer" }));
            act(() => vi.advanceTimersByTime(1950));
            await user.click(screen.getByRole("button", { name: "Load briefly" }));

            // Intenzionale (#136): 1950 + 500 finisce dopo 2000, quindi vince la scadenza più lontana.
            act(() => vi.advanceTimersByTime(250));
            expect(screen.getByText("Syncing")).toBeInTheDocument();

            act(() => vi.advanceTimersByTime(250));
            expect(screen.queryByText("Syncing")).not.toBeInTheDocument();
        });

        it("leaves a loading started by hand on after an earlier timer's time is up", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage({ duration: 500, props: { text: "Syncing" } });

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            act(() => vi.advanceTimersByTime(200));
            await user.click(screen.getByRole("button", { name: "Start loading" }));

            // Intenzionale (#136): setIsLoading cancella il timer in sospeso; ora è la pagina a pilotare l'overlay.
            act(() => vi.advanceTimersByTime(400));
            expect(screen.getByText("Syncing")).toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Stop loading" }));
            expect(screen.queryByText("Syncing")).not.toBeInTheDocument();
        });

        it("does not let a timer stopped by hand hide a loading started afterwards", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            renderPage({ duration: 500, props: { text: "Syncing" } });

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            await user.click(screen.getByRole("button", { name: "Stop loading" }));
            expect(screen.queryByText("Syncing")).not.toBeInTheDocument();

            await user.click(screen.getByRole("button", { name: "Start loading" }));

            // Intenzionale (#136): il timer cancellato da setIsLoading(false) non scatta mai.
            act(() => vi.advanceTimersByTime(600));
            expect(screen.getByText("Syncing")).toBeInTheDocument();
        });

        it("leaves no timer behind when the provider unmounts", async () => {
            const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
            const { unmount } = renderPage({ duration: 500 });

            await user.click(screen.getByRole("button", { name: "Load briefly" }));
            unmount();

            expect(vi.getTimerCount()).toBe(0);
        });
    });

    it("keeps the same setIsLoading across re-renders", () => {
        const { result } = renderHook(() => useLoading(), { wrapper: LoadingProvider });
        const first = result.current.setIsLoading;

        act(() => result.current.setIsLoading(true));

        expect(result.current.setIsLoading).toBe(first);
    });

    it("accepts an updater function in setIsLoading", () => {
        const { result } = renderHook(() => useLoading(), { wrapper: LoadingProvider });

        act(() => result.current.setIsLoading((current) => !current));

        expect(result.current.isLoading).toBe(true);
    });

    it("throws when useLoading is called outside the provider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useLoading())).toThrow("Non puoi settare il loading");
    });
});
