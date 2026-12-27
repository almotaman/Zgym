"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Copy,
  Send,
  Share2,
  Upload,
} from "lucide-react";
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

const SAMPLE_CHICKEN_RICE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
    <rect width="800" height="520" fill="#f2efe9"/>
    <circle cx="400" cy="255" r="185" fill="#ffffff" stroke="#d5d0c3" stroke-width="6"/>
    <ellipse cx="325" cy="225" rx="75" ry="50" fill="#cf6f32"/>
    <circle cx="475" cy="215" r="52" fill="#f5f0e1" stroke="#e2dac6" stroke-width="3"/>
    <circle cx="410" cy="325" r="34" fill="#deb056"/>
    <circle cx="470" cy="315" r="28" fill="#d39e40"/>
    <text x="400" y="485" font-family="sans-serif" font-size="22" font-weight="600" fill="#3f3f46" text-anchor="middle">Meal Photo: Chicken, Rice &amp; Potatoes</text>
  </svg>`
)}`;

const SAMPLE_CHOCOLATE_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
    <rect width="800" height="520" fill="#f7ece8"/>
    <rect x="230" y="140" width="340" height="210" rx="18" fill="#4a2511" stroke="#2d1407" stroke-width="6"/>
    <line x1="343" y1="140" x2="343" y2="350" stroke="#6b381d" stroke-width="4"/>
    <line x1="456" y1="140" x2="456" y2="350" stroke="#6b381d" stroke-width="4"/>
    <line x1="230" y1="245" x2="570" y2="245" stroke="#6b381d" stroke-width="4"/>
    <text x="400" y="425" font-family="sans-serif" font-size="22" font-weight="700" fill="#7f1d1d" text-anchor="middle">Caught Red-Handed: Chocolate Bar!</text>
  </svg>`
)}`;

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
  const [copied, setCopied] = useState(false);

  const handleSelectPlannedMeal = (mealId: string) => {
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
      expectedTag: expectedTag.trim() || "Planned Deficit Meal",
      expectedCalories: Number(expectedCalories) || 500,
      photoDataUrl,
      notes: notes.trim(),
    });
    setLastCreated(created);
    setPhotoDataUrl("");
    setNotes("");
    setCopied(false);
  };

  const reviewUrl =
    typeof window !== "undefined" && lastCreated
      ? `${window.location.origin}/review?id=${lastCreated.id}`
      : "";

  const whatsappHref = lastCreated
    ? `https://wa.me/?text=${encodeURIComponent(
        `Zgym Meal Check (${lastCreated.slot}): Supposed to be "${lastCreated.expectedTag}" (${lastCreated.expectedCalories} kcal). Review my photo here: ${reviewUrl}`
      )}`
    : "#";

  const handleCopyLink = () => {
    if (!reviewUrl) return;
    navigator.clipboard.writeText(reviewUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Snap &amp; Tag Meal Proof</h2>
            <p className="card-subtitle">
              Submitting as <strong>{activeMember}</strong>. Photo auto-tags
              what you&apos;re supposed to eat and sends it to{" "}
              <strong>{peerName}</strong>.
            </p>
          </div>
          <Camera size={20} color="#0d7a5f" />
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="planned-meal-select">
              Auto-Fill from Today&apos;s Meal Plan
            </label>
            <select
              id="planned-meal-select"
              className="select"
              defaultValue={initialMeal?.id || ""}
              onChange={(e) => handleSelectPlannedMeal(e.target.value)}
            >
              {mealPlan.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.slot}: {m.title} ({m.totalCalories} kcal)
                </option>
              ))}
            </select>
          </div>

          <div className="row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="meal-slot-select">
                Meal Slot
              </label>
              <select
                id="meal-slot-select"
                className="select"
                value={slot}
                onChange={(e) => setSlot(e.target.value as MealSlot)}
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Snack">Snack</option>
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="expected-calories-input">
                Expected Calories
              </label>
              <input
                id="expected-calories-input"
                type="number"
                className="input mono"
                value={expectedCalories}
                onChange={(e) => setExpectedCalories(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="expected-tag-input">
              Tag Shown to {peerName} (&ldquo;Supposed to be...&rdquo;)
            </label>
            <input
              id="expected-tag-input"
              className="input"
              value={expectedTag}
              onChange={(e) => setExpectedTag(e.target.value)}
              placeholder="e.g., Chicken Breast, White Rice & Potatoes"
              required
            />
          </div>

          <div className="field-group">
            <span className="field-label">Meal Photo</span>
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
                <Upload
                  size={28}
                  color="#0d7a5f"
                  style={{ marginBottom: 8 }}
                />
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  Tap to Open Camera or Upload Photo
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Auto-compressed for fast mobile &amp; Vercel/Supabase upload
                </div>
              </div>
            ) : (
              <div>
                <img
                  src={photoDataUrl}
                  alt="Meal proof preview"
                  className="proof-img"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={() => setPhotoDataUrl("")}
                >
                  Retake / Change Photo
                </button>
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginTop: 8,
              }}
            >
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPhotoDataUrl(SAMPLE_CHICKEN_RICE_SVG)}
              >
                Demo: Clean Chicken &amp; Rice
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setPhotoDataUrl(SAMPLE_CHOCOLATE_SVG)}
              >
                Demo: Sneaky Chocolate Bar
              </button>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="meal-notes-input">
              Notes for Reviewer (optional)
            </label>
            <textarea
              id="meal-notes-input"
              className="textarea"
              placeholder="e.g., Air-fried potatoes, 1 tsp olive oil, zero sauce"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            type="submit"
            id="submit-meal-proof-btn"
            className="btn btn-primary"
            style={{ width: "100%" }}
            disabled={!photoDataUrl}
          >
            <Send size={16} />
            Send Photo to {peerName}
          </button>
        </form>
      </section>

      {/* Right Column: Instant Share & How It Works */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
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
                gap: 10,
                marginBottom: 10,
              }}
            >
              <CheckCircle2 size={22} color="#0d7a5f" />
              <h3 style={{ fontSize: 16, fontWeight: 800 }}>
                Sent to {peerName}!
              </h3>
            </div>
            <p style={{ fontSize: 13, marginBottom: 14 }}>
              Tagged as{" "}
              <strong>&ldquo;{lastCreated.expectedTag}&rdquo;</strong> (
              <span className="mono">{lastCreated.expectedCalories} kcal</span>).
              Share the direct review link or switch to the{" "}
              <strong>Brother (Reviewer)</strong> role at the top to test
              approving/punishing right now.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm"
              >
                <Share2 size={14} /> Send on WhatsApp
              </a>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyLink}
              >
                <Copy size={14} />
                {copied ? "Copied Link!" : "Copy Review Link"}
              </button>
            </div>
          </section>
        )}

        <section className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>
            How Family Peer Review Works
          </h3>
          <ol
            style={{
              paddingLeft: 18,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              fontSize: 14,
              color: "var(--text-secondary)",
            }}
          >
            <li>
              <strong>Auto-Tagged Proof:</strong> Your brother sees your photo
              right next to the exact tag of what you were supposed to eat.
            </li>
            <li>
              <strong>Approve (+10 pts):</strong> Photo matches the plan—your
              calorie deficit streak grows.
            </li>
            <li>
              <strong>Comment (-5 pts):</strong> Minor slip (&ldquo;you
              shouldn&apos;t have added that extra sauce&rdquo;).
            </li>
            <li>
              <strong>Reject &amp; Punish:</strong> Caught eating chocolate or
              unplanned junk? Your brother assigns a{" "}
              <strong>Gym Tax Punishment</strong> (e.g., 50 Burpees or 25-min
              Incline Walk) that stays locked until you upload gym proof!
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
