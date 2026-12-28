import { useLayoutEffect } from "react";

// Un attributo sul root finché il componente è montato: index.css lo usa per cambiare i default delle variabili
// CSS. Stanno sul root, come i valori della host app: più vicini al componente, vincerebbero sempre loro. Il
// layout effect evita che la pagina appaia per un istante con l'aspetto di default.
export const useRootAttribute = (name, isActive) => {
    useLayoutEffect(() => {
        if (!isActive) return;

        document.documentElement.toggleAttribute(name, true);
        return () => document.documentElement.removeAttribute(name);
    }, [name, isActive]);
};
