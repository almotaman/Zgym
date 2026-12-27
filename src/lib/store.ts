import {
  FamilyProfile,
  FoodItem,
  GymSession,
  MealSubmission,
  PlannedMeal,
} from "@/types/zgym";
import { generateMealPlan } from "@/lib/mealPlanner";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

const STORAGE_KEY = "zgym_state_v1";

export interface ZgymState {
  profile: FamilyProfile;
  availableFoodIds: string[];
  customFoods: FoodItem[];
  mealPlan: PlannedMeal[];
  submissions: MealSubmission[];
  gymSessions: GymSession[];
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

// Clean inline SVG illustrations for seeded demo items so there are zero broken images
const DEMO_MEAL_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
    <rect width="800" height="520" fill="#f3f1ec"/>
    <circle cx="400" cy="260" r="190" fill="#ffffff" stroke="#d9d4c7" stroke-width="6"/>
    <circle cx="400" cy="260" r="158" fill="#faf9f6"/>
    <ellipse cx="330" cy="230" rx="74" ry="52" fill="#d97736"/>
    <ellipse cx="330" cy="230" rx="58" ry="38" fill="#e59254"/>
    <circle cx="470" cy="220" r="52" fill="#f4efe2" stroke="#e2dac6" stroke-width="3"/>
    <circle cx="420" cy="325" r="34" fill="#e2b45a"/>
    <circle cx="475" cy="315" r="28" fill="#d9a548"/>
    <circle cx="340" cy="325" r="30" fill="#4f9b5e"/>
    <text x="400" y="485" font-family="sans-serif" font-size="22" font-weight="600" fill="#3f3f46" text-anchor="middle">Sample Proof: Chicken, White Rice &amp; Roasted Potatoes</text>
  </svg>`
)}`;

export function createInitialState(): ZgymState {
  const profile: FamilyProfile = {
    familyCode: "ZGYM-FAM-2026",
    userName: "You",
    brotherName: "Brother",
    peers: ["You", "Brother"],
    maintenanceCalories: 2600,
    deficitCalories: 500,
    dailyTargetCalories: 2100,
    streakDays: 4,
    disciplinePoints: 80,
  };

  const mealPlan = generateMealPlan(
    profile.dailyTargetCalories,
    DEFAULT_PANTRY_IDS
  );

  const oneHourAgo = "2026-12-27T11:30:00.000Z";
  const fourHoursAgo = "2026-12-27T08:30:00.000Z";
  const fiveHoursAgo = "2026-12-27T07:30:00.000Z";

  const submissions: MealSubmission[] = [
    {
      id: "sub-demo-pending",
      familyCode: profile.familyCode,
      authorName: profile.userName,
      slot: "Lunch",
      expectedTag: "Chicken Breast, White Rice & Potatoes",
      expectedCalories: 680,
      photoDataUrl: DEMO_MEAL_SVG,
      notes: "200g grilled chicken, 160g rice, 180g air-fried potatoes. Zero oil!",
      status: "pending",
      createdAt: oneHourAgo,
    },
    {
      id: "sub-demo-brother-breakfast",
      familyCode: profile.familyCode,
      authorName: profile.brotherName,
      slot: "Breakfast",
      expectedTag: "Egg Whites, Whole Wheat Bread & Greek Yogurt",
      expectedCalories: 460,
      photoDataUrl: DEMO_MEAL_SVG,
      notes: "Quick breakfast before work. Still owe Lunch photo.",
      status: "approved",
      reviewerName: profile.userName,
      reviewerComment: "Clean breakfast. Waiting on your lunch photo!",
      createdAt: fourHoursAgo,
      reviewedAt: fourHoursAgo,
    },
    {
      id: "sub-demo-approved",
      familyCode: profile.familyCode,
      authorName: profile.userName,
      slot: "Breakfast",
      expectedTag: "Whole Eggs, Rolled Oats & Banana",
      expectedCalories: 510,
      photoDataUrl: DEMO_MEAL_SVG,
      notes: "3 boiled eggs + 60g oats with banana.",
      status: "approved",
      reviewerName: profile.brotherName,
      reviewerComment: "Clean plate. Portions look exact. Keep the streak going!",
      createdAt: fiveHoursAgo,
      reviewedAt: fiveHoursAgo,
    },
  ];

  const gymSessions: GymSession[] = [
    {
      id: "gym-demo-1",
      familyCode: profile.familyCode,
      authorName: profile.userName,
      title: "Upper Body Push + Incline Walk",
      workoutType: "Strength",
      durationMinutes: 55,
      caloriesBurned: 410,
      exercises: [
        { name: "Incline Dumbbell Press", sets: 4, reps: "8-10", weightKg: 28 },
        { name: "Overhead Shoulder Press", sets: 3, reps: "10", weightKg: 40 },
        { name: "Cable Tricep Pushdown", sets: 3, reps: "12", weightKg: 25 },
      ],
      status: "approved",
      reviewerComment: "Solid upper session.",
      createdAt: fiveHoursAgo,
    },
  ];

  return {
    profile,
    availableFoodIds: DEFAULT_PANTRY_IDS,
    customFoods: [],
    mealPlan,
    submissions,
    gymSessions,
  };
}

export function loadLocalState(): ZgymState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as ZgymState;
  } catch {
    return createInitialState();
  }
}

export function saveLocalState(state: ZgymState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors if localStorage is full
  }
}

export async function syncSubmissionToSupabase(
  submission: MealSubmission
): Promise<void> {
  if (!isSupabaseConfigured) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  await supabase.from("meal_submissions").upsert({
    id: submission.id,
    family_code: submission.familyCode,
    author_name: submission.authorName,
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
}

export async function fetchSubmissionsFromSupabase(
  familyCode: string
): Promise<MealSubmission[] | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("meal_submissions")
    .select("*")
    .eq("family_code", familyCode)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) return null;

  return data.map((row) => ({
    id: row.id,
    familyCode: row.family_code,
    authorName: row.author_name,
    slot: row.slot,
    expectedTag: row.expected_tag,
    expectedCalories: row.expected_calories,
    photoDataUrl: row.photo_data_url,
    notes: row.notes ?? "",
    status: row.status,
    reviewerName: row.reviewer_name ?? undefined,
    reviewerComment: row.reviewer_comment ?? undefined,
    punishment: row.punishment ?? undefined,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? undefined,
  }));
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

  return {
    id: data.id,
    familyCode: data.family_code,
    authorName: data.author_name,
    slot: data.slot,
    expectedTag: data.expected_tag,
    expectedCalories: data.expected_calories,
    photoDataUrl: data.photo_data_url,
    notes: data.notes ?? "",
    status: data.status,
    reviewerName: data.reviewer_name ?? undefined,
    reviewerComment: data.reviewer_comment ?? undefined,
    punishment: data.punishment ?? undefined,
    createdAt: data.created_at,
    reviewedAt: data.reviewed_at ?? undefined,
  };
}
