"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Gavel,
  MessageSquare,
  XCircle,
} from "lucide-react";
import { PUNISHMENT_PRESETS } from "@/data/foods";
import { triggerPeerPush } from "@/lib/pushClient";
import {
  fetchSubmissionByIdFromSupabase,
  loadLocalAppState,
  saveLocalAppState,
  syncSubmissionToSupabase,
} from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import { MealSubmission } from "@/types/zgym";

export default function DirectReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="main-container">
          <div className="card empty-state">Loading meal proof...</div>
        </div>
      }
    >
      <DirectReviewContent />
    </Suspense>
  );
}

function DirectReviewContent() {
  const searchParams = useSearchParams();
  const submissionId = searchParams.get("id");

  const [submission, setSubmission] = useState<MealSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState("");
  const [presetId, setPresetId] = useState(PUNISHMENT_PRESETS[0].id);
  const [offenseFood, setOffenseFood] = useState("Milk Chocolate Bar");
  const [showPunishForm, setShowPunishForm] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (!submissionId) {
        setLoading(false);
        return;
      }
      const local = loadLocalAppState();
      const foundLocal = local.submissions.find((s) => s.id === submissionId);
      if (foundLocal) {
        setSubmission(foundLocal);
        setLoading(false);
        return;
      }

      if (isSupabaseConfigured) {
        fetchSubmissionByIdFromSupabase(submissionId).then((remote) => {
          if (!active) return;
          if (remote) setSubmission(remote);
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [submissionId]);

  const persistUpdate = (updated: MealSubmission, pushTitle: string, pushBody: string) => {
    setSubmission(updated);
    const local = loadLocalAppState();
    const exists = local.submissions.some((s) => s.id === updated.id);
    const nextSubs = exists
      ? local.submissions.map((s) => (s.id === updated.id ? updated : s))
      : [updated, ...local.submissions];
    saveLocalAppState({ ...local, submissions: nextSubs });
    syncSubmissionToSupabase(updated);
    triggerPeerPush({
      familyCode: updated.familyCode,
      senderName: updated.reviewerName || "Peer",
      title: pushTitle,
      body: pushBody,
      url: "/",
    });
  };

  if (loading) {
    return (
      <div className="main-container">
        <div className="card empty-state">Loading meal proof...</div>
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="main-container">
        <div className="card empty-state">
          <p style={{ marginBottom: 14 }}>
            Meal submission not found in local or Supabase storage.
          </p>
          <Link href="/" className="btn btn-primary btn-sm">
            <ArrowLeft size={14} /> Back to Zgym
          </Link>
        </div>
      </div>
    );
  }

  const getReviewerName = () => loadLocalAppState().account.name || "Peer";

  const handleApprove = () => {
    const reviewer = getReviewerName();
    const text = comment || "Approved! Clean meal.";
    persistUpdate(
      {
        ...submission,
        status: "approved",
        reviewerName: reviewer,
        reviewerComment: text,
        reviewedAt: new Date().toISOString(),
      },
      `${reviewer} approved your ${submission.slot}`,
      text
    );
  };

  const handleComment = () => {
    const reviewer = getReviewerName();
    const text = comment || "You shouldn't have added extra toppings.";
    persistUpdate(
      {
        ...submission,
        status: "commented",
        reviewerName: reviewer,
        reviewerComment: text,
        reviewedAt: new Date().toISOString(),
      },
      `${reviewer} commented on your ${submission.slot}`,
      text
    );
  };

  const handlePunish = () => {
    const reviewer = getReviewerName();
    const preset =
      PUNISHMENT_PRESETS.find((p) => p.id === presetId) ||
      PUNISHMENT_PRESETS[0];
    persistUpdate(
      {
        ...submission,
        status: "rejected",
        reviewerName: reviewer,
        reviewerComment:
          comment || `Caught eating ${offenseFood}! Gym Tax assigned.`,
        reviewedAt: new Date().toISOString(),
        punishment: {
          id: `pun-${Date.now()}`,
          title: preset.title,
          description: preset.description,
          exerciseSummary: preset.exerciseSummary,
          severity: preset.severity,
          offenseFood,
          extraCaloriesEstimate: preset.calorieEquivalent,
          status: "active",
          assignedAt: new Date().toISOString(),
        },
      },
      `${reviewer} assigned a Gym Tax!`,
      `${preset.title}: ${preset.exerciseSummary}`
    );
    setShowPunishForm(false);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} /> Back to Zgym
          </Link>
          <span className="mono" style={{ fontSize: 12 }}>
            Direct Family Review
          </span>
        </div>
      </header>

      <main className="main-container" style={{ maxWidth: 680 }}>
        <article className="card">
          <div className="card-header">
            <div>
              <span className="slot-tag">{submission.slot}</span>
              <div
                style={{
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  marginTop: 8,
                }}
              >
                Supposed to be:
              </div>
              <h1 style={{ fontSize: 20, fontWeight: 800 }}>
                {submission.expectedTag}
              </h1>
            </div>
            <span className={`status-pill status-${submission.status}`}>
              {submission.status.toUpperCase()}
            </span>
          </div>

          <img
            src={submission.photoDataUrl}
            alt={submission.expectedTag}
            className="proof-img"
            style={{ marginBottom: 14 }}
          />

          <div
            className="mono"
            style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}
          >
            Target Calories: {submission.expectedCalories} kcal
          </div>

          {submission.notes && (
            <p
              style={{
                fontSize: 14,
                background: "var(--bg-canvas)",
                padding: 12,
                borderRadius: 8,
                marginBottom: 14,
              }}
            >
              &ldquo;{submission.notes}&rdquo;
            </p>
          )}

          {submission.reviewerComment && (
            <div
              style={{
                fontSize: 14,
                background: "var(--bg-subtle)",
                padding: 12,
                borderRadius: 8,
                marginBottom: 14,
              }}
            >
              <strong>Peer Verdict:</strong> {submission.reviewerComment}
            </div>
          )}

          {submission.punishment && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: "var(--accent-crimson-soft)",
                border: "1px solid #fca5a5",
                marginBottom: 14,
              }}
            >
              <strong>
                <Gavel size={14} style={{ marginRight: 6 }} />
                {submission.punishment.title}
              </strong>
              <div style={{ fontWeight: 700, marginTop: 4 }}>
                {submission.punishment.exerciseSummary}
              </div>
            </div>
          )}

          {submission.status === "pending" && (
            <div
              style={{
                borderTop: "1px solid var(--border-subtle)",
                paddingTop: 14,
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="direct-comment-input">
                  Reviewer Comment
                </label>
                <input
                  id="direct-comment-input"
                  className="input"
                  placeholder="Add note (e.g., Looks clean! or You shouldn't have added mayo)"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleApprove}
                >
                  <CheckCircle2 size={14} /> Approve
                </button>
                <button
                  type="button"
                  className="btn btn-amber btn-sm"
                  onClick={handleComment}
                >
                  <MessageSquare size={14} /> Comment
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => setShowPunishForm((v) => !v)}
                >
                  <XCircle size={14} /> Reject &amp; Punish
                </button>
              </div>

              {showPunishForm && (
                <div
                  style={{
                    marginTop: 14,
                    padding: 12,
                    background: "var(--bg-canvas)",
                    borderRadius: 10,
                    border: "1px solid #fca5a5",
                  }}
                >
                  <div className="field-group">
                    <label className="field-label">What did they eat?</label>
                    <input
                      className="input"
                      value={offenseFood}
                      onChange={(e) => setOffenseFood(e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Gym Tax Sentence</label>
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
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ width: "100%" }}
                    onClick={handlePunish}
                  >
                    <Gavel size={14} /> Issue Punishment
                  </button>
                </div>
              )}
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
