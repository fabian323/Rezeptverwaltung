import { formatQuantity } from './scaling';
import { RecipeIngredient } from './recipe.models';

/**
 * Zutatenzeile wie „200 g Mehl“, „2–3 Stk Zwiebel“ oder „Salz“ (ohne Menge = nach Geschmack).
 * Übergeben wird die bereits passend skalierte Zutat (siehe scaling.ts).
 */
export function formatIngredient(ingredient: RecipeIngredient, language: string): string {
	if (ingredient.amount === null) {
		return ingredient.name;
	}
	let quantity = formatQuantity(ingredient.amount, language);
	if (ingredient.amountMax !== null) {
		quantity += `–${formatQuantity(ingredient.amountMax, language)}`;
	}
	if (ingredient.unit) {
		quantity += ` ${ingredient.unit}`;
	}
	return `${quantity} ${ingredient.name}`;
}
