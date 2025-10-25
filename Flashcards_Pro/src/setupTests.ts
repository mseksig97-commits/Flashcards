import '@testing-library/jest-dom';
import 'whatwg-fetch';
// Polyfill TextEncoder/TextDecoder for react-router in Jest
import { TextEncoder, TextDecoder } from 'util';
// @ts-ignore
if (!(global as any).TextEncoder) {
	// @ts-ignore
	(global as any).TextEncoder = TextEncoder;
}
// @ts-ignore
if (!(global as any).TextDecoder) {
	// @ts-ignore
	(global as any).TextDecoder = TextDecoder as any;
}

// Réduire le bruit des logs dans les tests (messages verbeux connus)
const originalLog = console.log.bind(console);
beforeAll(() => {
	jest.spyOn(console, 'log').mockImplementation((...args: any[]) => {
		const first = args[0];
		if (typeof first === 'string') {
			if (
				first.includes('Decks chargés après filtrage:') ||
				first.includes('Decks trouvés dans localStorage avant nettoyage:') ||
				first.includes('Storage change detected, updating decks')
			) {
				return;
			}
		}
		// eslint-disable-next-line prefer-spread
		return originalLog.apply(console, args as any);
	});
});

// Masquer les warnings React spécifiques « not wrapped in act(...) »
const originalError = console.error.bind(console);
beforeAll(() => {
	jest.spyOn(console, 'error').mockImplementation((...args: any[]) => {
		const first = args[0];
		if (typeof first === 'string' && first.includes('not wrapped in act(')) {
			return;
		}
		// eslint-disable-next-line prefer-spread
		return originalError.apply(console, args as any);
	});
});

// Polyfill minimal ResizeObserver for components relying on it (e.g., recharts ResponsiveContainer)
// JSDOM doesn't provide it by default.
// @ts-ignore
if (typeof (global as any).ResizeObserver === 'undefined') {
  // @ts-ignore
  (global as any).ResizeObserver = class {
    observe() { /* no-op */ }
    unobserve() { /* no-op */ }
    disconnect() { /* no-op */ }
  }
}