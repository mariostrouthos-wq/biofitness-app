// Food table for the meal planner. Values are per 100 g of the food as eaten (cooked where it says so),
// taken from USDA FoodData Central (SR Legacy / Foundation Foods) and rounded.
// Greek names live in src/lib/i18n/el-nutrition.ts (key = the English name).

export type Role = "protein" | "carb" | "fat" | "veg" | "fruit";
export type MealKind = "b" | "m" | "s"; // breakfast, main meal, snack
export type Flag = "meat" | "fish" | "shellfish" | "dairy" | "egg" | "gluten" | "nuts" | "peanut" | "soy" | "sesame";

export type Food = {
  id: string;
  name: string;
  kcal: number; p: number; c: number; f: number; fib: number;
  role: Role;
  meals: MealKind[];
  flags: Flag[];
  cost: 1 | 2 | 3;
  /** Smallest and largest sensible amount in one meal (g). */
  min: number; max: number;
  /** Rounding step (g); eggs go in whole eggs. */
  step?: number;
  /** Shopping list: raw weight = eaten weight × raw (cooked rice ≈ 1/2.8 of the raw weight...). */
  raw?: number;
  unit?: { g: number; name: string };
};

const F = (
  id: string, name: string, kcal: number, p: number, c: number, f: number, fib: number,
  role: Role, meals: MealKind[], flags: Flag[], cost: 1 | 2 | 3, min: number, max: number, extra: Partial<Food> = {},
): Food => ({ id, name, kcal, p, c, f, fib, role, meals, flags, cost, min, max, ...extra });

