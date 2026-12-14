import { useState } from "react";

const SwitchRadio = ({ value, defaultValue = false, onChange, ...rest }) => {
  // Determina se il componente è controllato dal genitore
  const isControlled = value !== undefined;

  // Stato interno solo per modalità uncontrolled
  const [internalValue, setInternalValue] = useState(defaultValue);

  // Il valore effettivo: controlled prende il prop, uncontrolled prende lo stato interno
  const on = isControlled ? value : internalValue;

  // Funzione di toggle
  const toggle = () => {
    const next = !on;

    if (!isControlled) setInternalValue(next); // solo se uncontrolled
    onChange && onChange(next); // callback sempre chiamata
  };

  // Se il componente è uncontrolled e defaultValue (o la modalità) cambia, aggiorna lo stato interno.
  // Il confronto con i valori precedenti avviene durante il render, così non serve un render in più
  // causato da un setState dentro un effect.
  const [lastProps, setLastProps] = useState({ defaultValue, isControlled });
  if (lastProps.defaultValue !== defaultValue || lastProps.isControlled !== isControlled) {
    setLastProps({ defaultValue, isControlled });
    if (!isControlled) setInternalValue(defaultValue);
  }

  return (
    <button
      // Le props extra (aria-label, id, data-*…) permettono alla host app di dare un nome allo switch;
      // vanno in spread per prime, così le props sotto, che lo rendono uno switch, vincono sempre.
      {...rest}
      type="button"
      onClick={toggle}
      className={`w-14 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
        on ? "bg-blue-500" : "bg-gray-300"
      }`}
      aria-pressed={on} // accessibilità
    >
      <div
        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
          on ? "translate-x-8" : "translate-x-0"
        }`}
      />
    </button>
  );
};

export default SwitchRadio;