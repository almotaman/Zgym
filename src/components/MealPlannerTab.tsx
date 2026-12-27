"use client";

import React, { useMemo, useState } from "react";
import { Camera, Check, RefreshCw, Search } from "lucide-react";
import { FOOD_DATABASE } from "@/data/foods";
import { FamilyProfile, FoodItem, PlannedMeal } from "@/types/zgym";

interface MealPlannerTabProps {
  profile: FamilyProfile;
  availableFoodIds: string[];
  customFoods: FoodItem[];
  mealPlan: PlannedMeal[];
  onUpdateDeficit: (maintenance: number, deficit: number) => void;
  onToggleIngredient: (foodId: string) => void;
  onGeneratePlan: () => void;
  onSnapMeal: (meal: PlannedMeal) => void;
}

export default function MealPlannerTab({
  profile,
  availableFoodIds,
  customFoods,
  mealPlan,
  onUpdateDeficit,
  onToggleIngredient,
  onGeneratePlan,
  onSnapMeal,
}: MealPlannerTabProps) {
  const [maintenance, setMaintenance] = useState(profile.maintenanceCalories);
  const [deficit, setDeficit] = useState(profile.deficitCalories);
  const [search, setSearch] = useState("");

  const allFoods = useMemo(
    () =>
      [...FOOD_DATABASE, ...customFoods].filter(
        (f) => f.category !== "Temptation"
      ),
    [customFoods]
  );

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allFoods;
    return allFoods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [allFoods, search]);

  const dailyTarget = Math.max(1200, maintenance - deficit);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Step 1: Deficit */}
      <section className="card">
        <span className="step-badge">Step 1 • Calorie Deficit</span>
        <h2 className="card-title">Set Your Daily Budget</h2>

        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="maintenance-input">
              Maintenance
            </label>
            <input
              id="maintenance-input"
              type="number"
              min={1400}
              max={5000}
              step={50}
              className="input mono"
              value={maintenance}
              onChange={(e) => {
                const val = Number(e.target.value);
                setMaintenance(val);
                onUpdateDeficit(val, deficit);
              }}
            />
          </div>

          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="deficit-input">
              Deficit
            </label>
            <input
              id="deficit-input"
              type="number"
              min={100}
              max={1500}
              step={50}
              className="input mono"
              value={deficit}
              onChange={(e) => {
                const val = Number(e.target.value);
                setDeficit(val);
                onUpdateDeficit(maintenance, val);
              }}
            />
          </div>
        </div>

        <div
          style={{
            marginTop: 12,
            padding: "10px 14px",
            background: "var(--accent-emerald-soft)",
            borderRadius: 10,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "var(--accent-emerald)",
            }}
          >
            Daily Budget
          </span>
          <span
            className="mono"
            style={{
              fontSize: 20,
              fontWeight: 800,
              color: "var(--accent-emerald)",
            }}
          >
            {dailyTarget} kcal
          </span>
        </div>
      </section>

      {/* Step 2: Available Ingredients + Calorie Lookup */}
      <section className="card">
        <span className="step-badge">Step 2 • Your Kitchen</span>
        <h2 className="card-title">Tap Foods You Have</h2>
        <p className="card-subtitle">
          {availableFoodIds.length} selected • calories per 100g shown
        </p>

        <div style={{ position: "relative", margin: "12px 0" }}>
          <Search
            size={16}
            color="#7a828e"
            style={{ position: "absolute", left: 12, top: 14 }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search chicken, rice, potatoes, eggs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
                <span>{food.name.split(" (")[0]}</span>
                <span className="mono" style={{ fontSize: 11, opacity: 0.7 }}>
                  {food.caloriesPer100g}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-full"
          style={{ marginTop: 14 }}
          onClick={onGeneratePlan}
        >
          <RefreshCw size={16} />
          Make Ready-to-Cook Meal Plan
        </button>
      </section>

      {/* Step 3: Generated Meals */}
      <section className="card">
        <span className="step-badge">Step 3 • Today&apos;s Meals</span>
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Eat &amp; Snap Proof
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mealPlan.map((meal) => (
            <article key={meal.id} className="meal-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <span className="slot-tag">{meal.slot}</span>
                <span
                  className="mono"
                  style={{
                    fontWeight: 800,
                    fontSize: 15,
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
                      <strong>{ing.grams}g</strong> {ing.name.split(" (")[0]}
                    </span>
                    <span className="mono" style={{ color: "var(--text-muted)" }}>
                      {ing.calories} kcal
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className="btn btn-dark btn-full"
                onClick={() => onSnapMeal(meal)}
              >
                <Camera size={16} />
                Eat &amp; Snap {meal.slot} Photo
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
