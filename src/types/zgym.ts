export type FoodCategory =
  | "Protein"
  | "Carb"
  | "Vegetable"
  | "Fruit"
  | "Dairy & Eggs"
  | "Fat & Sauce"
  | "Temptation";

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  defaultServingG: number;
  unitLabel: string;
}

export type MealSlot = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface PlannedIngredient {
  foodId: string;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface PlannedMeal {
  id: string;
  slot: MealSlot;
  title: string;
  ingredients: PlannedIngredient[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  prepSteps: string[];
}

export type ReviewStatus = "pending" | "approved" | "commented" | "rejected";

export type PunishmentSeverity = "light" | "medium" | "heavy";
export type PunishmentStatus = "active" | "proof_submitted" | "cleared";

export interface Punishment {
  id: string;
  title: string;
  description: string;
  exerciseSummary: string;
  severity: PunishmentSeverity;
  offenseFood: string;
  extraCaloriesEstimate: number;
  status: PunishmentStatus;
  proofPhotoDataUrl?: string;
  proofNote?: string;
  assignedAt: string;
  clearedAt?: string;
}

export interface MealSubmission {
  id: string;
  familyCode: string;
  authorName: string;
  slot: MealSlot;
  expectedTag: string;
  expectedCalories: number;
  photoDataUrl: string;
  notes: string;
  status: ReviewStatus;
  reviewerName?: string;
  reviewerComment?: string;
  punishment?: Punishment;
  createdAt: string;
  reviewedAt?: string;
}

export interface GymExercise {
  name: string;
  sets: number;
  reps: string;
  weightKg: number;
}

export interface GymSession {
  id: string;
  familyCode: string;
  authorName: string;
  title: string;
  workoutType: "Strength" | "Cardio" | "HIIT" | "Punishment Burn";
  durationMinutes: number;
  caloriesBurned: number;
  exercises: GymExercise[];
  photoDataUrl?: string;
  status: "pending" | "approved";
  reviewerComment?: string;
  createdAt: string;
}

export interface FamilyProfile {
  familyCode: string;
  userName: string;
  brotherName: string;
  peers: string[];
  maintenanceCalories: number;
  deficitCalories: number;
  dailyTargetCalories: number;
  streakDays: number;
  disciplinePoints: number;
}

export type ActiveRole = "athlete" | "reviewer";

