import { createContext, useContext, useState } from "react";
import { useAuth, useConfig } from "../..";

const LoginFormContext = createContext();

// Ogni prop tranne children è solo il valore iniziale del suo state (#108): un cambio successivo della
// prop non viene sincronizzato, la host app la cambia dopo il mount con i setter di useLoginForm.
const LoginFormProvider = ({
    children,
    title: initialTitle = 'Accedi',
    label: initialLabel = 'Email',
    type: initialType = 'email',
    placeholder: initialPlaceholder = 'example@example.it',
    buttonText: initialButtonText = 'Accedi',
    styleCardForm: initialStyleCardForm,
    styleContainerLogo: initialStyleContainerLogo,
    styleLogo: initialStyleLogo,
    overrideStyle: initialOverrideStyle = {},
    customVersion: initialCustomVersion = null,
}) => {

    const { login } = useAuth();
    const { clearLoginFormOnError } = useConfig();

    const initialData = {
        email: '',
        password: ''
    }

    // Variabili form
    const [title, setTitle] = useState(initialTitle);
    const [label, setLabel] = useState(initialLabel);
    const [type, setType] = useState(initialType);
    const [placeholder, setPlaceholder] = useState(initialPlaceholder);
    const [buttonText, setButtonText] = useState(initialButtonText);

    // Data del form
    const [formData, setFormData] = useState(initialData);

    // Immagine della card
    const [LogoImg, setLogoImg] = useState();

    // Style della card del logo e del form
    const [styleCardForm, setStyleCardForm] = useState(initialStyleCardForm);
    const [styleContainerLogo, setStyleContainerLogo] = useState(initialStyleContainerLogo);
    const [styleLogo, setStyleLogo] = useState(initialStyleLogo);

    // Override dello style
    const [overrideStyle, setOverrideStyle] = useState(initialOverrideStyle);

    // Override della versione
    const [customVersion, setCustomVersion] = useState(initialCustomVersion);

    const changeData = (key, value) => {
        setFormData(curr => ({ ...curr, [key]: value }));
    }

    // Svuota il form appena è noto l'esito del login (#109): un login riuscito svuota sempre la
    // password, uno fallito svuota entrambi i campi quando clearLoginFormOnError è attivo.
    const handleLogin = async e => {
        const isLoggedIn = await login(e, formData);
        if (isLoggedIn) setFormData(curr => ({ ...curr, password: '' }));
        else if (clearLoginFormOnError) setFormData(initialData);
    }

    const value = {
        overrideStyle,
        setOverrideStyle,
        title,
        setTitle,
        label,
        setLabel,
        type,
        setType,
        placeholder,
        setPlaceholder,
        buttonText,
        setButtonText,
        formData,
        setFormData,
        LogoImg,
        setLogoImg,
        styleCardForm,
        setStyleCardForm,
        styleContainerLogo,
        setStyleContainerLogo,
        styleLogo,
        setStyleLogo,
        changeData,
        handleLogin,
        customVersion,
        setCustomVersion
    }

    return (
        <LoginFormContext.Provider value={value}>
            {children}
        </LoginFormContext.Provider>
    )
}

const useLoginForm = () => {
    const value = useContext(LoginFormContext);

    if (value === undefined) throw new Error('Non puoi modificare La login');

    return value;
}

export { LoginFormProvider, useLoginForm }