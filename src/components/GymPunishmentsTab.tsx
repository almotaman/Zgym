"use client";

import React, { useRef, useState } from "react";
import { Camera, Dumbbell, Gavel, ShieldCheck } from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import { GymSession, MealSubmission } from "@/types/zgym";

interface GymPunishmentsTabProps {
  submissions: MealSubmission[];
  gymSessions: GymSession[];
  onSubmitPunishmentProof: (
    submissionId: string,
    photoDataUrl: string,
    note: string
  ) => void;
  onLogGymSession: (payload: {
    title: string;
    workoutType: GymSession["workoutType"];
    durationMinutes: number;
    caloriesBurned: number;
    exercises: GymSession["exercises"];
  }) => void;
}

export default function GymPunishmentsTab({
  submissions,
  gymSessions,
  onSubmitPunishmentProof,
  onLogGymSession,
}: GymPunishmentsTabProps) {
  const activePunishments = submissions.filter(
    (s) => s.punishment && s.punishment.status !== "cleared"
  );

  const [proofPhotos, setProofPhotos] = useState<Record<string, string>>({});
  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [title, setTitle] = useState("Push Day + Cardio");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [caloriesBurned, setCaloriesBurned] = useState(350);

  const handleProofFile = async (
    subId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setProofPhotos((prev) => ({ ...prev, [subId]: compressed }));
  };

  const handleSaveWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    onLogGymSession({
      title: title.trim() || "Gym Session",
      workoutType: "Strength",
      durationMinutes: Number(durationMinutes) || 45,
      caloriesBurned: Number(caloriesBurned) || 300,
      exercises: [],
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Active Punishments */}
      <section className="card">
        <span className="step-badge" style={{ color: "var(--accent-crimson)" }}>
          Gym Tax Debt
        </span>
        <h2 className="card-title">Active Punishments</h2>

        {activePunishments.length === 0 ? (
          <div className="empty-state">
            <ShieldCheck
              size={28}
              color="#0d7a5f"
              style={{ marginBottom: 6 }}
            />
            <div>Zero active punishments. Keep your streak clean!</div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              marginTop: 12,
            }}
          >
            {activePunishments.map((sub) => {
              const p = sub.punishment!;
              const preview = proofPhotos[sub.id] || p.proofPhotoDataUrl;

              return (
                <div
                  key={sub.id}
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    background: "var(--accent-crimson-soft)",
                    border: "1px solid #fca5a5",
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    <Gavel size={14} style={{ marginRight: 6 }} />
                    {p.title}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginTop: 4 }}>
                    {p.exerciseSummary}
                  </div>

                  {p.status === "proof_submitted" ? (
                    <div
                      style={{
                        marginTop: 10,
                        padding: 10,
                        background: "#ffffff",
                        borderRadius: 8,
                        fontSize: 13,
                      }}
                    >
                      Proof uploaded! Waiting for your peer to clear it in{" "}
                      <strong>Peers</strong>.
                    </div>
                  ) : (
                    <div style={{ marginTop: 10 }}>
                      <input
                        ref={(el) => {
                          fileRefs.current[sub.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: "none" }}
                        onChange={(e) => handleProofFile(sub.id, e)}
                      />

                      {preview && (
                        <img
                          src={preview}
                          alt="Gym proof"
                          className="proof-img"
                          style={{ marginBottom: 8 }}
                        />
                      )}

                      <button
                        type="button"
                        className="btn btn-secondary btn-full"
                        style={{ marginBottom: 8 }}
                        onClick={() => fileRefs.current[sub.id]?.click()}
                      >
                        <Camera size={16} /> 1. Snap Gym Proof Photo
                      </button>

                      <input
                        className="input"
                        style={{ marginBottom: 8 }}
                        placeholder="Quick note (e.g. Done!)"
                        value={proofNotes[sub.id] || ""}
                        onChange={(e) =>
                          setProofNotes((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                      />

                      <button
                        type="button"
                        className="btn btn-dark btn-full"
                        disabled={!preview}
                        onClick={() => {
                          if (!preview) return;
                          onSubmitPunishmentProof(
                            sub.id,
                            preview,
                            proofNotes[sub.id] || "Completed!"
                          );
                        }}
                      >
                        2. Submit Proof to Clear
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Gym Log */}
      <section className="card">
        <span className="step-badge">Workout Tracker</span>
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Log Gym Session
        </h2>

        <form onSubmit={handleSaveWorkout}>
          <div className="field-group">
            <label className="field-label" htmlFor="gym-title-input">
              Workout
            </label>
            <input
              id="gym-title-input"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="row-2">
            <div className="field-group">
              <label className="field-label" htmlFor="gym-min-input">
                Minutes
              </label>
              <input
                id="gym-min-input"
                type="number"
                className="input mono"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="gym-cal-input">
                Calories Burned
              </label>
              <input
                id="gym-cal-input"
                type="number"
                className="input mono"
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(Number(e.target.value))}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full">
            <Dumbbell size={16} /> Save Workout
          </button>
        </form>

        {gymSessions.length > 0 && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginTop: 14,
            }}
          >
            {gymSessions.slice(0, 4).map((s) => (
              <div key={s.id} className="ingredient-row">
                <strong>{s.title}</strong>
                <span className="mono">
                  {s.durationMinutes}m • -{s.caloriesBurned} kcal
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