export const FOODS: Food[] = [
  // ---- Protein
  F("chicken", "Chicken breast, grilled", 165, 31, 0, 3.6, 0, "protein", ["m"], ["meat"], 2, 80, 250, { raw: 1.33 }),
  F("turkey", "Turkey breast, roasted", 147, 30, 0, 2.1, 0, "protein", ["m"], ["meat"], 2, 80, 250, { raw: 1.33 }),
  F("beef", "Lean beef mince (5% fat), cooked", 170, 26, 0, 7, 0, "protein", ["m"], ["meat"], 2, 80, 220, { raw: 1.3 }),
  F("pork", "Pork loin, lean, roasted", 170, 27, 0, 6, 0, "protein", ["m"], ["meat"], 2, 80, 220, { raw: 1.33 }),
  F("salmon", "Salmon, baked", 206, 22, 0, 12, 0, "protein", ["m"], ["fish"], 3, 80, 220, { raw: 1.25 }),
  F("bream", "Sea bream / sea bass, baked", 124, 24, 0, 2.6, 0, "protein", ["m"], ["fish"], 3, 100, 250, { raw: 1.25 }),
  F("cod", "Cod, baked", 105, 23, 0, 0.9, 0, "protein", ["m"], ["fish"], 2, 100, 250, { raw: 1.25 }),
  F("tuna", "Tuna in water, drained", 116, 26, 0, 1, 0, "protein", ["m", "s"], ["fish"], 1, 60, 200),
  F("shrimp", "Shrimp, cooked", 99, 24, 0.2, 0.3, 0, "protein", ["m"], ["shellfish"], 3, 80, 250, { raw: 1.2 }),
  F("eggs", "Eggs, boiled", 155, 12.6, 1.1, 10.6, 0, "protein", ["b", "s"], ["egg"], 1, 50, 200, { step: 50, unit: { g: 50, name: "egg" } }),
  F("whites", "Egg whites", 52, 11, 0.7, 0.2, 0, "protein", ["b"], ["egg"], 1, 60, 300),
  F("yog0", "Greek yogurt 0%", 59, 10.2, 3.6, 0.4, 0, "protein", ["b", "s"], ["dairy"], 1, 100, 400),
  F("yog2", "Greek yogurt 2%", 73, 9.9, 3.9, 2, 0, "protein", ["b", "s"], ["dairy"], 1, 100, 400),
  F("cottage", "Cottage cheese, low fat", 81, 10.5, 4.8, 2.3, 0, "protein", ["b", "s"], ["dairy"], 1, 100, 300),
  F("whey", "Whey protein powder", 400, 80, 8, 6, 0, "protein", ["b", "s"], ["dairy"], 2, 20, 50, { step: 5 }),
  F("pea", "Pea protein powder", 380, 80, 3, 6, 1, "protein", ["b", "s"], [], 2, 20, 50, { step: 5 }),
  F("tofu", "Tofu, firm", 144, 17.3, 2.8, 8.7, 2.3, "protein", ["b", "m"], ["soy"], 2, 100, 300),
  F("tvp", "Soy mince (TVP), rehydrated", 110, 17, 10, 0.4, 6, "protein", ["m"], ["soy"], 1, 80, 300, { raw: 0.33 }),
  F("lentils", "Lentils, boiled", 116, 9, 20, 0.4, 7.9, "protein", ["m"], [], 1, 150, 400, { raw: 0.4 }),
  F("chickpeas", "Chickpeas, boiled", 164, 8.9, 27.4, 2.6, 7.6, "protein", ["m"], [], 1, 120, 350, { raw: 0.4 }),
  F("beans", "White beans, boiled", 139, 9.7, 25, 0.4, 6.3, "protein", ["m"], [], 1, 150, 400, { raw: 0.4 }),
  F("halloumi", "Halloumi, grilled", 321, 21, 2, 25, 0, "protein", ["b", "m"], ["dairy"], 2, 30, 100),
  F("feta", "Feta cheese", 264, 14, 4, 21, 0, "fat", ["b", "m"], ["dairy"], 2, 20, 60),
  // ---- Carbohydrate
  F("rice", "White rice, cooked", 130, 2.7, 28, 0.3, 0.4, "carb", ["m"], [], 1, 60, 500, { raw: 0.36 }),
  F("brownrice", "Brown rice, cooked", 123, 2.7, 25.6, 1, 1.6, "carb", ["m"], [], 1, 60, 500, { raw: 0.36 }),
  F("pasta", "Pasta, cooked", 158, 5.8, 31, 0.9, 1.8, "carb", ["m"], ["gluten"], 1, 60, 500, { raw: 0.44 }),
  F("wwpasta", "Wholewheat pasta, cooked", 149, 6, 30, 1.7, 3.9, "carb", ["m"], ["gluten"], 1, 60, 500, { raw: 0.44 }),
  F("potato", "Potatoes, boiled", 87, 1.9, 20, 0.1, 1.8, "carb", ["m"], [], 1, 100, 600),
  F("sweetpotato", "Sweet potato, baked", 90, 2, 20.7, 0.2, 3.3, "carb", ["m"], [], 2, 100, 500),
  F("bulgur", "Bulgur (pourgouri), cooked", 83, 3.1, 18.6, 0.2, 4.5, "carb", ["m"], ["gluten"], 1, 80, 450, { raw: 0.37 }),
  F("quinoa", "Quinoa, cooked", 120, 4.4, 21.3, 1.9, 2.8, "carb", ["m"], [], 3, 80, 400, { raw: 0.37 }),
  F("couscous", "Couscous, cooked", 112, 3.8, 23, 0.2, 1.4, "carb", ["m"], ["gluten"], 1, 80, 400, { raw: 0.42 }),
  F("pitta", "Wholemeal pitta bread", 266, 9.8, 55, 2.6, 7.4, "carb", ["m"], ["gluten"], 1, 30, 180, { unit: { g: 60, name: "pitta" } }),
  F("oats", "Rolled oats (dry)", 389, 16.9, 66, 6.9, 10.6, "carb", ["b", "s"], ["gluten"], 1, 20, 150, { step: 5 }),
  F("bread", "Wholemeal bread", 247, 13, 41, 3.4, 7, "carb", ["b", "s"], ["gluten"], 1, 25, 150, { unit: { g: 35, name: "slice" } }),
  F("ricecakes", "Rice cakes", 387, 8, 81, 2.8, 4, "carb", ["s"], [], 1, 10, 60, { unit: { g: 9, name: "cake" } }),
  // ---- Fruit
  F("banana", "Banana", 89, 1.1, 22.8, 0.3, 2.6, "fruit", ["b", "s"], [], 1, 60, 250),
  F("apple", "Apple", 52, 0.3, 13.8, 0.2, 2.4, "fruit", ["b", "s"], [], 1, 100, 300),
  F("orange", "Orange", 47, 0.9, 11.8, 0.1, 2.4, "fruit", ["b", "s"], [], 1, 100, 300),
  F("berries", "Strawberries", 32, 0.7, 7.7, 0.3, 2, "fruit", ["b", "s"], [], 2, 100, 300),
  F("grapes", "Grapes", 69, 0.7, 18, 0.2, 0.9, "fruit", ["b", "s"], [], 1, 80, 250),
  F("dates", "Dates, dried", 277, 1.8, 75, 0.2, 6.7, "fruit", ["s"], [], 2, 15, 80),
  F("honey", "Honey", 304, 0.3, 82, 0, 0.2, "fruit", ["b"], [], 1, 5, 30, { step: 5 }),
  // ---- Fat
  F("oil", "Olive oil", 884, 0, 0, 100, 0, "fat", ["m"], [], 2, 0, 30, { step: 5 }),
  F("almonds", "Almonds", 579, 21, 21.6, 49.9, 12.5, "fat", ["b", "s"], ["nuts"], 2, 10, 50, { step: 5 }),
  F("walnuts", "Walnuts", 654, 15.2, 13.7, 65, 6.7, "fat", ["b", "s"], ["nuts"], 2, 10, 40, { step: 5 }),
  F("pb", "Peanut butter", 588, 25, 20, 50, 6, "fat", ["b", "s"], ["peanut"], 1, 10, 40, { step: 5 }),
  F("tahini", "Tahini", 595, 17, 21, 54, 9.3, "fat", ["b", "m", "s"], ["sesame"], 1, 10, 40, { step: 5 }),
  F("avocado", "Avocado", 160, 2, 8.5, 14.7, 6.7, "fat", ["b", "m"], [], 2, 30, 150),
  F("olives", "Olives", 115, 0.8, 6.3, 10.7, 3.2, "fat", ["m"], [], 1, 15, 80),
  // ---- Vegetables (a fixed side with main meals)
  F("salad", "Greek salad vegetables (tomato, cucumber, lettuce)", 18, 0.9, 3.6, 0.2, 1.2, "veg", ["m"], [], 1, 150, 250),
  F("broccoli", "Broccoli, steamed", 35, 2.4, 7.2, 0.4, 3.3, "veg", ["m"], [], 1, 150, 250),
  F("greenbeans", "Green beans, cooked", 35, 1.9, 7.9, 0.1, 3.2, "veg", ["m"], [], 1, 150, 250),
  F("spinach", "Spinach, cooked", 23, 3, 3.8, 0.3, 2.4, "veg", ["m"], [], 1, 150, 250),
  F("courgette", "Courgette, cooked", 17, 1.2, 3.1, 0.3, 1, "veg", ["m"], [], 1, 150, 250),
  F("peppers", "Peppers & tomatoes, roasted", 31, 1, 6, 0.3, 2.1, "veg", ["m"], [], 1, 150, 250),
];

export const FOOD = Object.fromEntries(FOODS.map((f) => [f.id, f])) as Record<string, Food>;

export const ALLERGENS: Flag[] = ["gluten", "dairy", "egg", "nuts", "peanut", "fish", "shellfish", "soy", "sesame"];
