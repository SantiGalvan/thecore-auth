import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import InputLabel from "./InputLabel";

describe("InputLabel", () => {
    it("appends labelStyle to its default classes, and overrideStyle replaces them", () => {
        const { rerender } = render(<InputLabel label="Email" labelId="email" labelStyle="italic" />);
        expect(screen.getByText("Email")).toHaveClass("text-color-label", "italic");

        rerender(<InputLabel label="Email" labelId="email" overrideStyle="custom" />);
        expect(screen.getByText("Email")).toHaveAttribute("class", "custom");
    });

    it.fails("adds no stray class when labelStyle is omitted (#ISSUE_STYLE)", () => {
        render(<InputLabel label="Email" labelId="email" />);

        expect(screen.getByText("Email")).not.toHaveClass("undefined");
    });
});
