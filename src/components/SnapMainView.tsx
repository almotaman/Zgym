"use client";

import React, { useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Edit3,
  Gavel,
  Send,
  Share2,
} from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import {
  MealSlot,
  MealSubmission,
  PlannedMeal,
  UserAccount,
} from "@/types/zgym";

interface SnapMainViewProps {
  account: UserAccount;
  mealPlan: PlannedMeal[];
  mySubmissions: MealSubmission[];
  onSubmitMeal: (payload: {
    slot: MealSlot;
    expectedTag: string;
    expectedCalories: number;
    photoDataUrl: string;
    notes: string;
  }) => Promise<MealSubmission>;
  onSubmitPunishmentProof: (
    submissionId: string,
    photoDataUrl: string,
    note: string
  ) => Promise<void>;
}

const SLOTS: MealSlot[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

export default function SnapMainView({
  account,
  mealPlan,
  mySubmissions,
  onSubmitMeal,
  onSubmitPunishmentProof,
}: SnapMainViewProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const gymCameraRef = useRef<Record<string, HTMLInputElement | null>>({});

  const [slot, setSlot] = useState<MealSlot>("Lunch");
  const matchedMeal = mealPlan.find((m) => m.slot === slot) || mealPlan[0];

  const [editingTag, setEditingTag] = useState(false);
  const [customTag, setCustomTag] = useState("");
  const [customCalories, setCustomCalories] = useState<number | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [justSent, setJustSent] = useState<MealSubmission | null>(null);

  const [punishPhotos, setPunishPhotos] = useState<Record<string, string>>({});

  const defaultTag = matchedMeal
    ? matchedMeal.ingredients
        .map((i) => `${i.name.split(" (")[0]} (${i.grams}g)`)
        .join(", ")
    : "Chicken Breast, White Rice & Potatoes";
  const defaultCalories = matchedMeal?.totalCalories || 600;

  const activeTag = customTag || defaultTag;
  const activeCalories = customCalories ?? defaultCalories;

  const activePunishments = mySubmissions.filter(
    (s) => s.punishment && s.punishment.status === "active"
  );

  const handleSelectSlot = (nextSlot: MealSlot) => {
    setSlot(nextSlot);
    setCustomTag("");
    setCustomCalories(null);
    setEditingTag(false);
  };

  const handleMealPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setPhotoDataUrl(compressed);
  };

  const handleGymProofPhoto = async (
    subId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setPunishPhotos((prev) => ({ ...prev, [subId]: compressed }));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoDataUrl || sending) return;
    setSending(true);
    try {
      const created = await onSubmitMeal({
        slot,
        expectedTag: activeTag,
        expectedCalories: activeCalories,
        photoDataUrl,
        notes: notes.trim(),
      });
      setJustSent(created);
      setPhotoDataUrl("");
      setNotes("");
    } finally {
      setSending(false);
    }
  };

  const reviewLink =
    typeof window !== "undefined" && justSent
      ? `${window.location.origin}/review?id=${justSent.id}`
      : "";

  const whatsappHref = justSent
    ? `https://wa.me/?text=${encodeURIComponent(
        `Zgym ${justSent.slot} from ${account.name}: Supposed to be "${justSent.expectedTag}" (${justSent.expectedCalories} kcal). Review it live: ${reviewLink}`
      )}`
    : "#";

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysMeals = mySubmissions.filter(
    (s) => s.createdAt.slice(0, 10) === todayStr
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Active Gym Tax Punishment Alert (if peer punished you) */}
      {activePunishments.map((sub) => {
        const p = sub.punishment!;
        const preview = punishPhotos[sub.id];
        return (
          <section
            key={sub.id}
            className="card"
            style={{
              background: "var(--accent-crimson-soft)",
              borderColor: "#fca5a5",
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 15, color: "#7f1d1d" }}>
              <Gavel size={15} style={{ marginRight: 6 }} />
              Punishment Due: {p.title}
            </div>
            <div style={{ fontWeight: 700, fontSize: 14, margin: "4px 0 8px" }}>
              {p.exerciseSummary}
            </div>

            <input
              ref={(el) => {
                gymCameraRef.current[sub.id] = el;
              }}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => handleGymProofPhoto(sub.id, e)}
            />

            {preview ? (
              <div>
                <img
                  src={preview}
                  alt="Gym proof"
                  className="proof-img"
                  style={{ marginBottom: 8 }}
                />
                <button
                  type="button"
                  className="btn btn-dark btn-full"
                  onClick={() =>
                    onSubmitPunishmentProof(
                      sub.id,
                      preview,
                      "Punishment completed!"
                    )
                  }
                >
                  Send Gym Proof to Clear
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-danger btn-full"
                onClick={() => gymCameraRef.current[sub.id]?.click()}
              >
                <Camera size={16} /> Snap Gym Proof to Clear
              </button>
            )}
          </section>
        );
      })}

      {/* Sent Confirmation */}
      {justSent && (
        <section
          className="card"
          style={{
            background: "var(--accent-emerald-soft)",
            borderColor: "var(--accent-emerald)",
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
            <strong>Sent live! Your peer sees it automatically.</strong>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-full"
          >
            <Share2 size={16} /> Ping Peer on WhatsApp
          </a>
        </section>
      )}

      {/* Main Snap Camera Card */}
      <section className="card">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 6,
            marginBottom: 14,
          }}
        >
          {SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              className={`role-btn ${slot === s ? "active" : ""}`}
              style={{
                justifyContent: "center",
                border: "1px solid var(--border-subtle)",
                background:
                  slot === s ? "var(--bg-ink)" : "var(--bg-canvas)",
                color: slot === s ? "#ffffff" : "var(--text-secondary)",
              }}
              onClick={() => handleSelectSlot(s)}
            >
              {s}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: "10px 12px",
            borderRadius: 12,
            background: "var(--bg-canvas)",
            border: "1px solid var(--border-subtle)",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 4,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "var(--text-muted)",
              }}
            >
              SUPPOSED TO BE
            </span>
            <button
              type="button"
              style={{
                border: "none",
                background: "transparent",
                color: "var(--accent-emerald)",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
              onClick={() => setEditingTag((v) => !v)}
            >
              <Edit3 size={12} /> {editingTag ? "Done" : "Edit"}
            </button>
          </div>

          {editingTag ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <input
                className="input"
                value={activeTag}
                onChange={(e) => setCustomTag(e.target.value)}
              />
              <input
                type="number"
                className="input mono"
                value={activeCalories}
                onChange={(e) => setCustomCalories(Number(e.target.value))}
              />
            </div>
          ) : (
            <div style={{ fontSize: 14, fontWeight: 700 }}>
              {activeTag}{" "}
              <span
                className="mono"
                style={{ color: "var(--accent-emerald)" }}
              >
                • {activeCalories} kcal
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSend}>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            onChange={handleMealPhoto}
          />

          {!photoDataUrl ? (
            <button
              type="button"
              className="photo-dropzone"
              style={{ width: "100%", borderStyle: "dashed" }}
              onClick={() => cameraRef.current?.click()}
            >
              <Camera
                size={42}
                color="#0d7a5f"
                style={{ marginBottom: 8 }}
              />
              <div style={{ fontSize: 18, fontWeight: 800 }}>
                Snap {slot} Photo
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                Tap to take a picture &amp; send live to your peer
              </div>
            </button>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <img src={photoDataUrl} alt="Meal proof" className="proof-img" />
              <input
                className="input"
                placeholder="Optional note (e.g., No oil, air-fried)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="row-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPhotoDataUrl("")}
                >
                  Retake
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sending}
                >
                  <Send size={16} />
                  {sending ? "Sending..." : "Send Live"}
                </button>
              </div>
            </div>
          )}
        </form>
      </section>

      {/* Compact Today Status Strip */}
      <section className="card">
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: "var(--text-muted)",
            marginBottom: 8,
          }}
        >
          YOUR MEALS TODAY
        </div>
        <div className="peer-grid" style={{ marginTop: 0 }}>
          {SLOTS.map((s) => {
            const found = todaysMeals.find((m) => m.slot === s);
            return (
              <div key={s} className="peer-slot-box">
                <span style={{ fontSize: 11, fontWeight: 700 }}>{s}</span>
                {!found ? (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    —
                  </span>
                ) : (
                  <span className={`status-pill status-${found.status}`}>
                    {found.status === "pending" && "Sent"}
                    {found.status === "approved" && "OK"}
                    {found.status === "commented" && "Note"}
                    {found.status === "rejected" && "Tax"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
