// Advice that goes with the numbers: meal timing, supplements (strong evidence only), recipes, sources.
import { FOOD } from "./foods";
import { allowedFoods, macrosOf } from "./plan";
import type { Settings, Targets } from "./calc";

export const SOURCES = [
  { id: "mifflin", text: "Mifflin MD et al. A new predictive equation for resting energy expenditure. Am J Clin Nutr 1990;51:241–7." },
  { id: "katch", text: "Katch-McArdle equation (fat-free mass), McArdle, Katch & Katch, Exercise Physiology." },
  { id: "compendium", text: "Herrmann SD et al. 2024 Adult Compendium of Physical Activities: a third update of the energy costs of human activities. J Sport Health Sci 2024;13(1):6–12 (pacompendium.com). MET × resting energy per hour, as the Compendium recommends." },
  { id: "iraki", text: "Iraki J et al. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports 2019;7(7):154 (gain 0.25–0.5% body weight per week)." },
  { id: "acsm-fluid", text: "Sawka MN et al. American College of Sports Medicine position stand: exercise and fluid replacement. Med Sci Sports Exerc 2007;39(2):377–90." },
  { id: "issn-protein", text: "Jäger R et al. ISSN Position Stand: protein and exercise. J Int Soc Sports Nutr 2017;14:20." },
  { id: "issn-diets", text: "Aragon AA et al. ISSN Position Stand: diets and body composition. J Int Soc Sports Nutr 2017;14:16." },
  { id: "issn-timing", text: "Kerksick CM et al. ISSN Position Stand: nutrient timing. J Int Soc Sports Nutr 2017;14:33." },
  { id: "helms", text: "Helms ER et al. Evidence-based recommendations for natural bodybuilding contest preparation. J Int Soc Sports Nutr 2014;11:20." },
  { id: "issn-creatine", text: "Kreider RB et al. ISSN Position Stand: creatine supplementation. J Int Soc Sports Nutr 2017;14:18." },
  { id: "issn-caffeine", text: "Guest NS et al. ISSN Position Stand: caffeine and exercise performance. J Int Soc Sports Nutr 2021;18:1." },
  { id: "iom", text: "Institute of Medicine. Dietary Reference Intakes (fibre 14 g/1000 kcal; macronutrient ranges), 2005." },
  { id: "efsa-water", text: "EFSA Panel. Scientific Opinion on Dietary Reference Values for water. EFSA Journal 2010;8(3):1459." },
  { id: "who-salt", text: "WHO. Guideline: sodium intake for adults and children, 2012 (under 5 g salt a day)." },
  { id: "hall", text: "Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. Lancet 2011;378:826–37." },
  { id: "usda", text: "Food values: USDA FoodData Central (fdc.nal.usda.gov). Barcodes: Open Food Facts (openfoodfacts.org)." },
  { id: "acsm", text: "Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement: Nutrition and Athletic Performance. Med Sci Sports Exerc 2016;48(3):543–68." },
  { id: "ada", text: "American Diabetes Association. Standards of Care in Diabetes—2025, Section 5: Facilitating Positive Health Behaviors. Diabetes Care 2025;48(Suppl 1):S86–S127." },
  { id: "kdigo", text: "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease. Kidney Int 2024;105(4S):S117–S314." },
  // English pages cite the US and UK national references (Mario, 2026-12-06); Greek pages the Greek national guide.
  { id: "cofid", lang: "en", text: "Public Health England / Food Standards Agency. McCance and Widdowson's Composition of Foods Integrated Dataset (CoFID), 2021 (UK food composition reference)." },
  { id: "dga", lang: "en", text: "U.S. Department of Agriculture and U.S. Department of Health and Human Services. Dietary Guidelines for Americans, 2020–2025. 9th ed. dietaryguidelines.gov" },
  { id: "eatwell", lang: "en", text: "Public Health England. The Eatwell Guide, 2016 (updated 2018); Scientific Advisory Committee on Nutrition (SACN). Carbohydrates and Health, 2015." },
  { id: "nhs-preg", lang: "en", text: "Institute of Medicine (US). Weight Gain During Pregnancy: Reexamining the Guidelines, 2009; NHS. Have a healthy diet in pregnancy, 2023." },
  { id: "greek-guide", lang: "el", text: "Ινστιτούτο Προληπτικής, Περιβαλλοντικής και Εργασιακής Ιατρικής – Prolepsis. Εθνικός Διατροφικός Οδηγός για Ενήλικες. Υπουργείο Υγείας, Αθήνα 2014 (diatrofikoiodigoi.gr)." }, // i18n-ignore (Greek reference, shown only in Greek)
  { id: "efsa-drv", lang: "el", text: "EFSA Panel. Scientific Opinion on Dietary Reference Values for carbohydrates and dietary fibre. EFSA Journal 2010;8(3):1462." },
] as { id: string; text: string; lang?: "el" | "en" }[];

