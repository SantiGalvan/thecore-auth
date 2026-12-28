import { useEffect } from "react";
import { PasswordControlContext } from "../../components/form/passwordControlContext.js";
import Login from "./Login";

// Deprecazione di SmartLogin (ADR 0018, punto 7): un solo warning per caricamento pagina, anche con più
// render o più mount.
const DEPRECATION_MESSAGE = "[SmartLogin]: il componente è deprecato, usa Login. Verrà rimosso nella 1.0.0.";
let hasWarnedDeprecation = false;

/**
 * Adapter deprecato su Login: traduce le sue prop di sempre.
 *
 * @param {React.ComponentType} Logo               - Logo nella card
 * @param {string}  backgroundSrc                  - URL dell'immagine di sfondo
 * @param {number}  overlayOpacity                 - backgroundOpacity di Login
 * @param {string}  overlayColor                   - backgroundColor di Login
 * @param {'solid'|'glass'|'minimal'} cardVariant  - 'minimal' ha l'aspetto di 'solid', come ogni valore sconosciuto a Login
 * @param {'center'|'left'|'right'} cardPosition   - Posizione orizzontale della card
 * @param {'left'|'top'} logoPosition              - Posizione del logo, solo sugli schermi larghi
 * @param {boolean} showPasswordToggle             - false, o un valore falsy, toglie il bottone mostra password; altrimenti decide il config
 * @param {boolean} animateEntrance                - Animazione di ingresso della card
 */
const SmartLogin = ({
  Logo,
  backgroundSrc,
  overlayOpacity,
  overlayColor,
  cardVariant,
  cardPosition,
  logoPosition,
  showPasswordToggle = true,
  animateEntrance = true,
}) => {

  useEffect(() => {
    if (hasWarnedDeprecation) return;

    hasWarnedDeprecation = true;
    console.warn(DEPRECATION_MESSAGE);
  }, []);

  return (
    <PasswordControlContext.Provider value={Boolean(showPasswordToggle)}>
      <Login
        Logo={Logo}
        backgroundSrc={backgroundSrc}
        backgroundOpacity={overlayOpacity}
        backgroundColor={overlayColor}
        cardVariant={cardVariant}
        cardPosition={cardPosition}
        logoPosition={logoPosition}
        showDivider
        animateEntrance={animateEntrance}
      />
    </PasswordControlContext.Provider>
  );
};

export default SmartLogin;
