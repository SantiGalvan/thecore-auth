import { useMemo } from "react";
import { UAParser } from "ua-parser-js";
import { detectDevice } from "./detectDevice.js";

const useDevice = () => useMemo(() => detectDevice(UAParser), []);

export { useDevice}
