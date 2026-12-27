"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellRing, CheckCircle2, Share } from "lucide-react";
import {
  fetchPushConfig,
  isIosDevice,
  isStandaloneMode,
  registerZgymServiceWorker,
  subscribeDeviceToPush,
} from "@/lib/pushClient";
import { UserAccount } from "@/types/zgym";

interface PushPromptBannerProps {
  account: UserAccount;
}

export default function PushPromptBanner({ account }: PushPromptBannerProps) {
  const [ready, setReady] = useState(false);
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [vapidReady, setVapidReady] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    async function init() {
      if (typeof window === "undefined") return;
      const ios = isIosDevice();
      const standalone = isStandaloneMode();
      setIosNeedsInstall(ios && !standalone);

      if ("Notification" in window) {
        setPermission(Notification.permission);
      }

      await registerZgymServiceWorker();
      const cfg = await fetchPushConfig();
      if (!active) return;
      setVapidReady(cfg.configured);

      // Keep push subscription synced if user already granted permission
      if (
        "Notification" in window &&
        Notification.permission === "granted" &&
        cfg.configured &&
        account.name.trim()
      ) {
        await subscribeDeviceToPush(account);
      }

      if (active) setReady(true);
    }

    init();
    return () => {
      active = false;
    };
  }, [account]);

  if (!ready || dismissed) return null;

  // On iPhone/iPad Safari before adding to Home Screen
  if (iosNeedsInstall) {
    return (
      <div
        className="card"
        style={{
          padding: "12px 14px",
          background: "var(--accent-slate-soft)",
          borderColor: "#bfdbfe",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, color: "#1e3a8a" }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Share size={14} /> Add to Home Screen for Notifications
            </strong>
            <div style={{ marginTop: 3 }}>
              On iPhone, tap <strong>Share (⎙) → Add to Home Screen</strong>,
              then open Zgym from the Home Screen icon.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 28, padding: "2px 8px" }}
            onClick={() => setDismissed(true)}
          >
            Hide
          </button>
        </div>
      </div>
    );
  }

  // Already enabled
  if (permission === "granted" && !statusMsg) {
    return null;
  }

  if (permission === "denied") {
    return null;
  }

  const handleEnable = async () => {
    setBusy(true);
    setStatusMsg(null);
    const res = await subscribeDeviceToPush(account);
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }
    if (res.ok && res.subscribedRemote) {
      setStatusMsg("Phone push notifications enabled!");
    } else if (res.ok) {
      setStatusMsg(
        vapidReady
          ? "Alerts enabled!"
          : "In-app alerts enabled! Add VAPID keys in Vercel for closed-app push."
      );
    } else if (res.error) {
      setStatusMsg(res.error);
    }
    setBusy(false);
  };

  return (
    <div
      className="card"
      style={{
        padding: "12px 14px",
        background:
          permission === "granted"
            ? "var(--accent-emerald-soft)"
            : "var(--bg-surface)",
        borderColor:
          permission === "granted"
            ? "var(--accent-emerald)"
            : "var(--border-subtle)",
      }}
    >
      {statusMsg ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <CheckCircle2 size={16} color="#0d7a5f" />
            {statusMsg}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ minHeight: 28, padding: "2px 8px" }}
            onClick={() => setDismissed(true)}
          >
            Done
          </button>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13 }}>
            <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <BellRing size={14} color="#0d7a5f" /> Turn on Phone Alerts
            </strong>
            <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>
              Get buzzed when your peer snaps a meal or punishes you.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handleEnable}
          >
            <Bell size={14} /> {busy ? "..." : "Enable"}
          </button>
        </div>
      )}
    </div>
  );
}
