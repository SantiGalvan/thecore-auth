import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import InputGroup from "./InputGroup";

// Un campo di una host app che tiene il valore digitato nel proprio stato, come mostra la documentazione.
const EditableField = ({ onChange, ...props }) => {
    const [value, setValue] = useState("");
    return (
        <InputGroup
            label="IP Address"
            id="ip-address"
            placeholder="e.g. 192.168.1.1"
            value={value}
            onChange={(e) => { setValue(e.target.value); onChange?.(e.target.value); }}
            {...props}
        />
    );
};

describe("InputGroup", () => {
    it("lets the user type into the labeled field", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<EditableField onChange={onChange} />);

        const field = screen.getByLabelText("IP Address");
        expect(field).toHaveAttribute("placeholder", "e.g. 192.168.1.1");
        await user.type(field, "10.0.0.1");

        expect(field).toHaveValue("10.0.0.1");
        expect(onChange).toHaveBeenLastCalledWith("10.0.0.1");
    });

    it("shows an empty field when it has no value", () => {
        render(<InputGroup label="TID" id="tid" />);

        expect(screen.getByLabelText("TID")).toHaveValue("");
    });

    it("shows the error message the host app passes, and none without an error", () => {
        const { rerender } = render(<InputGroup label="IP Address" id="ip" value="x" onChange={() => {}} />);
        expect(screen.queryByText("Address is required")).not.toBeInTheDocument();

        rerender(<InputGroup label="IP Address" id="ip" value="" onChange={() => {}} error="Address is required" />);

        expect(screen.getByText("Address is required")).toBeVisible();
        expect(screen.getByLabelText("IP Address")).toHaveClass("border-red-600");
    });

    it("shows a read-only tag value the user cannot change", async () => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<InputGroup isTag label="TID" id="tid-a" value="E2003412" onChange={onChange} />);

        const field = screen.getByLabelText("TID");
        expect(field).toHaveValue("E2003412");
        expect(field).toBeDisabled();
        await user.type(field, "99");

        expect(field).toHaveValue("E2003412");
        expect(onChange).not.toHaveBeenCalled();
    });
});

describe("InputGroup - deprecation (ADR 0016)", () => {
    beforeEach(() => {
        vi.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    // Il messaggio nomina il componente deprecato, la major che lo rimuove e dove copiarlo, in qualunque ordine.
    const DEPRECATION = expect.stringMatching(/^(?=.*\[InputGroup\])(?=.*deprecat)(?=.*1\.0\.0)(?=.*copia)(?=.*@dev\/spot-rfid)/);
    const deprecationWarnings = () => console.warn.mock.calls.filter(([first]) => /\[InputGroup\]/.test(first));

    // Il warning esce una volta per caricamento pagina: ogni test carica un modulo nuovo,
    // come farebbe una pagina appena aperta.
    const loadFreshGroup = async () => {
        vi.resetModules();
        return (await import("./InputGroup")).default;
    };

    it("warns exactly once per page load naming 1.0.0 and @dev/spot-rfid, however many times it renders or mounts", async () => {
        const FreshGroup = await loadFreshGroup();

        const first = render(<FreshGroup label="TID" id="tid" value="" />);
        first.rerender(<FreshGroup label="TID" id="tid" value="E200" />);
        first.unmount();
        render(<><FreshGroup label="TID" id="tid" /><FreshGroup label="EPC" id="epc" /></>);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it("warns again on the next page load", async () => {
        const FreshGroup = await loadFreshGroup();
        render(<FreshGroup label="TID" id="tid" />);

        expect(deprecationWarnings()).toEqual([[DEPRECATION]]);
    });

    it("still renders the labelled field while deprecated", async () => {
        const FreshGroup = await loadFreshGroup();
        render(<FreshGroup label="TID" id="tid" value="E200" isTag />);

        expect(screen.getByLabelText("TID")).toHaveValue("E200");
        expect(screen.getByLabelText("TID")).toBeDisabled();
    });
});
