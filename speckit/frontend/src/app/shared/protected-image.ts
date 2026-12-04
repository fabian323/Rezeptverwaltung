import { Component, effect, inject, input, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';

/**
 * Zeigt ein Bild des Servers. Die Anfrage läuft über den API-Service, damit das Token mitgeschickt wird;
 * angezeigt wird eine lokale Objekt-URL, die beim Wechsel oder Entfernen wieder freigegeben wird.
 * Lazy-Laden für Kacheln folgt mit US3 (T054).
 */
@Component({
	selector: 'app-protected-image',
	template: `
		@if (objectUrl(); as url) {
			<img [src]="url" [alt]="alt()" />
		} @else if (failed()) {
			<span class="fallback" role="img" [attr.aria-label]="i18n.t('image.failed')">{{ i18n.t('image.failed') }}</span>
		} @else {
			<span class="placeholder" aria-hidden="true"></span>
		}
	`,
	styles: `
		:host {
			display: block;
		}
		img {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
		.placeholder,
		.fallback {
			display: grid;
			place-items: center;
			width: 100%;
			height: 100%;
			min-height: 80px;
			background: var(--color-surface-alt);
			color: var(--color-muted);
			font-size: 0.9rem;
			text-align: center;
			padding: 8px;
		}
	`,
})
export class ProtectedImage {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);

	/** Relative API-Adresse, z. B. „/api/images/3?size=thumb“ oder „images/3?size=thumb“. */
	readonly src = input.required<string>();
	readonly alt = input('');

	readonly objectUrl = signal<string | null>(null);
	readonly failed = signal(false);

	constructor() {
		effect((onCleanup) => {
			const path = this.src().replace(/^\/?api\//, '');
			this.failed.set(false);
			let url: string | null = null;
			const subscription = this.api.blob(path).subscribe({
				next: (blob) => {
					url = URL.createObjectURL(blob);
					this.objectUrl.set(url);
				},
				error: () => this.failed.set(true),
			});
			onCleanup(() => {
				subscription.unsubscribe();
				if (url) {
					URL.revokeObjectURL(url);
				}
				this.objectUrl.set(null);
			});
		});
	}
}
