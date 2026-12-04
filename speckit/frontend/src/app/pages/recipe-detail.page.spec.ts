import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { RecipeDetail } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { RecipeDetailPage } from './recipe-detail.page';

function detail(canEdit: boolean): RecipeDetail {
	return {
		id: 5,
		title: 'Spinatlasagne',
		description: 'Mit frischem Spinat',
		prepMinutes: 45,
		servings: 4,
		language: 'de',
		categoryIds: [1],
		categories: [{ id: 1, name: 'Hauptgericht' }],
		ingredients: [
			{ name: 'Mehl', amount: 200, amountMax: null, unit: 'g' },
			{ name: 'Salz', amount: null, amountMax: null, unit: null },
		],
		steps: ['Ofen vorheizen', 'Schichten und backen'],
		version: 2,
		creator: { id: 1, name: 'Chef Demo' },
		images: [],
		canEdit,
		createdAt: '2026-01-01T10:00:00',
		updatedAt: '2026-01-02T10:00:00',
	};
}

describe('Rezept-Detailseite (US2)', () => {
	let service: {
		getRecipe: ReturnType<typeof vi.fn>;
		deleteRecipe: ReturnType<typeof vi.fn>;
		updateRecipe: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		localStorage.clear();
		service = {
			getRecipe: vi.fn(() => of(detail(true))),
			deleteRecipe: vi.fn(() => of(null)),
			updateRecipe: vi.fn(() => of(null)),
		};
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideRouter([{ path: 'rezepte/:id', component: RecipeDetailPage }]),
				{ provide: RecipeService, useValue: service },
			],
		});
	});

	async function open(canEdit: boolean): Promise<RouterTestingHarness> {
		service.getRecipe = vi.fn(() => of(detail(canEdit)));
		const harness = await RouterTestingHarness.create();
		await harness.navigateByUrl('/rezepte/5', RecipeDetailPage);
		harness.fixture.detectChanges();
		await harness.fixture.whenStable();
		return harness;
	}

	function button(harness: RouterTestingHarness, selector: string): HTMLElement | null {
		return harness.fixture.nativeElement.querySelector(selector);
	}

	it('zeigt alle Angaben des Rezepts', async () => {
		const harness = await open(false);
		const text = (harness.fixture.nativeElement as HTMLElement).textContent ?? '';

		expect(text).toContain('Spinatlasagne');
		expect(text).toContain('Mit frischem Spinat');
		expect(text).toContain('200 g Mehl');
		expect(text).toContain('Salz');
		expect(text).toContain('Schichten und backen');
		expect(text).toContain('Hauptgericht');
	});

	it('zeigt Bearbeiten und Löschen ohne canEdit nicht (US2 AC5)', async () => {
		const harness = await open(false);

		expect(button(harness, '[data-testid="edit-link"]')).toBeNull();
		expect(button(harness, '[data-testid="delete-button"]')).toBeNull();
	});

	it('zeigt Bearbeiten und Löschen bei canEdit', async () => {
		const harness = await open(true);

		expect(button(harness, '[data-testid="edit-link"]')).not.toBeNull();
		expect(button(harness, '[data-testid="delete-button"]')).not.toBeNull();
	});

	it('löscht erst nach Bestätigung im Dialog (US2 AC4)', async () => {
		const harness = await open(true);
		// Erst nach dem Öffnen mocken: der Harness navigiert selbst über navigateByUrl
		const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

		button(harness, '[data-testid="delete-button"]')?.click();
		harness.fixture.detectChanges();
		expect(button(harness, '[data-testid="confirm-ok"]')).not.toBeNull();
		expect(service.deleteRecipe).not.toHaveBeenCalled();

		button(harness, '[data-testid="confirm-cancel"]')?.click();
		harness.fixture.detectChanges();
		expect(service.deleteRecipe).not.toHaveBeenCalled();
		expect(button(harness, '[data-testid="confirm-ok"]')).toBeNull();

		button(harness, '[data-testid="delete-button"]')?.click();
		harness.fixture.detectChanges();
		button(harness, '[data-testid="confirm-ok"]')?.click();
		harness.fixture.detectChanges();

		expect(service.deleteRecipe).toHaveBeenCalledWith(5);
		expect(navigate).toHaveBeenCalledWith('/rezepte');
	});

	it('rechnet die Mengen beim Ändern der Portionen um, ohne etwas zu speichern (US4 AC1/AC3)', async () => {
		const harness = await open(false);
		const text = (): string => (harness.fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(text()).toContain('200 g Mehl');

		button(harness, '[data-testid="servings-plus"]')?.click();
		harness.fixture.detectChanges();
		button(harness, '[data-testid="servings-plus"]')?.click();
		harness.fixture.detectChanges();

		expect(text()).toContain('300 g Mehl');
		expect(service.updateRecipe).not.toHaveBeenCalled();
		expect(service.deleteRecipe).not.toHaveBeenCalled();
	});

	it('bietet „Kochen“ mit der gewählten Portionszahl an (US4 AC4)', async () => {
		const harness = await open(false);
		button(harness, '[data-testid="servings-plus"]')?.click();
		harness.fixture.detectChanges();

		const link = button(harness, '[data-testid="cook-link"]') as unknown as HTMLAnchorElement;
		expect(link).not.toBeNull();
		expect(link.getAttribute('href')).toBe('/rezepte/5/kochen?portionen=5');
	});
});
