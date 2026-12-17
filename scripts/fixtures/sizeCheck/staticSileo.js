// Host app di fixture del size check (#426): il setup consigliato più un import statico di sileo, come
// se l'alert provider o il layout di default lo importassero di nuovo staticamente. Deve sforare il budget.
import { sileo } from 'sileo';
import './recommendedSetup.js';

globalThis.sileo = sileo;
