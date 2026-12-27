"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  ChefHat,
  Dumbbell,
  Gavel,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import FamilyReviewTab from "@/components/FamilyReviewTab";
import GymPunishmentsTab from "@/components/GymPunishmentsTab";
import MealPlannerTab from "@/components/MealPlannerTab";
import SnapMealTab from "@/components/SnapMealTab";
import { generateMealPlan } from "@/lib/mealPlanner";
import {
  ZgymState,
  createInitialState,
  fetchSubmissionsFromSupabase,
  loadLocalState,
  saveLocalState,
  syncSubmissionToSupabase,
} from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  GymExercise,
  GymSession,
  MealSlot,
  MealSubmission,
  PlannedMeal,
  Punishment,
} from "@/types/zgym";

type TabId = "planner" | "snap" | "review" | "gym";

export default function HomePage() {
  const [state, setState] = useState<ZgymState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("planner");
  const [activeMember, setActiveMember] = useState<string>("You");
  const [preselectedMeal, setPreselectedMeal] = useState<PlannedMeal | null>(
    null
  );

  useEffect(() => {
    let active = true;
    const syncRemote = (familyCode: string) => {
      if (!isSupabaseConfigured) return;
      fetchSubmissionsFromSupabase(familyCode).then((remote) => {
        if (active && remote && remote.length > 0) {
          setState((prev) => {
            const next = { ...prev, submissions: remote };
            saveLocalState(next);
            return next;
          });
        }
      });
    };

    Promise.resolve().then(() => {
      if (!active) return;
      const local = loadLocalState();
      setState(local);
      setHydrated(true);
      syncRemote(local.profile.familyCode);
    });

    const interval = isSupabaseConfigured
      ? setInterval(() => syncRemote(state.profile.familyCode), 15000)
      : null;

    return () => {
      active = false;
      if (interval) clearInterval(interval);
    };
  }, [state.profile.familyCode]);

  const updateState = (updater: (prev: ZgymState) => ZgymState) => {
    setState((prev) => {
      const next = updater(prev);
      saveLocalState(next);
      return next;
    });
  };

  const pendingReviewsCount = state.submissions.filter(
    (s) => s.status === "pending"
  ).length;
  const activePunishmentsCount = state.submissions.filter(
    (s) => s.punishment && s.punishment.status !== "cleared"
  ).length;

  const handleUpdateDeficit = (maintenance: number, deficit: number) => {
    const dailyTarget = Math.max(1200, maintenance - deficit);
    updateState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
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
      return { ...prev, availableFoodIds: nextIds };
    });
  };

  const handleGeneratePlan = () => {
    updateState((prev) => ({
      ...prev,
      mealPlan: generateMealPlan(
        prev.profile.dailyTargetCalories,
        prev.availableFoodIds,
        prev.customFoods
      ),
    }));
  };

  const handleSnapMealFromPlan = (meal: PlannedMeal) => {
    setPreselectedMeal(meal);
    setActiveTab("snap");
  };

  const handleSubmitMeal = (payload: {
    slot: MealSlot;
    expectedTag: string;
    expectedCalories: number;
    photoDataUrl: string;
    notes: string;
  }): MealSubmission => {
    const submission: MealSubmission = {
      id: `sub-${Date.now()}`,
      familyCode: state.profile.familyCode,
      authorName: activeMember,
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

    syncSubmissionToSupabase(submission);
    return submission;
  };

  const handleApprove = (submissionId: string, comment: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => {
      const submissions = prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "approved",
          reviewerName: activeMember,
          reviewerComment: comment,
          reviewedAt: new Date().toISOString(),
        };
        return updatedSub;
      });
      return {
        ...prev,
        submissions,
        profile: {
          ...prev.profile,
          streakDays: prev.profile.streakDays + 1,
          disciplinePoints: prev.profile.disciplinePoints + 10,
        },
      };
    });
    if (updatedSub) syncSubmissionToSupabase(updatedSub);
  };

  const handleComment = (submissionId: string, comment: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => {
      const submissions = prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "commented",
          reviewerName: activeMember,
          reviewerComment: comment,
          reviewedAt: new Date().toISOString(),
        };
        return updatedSub;
      });
      return {
        ...prev,
        submissions,
        profile: {
          ...prev.profile,
          disciplinePoints: Math.max(0, prev.profile.disciplinePoints - 5),
        },
      };
    });
    if (updatedSub) syncSubmissionToSupabase(updatedSub);
  };

  const handleRejectAndPunish = (
    submissionId: string,
    comment: string,
    punishmentInput: Omit<Punishment, "id" | "assignedAt" | "status">
  ) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => {
      const submissions = prev.submissions.map((s) => {
        if (s.id !== submissionId) return s;
        updatedSub = {
          ...s,
          status: "rejected",
          reviewerName: activeMember,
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
      });
      return {
        ...prev,
        submissions,
        profile: {
          ...prev.profile,
          streakDays: 0,
          disciplinePoints: Math.max(0, prev.profile.disciplinePoints - 20),
        },
      };
    });
    if (updatedSub) syncSubmissionToSupabase(updatedSub);
  };

  const handleSubmitPunishmentProof = (
    submissionId: string,
    photoDataUrl: string,
    note: string
  ) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => {
      const submissions = prev.submissions.map((s) => {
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
      });
      return { ...prev, submissions };
    });
    if (updatedSub) syncSubmissionToSupabase(updatedSub);
  };

  const handleClearPunishment = (submissionId: string) => {
    let updatedSub: MealSubmission | undefined;
    updateState((prev) => {
      const submissions = prev.submissions.map((s) => {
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
      });
      return {
        ...prev,
        submissions,
        profile: {
          ...prev.profile,
          disciplinePoints: prev.profile.disciplinePoints + 15,
        },
      };
    });
    if (updatedSub) syncSubmissionToSupabase(updatedSub);
  };

  const handleLogGymSession = (payload: {
    title: string;
    workoutType: GymSession["workoutType"];
    durationMinutes: number;
    caloriesBurned: number;
    exercises: GymExercise[];
  }) => {
    const newSession: GymSession = {
      id: `gym-${Date.now()}`,
      familyCode: state.profile.familyCode,
      authorName: activeMember,
      title: payload.title,
      workoutType: payload.workoutType,
      durationMinutes: payload.durationMinutes,
      caloriesBurned: payload.caloriesBurned,
      exercises: payload.exercises,
      status: "approved",
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      gymSessions: [newSession, ...prev.gymSessions],
      profile: {
        ...prev.profile,
        disciplinePoints: prev.profile.disciplinePoints + 10,
      },
    }));
  };

  const peerList = state.profile.peers || ["You", "Brother"];
  const otherPeer =
    peerList.find((p) => p !== activeMember) || state.profile.brotherName;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">Zg</div>
            <div>
              <div className="brand-name">Zgym</div>
              <div className="brand-sub mono">
                {hydrated ? state.profile.dailyTargetCalories : 2100} kcal •{" "}
                {hydrated ? state.profile.streakDays : 4} streak
              </div>
            </div>
          </div>

          <div className="role-switcher" aria-label="Switch active peer">
            {peerList.map((peer, idx) => (
              <button
                key={peer}
                type="button"
                className={`role-btn ${activeMember === peer ? "active" : ""}`}
                onClick={() => setActiveMember(peer)}
              >
                {idx === 0 ? <UserCheck size={14} /> : <Users size={14} />}
                {peer}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="main-container">
        {!isSupabaseConfigured && (
          <div className="alert-banner alert-warn">
            <span>
              <strong>Local Mode:</strong> Data saves on this phone only. Add
              Supabase keys in Cloudflare to sync across phones.
            </span>
          </div>
        )}

        {activePunishmentsCount > 0 && activeTab !== "gym" && (
          <div className="alert-banner alert-danger">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Gavel size={16} />
              <span>
                <strong>{activePunishmentsCount} Gym Tax Active</strong>
              </span>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setActiveTab("gym")}
            >
              Clear Now
            </button>
          </div>
        )}

        {activeTab === "planner" && (
          <MealPlannerTab
            profile={state.profile}
            availableFoodIds={state.availableFoodIds}
            customFoods={state.customFoods}
            mealPlan={state.mealPlan}
            onUpdateDeficit={handleUpdateDeficit}
            onToggleIngredient={handleToggleIngredient}
            onGeneratePlan={handleGeneratePlan}
            onSnapMeal={handleSnapMealFromPlan}
          />
        )}

        {activeTab === "snap" && (
          <SnapMealTab
            mealPlan={state.mealPlan}
            preselectedMeal={preselectedMeal}
            activeMember={activeMember}
            peerName={otherPeer}
            onSubmitMeal={handleSubmitMeal}
          />
        )}

        {activeTab === "review" && (
          <FamilyReviewTab
            activeMember={activeMember}
            peers={peerList}
            submissions={state.submissions}
            onApprove={handleApprove}
            onComment={handleComment}
            onRejectAndPunish={handleRejectAndPunish}
            onClearPunishment={handleClearPunishment}
          />
        )}

        {activeTab === "gym" && (
          <GymPunishmentsTab
            submissions={state.submissions}
            gymSessions={state.gymSessions}
            onSubmitPunishmentProof={handleSubmitPunishmentProof}
            onLogGymSession={handleLogGymSession}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="bottom-nav-inner">
          <button
            type="button"
            className={`bottom-nav-btn ${
              activeTab === "planner" ? "active" : ""
            }`}
            onClick={() => setActiveTab("planner")}
          >
            <ChefHat size={20} />
            <span>Plan</span>
          </button>

          <button
            type="button"
            className={`bottom-nav-btn ${activeTab === "snap" ? "active" : ""}`}
            onClick={() => setActiveTab("snap")}
          >
            <Camera size={20} />
            <span>Snap</span>
          </button>

          <button
            type="button"
            className={`bottom-nav-btn ${
              activeTab === "review" ? "active" : ""
            }`}
            onClick={() => setActiveTab("review")}
          >
            <ShieldCheck size={20} />
            <span>Peers</span>
            {pendingReviewsCount > 0 && (
              <span className="nav-dot amber">{pendingReviewsCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`bottom-nav-btn ${activeTab === "gym" ? "active" : ""}`}
            onClick={() => setActiveTab("gym")}
          >
            <Dumbbell size={20} />
            <span>Gym</span>
            {activePunishmentsCount > 0 && (
              <span className="nav-dot danger">{activePunishmentsCount}</span>
            )}
          </button>
        </div>
      </nav>
    </div>
  );
}
