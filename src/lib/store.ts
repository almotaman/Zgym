import { FOOD_DATABASE } from "@/data/foods";
import { generateMealPlan } from "@/lib/mealPlanner";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  FoodItem,
  MealSubmission,
  PeerProfileSnapshot,
  PlannedMeal,
  UserAccount,
} from "@/types/zgym";

const STORAGE_KEY = "zgym_v2_state";
export const PROFILE_SLOT = "__PROFILE__" as const;
export const PUSH_SUB_SLOT = "__PUSH_SUB__" as const;

export interface ZgymAppState {
  account: UserAccount;
  availableFoodIds: string[];
  customFoods: FoodItem[];
  mealPlan: PlannedMeal[];
  submissions: MealSubmission[];
  peerProfiles: PeerProfileSnapshot[];
}

export const DEFAULT_PANTRY_IDS = [
  "chicken-breast",
  "white-rice",
  "potatoes",
  "eggs",
  "oats",
  "broccoli",
  "banana",
  "greek-yogurt",
  "olive-oil",
];

export function generateFamilyCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "ZG-";
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function createInitialAppState(): ZgymAppState {
  const account: UserAccount = {
    id: "acc-local",
    name: "",
    familyCode: "ZG-2026",
    maintenanceCalories: 2500,
    deficitCalories: 500,
    dailyTargetCalories: 2000,
    onboardingCompleted: false,
    goalsCompleted: false,
  };

  return {
    account,
    availableFoodIds: DEFAULT_PANTRY_IDS,
    customFoods: [],
    mealPlan: generateMealPlan(
      account.dailyTargetCalories,
      DEFAULT_PANTRY_IDS,
      []
    ),
    submissions: [],
    peerProfiles: [],
  };
}

export function loadLocalAppState(): ZgymAppState {
  if (typeof window === "undefined") return createInitialAppState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAppState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<ZgymAppState>;
    const base = createInitialAppState();
    return {
      ...base,
      ...parsed,
      account: { ...base.account, ...(parsed.account || {}) },
      availableFoodIds: parsed.availableFoodIds || base.availableFoodIds,
      customFoods: parsed.customFoods || [],
      mealPlan:
        parsed.mealPlan && parsed.mealPlan.length > 0
          ? parsed.mealPlan
          : generateMealPlan(
              parsed.account?.dailyTargetCalories || 2000,
              parsed.availableFoodIds || DEFAULT_PANTRY_IDS,
              parsed.customFoods || []
            ),
      submissions: parsed.submissions || [],
      peerProfiles: parsed.peerProfiles || [],
    };
  } catch {
    return createInitialAppState();
  }
}

export function saveLocalAppState(state: ZgymAppState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function mapRowToSubmission(row: Record<string, unknown>): MealSubmission {
  return {
    id: String(row.id),
    familyCode: String(row.family_code),
    authorName: String(row.author_name),
    slot: row.slot as MealSubmission["slot"],
    expectedTag: String(row.expected_tag),
    expectedCalories: Number(row.expected_calories) || 0,
    photoDataUrl: String(row.photo_data_url || ""),
    notes: String(row.notes ?? ""),
    status: row.status as MealSubmission["status"],
    reviewerName: row.reviewer_name ? String(row.reviewer_name) : undefined,
    reviewerComment: row.reviewer_comment
      ? String(row.reviewer_comment)
      : undefined,
    punishment: (row.punishment as MealSubmission["punishment"]) ?? undefined,
    createdAt: String(row.created_at),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
  };
}

export async function syncSubmissionToSupabase(
  submission: MealSubmission
): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from("meal_submissions").upsert({
    id: submission.id,
    family_code: submission.familyCode.trim().toUpperCase(),
    author_name: submission.authorName.trim(),
    slot: submission.slot,
    expected_tag: submission.expectedTag,
    expected_calories: submission.expectedCalories,
    photo_data_url: submission.photoDataUrl,
    notes: submission.notes,
    status: submission.status,
    reviewer_name: submission.reviewerName ?? null,
    reviewer_comment: submission.reviewerComment ?? null,
    punishment: submission.punishment ?? null,
    created_at: submission.createdAt,
    reviewed_at: submission.reviewedAt ?? null,
  });

  return !error;
}