/** The references for a page in this language: the research papers always, national guidelines by language. */
export const sourcesFor = (lang: "el" | "en") => SOURCES.filter((s) => !s.lang || s.lang === lang);

export function timingTips(s: Settings, t: Targets) {
  const w = s.weight_kg ?? 70;
  const perMeal = `${Math.round(0.3 * w)}–${Math.round(0.4 * w)}`;
  const tips = [
    { title: "Protein in every meal", text: "Aim for {g} g protein per meal, every 3–4 hours.", vars: { g: perMeal } },
    { title: "Before training (1–3 h)", text: "A meal with carbs and some protein, low in fat and fibre, so it digests easily." },
    { title: "After training (within ~2 h)", text: "About {g} g protein plus carbs to refill glycogen.", vars: { g: Math.round(0.4 * w) } },
    { title: "Water", text: "About {l} L a day, plus {t} L for each training session.", vars: { l: t.water, t: t.waterTrain } },
    { title: "Fibre", text: "About {g} g a day from vegetables, fruit, legumes and whole grains.", vars: { g: t.fib } },
  ];
  if (s.train_type === "endurance" || s.minutes >= 90)
    tips.push({ title: "Long sessions", text: "In sessions over 90 minutes, take 30–60 g carbs per hour (sports drink, banana, dates)." });
  return tips;
}

export function supplements(s: Settings) {
  const h = s.health;
  const kid = (s.age ?? 30) < 18;
  const list: { name: string; dose: string; why: string; evidence: "strong" | "moderate"; skip?: string; source: string }[] = [];
  if (!kid && !h.pregnant && !h.breastfeeding && !h.kidney)
    list.push({ name: "Creatine monohydrate", dose: "3–5 g a day, any time, every day", why: "More strength and muscle gain from training; the most studied supplement.", evidence: "strong", source: "issn-creatine" });
  if (!kid && !h.pregnant && !h.breastfeeding)
    list.push({ name: "Caffeine", dose: "{a}–{b} mg, 30–60 min before training", why: "Better performance in strength and endurance.", evidence: "strong", source: "issn-caffeine", skip: h.hypertension ? "High blood pressure: ask your doctor first." : undefined });
  list.push({ name: "Protein powder", dose: "20–40 g when food is not enough", why: "Only a convenient way to reach your protein target; food works just as well.", evidence: "strong", source: "issn-protein" });
  list.push({ name: "Vitamin D", dose: "Only if a blood test shows it is low", why: "Common in winter and indoor work; your doctor sets the dose.", evidence: "moderate", source: "iom" });
  return list;
}

