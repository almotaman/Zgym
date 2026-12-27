import { FOOD_DATABASE, computeMacrosForGrams } from "@/data/foods";
import {
  FoodItem,
  MealSlot,
  PlannedIngredient,
  PlannedMeal,
} from "@/types/zgym";

const SLOT_SPLITS: { slot: MealSlot; ratio: number }[] = [
  { slot: "Breakfast", ratio: 0.25 },
  { slot: "Lunch", ratio: 0.35 },
  { slot: "Dinner", ratio: 0.3 },
  { slot: "Snack", ratio: 0.1 },
];

function buildPlannedIngredient(
  food: FoodItem,
  grams: number
): PlannedIngredient {
  const safeGrams = Math.max(10, Math.round(grams / 5) * 5);
  const macros = computeMacrosForGrams(food, safeGrams);
  return {
    foodId: food.id,
    name: food.name,
    grams: safeGrams,
    ...macros,
  };
}

function generatePrepSteps(
  slot: MealSlot,
  ingredients: PlannedIngredient[]
): string[] {
  const names = ingredients.map((i) => i.name.toLowerCase());
  const hasEggsOrOats = names.some(
    (n) => n.includes("egg") || n.includes("oat") || n.includes("yogurt")
  );

  if (slot === "Breakfast" && hasEggsOrOats) {
    return [
      `Weigh out ${ingredients.map((i) => `${i.grams}g ${i.name}`).join(", ")}.`,
      "Cook eggs/oats on medium heat for 5–7 minutes with minimal spray or measured oil.",
      "Plate cleanly and snap your meal proof photo before taking the first bite.",
    ];
  }

  if (slot === "Snack") {
    return [
      `Portion ${ingredients.map((i) => `${i.grams}g ${i.name}`).join(" + ")}.`,
      "Keep portions exact—no extra toppings or unlogged bites.",
      "Snap a quick photo and send to your family reviewer.",
    ];
  }

  return [
    `Prep & weigh: ${ingredients.map((i) => `${i.grams}g ${i.name}`).join(", ")}.`,
    "Season with salt, pepper, garlic, or lemon (0 kcal). Grill or pan-sear protein until cooked through.",
    "Steam or roast carbs and veggies, plate everything visibly so your brother can verify every item.",
  ];
}

export function generateMealPlan(
  dailyTargetCalories: number,
  availableFoodIds: string[],
  customFoods: FoodItem[] = []
): PlannedMeal[] {
  const catalog = [...FOOD_DATABASE, ...customFoods].filter(
    (f) => f.category !== "Temptation"
  );
  const pool = catalog.filter((f) => availableFoodIds.includes(f.id));
  const fallbackPool = pool.length > 0 ? pool : catalog.slice(0, 8);

  const proteins = fallbackPool.filter(
    (f) => f.category === "Protein" || f.category === "Dairy & Eggs"
  );
  const carbs = fallbackPool.filter((f) => f.category === "Carb");
  const veggies = fallbackPool.filter((f) => f.category === "Vegetable");
  const fruits = fallbackPool.filter((f) => f.category === "Fruit");
  const fats = fallbackPool.filter((f) => f.category === "Fat & Sauce");

  const pick = (arr: FoodItem[], idx: number): FoodItem | undefined =>
    arr.length > 0 ? arr[idx % arr.length] : undefined;

  return SLOT_SPLITS.map(({ slot, ratio }, slotIdx) => {
    const slotTarget = Math.round(dailyTargetCalories * ratio);
    const chosen: { food: FoodItem; share: number }[] = [];

    if (slot === "Breakfast") {
      const breakfastProtein =
        fallbackPool.find((f) => f.id === "eggs") ||
        fallbackPool.find((f) => f.id === "greek-yogurt") ||
        pick(proteins, 0);
      const breakfastCarb =
        fallbackPool.find((f) => f.id === "oats") ||
        fallbackPool.find((f) => f.id === "whole-wheat-bread") ||
        pick(carbs, 0) ||
        pick(fruits, 0);
      const fruit = pick(fruits, 0);

      if (breakfastProtein) chosen.push({ food: breakfastProtein, share: 0.45 });
      if (breakfastCarb) chosen.push({ food: breakfastCarb, share: 0.4 });
      if (fruit && fruit.id !== breakfastCarb?.id) {
        chosen.push({ food: fruit, share: 0.15 });
      }
    } else if (slot === "Snack") {
      const snackProtein =
        fallbackPool.find((f) => f.id === "greek-yogurt") ||
        fallbackPool.find((f) => f.id === "whey-protein") ||
        pick(proteins, 2);
      const snackFruitOrFat = pick(fruits, 1) || pick(fats, 0) || pick(carbs, 2);
      if (snackProtein) chosen.push({ food: snackProtein, share: 0.6 });
      if (snackFruitOrFat && snackFruitOrFat.id !== snackProtein?.id) {
        chosen.push({ food: snackFruitOrFat, share: 0.4 });
      }
    } else {
      // Lunch or Dinner: Protein + 1-2 Carbs (e.g. rice + potatoes) + Veggie + optional Fat
      const offset = slot === "Lunch" ? 0 : 1;
      const mainProtein =
        pick(
          proteins.filter((p) => p.category === "Protein"),
          offset
        ) || pick(proteins, offset);
      const mainCarb = pick(carbs, offset);
      const secondCarb = carbs.length > 1 ? pick(carbs, offset + 1) : undefined;
      const veggie = pick(veggies, offset);
      const fat = pick(fats, offset);

      if (mainProtein) chosen.push({ food: mainProtein, share: 0.42 });
      if (mainCarb && secondCarb && secondCarb.id !== mainCarb.id && slot === "Lunch") {
        chosen.push({ food: mainCarb, share: 0.22 });
        chosen.push({ food: secondCarb, share: 0.18 });
      } else if (mainCarb) {
        chosen.push({ food: mainCarb, share: 0.38 });
      }
      if (veggie) chosen.push({ food: veggie, share: 0.1 });
      if (fat) chosen.push({ food: fat, share: 0.08 });
    }

    // Fallback if user selected very few ingredients
    if (chosen.length === 0) {
      chosen.push({ food: fallbackPool[slotIdx % fallbackPool.length], share: 1 });
    }

    const totalShare = chosen.reduce((acc, item) => acc + item.share, 0);
    const ingredients: PlannedIngredient[] = chosen.map(({ food, share }) => {
      const targetCalsForItem = slotTarget * (share / totalShare);
      const grams = (targetCalsForItem / Math.max(food.caloriesPer100g, 15)) * 100;
      return buildPlannedIngredient(food, grams);
    });

    const totals = ingredients.reduce(
      (acc, ing) => ({
        calories: acc.calories + ing.calories,
        protein: acc.protein + ing.protein,
        carbs: acc.carbs + ing.carbs,
        fat: acc.fat + ing.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const shortTitle = ingredients
      .slice(0, 3)
      .map((i) => i.name.split(" (")[0])
      .join(", ");

    return {
      id: `${slot.toLowerCase()}-${slotIdx}`,
      slot,
      title: shortTitle,
      ingredients,
      totalCalories: Math.round(totals.calories),
      totalProtein: Math.round(totals.protein),
      totalCarbs: Math.round(totals.carbs),
      totalFat: Math.round(totals.fat),
      prepSteps: generatePrepSteps(slot, ingredients),
    };
  });
}
