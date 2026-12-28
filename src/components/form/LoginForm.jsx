import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLoading } from "../../contexts/loading/useLoading.js";
import { useLoginForm } from "../../contexts/login/useLoginForm.js";
import Input from "../inputs/Input";
import InputLabel from "../inputs/InputLabel";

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

const LoginForm = () => {

    const { title, label, type, placeholder, buttonText, formData, changeData, handleLogin, overrideStyle } = useLoginForm();
    const { isLoading } = useLoading();

    const [isSubmitting, setIsSubmitting] = useState(false);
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
                    autoComplete={'username'}
                    autoCapitalize={'none'}
                    autoFocus={true}
                />
            </div>

            {/* Password */}
            <div className={overrideStyle.containerPassword || `flex justify-center flex-col gap-1 my-4 input-size mx-auto`}>
                <InputLabel labelId={'password'} label={'Password'} />
                <Input
                    inputType={'password'}
                    inputId={'password'}
                    inputPlaceholder={"Password"}
                    inputValue={formData.password}
                    inputChange={e => { changeData('password', e.target.value) }}
                    inputName={'password'}
                    inputRef={passwordRef}
                    autoComplete={'current-password'}
                />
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