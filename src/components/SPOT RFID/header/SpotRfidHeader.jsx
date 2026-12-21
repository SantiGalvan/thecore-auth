import { useEffect } from "react";
import { useMatch } from "react-router-dom";
import DefaultLogo from '../../../assets/MyTrack.svg?react';
import AppHeader from "../../header/AppHeader";
import { useConfig } from "../../../contexts/config/useConfig.js";

// Header è un product component di MyTrack (ADR 0016): deprecato, lascia thecore-auth alla 1.0.0.
// Un solo warning per caricamento pagina, anche con più render o più mount (#457).
const HEADER_DEPRECATION_MESSAGE = "[Header]: il componente Header è deprecato: usa AppHeader. Verrà rimosso nella 1.0.0.";
let hasWarnedHeaderDeprecation = false;

// Logo di default di MyTrack, con il nome accessibile di oggi (#161).
const MyTrackLogo = (props) => <DefaultLogo {...props} role="img" aria-label="MyTrack" />;

// Adapter su AppHeader con le regole di MyTrack: logout solo su home/:id, indietro altrove se showHeaderButton è attivo.
const Header = ({ Logo, logo }) => {

    const { showHeaderButton } = useConfig();

    const matchHome = useMatch("home/:id");

    useEffect(() => {
        if (hasWarnedHeaderDeprecation) return;

        hasWarnedHeaderDeprecation = true;
        console.warn(HEADER_DEPRECATION_MESSAGE);
    }, []);

    // Il logo di MyTrack compare solo quando la host app non passa né un componente né un URL.
    const hasHostLogo = (Logo && typeof Logo === 'function') || logo;

    return (
        <AppHeader
            Logo={hasHostLogo ? Logo : MyTrackLogo}
            logo={logo}
            showLogout={Boolean(matchHome)}
            showBack={!matchHome && Boolean(showHeaderButton)}
        />
    )
}

export default Header;
