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
  slot: MealSlot | "__PROFILE__" | "__PUSH_SUB__";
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

export interface PeerProfileSnapshot {
  name: string;
  dailyTargetCalories: number;
  maintenanceCalories: number;
  deficitCalories: number;
  updatedAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  familyCode: string;
  maintenanceCalories: number;
  deficitCalories: number;
  dailyTargetCalories: number;
  onboardingCompleted: boolean;
  goalsCompleted: boolean;
}
