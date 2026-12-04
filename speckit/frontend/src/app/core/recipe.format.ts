import { RecipeIngredient } from './recipe.models';

/** Menge für die Anzeige: ganze Zahlen ohne Nachkommastellen, sonst bis zu zwei Stellen (Sprache der Oberfläche). */
export function formatNumber(value: number, language: string): string {
	return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value);
}

/**
 * Zutatenzeile wie „200 g Mehl“, „2–3 Stk Zwiebel“ oder „Salz“ (ohne Menge = nach Geschmack).
 * Die Portionsumrechnung kommt mit US4 in scaling.ts; hier steht die gespeicherte Menge.
 */
export function formatIngredient(ingredient: RecipeIngredient, language: string): string {
	if (ingredient.amount === null) {
		return ingredient.name;
	}
	let quantity = formatNumber(ingredient.amount, language);
	if (ingredient.amountMax !== null) {
		quantity += `–${formatNumber(ingredient.amountMax, language)}`;
	}
	if (ingredient.unit) {
		quantity += ` ${ingredient.unit}`;
	}
	return `${quantity} ${ingredient.name}`;
}
