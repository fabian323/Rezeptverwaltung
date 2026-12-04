import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { RecipeDetail, RecipeInput } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { RecipeEditorPage } from './recipe-editor.page';

function detail(overrides: Partial<RecipeDetail> = {}): RecipeDetail {
	return {
		id: 5,
		title: 'Spinatlasagne',
		description: null,
		prepMinutes: 45,
		servings: 4,
		language: 'de',
		categoryIds: [],
		categories: [],
		ingredients: [{ name: 'Mehl', amount: 200, amountMax: null, unit: 'g' }],
		steps: ['Ofen vorheizen'],
		version: 3,
		creator: { id: 1, name: 'Chef Demo' },
		images: [],
		canEdit: true,
		createdAt: '2026-01-01T10:00:00',
		updatedAt: '2026-01-01T10:00:00',
		...overrides,
	};
}

describe('Rezept-Editor (US2)', () => {
	let service: {
		getRecipe: ReturnType<typeof vi.fn>;
		createRecipe: ReturnType<typeof vi.fn>;
		updateRecipe: ReturnType<typeof vi.fn>;
		getCategories: ReturnType<typeof vi.fn>;
		uploadImage: ReturnType<typeof vi.fn>;
		deleteImage: ReturnType<typeof vi.fn>;
		reorderImages: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		localStorage.clear();
		service = {
			getRecipe: vi.fn(() => of(detail())),
			createRecipe: vi.fn(() => of(detail({ id: 7 }))),
			updateRecipe: vi.fn(() => of(detail())),
			getCategories: vi.fn(() => of([])),
			uploadImage: vi.fn(),
			deleteImage: vi.fn(),
			reorderImages: vi.fn(),
		};
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideRouter([
					{ path: 'rezepte/neu', component: RecipeEditorPage },
					{ path: 'rezepte/:id/bearbeiten', component: RecipeEditorPage },
					{ path: 'rezepte/:id', component: RecipeEditorPage },
				]),
				{ provide: RecipeService, useValue: service },
			],
		});
	});

	async function openNew(): Promise<RecipeEditorPage> {
		const harness = await RouterTestingHarness.create();
		const page = await harness.navigateByUrl('/rezepte/neu', RecipeEditorPage);
		harness.fixture.detectChanges();
		return page;
	}

	function element(harness: { fixture: { nativeElement: HTMLElement } }, selector: string): HTMLElement | null {
		return harness.fixture.nativeElement.querySelector(selector);
	}

	it('markiert fehlende Pflichtfelder und sendet nichts (US2 AC1)', async () => {
		const harness = await RouterTestingHarness.create();
		await harness.navigateByUrl('/rezepte/neu', RecipeEditorPage);
		harness.fixture.detectChanges();

		element(harness, '[data-testid="save-button"]')?.click();
		harness.fixture.detectChanges();
		await harness.fixture.whenStable();

		expect(service.createRecipe).not.toHaveBeenCalled();
		expect(service.updateRecipe).not.toHaveBeenCalled();
		expect(element(harness, '[data-testid="title-error"]')?.textContent).toContain('Pflichtfeld');
		expect(element(harness, '[data-testid="prep-error"]')?.textContent).toContain('Pflichtfeld');
		expect(element(harness, '[data-testid="form-message"]')?.textContent).toContain('markierten Felder');
		const title = element(harness, '#recipe-title');
		expect(title?.getAttribute('aria-invalid')).toBe('true');
	});

	it('speichert vollständige Angaben als neues Rezept und öffnet die Detailansicht', async () => {
		const page = await openNew();
		// Erst nach dem Öffnen mocken: der Harness navigiert selbst über navigateByUrl
		const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

		page.form.patchValue({ title: 'Kürbissuppe', prepMinutes: '30', servings: '2' });
		page.ingredients.at(0).patchValue({ name: 'Kürbis', amount: '1,5', unit: 'kg' });
		page.steps.at(0).setValue('Kochen');
		page.submit();

		expect(service.createRecipe).toHaveBeenCalledTimes(1);
		const sent = service.createRecipe.mock.calls[0][0] as RecipeInput;
		expect(sent.title).toBe('Kürbissuppe');
		expect(sent.prepMinutes).toBe(30);
		expect(sent.servings).toBe(2);
		expect(sent.ingredients[0]).toEqual({ name: 'Kürbis', amount: 1.5, amountMax: null, unit: 'kg' });
		expect(sent.steps).toEqual(['Kochen']);
		expect(sent.version).toBe(0);
		expect(navigate).toHaveBeenCalledWith('/rezepte/7');
	});

	it('bearbeitet mit der geladenen Version und meldet einen Konflikt verständlich', async () => {
		service.updateRecipe = vi.fn(() =>
			throwError(() => new HttpErrorResponse({
				status: 409,
				error: { status: 409, message: 'Konflikt: Die Daten wurden inzwischen geändert', fields: {} },
			})),
		);
		const harness = await RouterTestingHarness.create();
		const page = await harness.navigateByUrl('/rezepte/5/bearbeiten', RecipeEditorPage);
		harness.fixture.detectChanges();
		await harness.fixture.whenStable();

		expect(page.form.controls.title.value).toBe('Spinatlasagne');
		page.submit();
		harness.fixture.detectChanges();

		expect(service.updateRecipe).toHaveBeenCalledWith(5, expect.objectContaining({ version: 3 }));
		expect(element(harness, '[data-testid="form-message"]')?.textContent).toContain('geändert');
	});
});
