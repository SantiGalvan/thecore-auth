import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MultiSelect from "./MultiSelect";

const PEOPLE = [
    { id: 1, firstName: "Ann", lastName: "Lee", code: "AL" },
    { id: 2, firstName: "Bob", lastName: "Ray", code: "BR" },
    { id: 3, firstName: "Cleo", lastName: "Fox", code: "CF" },
];

// A host app storing the selection, in direct mode (updateFilter gets the new array).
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

// The trigger has no role: it is clicked through the text it shows.
const clickTrigger = (user, text = "Pick people") => user.click(screen.getByText(text));
const tagTexts = () => screen.queryAllByRole("button", { name: "✕" }).map((b) => b.parentElement.textContent.replace("✕", ""));

describe("MultiSelect", () => {
    it("shows its label and placeholder, and keeps the list closed until the trigger is clicked", async () => {
        const user = userEvent.setup();
        render(<Host />);
        expect(screen.getByText("People")).toBeInTheDocument();
        expect(screen.queryByRole("list")).not.toBeInTheDocument();

        await clickTrigger(user);

        expect(screen.getByRole("list")).toBeInTheDocument();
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
        const listItem = within(screen.getByRole("list")).getByText("AL");
        expect(listItem).toHaveClass("bg-blue-100");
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
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });

    it("filters the list by the search text, case-insensitively", async () => {
        const user = userEvent.setup();
        render(<Host displayKey={["firstName", "lastName"]} />);

        await clickTrigger(user);
        await user.type(screen.getByPlaceholderText("Cerca..."), "lee");

        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Ann Lee"]);
    });

    it("shows the no-results text when the search matches nothing", async () => {
        const user = userEvent.setup();
        render(<Host searchPlaceholder="Search..." noResultsText="No match" />);

        await clickTrigger(user);
        await user.type(screen.getByPlaceholderText("Search..."), "zzz");

        expect(screen.getByRole("listitem")).toHaveTextContent("No match");
    });

    it("shows the no-results text without items", async () => {
        const user = userEvent.setup();
        render(<Host items={undefined} />);

        await clickTrigger(user);

        expect(screen.getByRole("listitem")).toHaveTextContent("Nessun risultato");
    });

    it("closes the list on a click outside it, and on a second click on the trigger", async () => {
        const user = userEvent.setup();
        render(<Host />);

        await clickTrigger(user);
        await user.click(screen.getByText("Outside"));
        expect(screen.queryByRole("list")).not.toBeInTheDocument();

        await clickTrigger(user);
        await clickTrigger(user);
        expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });

    it("keeps the list open on a click inside it", async () => {
        const user = userEvent.setup();
        render(<Host />);

        await clickTrigger(user);
        await user.click(screen.getByPlaceholderText("Cerca..."));

        expect(screen.getByRole("list")).toBeInTheDocument();
    });

    it("builds item text from displayKey, tag text from valueKey, and ids from idKey", async () => {
        const user = userEvent.setup();
        const items = [{ uid: "a", firstName: "Ann", lastName: "", code: "AL" }, { uid: "b", firstName: "Bob", lastName: "Ray" }];
        const onSelection = vi.fn();
        render(<Host items={items} idKey="uid" displayKey={["firstName", "lastName"]} valueKey="code"
            onSelection={onSelection} initial={[items[0]]} />);

        await clickTrigger(user, "AL");
        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Ann", "Bob Ray"]);
        await user.click(within(screen.getByRole("list")).getByText("Ann"));

        expect(onSelection).toHaveBeenLastCalledWith([]);
    });

    it("falls back from displayKey to code, name, label, then the id", async () => {
        const user = userEvent.setup();
        const items = [{ id: 1, code: "C1" }, { id: 2, name: "Name 2" }, { id: 3, label: "Label 3" }, { id: 4 }, { id: 5, code: "C5" }];
        render(<Host items={items} displayKey="title" />);

        await clickTrigger(user);

        expect(screen.getAllByRole("listitem").map((li) => li.textContent))
            .toEqual(["C1", "Name 2", "Label 3", "4", "C5"]);
    });

    it("shows the id 0 of an item that has no code, name or label, in the list and in its tag (#164)", async () => {
        const user = userEvent.setup();
        render(<Host items={[{ id: 0 }, { id: 1 }]} />);

        await clickTrigger(user);
        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["0", "1"]);

        await user.click(screen.getAllByRole("listitem")[0]);
        expect(tagTexts()).toEqual(["0"]);
    });

    it("shows an empty text for an item that has no id, code, name or label", async () => {
        // The item has no id, so React warns about its missing list key: silenced, not under test.
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
        const user = userEvent.setup();
        render(<Host items={[{ id: 1 }, {}]} />);

        await clickTrigger(user);

        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["1", ""]);
        consoleError.mockRestore();
    });

    it("uses a single displayKey when the item has it", async () => {
        const user = userEvent.setup();
        render(<Host displayKey="lastName" />);

        await clickTrigger(user);

        expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Lee", "Ray", "Fox"]);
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

    it("cannot be opened from the keyboard, and its label names no field", async () => {
        // Current behavior, intent unclear: #141
        const user = userEvent.setup();
        render(<Host />);

        await user.tab();
        await user.keyboard("{Enter}");

        expect(screen.queryByRole("list")).not.toBeInTheDocument();
        expect(screen.queryByLabelText("People")).not.toBeInTheDocument();
    });
});
