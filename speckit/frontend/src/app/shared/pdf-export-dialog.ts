import { Component, DestroyRef, HostListener, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../core/api.service';
import { I18nService } from '../core/i18n.service';
import { PdfExportRequest } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';

const SHOPPING_LIST_KEY = 'rezept.pdfShoppingList';
const PDF_FILENAME = 'rezepte.pdf';

/**
 * Dialog „Als PDF exportieren“ (US6, FR-040, T072). Erzeugt das PDF auf dem Server und startet den Download.
 * Die Option „Einkaufsliste mitdrucken“ ist standardmäßig an und wird auf diesem Gerät gemerkt.
 * Die Detailansicht übergibt die aktuelle Portionszahl, damit das PDF dieselben Mengen zeigt.
 */
@Component({
	selector: 'app-pdf-export-dialog',
	template: `
		<div class="backdrop">
			<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="pdf-title" data-testid="pdf-dialog">
				<h2 id="pdf-title">{{ i18n.t('pdf.title') }}</h2>
				<p class="count">{{ i18n.t('pdf.count', { count: recipeIds().length }) }}</p>

				<label class="option">
					<input type="checkbox" data-testid="pdf-shopping-toggle" [checked]="includeShoppingList()"
						[disabled]="busy()" (change)="setIncludeShoppingList($event)" />
					<span>{{ i18n.t('pdf.shoppingList') }}</span>
				</label>
				<p class="hint">{{ i18n.t('pdf.shoppingListHint') }}</p>

				@if (error(); as message) {
					<div class="notice" role="alert">{{ message }}</div>
				}

				<div class="actions">
					<button type="button" class="secondary" data-testid="pdf-cancel" [disabled]="busy()"
						(click)="closed.emit()">{{ i18n.t('common.cancel') }}</button>
					<button type="button" data-testid="pdf-create" [disabled]="busy() || recipeIds().length === 0"
						(click)="create()">{{ busy() ? i18n.t('pdf.creating') : i18n.t('pdf.create') }}</button>
				</div>
			</div>
		</div>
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
		.count,
		.hint {
			margin: 0 0 12px;
			color: var(--color-muted);
		}
		.option {
			display: flex;
			align-items: center;
			gap: 10px;
			min-height: var(--touch-target);
			cursor: pointer;
		}
		.option input {
			width: 20px;
			height: 20px;
		}
		.notice {
			padding: 12px;
			margin-top: 12px;
			border-radius: 8px;
			background: var(--color-surface-alt);
			color: var(--color-danger);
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
			background: var(--color-primary);
			color: var(--color-primary-text);
			font: inherit;
			cursor: pointer;
		}
		button.secondary {
			background: var(--color-surface-alt);
			color: var(--color-text);
		}
		button:disabled {
			opacity: 0.5;
			cursor: default;
		}
	`,
})
export class PdfExportDialog {
	readonly i18n = inject(I18nService);
	private readonly api = inject(ApiService);
	private readonly recipeService = inject(RecipeService);
	private readonly destroyRef = inject(DestroyRef);

	/** Rezepte, die ins PDF kommen (Reihenfolge wie übergeben). */
	readonly recipeIds = input.required<readonly number[]>();
	/** Gewünschte Portionszahl je Rezept-ID; fehlt sie, gilt die gespeicherte Portionszahl. */
	readonly servings = input<Readonly<Record<number, number>> | null>(null);

	/** Dialog schließen (Abbrechen, Escape oder nach erfolgreichem Download). */
	readonly closed = output<void>();

	readonly includeShoppingList = signal(readShoppingListPreference());
	readonly busy = signal(false);
	readonly error = signal<string | null>(null);

	@HostListener('document:keydown.escape')
	onEscape(): void {
		if (!this.busy()) {
			this.closed.emit();
		}
	}

	setIncludeShoppingList(event: Event): void {
		const checked = (event.target as HTMLInputElement).checked;
		this.includeShoppingList.set(checked);
		storeShoppingListPreference(checked);
	}

	create(): void {
		const ids = this.recipeIds();
		if (this.busy() || ids.length === 0) {
			return;
		}
		const servings = this.servings();
		const request: PdfExportRequest = {
			recipeIds: [...ids],
			includeShoppingList: this.includeShoppingList(),
			...(servings ? { servings: { ...servings } } : {}),
		};
		this.busy.set(true);
		this.error.set(null);
		this.recipeService
			.exportPdf(request)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (file) => {
					this.busy.set(false);
					downloadFile(file, PDF_FILENAME);
					this.closed.emit();
				},
				error: (failure: unknown) => {
					this.busy.set(false);
					this.error.set(this.api.errorMessage(failure));
				},
			});
	}
}

/** Startet den Download einer Datei über eine Objekt-URL (funktioniert auch am Handy). */
export function downloadFile(file: Blob, filename: string): void {
	const url = URL.createObjectURL(file);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.style.display = 'none';
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Gespeicherte Wahl; ohne Eintrag (Erstbenutzung) ist die Einkaufsliste mitgedruckt. */
function readShoppingListPreference(): boolean {
	try {
		return localStorage.getItem(SHOPPING_LIST_KEY) !== 'false';
	} catch {
		return true;
	}
}

function storeShoppingListPreference(value: boolean): void {
	try {
		localStorage.setItem(SHOPPING_LIST_KEY, String(value));
	} catch {
		// Speicher nicht verfügbar: die Wahl gilt nur für diese Sitzung
	}
}
