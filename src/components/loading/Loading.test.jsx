import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import Loading from "./Loading";

// LoadingContext mockato tramite il suo hook (seam S3).
const fakes = vi.hoisted(() => ({ loading: {} }));

vi.mock("../../contexts/loading/useLoading.js", () => ({
    useLoading: () => fakes.loading,
}));

const withProps = (loadingProps, loadingComponent) => {
    fakes.loading = { loadingProps, loadingComponent };
};

// Lo spinner è un'icona decorativa senza ruolo né testo.
const spinner = (container) => container.querySelector("svg");

describe("Loading", () => {
    beforeEach(() => withProps({}));

    it("shows a spinner and the default text", () => {
        const { container } = render(<Loading />);

        expect(screen.getByText("Caricamento...")).toBeInTheDocument();
        expect(spinner(container)).toBeInTheDocument();
    });

    it("shows the text from the loading props", () => {
        withProps({ text: "Syncing data" });
        render(<Loading />);

        expect(screen.getByText("Syncing data")).toBeInTheDocument();
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("shows the children from the loading props in place of the text", () => {
        withProps({ children: <strong>Almost there</strong> });
        render(<Loading />);

        expect(screen.getByText("Almost there")).toBeInTheDocument();
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("is announced to screen readers, without the spinner icon", () => {
        const { container } = render(<Loading />);

        expect(screen.getByRole("status")).toHaveTextContent("Caricamento...");
        expect(spinner(container)).toHaveAttribute("aria-hidden", "true");
    });

    it("hides the spinner when the loading props turn it off", () => {
        withProps({ spinner: false });
        const { container } = render(<Loading />);

        expect(spinner(container)).not.toBeInTheDocument();
        expect(screen.getByText("Caricamento...")).toBeInTheDocument();
    });

    it("adds the extra classes to the overlay, spinner and text", () => {
        withProps({ containerStyle: "bg-red-500", spinnerStyle: "text-blue-500", textStyle: "italic" });
        const { container } = render(<Loading />);

        expect(container.firstChild).toHaveClass("fixed", "bg-red-500");
        expect(spinner(container)).toHaveClass("animate-spin", "text-blue-500");
        expect(screen.getByText("Caricamento...")).toHaveClass("text-white", "italic");
    });

    it("replaces the default classes with the override styles", () => {
        withProps({ overrideStyle: { container: "my-overlay", spinner: "my-spinner", text: "my-text" } });
        const { container } = render(<Loading />);

        expect(container.firstChild).toHaveClass("my-overlay", { exact: true });
        expect(spinner(container)).toHaveClass("my-spinner", { exact: true });
        expect(screen.getByText("Caricamento...")).toHaveClass("my-text", { exact: true });
        expect(screen.getByRole("status")).toHaveClass("my-overlay");
        expect(spinner(container)).toHaveAttribute("aria-hidden", "true");
    });

    it("shows the loading component in place of the default overlay", () => {
        withProps({ text: "Ignored" }, <p>Host loader</p>);
        const { container } = render(<Loading />);

        expect(screen.getByText("Host loader")).toBeInTheDocument();
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
        expect(screen.queryByText("Ignored")).not.toBeInTheDocument();
        expect(spinner(container)).not.toBeInTheDocument();
    });
});
