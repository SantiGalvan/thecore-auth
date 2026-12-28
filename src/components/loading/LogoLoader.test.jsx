import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import LogoLoader from "./LogoLoader";

const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;

// L'anello che gira è un cerchio decorativo senza ruolo né testo.
const ring = (container) => container.querySelector("circle");

describe("LogoLoader", () => {
    it("shows the logo inside a spinning ring", () => {
        const { container } = render(<LogoLoader Logo={Logo} />);

        expect(screen.getByRole("img", { name: "Company logo" })).toBeInTheDocument();
        expect(container.querySelector("svg.animate-spin-slow")).toContainElement(ring(container));
    });

    it("draws the ring in the default color and size", () => {
        const { container } = render(<LogoLoader Logo={Logo} />);

        expect(ring(container)).toHaveAttribute("stroke", "#60A5FA");
        expect(container.firstChild).toHaveClass("h-60", "w-60");
    });

    it("draws the ring in the given color and size", () => {
        const { container } = render(<LogoLoader Logo={Logo} spinnerColor="#6366f1" sizeContainer="h-[300px] w-[300px]" />);

        expect(ring(container)).toHaveAttribute("stroke", "#6366f1");
        expect(container.firstChild).toHaveClass("h-[300px]", "w-[300px]");
        expect(container.firstChild).not.toHaveClass("h-60");
    });

    it("shows only the spinning ring without a logo, as the docs allow (#123)", () => {
        const { container } = render(<LogoLoader />);

        expect(ring(container)).toBeInTheDocument();
        expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    });

    // Le regole per prefers-reduced-motion stanno in loader.css, legate a queste classi.
    it("marks the ring and the logo for the reduced motion rules, and hides only the ring from screen readers (#532)", () => {
        const { container } = render(<LogoLoader Logo={Logo} />);

        expect(ring(container).closest("svg")).toHaveClass("logo-loader-ring");
        expect(ring(container).closest("svg")).toHaveAttribute("aria-hidden", "true");
        expect(screen.getByRole("figure")).toHaveClass("logo-loader-logo");
    });
});
