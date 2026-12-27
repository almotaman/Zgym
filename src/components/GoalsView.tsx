"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Check, RefreshCw, Search } from "lucide-react";
import { FOOD_DATABASE } from "@/data/foods";
import { PlannedMeal, UserAccount } from "@/types/zgym";

interface GoalsViewProps {
  account: UserAccount;
  availableFoodIds: string[];
  mealPlan: PlannedMeal[];
  isOnboarding: boolean;
  onUpdateGoals: (maintenance: number, deficit: number) => void;
  onToggleIngredient: (foodId: string) => void;
  onSaveAndContinue: () => void;
}

export default function GoalsView({
  account,
  availableFoodIds,
  mealPlan,
  isOnboarding,
  onUpdateGoals,
  onToggleIngredient,
  onSaveAndContinue,
}: GoalsViewProps) {
  const [maintenance, setMaintenance] = useState(account.maintenanceCalories);
  const [deficit, setDeficit] = useState(account.deficitCalories);
  const [search, setSearch] = useState("");

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = FOOD_DATABASE.filter((f) => f.category !== "Temptation");
    if (!q) return list;
    return FOOD_DATABASE.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [search]);

  const dailyGoal = Math.max(1200, maintenance - deficit);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <section className="card">
        <span className="step-badge">
          {isOnboarding ? "Step 2 of 2 • Calories & Goals" : "Edit Goals"}
        </span>
        <h1 className="card-title" style={{ fontSize: 20 }}>
          Daily Calorie Goal
        </h1>

        <div className="row-2" style={{ marginTop: 12 }}>
          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="goal-maintenance">
              Maintenance
            </label>
            <input
              id="goal-maintenance"
              type="number"
              step={50}
              min={1400}
              max={5000}
              className="input mono"
              value={maintenance}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMaintenance(v);
                onUpdateGoals(v, deficit);
              }}
            />
          </div>

          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="goal-deficit">
              Deficit
            </label>
            <input
              id="goal-deficit"
              type="number"
              step={50}
              min={0}
              max={1500}
              className="input mono"
              value={deficit}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDeficit(v);
                onUpdateGoals(maintenance, v);
              }}
            />
          </div>
        </div>

        <div
          style={{
            marginTop: 12,
            padding: "12px 14px",
            borderRadius: 10,
            background: "var(--accent-emerald-soft)",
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
            Target Daily Calories
          </span>
          <span
            className="mono"
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: "var(--accent-emerald)",
            }}
          >
            {dailyGoal} kcal
          </span>
        </div>
      </section>

      <section className="card">
        <span className="step-badge">Your Kitchen &amp; Calorie Lookup</span>
        <h2 className="card-title">Ingredients You Have</h2>
        <p className="card-subtitle">
          Tap foods you have to build your meals (kcal per 100g shown).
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
            placeholder="Search any food (chicken, rice, chocolate...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="chip-grid">
          {filteredFoods.map((food) => {
            const isTemptation = food.category === "Temptation";
            const selected =
              !isTemptation && availableFoodIds.includes(food.id);
            return (
              <button
                key={food.id}
                type="button"
                className={`chip ${selected ? "selected" : ""}`}
                onClick={() => {
                  if (!isTemptation) onToggleIngredient(food.id);
                }}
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

        <div
          style={{
            marginTop: 14,
            padding: 12,
            background: "var(--bg-canvas)",
            borderRadius: 12,
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <strong style={{ fontSize: 13 }}>Ready Meal Targets</strong>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onUpdateGoals(maintenance, deficit)}
            >
              <RefreshCw size={12} /> Remix
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {mealPlan.map((m) => (
              <div key={m.id} className="ingredient-row">
                <span>
                  <strong>{m.slot}:</strong> {m.title}
                </span>
                <span className="mono">{m.totalCalories} kcal</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-full"
          style={{ marginTop: 14 }}
          onClick={onSaveAndContinue}
        >
          {isOnboarding ? (
            <>
              Start Snapping Meals <ArrowRight size={16} />
            </>
          ) : (
            "Save & Back to Camera"
          )}
        </button>
      </section>
    </div>
  );
}
