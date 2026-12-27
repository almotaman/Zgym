"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  Check,
  ChefHat,
  Flame,
  Plus,
  RefreshCw,
  Utensils,
} from "lucide-react";
import { FOOD_DATABASE } from "@/data/foods";
import {
  FamilyProfile,
  FoodCategory,
  FoodItem,
  PlannedMeal,
} from "@/types/zgym";

interface MealPlannerTabProps {
  profile: FamilyProfile;
  availableFoodIds: string[];
  customFoods: FoodItem[];
  mealPlan: PlannedMeal[];
  onUpdateDeficit: (maintenance: number, deficit: number) => void;
  onToggleIngredient: (foodId: string) => void;
  onGeneratePlan: () => void;
  onAddCustomFood: (food: FoodItem) => void;
  onSnapMeal: (meal: PlannedMeal) => void;
}

const PLANNER_CATEGORIES: FoodCategory[] = [
  "Protein",
  "Carb",
  "Dairy & Eggs",
  "Vegetable",
  "Fruit",
  "Fat & Sauce",
];

export default function MealPlannerTab({
  profile,
  availableFoodIds,
  customFoods,
  mealPlan,
  onUpdateDeficit,
  onToggleIngredient,
  onGeneratePlan,
  onAddCustomFood,
  onSnapMeal,
}: MealPlannerTabProps) {
  const [maintenance, setMaintenance] = useState(profile.maintenanceCalories);
  const [deficit, setDeficit] = useState(profile.deficitCalories);
  const [activeCategory, setActiveCategory] = useState<FoodCategory | "All">(
    "All"
  );
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCalories, setCustomCalories] = useState(150);
  const [customProtein, setCustomProtein] = useState(10);
  const [customCarbs, setCustomCarbs] = useState(15);
  const [customFat, setCustomFat] = useState(5);

  const allFoods = useMemo(
    () =>
      [...FOOD_DATABASE, ...customFoods].filter(
        (f) => f.category !== "Temptation"
      ),
    [customFoods]
  );

  const filteredFoods = useMemo(() => {
    if (activeCategory === "All") return allFoods;
    return allFoods.filter((f) => f.category === activeCategory);
  }, [allFoods, activeCategory]);

  const dailyTarget = Math.max(1200, maintenance - deficit);
  const planTotalCalories = mealPlan.reduce(
    (sum, m) => sum + m.totalCalories,
    0
  );
  const planTotalProtein = mealPlan.reduce((sum, m) => sum + m.totalProtein, 0);

  const handleApplyDeficit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDeficit(maintenance, deficit);
  };

  const handleCreateCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const newFood: FoodItem = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      category: "Protein",
      caloriesPer100g: Number(customCalories) || 100,
      proteinPer100g: Number(customProtein) || 0,
      carbsPer100g: Number(customCarbs) || 0,
      fatPer100g: Number(customFat) || 0,
      defaultServingG: 100,
      unitLabel: "100g serving",
    };
    onAddCustomFood(newFood);
    setCustomName("");
    setShowCustomForm(false);
  };

  return (
    <div className="grid-2">
      {/* Left Column: Deficit Setup + Available Ingredients */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">1. Calorie Deficit Target</h2>
              <p className="card-subtitle">
                Enter your maintenance calories and daily deficit to compute
                your meal budget.
              </p>
            </div>
            <Flame size={20} color="#0d7a5f" />
          </div>

          <form onSubmit={handleApplyDeficit}>
            <div className="row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="maintenance-input">
                  Maintenance (kcal/day)
                </label>
                <input
                  id="maintenance-input"
                  type="number"
                  min={1400}
                  max={5000}
                  step={50}
                  className="input mono"
                  value={maintenance}
                  onChange={(e) => setMaintenance(Number(e.target.value))}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="deficit-input">
                  Deficit Amount (kcal)
                </label>
                <input
                  id="deficit-input"
                  type="number"
                  min={100}
                  max={1500}
                  step={50}
                  className="input mono"
                  value={deficit}
                  onChange={(e) => setDeficit(Number(e.target.value))}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "12px 14px",
                background: "var(--accent-emerald-soft)",
                borderRadius: "10px",
                marginBottom: 14,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "var(--accent-emerald)",
                    textTransform: "uppercase",
                  }}
                >
                  Daily Calorie Budget
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: "var(--accent-emerald)",
                  }}
                >
                  {dailyTarget} kcal
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                Update &amp; Re-Plan
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">2. Available Ingredients</h2>
              <p className="card-subtitle">
                Tap everything currently in your kitchen ({availableFoodIds.length}{" "}
                selected).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowCustomForm((v) => !v)}
            >
              <Plus size={14} /> Custom Food
            </button>
          </div>

          {showCustomForm && (
            <form
              onSubmit={handleCreateCustomFood}
              style={{
                padding: 14,
                background: "var(--bg-canvas)",
                borderRadius: 10,
                border: "1px solid var(--border-subtle)",
                marginBottom: 14,
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="custom-food-name">
                  Food Name
                </label>
                <input
                  id="custom-food-name"
                  className="input"
                  placeholder="e.g., Basmati Rice or Lamb Kofta"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  required
                />
              </div>
              <div className="row-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-food-kcal">
                    Calories / 100g
                  </label>
                  <input
                    id="custom-food-kcal"
                    type="number"
                    className="input mono"
                    value={customCalories}
                    onChange={(e) => setCustomCalories(Number(e.target.value))}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-food-pro">
                    Protein (g / 100g)
                  </label>
                  <input
                    id="custom-food-pro"
                    type="number"
                    className="input mono"
                    value={customProtein}
                    onChange={(e) => setCustomProtein(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="row-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-food-carb">
                    Carbs (g / 100g)
                  </label>
                  <input
                    id="custom-food-carb"
                    type="number"
                    className="input mono"
                    value={customCarbs}
                    onChange={(e) => setCustomCarbs(Number(e.target.value))}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="custom-food-fat">
                    Fat (g / 100g)
                  </label>
                  <input
                    id="custom-food-fat"
                    type="number"
                    className="input mono"
                    value={customFat}
                    onChange={(e) => setCustomFat(Number(e.target.value))}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-dark btn-sm">
                Save &amp; Select Ingredient
              </button>
            </form>
          )}

          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <button
              type="button"
              className={`chip ${activeCategory === "All" ? "selected" : ""}`}
              onClick={() => setActiveCategory("All")}
            >
              All
            </button>
            {PLANNER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${activeCategory === cat ? "selected" : ""}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="chip-grid">
            {filteredFoods.map((food) => {
              const selected = availableFoodIds.includes(food.id);
              return (
                <button
                  key={food.id}
                  type="button"
                  className={`chip ${selected ? "selected" : ""}`}
                  onClick={() => onToggleIngredient(food.id)}
                >
                  {selected && <Check size={13} />}
                  <span>{food.name}</span>
                  <span className="mono" style={{ fontSize: 11, opacity: 0.75 }}>
                    {food.caloriesPer100g}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18 }}>
            <button
              type="button"
              id="generate-meal-plan-btn"
              className="btn btn-primary"
              style={{ width: "100%" }}
              onClick={onGeneratePlan}
            >
              <RefreshCw size={16} />
              Generate Ready-to-Make Meal Plan
            </button>
          </div>
        </section>
      </div>

      {/* Right Column: Generated Ready-to-Make Meal Plan */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">3. Ready-to-Make Meal Plan</h2>
            <p className="card-subtitle">
              Built strictly from your selected ingredients •{" "}
              <strong className="mono">{planTotalCalories} kcal</strong> /{" "}
              <strong className="mono">{planTotalProtein}g protein</strong>
            </p>
          </div>
          <ChefHat size={20} color="#14181f" />
        </div>

        <div className="meal-list">
          {mealPlan.map((meal) => (
            <article key={meal.id} className="meal-card">
              <div className="meal-card-top">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="slot-tag">{meal.slot}</span>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>
                    {meal.title}
                  </h3>
                </div>
                <span
                  className="mono"
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: "var(--accent-emerald)",
                  }}
                >
                  {meal.totalCalories} kcal
                </span>
              </div>

              <ul className="ingredient-list">
                {meal.ingredients.map((ing) => (
                  <li key={ing.foodId} className="ingredient-row">
                    <span>
                      <strong>{ing.grams}g</strong> {ing.name}
                    </span>
                    <span className="mono" style={{ color: "var(--text-muted)" }}>
                      {ing.calories} kcal • {ing.protein}g P
                    </span>
                  </li>
                ))}
              </ul>

              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-secondary)",
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    marginBottom: 4,
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Utensils size={12} /> Quick Prep
                </div>
                <ol style={{ paddingLeft: 18 }}>
                  {meal.prepSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                  paddingTop: 8,
                  borderTop: "1px solid var(--border-subtle)",
                }}
              >
                <div className="macro-row" style={{ marginTop: 0 }}>
                  <span className="mono">P: {meal.totalProtein}g</span>
                  <span className="mono">C: {meal.totalCarbs}g</span>
                  <span className="mono">F: {meal.totalFat}g</span>
                </div>
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  onClick={() => onSnapMeal(meal)}
                >
                  <Camera size={14} />
                  Snap Proof for This Meal
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
