"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  Gavel,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { FOOD_DATABASE, PUNISHMENT_PRESETS } from "@/data/foods";
import {
  MealSlot,
  MealSubmission,
  Punishment,
  PunishmentSeverity,
} from "@/types/zgym";

interface FamilyReviewTabProps {
  activeMember: string;
  peers: string[];
  familyCode: string;
  submissions: MealSubmission[];
  onApprove: (submissionId: string, comment: string) => void;
  onComment: (submissionId: string, comment: string) => void;
  onRejectAndPunish: (
    submissionId: string,
    comment: string,
    punishment: Omit<Punishment, "id" | "assignedAt" | "status">
  ) => void;
  onClearPunishment: (submissionId: string) => void;
}

const SLOTS: MealSlot[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

export default function FamilyReviewTab({
  activeMember,
  peers,
  familyCode,
  submissions,
  onApprove,
  onComment,
  onRejectAndPunish,
  onClearPunishment,
}: FamilyReviewTabProps) {
  const [comments, setComments] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    PUNISHMENT_PRESETS[0].id
  );
  const [offenseFood, setOffenseFood] = useState("Milk Chocolate Bar");
  const [customTitle, setCustomTitle] = useState("");
  const [customExercise, setCustomExercise] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [peerFilter, setPeerFilter] = useState<string>("All");

  const temptationFoods = FOOD_DATABASE.filter(
    (f) => f.category === "Temptation"
  );

  const visibleSubmissions = useMemo(() => {
    if (peerFilter === "All") return submissions;
    return submissions.filter((s) => s.authorName === peerFilter);
  }, [submissions, peerFilter]);

  const handleCopyInvite = (subId: string) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/review?id=${subId}`;
    navigator.clipboard.writeText(url);
    setCopiedId(subId);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleConfirmPunishment = (subId: string) => {
    const preset =
      PUNISHMENT_PRESETS.find((p) => p.id === selectedPresetId) ||
      PUNISHMENT_PRESETS[0];
    const matchedTemptation = temptationFoods.find(
      (f) => f.name.toLowerCase() === offenseFood.toLowerCase()
    );
    const extraCals = matchedTemptation
      ? Math.round(
          (matchedTemptation.caloriesPer100g *
            matchedTemptation.defaultServingG) /
            100
        )
      : preset.calorieEquivalent;

    const isCustom = selectedPresetId === "custom";
    const severity: PunishmentSeverity = isCustom ? "medium" : preset.severity;

    onRejectAndPunish(
      subId,
      comments[subId] ||
        `Caught eating ${offenseFood}! Clear your Gym Tax to restore your streak.`,
      {
        title: isCustom ? customTitle || "Custom Gym Tax" : preset.title,
        exerciseSummary: isCustom
          ? customExercise || "30 Min Cardio + 50 Burpees"
          : preset.exerciseSummary,
        description: isCustom
          ? `Assigned by ${activeMember} for eating ${offenseFood}.`
          : preset.description,
        severity,
        offenseFood: offenseFood || "Unplanned Snack",
        extraCaloriesEstimate: extraCals,
      }
    );
    setRejectingId(null);
  };

  const getLatestForPeerSlot = (peer: string, slot: MealSlot) =>
    submissions.find((s) => s.authorName === peer && s.slot === slot);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Today's Mutual Peer Meal Accountability Board */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Today&apos;s Peer Meal Board</h2>
            <p className="card-subtitle">
              Everyone sees each other&apos;s meals. Spot immediately if a peer
              skipped or forgot to send their Breakfast or Lunch photo.
            </p>
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Family: {familyCode}
          </span>
        </div>

        <div className="food-table-wrap">
          <table className="food-table">
            <thead>
              <tr>
                <th>Peer</th>
                {SLOTS.map((slot) => (
                  <th key={slot}>{slot}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {peers.map((peer) => (
                <tr key={peer}>
                  <td style={{ fontWeight: 700 }}>
                    {peer}{" "}
                    {peer === activeMember && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: "var(--accent-emerald)",
                        }}
                      >
                        (Active)
                      </span>
                    )}
                  </td>
                  {SLOTS.map((slot) => {
                    const sub = getLatestForPeerSlot(peer, slot);
                    if (!sub) {
                      const isOverdueSlot =
                        slot === "Breakfast" || slot === "Lunch";
                      const nudgeText = `Hey ${peer}, Zgym check-in: you haven't sent your ${slot} meal photo yet!`;
                      const nudgeHref = `https://wa.me/?text=${encodeURIComponent(
                        nudgeText
                      )}`;

                      return (
                        <td key={slot}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 5,
                              alignItems: "flex-start",
                            }}
                          >
                            <span
                              className={`status-pill ${
                                isOverdueSlot
                                  ? "status-rejected"
                                  : "status-commented"
                              }`}
                            >
                              <Clock size={11} />
                              {isOverdueSlot ? "Missing Photo" : "Not Sent"}
                            </span>
                            {peer !== activeMember && (
                              <a
                                href={nudgeHref}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: "var(--accent-crimson)",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                              >
                                <Bell size={11} /> Nudge {peer}
                              </a>
                            )}
                          </div>
                        </td>
                      );
                    }

                    return (
                      <td key={slot}>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                            alignItems: "flex-start",
                          }}
                        >
                          <span className={`status-pill status-${sub.status}`}>
                            {sub.status === "pending" && "Pending Review"}
                            {sub.status === "approved" && "Approved"}
                            {sub.status === "commented" && "Commented"}
                            {sub.status === "rejected" && "Punished"}
                          </span>
                          <span
                            className="mono"
                            style={{ fontSize: 11, color: "var(--text-muted)" }}
                          >
                            {sub.expectedCalories} kcal
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Filter Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`chip ${peerFilter === "All" ? "selected" : ""}`}
            onClick={() => setPeerFilter("All")}
          >
            All Peer Meals ({submissions.length})
          </button>
          {peers.map((peer) => (
            <button
              key={peer}
              type="button"
              className={`chip ${peerFilter === peer ? "selected" : ""}`}
              onClick={() => setPeerFilter(peer)}
            >
              {peer}&apos;s Meals (
              {submissions.filter((s) => s.authorName === peer).length})
            </button>
          ))}
        </div>

        <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          Reviewing as <strong>{activeMember}</strong>
        </span>
      </div>

      {/* Peer Meal Feed */}
      {visibleSubmissions.length === 0 ? (
        <div className="card empty-state">
          No meal photos submitted for this filter yet.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: 20,
          }}
        >
          {visibleSubmissions.map((sub) => {
            const isPending = sub.status === "pending";
            const canReview = sub.authorName !== activeMember && isPending;
            const isRejecting = rejectingId === sub.id;

            return (
              <article key={sub.id} className="card">
                <div className="card-header" style={{ marginBottom: 12 }}>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        className="slot-tag"
                        style={{
                          background: "var(--bg-ink)",
                          color: "#ffffff",
                          borderColor: "var(--bg-ink)",
                        }}
                      >
                        {sub.authorName}
                      </span>
                      <span className="slot-tag">{sub.slot}</span>
                      <span
                        className="mono"
                        style={{ fontSize: 12, color: "var(--text-muted)" }}
                      >
                        {new Date(sub.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        fontSize: 13,
                        color: "var(--text-secondary)",
                      }}
                    >
                      Supposed to be:
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 800 }}>
                      {sub.expectedTag}
                    </h3>
                  </div>

                  <span className={`status-pill status-${sub.status}`}>
                    {sub.status === "pending" && "Pending Review"}
                    {sub.status === "approved" && "Approved"}
                    {sub.status === "commented" && "Commented"}
                    {sub.status === "rejected" && "Punished"}
                  </span>
                </div>

                <img
                  src={sub.photoDataUrl}
                  alt={sub.expectedTag}
                  className="proof-img"
                  style={{ marginBottom: 12, maxHeight: 240 }}
                />

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 13,
                    marginBottom: 10,
                  }}
                >
                  <span className="mono" style={{ fontWeight: 700 }}>
                    Target: {sub.expectedCalories} kcal
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopyInvite(sub.id)}
                  >
                    <Copy size={12} />
                    {copiedId === sub.id ? "Copied!" : "Share Review Link"}
                  </button>
                </div>

                {sub.notes && (
                  <p
                    style={{
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      background: "var(--bg-canvas)",
                      padding: "8px 10px",
                      borderRadius: 8,
                      marginBottom: 12,
                    }}
                  >
                    &ldquo;{sub.notes}&rdquo;
                  </p>
                )}

                {sub.reviewerComment && (
                  <div
                    style={{
                      fontSize: 13,
                      padding: "10px 12px",
                      borderRadius: 8,
                      background: "var(--bg-subtle)",
                      marginBottom: 12,
                    }}
                  >
                    <strong>{sub.reviewerName || "Peer Reviewer"}:</strong>{" "}
                    {sub.reviewerComment}
                  </div>
                )}

                {/* Active or Cleared Punishment Box */}
                {sub.punishment && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: "1px solid",
                      borderColor:
                        sub.punishment.status === "cleared"
                          ? "var(--accent-emerald)"
                          : "#fca5a5",
                      background:
                        sub.punishment.status === "cleared"
                          ? "var(--accent-emerald-soft)"
                          : "var(--accent-crimson-soft)",
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>
                        <Gavel
                          size={13}
                          style={{ verticalAlign: "middle", marginRight: 5 }}
                        />
                        {sub.punishment.title}
                      </strong>
                      <span className="mono" style={{ fontSize: 11 }}>
                        +{sub.punishment.extraCaloriesEstimate} kcal offense
                      </span>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>
                      {sub.punishment.exerciseSummary}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 4 }}>
                      Status:{" "}
                      <strong>
                        {sub.punishment.status === "active" &&
                          "Waiting for Gym Proof"}
                        {sub.punishment.status === "proof_submitted" &&
                          "Proof Uploaded — Needs Clearance"}
                        {sub.punishment.status === "cleared" &&
                          "Cleared! Debt Paid"}
                      </strong>
                    </div>

                    {sub.punishment.proofPhotoDataUrl && (
                      <div style={{ marginTop: 8 }}>
                        <img
                          src={sub.punishment.proofPhotoDataUrl}
                          alt="Punishment workout proof"
                          className="proof-img"
                          style={{ maxHeight: 160 }}
                        />
                        {sub.punishment.proofNote && (
                          <div style={{ fontSize: 12, marginTop: 4 }}>
                            Note: {sub.punishment.proofNote}
                          </div>
                        )}
                      </div>
                    )}

                    {sub.authorName !== activeMember &&
                      sub.punishment.status !== "cleared" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ marginTop: 10, width: "100%" }}
                          onClick={() => onClearPunishment(sub.id)}
                        >
                          <ShieldCheck size={14} />
                          Verify &amp; Clear Punishment
                        </button>
                      )}
                  </div>
                )}

                {sub.authorName === activeMember && isPending && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--text-muted)",
                      paddingTop: 8,
                      borderTop: "1px solid var(--border-subtle)",
                    }}
                  >
                    Waiting for your peer to review this meal. Switch to{" "}
                    <strong>
                      {peers.find((p) => p !== activeMember) || "Brother"}
                    </strong>{" "}
                    at the top to review it.
                  </div>
                )}

                {/* Peer Reviewer Controls */}
                {canReview && (
                  <div
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      paddingTop: 12,
                    }}
                  >
                    <div className="field-group" style={{ marginBottom: 10 }}>
                      <input
                        className="input"
                        placeholder="Add review comment (e.g., 'You shouldn't have added mayo')"
                        value={comments[sub.id] || ""}
                        onChange={(e) =>
                          setComments((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          onApprove(
                            sub.id,
                            comments[sub.id] || "Approved! Clean meal."
                          )
                        }
                      >
                        <CheckCircle2 size={14} /> Approve
                      </button>

                      <button
                        type="button"
                        className="btn btn-amber btn-sm"
                        onClick={() =>
                          onComment(
                            sub.id,
                            comments[sub.id] ||
                              "You shouldn't have added extra toppings."
                          )
                        }
                      >
                        <MessageSquare size={14} /> Comment
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          setRejectingId(isRejecting ? null : sub.id)
                        }
                      >
                        <XCircle size={14} /> Reject &amp; Punish
                      </button>
                    </div>

                    {isRejecting && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: 12,
                          background: "var(--bg-canvas)",
                          borderRadius: 10,
                          border: "1px solid #fca5a5",
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 13,
                            marginBottom: 8,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            color: "var(--accent-crimson)",
                          }}
                        >
                          <AlertTriangle size={14} /> Assign Gym Tax Punishment
                        </div>

                        <div className="field-group">
                          <label className="field-label">
                            What did they eat instead?
                          </label>
                          <select
                            className="select"
                            value={offenseFood}
                            onChange={(e) => setOffenseFood(e.target.value)}
                          >
                            {temptationFoods.map((f) => (
                              <option key={f.id} value={f.name}>
                                {f.name} (~
                                {Math.round(
                                  (f.caloriesPer100g * f.defaultServingG) / 100
                                )}{" "}
                                kcal)
                              </option>
                            ))}
                            <option value="Extra Unplanned Portion">
                              Extra Unplanned Portion
                            </option>
                          </select>
                        </div>

                        <div className="field-group">
                          <label className="field-label">
                            Punishment Sentence
                          </label>
                          <select
                            className="select"
                            value={selectedPresetId}
                            onChange={(e) =>
                              setSelectedPresetId(e.target.value)
                            }
                          >
                            {PUNISHMENT_PRESETS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title}: {p.exerciseSummary}
                              </option>
                            ))}
                            <option value="custom">Custom Punishment...</option>
                          </select>
                        </div>

                        {selectedPresetId === "custom" && (
                          <>
                            <div className="field-group">
                              <input
                                className="input"
                                placeholder="Punishment title (e.g., Midnight Plank Tax)"
                                value={customTitle}
                                onChange={(e) => setCustomTitle(e.target.value)}
                              />
                            </div>
                            <div className="field-group">
                              <input
                                className="input"
                                placeholder="Exact workout (e.g., 100 Pushups + 20m Walk)"
                                value={customExercise}
                                onChange={(e) =>
                                  setCustomExercise(e.target.value)
                                }
                              />
                            </div>
                          </>
                        )}

                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          style={{ width: "100%" }}
                          onClick={() => handleConfirmPunishment(sub.id)}
                        >
                          <Gavel size={14} /> Issue Punishment Sentence
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
