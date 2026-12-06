// Food table for the nutrition engine. Values per 100 g of the food as eaten (cooked where it says so).
// Source of the numbers: USDA FoodData Central (SR Legacy / Foundation Foods), cross-checked with UK CoFID
// (McCance & Widdowson's Composition of Foods Integrated Dataset). Halloumi, Kalamata olives and the other Cypriot/Greek items
// follow the closest FDC entry and the label values of common brands sold in Cyprus.
// Pure data: no imports from the app, so the same file works in Anatomy 3D.

export type L = { el: string; en: string };

/** What a food does in a meal: P protein, C starch/carbs, F fat, V vegetables, R fruit, M milk/drink. */
export type Role = "P" | "C" | "F" | "V" | "R" | "M";
/** Meals a food suits: b breakfast, m lunch/dinner, s snack. */
export type Slot = "b" | "m" | "s";
/** Reasons to leave a food out (diets and allergies). */
export type Tag =
  | "meat" | "poultry" | "pork" | "fish" | "shellfish" | "egg" | "dairy" | "lactose" | "gluten" | "nuts" | "peanut" | "soy" | "sesame" | "honey" | "highgi"
  /** Substitutes (tofu, soya/oat drinks, plant protein, lactose-free milk): used only by plant-based diets or when dairy/lactose is avoided. */
  | "plant";

export type Food = {
  id: string;
  name: L;
  /** kcal, protein, carbs, fat, fibre (g) per 100 g */
  k: number; p: number; c: number; f: number; fb: number;
  role: Role;
  slots: Slot[];
  tags: Tag[];
  /** A household unit (egg, slice, scoop…) for the amounts shown. */
  unit?: { g: number; one: L; many: L; whole?: boolean };
  /** Portion limits in grams. */
  min?: number; max?: number;
  /** FoodData Central id, for the record. */
  fdc?: number;
  /** Shopping-list group. */
  shop: "meat" | "fish" | "dairy" | "eggs" | "grains" | "legumes" | "veg" | "fruit" | "fats" | "other";
};

const u = (g: number, oneEl: string, manyEl: string, oneEn: string, manyEn: string, whole = true) =>
  ({ g, one: { el: oneEl, en: oneEn }, many: { el: manyEl, en: manyEn }, whole });

