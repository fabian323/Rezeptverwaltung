import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App-Shell', () => {
	beforeEach(async () => {
		localStorage.clear();
		await TestBed.configureTestingModule({
			imports: [App],
			providers: [provideRouter(routes)],
		}).compileComponents();
	});

	it('zeigt die Navigation zunächst auf Deutsch', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		await fixture.whenStable();

		const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(text).toContain('Rezepte');
		expect(text).toContain('Einkaufsliste');
		expect(text).toContain('Nicht angemeldet');
	});

	it('schaltet per Sprachwähler auf Englisch um', async () => {
		const fixture = TestBed.createComponent(App);
		fixture.detectChanges();
		const english = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'))
			.find((button) => button.textContent?.trim() === 'English');
		expect(english).toBeTruthy();

		english?.click();
		fixture.detectChanges();
		await fixture.whenStable();

		const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
		expect(text).toContain('Recipes');
		expect(text).toContain('Shopping list');
	});
});
