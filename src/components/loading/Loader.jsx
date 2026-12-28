import { useLoading } from "../../contexts/loading/useLoading.js";
import { useAutologinRunning } from "../../contexts/loading/useAutologinRunning.js";
import LoaderOverlay from "./LoaderOverlay";

const Loader = ({ gradients, moreGradients, containerSize, overlayStyle, NewLogoLoader, Logo, spinnerColor }) => {

    const { isLoading } = useLoading();
    const isAutologinRunning = useAutologinRunning();

    return (
        <LoaderOverlay
            isActive={isLoading || isAutologinRunning}
            gradients={gradients}
            moreGradients={moreGradients}
            containerSize={containerSize}
            overlayStyle={overlayStyle}
            NewLogoLoader={NewLogoLoader}
            Logo={Logo}
            spinnerColor={spinnerColor}
        />
    );
}

export default Loader;
