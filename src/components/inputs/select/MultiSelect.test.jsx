import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MultiSelect from "./MultiSelect";

const PEOPLE = [
    { id: 1, firstName: "Ann", lastName: "Lee", code: "AL" },
    { id: 2, firstName: "Bob", lastName: "Ray", code: "BR" },
    { id: 3, firstName: "Cleo", lastName: "Fox", code: "CF" },
];

// Una host app che salva la selezione, in modalità diretta (updateFilter riceve il nuovo array).
const Host = ({ onSelection = () => {}, initial = [], ...props }) => {
    const [value, setValue] = useState(initial);
    return (
        <>
            <p>Outside</p>
            <MultiSelect
                label="People"
                placeholder="Pick people"
                items={PEOPLE}
                value={value}
                updateFilter={(next) => {
                    setValue(next);
                    onSelection(next);
                }}
                {...props}
            />
        </>
    );
};

// I test col mouse cliccano il trigger tramite il testo che mostra, come fa un utente.
const clickTrigger = (user, text = "Pick people") => user.click(screen.getByText(text));
const listTexts = () => screen.getAllByRole("option").map((li) => li.textContent);
const tagTexts = () => screen.queryAllByRole("button", { name: "✕" }).map((b) => b.parentElement.textContent.replace("✕", ""));

