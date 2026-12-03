import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import LogoLoader from "./LogoLoader";

const Logo = (props) => <svg role="img" aria-label="Company logo" {...props} />;

// The spinning ring is a decorative circle with no role or text.
const ring = (container) => container.querySelector("circle");

describe("LogoLoader", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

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

    it.fails("shows only the spinning ring without a logo, as the docs allow (#123)", () => {
        // React logs the invalid element type before throwing.
        vi.spyOn(console, "error").mockImplementation(() => {});
        const { container } = render(<LogoLoader />);

        expect(ring(container)).toBeInTheDocument();
    });
});
