import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { RecipeService } from '../core/recipe.service';
import { PdfExportDialog } from './pdf-export-dialog';

const STORAGE_KEY = 'rezept.pdfShoppingList';

describe('PDF-Export-Dialog (US6, T072)', () => {
	let service: { exportPdf: ReturnType<typeof vi.fn> };
	let downloads: string[];

	beforeEach(() => {
		localStorage.clear();
		service = {
			exportPdf: vi.fn(() => of(new Blob(['%PDF-1.4'], { type: 'application/pdf' }))),
		};
		downloads = [];
		URL.createObjectURL = vi.fn(() => 'blob:test');
		URL.revokeObjectURL = vi.fn();
		vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
			downloads.push(this.download);
		});
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), { provide: RecipeService, useValue: service }],
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	function render(ids: number[] = [1, 2], servings: Record<number, number> | null = null) {
		const fixture = TestBed.createComponent(PdfExportDialog);
		fixture.componentRef.setInput('recipeIds', ids);
		fixture.componentRef.setInput('servings', servings);
		const closed = vi.fn();
		fixture.componentInstance.closed.subscribe(closed);
		fixture.detectChanges();
		return { fixture, closed, root: fixture.nativeElement as HTMLElement };
	}

	function el<T extends HTMLElement>(root: HTMLElement, testId: string): T {
		return root.querySelector(`[data-testid="${testId}"]`) as T;
	}

	function checkbox(root: HTMLElement): HTMLInputElement {
		return el<HTMLInputElement>(root, 'pdf-shopping-toggle');
	}

	it('hakt die Einkaufsliste standardmäßig an', () => {
		const { root } = render();

		expect(checkbox(root).checked).toBe(true);
	});

	it('merkt die Abwahl auf dem Gerät und übernimmt sie beim nächsten Öffnen', () => {
		const first = render();
		checkbox(first.root).checked = false;
		checkbox(first.root).dispatchEvent(new Event('change'));

		expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
		first.fixture.destroy();

		const second = render();
		expect(checkbox(second.root).checked).toBe(false);
	});

	it('fordert das PDF mit der gewählten Option und den Rezepten an', () => {
		const { root } = render([1, 2]);
		checkbox(root).checked = false;
		checkbox(root).dispatchEvent(new Event('change'));

		el<HTMLButtonElement>(root, 'pdf-create').click();

		expect(service.exportPdf).toHaveBeenCalledWith({ recipeIds: [1, 2], includeShoppingList: false });
	});

	it('schickt die aktuelle Portionszahl mit, wenn sie übergeben wird (Detailansicht)', () => {
		const { root } = render([5], { 5: 6 });

		el<HTMLButtonElement>(root, 'pdf-create').click();

		expect(service.exportPdf).toHaveBeenCalledWith({
			recipeIds: [5],
			includeShoppingList: true,
			servings: { 5: 6 },
		});
	});

	it('startet den Download als rezepte.pdf und schließt danach', () => {
		const { root, closed } = render();

		el<HTMLButtonElement>(root, 'pdf-create').click();

		expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
		expect(downloads).toEqual(['rezepte.pdf']);
		expect(closed).toHaveBeenCalledTimes(1);
	});

	it('zeigt die Fehlermeldung des Servers und bleibt offen', () => {
		service.exportPdf.mockReturnValueOnce(
			throwError(
				() =>
					new HttpErrorResponse({
						status: 404,
						error: { status: 404, message: 'Nicht gefunden', fields: {} },
					}),
			),
		);
		const { fixture, root, closed } = render();

		el<HTMLButtonElement>(root, 'pdf-create').click();
		fixture.detectChanges();

		expect(root.querySelector('[role="alert"]')?.textContent).toContain('Nicht gefunden');
		expect(closed).not.toHaveBeenCalled();
		expect(downloads).toEqual([]);
		expect(el<HTMLButtonElement>(root, 'pdf-create').disabled).toBe(false);
	});

	it('ohne ausgewählte Rezepte ist der Erstellen-Knopf deaktiviert', () => {
		const { root } = render([]);

		expect(el<HTMLButtonElement>(root, 'pdf-create').disabled).toBe(true);
	});

	it('Escape schließt den Dialog', () => {
		const { closed } = render();

		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

		expect(closed).toHaveBeenCalledTimes(1);
	});
});