describe("MultiSelect", () => {
    it("shows its label and placeholder, and keeps the list closed until the trigger is clicked", async () => {
        const user = userEvent.setup();
        render(<Host />);
        expect(screen.getByText("People")).toBeInTheDocument();
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

        await clickTrigger(user);

        expect(screen.getByRole("listbox")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("Cerca...")).toHaveFocus();
    });

    it("adds each picked item as a tag and reports the new selection", async () => {
        const user = userEvent.setup();
        const onSelection = vi.fn();
        render(<Host onSelection={onSelection} />);

        await clickTrigger(user);
        await user.click(screen.getByText("AL"));
        await user.click(screen.getByText("CF"));

        expect(onSelection).toHaveBeenLastCalledWith([PEOPLE[0], PEOPLE[2]]);
        expect(tagTexts()).toEqual(["AL", "CF"]);
        expect(screen.queryByText("Pick people")).not.toBeInTheDocument();
    });

    it("unpicks an item clicked again in the list, which marks the selected items", async () => {
        const user = userEvent.setup();
        const onSelection = vi.fn();
        render(<Host onSelection={onSelection} initial={[PEOPLE[0]]} />);

        await clickTrigger(user, "AL");
        const listItem = screen.getByRole("option", { name: "AL" });
        expect(listItem).toHaveClass("bg-blue-100");
        expect(listItem).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("option", { name: "BR" })).toHaveAttribute("aria-selected", "false");
        await user.click(listItem);

        expect(onSelection).toHaveBeenLastCalledWith([]);
        expect(screen.getByText("Pick people")).toBeInTheDocument();
    });

    it("removes a tag with its ✕ button without opening the list", async () => {
        const user = userEvent.setup();
        const onSelection = vi.fn();
        render(<Host onSelection={onSelection} initial={[PEOPLE[0], PEOPLE[1]]} />);

        await user.click(screen.getAllByRole("button", { name: "✕" })[0]);

        expect(onSelection).toHaveBeenLastCalledWith([PEOPLE[1]]);
        expect(tagTexts()).toEqual(["BR"]);
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("filters the list by the search text, case-insensitively", async () => {
        const user = userEvent.setup();
        render(<Host displayKey={["firstName", "lastName"]} />);

        await clickTrigger(user);
        await user.type(screen.getByPlaceholderText("Cerca..."), "lee");

        expect(listTexts()).toEqual(["Ann Lee"]);
    });

    it("shows the no-results text when the search matches nothing", async () => {
        const user = userEvent.setup();
        render(<Host searchPlaceholder="Search..." noResultsText="No match" />);

        await clickTrigger(user);
        await user.type(screen.getByPlaceholderText("Search..."), "zzz");

        expect(screen.queryByRole("option")).not.toBeInTheDocument();
        expect(within(screen.getByRole("listbox")).getByText("No match")).toBeInTheDocument();
    });

    it("shows the no-results text without items", async () => {
        const user = userEvent.setup();
        render(<Host items={undefined} />);

        await clickTrigger(user);

        expect(screen.queryByRole("option")).not.toBeInTheDocument();
        expect(within(screen.getByRole("listbox")).getByText("Nessun risultato")).toBeInTheDocument();
    });

    it("closes the list on a click outside it, and on a second click on the trigger", async () => {
        const user = userEvent.setup();
        render(<Host />);

        await clickTrigger(user);
        await user.click(screen.getByText("Outside"));
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

        await clickTrigger(user);
        await clickTrigger(user);
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("keeps the list open on a click inside it", async () => {
        const user = userEvent.setup();
        render(<Host />);

        await clickTrigger(user);
        await user.click(screen.getByPlaceholderText("Cerca..."));

        expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    it("builds item text from displayKey, tag text from valueKey, and ids from idKey", async () => {
        const user = userEvent.setup();
        const items = [{ uid: "a", firstName: "Ann", lastName: "", code: "AL" }, { uid: "b", firstName: "Bob", lastName: "Ray" }];
        const onSelection = vi.fn();
        render(<Host items={items} idKey="uid" displayKey={["firstName", "lastName"]} valueKey="code"
            onSelection={onSelection} initial={[items[0]]} />);

        await clickTrigger(user, "AL");
        expect(listTexts()).toEqual(["Ann", "Bob Ray"]);
        await user.click(within(screen.getByRole("listbox")).getByText("Ann"));

        expect(onSelection).toHaveBeenLastCalledWith([]);
    });

    it("falls back from displayKey to code, name, label, then the id", async () => {
        const user = userEvent.setup();
        const items = [{ id: 1, code: "C1" }, { id: 2, name: "Name 2" }, { id: 3, label: "Label 3" }, { id: 4 }, { id: 5, code: "C5" }];
        render(<Host items={items} displayKey="title" />);

        await clickTrigger(user);

        expect(listTexts())
            .toEqual(["C1", "Name 2", "Label 3", "4", "C5"]);
    });

    it("shows the id 0 of an item that has no code, name or label, in the list and in its tag (#164)", async () => {
        const user = userEvent.setup();
        render(<Host items={[{ id: 0 }, { id: 1 }]} />);

        await clickTrigger(user);
        expect(listTexts()).toEqual(["0", "1"]);

        await user.click(screen.getAllByRole("option")[0]);
        expect(tagTexts()).toEqual(["0"]);
    });

    it("shows a single displayKey whose value is 0, in the list and in its tag (#204)", async () => {
        const user = userEvent.setup();
        render(<Host items={[{ id: 7, qty: 0 }]} displayKey="qty" />);

        await clickTrigger(user);
        expect(listTexts()).toEqual(["0"]);

        await user.click(screen.getAllByRole("option")[0]);
        expect(tagTexts()).toEqual(["0"]);
    });

    it("keeps a 0 when joining an array displayKey, and still drops missing values (#204)", async () => {
        const user = userEvent.setup();
        const items = [
            { id: 1, name: "Box", qty: 0 },
            { id: 2, name: "Bag", qty: "" },
            { id: 3, name: "Cup", qty: null },
            { id: 4, name: "Jar", qty: false },
            { id: 5, name: "Pot", qty: undefined },
        ];
        render(<Host items={items} displayKey={["name", "qty"]} />);

        await clickTrigger(user);

        expect(listTexts()).toEqual(["Box 0", "Bag", "Cup", "Jar", "Pot"]);
    });

    it("shows a code, name or label whose value is 0 instead of falling back to the id (#204)", async () => {
        const user = userEvent.setup();
        const items = [{ id: 7, code: 0 }, { id: 8, name: 0 }, { id: 9, label: 0 }];
        render(<Host items={items} />);

        await clickTrigger(user);

        expect(listTexts()).toEqual(["0", "0", "0"]);
    });

    it("shows and searches numeric display values without crashing (#204)", async () => {
        const user = userEvent.setup();
        const items = [{ id: 1, qty: 5 }, { id: 2, qty: 12 }, { id: 3, qty: 0 }];
        render(<Host items={items} displayKey="qty" />);

        await clickTrigger(user);
        expect(listTexts()).toEqual(["5", "12", "0"]);

        const search = screen.getByPlaceholderText("Cerca...");
        await user.type(search, "5");
        expect(listTexts()).toEqual(["5"]);

        await user.clear(search);
        await user.type(search, "0");
        expect(listTexts()).toEqual(["0"]);
    });

    it("shows a numeric code from the fallback without crashing (#204)", async () => {
        const user = userEvent.setup();
        render(<Host items={[{ id: 7, code: 5 }]} />);

        await clickTrigger(user);

        expect(listTexts()).toEqual(["5"]);
    });

    it("shows an empty text for an item that has no id, code, name or label", async () => {
        // L'item non ha id, quindi React avvisa per la key mancante nella lista: silenziato, non è sotto test.
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const user = userEvent.setup();
        render(<Host items={[{ id: 1 }, {}]} />);

        try {
            await clickTrigger(user);

            expect(listTexts()).toEqual(["1", ""]);
        } finally {
            consoleError.mockRestore();
        }
    });

    it("uses a single displayKey when the item has it", async () => {
        const user = userEvent.setup();
        render(<Host displayKey="lastName" />);

        await clickTrigger(user);

        expect(listTexts()).toEqual(["Lee", "Ray", "Fox"]);
    });

    it("patches the host's filter under its type key in filter-key mode", async () => {
        const user = userEvent.setup();
        const onFilters = vi.fn();
        const FilterHost = () => {
            const [filters, setFilters] = useState({ people: [], status: "open" });
            onFilters(filters);
            return <MultiSelect placeholder="Pick people" items={PEOPLE} type="people"
                value={filters.people} updateFilter={setFilters} />;
        };
        render(<FilterHost />);

        await clickTrigger(user);
        await user.click(screen.getByText("BR"));
        await user.click(screen.getByText("AL"));
        expect(onFilters).toHaveBeenLastCalledWith({ people: [PEOPLE[1], PEOPLE[0]], status: "open" });

        await user.click(screen.getAllByRole("button", { name: "✕" })[0]);
        expect(onFilters).toHaveBeenLastCalledWith({ people: [PEOPLE[0]], status: "open" });
    });

    it("merges classNames over its default classes", async () => {
        const user = userEvent.setup();
        render(<Host classNames={{ listItem: "row" }} />);

        await clickTrigger(user);

        expect(screen.getByText("AL")).toHaveClass("row", { exact: true });
        expect(screen.getByPlaceholderText("Cerca...")).toHaveClass("outline-none");
    });

    describe("keyboard and assistive technology (#141)", () => {
        // jsdom non ha layout, quindi manca scrollIntoView, che l'opzione evidenziata chiama.
        const scrollIntoView = vi.fn();
        beforeEach(() => {
            scrollIntoView.mockReset();
            Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: scrollIntoView });
        });
        afterEach(() => {
            delete Element.prototype.scrollIntoView;
        });

        it("is reached with Tab, named by its label, and opened with Enter", async () => {
            // Intenzionale (#141): il trigger è una combobox con label che la tastiera può aprire.
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            const trigger = screen.getByRole("combobox", { name: "People" });
            expect(trigger).toHaveFocus();
            expect(trigger).toHaveAttribute("aria-expanded", "false");

            await user.keyboard("{Enter}");

            expect(trigger).toHaveAttribute("aria-expanded", "true");
            expect(screen.getByRole("listbox", { name: "People" })).toBeInTheDocument();
            expect(screen.getByPlaceholderText("Cerca...")).toHaveFocus();
        });

        it.each([["Space", " "], ["ArrowDown", "{ArrowDown}"]])("opens with %s", async (_, key) => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard(key);

            expect(screen.getByRole("listbox")).toBeInTheDocument();
        });

        it("ignores other keys on the trigger, and Escape while closed", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("a{Escape}");

            expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
            expect(screen.getByRole("combobox")).toHaveFocus();
        });

        it.each([["Enter", "{Enter}"], ["Space", " "]])(
            "removes a tag with %s on its ✕ button without opening the list, and focuses the trigger",
            async (_, key) => {
                const user = userEvent.setup();
                const onSelection = vi.fn();
                render(<Host onSelection={onSelection} initial={[PEOPLE[0], PEOPLE[1]]} />);

                await user.tab();
                await user.tab();
                expect(screen.getAllByRole("button", { name: "✕" })[0]).toHaveFocus();
                await user.keyboard(key);

                expect(onSelection).toHaveBeenLastCalledWith([PEOPLE[1]]);
                expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
                expect(screen.getByRole("combobox")).toHaveFocus();
            });

        it("closes with Escape from the search and gives focus back to the trigger", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("{Enter}{Escape}");

            expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
            expect(screen.getByRole("combobox", { name: "People" })).toHaveFocus();
        });

        it("closes with Escape on the trigger while open", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await clickTrigger(user);
            await user.tab({ shift: true });
            expect(screen.getByRole("combobox")).toHaveFocus();
            expect(screen.getByRole("listbox")).toBeInTheDocument();
            await user.keyboard("{Escape}");

            expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        });

        it("keeps an open list's Escape to itself, and lets Escape through while closed", async () => {
            // Un Modal che lo contiene si chiude su un keydown Escape che arriva al document.
            const user = userEvent.setup();
            const onDocumentEscape = vi.fn();
            const listener = (e) => e.key === "Escape" && onDocumentEscape();
            document.addEventListener("keydown", listener);
            render(<Host />);

            try {
                await user.tab();
                await user.keyboard("{Enter}{Escape}");
                await user.keyboard("{ArrowDown}");
                await user.tab({ shift: true });
                await user.keyboard("{Escape}");
                expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
                expect(screen.getByRole("combobox")).toHaveFocus();
                expect(onDocumentEscape).not.toHaveBeenCalled();

                await user.keyboard("{Escape}");
                expect(onDocumentEscape).toHaveBeenCalledTimes(1);
            } finally {
                document.removeEventListener("keydown", listener);
            }
        });

        it("closes when focus moves out of it with Tab", async () => {
            const user = userEvent.setup();
            render(<><Host /><button type="button">Next field</button></>);

            await clickTrigger(user);
            await user.tab();

            expect(screen.getByRole("button", { name: "Next field" })).toHaveFocus();
            expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        });

        it("highlights options with the arrows and toggles the highlighted one with Enter", async () => {
            const user = userEvent.setup();
            const onSelection = vi.fn();
            render(<Host onSelection={onSelection} />);

            await user.tab();
            await user.keyboard("{Enter}");
            const search = screen.getByPlaceholderText("Cerca...");
            expect(search).not.toHaveAttribute("aria-activedescendant");

            await user.keyboard("{ArrowDown}{ArrowDown}");
            expect(search).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "BR" }).id);
            expect(screen.getByRole("option", { name: "BR" })).toHaveClass("ring-2");
            await user.keyboard("{Enter}");
            expect(onSelection).toHaveBeenLastCalledWith([PEOPLE[1]]);
            expect(screen.getByRole("option", { name: "BR" })).toHaveAttribute("aria-selected", "true");

            await user.keyboard("{Enter}");
            expect(onSelection).toHaveBeenLastCalledWith([]);
            expect(screen.getByRole("listbox")).toBeInTheDocument();
        });

        it("keeps the highlight inside the list at both ends", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("{Enter}{ArrowUp}");
            const search = screen.getByPlaceholderText("Cerca...");
            expect(search).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "AL" }).id);

            await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}");
            expect(search).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "CF" }).id);
        });

        it("does nothing on Enter with no option highlighted, and drops the highlight when the search changes", async () => {
            const user = userEvent.setup();
            const onSelection = vi.fn();
            render(<Host onSelection={onSelection} />);

            await user.tab();
            await user.keyboard("{Enter}{Enter}");
            expect(onSelection).not.toHaveBeenCalled();

            await user.keyboard("{ArrowDown}c");
            expect(screen.getByPlaceholderText("Cerca...")).not.toHaveAttribute("aria-activedescendant");
            await user.keyboard("{Enter}");
            expect(onSelection).not.toHaveBeenCalled();
        });

        it("starts with no highlight each time it opens", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("{Enter}{ArrowDown}{Escape}{Enter}");

            expect(screen.getByPlaceholderText("Cerca...")).not.toHaveAttribute("aria-activedescendant");
        });

        it("ignores the arrows when the search matches nothing", async () => {
            const user = userEvent.setup();
            const onSelection = vi.fn();
            render(<Host onSelection={onSelection} />);

            await user.tab();
            await user.keyboard("{Enter}zzz{ArrowDown}{Enter}");

            expect(onSelection).not.toHaveBeenCalled();
            expect(screen.getByPlaceholderText("Cerca...")).not.toHaveAttribute("aria-activedescendant");
        });

        it("scrolls the highlighted option into view", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("{Enter}{ArrowDown}{ArrowDown}");

            expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest" });
            expect(scrollIntoView.mock.contexts.at(-1)).toBe(screen.getByRole("option", { name: "BR" }));
        });

        it("keeps no highlight on a list the search emptied, even after ArrowUp", async () => {
            const user = userEvent.setup();
            render(<Host />);

            await user.tab();
            await user.keyboard("{Enter}zzz{ArrowUp}");

            expect(screen.getByPlaceholderText("Cerca...")).not.toHaveAttribute("aria-activedescendant");
        });

        it("drops a highlight whose option left the items while the list is open", async () => {
            const user = userEvent.setup();
            const onSelection = vi.fn();
            const { rerender } = render(<Host onSelection={onSelection} />);

            await user.tab();
            await user.keyboard("{Enter}{ArrowDown}{ArrowDown}{ArrowDown}");
            rerender(<Host onSelection={onSelection} items={PEOPLE.slice(0, 2)} />);

            const search = screen.getByPlaceholderText("Cerca...");
            expect(search).not.toHaveAttribute("aria-activedescendant");
            await user.keyboard("{Enter}");
            expect(onSelection).not.toHaveBeenCalled();

            await user.keyboard("{ArrowUp}");
            expect(search).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: "AL" }).id);
        });

        it("keeps the focus in the search when an option is clicked, so the keyboard goes on working", async () => {
            const user = userEvent.setup();
            const onSelection = vi.fn();
            render(<Host onSelection={onSelection} />);

            await clickTrigger(user);
            await user.click(screen.getByRole("option", { name: "AL" }));

            expect(screen.getByPlaceholderText("Cerca...")).toHaveFocus();
            await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
            expect(onSelection).toHaveBeenLastCalledWith([PEOPLE[0], PEOPLE[1]]);
        });

        it("closes with Escape from a tag's ✕ button and keeps that Escape from an enclosing Modal", async () => {
            const user = userEvent.setup();
            const onDocumentEscape = vi.fn();
            const listener = (e) => e.key === "Escape" && onDocumentEscape();
            document.addEventListener("keydown", listener);
            render(<Host initial={[PEOPLE[0]]} />);

            try {
                await clickTrigger(user, "AL");
                await user.tab({ shift: true });
                expect(screen.getByRole("button", { name: "✕" })).toHaveFocus();
                await user.keyboard("{Escape}");

                expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
                expect(screen.getByRole("combobox")).toHaveFocus();
                expect(onDocumentEscape).not.toHaveBeenCalled();
            } finally {
                document.removeEventListener("keydown", listener);
            }
        });

        it("picks from the keyboard in filter-key mode too", async () => {
            const user = userEvent.setup();
            const onFilters = vi.fn();
            const FilterHost = () => {
                const [filters, setFilters] = useState({ people: [], status: "open" });
                onFilters(filters);
                return <MultiSelect label="People" items={PEOPLE} type="people"
                    value={filters.people} updateFilter={setFilters} />;
            };
            render(<FilterHost />);

            await user.tab();
            await user.keyboard("{Enter}{ArrowDown}{Enter}");

            expect(onFilters).toHaveBeenLastCalledWith({ people: [PEOPLE[0]], status: "open" });
        });

        it("has no accessible name without a label", async () => {
            const user = userEvent.setup();
            render(<Host label={undefined} />);

            await clickTrigger(user);

            expect(screen.getByRole("combobox")).not.toHaveAttribute("aria-labelledby");
            expect(screen.getByRole("listbox")).not.toHaveAttribute("aria-labelledby");
        });
    });
});
