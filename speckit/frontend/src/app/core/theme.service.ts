import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'rezept.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Hell, Dunkel oder System. Setzt data-theme am <html>-Element; die Farben kommen aus den
 * CSS-Variablen in styles.css. Bei "System" folgt die Anzeige prefers-color-scheme live.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
	readonly mode = signal<ThemeMode>(readStoredMode());
	readonly resolved = signal<ResolvedTheme>('light');

	private readonly media: MediaQueryList | null =
		typeof window !== 'undefined' && typeof window.matchMedia === 'function'
			? window.matchMedia(DARK_QUERY)
			: null;

	constructor() {
		this.media?.addEventListener('change', () => this.apply());
		this.apply();
	}

	setMode(mode: ThemeMode): void {
		this.mode.set(mode);
		try {
			localStorage.setItem(STORAGE_KEY, mode);
		} catch {
			// Speicher nicht verfügbar: gilt nur für diese Sitzung
		}
		this.apply();
	}

	private apply(): void {
		const mode = this.mode();
		const resolved: ResolvedTheme = mode === 'system' ? (this.media?.matches ? 'dark' : 'light') : mode;
		document.documentElement.dataset['theme'] = resolved;
		this.resolved.set(resolved);
	}
}

function readStoredMode(): ThemeMode {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === 'light' || stored === 'dark' || stored === 'system') {
			return stored;
		}
	} catch {
		// ignorieren, Standard verwenden
	}
	return 'system';
}
