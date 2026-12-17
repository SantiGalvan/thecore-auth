// Factory per vi.doMock che fa fallire l'import di un modulo per le prime `failures` volte, come un chunk
// che la rete non consegna; poi restituisce il modulo vero. Seam del caricamento on demand dei toast (#423).
const failingImport = (state) => async (importOriginal) => {
    if (state.failures > 0) {
        state.failures -= 1;
        throw new Error("chunk not delivered");
    }
    return importOriginal();
};

export { failingImport };
