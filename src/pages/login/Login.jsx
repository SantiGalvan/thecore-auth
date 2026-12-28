import { useEffect, useState } from "react"
import LoginForm from "../../components/form/LoginForm";
import { useLoginForm } from "../../contexts/login/useLoginForm.js";
import { useConfig } from "../../contexts/config/useConfig.js";
import { useNavigate } from "react-router-dom";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage";
import { useViewportHeight } from "../../hooks/viewport/useViewportHeight";
import { useRootAttribute } from "../../hooks/ui/useRootAttribute.js";
import { useAuth } from "../../contexts/auth/useAuth.js";
import { AutologinRunningContext } from "../../contexts/loading/useAutologinRunning.js";
import DefaultAutoLoginFallback from "./DefaultAutoLoginFallback";
import Loading from "../../components/loading/Loading";

// index.css dà a ogni div figlio diretto di #login-page l'altezza minima del viewport, pensata per il
// container: badge della versione e retry dell'autologin la annullano, o coprono il form (#502).
const OVERLAY_STYLE = { minHeight: 0 };

// L'URL come stringa CSS: virgolette, backslash e a capo diventano escape, così resta un solo url() (#521).
const toCssUrl = (src) => `url("${src.replace(/["\\\n\r\f]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `)}")`;

// Solo i valori passati: per gli altri restano i default di index.css.
const getBackgroundStyle = ({ backgroundSrc, backgroundColor, backgroundOpacity }) => ({
  ...(backgroundSrc && { backgroundImage: toCssUrl(backgroundSrc) }),
  ...(backgroundColor && { backgroundColor }),
  ...(typeof backgroundOpacity === "number" && { opacity: backgroundOpacity }),
});

// La card occupa l'85% della larghezza: di lato il container usa tutta la pagina, o lo spostamento non si vedrebbe.
const getContainerStyle = (cardPosition) => {
  if (cardPosition !== "left" && cardPosition !== "right") return "container mx-auto flex items-center justify-center min-h-screen";
  return `w-full px-4 sm:px-6 flex items-center ${cardPosition === "left" ? "justify-start" : "justify-end"} min-h-screen`;
};

/**
 * @param {React.ComponentType} Logo               - Logo nella card
 * @param {React.ComponentType} AutoLoginFallback  - Pagina mostrata quando l'autologin fallisce
 * @param {string} backgroundSrc                   - URL dell'immagine di sfondo (default: variabile CSS --bg-image)
 * @param {number} backgroundOpacity               - Opacità di tutto lo sfondo, da 0 a 1
 * @param {string} backgroundColor                 - Colore dietro l'immagine
 * @param {'solid'|'glass'} cardVariant            - Aspetto della card
 * @param {'center'|'left'|'right'} cardPosition   - Posizione orizzontale della card
 * @param {'left'|'top'} logoPosition              - Posizione del logo, solo sugli schermi larghi
 * @param {boolean} showDivider                    - Linea tra logo e form quando sono affiancati
 * @param {boolean} animateEntrance                - Animazione di ingresso della card
 */
