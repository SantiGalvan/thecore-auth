import { describe, it, expect, vi, beforeEach } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Modal from "./Modal";

// Una pagina di una host app che apre la modale da un pulsante, come la pilota DefaultLayout.
const Page = ({ startOpen = true, onClose, ...props }) => {
    const [isOpen, setIsOpen] = useState(startOpen);
    const close = () => {
        onClose?.();
        setIsOpen(false);
    };
    return (
        <>
            <button onClick={() => setIsOpen(true)}>Open</button>
            <Modal isOpen={isOpen} onClose={close} {...props} />
        </>
    );
};

const dialog = () => screen.getByRole("dialog");
// L'overlay è un button con la stessa label del pulsante di chiusura dell'header: è quello che avvolge il dialog.
const overlay = () => dialog().parentElement;
const saveButton = () => within(dialog()).getByRole("button", { name: "Salva" });
// Il pulsante di chiusura dell'header ha lo stesso nome dell'overlay: è il primo button del dialog.
const firstButton = () => within(dialog()).getAllByRole("button")[0];

describe("Modal", () => {
    let user;

    beforeEach(() => {
        user = userEvent.setup();
    });

    describe("opening and closing", () => {
        it("shows nothing while closed", () => {
            render(<Page startOpen={false} title="Edit user" />);

            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it("opens a dialog over the page with its title and content", async () => {
            render(<Page startOpen={false} title="Edit user"><p>User form</p></Page>);

            await user.click(screen.getByRole("button", { name: "Open" }));

            expect(dialog()).toHaveAttribute("aria-modal", "true");
            expect(within(dialog()).getByRole("heading", { name: "Edit user" })).toBeInTheDocument();
            expect(within(dialog()).getByText("User form")).toBeInTheDocument();
            expect(document.body).toContainElement(overlay());
        });

        it("titles the dialog with a generic confirmation when it has no title", () => {
            render(<Page />);

            expect(screen.getByRole("heading", { name: "Conferma operazione" })).toBeInTheDocument();
        });

        it("moves the focus into a dialog mounted open, and back to the page when it closes", async () => {
            // Una pagina di una host app che monta la modale solo mentre è aperta.
            const MountOnOpen = () => {
                const [isOpen, setIsOpen] = useState(false);
                return (
                    <>
                        <button onClick={() => setIsOpen(true)}>Open</button>
                        {isOpen && <Modal isOpen onClose={() => setIsOpen(false)} />}
                    </>
                );
            };
            render(<MountOnOpen />);
            const openButton = screen.getByRole("button", { name: "Open" });

            await user.click(openButton);
            expect(dialog()).toHaveFocus();

            await user.click(within(dialog()).getByRole("button", { name: "Annulla" }));
            expect(openButton).toHaveFocus();
        });

        it("keeps the focus inside the dialog when the user tabs past its last button", async () => {
            render(<Page />);
            const confirm = saveButton();
            confirm.focus();

            await user.tab();

            expect(firstButton()).toHaveFocus();
        });

        it("keeps the focus inside the dialog when the user tabs back past its first button", async () => {
            render(<Page />);
            firstButton().focus();

            await user.tab({ shift: true });

            expect(saveButton()).toHaveFocus();
        });

        it("keeps the focus inside the dialog when the user tabs back from the dialog itself", async () => {
            render(<Page />);
            expect(dialog()).toHaveFocus();

            await user.tab({ shift: true });

            expect(saveButton()).toHaveFocus();
        });

        it("brings the focus back into the dialog when the user tabs back from the overlay", async () => {
            render(<Page />);
            overlay().focus();

            await user.tab({ shift: true });

            expect(saveButton()).toHaveFocus();
        });

        it("lets Tab move between the dialog's own buttons", async () => {
            render(<Page />);
            const [first, second] = within(dialog()).getAllByRole("button");
            first.focus();

            await user.tab();

            expect(second).toHaveFocus();
        });

        it("leaves Tab to a modal opened inside another modal", async () => {
            render(<Page title="Outer"><Modal isOpen title="Inner" onClose={() => {}} /></Page>);
            const inner = screen.getByRole("heading", { name: "Inner" }).closest("[role=dialog]");
            within(inner).getAllByRole("button")[0].focus();

            await user.tab({ shift: true });

            expect(within(inner).getByRole("button", { name: "Salva" })).toHaveFocus();
        });

        it("keeps the focus on a dialog with nothing to focus inside when the user tabs", async () => {
            render(<Page headerContent={<p>Header</p>} footerContent={<p>Footer</p>} />);
            expect(dialog()).toHaveFocus();

            await user.tab();
            expect(dialog()).toHaveFocus();

            await user.tab({ shift: true });
            expect(dialog()).toHaveFocus();
        });

        it("moves the focus into the dialog when it opens after mounting closed, and back to the page when it closes", async () => {
            render(<Page startOpen={false} />);
            const openButton = screen.getByRole("button", { name: "Open" });

            await user.click(openButton);
            expect(dialog()).toHaveFocus();

            await user.click(within(dialog()).getByRole("button", { name: "Annulla" }));
            expect(openButton).toHaveFocus();
        });

        it("fades out before leaving the page", async () => {
            render(<Page />);

            await user.click(screen.getByRole("button", { name: "Annulla" }));
            expect(dialog()).toHaveClass("opacity-0");

            // jsdom non esegue transizioni CSS: la fine del fade viene segnalata a mano.
            fireEvent.transitionEnd(overlay());
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        });

        it("stays in the page when a transition ends while it is open", () => {
            render(<Page />);

            fireEvent.transitionEnd(overlay());

            expect(dialog()).toBeInTheDocument();
        });
    });

    describe("dismissing", () => {
        const DISMISS_TARGETS = [
            ["the header's close button", () => within(dialog()).getByRole("button", { name: "Chiudi modale" })],
            ["the cancel button", () => within(dialog()).getByRole("button", { name: "Annulla" })],
            ["a click outside the dialog", overlay],
        ];

        it.each(DISMISS_TARGETS)("closes through %s", async (_how, target) => {
            const onClose = vi.fn();
            render(<Page onClose={onClose} />);

            await user.click(target());

            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it.each(DISMISS_TARGETS)("cancels instead of closing through %s when onCancel is given", async (_how, target) => {
            const onClose = vi.fn();
            const onCancel = vi.fn();
            render(<Page onClose={onClose} onCancel={onCancel} />);

            await user.click(target());

            expect(onCancel).toHaveBeenCalledTimes(1);
            expect(onClose).not.toHaveBeenCalled();
        });

        it("stays open when the user clicks inside the dialog", async () => {
            const onClose = vi.fn();
            render(<Page onClose={onClose} title="Edit user" />);

            await user.click(screen.getByRole("heading", { name: "Edit user" }));

            expect(onClose).not.toHaveBeenCalled();
        });

        it("closes when the user presses Escape", async () => {
            const onClose = vi.fn();
            render(<Page onClose={onClose} />);

            await user.keyboard("{Escape}");

            expect(onClose).toHaveBeenCalled();
            expect(dialog()).toHaveClass("opacity-0");
        });

        it("cancels when the user presses Escape with the focus outside the dialog", async () => {
            const onClose = vi.fn();
            const onCancel = vi.fn();
            render(<Page onClose={onClose} onCancel={onCancel} />);
            overlay().focus();

            await user.keyboard("{Escape}");

            expect(onCancel).toHaveBeenCalledTimes(1);
            expect(onClose).not.toHaveBeenCalled();
        });

        it("closes once per Escape press (#127)", async () => {
            const onClose = vi.fn();
            render(<Page onClose={onClose} />);

            await user.keyboard("{Escape}");

            expect(onClose).toHaveBeenCalledTimes(1);
        });

        it("only cancels when the user presses Escape inside the dialog and onCancel is given (#127)", async () => {
            const onClose = vi.fn();
            const onCancel = vi.fn();
            render(<Page onClose={onClose} onCancel={onCancel} />);

            await user.keyboard("{Escape}");

            expect(onClose).not.toHaveBeenCalled();
            expect(onCancel).toHaveBeenCalledTimes(1);
        });

        it("ignores Escape while it is closed (#128)", async () => {
            const onClose = vi.fn();
            render(<Page startOpen={false} onClose={onClose} />);

            await user.keyboard("{Escape}");

            expect(onClose).not.toHaveBeenCalled();
        });

        it("does not cancel on Escape while it is closed (#128)", async () => {
            const onClose = vi.fn();
            const onCancel = vi.fn();
            render(<Page startOpen={false} onClose={onClose} onCancel={onCancel} />);

            await user.keyboard("{Escape}");

            expect(onCancel).not.toHaveBeenCalled();
        });

        it("ignores a second Escape once it has closed (#128)", async () => {
            const onClose = vi.fn();
            render(<Page onClose={onClose} />);

            await user.keyboard("{Escape}");
            await user.keyboard("{Escape}");

            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });

    describe("submit type", () => {
        const Form = ({ onSubmit }) => (
            <form id="user-form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
                <label>Name <input name="name" defaultValue="" /></label>
            </form>
        );

        it("submits the form inside it with the save button", async () => {
            const onSubmit = vi.fn();
            render(<Page formId="user-form"><Form onSubmit={onSubmit} /></Page>);

            await user.click(screen.getByRole("button", { name: "Salva" }));

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        it("clears the form inside it with the reset button", async () => {
            render(<Page formId="user-form"><Form onSubmit={vi.fn()} /></Page>);
            await user.type(screen.getByLabelText("Name"), "Ada");

            await user.click(screen.getByRole("button", { name: "Reset" }));

            expect(screen.getByLabelText("Name")).toHaveValue("");
        });

        it("hides the reset button and renames the buttons as styled", () => {
            render(<Page style={{ resetButton: false, confirmButtonText: "Create", cancelButtonText: "Back" }} />);

            expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
            expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
            expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
        });
    });

    describe("delete type", () => {
        it("asks to confirm the deletion of the named item, without a body or reset button", () => {
            render(<Page type="delete" item={{ name: "Invoice 42" }}><p>Body</p></Page>);

            expect(screen.getByRole("heading", { name: "Sei sicuro di volere eliminare: Invoice 42?" })).toBeInTheDocument();
            expect(screen.queryByText("Body")).not.toBeInTheDocument();
            expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
        });

        it("shows its title when the item has no name", () => {
            render(<Page type="delete" title="Delete all drafts" />);

            expect(screen.getByRole("heading", { name: "Delete all drafts" })).toBeInTheDocument();
        });

        it("shows no body when it has no item (#135)", () => {
            render(<Page type="delete" title="Delete all drafts"><p>Body</p></Page>);

            expect(screen.queryByText("Body")).not.toBeInTheDocument();
            expect(within(dialog()).queryByRole("main")).not.toBeInTheDocument();
        });

        it("confirms, then closes, with the delete button", async () => {
            const calls = [];
            render(<Page type="delete" item={{ name: "Invoice 42" }}
                onConfirm={() => calls.push("confirm")} onClose={() => calls.push("close")} />);

            await user.click(screen.getByRole("button", { name: "Elimina" }));

            expect(calls).toEqual(["confirm", "close"]);
        });

        it("is narrower than the other types", () => {
            render(<Page type="delete" />);

            expect(dialog()).toHaveClass("max-w-md");
            expect(dialog()).not.toHaveClass("max-w-4xl");
        });
    });

    describe("custom type", () => {
        it("confirms without closing", async () => {
            const onConfirm = vi.fn();
            const onClose = vi.fn();
            render(<Page type="custom" onConfirm={onConfirm} onClose={onClose} />);

            await user.click(screen.getByRole("button", { name: "Salva" }));

            expect(onConfirm).toHaveBeenCalledTimes(1);
            expect(onClose).not.toHaveBeenCalled();
            expect(dialog()).toHaveClass("opacity-100");
        });

        it("styles the confirm button with the custom button style", () => {
            render(<Page type="custom" style={{ customButtonStyle: "my-button" }} />);

            expect(screen.getByRole("button", { name: "Salva" })).toHaveClass("my-button", { exact: true });
        });
    });

    it("shows the host app's header and footer in place of the default ones", () => {
        render(<Page title="Edit user" headerContent={<h2>Custom header</h2>} footerContent={<p>Custom footer</p>} />);

        expect(screen.getByRole("heading", { name: "Custom header" })).toBeInTheDocument();
        expect(screen.getByText("Custom footer")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Edit user" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Annulla" })).not.toBeInTheDocument();
    });

    describe("style", () => {
        it("uses the default look", () => {
            render(<Page><p>Body</p></Page>);

            expect(overlay()).toHaveClass("z-50", "bg-black/50");
            expect(dialog()).toHaveClass("bg-white", "w-full", "max-w-4xl");
            expect(screen.getByText("Body").parentElement).toHaveClass("overflow-y-auto");
            expect(screen.getByRole("button", { name: "Salva" })).toHaveClass("bg-indigo-600");
            expect(screen.getByRole("button", { name: "Annulla" })).toHaveClass("bg-gray-300");
            expect(screen.getByRole("button", { name: "Reset" })).toHaveClass("bg-rose-500");
        });

        it("applies the host app's classes", () => {
            render(
                <Page style={{
                    width: "max-w-sm", bgModal: "bg-slate-50", bgOverlay: "bg-blue-900/40", zIndex: "z-[60]",
                    overrideStyle: "my-body", bgSaveButton: "my-save", bgCancelButton: "my-cancel", bgResetButton: "my-reset",
                }}><p>Body</p></Page>
            );

            expect(overlay()).toHaveClass("z-[60]", "bg-blue-900/40");
            expect(dialog()).toHaveClass("bg-slate-50", "max-w-sm");
            expect(screen.getByText("Body").parentElement).toHaveClass("my-body", { exact: true });
            expect(screen.getByRole("button", { name: "Salva" })).toHaveClass("my-save");
            expect(screen.getByRole("button", { name: "Annulla" })).toHaveClass("my-cancel");
            expect(screen.getByRole("button", { name: "Reset" })).toHaveClass("my-reset");
        });

        it("replaces the overlay and dialog classes with the override styles", () => {
            render(<Page style={{ overlayStyle: "my-overlay", modalStyle: "my-dialog" }} />);

            expect(overlay()).toHaveClass("my-overlay", { exact: true });
            expect(dialog()).toHaveClass("my-dialog", { exact: true });
        });

        it("styles the delete button with the delete button style", () => {
            render(<Page type="delete" style={{ bgDeleteButton: "my-delete" }} />);

            expect(screen.getByRole("button", { name: "Elimina" })).toHaveClass("my-delete");
        });
    });
});
