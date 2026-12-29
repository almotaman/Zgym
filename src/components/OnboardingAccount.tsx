"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Copy,
  LogOut,
  Mail,
  Share2,
  UserPlus,
  Users,
} from "lucide-react";
import { generateFamilyCode } from "@/lib/store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface OnboardingAccountProps {
  initialName: string;
  initialCode: string;
  isJoiningFromLink: boolean;
  authEmail: string | null;
  onCompleteAccount: (name: string, familyCode: string) => void;
  onSignOut?: () => void;
}

export default function OnboardingAccount({
  initialName,
  initialCode,
  isJoiningFromLink,
  authEmail,
  onCompleteAccount,
  onSignOut,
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

  const [email, setEmail] = useState("");
  const [oauthBusy, setOauthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [showEmailForm, setShowEmailForm] = useState(false);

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

  const handleOAuth = async (provider: "google" | "github") => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setOauthBusy(true);
    setAuthMessage(null);

    if (isJoiningFromLink && activeCode) {
      window.localStorage.setItem("zgym_pending_join", activeCode);
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      setAuthMessage(error.message);
      setOauthBusy(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !email.trim()) return;
    setOauthBusy(true);
    setAuthMessage(null);

    if (isJoiningFromLink && activeCode) {
      window.localStorage.setItem("zgym_pending_join", activeCode);
    }

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    setOauthBusy(false);
    if (error) {
      setAuthMessage(error.message);
    } else {
      setAuthMessage("Magic sign-in link sent! Check your email inbox.");
    }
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
          {authEmail ? "Finish Your Zgym Profile" : "Sign In to Zgym"}
        </h1>
        <p className="card-subtitle" style={{ marginBottom: 16 }}>
          {authEmail
            ? `Signed in as ${authEmail}. Your meals and history stay saved automatically.`
            : "Sign in once so your name, goals, and meal history never reset."}
        </p>

        {/* OAuth Sign-In Block */}
        {isSupabaseConfigured && !authEmail && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginBottom: 18,
              paddingBottom: 16,
              borderBottom: "1px solid var(--border-subtle)",
            }}
          >
            <button
              type="button"
              className="btn btn-dark btn-full"
              disabled={oauthBusy}
              onClick={() => handleOAuth("google")}
            >
              Continue with Google
            </button>

            <div className="row-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={oauthBusy}
                onClick={() => handleOAuth("github")}
              >
                GitHub
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={oauthBusy}
                onClick={() => setShowEmailForm((v) => !v)}
              >
                <Mail size={14} /> Email Link
              </button>
            </div>

            {showEmailForm && (
              <form
                onSubmit={handleEmailSignIn}
                style={{ display: "flex", gap: 6, marginTop: 4 }}
              >
                <input
                  type="email"
                  className="input"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={oauthBusy}
                >
                  Send
                </button>
              </form>
            )}

            {authMessage && (
              <div
                style={{
                  fontSize: 12,
                  padding: "8px 10px",
                  borderRadius: 8,
                  background: "var(--accent-slate-soft)",
                  color: "#1e3a8a",
                }}
              >
                {authMessage}
              </div>
            )}

            <div
              style={{
                textAlign: "center",
                fontSize: 11,
                color: "var(--text-muted)",
                marginTop: 4,
              }}
            >
              OR CONTINUE WITHOUT SIGN-IN
            </div>
          </div>
        )}

        {authEmail && onSignOut && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 12px",
              borderRadius: 10,
              background: "var(--accent-emerald-soft)",
              marginBottom: 14,
              fontSize: 12,
            }}
          >
            <span style={{ color: "var(--accent-emerald)", fontWeight: 700 }}>
              {authEmail}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ minHeight: 28, padding: "2px 8px" }}
              onClick={onSignOut}
            >
              <LogOut size={12} /> Sign Out
            </button>
          </div>
        )}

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
            style={{
              width: "100%",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              marginBottom: 14,
            }}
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
            {authEmail ? "Save & Continue" : "Next: Calories & Goals"}{" "}
            <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </div>
  );
}