export async function syncAccountProfileToSupabase(
  account: UserAccount,
  availableFoodIds: string[] = DEFAULT_PANTRY_IDS,
  authUserId?: string
): Promise<boolean> {
  if (!isSupabaseConfigured || !account.name.trim()) return false;
  const slug = account.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const code = account.familyCode.trim().toUpperCase();
  const rowId = authUserId
    ? `auth-profile-${authUserId}`
    : `profile-${code}-${slug}`;

  const profileRow: MealSubmission = {
    id: rowId,
    familyCode: code,
    authorName: account.name.trim(),
    slot: PROFILE_SLOT,
    expectedTag: `Goal: ${account.dailyTargetCalories} kcal`,
    expectedCalories: account.dailyTargetCalories,
    photoDataUrl: "",
    notes: JSON.stringify({
      maintenanceCalories: account.maintenanceCalories,
      deficitCalories: account.deficitCalories,
      dailyTargetCalories: account.dailyTargetCalories,
      availableFoodIds,
      goalsCompleted: account.goalsCompleted,
    }),
    status: "approved",
    createdAt: new Date().toISOString(),
  };

  return syncSubmissionToSupabase(profileRow);
}

export async function fetchUserProfileByAuthId(authUserId: string): Promise<{
  account: Partial<UserAccount>;
  availableFoodIds?: string[];
} | null> {
  if (!isSupabaseConfigured || !authUserId) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("meal_submissions")
    .select("*")
    .eq("id", `auth-profile-${authUserId}`)
    .maybeSingle();

  if (error || !data) return null;

  let maintenance = 2500;
  let deficit = 500;
  let dailyTarget = Number(data.expected_calories) || 2000;
  let availableFoodIds: string[] | undefined;
  let goalsCompleted = true;

  try {
    const parsed = JSON.parse(String(data.notes || "{}"));
    if (parsed.maintenanceCalories) maintenance = parsed.maintenanceCalories;
    if (parsed.deficitCalories) deficit = parsed.deficitCalories;
    if (parsed.dailyTargetCalories) dailyTarget = parsed.dailyTargetCalories;
    if (Array.isArray(parsed.availableFoodIds)) {
      availableFoodIds = parsed.availableFoodIds;
    }
    if (typeof parsed.goalsCompleted === "boolean") {
      goalsCompleted = parsed.goalsCompleted;
    }
  } catch {
    // ignore JSON parse issues
  }

  return {
    account: {
      id: `auth-${authUserId}`,
      name: String(data.author_name || ""),
      familyCode: String(data.family_code || "ZG-2026"),
      maintenanceCalories: maintenance,
      deficitCalories: deficit,
      dailyTargetCalories: dailyTarget,
      onboardingCompleted: true,
      goalsCompleted,
    },
    availableFoodIds,
  };
}

