import { useEffect } from "react";
import RangeCard from "../../card/RangeCard";

// Deprecazione di CardInputRange (ADR 0016): un solo warning per caricamento pagina, anche con più
// render o più mount del componente.
const DEPRECATION_MESSAGE = "[CardInputRange]: il componente è deprecato e verrà rimosso nella 1.0.0; usa RangeCard.";
let hasWarnedDeprecation = false;

// Adapter di prodotto (SPOT RFID) su RangeCard: mantiene le props e il titolo di sempre.
const CardInputRange = ({ minReadingPower, maxReadingPower, stepRangePower, rangeValue, setRangeValue, show, handleClick }) => {

    useEffect(() => {
        if (hasWarnedDeprecation) return;

        hasWarnedDeprecation = true;
        console.warn(DEPRECATION_MESSAGE);
    }, []);

    return (
        <RangeCard
            id="power"
            title="Configurazione Potenza"
            min={minReadingPower}
            max={maxReadingPower}
            step={stepRangePower}
            value={rangeValue}
            onChange={setRangeValue}
            onSave={handleClick}
            show={show}
        />
    )
}

export default CardInputRange;
