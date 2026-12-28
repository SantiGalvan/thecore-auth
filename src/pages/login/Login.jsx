import { useEffect } from "react"
import LoginForm from "../../components/form/LoginForm";
import { useLoginForm } from "../../contexts/login/useLoginForm.js";
import { useConfig } from "../../contexts/config/useConfig.js";
import { useNavigate } from "react-router-dom";
import { useAuthStorage } from "../../hooks/auth/useAuthStorage";
import { useViewportHeight } from "../../hooks/viewport/useViewportHeight";
import { useAuth } from "../../contexts/auth/useAuth.js";
import DefaultAutoLoginFallback from "./DefaultAutoLoginFallback";
import Loading from "../../components/loading/Loading";

// index.css dà a ogni div figlio diretto di #login-page l'altezza minima del viewport, pensata per il
// container: badge della versione e retry dell'autologin la annullano, o coprono il form (#502).
const OVERLAY_STYLE = { minHeight: 0 };

const Login = ({ Logo, AutoLoginFallback }) => {

  const { styleCardForm, styleContainerLogo, styleLogo, overrideStyle, customVersion } = useLoginForm();
  const { firstPrivatePath, version, autoLogin, autoLoginCredentialFallback, accessibleLogin } = useConfig();
  const { token, user } = useAuthStorage();
  const { autoLoginError, retryAutoLogin, isCredentialLogin } = useAuth();
  useViewportHeight();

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
    if (!autoLoginError) return <Loading />;

    const Fallback = AutoLoginFallback || DefaultAutoLoginFallback;
    return <Fallback error={autoLoginError} retry={retryAutoLogin} />;
  }

  // Il login accessibile scurisce il primario, ma la versione resta com'era: il colore lo salva LoginForm (ADR 0018).
  const versionColor = accessibleLogin === true ? "text-(color:--login-version-color)" : "text-primary";

  return (
    <section id="login-page">

      {(version || customVersion) &&
        <div
          style={{
            ...OVERLAY_STYLE,
            top: `calc(1rem + env(safe-area-inset-top))`,
            left: `calc(1rem + env(safe-area-inset-left))`
          }}
          className={`text-md ${versionColor} absolute`}
        >
          {customVersion ? customVersion : version}
        </div>
      }

      <div className={`${overrideStyle.container || `login-container container mx-auto flex items-center justify-center min-h-screen`}${showsCredentialFallback ? " login-retry-space" : ""}`}>

        {/* Card di login */}
        <div className={overrideStyle.cardForm || `bg-form card-style card-size flex flex-col sm:flex-row sm:items-center justify-center ${styleCardForm}`}>

          {/* Logo */}
          <div className={overrideStyle.containerLogo || `login-logo-container basis-1/2 flex items-center justify-center ${styleContainerLogo}`}>

            {Logo && <Logo className={overrideStyle.logo || `login-logo ${styleLogo}`} />}

          </div>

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