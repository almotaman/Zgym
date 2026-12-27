"use client";

import React, { useState } from "react";
import { ArrowRight, Copy, Share2, UserPlus, Users } from "lucide-react";
import { generateFamilyCode } from "@/lib/store";

interface OnboardingAccountProps {
  initialName: string;
  initialCode: string;
  isJoiningFromLink: boolean;
  onCompleteAccount: (name: string, familyCode: string) => void;
}

export default function OnboardingAccount({
  initialName,
  initialCode,
  isJoiningFromLink,
  onCompleteAccount,
}: OnboardingAccountProps) {
  const [mode, setMode] = useState<"create" | "join">(
    isJoiningFromLink ? "join" : "create"
  );
  const [name, setName] = useState(initialName);
  const [createdCode] = useState(() =>
    initialCode && initialCode !== "ZG-2026"
      ? initialCode
      : generateFamilyCode()
  );
  const [joinCode, setJoinCode] = useState(isJoiningFromLink ? initialCode : "");
  const [copied, setCopied] = useState(false);

  const activeCode =
    mode === "create"
      ? createdCode
      : joinCode.trim().toUpperCase() || createdCode;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/?join=${encodeURIComponent(activeCode)}`
      : "";

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Join me on Zgym so we can review each other's meals and workouts! Open this link: ${inviteUrl}`
  )}`;

  const handleCopy = () => {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCompleteAccount(name.trim(), activeCode);
  };

  return (
    <div className="main-container" style={{ justifyContent: "center" }}>
      <section className="card">
        <span className="step-badge">Step 1 of 2 • Account</span>
        <h1 className="card-title" style={{ fontSize: 22 }}>
          Create Your Zgym Account
        </h1>
        <p className="card-subtitle" style={{ marginBottom: 16 }}>
          Connect your meals and workouts live with your brother or peer.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="account-name-input">
              Your Name
            </label>
            <input
              id="account-name-input"
              className="input"
              placeholder="e.g., Motaman"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div
            className="role-switcher"
            style={{ width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr", marginBottom: 14 }}
          >
            <button
              type="button"
              className={`role-btn ${mode === "create" ? "active" : ""}`}
              style={{ justifyContent: "center" }}
              onClick={() => setMode("create")}
            >
              <UserPlus size={14} /> New Group
            </button>
            <button
              type="button"
              className={`role-btn ${mode === "join" ? "active" : ""}`}
              style={{ justifyContent: "center" }}
              onClick={() => setMode("join")}
            >
              <Users size={14} /> Join Peer
            </button>
          </div>

          {mode === "create" ? (
            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: "var(--bg-canvas)",
                border: "1px solid var(--border-subtle)",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                YOUR FAMILY CODE
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 24,
                  fontWeight: 800,
                  letterSpacing: "0.04em",
                  margin: "2px 0 10px",
                }}
              >
                {createdCode}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                >
                  <Share2 size={14} /> Invite Peer
                </a>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={handleCopy}
                >
                  <Copy size={14} /> {copied ? "Copied!" : "Copy Link"}
                </button>
              </div>
            </div>
          ) : (
            <div className="field-group">
              <label className="field-label" htmlFor="join-code-input">
                Enter Peer&apos;s Family Code
              </label>
              <input
                id="join-code-input"
                className="input mono"
                placeholder="e.g., ZG-4829"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                required
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full">
            Next: Calories &amp; Goals <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </div>
  );
}