function hashEndpoint(endpoint: string): string {
  let h = 0;
  for (let i = 0; i < endpoint.length; i++) {
    h = (h * 31 + endpoint.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

export async function syncPushSubscriptionToSupabase(
  account: UserAccount,
  subscription: PushSubscriptionJSON
): Promise<boolean> {
  if (!isSupabaseConfigured || !account.name.trim() || !subscription.endpoint) {
    return false;
  }
  const slug = account.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const code = account.familyCode.trim().toUpperCase();
  const subRow: MealSubmission = {
    id: `push-${code}-${slug}-${hashEndpoint(subscription.endpoint)}`,
    familyCode: code,
    authorName: account.name.trim(),
    slot: PUSH_SUB_SLOT,
    expectedTag: "Push Subscription",
    expectedCalories: 0,
    photoDataUrl: "",
    notes: JSON.stringify(subscription),
    status: "approved",
    createdAt: new Date().toISOString(),
  };

  return syncSubmissionToSupabase(subRow);
}

export async function deletePushSubscriptionFromSupabase(
  account: UserAccount,
  endpoint: string
): Promise<void> {
  if (!isSupabaseConfigured || !account.name.trim() || !endpoint) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const slug = account.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const code = account.familyCode.trim().toUpperCase();
  const id = `push-${code}-${slug}-${hashEndpoint(endpoint)}`;
  await supabase.from("meal_submissions").delete().eq("id", id);
}

export async function fetchFamilyFeedFromSupabase(familyCode: string): Promise<{
  submissions: MealSubmission[];
  peerProfiles: PeerProfileSnapshot[];
} | null> {
  if (!isSupabaseConfigured || !familyCode.trim()) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("meal_submissions")
    .select("*")
    .eq("family_code", familyCode.trim().toUpperCase())
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data) return null;

  const rows = data.map((r) => mapRowToSubmission(r as Record<string, unknown>));
  const submissions: MealSubmission[] = [];
  const profileMap = new Map<string, PeerProfileSnapshot>();

  for (const row of rows) {
    if (row.slot === PUSH_SUB_SLOT) {
      continue;
    } else if (row.slot === PROFILE_SLOT) {
      let maintenance = 2500;
      let deficit = 500;
      try {
        const parsed = JSON.parse(row.notes || "{}");
        if (parsed.maintenanceCalories) maintenance = parsed.maintenanceCalories;
        if (parsed.deficitCalories) deficit = parsed.deficitCalories;
      } catch {
        // ignore JSON parse issues
      }
      if (!profileMap.has(row.authorName)) {
        profileMap.set(row.authorName, {
          name: row.authorName,
          dailyTargetCalories: row.expectedCalories,
          maintenanceCalories: maintenance,
          deficitCalories: deficit,
          updatedAt: row.createdAt,
        });
      }
    } else {
      submissions.push(row);
    }
  }

  return {
    submissions,
    peerProfiles: Array.from(profileMap.values()),
  };
}

export async function fetchSubmissionByIdFromSupabase(
  id: string
): Promise<MealSubmission | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("meal_submissions")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return mapRowToSubmission(data as Record<string, unknown>);
}

export function computePeerStats(
  peerName: string,
  submissions: MealSubmission[],
  peerProfiles: PeerProfileSnapshot[]
) {
  const mine = submissions.filter(
    (s) => s.authorName.toLowerCase() === peerName.toLowerCase()
  );
  const approved = mine.filter((s) => s.status === "approved").length;
  const commented = mine.filter((s) => s.status === "commented").length;
  const rejected = mine.filter((s) => s.status === "rejected").length;
  const clearedTaxes = mine.filter(
    (s) => s.punishment && s.punishment.status === "cleared"
  ).length;
  const activeTaxes = mine.filter(
    (s) => s.punishment && s.punishment.status !== "cleared"
  ).length;

  let streak = 0;
  for (const s of mine) {
    if (s.status === "approved") streak++;
    else if (s.status === "rejected") break;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCalories = mine
    .filter((s) => s.createdAt.slice(0, 10) === todayStr)
    .reduce((sum, s) => sum + s.expectedCalories, 0);

  const profile = peerProfiles.find(
    (p) => p.name.toLowerCase() === peerName.toLowerCase()
  );

  const points = Math.max(
    0,
    approved * 10 + clearedTaxes * 15 - commented * 5 - rejected * 20
  );

  return {
    name: peerName,
    dailyTargetCalories: profile?.dailyTargetCalories || 2000,
    todayCalories,
    approved,
    streak,
    clearedTaxes,
    activeTaxes,
    points,
    totalMeals: mine.length,
  };
}

export function getAllCatalogFoods(customFoods: FoodItem[] = []): FoodItem[] {
  return [...FOOD_DATABASE, ...customFoods];
}
