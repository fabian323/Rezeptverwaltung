import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { RecipeDetail } from '../core/recipe.models';
import { RecipeService } from '../core/recipe.service';
import { CookPage } from './cook.page';

function detail(): RecipeDetail {
	return {
		id: 5,
		title: 'Spinatlasagne',
		description: null,
		prepMinutes: 45,
		servings: 4,
		language: 'de',
		categoryIds: [],
		categories: [],
		ingredients: [
			{ name: 'Mehl', amount: 200, amountMax: null, unit: 'g' },
			{ name: 'Salz', amount: null, amountMax: null, unit: null },
		],
		steps: ['Ofen vorheizen', 'Schichten und backen'],
		version: 2,
		creator: { id: 1, name: 'Chef Demo' },
		images: [],
		canEdit: true,
		createdAt: '2026-01-01T10:00:00',
		updatedAt: '2026-01-02T10:00:00',
	};
}

interface FakeSentinel {
	released: boolean;
	release: ReturnType<typeof vi.fn>;
}

/** Nachgebaute Wake-Lock-API: jede Anforderung liefert einen eigenen Sentinel. */
function fakeWakeLock(): { api: { request: ReturnType<typeof vi.fn> }; sentinels: FakeSentinel[] } {
	const sentinels: FakeSentinel[] = [];
	const api = {
		request: vi.fn(async () => {
			const sentinel: FakeSentinel = { released: false, release: vi.fn() };
			sentinel.release.mockImplementation(async () => {
				sentinel.released = true;
			});
			sentinels.push(sentinel);
			return sentinel;
		}),
	};
	return { api, sentinels };
}

describe('Kochansicht (US4 AC4)', () => {
	let service: { getRecipe: ReturnType<typeof vi.fn> };

	beforeEach(() => {
		localStorage.clear();
		service = { getRecipe: vi.fn(() => of(detail())) };
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideRouter([{ path: 'rezepte/:id/kochen', component: CookPage }]),
				{ provide: RecipeService, useValue: service },
			],
		});
	});

	afterEach(() => {
		Reflect.deleteProperty(navigator, 'wakeLock');
		Reflect.deleteProperty(document, 'visibilityState');
	});

	async function cook(url: string): Promise<RouterTestingHarness> {
		const harness = await RouterTestingHarness.create();
		await harness.navigateByUrl(url, CookPage);
		harness.fixture.detectChanges();
		await harness.fixture.whenStable();
		return harness;
	}

	function text(harness: RouterTestingHarness): string {
		return (harness.fixture.nativeElement as HTMLElement).textContent ?? '';
	}

	function button(harness: RouterTestingHarness, testId: string): HTMLButtonElement {
		return (harness.fixture.nativeElement as HTMLElement).querySelector(
			`[data-testid="${testId}"]`,
		) as HTMLButtonElement;
	}

	function press(harness: RouterTestingHarness, testId: string): void {
		button(harness, testId).click();
		harness.fixture.detectChanges();
	}

	it('übernimmt die Portionszahl aus der Adresse und zeigt die skalierten Zutaten', async () => {
		const harness = await cook('/rezepte/5/kochen?portionen=6');

		expect(text(harness)).toContain('300 g Mehl');
		expect(text(harness)).toContain('Salz');
	});

	it('fällt bei einer ungültigen Portionszahl auf die Portionen des Rezepts zurück', async () => {
		const harness = await cook('/rezepte/5/kochen?portionen=0');

		expect(text(harness)).toContain('200 g Mehl');
	});

	it('zeigt erst die Zutaten, danach je einen Schritt mit Weiter und Zurück', async () => {
		const harness = await cook('/rezepte/5/kochen?portionen=4');
		expect(text(harness)).not.toContain('Ofen vorheizen');

		press(harness, 'cook-next');
		expect(text(harness)).toContain('Ofen vorheizen');
		expect(text(harness)).not.toContain('Schichten und backen');
		expect(text(harness)).toContain('Schritt 1 von 2');

		press(harness, 'cook-next');
		expect(text(harness)).toContain('Schichten und backen');
		expect(button(harness, 'cook-next').disabled).toBe(true);

		press(harness, 'cook-prev');
		expect(text(harness)).toContain('Ofen vorheizen');
	});

	it('fordert den Bildschirm-Wake-Lock an und gibt ihn beim Verlassen frei', async () => {
		const wakeLock = fakeWakeLock();
		Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: wakeLock.api });

		const harness = await cook('/rezepte/5/kochen?portionen=4');

		expect(wakeLock.api.request).toHaveBeenCalledWith('screen');
		harness.fixture.destroy();
		expect(wakeLock.sentinels[0].release).toHaveBeenCalled();
	});

	it('fordert den Wake-Lock nach der Rückkehr in die App erneut an', async () => {
		const wakeLock = fakeWakeLock();
		Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: wakeLock.api });
		await cook('/rezepte/5/kochen?portionen=4');
		// das System hat den Bildschirm-Sperrschutz beim Wechsel in den Hintergrund aufgehoben
		wakeLock.sentinels[0].released = true;

		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
		document.dispatchEvent(new Event('visibilitychange'));
		await Promise.resolve();

		expect(wakeLock.api.request).toHaveBeenCalledTimes(2);
	});

	it('läuft ohne Wake-Lock-Unterstützung fehlerfrei', async () => {
		Reflect.deleteProperty(navigator, 'wakeLock');

		const harness = await cook('/rezepte/5/kochen?portionen=4');

		expect(text(harness)).toContain('Mehl');
		expect(() => harness.fixture.destroy()).not.toThrow();
	});
});
