import markup from '../assets/MyWarehouse.svg?raw';

// Il markup grezzo di MyWarehouse.svg è l'unica copia dell'icona nella build: ne nascono questo logo e la favicon
// di default (defaultFavicon.js), senza un secondo componente generato da svgr (#425).
// Letto dentro il componente e non a livello di modulo: codice top-level impedirebbe il tree-shaking nella Host app.
const DefaultLogo = (props) => {
    const [, rootAttributes, content] = markup.match(/^<svg([^>]*)>([\s\S]*)<\/svg>\s*$/);
    const rootAttribute = (name) => rootAttributes.match(new RegExp(`\\s${name}="([^"]*)"`))[1];

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={rootAttribute('width')}
            height={rootAttribute('height')}
            viewBox={rootAttribute('viewBox')}
            {...props}
            // Contenuto statico dell'asset del package, mai input della Host app o dell'utente.
            dangerouslySetInnerHTML={{ __html: content }}
        />
    );
};

export default DefaultLogo;
