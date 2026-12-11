import { sileo } from "sileo";

// Sileo legge solo oggetti di opzioni: un messaggio passato come semplice stringa diventa il titolo del toast.
const toOptions = (message) => typeof message === "string" ? { title: message } : message;

// success/error possono anche essere funzioni dell'esito: il loro risultato segue la stessa regola.
const toOutcomeOptions = (message) => typeof message === "function"
  ? (outcome) => toOptions(message(outcome))
  : toOptions(message);

const useToast = () => {

  const success = (title, description) => sileo.success({ title, description });

  const error = (title, description) => sileo.error({ title, description });

  const info = (title, description) => sileo.info({ title, description });

  const warning = (title, description) => sileo.warning({ title, description });

  const promise = (promise, messages) => sileo.promise(promise, {
    ...messages,
    loading: toOptions(messages.loading),
    success: toOutcomeOptions(messages.success),
    error: toOutcomeOptions(messages.error),
  });

  return {
    success,
    error,
    info,
    warning,
    promise,
  };
}

export { useToast };
