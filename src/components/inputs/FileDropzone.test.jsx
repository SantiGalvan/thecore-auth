import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FileDropzone from "./FileDropzone";

const photo = new File(["p"], "photo.png", { type: "image/png" });
const report = new File(["r"], "report.pdf", { type: "application/pdf" });

// The drop overlay has no role or text: it is found by the class a host app passes for it.
const OVERLAY = "drop-overlay";
const overlay = (container) => container.querySelector(`.${OVERLAY}`);
const renderDropzone = (props) =>
    render(<FileDropzone dragActiveStyle={OVERLAY} {...props} />);
const dropzone = () => screen.getByText("Clicca per caricare");

// user-event has no drag and drop: drag events are dispatched with fireEvent.
describe("FileDropzone", () => {
    it("reports the files the user picks through its file input", async () => {
        const user = userEvent.setup();
        const onFilesSelect = vi.fn();
        renderDropzone({ onFilesSelect });

        const input = screen.getByLabelText(/Clicca per caricare/);
        expect(input).toHaveAttribute("type", "file");
        expect(input).toHaveAttribute("id", "dropzone-file");
        await user.upload(input, [photo, report]);

        expect(onFilesSelect).toHaveBeenCalledWith([photo, report]);
    });

    it("reports nothing when the picker closes without files", () => {
        const onFilesSelect = vi.fn();
        renderDropzone({ onFilesSelect });

        fireEvent.change(screen.getByLabelText(/Clicca per caricare/), { target: { files: [] } });

        expect(onFilesSelect).not.toHaveBeenCalled();
    });

    it("shows the drop overlay while files are dragged over it, and hides it when they leave", () => {
        const { container } = renderDropzone();
        expect(overlay(container)).toBeNull();

        fireEvent.dragEnter(dropzone());
        expect(overlay(container)).not.toBeNull();

        fireEvent.dragOver(overlay(container));
        expect(overlay(container)).not.toBeNull();

        fireEvent.dragLeave(overlay(container));
        expect(overlay(container)).toBeNull();
    });

    it("reports the dropped files and hides the overlay", () => {
        const onFilesSelect = vi.fn();
        const { container } = renderDropzone({ onFilesSelect });

        fireEvent.dragEnter(dropzone());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [photo] } });

        expect(onFilesSelect).toHaveBeenCalledWith([photo]);
        expect(overlay(container)).toBeNull();
    });

    it("reports nothing for a drop without files", () => {
        const onFilesSelect = vi.fn();
        const { container } = renderDropzone({ onFilesSelect });

        fireEvent.dragEnter(dropzone());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [] } });

        expect(onFilesSelect).not.toHaveBeenCalled();
    });

    it("accepts files without an onFilesSelect", async () => {
        const user = userEvent.setup();
        const { container } = renderDropzone();

        await user.upload(screen.getByLabelText(/Clicca per caricare/), photo);
        fireEvent.dragEnter(dropzone());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [photo] } });

        expect(overlay(container)).toBeNull();
    });

    it("uses the given id for its file input", () => {
        renderDropzone({ id: "avatar" });

        expect(screen.getByLabelText(/Clicca per caricare/)).toHaveAttribute("id", "avatar");
    });
});
