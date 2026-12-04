export interface Profile {
  id: string;
  full_name: string;
  target_kcal: number;
  target_carbs_g: number;
  target_protein_g: number;
  target_fats_g: number;
  target_water_ml: number;
  plan_allergies?: string | null;
  plan_dislikes?: string | null;
  plan_objective?: string | null;
  plan_pathologies?: string | null;
  has_desayuno?: boolean;
  has_merienda?: boolean;
  colaciones_count?: number;
  plan_uploaded_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WaterLog {
  log_date: string;
  amount_ml: number;
  target_ml: number;
}

export interface Food {
  id: string;
  name: string;
  category: string;
  brand?: string | null;
  barcode?: string | null;
  serving_size_g: number;
  energy_kcal: number;
  proteins_g: number;
  total_carbs_g: number;
  total_fats_g: number;
  saturated_fats_g?: number;
  sugars_g?: number;
  fiber_g: number;
  sodium_mg: number;
  calcium_mg?: number;
  iron_mg?: number;
  potassium_mg?: number;
  zinc_mg?: number;
  vitamin_c_mg?: number;
  source?: string;
  unit_label?: string | null;
  unit_weight_g?: number | null;
  is_official: boolean;
  created_at?: string;
}

export interface RecipeIngredientInput {
  food: Food;
  weight_g: number;
  inputMode?: 'grams' | 'unit';
  unitQty?: number;
}

export interface Recipe {
  id?: string;
  user_id?: string;
  title: string;
  description?: string | null;
  servings: number;
  meal_type: MealType;
  ingredients: RecipeIngredientInput[];
  created_at?: string;
  updated_at?: string;
}

export type MealType = 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'colación';

export interface NutritionPerServing {
  energy_kcal: number;
  proteins_g: number;
  total_carbs_g: number;
  total_fats_g: number;
  fiber_g: number;
  sodium_mg: number;
}

export interface RecipeNutritionSummary {
  totalWeightG: number;
  servings: number;
  totalNutrition: NutritionPerServing;
  perServingNutrition: NutritionPerServing;
  alerts: NutritionAlert[];
  adequacy: MealAdequacy;
}

export interface NutritionAlert {
  id: string;
  label: string;
  type: 'success' | 'warning' | 'info' | 'danger';
  description: string;
}

export interface MealAdequacy {
  mealType: MealType;
  targetKcalMeal: number;
  actualKcalServing: number;
  percentage: number;
  kcalStatus: 'optimal' | 'moderate' | 'deviated';
  targetProteinMeal: number;
  actualProteinServing: number;
  proteinPercentage: number;
  proteinStatus: 'optimal' | 'moderate' | 'deviated';
  status: 'optimal' | 'moderate' | 'deviated';
  statusLabel: string;
}
