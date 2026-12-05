import { sileo } from "sileo";

const useToast = () => {

  const success = (title, description) => sileo.success({ title, description });

  const error = (title, description) => sileo.error({ title, description });

  const info = (title, description) => sileo.info({ title, description });

  const warning = (title, description) => sileo.warning({ title, description });

  // Sileo only reads option objects: a plain string message becomes the toast title.
  const toOptions = (message) => typeof message === "string" ? { title: message } : message;

  // success/error may also be functions of the outcome: their result follows the same rule.
  const toOutcomeOptions = (message) => typeof message === "function"
    ? (outcome) => toOptions(message(outcome))
    : toOptions(message);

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
