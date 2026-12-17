import { loadToastLibrary } from "./toastLoader.js";

// Sileo legge solo oggetti di opzioni: un messaggio passato come semplice stringa diventa il titolo del toast.
const toOptions = (message) => typeof message === "string" ? { title: message } : message;

// success/error possono anche essere funzioni dell'esito: il loro risultato segue la stessa regola.
const toOutcomeOptions = (message) => typeof message === "function"
  ? (outcome) => toOptions(message(outcome))
  : toOptions(message);

// Caricamenti falliti già segnalati: un solo console.warn per caricamento, anche con più toast in attesa.
const reportedFailures = new WeakSet();

// Carica la libreria e le passa il toast; se il caricamento fallisce il toast è perso e lo si segnala.
const withToastLibrary = (show, onFailure = () => {}) => {
  const load = loadToastLibrary();
  return load.then(show, (error) => {
    if (!reportedFailures.has(load)) {
      reportedFailures.add(load);
      console.warn("thecore-auth: the toast library could not be loaded, the toast is not shown.", error);
    }
    return onFailure();
  });
};

const useToast = () => {

  const success = (title, description) => { withToastLibrary(({ sileo }) => sileo.success({ title, description })); };

  const error = (title, description) => { withToastLibrary(({ sileo }) => sileo.error({ title, description })); };

  const info = (title, description) => { withToastLibrary(({ sileo }) => sileo.info({ title, description })); };

  const warning = (title, description) => { withToastLibrary(({ sileo }) => sileo.warning({ title, description })); };

  // La promise restituita si risolve o rifiuta con l'esito originale, anche se il toast non si può mostrare.
  const promise = (task, messages) => {
    const options = {
      ...messages,
      loading: toOptions(messages.loading),
      success: toOutcomeOptions(messages.success),
      error: toOutcomeOptions(messages.error),
    };
    // Sileo accetta anche una funzione che restituisce la promise: la si chiama una volta sola, subito.
    const pending = Promise.resolve(typeof task === "function" ? task() : task);
    // Mentre la libreria carica, un rifiuto non deve risultare non gestito: sileo l'avrebbe gestito subito.
    // Chi chiama riceve comunque il rifiuto dalla promise restituita.
    pending.catch(() => {});
    return withToastLibrary(({ sileo }) => sileo.promise(pending, options), () => pending);
  };

  return {
    success,
    error,
    info,
    warning,
    promise,
  };
}

export { useToast };