const Login = ({
  Logo,
  AutoLoginFallback,
  backgroundSrc,
  backgroundOpacity,
  backgroundColor,
  cardVariant,
  cardPosition,
  logoPosition,
  showDivider = false,
  animateEntrance = false,
}) => {

  const { styleCardForm, styleContainerLogo, styleLogo, overrideStyle, customVersion } = useLoginForm();
  const { firstPrivatePath, version, autoLogin, autoLoginCredentialFallback, accessibleLogin } = useConfig();
  const { token, user } = useAuthStorage();
  const { autoLoginError, retryAutoLogin, isCredentialLogin } = useAuth();
  useViewportHeight();
  // Overlay del loader più scuro (ADR 0018, punto 8). Distinto dall'attributo di LoginForm, che manca mentre
  // gira l'autologin e cambierebbe anche i campi di un AutoLoginFallback della host app.
  useRootAttribute("data-accessible-login-page", accessibleLogin === true);

  // Dopo la prima volta la classe va tolta: il loader nasconde la pagina durante un login, e un elemento
  // che torna visibile ripete la sua animazione CSS.
  const [hasEntered, setHasEntered] = useState(false);

  const navigate = useNavigate();

  // UseEffect per controllare che l'utente loggato non entri nella pagina di login
  useEffect(() => {

    if (token && user?.id) navigate(`${firstPrivatePath}${user.id}`);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback di login con credenziali (#213): dopo un autologin fallito, o un login con credenziali,
  // la pagina mostra il form di login più il retry dell'autologin invece del fallback dell'autologin.
  const showsCredentialFallback = Boolean(autoLogin && autoLoginCredentialFallback && (autoLoginError || isCredentialLogin));

  if (autoLogin && !showsCredentialFallback) {
    if (!autoLoginError) {
      return (
        <AutologinRunningContext.Provider value={true}>
          <Loading />
        </AutologinRunningContext.Provider>
      );
    }

    const Fallback = AutoLoginFallback || DefaultAutoLoginFallback;
    return <Fallback error={autoLoginError} retry={retryAutoLogin} />;
  }

  const backgroundStyle = getBackgroundStyle({ backgroundSrc, backgroundColor, backgroundOpacity });
  const hasCustomBackground = Object.keys(backgroundStyle).length > 0;
  const isGlass = cardVariant === "glass";
  const isLogoOnTop = logoPosition === "top";

  const cardStyle = [
    isGlass ? "login-card-glass" : "bg-form",
    "card-style card-size flex flex-col",
    isLogoOnTop ? "login-card-logo-top" : "sm:flex-row",
    "sm:items-center justify-center",
    ...(animateEntrance && !hasEntered ? ["login-card-entrance"] : []),
    styleCardForm,
  ].join(" ");

  return (
    <section id="login-page" data-login-background={hasCustomBackground ? "" : undefined}>

      {hasCustomBackground &&
        <div aria-hidden="true" className="login-background" style={{ ...OVERLAY_STYLE, ...backgroundStyle }} />
      }

      {(version || customVersion) &&
        <div
          style={{
            ...OVERLAY_STYLE,
            top: `calc(1rem + env(safe-area-inset-top))`,
            left: `calc(1rem + env(safe-area-inset-left))`,
            // Sugli schermi bassi la card arriva sotto il badge: quella di vetro lo coprirebbe.
            zIndex: isGlass ? 1 : undefined
          }}
          className="text-md text-primary absolute"
        >
          {customVersion ? customVersion : version}
        </div>
      }

      <div className={`${overrideStyle.container || `login-container ${getContainerStyle(cardPosition)}`}${showsCredentialFallback ? " login-retry-space" : ""}`}>

        {/* Card di login */}
        <div
          className={overrideStyle.cardForm || cardStyle}
          onAnimationEnd={(e) => { if (e.target === e.currentTarget) setHasEntered(true); }}
        >

          {/* Logo */}
          <div className={overrideStyle.containerLogo || `login-logo-container basis-1/2 flex items-center justify-center ${styleContainerLogo}`}>

            {Logo && <Logo className={overrideStyle.logo || `login-logo ${styleLogo}`} />}

          </div>

          {showDivider && Logo && !isLogoOnTop && <div aria-hidden="true" className="login-divider" />}

          {/* Form di login */}
          <LoginForm />

        </div>

      </div>

      {showsCredentialFallback &&
        <div
          style={{ ...OVERLAY_STYLE, bottom: `calc(1rem + env(safe-area-inset-bottom))` }}
          className="absolute inset-x-0 mx-auto w-fit"
        >
          <button
            type="button"
            className="px-6 py-2 rounded text-primary underline hover:opacity-80 transition-opacity"
            onClick={retryAutoLogin}
          >
            Riprova accesso automatico
          </button>
        </div>
      }

    </section>
  )
}

export default Login;