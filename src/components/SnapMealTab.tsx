"use client";

import React, { useRef, useState } from "react";
import { Camera, CheckCircle2, Send, Share2 } from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import { MealSlot, MealSubmission, PlannedMeal } from "@/types/zgym";

interface SnapMealTabProps {
  mealPlan: PlannedMeal[];
  preselectedMeal: PlannedMeal | null;
  activeMember: string;
  peerName: string;
  onSubmitMeal: (payload: {
    slot: MealSlot;
    expectedTag: string;
    expectedCalories: number;
    photoDataUrl: string;
    notes: string;
  }) => MealSubmission;
}

export default function SnapMealTab({
  mealPlan,
  preselectedMeal,
  activeMember,
  peerName,
  onSubmitMeal,
}: SnapMealTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialMeal = preselectedMeal || mealPlan[1] || mealPlan[0];

  const [slot, setSlot] = useState<MealSlot>(initialMeal?.slot || "Lunch");
  const [expectedTag, setExpectedTag] = useState(
    initialMeal
      ? initialMeal.ingredients
          .map((i) => `${i.name.split(" (")[0]} (${i.grams}g)`)
          .join(", ")
      : "Chicken Breast, White Rice & Potatoes"
  );
  const [expectedCalories, setExpectedCalories] = useState(
    initialMeal?.totalCalories || 650
  );
  const [notes, setNotes] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [lastCreated, setLastCreated] = useState<MealSubmission | null>(null);

  const handleSelectMeal = (mealId: string) => {
    const found = mealPlan.find((m) => m.id === mealId);
    if (!found) return;
    setSlot(found.slot);
    setExpectedTag(
      found.ingredients
        .map((i) => `${i.name.split(" (")[0]} (${i.grams}g)`)
        .join(", ")
    );
    setExpectedCalories(found.totalCalories);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setPhotoDataUrl(compressed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoDataUrl) return;
    const created = onSubmitMeal({
      slot,
      expectedTag: expectedTag.trim() || "Planned Meal",
      expectedCalories: Number(expectedCalories) || 500,
      photoDataUrl,
      notes: notes.trim(),
    });
    setLastCreated(created);
    setPhotoDataUrl("");
    setNotes("");
  };

  const reviewUrl =
    typeof window !== "undefined" && lastCreated
      ? `${window.location.origin}/review?id=${lastCreated.id}`
      : "";

  const whatsappHref = lastCreated
    ? `https://wa.me/?text=${encodeURIComponent(
        `Zgym ${lastCreated.slot}: Supposed to be "${lastCreated.expectedTag}". Review my photo: ${reviewUrl}`
      )}`
    : "#";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {lastCreated && (
        <section
          className="card"
          style={{
            borderColor: "var(--accent-emerald)",
            background: "var(--accent-emerald-soft)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <CheckCircle2 size={20} color="#0d7a5f" />
            <strong style={{ fontSize: 15 }}>
              Sent to {peerName} for review!
            </strong>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-full"
          >
            <Share2 size={16} /> Notify {peerName} on WhatsApp
          </a>
        </section>
      )}

      <section className="card">
        <span className="step-badge">Meal Proof • {activeMember}</span>
        <h2 className="card-title">Snap &amp; Send Your Meal</h2>
        <p className="card-subtitle" style={{ marginBottom: 14 }}>
          Your photo is auto-tagged so {peerName} sees what you were supposed to
          eat.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="planned-meal-select">
              1. Which meal are you eating?
            </label>
            <select
              id="planned-meal-select"
              className="select"
              defaultValue={initialMeal?.id || ""}
              onChange={(e) => handleSelectMeal(e.target.value)}
            >
              {mealPlan.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.slot}: {m.title} ({m.totalCalories} kcal)
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              background: "var(--bg-canvas)",
              border: "1px solid var(--border-subtle)",
              marginBottom: 14,
              fontSize: 13,
            }}
          >
            <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
              TAG SHOWN TO {peerName.toUpperCase()}
            </div>
            <strong>{expectedTag}</strong>{" "}
            <span className="mono">({expectedCalories} kcal)</span>
          </div>

          <div className="field-group">
            <span className="field-label">2. Take Photo</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />

            {!photoDataUrl ? (
              <div
                className="photo-dropzone"
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") fileInputRef.current?.click();
                }}
              >
                <Camera
                  size={34}
                  color="#0d7a5f"
                  style={{ marginBottom: 8 }}
                />
                <div style={{ fontWeight: 700, fontSize: 16 }}>
                  Tap to Open Camera
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Snap your plate before eating
                </div>
              </div>
            ) : (
              <div>
                <img
                  src={photoDataUrl}
                  alt="Meal proof"
                  className="proof-img"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={() => setPhotoDataUrl("")}
                >
                  Retake Photo
                </button>
              </div>
            )}
          </div>

          <div className="field-group">
            <input
              className="input"
              placeholder="Optional note (e.g., No oil, air-fried)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={!photoDataUrl}
          >
            <Send size={16} />
            3. Send to {peerName}
          </button>
        </form>
      </section>
    </div>
  );
}
