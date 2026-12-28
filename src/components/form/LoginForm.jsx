import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { useConfig } from "../../contexts/config/useConfig.js";
import { useLoading } from "../../contexts/loading/useLoading.js";
import { useLoginForm } from "../../contexts/login/useLoginForm.js";
import Input from "../inputs/Input";
import InputLabel from "../inputs/InputLabel";
import { PasswordControlContext } from "./passwordControlContext.js";
import { usePasswordReveal } from "./usePasswordReveal.js";

const subscribeToResize = (onChange) => {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
};

// True quando il CSS (di default --title-display: none) toglie il titolo dalla pagina, e quindi anche
// agli screen reader. Letto a ogni render e a ogni resize: la host app può mostrarlo da una media query.
const useIsHidden = (ref) => {
    const isHidden = useCallback(() => ref.current !== null && getComputedStyle(ref.current).display === "none", [ref]);
    return useSyncExternalStore(subscribeToResize, isHidden);
};

// Colori e dimensioni del login accessibile (ADR 0018) sono default delle variabili CSS in index.css. Stanno
// sul root, come i valori della host app: più vicini al form, vincerebbero sempre loro. Il layout effect
// evita che il form appaia per un istante con l'aspetto di default.
const useAccessibleLook = (isAccessible) => {
    useLayoutEffect(() => {
        if (!isAccessible) return;

        document.documentElement.toggleAttribute("data-accessible-login", true);
        return () => document.documentElement.removeAttribute("data-accessible-login");
    }, [isAccessible]);
};

// Il placeholder segue il colore del testo del campo, che la host app può cambiare.
const ACCESSIBLE_INPUT_STYLE = "placeholder:text-current placeholder:opacity-70";
// Edge aggiungerebbe un suo bottone mostra password, che ignorerebbe passwordReveal.
const ACCESSIBLE_PASSWORD_STYLE = `${ACCESSIBLE_INPUT_STYLE} [&::-ms-reveal]:hidden`;
// Spazio per il bottone mostra password.
const REVEALABLE_PASSWORD_STYLE = `${ACCESSIBLE_PASSWORD_STYLE} pr-12`;
// Una password mostrata è un campo di testo: il browser non deve correggerla né inviarla al correttore ortografico.
const SHOWN_PASSWORD_HINTS = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };

const LoginForm = () => {

    const { title, label, type, placeholder, buttonText, formData, changeData, handleLogin, overrideStyle } = useLoginForm();
    const { isLoading } = useLoading();
    const { accessibleLogin, passwordReveal } = useConfig();
    const isAccessible = accessibleLogin === true;
    useAccessibleLook(isAccessible);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const isPasswordControlAllowed = useContext(PasswordControlContext);
    const reveal = usePasswordReveal(isAccessible && isPasswordControlAllowed, passwordReveal);
    const isSubmittingRef = useRef(false);
    const mustRestoreFocusRef = useRef(false);
    const titleRef = useRef(null);
    const identifierRef = useRef(null);
    const passwordRef = useRef(null);

    const isTitleHidden = useIsHidden(titleRef);

    // Un solo login alla volta (#505). Il ref ferma anche due submit arrivati prima del render che
    // disabilita il bottone.
    const handleSubmit = async (e) => {
        e.preventDefault();
        reveal.hide();
        if (isSubmittingRef.current) return;

        isSubmittingRef.current = true;
        mustRestoreFocusRef.current = false;
        setIsSubmitting(true);

        try {
            mustRestoreFocusRef.current = !(await handleLogin(e));
        } finally {
            isSubmittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    // Dopo un login fallito il focus torna sul campo da correggere: il primo se clearLoginFormOnError ha
    // svuotato il form. Si aspetta la chiusura del loader: il browser ignora il focus su un form nascosto.
    useEffect(() => {
        if (isSubmitting || isLoading || !mustRestoreFocusRef.current) return;

        mustRestoreFocusRef.current = false;
        (formData.email ? passwordRef : identifierRef).current.focus();
    }, [isSubmitting, isLoading, formData.email]);

    const accessiblePasswordStyle = reveal.isAvailable ? REVEALABLE_PASSWORD_STYLE : ACCESSIBLE_PASSWORD_STYLE;
    const passwordInput = (
        <Input
            inputType={reveal.isShown ? 'text' : 'password'}
            inputId={'password'}
            inputPlaceholder={"Password"}
            inputValue={formData.password}
            inputChange={e => { changeData('password', e.target.value) }}
            inputName={'password'}
            inputRef={passwordRef}
            inputStyle={isAccessible ? accessiblePasswordStyle : undefined}
            autoComplete={'current-password'}
            {...(reveal.isAvailable && SHOWN_PASSWORD_HINTS)}
        />
    );

    return (
        <form onSubmit={handleSubmit} className={overrideStyle.form || `form-size`}>
            {isTitleHidden && <h1 className="sr-only">{title}</h1>}
            <h1 ref={titleRef} className={overrideStyle.title || `text-form-title-size show-title title-position m-form-title`}>{title}</h1>

            {/* Email */}
            <div className={overrideStyle.containerEmail || `flex justify-center flex-col gap-1 m-input-form input-size mx-auto`}>
                <InputLabel labelId={'user-email'} label={label} />
                <Input
                    inputType={type}
                    inputId={'user-email'}
                    inputPlaceholder={placeholder}
                    inputValue={formData.email}
                    inputChange={e => { changeData('email', e.target.value) }}
                    inputName={'email'}
                    inputRef={identifierRef}
                    inputStyle={isAccessible ? ACCESSIBLE_INPUT_STYLE : undefined}
                    autoComplete={'username'}
                    autoCapitalize={'none'}
                    autoFocus={true}
                />
            </div>

            {/* Password */}
            <div className={overrideStyle.containerPassword || `flex justify-center flex-col gap-1 my-4 input-size mx-auto`}>
                <InputLabel labelId={'password'} label={'Password'} />
                {reveal.isAvailable
                    ? <div className="relative">
                        {passwordInput}
                        <button
                            type="button"
                            aria-label={reveal.isShown ? 'Nascondi password' : 'Mostra password'}
                            onClick={reveal.toggle}
                            className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center w-12 h-12 cursor-pointer text-input-text"
                        >
                            {reveal.isShown ? <FiEyeOff size={20} aria-hidden="true" /> : <FiEye size={20} aria-hidden="true" />}
                        </button>
                    </div>
                    : passwordInput}
            </div>

            <div className={overrideStyle.containerButton || `flex button-position items-center m-primary-button`}>
                <button disabled={isSubmitting} className={overrideStyle.button || `font-bold cursor-pointer disabled:cursor-default disabled:opacity-60 shadow-(--shadow-primary) transition-all duration-200 hover:shadow-(--shadow-primary-hover) active:shadow-(--shadow-primary-active) active:translate-y-[2px] p-primary-button rounded-primary-button bg-primary hover:bg-primary-hover text-primary-text`}>
                    {buttonText}
                </button>
            </div>

        </form>
    )
}

export default LoginForm;