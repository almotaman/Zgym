"use client";

import React, { useMemo, useState } from "react";
import { Database, Search } from "lucide-react";
import { FOOD_DATABASE } from "@/data/foods";
import { FoodCategory, FoodItem } from "@/types/zgym";

interface FoodDatabaseTabProps {
  customFoods: FoodItem[];
}

const CATEGORIES: (FoodCategory | "All")[] = [
  "All",
  "Protein",
  "Carb",
  "Dairy & Eggs",
  "Vegetable",
  "Fruit",
  "Fat & Sauce",
  "Temptation",
];

export default function FoodDatabaseTab({ customFoods }: FoodDatabaseTabProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "All">("All");

  const allFoods = useMemo(
    () => [...FOOD_DATABASE, ...customFoods],
    [customFoods]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFoods.filter((f) => {
      const matchCat = category === "All" || f.category === category;
      const matchQuery =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [allFoods, category, query]);

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Food &amp; Calorie Database</h2>
          <p className="card-subtitle">
            Search {allFoods.length} foods &amp; common temptations per 100g and
            standard serving.
          </p>
        </div>
        <Database size={20} color="#0d7a5f" />
      </div>

      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 14,
          alignItems: "center",
        }}
      >
        <div style={{ position: "relative", flex: "1 1 260px" }}>
          <Search
            size={16}
            color="#7a828e"
            style={{ position: "absolute", left: 12, top: 12 }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search chicken, rice, potatoes, chocolate, pizza..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div
        style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip ${category === cat ? "selected" : ""}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="food-table-wrap">
        <table className="food-table">
          <thead>
            <tr>
              <th>Food</th>
              <th>Category</th>
              <th>kcal / 100g</th>
              <th>Protein</th>
              <th>Carbs</th>
              <th>Fat</th>
              <th>Default Serving</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((f) => (
              <tr key={f.id}>
                <td style={{ fontWeight: 600 }}>{f.name}</td>
                <td>
                  <span
                    className={`status-pill ${
                      f.category === "Temptation"
                        ? "status-rejected"
                        : "status-approved"
                    }`}
                  >
                    {f.category}
                  </span>
                </td>
                <td className="mono" style={{ fontWeight: 700 }}>
                  {f.caloriesPer100g}
                </td>
                <td className="mono">{f.proteinPer100g}g</td>
                <td className="mono">{f.carbsPer100g}g</td>
                <td className="mono">{f.fatPer100g}g</td>
                <td className="mono">
                  {f.unitLabel} (
                  {Math.round((f.caloriesPer100g * f.defaultServingG) / 100)}{" "}
                  kcal)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
