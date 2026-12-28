import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import LoadingComponent from "./LoadingComponent";

// Lo spinner è un'icona decorativa senza ruolo né testo.
const spinner = (container) => container.querySelector("svg");

describe("LoadingComponent", () => {
    it("shows a spinner and the default text", () => {
        const { container } = render(<LoadingComponent />);

        expect(screen.getByText("Caricamento...")).toBeInTheDocument();
        expect(spinner(container)).toBeInTheDocument();
    });

    it("shows the given text", () => {
        render(<LoadingComponent text="Loading orders" />);

        expect(screen.getByText("Loading orders")).toBeInTheDocument();
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("shows the children in place of the text", () => {
        render(<LoadingComponent><strong>Almost there</strong></LoadingComponent>);

        expect(screen.getByText("Almost there")).toBeInTheDocument();
        expect(screen.queryByText("Caricamento...")).not.toBeInTheDocument();
    });

    it("is announced to screen readers, without the spinner icon", () => {
        const { container } = render(<LoadingComponent />);

        expect(screen.getByRole("status")).toHaveTextContent("Caricamento...");
        expect(spinner(container)).toHaveAttribute("aria-hidden", "true");
    });

    it("hides the spinner when asked", () => {
        const { container } = render(<LoadingComponent spinner={false} />);

        expect(spinner(container)).not.toBeInTheDocument();
    });

    it("fills its parent instead of covering the page, with the extra classes added", () => {
        const { container } = render(
            <LoadingComponent containerStyle="bg-gray-100" spinnerStyle="text-blue-500" textStyle="italic" />
        );

        expect(container.firstChild).toHaveClass("w-full", "h-full", "bg-gray-100");
        expect(container.firstChild).not.toHaveClass("fixed");
        expect(spinner(container)).toHaveClass("animate-spin", "text-blue-500");
        expect(screen.getByText("Caricamento...")).toHaveClass("text-black", "italic");
    });

    it("replaces the default classes with the override styles", () => {
        const { container } = render(
            <LoadingComponent overrideStyle={{ container: "my-box", spinner: "my-spinner", text: "my-text" }} />
        );

        expect(container.firstChild).toHaveClass("my-box", { exact: true });
        expect(spinner(container)).toHaveClass("my-spinner", { exact: true });
        expect(screen.getByText("Caricamento...")).toHaveClass("my-text", { exact: true });
        expect(screen.getByRole("status")).toHaveClass("my-box");
        expect(spinner(container)).toHaveAttribute("aria-hidden", "true");
    });
});
