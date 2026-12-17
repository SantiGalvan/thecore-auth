import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModalProvider } from "./ModalContext";
import { useModal } from "./useModal.js";
import Modal from "../../components/modal/Modal";

// La modale che DefaultLayout renderizza dal context.
const LayoutModal = () => {
    const { isOpen, closeModal, onCancel, content, title, onConfirm, item, type, formId, style, headerContent, footerContent } = useModal();
    return (
        <Modal isOpen={isOpen} onClose={closeModal} onCancel={onCancel} title={title} formId={formId}
            onConfirm={onConfirm} type={type} item={item} style={style}
            headerContent={headerContent} footerContent={footerContent}>
            {content}
        </Modal>
    );
};

// Un form che una host app mostra nella modale, legato ai dati della modale.
const UserForm = () => {
    const { modalData, handleChange, handleSubmit } = useModal();
    return (
        <form id="modal-form" onSubmit={handleSubmit}>
            <label>Name <input name="name" value={modalData?.name ?? ""} onChange={handleChange} /></label>
            <label>Role <input name="role" value={modalData?.role ?? ""} onChange={handleChange} /></label>
        </form>
    );
};

// Una pagina di una host app che apre i modal tramite l'hook.
const Page = ({ options = {} }) => {
    const { openModal, closeModal, setHeaderContent, setFooterContent, setOnCancel } = useModal();
    return (
        <>
            <button onClick={() => openModal(options)}>Open</button>
            <button onClick={() => openModal()}>Open plain</button>
            <button onClick={closeModal}>Close from page</button>
            <button onClick={() => setHeaderContent(<h2>Custom header</h2>)}>Use custom header</button>
            <button onClick={() => setFooterContent(<p>Custom footer</p>)}>Use custom footer</button>
            <button onClick={() => setOnCancel(() => options.cancel)}>Set cancel callback</button>
            <button onClick={() => setOnCancel(options.cancel)}>Set cancel callback as documented</button>
            <button onClick={() => setOnCancel(null)}>Remove cancel callback</button>
            <LayoutModal />
        </>
    );
};

const renderPage = (options) => render(<ModalProvider><Page options={options} /></ModalProvider>);
const dialog = () => screen.queryByRole("dialog");

