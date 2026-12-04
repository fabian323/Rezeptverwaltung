import { RecipeIngredient } from './recipe.models';

/** Grenzen der Portionszahl (data-model.md, recipe.servings). */
export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 99;

const FRACTIONS: readonly { value: number; glyph: string }[] = [
	{ value: 1 / 2, glyph: '½' },
	{ value: 1 / 4, glyph: '¼' },
	{ value: 3 / 4, glyph: '¾' },
	{ value: 1 / 3, glyph: '⅓' },
	{ value: 2 / 3, glyph: '⅔' },
];
const FRACTION_TOLERANCE = 0.005;

/**
 * Portionsrechner (FR-030, research.md R-08): neue Menge = Menge × neu / original, auf höchstens
 * zwei Nachkommastellen gerundet. Das gespeicherte Rezept wird nie verändert.
 */
export function scaleAmount(amount: number, original: number, target: number): number {
	if (original <= 0) {
		return amount;
	}
	return Math.round(((amount * target) / original) * 100) / 100;
}

/**
 * Zutat für eine andere Portionszahl. Bereiche („2–3“) werden an beiden Grenzen skaliert; Zutaten ohne
 * Menge („Salz nach Geschmack“) bleiben unverändert.
 */
export function scaleIngredient(ingredient: RecipeIngredient, original: number, target: number): RecipeIngredient {
	if (ingredient.amount === null) {
		return ingredient;
	}
	return {
		...ingredient,
		amount: scaleAmount(ingredient.amount, original, target),
		amountMax: ingredient.amountMax === null ? null : scaleAmount(ingredient.amountMax, original, target),
	};
}

/** Menge für die Anzeige: kleine Werte als Bruchzeichen (½ ¼ ¾ ⅓ ⅔), sonst Zahl in der Sprache der Oberfläche. */
export function formatQuantity(value: number, language: string): string {
	if (value > 0 && value < 1) {
		const fraction = FRACTIONS.find((candidate) => Math.abs(value - candidate.value) < FRACTION_TOLERANCE);
		if (fraction) {
			return fraction.glyph;
		}
	}
	return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value);
}
