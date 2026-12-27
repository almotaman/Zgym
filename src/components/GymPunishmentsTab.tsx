"use client";

import React, { useRef, useState } from "react";
import { Dumbbell, Gavel, Plus, ShieldAlert, Upload } from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUtils";
import { GymExercise, GymSession, MealSubmission } from "@/types/zgym";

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
    exercises: GymExercise[];
    photoDataUrl?: string;
  }) => void;
}

const DEMO_GYM_PROOF_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
    <rect width="800" height="480" fill="#181c24"/>
    <rect x="180" y="90" width="440" height="260" rx="16" fill="#232936" stroke="#3b4456" stroke-width="4"/>
    <text x="400" y="185" font-family="monospace" font-size="44" font-weight="700" fill="#10b981" text-anchor="middle">25:14 • 12% INCLINE</text>
    <text x="400" y="255" font-family="monospace" font-size="28" font-weight="600" fill="#e5e7eb" text-anchor="middle">362 KCAL BURNED</text>
    <text x="400" y="420" font-family="sans-serif" font-size="20" font-weight="600" fill="#9ca3af" text-anchor="middle">Gym Tax Proof: Treadmill Console</text>
  </svg>`
)}`;

export default function GymPunishmentsTab({
  submissions,
  gymSessions,
  onSubmitPunishmentProof,
  onLogGymSession,
}: GymPunishmentsTabProps) {
  const activePunishments = submissions.filter(
    (s) => s.punishment && s.punishment.status !== "cleared"
  );

  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});
  const [proofPhotos, setProofPhotos] = useState<Record<string, string>>({});
  const proofInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Gym Logger State
  const [title, setTitle] = useState("Push Day + 15m Cardio");
  const [workoutType, setWorkoutType] =
    useState<GymSession["workoutType"]>("Strength");
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [caloriesBurned, setCaloriesBurned] = useState(380);
  const [exercises, setExercises] = useState<GymExercise[]>([
    { name: "Bench Press", sets: 4, reps: "8", weightKg: 70 },
    { name: "Lat Pulldown", sets: 3, reps: "12", weightKg: 55 },
  ]);
  const [newExName, setNewExName] = useState("");
  const [newExSets, setNewExSets] = useState(3);
  const [newExReps, setNewExReps] = useState("10");
  const [newExWeight, setNewExWeight] = useState(20);

  const handleProofFile = async (
    subId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setProofPhotos((prev) => ({ ...prev, [subId]: compressed }));
  };

  const handleAddExercise = () => {
    if (!newExName.trim()) return;
    setExercises((prev) => [
      ...prev,
      {
        name: newExName.trim(),
        sets: Number(newExSets) || 3,
        reps: newExReps || "10",
        weightKg: Number(newExWeight) || 0,
      },
    ]);
    setNewExName("");
  };

  const handleSubmitGym = (e: React.FormEvent) => {
    e.preventDefault();
    onLogGymSession({
      title: title.trim() || "Gym Session",
      workoutType,
      durationMinutes: Number(durationMinutes) || 45,
      caloriesBurned: Number(caloriesBurned) || 300,
      exercises,
    });
  };

  return (
    <div className="grid-2">
      {/* Left: Active Gym Tax Punishments */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Active Gym Tax Punishments</h2>
            <p className="card-subtitle">
              Rejected meals create exercise debt. Upload gym proof so your
              brother can clear it.
            </p>
          </div>
          <Gavel size={20} color="#c81e1e" />
        </div>

        {activePunishments.length === 0 ? (
          <div className="empty-state">
            <ShieldAlert
              size={28}
              color="#0d7a5f"
              style={{ marginBottom: 8 }}
            />
            <div style={{ fontWeight: 700, color: "var(--text-primary)" }}>
              Zero Active Punishments!
            </div>
            <div>Your diet record is clean. Keep hitting your deficit.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {activePunishments.map((sub) => {
              const p = sub.punishment!;
              const previewPhoto = proofPhotos[sub.id] || p.proofPhotoDataUrl;

              return (
                <div
                  key={sub.id}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border: "1px solid #fca5a5",
                    background: "var(--accent-crimson-soft)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <strong style={{ fontSize: 15, color: "#7f1d1d" }}>
                      {p.title}
                    </strong>
                    <span className="status-pill status-rejected">
                      {p.severity.toUpperCase()} TAX
                    </span>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                    {p.exerciseSummary}
                  </div>
                  <p style={{ fontSize: 13, color: "#7f1d1d", marginBottom: 10 }}>
                    Offense: <strong>{p.offenseFood}</strong> (~
                    {p.extraCaloriesEstimate} kcal). {p.description}
                  </p>

                  {p.status === "proof_submitted" ? (
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        background: "#ffffff",
                        fontSize: 13,
                      }}
                    >
                      Proof uploaded! Waiting for your brother to click{" "}
                      <strong>Verify &amp; Clear Punishment</strong> in Family
                      Reviews.
                    </div>
                  ) : (
                    <div
                      style={{
                        background: "#ffffff",
                        padding: 12,
                        borderRadius: 10,
                      }}
                    >
                      <input
                        ref={(el) => {
                          proofInputRefs.current[sub.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: "none" }}
                        onChange={(e) => handleProofFile(sub.id, e)}
                      />

                      {previewPhoto && (
                        <img
                          src={previewPhoto}
                          alt="Gym tax proof"
                          className="proof-img"
                          style={{ maxHeight: 180, marginBottom: 10 }}
                        />
                      )}

                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          marginBottom: 10,
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            proofInputRefs.current[sub.id]?.click()
                          }
                        >
                          <Upload size={14} /> Upload Gym Photo
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setProofPhotos((prev) => ({
                              ...prev,
                              [sub.id]: DEMO_GYM_PROOF_SVG,
                            }))
                          }
                        >
                          Demo Treadmill Proof
                        </button>
                      </div>

                      <input
                        className="input"
                        style={{ marginBottom: 10 }}
                        placeholder="Note (e.g., Finished all 50 burpees + 25m incline)"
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
                        className="btn btn-dark btn-sm"
                        style={{ width: "100%" }}
                        disabled={!previewPhoto}
                        onClick={() => {
                          if (!previewPhoto) return;
                          onSubmitPunishmentProof(
                            sub.id,
                            previewPhoto,
                            proofNotes[sub.id] || "Punishment completed!"
                          );
                        }}
                      >
                        Submit Proof to Clear Debt
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Gym Workout Tracker */}
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Log Gym Workout</h2>
              <p className="card-subtitle">
                Track lifts, cardio minutes, and calories burned for family
                accountability.
              </p>
            </div>
            <Dumbbell size={20} color="#0d7a5f" />
          </div>

          <form onSubmit={handleSubmitGym}>
            <div className="row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="gym-title-input">
                  Session Title
                </label>
                <input
                  id="gym-title-input"
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="gym-type-select">
                  Type
                </label>
                <select
                  id="gym-type-select"
                  className="select"
                  value={workoutType}
                  onChange={(e) =>
                    setWorkoutType(
                      e.target.value as GymSession["workoutType"]
                    )
                  }
                >
                  <option value="Strength">Strength</option>
                  <option value="Cardio">Cardio</option>
                  <option value="HIIT">HIIT</option>
                  <option value="Punishment Burn">Punishment Burn</option>
                </select>
              </div>
            </div>

            <div className="row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="gym-duration-input">
                  Duration (min)
                </label>
                <input
                  id="gym-duration-input"
                  type="number"
                  className="input mono"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="gym-cals-input">
                  Est. Calories Burned
                </label>
                <input
                  id="gym-cals-input"
                  type="number"
                  className="input mono"
                  value={caloriesBurned}
                  onChange={(e) => setCaloriesBurned(Number(e.target.value))}
                />
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: "var(--bg-canvas)",
                border: "1px solid var(--border-subtle)",
                marginBottom: 14,
              }}
            >
              <div
                style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}
              >
                Exercises ({exercises.length})
              </div>
              <ul className="ingredient-list">
                {exercises.map((ex, i) => (
                  <li key={i} className="ingredient-row">
                    <span>{ex.name}</span>
                    <span className="mono">
                      {ex.sets}x{ex.reps} @ {ex.weightKg}kg
                    </span>
                  </li>
                ))}
              </ul>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 1fr 1fr 1fr auto",
                  gap: 6,
                  marginTop: 8,
                }}
              >
                <input
                  className="input"
                  placeholder="Exercise"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                />
                <input
                  type="number"
                  className="input mono"
                  placeholder="Sets"
                  value={newExSets}
                  onChange={(e) => setNewExSets(Number(e.target.value))}
                />
                <input
                  className="input mono"
                  placeholder="Reps"
                  value={newExReps}
                  onChange={(e) => setNewExReps(e.target.value)}
                />
                <input
                  type="number"
                  className="input mono"
                  placeholder="kg"
                  value={newExWeight}
                  onChange={(e) => setNewExWeight(Number(e.target.value))}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddExercise}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
            >
              Log Gym Workout
            </button>
          </form>
        </section>

        <section className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>
            Recent Gym Sessions
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {gymSessions.map((s) => (
              <div key={s.id} className="meal-card">
                <div className="meal-card-top">
                  <div>
                    <span className="slot-tag">{s.workoutType}</span>
                    <strong style={{ marginLeft: 8, fontSize: 14 }}>
                      {s.title}
                    </strong>
                  </div>
                  <span
                    className="mono"
                    style={{ fontSize: 13, fontWeight: 700 }}
                  >
                    {s.durationMinutes}m • -{s.caloriesBurned} kcal
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {s.exercises
                    .map((ex) => `${ex.name} (${ex.sets}x${ex.reps})`)
                    .join(" • ")}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