describe("ModalProvider", () => {
    let user;

    beforeEach(() => {
        user = userEvent.setup();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("starts closed", () => {
        renderPage();

        expect(dialog()).not.toBeInTheDocument();
    });

    it("opens a modal with the given title and content", async () => {
        renderPage({ title: "Edit user", component: <p>User details</p> });

        await user.click(screen.getByRole("button", { name: "Open" }));

        expect(within(dialog()).getByRole("heading", { name: "Edit user" })).toBeInTheDocument();
        expect(within(dialog()).getByText("User details")).toBeInTheDocument();
    });

    it("opens a delete confirmation for the given item", async () => {
        const onConfirm = vi.fn();
        renderPage({ type: "delete", item: { name: "Invoice 42" }, onConfirm });

        await user.click(screen.getByRole("button", { name: "Open" }));
        expect(screen.getByRole("heading", { name: "Sei sicuro di volere eliminare: Invoice 42?" })).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Elimina" }));

        expect(onConfirm).toHaveBeenCalledTimes(1);
        expect(dialog()).toHaveClass("opacity-0");
    });

    it("opens with the given style", async () => {
        renderPage({ style: { confirmButtonText: "Create" } });

        await user.click(screen.getByRole("button", { name: "Open" }));

        expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    });

    it("closes from the page", async () => {
        renderPage();

        await user.click(screen.getByRole("button", { name: "Open" }));
        await user.click(screen.getByRole("button", { name: "Close from page" }));

        expect(dialog()).toHaveClass("opacity-0");
    });

    it("forgets the closed modal's title, type and style when the next one opens", async () => {
        renderPage({ type: "delete", title: "Delete drafts", style: { confirmButtonText: "Wipe" } });

        await user.click(screen.getByRole("button", { name: "Open" }));
        await user.click(screen.getByRole("button", { name: "Annulla" }));
        await user.click(screen.getByRole("button", { name: "Open plain" }));

        expect(within(dialog()).getByRole("heading", { name: "Conferma operazione" })).toBeInTheDocument();
        expect(within(dialog()).getByRole("button", { name: "Salva" })).toBeInTheDocument();
        expect(within(dialog()).getByRole("button", { name: "Reset" })).toBeInTheDocument();
    });

    describe("form", () => {
        it("starts from the given modal data and sends the edited data on save, then closes", async () => {
            const onConfirm = vi.fn();
            renderPage({ component: <UserForm />, modalData: { name: "Ada", role: "admin" }, onConfirm });

            await user.click(screen.getByRole("button", { name: "Open" }));
            expect(screen.getByLabelText("Name")).toHaveValue("Ada");

            await user.clear(screen.getByLabelText("Name"));
            await user.type(screen.getByLabelText("Name"), "Grace");
            await user.click(screen.getByRole("button", { name: "Salva" }));

            expect(onConfirm).toHaveBeenCalledWith({ name: "Grace", role: "admin" });
            expect(dialog()).toHaveClass("opacity-0");
        });

        it("stays open on save when no confirm callback was given", async () => {
            renderPage({ component: <UserForm /> });

            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.type(screen.getByLabelText("Name"), "Grace");
            await user.click(screen.getByRole("button", { name: "Salva" }));

            expect(dialog()).toHaveClass("opacity-100");
            expect(screen.getByLabelText("Name")).toHaveValue("Grace");
        });

        it("starts empty when the next modal opens", async () => {
            renderPage({ component: <UserForm /> });

            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.type(screen.getByLabelText("Name"), "Grace");
            await user.click(screen.getByRole("button", { name: "Annulla" }));
            await user.click(screen.getByRole("button", { name: "Open" }));

            expect(screen.getByLabelText("Name")).toHaveValue("");
        });
    });

    describe("header, footer and cancel callback set from the page", () => {
        it("replace the default header and footer", async () => {
            renderPage({ title: "Edit user" });

            await user.click(screen.getByRole("button", { name: "Use custom header" }));
            await user.click(screen.getByRole("button", { name: "Use custom footer" }));
            await user.click(screen.getByRole("button", { name: "Open" }));

            expect(within(dialog()).getByRole("heading", { name: "Custom header" })).toBeInTheDocument();
            expect(within(dialog()).getByText("Custom footer")).toBeInTheDocument();
            expect(within(dialog()).queryByRole("heading", { name: "Edit user" })).not.toBeInTheDocument();
        });

        it("cancel instead of closing", async () => {
            const cancel = vi.fn();
            renderPage({ cancel });

            await user.click(screen.getByRole("button", { name: "Set cancel callback" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.click(screen.getByRole("button", { name: "Annulla" }));

            expect(cancel).toHaveBeenCalledTimes(1);
            expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ type: "click" }));
            expect(dialog()).toHaveClass("opacity-100");
        });

        it("are gone from the next modal after a close (#133)", async () => {
            const cancel = vi.fn();
            renderPage({ title: "Edit user", cancel });

            await user.click(screen.getByRole("button", { name: "Use custom header" }));
            await user.click(screen.getByRole("button", { name: "Use custom footer" }));
            await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.click(screen.getByRole("button", { name: "Close from page" }));
            await user.click(screen.getByRole("button", { name: "Open" }));

            // Intenzionale (#133): appartengono alla modale per cui sono stati impostati; il successivo parte pulito.
            expect(within(dialog()).getByRole("heading", { name: "Edit user" })).toBeInTheDocument();
            expect(within(dialog()).queryByRole("heading", { name: "Custom header" })).not.toBeInTheDocument();
            expect(within(dialog()).queryByText("Custom footer")).not.toBeInTheDocument();
            await user.click(within(dialog()).getByRole("button", { name: "Annulla" }));
            expect(cancel).not.toHaveBeenCalled();
            expect(dialog()).not.toHaveClass("opacity-100");
        });

        it("are gone from the next modal after a save (#133)", async () => {
            const onConfirm = vi.fn();
            renderPage({ title: "Edit user", component: <UserForm />, onConfirm });

            await user.click(screen.getByRole("button", { name: "Use custom header" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.click(within(dialog()).getByRole("button", { name: "Salva" }));
            expect(onConfirm).toHaveBeenCalledTimes(1);
            await user.click(screen.getByRole("button", { name: "Open" }));

            // Intenzionale (#133): un salvataggio chiude la modale come fa closeModal, quindi sparisce anche l'header.
            expect(within(dialog()).getByRole("heading", { name: "Edit user" })).toBeInTheDocument();
            expect(within(dialog()).queryByRole("heading", { name: "Custom header" })).not.toBeInTheDocument();
        });

        it("can be set again for the next modal after a close (#133)", async () => {
            const cancel = vi.fn();
            renderPage({ cancel });

            await user.click(screen.getByRole("button", { name: "Use custom header" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.click(screen.getByRole("button", { name: "Close from page" }));
            await user.click(screen.getByRole("button", { name: "Use custom header" }));
            await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
            await user.click(screen.getByRole("button", { name: "Open" }));

            expect(within(dialog()).getByRole("heading", { name: "Custom header" })).toBeInTheDocument();
            await user.click(within(dialog()).getByRole("button", { name: "Annulla" }));
            expect(cancel).toHaveBeenCalledTimes(1);
        });

        it("keep the cancel callback passed to setOnCancel, as documented (#130)", async () => {
            const cancel = vi.fn();
            renderPage({ cancel });

            await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            expect(cancel).not.toHaveBeenCalled();

            await user.click(screen.getByRole("button", { name: "Annulla" }));
            expect(cancel).toHaveBeenCalledTimes(1);
            expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ type: "click" }));
        });

        it("close again once the cancel callback is removed", async () => {
            const cancel = vi.fn();
            renderPage({ cancel });

            await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
            await user.click(screen.getByRole("button", { name: "Remove cancel callback" }));
            await user.click(screen.getByRole("button", { name: "Open" }));
            await user.click(screen.getByRole("button", { name: "Annulla" }));

            expect(cancel).not.toHaveBeenCalled();
            expect(dialog()).not.toHaveClass("opacity-100");
        });
    });

    it.each([
        ["the cancel button", (user) => user.click(within(dialog()).getByRole("button", { name: "Annulla" }))],
        ["the header's close button", (user) => user.click(within(dialog()).getByRole("button", { name: "Chiudi modale" }))],
        ["a click outside the dialog", (user) => user.click(dialog().parentElement)],
        ["Escape", (user) => user.keyboard("{Escape}")],
    ])("cancels through the onCancel option of openModal and closes, via %s (#131)", async (_how, dismiss) => {
        const onCancel = vi.fn();
        renderPage({ onCancel });

        await user.click(screen.getByRole("button", { name: "Open" }));
        await dismiss(user);

        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(dialog()).not.toHaveClass("opacity-100");
    });

    it("keeps the onCancel option of openModal to the modal it opened (#131)", async () => {
        const onCancel = vi.fn();
        renderPage({ onCancel });

        await user.click(screen.getByRole("button", { name: "Open" }));
        await user.click(screen.getByRole("button", { name: "Close from page" }));
        await user.click(screen.getByRole("button", { name: "Open plain" }));
        await user.click(screen.getByRole("button", { name: "Annulla" }));

        expect(onCancel).not.toHaveBeenCalled();
        expect(dialog()).not.toHaveClass("opacity-100");
    });

    it("prefers the onCancel option of openModal to the setOnCancel callback (#131)", async () => {
        const onCancel = vi.fn();
        const cancel = vi.fn();
        renderPage({ onCancel, cancel });

        await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
        await user.click(screen.getByRole("button", { name: "Open" }));
        await user.click(screen.getByRole("button", { name: "Annulla" }));
        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(cancel).not.toHaveBeenCalled();

        // Intenzionale (#133): l'opzione ha chiuso la modale, e una chiusura svuota anche la callback di setOnCancel.
        await user.click(screen.getByRole("button", { name: "Open plain" }));
        await user.click(screen.getByRole("button", { name: "Annulla" }));
        expect(cancel).not.toHaveBeenCalled();
        expect(dialog()).not.toHaveClass("opacity-100");

        await user.click(screen.getByRole("button", { name: "Set cancel callback as documented" }));
        await user.click(screen.getByRole("button", { name: "Open plain" }));
        await user.click(screen.getByRole("button", { name: "Annulla" }));
        expect(cancel).toHaveBeenCalledTimes(1);
    });

    it("throws when useModal is called outside the provider", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(() => renderHook(() => useModal())).toThrow("Non sei all'interno del ModalProvider");
    });
});
