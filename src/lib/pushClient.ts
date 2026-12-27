"use client";

import {
  deletePushSubscriptionFromSupabase,
  syncPushSubscriptionToSupabase,
} from "@/lib/store";
import { UserAccount } from "@/types/zgym";

export function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerZgymServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  } catch {
    return null;
  }
}

export async function fetchPushConfig(): Promise<{
  configured: boolean;
  publicKey: string | null;
}> {
  const inlineKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
  try {
    const res = await fetch("/api/push/config", { cache: "no-store" });
    if (res.ok) {
      return (await res.json()) as {
        configured: boolean;
        publicKey: string | null;
      };
    }
  } catch {
    // fallback below
  }
  return { configured: Boolean(inlineKey), publicKey: inlineKey };
}

export async function subscribeDeviceToPush(account: UserAccount): Promise<{
  ok: boolean;
  subscribedRemote: boolean;
  error?: string;
}> {
  if (!("Notification" in window)) {
    return {
      ok: false,
      subscribedRemote: false,
      error: "Notifications not supported in this browser.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      subscribedRemote: false,
      error: "Notification permission was denied.",
    };
  }

  const reg = await registerZgymServiceWorker();
  if (!reg) {
    return { ok: true, subscribedRemote: false };
  }

  const config = await fetchPushConfig();
  if (!config.configured || !config.publicKey || !("PushManager" in window)) {
    return { ok: true, subscribedRemote: false };
  }

  try {
    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          config.publicKey
        ) as BufferSource,
      }));

    const json = sub.toJSON();
    await syncPushSubscriptionToSupabase(account, json);
    return { ok: true, subscribedRemote: true };
  } catch (err) {
    return {
      ok: true,
      subscribedRemote: false,
      error: err instanceof Error ? err.message : "Failed to subscribe",
    };
  }
}

export async function unsubscribeDeviceFromPush(
  account: UserAccount
): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager?.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    await deletePushSubscriptionFromSupabase(account, endpoint);
  }
}

export async function showLocalServiceWorkerAlert(
  title: string,
  body: string
): Promise<void> {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }
  const reg = await registerZgymServiceWorker();
  if (reg && reg.showNotification) {
    await reg.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
    });
  }
}

export async function triggerPeerPush(params: {
  familyCode: string;
  senderName: string;
  title: string;
  body: string;
  url?: string;
}): Promise<void> {
  try {
    await fetch("/api/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  } catch {
    // non-fatal
  }
}
