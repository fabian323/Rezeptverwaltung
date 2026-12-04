import { Component, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../core/i18n.service';
import { MAX_SERVINGS, MIN_SERVINGS } from '../core/scaling';

/**
 * Portionsregler (US4, FR-030): Knöpfe und Eingabe für 1 bis 99 Portionen. Der Regler meldet nur die
 * gewählte Zahl; das Umrechnen übernimmt die Seite, gespeichert wird nichts.
 */
@Component({
	selector: 'app-servings-control',
	template: `
		<div class="servings" role="group" aria-labelledby="servings-label">
			<span id="servings-label" class="label">{{ i18n.t('recipe.servings') }}</span>
			<button type="button" data-testid="servings-minus" [disabled]="value() <= MIN"
				[attr.aria-label]="i18n.t('servings.decrease')" (click)="step(-1)">−</button>
			<input type="number" data-testid="servings-input" [min]="MIN" [max]="MAX" step="1"
				[value]="value()" [attr.aria-label]="i18n.t('recipe.servings')"
				(change)="onInput($event)" (blur)="onBlur($event)" />
			<button type="button" data-testid="servings-plus" [disabled]="value() >= MAX"
				[attr.aria-label]="i18n.t('servings.increase')" (click)="step(1)">+</button>
		</div>
		@if (invalid()) {
			<p class="error" role="alert">{{ i18n.t('servings.range') }}</p>
		}
	`,
	styles: `
		.servings {
			display: inline-flex;
			align-items: center;
			gap: 8px;
			flex-wrap: wrap;
		}
		.label {
			font-weight: 600;
		}
		button {
			min-width: var(--touch-target);
			min-height: var(--touch-target);
			font-size: 1.2rem;
		}
		input {
			width: 5em;
			text-align: center;
		}
		.error {
			margin: 6px 0 0;
			color: var(--color-danger);
		}
	`,
})
export class ServingsControl {
	readonly i18n = inject(I18nService);
	readonly MIN = MIN_SERVINGS;
	readonly MAX = MAX_SERVINGS;

	readonly value = input.required<number>();
	readonly valueChange = output<number>();
	readonly invalid = signal(false);

	step(delta: number): void {
		const next = this.value() + delta;
		if (next < MIN_SERVINGS || next > MAX_SERVINGS) {
			return;
		}
		this.invalid.set(false);
		this.valueChange.emit(next);
	}

	onInput(event: Event): void {
		const raw = (event.target as HTMLInputElement).value.trim();
		const number = Number(raw);
		if (raw === '' || !Number.isInteger(number) || number < MIN_SERVINGS || number > MAX_SERVINGS) {
			this.invalid.set(true);
			return;
		}
		this.invalid.set(false);
		this.valueChange.emit(number);
	}

	onBlur(event: Event): void {
		(event.target as HTMLInputElement).value = String(this.value());
		this.invalid.set(false);
	}
}
