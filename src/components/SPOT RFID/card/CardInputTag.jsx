import { useEffect } from "react";
import InputGroup from "../inputs/InputGroup";

// Deprecazione di CardInputTag (ADR 0016): un solo warning per caricamento pagina, anche con più
// render o più mount del componente.
const DEPRECATION_MESSAGE = "[CardInputTag]: il componente è deprecato e verrà rimosso nella 1.0.0; copialo nella tua app insieme a InputGroup (per SPOT RFID, in @dev/spot-rfid).";
let hasWarnedDeprecation = false;

const CardInputTag = ({ title, showTag, value, tag, showButton, handleClick }) => {

    useEffect(() => {
        if (hasWarnedDeprecation) return;

        hasWarnedDeprecation = true;
        console.warn(DEPRECATION_MESSAGE);
    }, []);

    return (
        <div className={`border border-slate-300 rounded-xl p-2 m-2 shadow-xl transition-all duration-700 transform ${title === 'TAG B' ? 'delay-200' : 'mb-4'} ${showTag ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}>
            <h2 className="text-center mb-2 text-2xl">{title}</h2>

            {/* TID */}
            <InputGroup
                label={'TID'}
                placeholder={`Leggi ${title}`}
                id={tag ? `tid-${tag}` : 'tid'}
                isTag={true}
                value={value?.valueTID || ''}
            />

            {/* EPC */}
            <InputGroup
                label={'EPC'}
                placeholder={`Leggi ${title}`}
                id={tag ? `epc-${tag}` : 'epc'}
                isTag={true}
                value={value?.valueEPC || ''}
            />

            {/* Bottone di scrittura */}
            {!showButton && <div className="flex items-center justify-center">
                <button
                    onClick={handleClick}
                    disabled={!value?.valueTID && !value?.valueEPC}
                    className="my-1 bg-write-button disabled:bg-write-button/40 text-white px-4 py-2 rounded-lg shadow-md disabled:transition-none disabled:active:translate-y-0 transition-all duration-200 ease-in-out transform active:translate-y-[2px] cursor-pointer uppercase"
                >
                    Scrivi tag
                </button>
            </div>}

        </div>
    )
}

export default CardInputTag;