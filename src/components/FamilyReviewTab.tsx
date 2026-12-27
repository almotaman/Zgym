"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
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
  const [peerFilter, setPeerFilter] = useState<string>("All");

  const temptationFoods = FOOD_DATABASE.filter(
    (f) => f.category === "Temptation"
  );

  const visibleSubmissions = useMemo(() => {
    if (peerFilter === "All") return submissions;
    return submissions.filter((s) => s.authorName === peerFilter);
  }, [submissions, peerFilter]);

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

    const severity: PunishmentSeverity = preset.severity;

    onRejectAndPunish(
      subId,
      comments[subId] || `Caught eating ${offenseFood}! Gym Tax assigned.`,
      {
        title: preset.title,
        exerciseSummary: preset.exerciseSummary,
        description: preset.description,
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
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Compact Mobile Peer Check-In Grid */}
      <section className="card">
        <span className="step-badge">Today&apos;s Accountability</span>
        <h2 className="card-title">Who Sent Their Meals?</h2>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            marginTop: 12,
          }}
        >
          {peers.map((peer) => (
            <div key={peer}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  marginBottom: 4,
                }}
              >
                {peer}
              </div>
              <div className="peer-grid">
                {SLOTS.map((slot) => {
                  const sub = getLatestForPeerSlot(peer, slot);
                  const shortSlot = slot.slice(0, 1);

                  if (!sub) {
                    const isOverdue = slot === "Breakfast" || slot === "Lunch";
                    const nudgeHref = `https://wa.me/?text=${encodeURIComponent(
                      `Hey ${peer}, Zgym check-in: you didn't send your ${slot} photo yet!`
                    )}`;
                    return (
                      <div key={slot} className="peer-slot-box">
                        <span style={{ fontSize: 11, fontWeight: 700 }}>
                          {slot}
                        </span>
                        <span
                          className={`status-pill ${
                            isOverdue ? "status-rejected" : "status-commented"
                          }`}
                        >
                          <Clock size={10} />
                          {isOverdue ? "Missing" : shortSlot}
                        </span>
                        {peer !== activeMember && isOverdue && (
                          <a
                            href={nudgeHref}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: "var(--accent-crimson)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            <Bell size={10} /> Nudge
                          </a>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={slot} className="peer-slot-box">
                      <span style={{ fontSize: 11, fontWeight: 700 }}>
                        {slot}
                      </span>
                      <span className={`status-pill status-${sub.status}`}>
                        {sub.status === "pending" && "Pending"}
                        {sub.status === "approved" && "Done"}
                        {sub.status === "commented" && "Note"}
                        {sub.status === "rejected" && "Tax"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Pills */}
      <div className="chip-grid">
        <button
          type="button"
          className={`chip ${peerFilter === "All" ? "selected" : ""}`}
          onClick={() => setPeerFilter("All")}
        >
          All ({submissions.length})
        </button>
        {peers.map((peer) => (
          <button
            key={peer}
            type="button"
            className={`chip ${peerFilter === peer ? "selected" : ""}`}
            onClick={() => setPeerFilter(peer)}
          >
            {peer} ({submissions.filter((s) => s.authorName === peer).length})
          </button>
        ))}
      </div>

      {/* Single-Column Mobile Meal Cards */}
      {visibleSubmissions.map((sub) => {
        const isPending = sub.status === "pending";
        const canReview = sub.authorName !== activeMember && isPending;
        const isRejecting = rejectingId === sub.id;

        return (
          <article key={sub.id} className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
              </div>
              <span className={`status-pill status-${sub.status}`}>
                {sub.status === "pending" && "Pending"}
                {sub.status === "approved" && "Approved"}
                {sub.status === "commented" && "Commented"}
                {sub.status === "rejected" && "Punished"}
              </span>
            </div>

            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Supposed to be:
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 10 }}>
              {sub.expectedTag} ({sub.expectedCalories} kcal)
            </h3>

            <img
              src={sub.photoDataUrl}
              alt={sub.expectedTag}
              className="proof-img"
              style={{ marginBottom: 10 }}
            />

            {sub.reviewerComment && (
              <div
                style={{
                  fontSize: 13,
                  padding: "9px 12px",
                  borderRadius: 8,
                  background: "var(--bg-subtle)",
                  marginBottom: 10,
                }}
              >
                <strong>{sub.reviewerName || "Peer"}:</strong>{" "}
                {sub.reviewerComment}
              </div>
            )}

            {sub.punishment && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background:
                    sub.punishment.status === "cleared"
                      ? "var(--accent-emerald-soft)"
                      : "var(--accent-crimson-soft)",
                  marginBottom: 10,
                  fontSize: 13,
                }}
              >
                <strong>
                  <Gavel size={13} style={{ marginRight: 4 }} />
                  {sub.punishment.title}:
                </strong>{" "}
                {sub.punishment.exerciseSummary}
                {sub.punishment.proofPhotoDataUrl && (
                  <img
                    src={sub.punishment.proofPhotoDataUrl}
                    alt="Punishment proof"
                    className="proof-img"
                    style={{ maxHeight: 160, marginTop: 8 }}
                  />
                )}
                {sub.authorName !== activeMember &&
                  sub.punishment.status !== "cleared" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      style={{ marginTop: 8 }}
                      onClick={() => onClearPunishment(sub.id)}
                    >
                      <ShieldCheck size={16} /> Clear Punishment
                    </button>
                  )}
              </div>
            )}

            {canReview && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input
                  className="input"
                  placeholder="Optional comment..."
                  value={comments[sub.id] || ""}
                  onChange={(e) =>
                    setComments((prev) => ({
                      ...prev,
                      [sub.id]: e.target.value,
                    }))
                  }
                />
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: 8,
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      onApprove(sub.id, comments[sub.id] || "Approved!")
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
                        comments[sub.id] || "Shouldn't have added that."
                      )
                    }
                  >
                    <MessageSquare size={14} /> Note
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setRejectingId(isRejecting ? null : sub.id)}
                  >
                    <XCircle size={14} /> Punish
                  </button>
                </div>

                {isRejecting && (
                  <div
                    style={{
                      padding: 12,
                      background: "var(--bg-canvas)",
                      borderRadius: 10,
                      border: "1px solid #fca5a5",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <select
                      className="select"
                      value={offenseFood}
                      onChange={(e) => setOffenseFood(e.target.value)}
                    >
                      {temptationFoods.map((f) => (
                        <option key={f.id} value={f.name}>
                          Ate: {f.name}
                        </option>
                      ))}
                    </select>
                    <select
                      className="select"
                      value={selectedPresetId}
                      onChange={(e) => setSelectedPresetId(e.target.value)}
                    >
                      {PUNISHMENT_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}: {p.exerciseSummary}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-danger btn-full"
                      onClick={() => handleConfirmPunishment(sub.id)}
                    >
                      <Gavel size={16} /> Issue Gym Tax
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
