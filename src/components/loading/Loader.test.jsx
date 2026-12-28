import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import Loader from "./Loader";
import { AutologinRunningContext } from "../../contexts/loading/useAutologinRunning.js";

// ConfigContext e LoadingContext mockati tramite i loro hook (seam S3). AutologinRunningContext è quello vero.
const fakes = vi.hoisted(() => ({ isLoading: true }));

vi.mock("../../contexts/config/useConfig.js", () => ({
    useConfig: () => ({ customLoginTimeout: 1000 }),
}));

vi.mock("../../contexts/loading/useLoading.js", () => ({
    useLoading: () => ({ isLoading: fakes.isLoading }),
}));

const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;

const FIRST_GRADIENT = "from-blue-500";
const EIGHTH_GRADIENT = "from-indigo-300";

const overlay = (container) => container.firstChild;
const logoLoader = (container) => container.querySelector("circle").closest("div");
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));
// Il logo è nascosto agli screen reader (#532): hidden lo trova comunque.
const logo = () => screen.queryByRole("img", { name: "Company logo", hidden: true });

// Compare in fade-in, poi il loading finisce e il fade-out di 300 ms arriva alla fine.
const loadThenFinish = (rerender) => {
    advance(10);
    fakes.isLoading = false;
    rerender(<Loader Logo={Logo} />);
    advance(300);
};

