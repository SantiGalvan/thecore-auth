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
const dropzoneText = () => screen.getByText("Clicca per caricare");
const fileInput = () => screen.getByLabelText(/Clicca per caricare/);

// user-event has no drag and drop: drag events are dispatched with fireEvent.
describe("FileDropzone", () => {
    it("reports the files the user picks through its file input", async () => {
        const user = userEvent.setup();
        const onFilesSelect = vi.fn();
        renderDropzone({ onFilesSelect });

        const input = fileInput();
        expect(input).toHaveAttribute("type", "file");
        await user.upload(input, [photo, report]);

        expect(onFilesSelect).toHaveBeenCalledWith([photo, report]);
    });

    it("reports nothing when the selection changes to no files", () => {
        const onFilesSelect = vi.fn();
        renderDropzone({ onFilesSelect });

        // user-event dispatches no change for an empty selection: fireEvent sends the one a
        // browser sends when the user clears the picked files.
        fireEvent.change(fileInput(), { target: { files: [] } });

        expect(onFilesSelect).not.toHaveBeenCalled();
    });

    it("shows the drop overlay while files are dragged over it, and hides it when they leave", () => {
        const { container } = renderDropzone();
        expect(overlay(container)).toBeNull();

        fireEvent.dragEnter(dropzoneText());
        expect(overlay(container)).not.toBeNull();

        fireEvent.dragOver(overlay(container));
        expect(overlay(container)).not.toBeNull();

        fireEvent.dragLeave(overlay(container));
        expect(overlay(container)).toBeNull();
    });

    it("reports the dropped files and hides the overlay", () => {
        const onFilesSelect = vi.fn();
        const { container } = renderDropzone({ onFilesSelect });

        fireEvent.dragEnter(dropzoneText());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [photo] } });

        expect(onFilesSelect).toHaveBeenCalledWith([photo]);
        expect(overlay(container)).toBeNull();
    });

    it("reports nothing for a drop without files", () => {
        const onFilesSelect = vi.fn();
        const { container } = renderDropzone({ onFilesSelect });

        fireEvent.dragEnter(dropzoneText());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [] } });

        expect(onFilesSelect).not.toHaveBeenCalled();
    });

    it("accepts files without an onFilesSelect", async () => {
        const user = userEvent.setup();
        const { container } = renderDropzone();

        await user.upload(fileInput(), photo);
        fireEvent.dragEnter(dropzoneText());
        fireEvent.drop(overlay(container), { dataTransfer: { files: [photo] } });

        expect(overlay(container)).toBeNull();
    });

    it("uses the given id for its file input", () => {
        renderDropzone({ id: "avatar" });

        expect(fileInput()).toHaveAttribute("id", "avatar");
    });
});
