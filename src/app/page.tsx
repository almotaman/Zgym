"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, SlidersHorizontal, Users } from "lucide-react";
import GoalsView from "@/components/GoalsView";
import OnboardingAccount from "@/components/OnboardingAccount";
import PeerView from "@/components/PeerView";
import PushPromptBanner from "@/components/PushPromptBanner";
import SnapMainView from "@/components/SnapMainView";
import { generateMealPlan } from "@/lib/mealPlanner";
import {
  showLocalServiceWorkerAlert,
  triggerPeerPush,
} from "@/lib/pushClient";
import {
  ZgymAppState,
  createInitialAppState,
  fetchFamilyFeedFromSupabase,
  fetchUserProfileByAuthId,
  loadLocalAppState,
  saveLocalAppState,
  syncAccountProfileToSupabase,
  syncSubmissionToSupabase,
} from "@/lib/store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { MealSlot, MealSubmission, Punishment } from "@/types/zgym";

type ActiveView = "snap" | "peer" | "goals";

export default function HomePage() {
  const [state, setState] = useState<ZgymAppState>(() =>
    createInitialAppState()
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>("snap");
  const [joinCodeFromUrl, setJoinCodeFromUrl] = useState("");
  const [editingAccount, setEditingAccount] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const lastDigestRef = useRef<string>("");
  const seenKeysRef = useRef<Set<string>>(new Set());
  const initialSyncDoneRef = useRef(false);

  const pullLiveFeed = useCallback(async (familyCode: string, selfName?: string) => {
    if (!isSupabaseConfigured || !familyCode.trim()) return;
    const result = await fetchFamilyFeedFromSupabase(familyCode);
    if (!result) return;

    const digest = JSON.stringify([
      result.submissions.map((s) => `${s.id}:${s.status}:${s.punishment?.status || ""}:${s.reviewedAt || ""}`),
      result.peerProfiles.map((p) => `${p.name}:${p.dailyTargetCalories}:${p.updatedAt}`),
    ]);

    setLastSyncedAt(
      new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );

    if (digest === lastDigestRef.current) return;
    lastDigestRef.current = digest;

    const meLower = (selfName || "").trim().toLowerCase();
    if (initialSyncDoneRef.current) {
      for (const s of result.submissions) {
        const key = `${s.id}:${s.status}:${s.punishment?.status || ""}`;
        if (!seenKeysRef.current.has(key)) {
          const isOtherAuthor = s.authorName.trim().toLowerCase() !== meLower;
          if (isOtherAuthor && s.status === "pending") {
            showLocalServiceWorkerAlert(
              `${s.authorName} snapped ${s.slot}`,
              `Supposed to be: ${s.expectedTag}`
            );
          } else if (!isOtherAuthor && s.status === "rejected" && s.punishment?.status === "active") {
            showLocalServiceWorkerAlert(
              "Gym Tax Punishment Assigned!",
              `${s.punishment.title}: ${s.punishment.exerciseSummary}`
            );
          } else if (!isOtherAuthor && s.status === "approved") {
            showLocalServiceWorkerAlert(
              `${s.reviewerName || "Peer"} approved your ${s.slot}`,
              s.reviewerComment || "Keep going!"
            );
          }
        }
      }
    }
    seenKeysRef.current = new Set(
      result.submissions.map(
        (s) => `${s.id}:${s.status}:${s.punishment?.status || ""}`
      )
    );
    initialSyncDoneRef.current = true;

    setState((prev) => {
      const next: ZgymAppState = {
        ...prev,
        submissions: result.submissions,
        peerProfiles: result.peerProfiles,
      };
      saveLocalAppState(next);
      return next;
    });
  }, []);

  // Initial hydration + OAuth session restore + URL ?join=CODE check
  useEffect(() => {
    let active = true;
    const supabase = getSupabaseClient();

    async function restoreOAuthUser(
      userId: string,
      email: string | null,
      metadataName: string
    ) {
      if (!active) return;
      setAuthUserId(userId);
      setAuthEmail(email);

      const saved = await fetchUserProfileByAuthId(userId);
      if (!active) return;

      if (saved && saved.account.name) {
        setState((prev) => {
          const nextAccount = {
            ...prev.account,
            ...saved.account,
          };
          const nextFoodIds = saved.availableFoodIds || prev.availableFoodIds;
          const next: ZgymAppState = {
            ...prev,
            account: nextAccount,
            availableFoodIds: nextFoodIds,
            mealPlan: generateMealPlan(
              nextAccount.dailyTargetCalories,
              nextFoodIds,
              prev.customFoods
            ),
          };
          saveLocalAppState(next);
          return next;
        });

        const code = saved.account.familyCode || "ZG-2026";
        pullLiveFeed(code, saved.account.name);
      } else {
        const pendingJoin =
          window.localStorage.getItem("zgym_pending_join") || "";
        if (pendingJoin) {
          setJoinCodeFromUrl(pendingJoin);
          window.localStorage.removeItem("zgym_pending_join");
        }
        setState((prev) => {
          const nextName = prev.account.name || metadataName;
          const nextCode = pendingJoin || prev.account.familyCode;
          const next: ZgymAppState = {
            ...prev,
            account: {
              ...prev.account,
              id: `auth-${userId}`,
              name: nextName,
              familyCode: nextCode,
            },
          };
          saveLocalAppState(next);
          return next;
        });
      }
    }

    Promise.resolve().then(async () => {
      if (!active) return;
      const local = loadLocalAppState();
      const params = new URLSearchParams(window.location.search);
      const joinParam = params.get("join")?.trim().toUpperCase() || "";

      if (joinParam) {
        setJoinCodeFromUrl(joinParam);
        if (!local.account.onboardingCompleted) {
          local.account.familyCode = joinParam;
        } else if (joinParam !== local.account.familyCode) {
          setEditingAccount(true);
        }
      }

      setState(local);
      setHydrated(true);

      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const user = data.session?.user;
        if (user) {
          const metaName = String(
            user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email?.split("@")[0] ||
              ""
          );
          await restoreOAuthUser(user.id, user.email || null, metaName);
          return;
        }
      }

      if (local.account.onboardingCompleted && isSupabaseConfigured) {
        syncAccountProfileToSupabase(local.account, local.availableFoodIds);
        pullLiveFeed(local.account.familyCode, local.account.name);
      }
    });

    const authSub = supabase?.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user) {
        const metaName = String(
          user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            ""
        );
        restoreOAuthUser(user.id, user.email || null, metaName);
      } else if (active) {
        setAuthUserId(null);
        setAuthEmail(null);
      }
    });

    return () => {
      active = false;
      authSub?.data.subscription.unsubscribe();
    };
  }, [pullLiveFeed]);

  // Automatic Live Sync: Supabase Realtime + 3s silent poll + focus/visibility refresh
  useEffect(() => {
    if (!hydrated || !state.account.onboardingCompleted || !isSupabaseConfigured) {
      return;
    }

    const code = state.account.familyCode.trim().toUpperCase();
    const myName = state.account.name;
    const supabase = getSupabaseClient();

    const channel = supabase
      ? supabase
          .channel(`zgym-${code}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "meal_submissions",
              filter: `family_code=eq.${code}`,
            },
            () => {
              pullLiveFeed(code, myName);
            }
          )
          .subscribe()
      : null;

    const interval = setInterval(() => {
      pullLiveFeed(code, myName);
    }, 3000);

    const handleFocus = () => pullLiveFeed(code, myName);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      if (channel && supabase) supabase.removeChannel(channel);
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [
    hydrated,
    state.account.onboardingCompleted,
    state.account.familyCode,
    state.account.name,
    pullLiveFeed,
  ]);

  const updateState = (updater: (prev: ZgymAppState) => ZgymAppState) => {
    setState((prev) => {
      const next = updater(prev);
      saveLocalAppState(next);
      return next;
    });
  };

  const handleCompleteAccount = async (name: string, familyCode: string) => {
    const cleanCode = familyCode.trim().toUpperCase();
    let updatedAccount = state.account;

    updateState((prev) => {
      updatedAccount = {
        ...prev.account,
        id: authUserId
          ? `auth-${authUserId}`
          : `acc-${name.toLowerCase().replace(/[^a-z0-9]/g, "")}-${cleanCode}`,
        name,
        familyCode: cleanCode,
        onboardingCompleted: true,
      };
      return { ...prev, account: updatedAccount };
    });

    setEditingAccount(false);
    await syncAccountProfileToSupabase(
      updatedAccount,
      state.availableFoodIds,
      authUserId || undefined
    );
    await pullLiveFeed(cleanCode, name);
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    const fresh = createInitialAppState();
    saveLocalAppState(fresh);
    setState(fresh);
    setAuthUserId(null);
    setAuthEmail(null);
    setEditingAccount(false);
  };

  const handleUpdateGoals = (maintenance: number, deficit: number) => {
    const dailyTarget = Math.max(1200, maintenance - deficit);
    updateState((prev) => ({
      ...prev,
      account: {
        ...prev.account,
        maintenanceCalories: maintenance,
        deficitCalories: deficit,
        dailyTargetCalories: dailyTarget,
      },
      mealPlan: generateMealPlan(
        dailyTarget,
        prev.availableFoodIds,
        prev.customFoods
      ),
    }));
  };

  const handleToggleIngredient = (foodId: string) => {
    updateState((prev) => {
      const exists = prev.availableFoodIds.includes(foodId);
      const nextIds = exists
        ? prev.availableFoodIds.filter((id) => id !== foodId)
        : [...prev.availableFoodIds, foodId];
      return {
        ...prev,
        availableFoodIds: nextIds,
        mealPlan: generateMealPlan(
          prev.account.dailyTargetCalories,
          nextIds,
          prev.customFoods
        ),
      };
    });
  };

  const handleSaveGoals = async () => {
    let savedAccount = state.account;
    updateState((prev) => {
      savedAccount = {
        ...prev.account,
        goalsCompleted: true,
      };
      return { ...prev, account: savedAccount };
    });
    setActiveView("snap");
    await syncAccountProfileToSupabase(
      savedAccount,
      state.availableFoodIds,
      authUserId || undefined
    );
    await pullLiveFeed(savedAccount.familyCode, savedAccount.name);
  };

  const handleSubmitMeal = async (payload: {
    slot: MealSlot;
    expectedTag: string;
    expectedCalories: number;
    photoDataUrl: string;
    notes: string;
  }): Promise<MealSubmission> => {
    const submission: MealSubmission = {
      id: `sub-${Date.now()}`,
      familyCode: state.account.familyCode.trim().toUpperCase(),
      authorName: state.account.name.trim(),
      slot: payload.slot,
      expectedTag: payload.expectedTag,
      expectedCalories: payload.expectedCalories,
      photoDataUrl: payload.photoDataUrl,
      notes: payload.notes,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    updateState((prev) => ({
      ...prev,
      submissions: [submission, ...prev.submissions],
    }));

    await syncSubmissionToSupabase(submission);
    triggerPeerPush({
      familyCode: submission.familyCode,
      senderName: submission.authorName,
      title: `${submission.authorName} snapped ${submission.slot}`,
      body: `Supposed to be: ${submission.expectedTag} (${submission.expectedCalories} kcal)`,
      url: `/review?id=${submission.id}`,
    });
    await pullLiveFeed(state.account.familyCode, state.account.name);
    return submission;
  };

  const handleApprove = async (submissionId: string, comment: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "approved",
          reviewerName: prev.account.name,
          reviewerComment: comment,
          reviewedAt: new Date().toISOString(),
        };
        return updatedSub;
      }),
    }));
    if (updatedSub) {
      await syncSubmissionToSupabase(updatedSub);
      triggerPeerPush({
        familyCode: updatedSub.familyCode,
        senderName: state.account.name,
        title: `${state.account.name} approved your ${updatedSub.slot}`,
        body: comment,
        url: "/",
      });
      await pullLiveFeed(state.account.familyCode, state.account.name);
    }
  };

  const handleComment = async (submissionId: string, comment: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "commented",
          reviewerName: prev.account.name,
          reviewerComment: comment,
          reviewedAt: new Date().toISOString(),
        };
        return updatedSub;
      }),
    }));
    if (updatedSub) {
      await syncSubmissionToSupabase(updatedSub);
      triggerPeerPush({
        familyCode: updatedSub.familyCode,
        senderName: state.account.name,
        title: `${state.account.name} commented on your ${updatedSub.slot}`,
        body: comment,
        url: "/",
      });
      await pullLiveFeed(state.account.familyCode, state.account.name);
    }
  };

  const handleRejectAndPunish = async (
    submissionId: string,
    comment: string,
    punishmentInput: Omit<Punishment, "id" | "assignedAt" | "status">
  ) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "rejected",
          reviewerName: prev.account.name,
          reviewerComment: comment,
          reviewedAt: new Date().toISOString(),
          punishment: {
            ...punishmentInput,
            id: `pun-${Date.now()}`,
            status: "active",
            assignedAt: new Date().toISOString(),
          },
        };
        return updatedSub;
      }),
    }));
    if (updatedSub) {
      await syncSubmissionToSupabase(updatedSub);
      triggerPeerPush({
        familyCode: updatedSub.familyCode,
        senderName: state.account.name,
        title: `${state.account.name} assigned a Gym Tax!`,
        body: `${punishmentInput.title}: ${punishmentInput.exerciseSummary}`,
        url: "/",
      });
      await pullLiveFeed(state.account.familyCode, state.account.name);
    }
  };

  const handleSubmitPunishmentProof = async (
    submissionId: string,
    photoDataUrl: string,
    note: string
  ) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => {
        if (s.id !== submissionId || !s.punishment) return s;
        updatedSub = {
          ...s,
          punishment: {
            ...s.punishment,
            status: "proof_submitted",
            proofPhotoDataUrl: photoDataUrl,
            proofNote: note,
          },
        };
        return updatedSub;
      }),
    }));
    if (updatedSub) {
      await syncSubmissionToSupabase(updatedSub);
      triggerPeerPush({
        familyCode: updatedSub.familyCode,
        senderName: state.account.name,
        title: `${state.account.name} uploaded Gym Proof`,
        body: "Tap to verify and clear their Gym Tax.",
        url: "/",
      });
      await pullLiveFeed(state.account.familyCode, state.account.name);
    }
  };

  const handleClearPunishment = async (submissionId: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) => {
        if (s.id !== submissionId || !s.punishment) return s;
        updatedSub = {
          ...s,
          punishment: {
            ...s.punishment,
            status: "cleared",
            clearedAt: new Date().toISOString(),
          },
        };
        return updatedSub;
      }),
    }));
    if (updatedSub) {
      await syncSubmissionToSupabase(updatedSub);
      triggerPeerPush({
        familyCode: updatedSub.familyCode,
        senderName: state.account.name,
        title: `${state.account.name} cleared your Gym Tax!`,
        body: "Debt paid. Keep your streak alive!",
        url: "/",
      });
      await pullLiveFeed(state.account.familyCode, state.account.name);
    }
  };

  if (!hydrated) {
    return (
      <div className="app-shell">
        <div className="main-container empty-state">Loading Zgym...</div>
      </div>
    );
  }

  // Step 1: Create Account
  if (!state.account.onboardingCompleted || editingAccount) {
    return (
      <div className="app-shell" style={{ paddingBottom: 24 }}>
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand">
              <div className="brand-mark">Zg</div>
              <div className="brand-name">Zgym</div>
            </div>
            {state.account.onboardingCompleted && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingAccount(false)}
              >
                Cancel
              </button>
            )}
          </div>
        </header>
        <OnboardingAccount
          initialName={state.account.name}
          initialCode={joinCodeFromUrl || state.account.familyCode}
          isJoiningFromLink={Boolean(joinCodeFromUrl)}
          authEmail={authEmail}
          onCompleteAccount={handleCompleteAccount}
          onSignOut={handleSignOut}
        />
      </div>
    );
  }

  // Step 2: Set Calories & Goals (on initial onboarding)
  if (!state.account.goalsCompleted) {
    return (
      <div className="app-shell" style={{ paddingBottom: 24 }}>
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand">
              <div className="brand-mark">Zg</div>
              <div>
                <div className="brand-name">Zgym</div>
                <div className="brand-sub">
                  {state.account.name} • {state.account.familyCode}
                </div>
              </div>
            </div>
          </div>
        </header>
        <main className="main-container">
          <GoalsView
            account={state.account}
            availableFoodIds={state.availableFoodIds}
            mealPlan={state.mealPlan}
            isOnboarding={true}
            onUpdateGoals={handleUpdateGoals}
            onToggleIngredient={handleToggleIngredient}
            onSaveAndContinue={handleSaveGoals}
          />
        </main>
      </div>
    );
  }

  const me = state.account.name.trim().toLowerCase();
  const mySubmissions = state.submissions.filter(
    (s) => s.authorName.toLowerCase() === me
  );
  const peerNeedsReviewCount = state.submissions.filter(
    (s) =>
      s.authorName.toLowerCase() !== me &&
      (s.status === "pending" || s.punishment?.status === "proof_submitted")
  ).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            style={{ border: "none", background: "transparent", cursor: "pointer", textAlign: "left" }}
            onClick={() => setEditingAccount(true)}
            title="Edit account or family code"
          >
            <div className="brand-mark">Zg</div>
            <div>
              <div className="brand-name">{state.account.name}</div>
              <div className="brand-sub mono">
                {state.account.dailyTargetCalories} kcal • {state.account.familyCode}
              </div>
            </div>
          </button>

          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button
              type="button"
              className={`role-btn ${activeView === "goals" ? "active" : ""}`}
              style={{ border: "1px solid var(--border-subtle)" }}
              onClick={() =>
                setActiveView(activeView === "goals" ? "snap" : "goals")
              }
            >
              <SlidersHorizontal size={14} /> Goals
            </button>

            <button
              type="button"
              className={`role-btn ${activeView === "peer" ? "active" : ""}`}
              style={{ border: "1px solid var(--border-subtle)", position: "relative" }}
              onClick={() =>
                setActiveView(activeView === "peer" ? "snap" : "peer")
              }
            >
              <Users size={14} /> Peer
              {peerNeedsReviewCount > 0 && (
                <span
                  className="badge-count amber"
                  style={{ marginLeft: 2, padding: "0 6px", fontSize: 11 }}
                >
                  {peerNeedsReviewCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {!isSupabaseConfigured && (
          <div className="alert-banner alert-warn">
            <span>
              <strong>Local Mode:</strong> Add Supabase keys in Vercel to sync
              live across phones.
            </span>
          </div>
        )}

        <PushPromptBanner account={state.account} />

        {activeView === "snap" && (
          <SnapMainView
            account={state.account}
            mealPlan={state.mealPlan}
            mySubmissions={mySubmissions}
            onSubmitMeal={handleSubmitMeal}
            onSubmitPunishmentProof={handleSubmitPunishmentProof}
          />
        )}

        {activeView === "goals" && (
          <GoalsView
            account={state.account}
            availableFoodIds={state.availableFoodIds}
            mealPlan={state.mealPlan}
            isOnboarding={false}
            onUpdateGoals={handleUpdateGoals}
            onToggleIngredient={handleToggleIngredient}
            onSaveAndContinue={handleSaveGoals}
          />
        )}

        {activeView === "peer" && (
          <PeerView
            account={state.account}
            submissions={state.submissions}
            peerProfiles={state.peerProfiles}
            lastSyncedAt={lastSyncedAt}
            onApprove={handleApprove}
            onComment={handleComment}
            onRejectAndPunish={handleRejectAndPunish}
            onClearPunishment={handleClearPunishment}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <div
          className="bottom-nav-inner"
          style={{ gridTemplateColumns: "repeat(3, 1fr)" }}
        >
          <button
            type="button"
            className={`bottom-nav-btn ${
              activeView === "snap" ? "active" : ""
            }`}
            onClick={() => setActiveView("snap")}
          >
            <Camera size={20} />
            <span>Snap</span>
          </button>

          <button
            type="button"
            className={`bottom-nav-btn ${
              activeView === "peer" ? "active" : ""
            }`}
            onClick={() => setActiveView("peer")}
          >
            <Users size={20} />
            <span>Peer</span>
            {peerNeedsReviewCount > 0 && (
              <span className="nav-dot amber">{peerNeedsReviewCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`bottom-nav-btn ${
              activeView === "goals" ? "active" : ""
            }`}
            onClick={() => setActiveView("goals")}
          >
            <SlidersHorizontal size={20} />
            <span>Goals</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