describe("Loader", () => {
    beforeEach(() => {
        fakes.isLoading = true;
        vi.useFakeTimers();
        vi.spyOn(Math, "random").mockReturnValue(0);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("shows the logo and fades in shortly after loading starts", () => {
        const { container } = render(<Loader Logo={Logo} />);

        expect(logo()).toBeInTheDocument();
        expect(overlay(container)).toHaveClass("fixed", "opacity-0");

        advance(10);
        expect(overlay(container)).toHaveClass("opacity-100");
    });

    it("fades out when loading ends, then leaves the page (#84)", () => {
        const { container, rerender } = render(<Loader Logo={Logo} />);
        advance(10);

        fakes.isLoading = false;
        rerender(<Loader Logo={Logo} />);
        expect(overlay(container)).toHaveClass("opacity-0");
        expect(logo()).toBeInTheDocument();

        advance(299);
        expect(logo()).toBeInTheDocument();

        advance(1);
        expect(logo()).not.toBeInTheDocument();
        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing when it mounts while nothing is loading (#84)", () => {
        fakes.isLoading = false;
        const { container } = render(<Loader Logo={Logo} />);
        expect(container).toBeEmptyDOMElement();

        advance(300);
        expect(container).toBeEmptyDOMElement();
    });

    it("comes back and fades in when loading starts again after it left (#84)", () => {
        const { container, rerender } = render(<Loader Logo={Logo} />);
        loadThenFinish(rerender);
        expect(logo()).not.toBeInTheDocument();

        fakes.isLoading = true;
        rerender(<Loader Logo={Logo} />);
        expect(logo()).toBeInTheDocument();
        expect(overlay(container)).toHaveClass("opacity-0");

        advance(10);
        expect(overlay(container)).toHaveClass("opacity-100");
    });

    it("passes the size and ring color to the logo loader", () => {
        const { container } = render(<Loader Logo={Logo} containerSize="h-[300px] w-[300px]" spinnerColor="#6366f1" />);

        expect(logoLoader(container)).toHaveClass("h-[300px]", "w-[300px]");
        expect(container.querySelector("circle")).toHaveAttribute("stroke", "#6366f1");
    });

    // La misura (420px al massimo, meno sugli schermi stretti o bassi) sta in loader.css, che jsdom non carica.
    it("uses the size that fits the screen unless the host app gives one (#532)", () => {
        const { container, rerender } = render(<Loader Logo={Logo} />);
        expect(logoLoader(container)).toHaveClass("loader-default-size");

        rerender(<Loader Logo={Logo} containerSize="h-[300px] w-[300px]" />);
        expect(logoLoader(container)).not.toHaveClass("loader-default-size");
    });

    describe("announcement (#532)", () => {
        it("is a status with a text only for screen readers, without the logo and the ring", () => {
            const { container } = render(<Loader Logo={Logo} />);

            const status = screen.getByRole("status");
            expect(status).toHaveTextContent("Caricamento...");
            expect(screen.getByText("Caricamento...")).toHaveClass("sr-only");
            expect(screen.queryByRole("img", { name: "Company logo" })).not.toBeInTheDocument();
            expect(container.querySelector("circle").closest("[aria-hidden='true']")).toBeInTheDocument();
        });

        it("keeps the role but adds no text to the host app's logo loader", () => {
            render(<Loader NewLogoLoader={() => <p>Host logo loader</p>} />);

            expect(screen.getByRole("status")).toHaveTextContent(/^Host logo loader$/);
            expect(screen.getByText("Host logo loader").closest("[aria-hidden='true']")).toBeNull();
        });
    });

    it("shows the given text under the logo, in place of the hidden one (#533)", () => {
        render(<Loader Logo={Logo} text="Un momento" />);

        expect(screen.getByRole("status")).toHaveTextContent(/^Un momento$/);
        expect(screen.getByText("Un momento")).not.toHaveClass("sr-only");
        expect(logo()).toBeInTheDocument();
    });

    describe("during autologin (#532)", () => {
        const loaderInLogin = (isRunning) => (
            <AutologinRunningContext.Provider value={isRunning}>
                <Loader Logo={Logo} />
            </AutologinRunningContext.Provider>
        );

        it("is visible while autologin runs, though nothing turned loading on", () => {
            fakes.isLoading = false;
            const { container } = render(loaderInLogin(true));
            expect(logo()).toBeInTheDocument();

            advance(1000);
            expect(overlay(container)).toHaveClass("opacity-100");
        });

        it("fades out when autologin ends and nothing is loading", () => {
            fakes.isLoading = false;
            const { container, rerender } = render(loaderInLogin(true));
            advance(10);

            rerender(loaderInLogin(false));
            expect(overlay(container)).toHaveClass("opacity-0");

            advance(300);
            expect(container).toBeEmptyDOMElement();
        });
    });

    it("shows only the spinning ring without a logo (#123)", () => {
        const { container } = render(<Loader />);

        expect(container.querySelector("circle")).toBeInTheDocument();
        expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    });

    it("shows the host app's logo loader in place of the default one", () => {
        render(<Loader Logo={Logo} NewLogoLoader={() => <p>Host logo loader</p>} />);

        expect(screen.getByText("Host logo loader")).toBeInTheDocument();
        expect(logo()).not.toBeInTheDocument();
    });

    it("replaces the overlay positioning classes with the overlay style", () => {
        const { container } = render(<Loader Logo={Logo} overlayStyle="absolute inset-0" />);

        expect(overlay(container)).toHaveClass("absolute", "inset-0");
        expect(overlay(container)).not.toHaveClass("fixed");
    });

    describe("background gradient", () => {
        it("is picked at random from the built-in palette", () => {
            const { container } = render(<Loader Logo={Logo} />);

            expect(overlay(container)).toHaveClass(FIRST_GRADIENT);
        });

        it("is picked from the host app's gradients when given", () => {
            Math.random.mockReturnValue(0.99);
            const { container } = render(<Loader Logo={Logo} gradients={["bg-red-500", "bg-green-500"]} />);

            expect(overlay(container)).toHaveClass("bg-green-500");
            expect(overlay(container)).not.toHaveClass(FIRST_GRADIENT);
        });

        it("can be one of the host app's extra gradients", () => {
            Math.random.mockReturnValue(0.99);
            const { container } = render(<Loader Logo={Logo} moreGradients={["bg-extra"]} />);

            expect(overlay(container)).toHaveClass("bg-extra");
        });

        // Con un gradient in più la palette ha nove voci: 0.85 sceglie l'ottava predefinita.
        it("counts each extra gradient once (#125)", () => {
            Math.random.mockReturnValue(0.85);
            const { container } = render(<Loader Logo={Logo} moreGradients={["bg-extra"]} />);

            expect(overlay(container)).toHaveClass(EIGHTH_GRADIENT);
        });

        it("keeps the same gradient while it fades in and out (#124)", () => {
            Math.random.mockReturnValueOnce(0).mockReturnValue(0.99);
            const { container, rerender } = render(<Loader Logo={Logo} />);

            advance(10);
            expect(overlay(container)).toHaveClass(FIRST_GRADIENT);

            fakes.isLoading = false;
            rerender(<Loader Logo={Logo} />);
            expect(overlay(container)).toHaveClass(FIRST_GRADIENT);
        });
    });
});
