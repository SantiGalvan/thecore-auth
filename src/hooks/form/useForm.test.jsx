import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useForm } from "./useForm";

const photo = new File(["p"], "photo.png", { type: "image/png" });
const scan = new File(["s"], "scan.png", { type: "image/png" });
const report = new File(["r"], "report.pdf", { type: "application/pdf" });

// jsdom non ha gli object URL (seam S4): ogni file riceve un URL di anteprima prevedibile.
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;

describe("useForm", () => {
    beforeEach(() => {
        Object.defineProperty(URL, "createObjectURL", {
            configurable: true, writable: true, value: vi.fn((file) => `blob:${file.name}`),
        });
        Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: vi.fn() });
    });

    afterEach(() => {
        Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: originalCreate });
        Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: originalRevoke });
    });

    it("starts from the initial values, with no files or previews", () => {
        const { result } = renderHook(() => useForm({ name: "Ann" }));

        expect(result.current.values).toEqual({ name: "Ann" });
        expect(result.current.files).toEqual({});
        expect(result.current.previews).toEqual({});
    });

    it("starts from empty values without initial values", () => {
        const { result } = renderHook(() => useForm());

        expect(result.current.values).toEqual({});
    });

    it("sets one field with handleChange and keeps the others", () => {
        const { result } = renderHook(() => useForm({ name: "Ann", city: "Rome" }));

        act(() => result.current.handleChange("city", "Milan"));

        expect(result.current.values).toEqual({ name: "Ann", city: "Milan" });
    });

    it("replaces all values with setValues", () => {
        const { result } = renderHook(() => useForm({ name: "Ann" }));

        act(() => result.current.setValues({ name: "Bob", city: "Turin" }));

        expect(result.current.values).toEqual({ name: "Bob", city: "Turin" });
    });

    it("appends files and their previews with addFiles, per field", () => {
        const { result } = renderHook(() => useForm());

        act(() => result.current.addFiles("photos", [photo]));
        act(() => result.current.addFiles("photos", [scan]));
        act(() => result.current.addFiles("documents", [report]));

        expect(result.current.files).toEqual({ photos: [photo, scan], documents: [report] });
        expect(result.current.previews).toEqual({
            photos: ["blob:photo.png", "blob:scan.png"],
            documents: ["blob:report.pdf"],
        });
    });

    it("replaces a field's files and previews with replaceFiles", () => {
        const { result } = renderHook(() => useForm());

        act(() => result.current.addFiles("photos", [photo, scan]));
        act(() => result.current.replaceFiles("photos", [report]));

        expect(result.current.files).toEqual({ photos: [report] });
        expect(result.current.previews).toEqual({ photos: ["blob:report.pdf"] });
    });

    it("removes one file and its preview by index, leaving object URLs to the host app", () => {
        const { result } = renderHook(() => useForm());

        act(() => result.current.addFiles("photos", [photo, scan, report]));
        act(() => result.current.removeFile("photos", 1));

        expect(result.current.files).toEqual({ photos: [photo, report] });
        expect(result.current.previews).toEqual({ photos: ["blob:photo.png", "blob:report.pdf"] });
        // Documentato in docs/en/hooks/useForm.md: revocare gli object URL è compito della host app.
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    });

    it("restores the initial values and drops every file with resetForm", () => {
        const { result } = renderHook(() => useForm({ name: "Ann" }));

        act(() => {
            result.current.handleChange("name", "Bob");
            result.current.addFiles("photos", [photo]);
        });
        act(() => result.current.resetForm());

        expect(result.current.values).toEqual({ name: "Ann" });
        expect(result.current.files).toEqual({});
        expect(result.current.previews).toEqual({});
    });

    it("resets to the initial values captured on the first render (#140)", () => {
        const { result, rerender } = renderHook(({ initial }) => useForm(initial), {
            initialProps: { initial: { name: "Ann" } },
        });

        rerender({ initial: { name: "Bob" } });
        expect(result.current.values).toEqual({ name: "Ann" });
        act(() => result.current.resetForm());

        expect(result.current.values).toEqual({ name: "Ann" });
    });

    it("ignores removing a file from a field that has none (#142)", () => {
        // Intenzionale (#142): un no-op che lascia invariati file e anteprime, senza aggiungere chiavi vuote.
        const { result } = renderHook(() => useForm());

        act(() => result.current.removeFile("photos", 0));

        expect(result.current.files).toEqual({});
        expect(result.current.previews).toEqual({});
    });

    it("keeps other fields' files when removing from a field that has none (#142)", () => {
        const { result } = renderHook(() => useForm());

        act(() => result.current.addFiles("photos", [photo]));
        act(() => result.current.removeFile("documents", 0));

        expect(result.current.files).toEqual({ photos: [photo] });
        expect(result.current.previews).toEqual({ photos: ["blob:photo.png"] });
    });
});