export const FOODS: Food[] = [
  // ── Protein ────────────────────────────────────────────────
  { id: "chicken", name: { el: "Στήθος κοτόπουλου ψητό", en: "Chicken breast, grilled" }, k: 165, p: 31, c: 0, f: 3.6, fb: 0, role: "P", slots: ["m"], tags: ["meat", "poultry"], min: 80, max: 250, fdc: 171477, shop: "meat" },
  { id: "turkey", name: { el: "Στήθος γαλοπούλας ψητό", en: "Turkey breast, roasted" }, k: 147, p: 30, c: 0, f: 2.1, fb: 0, role: "P", slots: ["m"], tags: ["meat", "poultry"], min: 80, max: 250, fdc: 171479, shop: "meat" },
  { id: "beef", name: { el: "Μοσχάρι άπαχο ψητό", en: "Lean beef, cooked" }, k: 200, p: 29, c: 0, f: 9, fb: 0, role: "P", slots: ["m"], tags: ["meat"], min: 80, max: 220, fdc: 174032, shop: "meat" },
  { id: "mince", name: { el: "Κιμάς μοσχαρίσιος άπαχος (5%) μαγειρεμένος", en: "Lean beef mince (5% fat), cooked" }, k: 185, p: 27, c: 0, f: 8.5, fb: 0, role: "P", slots: ["m"], tags: ["meat"], min: 80, max: 220, fdc: 174036, shop: "meat" },
  { id: "pork", name: { el: "Χοιρινό φιλέτο ψητό", en: "Pork tenderloin, roasted" }, k: 143, p: 26, c: 0, f: 3.5, fb: 0, role: "P", slots: ["m"], tags: ["meat", "pork"], min: 80, max: 230, fdc: 168249, shop: "meat" },
  { id: "salmon", name: { el: "Σολομός ψητός", en: "Salmon, baked" }, k: 206, p: 22, c: 0, f: 12, fb: 0, role: "P", slots: ["m"], tags: ["fish"], min: 80, max: 200, fdc: 175168, shop: "fish" },
  { id: "whitefish", name: { el: "Τσιπούρα ή λαβράκι ψητό", en: "Sea bream or sea bass, grilled" }, k: 130, p: 24, c: 0, f: 3.5, fb: 0, role: "P", slots: ["m"], tags: ["fish"], min: 100, max: 260, fdc: 175180, shop: "fish" },
  { id: "tuna", name: { el: "Τόνος σε νερό (στραγγισμένος)", en: "Tuna in water, drained" }, k: 116, p: 26, c: 0, f: 0.8, fb: 0, role: "P", slots: ["m", "s"], tags: ["fish"], min: 60, max: 200, fdc: 171986, shop: "fish" },
  { id: "shrimp", name: { el: "Γαρίδες βραστές", en: "Prawns, cooked" }, k: 99, p: 24, c: 0.2, f: 0.3, fb: 0, role: "P", slots: ["m"], tags: ["shellfish"], min: 100, max: 260, shop: "fish" },
  { id: "octopus", name: { el: "Χταπόδι βραστό", en: "Octopus, cooked" }, k: 164, p: 30, c: 4.4, f: 2.1, fb: 0, role: "P", slots: ["m"], tags: ["shellfish"], min: 100, max: 250, fdc: 174220, shop: "fish" },
  { id: "eggs", name: { el: "Αυγά", en: "Eggs" }, k: 143, p: 12.6, c: 0.7, f: 9.5, fb: 0, role: "P", slots: ["b", "m", "s"], tags: ["egg"], unit: u(55, "αυγό", "αυγά", "egg", "eggs"), min: 55, max: 220, fdc: 171287, shop: "eggs" },
  { id: "whites", name: { el: "Ασπράδια αυγού", en: "Egg whites" }, k: 52, p: 10.9, c: 0.7, f: 0.2, fb: 0, role: "P", slots: ["b"], tags: ["egg"], unit: u(33, "ασπράδι", "ασπράδια", "egg white", "egg whites"), min: 66, max: 200, fdc: 172183, shop: "eggs" },
  { id: "yogurt", name: { el: "Γιαούρτι στραγγιστό 2%", en: "Greek yoghurt, 2% fat" }, k: 73, p: 10, c: 3.9, f: 2, fb: 0, role: "P", slots: ["b", "s"], tags: ["dairy", "lactose"], min: 100, max: 350, fdc: 170894, shop: "dairy" },
  { id: "yogurt0", name: { el: "Γιαούρτι στραγγιστό 0%", en: "Greek yoghurt, fat-free" }, k: 59, p: 10.2, c: 3.6, f: 0.4, fb: 0, role: "P", slots: ["b", "s"], tags: ["dairy", "lactose"], min: 100, max: 350, fdc: 170903, shop: "dairy" },
  { id: "cottage", name: { el: "Τυρί cottage light", en: "Cottage cheese, low-fat" }, k: 84, p: 11, c: 4.3, f: 2.3, fb: 0, role: "P", slots: ["b", "s"], tags: ["dairy", "lactose"], min: 100, max: 300, fdc: 173417, shop: "dairy" },
  { id: "halloumi", name: { el: "Χαλλούμι light ψητό", en: "Halloumi, light, grilled" }, k: 250, p: 24, c: 2, f: 16, fb: 0, role: "P", slots: ["b", "m"], tags: ["dairy"], min: 40, max: 100, shop: "dairy" },
  { id: "whey", name: { el: "Πρωτεΐνη ορού γάλακτος (whey)", en: "Whey protein powder" }, k: 390, p: 78, c: 8, f: 6, fb: 0, role: "P", slots: ["b", "s"], tags: ["dairy"], unit: u(30, "δοσομετρητής", "δοσομετρητές", "scoop", "scoops", false), min: 15, max: 45, fdc: 173180, shop: "other" },
  { id: "pea", name: { el: "Φυτική πρωτεΐνη (μπιζέλι)", en: "Pea protein powder" }, k: 380, p: 75, c: 7, f: 7, fb: 1, role: "P", slots: ["b", "s"], tags: ["plant"], unit: u(30, "δοσομετρητής", "δοσομετρητές", "scoop", "scoops", false), min: 15, max: 45, shop: "other" },
  { id: "tofu", name: { el: "Τόφου σφιχτό", en: "Firm tofu" }, k: 144, p: 17.3, c: 2.8, f: 8.7, fb: 2.3, role: "P", slots: ["b", "m"], tags: ["soy", "plant"], min: 100, max: 300, fdc: 172475, shop: "other" },
  { id: "soyyog", name: { el: "Γιαούρτι σόγιας υψηλής πρωτεΐνης", en: "High-protein soya yoghurt" }, k: 75, p: 7, c: 3, f: 3.5, fb: 1, role: "P", slots: ["b", "s"], tags: ["soy", "plant"], min: 150, max: 400, shop: "other" },
  { id: "lentils", name: { el: "Φακές βραστές", en: "Lentils, boiled" }, k: 116, p: 9, c: 20, f: 0.4, fb: 7.9, role: "P", slots: ["m"], tags: [], min: 150, max: 400, fdc: 172421, shop: "legumes" },
  { id: "chickpeas", name: { el: "Ρεβίθια βραστά", en: "Chickpeas, boiled" }, k: 164, p: 8.9, c: 27.4, f: 2.6, fb: 7.6, role: "P", slots: ["m"], tags: [], min: 150, max: 350, fdc: 173757, shop: "legumes" },
  { id: "beans", name: { el: "Φασόλια βραστά", en: "White beans, boiled" }, k: 127, p: 8.7, c: 22.8, f: 0.5, fb: 6.4, role: "P", slots: ["m"], tags: [], min: 150, max: 400, fdc: 175201, shop: "legumes" },

  // ── Starch / carbs ─────────────────────────────────────────
  { id: "oats", name: { el: "Νιφάδες βρώμης", en: "Rolled oats" }, k: 379, p: 13.2, c: 67.7, f: 6.5, fb: 10.1, role: "C", slots: ["b", "s"], tags: ["gluten"], min: 20, max: 120, fdc: 173904, shop: "grains" },
  { id: "bread", name: { el: "Ψωμί ολικής άλεσης", en: "Wholemeal bread" }, k: 247, p: 13, c: 41, f: 3.4, fb: 7, role: "C", slots: ["b", "m", "s"], tags: ["gluten"], unit: u(30, "φέτα", "φέτες", "slice", "slices"), min: 30, max: 150, fdc: 172688, shop: "grains" },
  { id: "rice", name: { el: "Ρύζι μπασμάτι βρασμένο", en: "Basmati rice, cooked" }, k: 130, p: 2.7, c: 28, f: 0.3, fb: 0.4, role: "C", slots: ["m"], tags: ["highgi"], min: 60, max: 400, fdc: 168878, shop: "grains" },
  { id: "brownrice", name: { el: "Καστανό ρύζι βρασμένο", en: "Brown rice, cooked" }, k: 123, p: 2.7, c: 25.6, f: 1, fb: 1.6, role: "C", slots: ["m"], tags: [], min: 60, max: 400, fdc: 169704, shop: "grains" },
  { id: "pasta", name: { el: "Ζυμαρικά ολικής βρασμένα", en: "Wholewheat pasta, cooked" }, k: 149, p: 5.8, c: 30, f: 1.7, fb: 3.9, role: "C", slots: ["m"], tags: ["gluten"], min: 60, max: 350, fdc: 168910, shop: "grains" },
  { id: "bulgur", name: { el: "Πουργούρι βρασμένο", en: "Bulgur wheat, cooked" }, k: 83, p: 3.1, c: 18.6, f: 0.2, fb: 4.5, role: "C", slots: ["m"], tags: ["gluten"], min: 80, max: 450, fdc: 170286, shop: "grains" },
  { id: "potato", name: { el: "Πατάτες βραστές ή φούρνου (χωρίς λάδι)", en: "Potatoes, boiled or oven-baked (no oil)" }, k: 87, p: 1.9, c: 20.1, f: 0.1, fb: 1.8, role: "C", slots: ["m"], tags: ["highgi"], min: 100, max: 500, fdc: 170438, shop: "veg" },
  { id: "sweetpotato", name: { el: "Γλυκοπατάτα ψητή", en: "Sweet potato, baked" }, k: 90, p: 2, c: 20.7, f: 0.2, fb: 3.3, role: "C", slots: ["m"], tags: [], min: 100, max: 450, fdc: 168483, shop: "veg" },
  { id: "quinoa", name: { el: "Κινόα βρασμένη", en: "Quinoa, cooked" }, k: 120, p: 4.4, c: 21.3, f: 1.9, fb: 2.8, role: "C", slots: ["m"], tags: [], min: 80, max: 400, fdc: 168917, shop: "grains" },
  { id: "ricecakes", name: { el: "Ρυζογκοφρέτες", en: "Rice cakes" }, k: 387, p: 8.2, c: 81.5, f: 2.8, fb: 4.2, role: "C", slots: ["s", "b"], tags: ["highgi"], unit: u(9, "ρυζογκοφρέτα", "ρυζογκοφρέτες", "rice cake", "rice cakes"), min: 9, max: 45, fdc: 168969, shop: "grains" },
  { id: "honey", name: { el: "Μέλι", en: "Honey" }, k: 304, p: 0.3, c: 82.4, f: 0, fb: 0.2, role: "C", slots: ["b"], tags: ["honey", "highgi"], min: 0, max: 20, fdc: 169640, shop: "other" },

  // ── Fruit ──────────────────────────────────────────────────
  { id: "banana", name: { el: "Μπανάνα", en: "Banana" }, k: 89, p: 1.1, c: 22.8, f: 0.3, fb: 2.6, role: "R", slots: ["b", "s"], tags: [], unit: u(120, "μπανάνα", "μπανάνες", "banana", "bananas"), fdc: 173944, shop: "fruit" },
  { id: "apple", name: { el: "Μήλο", en: "Apple" }, k: 52, p: 0.3, c: 13.8, f: 0.2, fb: 2.4, role: "R", slots: ["b", "s"], tags: [], unit: u(180, "μήλο", "μήλα", "apple", "apples"), fdc: 171688, shop: "fruit" },
  { id: "orange", name: { el: "Πορτοκάλι", en: "Orange" }, k: 47, p: 0.9, c: 11.8, f: 0.1, fb: 2.4, role: "R", slots: ["b", "s"], tags: [], unit: u(150, "πορτοκάλι", "πορτοκάλια", "orange", "oranges"), fdc: 169097, shop: "fruit" },
  { id: "berries", name: { el: "Φρούτα του δάσους (κατεψυγμένα)", en: "Mixed berries (frozen)" }, k: 48, p: 0.8, c: 11.5, f: 0.3, fb: 3.5, role: "R", slots: ["b", "s"], tags: [], fdc: 167762, shop: "fruit" },
  { id: "pear", name: { el: "Αχλάδι", en: "Pear" }, k: 57, p: 0.4, c: 15.2, f: 0.1, fb: 3.1, role: "R", slots: ["b", "s"], tags: [], unit: u(170, "αχλάδι", "αχλάδια", "pear", "pears"), fdc: 169118, shop: "fruit" },

  // ── Fat ────────────────────────────────────────────────────
  { id: "oil", name: { el: "Ελαιόλαδο έξτρα παρθένο", en: "Extra virgin olive oil" }, k: 884, p: 0, c: 0, f: 100, fb: 0, role: "F", slots: ["b", "m"], tags: [], unit: u(10, "κουταλιά σούπας", "κουταλιές σούπας", "tablespoon", "tablespoons", false), min: 5, max: 30, fdc: 171413, shop: "fats" },
  { id: "almonds", name: { el: "Αμύγδαλα ωμά", en: "Almonds, raw" }, k: 579, p: 21.2, c: 21.6, f: 49.9, fb: 12.5, role: "F", slots: ["b", "s"], tags: ["nuts"], min: 10, max: 40, fdc: 170567, shop: "fats" },
  { id: "walnuts", name: { el: "Καρύδια", en: "Walnuts" }, k: 654, p: 15.2, c: 13.7, f: 65.2, fb: 6.7, role: "F", slots: ["b", "s"], tags: ["nuts"], min: 10, max: 35, fdc: 170187, shop: "fats" },
  { id: "pb", name: { el: "Φυστικοβούτυρο (100% φιστίκι)", en: "Peanut butter (100% peanuts)" }, k: 588, p: 25, c: 20, f: 50, fb: 6, role: "F", slots: ["b", "s"], tags: ["peanut"], min: 10, max: 35, fdc: 172470, shop: "fats" },
  { id: "tahini", name: { el: "Ταχίνι", en: "Tahini" }, k: 595, p: 17, c: 21, f: 53.8, fb: 9.3, role: "F", slots: ["b", "m", "s"], tags: ["sesame"], min: 10, max: 30, fdc: 168604, shop: "fats" },
  { id: "avocado", name: { el: "Αβοκάντο", en: "Avocado" }, k: 160, p: 2, c: 8.5, f: 14.7, fb: 6.7, role: "F", slots: ["b", "m"], tags: [], min: 30, max: 150, fdc: 171705, shop: "fruit" },
  { id: "feta", name: { el: "Φέτα", en: "Feta cheese" }, k: 264, p: 14.2, c: 4.1, f: 21.3, fb: 0, role: "F", slots: ["b", "m"], tags: ["dairy"], min: 20, max: 60, fdc: 173420, shop: "dairy" },
  { id: "olives", name: { el: "Ελιές Καλαμών", en: "Kalamata olives" }, k: 150, p: 1, c: 4, f: 15, fb: 3, role: "F", slots: ["m"], tags: [], min: 20, max: 80, shop: "fats" },

  // ── Vegetables (fixed portions) ────────────────────────────
  { id: "salad", name: { el: "Σαλάτα (ντομάτα, αγγούρι, μαρούλι, κρεμμύδι)", en: "Salad (tomato, cucumber, lettuce, onion)" }, k: 18, p: 0.9, c: 3.5, f: 0.2, fb: 1.3, role: "V", slots: ["m", "b"], tags: [], fdc: 170457, shop: "veg" },
  { id: "broccoli", name: { el: "Μπρόκολο στον ατμό", en: "Broccoli, steamed" }, k: 35, p: 2.4, c: 7.2, f: 0.4, fb: 3.3, role: "V", slots: ["m"], tags: [], fdc: 169967, shop: "veg" },
  { id: "greenbeans", name: { el: "Φασολάκια βραστά", en: "Green beans, boiled" }, k: 35, p: 1.9, c: 7.9, f: 0.3, fb: 3.2, role: "V", slots: ["m"], tags: [], fdc: 169141, shop: "veg" },
  { id: "greens", name: { el: "Χόρτα βραστά (βλίτα, σπανάκι)", en: "Boiled greens (amaranth, spinach)" }, k: 23, p: 2.9, c: 3.8, f: 0.3, fb: 2.4, role: "V", slots: ["m"], tags: [], fdc: 168463, shop: "veg" },
  { id: "zucchini", name: { el: "Κολοκυθάκια βραστά", en: "Courgettes, boiled" }, k: 15, p: 1.1, c: 2.7, f: 0.4, fb: 1, role: "V", slots: ["m"], tags: [], fdc: 169292, shop: "veg" },
  { id: "roastveg", name: { el: "Λαχανικά ψητά (πιπεριά, μελιτζάνα, κρεμμύδι)", en: "Roasted vegetables (pepper, aubergine, onion)" }, k: 35, p: 1.2, c: 7, f: 0.3, fb: 2.6, role: "V", slots: ["m"], tags: [], shop: "veg" },

  // ── Milk / drinks ──────────────────────────────────────────
  { id: "milk", name: { el: "Γάλα 1,5%", en: "Semi-skimmed milk (1.5%)" }, k: 47, p: 3.4, c: 4.9, f: 1.5, fb: 0, role: "M", slots: ["b", "s"], tags: ["dairy", "lactose"], fdc: 171269, shop: "dairy" },
  { id: "lfmilk", name: { el: "Γάλα χωρίς λακτόζη 1,5%", en: "Lactose-free milk (1.5%)" }, k: 46, p: 3.4, c: 4.8, f: 1.5, fb: 0, role: "M", slots: ["b", "s"], tags: ["dairy", "plant"], shop: "dairy" },
  { id: "oatmilk", name: { el: "Ρόφημα βρώμης χωρίς ζάχαρη", en: "Unsweetened oat drink" }, k: 45, p: 1, c: 6.5, f: 1.5, fb: 0.8, role: "M", slots: ["b", "s"], tags: ["gluten", "plant"], shop: "dairy" },
  { id: "soymilk", name: { el: "Ρόφημα σόγιας χωρίς ζάχαρη", en: "Unsweetened soya drink" }, k: 33, p: 3.3, c: 0.6, f: 1.8, fb: 0.5, role: "M", slots: ["b", "s"], tags: ["soy", "plant"], fdc: 175215, shop: "dairy" },
];

export const FOOD: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