export type Recipe = { name: string; kinds: ("b" | "m" | "s")[]; items: { id: string; g: number }[]; steps: string };
export const RECIPES: Recipe[] = [
  { name: "Chicken souvlaki pitta", kinds: ["m"], items: [{ id: "chicken", g: 150 }, { id: "pitta", g: 60 }, { id: "salad", g: 150 }, { id: "yog0", g: 50 }], steps: "Grill chicken cubes with lemon and oregano. Warm the pitta, fill with chicken, salad and yogurt (tzatziki-style)." },
  { name: "Fasolada (bean soup)", kinds: ["m"], items: [{ id: "beans", g: 250 }, { id: "peppers", g: 150 }, { id: "oil", g: 10 }, { id: "bread", g: 35 }], steps: "Simmer boiled beans with tomato, carrot, celery and onion for 30 min. Add olive oil at the end." },
  { name: "Lentil soup (fakes)", kinds: ["m"], items: [{ id: "lentils", g: 300 }, { id: "oil", g: 10 }, { id: "bread", g: 35 }, { id: "salad", g: 100 }], steps: "Cook lentils with onion, garlic, bay leaf and tomato. Finish with olive oil and a little vinegar." },
  { name: "Baked sea bream with potatoes", kinds: ["m"], items: [{ id: "bream", g: 200 }, { id: "potato", g: 250 }, { id: "spinach", g: 150 }, { id: "oil", g: 10 }], steps: "Bake fish with lemon, garlic and herbs at 200 °C for 20 min. Serve with boiled potatoes and greens." },
  { name: "Shrimp pasta (fasting)", kinds: ["m"], items: [{ id: "shrimp", g: 150 }, { id: "pasta", g: 200 }, { id: "peppers", g: 150 }, { id: "oil", g: 10 }], steps: "Sauté shrimp with garlic and chilli, add tomato sauce and cooked pasta." },
  { name: "Chickpea salad", kinds: ["m"], items: [{ id: "chickpeas", g: 200 }, { id: "salad", g: 200 }, { id: "feta", g: 30 }, { id: "oil", g: 10 }], steps: "Mix chickpeas with tomato, cucumber, onion, parsley, feta, olive oil and lemon." },
  { name: "Turkey & bulgur bowl", kinds: ["m"], items: [{ id: "turkey", g: 150 }, { id: "bulgur", g: 200 }, { id: "courgette", g: 150 }, { id: "oil", g: 10 }], steps: "Cook bulgur with tomato and onion (pourgouri). Serve with sliced roast turkey and courgettes." },
  { name: "Tofu stir-fry with rice", kinds: ["m"], items: [{ id: "tofu", g: 200 }, { id: "rice", g: 180 }, { id: "broccoli", g: 150 }, { id: "oil", g: 10 }], steps: "Fry tofu cubes until golden, add broccoli and a little soy sauce, serve over rice." },
  { name: "Overnight oats", kinds: ["b"], items: [{ id: "oats", g: 50 }, { id: "yog0", g: 200 }, { id: "berries", g: 100 }, { id: "almonds", g: 15 }], steps: "Mix oats and yogurt with a little water, leave in the fridge overnight, top with fruit and nuts." },
  { name: "Feta & spinach omelette", kinds: ["b"], items: [{ id: "eggs", g: 150 }, { id: "spinach", g: 100 }, { id: "feta", g: 30 }, { id: "bread", g: 35 }], steps: "Whisk 3 eggs, cook with spinach, crumble feta on top. Serve with a slice of wholemeal bread." },
  { name: "Yogurt, honey & walnuts", kinds: ["s", "b"], items: [{ id: "yog2", g: 200 }, { id: "honey", g: 10 }, { id: "walnuts", g: 15 }], steps: "The classic Greek snack: yogurt with honey and walnuts." },
  { name: "Tuna wholemeal sandwich", kinds: ["s", "m"], items: [{ id: "tuna", g: 100 }, { id: "bread", g: 70 }, { id: "salad", g: 80 }], steps: "Mix tuna with a spoon of yogurt and lemon; fill the bread with tuna and salad." },
];

/** Recipes this client can eat, with nutrition per serving. */
export function recipesFor(s: Settings) {
  const ok = new Set(allowedFoods({ ...s, dislikes: s.dislikes, budget: 3 }).map((f) => f.id));
  return RECIPES.filter((r) => r.items.every((i) => ok.has(i.id) && FOOD[i.id])).map((r) => {
    const m = r.items.reduce((a, i) => { const x = macrosOf(i.id, i.g); return { kcal: a.kcal + x.kcal, p: a.p + x.p, c: a.c + x.c, f: a.f + x.f }; }, { kcal: 0, p: 0, c: 0, f: 0 });
    return { ...r, kcal: Math.round(m.kcal), p: Math.round(m.p), c: Math.round(m.c), f: Math.round(m.f) };
  });
}
