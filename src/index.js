import { LoadingProvider } from "./contexts/loading/LoadingContext";
import { useLoading } from "./contexts/loading/useLoading.js";
import { ConfigProvider } from "./contexts/config/ConfigContext";
import { useConfig } from "./contexts/config/useConfig.js";
import { AlertProvider } from "./contexts/alert/AlertContext";
import { useAlert } from "./contexts/alert/useAlert.js";
import { AuthProvider } from "./contexts/auth/AuthContext";
import { useAuth } from "./contexts/auth/useAuth.js";
import { RouteProvider } from "./contexts/route/RouteContext";
import { useRoutesInjection } from "./contexts/route/useRoutesInjection.js";
import { LoginFormProvider } from "./contexts/login/LoginFormContext";
import { useLoginForm } from "./contexts/login/useLoginForm.js";
import { ModalProvider } from "./contexts/modal/ModalContext";
import { useModal } from "./contexts/modal/useModal.js";
import { UsePageTitle } from "./hooks/title/UsePageTitle";
import { useStorage } from "./hooks/storage/useStorage";
import { useAuthStorage } from "./hooks/auth/useAuthStorage";
import { useIndexedDB } from "./hooks/indexedDB/useIndexedDB";
import { useOrientation } from "./hooks/orientation/useOrientation";
import { useDevice } from "./hooks/device/useDevice";
import { useToast } from "./hooks/toast/useToast";
import { useViewportHeight } from "./hooks/viewport/useViewportHeight";
import { useSafeArea } from "./hooks/safe-area/useSafeArea";
import { useForm } from "./hooks/form/useForm";
import { useClickOutside } from "./hooks/ui/useClickOutside";
import { useEnvironmentInfo } from "./hooks/environment/useEnvironmentInfo";
import PackageRoutes from "./routes/PackageRoutes";
import AuthPage from "./middlewares/auth/AuthPage";
import AuthAdmin from "./middlewares/admin/AuthAdmin";
import DefaultLayout from "./layouts/DefaultLayout";
import Login from "./pages/login/Login";
import SmartLogin from "./pages/login/SmartLogin";
import Dashboard from "./pages/user/Dashboard";
import { fetchAxiosConfig } from "./api/axiosInstance"
import LoginForm from "./components/form/LoginForm";
import Loading from "./components/loading/Loading";
import LoadingComponent from "./components/loading/LoadingComponent";
import Alert from "./components/alert/Alert";
import Input from "./components/inputs/Input";
import InputLabel from "./components/inputs/InputLabel";
import ErrorPage from "./pages/error/ErrorPage";
import axios from "axios";
import InputGroup from "./components/SPOT RFID/inputs/InputGroup";
import CardInputTag from "./components/SPOT RFID/card/CardInputTag";
import CardInputRange from "./components/SPOT RFID/card/CardInputRange";
import RangeCard from "./components/card/RangeCard";
import ConfigFileReader from "./components/config/ConfigFileReader";
import ConfigFileReaderAllBrowser from "./components/config/ConfigFileReaderAllBrowser";
import Header from "./components/SPOT RFID/header/SpotRfidHeader";
import AppHeader from "./components/header/AppHeader";
import FileDropzone from "./components/inputs/FileDropzone";
import SwitchRadio from "./components/inputs/SwitchRadio";
import InputDate from "./components/inputs/date/InputDate";
import InputStartEndDate from "./components/inputs/date/InputStartEndDate";
import Loader from "./components/loading/Loader";
import LogoLoader from "./components/loading/LogoLoader";
import SingleSelect from "./components/inputs/select/SingleSelect";
import MultiSelect from "./components/inputs/select/MultiSelect";
import { toDatetimeLocalValue, setTime, subtractDays, parseUtcToLocal, toDateValue } from "./utils/date/dateUtils";
import ReactDOM from "react-dom";
import './css/index.css';
import './css/loader.css';

// react-router-dom è una dipendenza condivisa (ADR 0004): le host app importano tutta l'API del router
// da questo package, così usano la stessa copia, e lo stesso Router context, del package.
// Un export locale con il nome di un export del router lo oscurerebbe in silenzio: src/index.test.js lo segnala.
export * from 'react-router-dom';

export {
    LoadingProvider,
    useLoading,
    ConfigProvider,
    useConfig,
    AlertProvider,
    useAlert,
    AuthProvider,
    useAuth,
    RouteProvider,
    useRoutesInjection,
    LoginFormProvider,
    useLoginForm,
    PackageRoutes,
    AuthPage,
    AuthAdmin,
    DefaultLayout,
    Login,
    SmartLogin,
    Dashboard,
    fetchAxiosConfig,
    LoginForm,
    Loading,
    LoadingComponent,
    Alert,
    Input,
    InputLabel,
    ErrorPage,
    axios,
    InputGroup,
    CardInputTag,
    CardInputRange,
    RangeCard,
    ConfigFileReader,
    ConfigFileReaderAllBrowser,
    Header,
    AppHeader,
    ReactDOM,
    ModalProvider,
    useModal,
    UsePageTitle,
    useStorage,
    useAuthStorage,
    useIndexedDB,
    useOrientation,
    useDevice,
    useToast,
    useViewportHeight,
    useSafeArea,
    useForm,
    useClickOutside,
    useEnvironmentInfo,
    FileDropzone,
    SwitchRadio,
    InputDate,
    InputStartEndDate,
    Loader,
    LogoLoader,
    SingleSelect,
    MultiSelect,
    toDatetimeLocalValue,
    setTime,
    subtractDays,
    parseUtcToLocal,
    toDateValue
}