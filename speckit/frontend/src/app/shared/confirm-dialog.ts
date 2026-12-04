import { Component, HostListener, inject, input, output } from '@angular/core';
import { I18nService } from '../core/i18n.service';

/**
 * Gemeinsamer Bestätigungsdialog für alle Löschvorgänge (FR-014). Die Aktion läuft erst, wenn der
 * Aufrufer auf „confirmed“ reagiert. Escape und „Abbrechen“ lösen „cancelled“ aus.
 */
@Component({
	selector: 'app-confirm-dialog',
	template: `
		@if (open()) {
			<div class="backdrop">
				<div class="dialog" role="alertdialog" aria-modal="true"
					aria-labelledby="confirm-title" aria-describedby="confirm-message">
					<h2 id="confirm-title">{{ title() }}</h2>
					<p id="confirm-message">{{ message() }}</p>
					<div class="actions">
						<button type="button" class="secondary" data-testid="confirm-cancel" (click)="cancelled.emit()">
							{{ cancelLabel() ?? i18n.t('common.cancel') }}
						</button>
						<button type="button" class="danger" data-testid="confirm-ok" (click)="confirmed.emit()">
							{{ confirmLabel() }}
						</button>
					</div>
				</div>
			</div>
		}
	`,
	styles: `
		.backdrop {
			position: fixed;
			inset: 0;
			display: grid;
			place-items: center;
			padding: 16px;
			background: rgb(0 0 0 / 0.45);
			z-index: 50;
		}
		.dialog {
			width: min(440px, 100%);
			padding: 20px;
			border-radius: var(--radius);
			background: var(--color-surface);
			color: var(--color-text);
			border: 1px solid var(--color-border);
		}
		h2 {
			margin: 0 0 8px;
			font-size: 1.25rem;
		}
		.actions {
			display: flex;
			justify-content: flex-end;
			gap: 12px;
			margin-top: 20px;
		}
		button {
			min-height: var(--touch-target);
			padding: 0 16px;
			border-radius: 8px;
			border: 1px solid var(--color-border);
			font: inherit;
			cursor: pointer;
		}
		.secondary {
			background: var(--color-surface-alt);
			color: var(--color-text);
		}
		.danger {
			background: var(--color-danger);
			border-color: var(--color-danger);
			color: var(--color-primary-text);
		}
	`,
})
export class ConfirmDialog {
	readonly i18n = inject(I18nService);

	readonly open = input(false);
	readonly title = input.required<string>();
	readonly message = input.required<string>();
	readonly confirmLabel = input.required<string>();
	/** Optional: Standardtext „Abbrechen“ aus der Übersetzung. */
	readonly cancelLabel = input<string | null>(null);

	readonly confirmed = output<void>();
	readonly cancelled = output<void>();

	@HostListener('document:keydown.escape')
	onEscape(): void {
		if (this.open()) {
			this.cancelled.emit();
		}
	}
}
