import { formatIngredient } from './recipe.format';
import { RecipeIngredient } from './recipe.models';
import { formatQuantity, scaleAmount, scaleIngredient } from './scaling';

describe('Portionsrechner (US4, research.md R-08)', () => {
	it('rechnet 200 g Mehl von 4 auf 6 Portionen auf 300 g um (US4 AC1)', () => {
		expect(scaleAmount(200, 4, 6)).toBe(300);
	});

	it('rechnet auch nach unten und oben proportional um', () => {
		expect(scaleAmount(200, 4, 2)).toBe(100);
		expect(scaleAmount(200, 4, 12)).toBe(600);
	});

	it('rundet auf höchstens zwei Nachkommastellen', () => {
		expect(scaleAmount(1, 3, 2)).toBe(0.67);
		expect(scaleAmount(10, 6, 1)).toBe(1.67);
	});

	it('skaliert beide Grenzen eines Bereichs (2–3 bei 2 Portionen auf 4 ergibt 4–6)', () => {
		const zwiebel: RecipeIngredient = { name: 'Zwiebel', amount: 2, amountMax: 3, unit: 'Stk' };

		expect(scaleIngredient(zwiebel, 2, 4)).toEqual({ name: 'Zwiebel', amount: 4, amountMax: 6, unit: 'Stk' });
	});

	it('lässt mengenlose Zutaten wie „Salz nach Geschmack“ unverändert (US4 AC2)', () => {
		const salz: RecipeIngredient = { name: 'Salz', amount: null, amountMax: null, unit: null };

		expect(scaleIngredient(salz, 4, 6)).toEqual(salz);
	});

	it('ändert das gespeicherte Rezept nicht (FR-030, US4 AC3)', () => {
		const mehl: RecipeIngredient = { name: 'Mehl', amount: 200, amountMax: null, unit: 'g' };

		scaleIngredient(mehl, 4, 6);

		expect(mehl.amount).toBe(200);
	});

	it('zeigt kleine Werte als Bruchzeichen', () => {
		expect(formatQuantity(0.5, 'de')).toBe('½');
		expect(formatQuantity(0.25, 'de')).toBe('¼');
		expect(formatQuantity(0.75, 'de')).toBe('¾');
		expect(formatQuantity(0.33, 'de')).toBe('⅓');
		expect(formatQuantity(0.67, 'de')).toBe('⅔');
	});

	it('zeigt andere Werte mit Dezimaltrennzeichen der Sprache', () => {
		expect(formatQuantity(1.5, 'de')).toBe('1,5');
		expect(formatQuantity(1.5, 'en')).toBe('1.5');
		expect(formatQuantity(0.1, 'de')).toBe('0,1');
	});

	it('formatiert Zutatenzeilen mit der umgerechneten Menge', () => {
		const mehl: RecipeIngredient = { name: 'Mehl', amount: 200, amountMax: null, unit: 'g' };
		const zwiebel: RecipeIngredient = { name: 'Zwiebel', amount: 1, amountMax: null, unit: 'Stk' };

		expect(formatIngredient(scaleIngredient(mehl, 4, 6), 'de')).toBe('300 g Mehl');
		expect(formatIngredient(scaleIngredient(zwiebel, 2, 1), 'de')).toBe('½ Stk Zwiebel');
	});
});
