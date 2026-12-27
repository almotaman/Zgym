"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gavel,
  MessageSquare,
  Share2,
  ShieldCheck,
  Trophy,
  XCircle,
} from "lucide-react";
import { FOOD_DATABASE, PUNISHMENT_PRESETS } from "@/data/foods";
import { computePeerStats } from "@/lib/store";
import {
  MealSlot,
  MealSubmission,
  PeerProfileSnapshot,
  Punishment,
  UserAccount,
} from "@/types/zgym";

interface PeerViewProps {
  account: UserAccount;
  submissions: MealSubmission[];
  peerProfiles: PeerProfileSnapshot[];
  lastSyncedAt: string | null;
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

export default function PeerView({
  account,
  submissions,
  peerProfiles,
  lastSyncedAt,
  onApprove,
  onComment,
  onRejectAndPunish,
  onClearPunishment,
}: PeerViewProps) {
  const [filter, setFilter] = useState<"review" | "all" | "mine">("all");
  const [comments, setComments] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [offenseFood, setOffenseFood] = useState("Milk Chocolate Bar");
  const [presetId, setPresetId] = useState(PUNISHMENT_PRESETS[0].id);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const temptationFoods = FOOD_DATABASE.filter(
    (f) => f.category === "Temptation"
  );

  // Build unique list of all connected members (self + peers from profile rows & submissions)
  const memberNames = useMemo(() => {
    const names = new Set<string>();
    if (account.name.trim()) names.add(account.name.trim());
    for (const p of peerProfiles) {
      if (p.name.trim()) names.add(p.name.trim());
    }
    for (const s of submissions) {
      if (s.authorName.trim()) names.add(s.authorName.trim());
    }
    return Array.from(names);
  }, [account.name, peerProfiles, submissions]);

  const peerStatsList = useMemo(
    () =>
      memberNames.map((name) =>
        computePeerStats(name, submissions, peerProfiles)
      ),
    [memberNames, submissions, peerProfiles]
  );

  const filteredSubmissions = useMemo(() => {
    const me = account.name.trim().toLowerCase();
    if (filter === "mine") {
      return submissions.filter((s) => s.authorName.toLowerCase() === me);
    }
    if (filter === "review") {
      return submissions.filter(
        (s) =>
          s.authorName.toLowerCase() !== me &&
          (s.status === "pending" ||
            s.punishment?.status === "proof_submitted")
      );
    }
    return submissions;
  }, [submissions, filter, account.name]);

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?join=${encodeURIComponent(
          account.familyCode
        )}`
      : "";

  const whatsappInviteHref = `https://wa.me/?text=${encodeURIComponent(
    `Join my Zgym peer group (${account.familyCode}) so we see each other's meals live: ${inviteUrl}`
  )}`;

  const handleCopyInvite = () => {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleConfirmPunishment = (subId: string) => {
    const preset =
      PUNISHMENT_PRESETS.find((p) => p.id === presetId) ||
      PUNISHMENT_PRESETS[0];
    const matched = temptationFoods.find(
      (f) => f.name.toLowerCase() === offenseFood.toLowerCase()
    );
    const extraCals = matched
      ? Math.round((matched.caloriesPer100g * matched.defaultServingG) / 100)
      : preset.calorieEquivalent;

    onRejectAndPunish(
      subId,
      comments[subId] || `Caught eating ${offenseFood}! Gym Tax assigned.`,
      {
        title: preset.title,
        exerciseSummary: preset.exerciseSummary,
        description: preset.description,
        severity: preset.severity,
        offenseFood,
        extraCaloriesEstimate: extraCals,
      }
    );
    setRejectingId(null);
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Live Peer Connection Banner */}
      <section className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
          }}
        >
          <div>
            <span className="step-badge">Live Peer Link</span>
            <h2 className="card-title">
              Code:{" "}
              <span className="mono" style={{ color: "var(--accent-emerald)" }}>
                {account.familyCode}
              </span>
            </h2>
          </div>
          <span className="mono" style={{ fontSize: 11, color: "var(--accent-emerald)" }}>
            ● Auto-syncing{lastSyncedAt ? ` (${lastSyncedAt})` : ""}
          </span>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <a
            href={whatsappInviteHref}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
          >
            <Share2 size={14} /> Invite Peer
          </a>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ flex: 1 }}
            onClick={handleCopyInvite}
          >
            <Copy size={14} /> {copiedInvite ? "Copied!" : "Copy Join Link"}
          </button>
        </div>
      </section>

      {/* Peer Accomplishments & Missing Meal Check */}
      <section className="card">
        <span className="step-badge">Accomplishments &amp; Daily Check</span>
        <h2 className="card-title" style={{ marginBottom: 10 }}>
          Connected Peers ({peerStatsList.length})
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {peerStatsList.map((peer) => {
            const isMe =
              peer.name.toLowerCase() === account.name.trim().toLowerCase();
            const peerTodaySubs = submissions.filter(
              (s) =>
                s.authorName.toLowerCase() === peer.name.toLowerCase() &&
                s.createdAt.slice(0, 10) === todayStr
            );

            return (
              <div key={peer.name} className="meal-card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {peer.name} {isMe ? "(You)" : ""}
                  </div>
                  <span
                    className="mono"
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: "var(--accent-emerald)",
                    }}
                  >
                    <Trophy
                      size={12}
                      style={{ verticalAlign: "middle", marginRight: 4 }}
                    />
                    {peer.points} pts
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 6,
                    marginBottom: 10,
                  }}
                >
                  <div className="ingredient-row" style={{ flexDirection: "column", gap: 2 }}>
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      CALORIES
                    </span>
                    <strong className="mono" style={{ fontSize: 12 }}>
                      {peer.todayCalories}/{peer.dailyTargetCalories}
                    </strong>
                  </div>
                  <div className="ingredient-row" style={{ flexDirection: "column", gap: 2 }}>
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      APPROVED
                    </span>
                    <strong className="mono" style={{ fontSize: 12 }}>
                      {peer.approved} ({peer.streak} <Flame size={10} style={{ verticalAlign: "middle" }} />)
                    </strong>
                  </div>
                  <div className="ingredient-row" style={{ flexDirection: "column", gap: 2 }}>
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                      TAXES
                    </span>
                    <strong className="mono" style={{ fontSize: 12 }}>
                      {peer.clearedTaxes} cleared
                    </strong>
                  </div>
                </div>

                <div className="peer-grid" style={{ marginTop: 0 }}>
                  {SLOTS.map((slot) => {
                    const found = peerTodaySubs.find((m) => m.slot === slot);
                    if (!found) {
                      const isOverdue = slot === "Breakfast" || slot === "Lunch";
                      const nudgeHref = `https://wa.me/?text=${encodeURIComponent(
                        `Hey ${peer.name}, Zgym check: you haven't sent your ${slot} photo yet!`
                      )}`;
                      return (
                        <div key={slot} className="peer-slot-box">
                          <span style={{ fontSize: 10, fontWeight: 700 }}>
                            {slot}
                          </span>
                          <span
                            className={`status-pill ${
                              isOverdue ? "status-rejected" : "status-commented"
                            }`}
                          >
                            <Clock size={9} />
                            {isOverdue ? "Missing" : "—"}
                          </span>
                          {!isMe && isOverdue && (
                            <a
                              href={nudgeHref}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: "var(--accent-crimson)",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 2,
                              }}
                            >
                              <Bell size={9} /> Nudge
                            </a>
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={slot} className="peer-slot-box">
                        <span style={{ fontSize: 10, fontWeight: 700 }}>
                          {slot}
                        </span>
                        <span className={`status-pill status-${found.status}`}>
                          {found.status === "pending" && "Pending"}
                          {found.status === "approved" && "OK"}
                          {found.status === "commented" && "Note"}
                          {found.status === "rejected" && "Tax"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter Pills */}
      <div className="chip-grid">
        <button
          type="button"
          className={`chip ${filter === "all" ? "selected" : ""}`}
          onClick={() => setFilter("all")}
        >
          All Meals ({submissions.length})
        </button>
        <button
          type="button"
          className={`chip ${filter === "review" ? "selected" : ""}`}
          onClick={() => setFilter("review")}
        >
          To Review
        </button>
        <button
          type="button"
          className={`chip ${filter === "mine" ? "selected" : ""}`}
          onClick={() => setFilter("mine")}
        >
          My Meals
        </button>
      </div>

      {/* Live Meal & Peer Review Feed */}
      {filteredSubmissions.length === 0 ? (
        <div className="card empty-state">
          No meals here yet. Snap a photo or have your peer join with code{" "}
          <strong className="mono">{account.familyCode}</strong>!
        </div>
      ) : (
        filteredSubmissions.map((sub) => {
          const isMine =
            sub.authorName.toLowerCase() === account.name.trim().toLowerCase();
          const canReview = !isMine && sub.status === "pending";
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

              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                SUPPOSED TO BE
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>
                {sub.expectedTag} ({sub.expectedCalories} kcal)
              </h3>

              {sub.photoDataUrl && (
                <img
                  src={sub.photoDataUrl}
                  alt={sub.expectedTag}
                  className="proof-img"
                  style={{ marginBottom: 10 }}
                />
              )}

              {sub.notes && (
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--text-secondary)",
                    marginBottom: 8,
                  }}
                >
                  &ldquo;{sub.notes}&rdquo;
                </p>
              )}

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
                      alt="Gym proof"
                      className="proof-img"
                      style={{ maxHeight: 160, marginTop: 8 }}
                    />
                  )}
                  {!isMine && sub.punishment.status !== "cleared" && (
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      style={{ marginTop: 8 }}
                      onClick={() => onClearPunishment(sub.id)}
                    >
                      <ShieldCheck size={16} /> Verify &amp; Clear Punishment
                    </button>
                  )}
                </div>
              )}

              {canReview && (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Comment (e.g., You shouldn't have added that)"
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
                      onClick={() =>
                        setRejectingId(isRejecting ? null : sub.id)
                      }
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
                        value={presetId}
                        onChange={(e) => setPresetId(e.target.value)}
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
        })
      )}
    </div>
  );
}
