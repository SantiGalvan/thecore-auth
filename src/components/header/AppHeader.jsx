import { IoIosLogOut } from "react-icons/io";
import { TiArrowBack } from "react-icons/ti";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/auth/useAuth.js";
import { useAlert } from "../../contexts/alert/useAlert.js";
import { useConfig } from "../../contexts/config/useConfig.js";
import { useLoading } from "../../contexts/loading/useLoading.js";

// Header generico della host app (ADR 0016): logo, titolo, bottoni di logout e indietro, tutto guidato dalle props.
const AppHeader = ({
    Logo,
    logo,
    title,
    showLogout = false,
    showBack = false,
    logoutMessage = "Hai effettuato il logout",
    logoutLabel = "Logout",
    backLabel = "Indietro",
}) => {

    const { logout, isCredentialLogin } = useAuth();
    const { activeAlert } = useAlert();
    const { autoLogin, configRoutes, firstPrivateTitle } = useConfig();
    const { isLoading } = useLoading();

    const location = useLocation();
    const navigate = useNavigate();

    const signOut = () => {
        logout();
        activeAlert('info', logoutMessage);
    }

    // Titolo passato dalla host app, altrimenti quello della rotta corrente in configRoutes, poi firstPrivateTitle.
    const currentRoute = configRoutes?.find(item => item.path === location.pathname);
    const pageTitle = title || currentRoute?.title || firstPrivateTitle;

    // In una sessione con backend token il logout non compare mai, qualunque cosa dicano le props:
    // un kiosk non deve poter uscire verso un autologin immediato. Compare dopo un login con credenziali (#213).
    const canLogout = !autoLogin || isCredentialLogin;

    return (
        <header className={isLoading ? 'hidden' : ''}>
            <nav className="header-size flex items-center justify-between px-2 shadow-lg border-b gap-2 border-b-gray-300">

                {/* Logo: componente o URL; nessun logo di default */}
                <figure>
                    {Logo && typeof Logo === 'function' ? (
                        <Logo className="header-logo-size" />
                    ) : (
                        logo && <img src={logo} alt="Logo" className="header-logo-size" />
                    )}
                </figure>

                {/* Informazioni pagina */}
                <div>
                    <p>{pageTitle}</p>
                </div>

                {/* Bottoni */}
                <div>

                    {/* Bottone di logout */}
                    {(showLogout && canLogout) && <button
                        className="h-[48px] w-[48px] flex items-center justify-center bg-red-600 text-white rounded-lg shadow-md transition duration-200 ease-in-out transform active:translate-y-[2px] cursor-pointer"
                        type="button"
                        aria-label={logoutLabel}
                        onClick={signOut}
                    >
                        <IoIosLogOut className="text-4xl w-full" />
                    </button>}

                    {/* Bottone per tornare indietro */}
                    {showBack && <button
                        className="h-[48px] w-[48px] flex items-center justify-center bg-sky-600 text-white rounded-lg shadow-md transition duration-200 ease-in-out transform active:translate-y-[2px] cursor-pointer"
                        type="button"
                        aria-label={backLabel}
                        onClick={() => navigate(-1)}
                    >
                        <TiArrowBack className="text-4xl w-full" />
                    </button>}

                </div>
            </nav>
        </header>
    )
}

export default AppHeader;
