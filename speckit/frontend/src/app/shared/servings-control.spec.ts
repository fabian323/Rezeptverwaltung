import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ServingsControl } from './servings-control';

@Component({
	imports: [ServingsControl],
	template: `<app-servings-control [value]="value()" (valueChange)="onChange($event)" />`,
})
class Host {
	readonly value = signal(4);
	readonly changes: number[] = [];

	onChange(next: number): void {
		this.value.set(next);
		this.changes.push(next);
	}
}

describe('Portionsregler (US4, FR-030)', () => {
	function render(): { host: Host; root: HTMLElement; detect: () => void } {
		const fixture = TestBed.createComponent(Host);
		fixture.detectChanges();
		return {
			host: fixture.componentInstance,
			root: fixture.nativeElement as HTMLElement,
			detect: () => fixture.detectChanges(),
		};
	}

	function button(root: HTMLElement, testId: string): HTMLButtonElement {
		return root.querySelector(`[data-testid="${testId}"]`) as HTMLButtonElement;
	}

	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({ imports: [Host] });
	});

	it('erhöht und verringert die Portionszahl über die Knöpfe (4 → 6)', () => {
		const { host, root, detect } = render();

		button(root, 'servings-plus').click();
		detect();
		button(root, 'servings-plus').click();
		detect();

		expect(host.changes).toEqual([5, 6]);
		expect((root.querySelector('[data-testid="servings-input"]') as HTMLInputElement).value).toBe('6');

		button(root, 'servings-minus').click();
		detect();
		expect(host.changes).toEqual([5, 6, 5]);
	});

	it('begrenzt die Portionszahl auf 1 bis 99', () => {
		const fixture = TestBed.createComponent(Host);
		fixture.componentInstance.value.set(1);
		fixture.detectChanges();
		expect(button(fixture.nativeElement, 'servings-minus').disabled).toBe(true);

		fixture.componentInstance.value.set(99);
		fixture.detectChanges();
		expect(button(fixture.nativeElement, 'servings-plus').disabled).toBe(true);
	});

	it('übernimmt eine gültige Eingabe und meldet ungültige, ohne zu speichern oder umzurechnen', () => {
		const { host, root, detect } = render();
		const input = root.querySelector('[data-testid="servings-input"]') as HTMLInputElement;

		input.value = '0';
		input.dispatchEvent(new Event('change'));
		detect();
		expect(host.changes).toEqual([]);
		expect(root.querySelector('[role="alert"]')?.textContent).toContain('99');

		input.value = '6';
		input.dispatchEvent(new Event('change'));
		detect();
		expect(host.changes).toEqual([6]);
		expect(root.querySelector('[role="alert"]')).toBeNull();
	});
});
