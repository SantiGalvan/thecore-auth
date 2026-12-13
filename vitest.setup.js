import '@testing-library/jest-dom/vitest';

// jsdom non implementa window.matchMedia, che ogni browser reale offre: sileo (>= 0.1.6) lo chiama
// sempre quando monta il Toaster, anche senza la prop theme. Lo stub risponde "nessuna media query
// soddisfatta" (OS in light mode). Assegnato direttamente e non con vi.stubGlobal: i test che lo
// sostituiscono con vi.stubGlobal tornano a questo stub dopo vi.unstubAllGlobals().
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    window.matchMedia = (query) => ({
        media: query,
        matches: false,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    });
}
