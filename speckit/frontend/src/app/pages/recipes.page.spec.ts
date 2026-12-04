import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { Category, RecipeFilters, RecipeSummary } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { RecipesPage } from './recipes.page';

function summary(id: number, title: string): RecipeSummary {
	return {
		id,
		title,
		prepMinutes: 20,
		servings: 4,
		categories: [],
		thumbUrl: null,
		creatorName: 'Chef Demo',
		canEdit: true,
	};
}

/** Vereinfachte Suche für den Test: Teilwort im Titel, ohne Groß-/Kleinschreibung. */
function matching(list: readonly RecipeSummary[], filters: RecipeFilters): RecipeSummary[] {
	const q = filters.q.toLowerCase();
	return list.filter((recipe) => recipe.title.toLowerCase().includes(q));
}

describe('Rezeptübersicht (US3)', () => {
	let recipes: RecipeSummary[];
	let categories: Category[];
	let service: {
		searchRecipes: ReturnType<typeof vi.fn>;
		getCategories: ReturnType<typeof vi.fn>;
		bulkDelete: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		localStorage.clear();
		recipes = [summary(1, 'Basilikumpesto'), summary(2, 'Tomatensuppe')];
		categories = [{ id: 10, name: 'Vegetarisch', recipeCount: 2 }];
		service = {
			searchRecipes: vi.fn((filters: RecipeFilters) => of(matching(recipes, filters))),
			getCategories: vi.fn(() => of(categories)),
			bulkDelete: vi.fn((ids: number[]) => {
				recipes = recipes.filter((recipe) => !ids.includes(recipe.id));
				return of({ deleted: ids, skipped: [] });
			}),
		};
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideRouter([{ path: 'rezepte', component: RecipesPage }]),
				{ provide: RecipeService, useValue: service },
			],
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	async function open(): Promise<RouterTestingHarness> {
		const harness = await RouterTestingHarness.create();
		await harness.navigateByUrl('/rezepte', RecipesPage);
		harness.fixture.detectChanges();
		await harness.fixture.whenStable();
		return harness;
	}

	function root(harness: RouterTestingHarness): HTMLElement {
		return harness.fixture.nativeElement as HTMLElement;
	}

	function all(harness: RouterTestingHarness, testId: string): HTMLElement[] {
		return Array.from(root(harness).querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`));
	}

	function one(harness: RouterTestingHarness, testId: string): HTMLElement | null {
		return root(harness).querySelector<HTMLElement>(`[data-testid="${testId}"]`);
	}

	function press(harness: RouterTestingHarness, testId: string): void {
		one(harness, testId)?.click();
		harness.fixture.detectChanges();
	}

	it('zeigt dieselben Rezepte als Kacheln und als Liste (US3 AC1)', async () => {
		const harness = await open();
		expect(all(harness, 'recipe-card').map((el) => el.textContent)).toEqual([
			expect.stringContaining('Basilikumpesto'),
			expect.stringContaining('Tomatensuppe'),
		]);

		press(harness, 'view-list');

		expect(all(harness, 'recipe-card')).toHaveLength(0);
		expect(all(harness, 'recipe-row').map((el) => el.textContent)).toEqual([
			expect.stringContaining('Basilikumpesto'),
			expect.stringContaining('Tomatensuppe'),
		]);

		press(harness, 'view-grid');
		expect(all(harness, 'recipe-card')).toHaveLength(2);
	});

	it('löst die Suche während der Eingabe ohne Taste aus (US3 AC2)', async () => {
		const harness = await open();
		vi.useFakeTimers();
		const input = one(harness, 'search-input') as HTMLInputElement;

		input.value = 'basil';
		input.dispatchEvent(new Event('input'));
		vi.advanceTimersByTime(250);
		harness.fixture.detectChanges();

		expect(service.searchRecipes).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'basil' }));
		expect(all(harness, 'recipe-card').map((el) => el.textContent)).toEqual([
			expect.stringContaining('Basilikumpesto'),
		]);
	});

	it('zeigt „Keine Rezepte gefunden“ und setzt die Filter zurück (US3 AC4)', async () => {
		const harness = await open();
		vi.useFakeTimers();
		const input = one(harness, 'search-input') as HTMLInputElement;
		input.value = 'gibtsnicht';
		input.dispatchEvent(new Event('input'));
		vi.advanceTimersByTime(250);
		harness.fixture.detectChanges();

		expect(root(harness).textContent).toContain('Keine Rezepte gefunden');
		expect(all(harness, 'recipe-card')).toHaveLength(0);

		press(harness, 'reset-filters');

		expect(service.searchRecipes).toHaveBeenLastCalledWith(expect.objectContaining({ q: '', categoryIds: [] }));
		expect(all(harness, 'recipe-card')).toHaveLength(2);
		expect(input.value).toBe('');
	});

	it('Mehrfachauswahl: Löschen erst nach Bestätigung, PDF aktiv, Einkaufsliste noch deaktiviert', async () => {
		const harness = await open();
		const checkbox = all(harness, 'select-recipe')[0] as HTMLInputElement;

		checkbox.click();
		harness.fixture.detectChanges();

		expect(root(harness).textContent).toContain('1 ausgewählt');
		expect((one(harness, 'bulk-pdf') as HTMLButtonElement).disabled).toBe(false);
		expect((one(harness, 'bulk-shopping') as HTMLButtonElement).disabled).toBe(true);

		press(harness, 'bulk-pdf');
		expect(one(harness, 'pdf-dialog')).not.toBeNull();
		press(harness, 'pdf-cancel');
		expect(one(harness, 'pdf-dialog')).toBeNull();

		press(harness, 'bulk-delete');
		expect(one(harness, 'confirm-ok')).not.toBeNull();
		expect(service.bulkDelete).not.toHaveBeenCalled();

		press(harness, 'confirm-ok');

		expect(service.bulkDelete).toHaveBeenCalledWith([1]);
		expect(all(harness, 'recipe-card').map((el) => el.textContent)).toEqual([
			expect.stringContaining('Tomatensuppe'),
		]);
	});
});
