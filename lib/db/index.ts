import { neon } from '@neondatabase/serverless';
import { Food, MealType, Profile, Recipe } from '@/types/nutrition';

export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL no está configurada en las variables de entorno.');
  }
  return neon(databaseUrl);
}

export function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    full_name: String(row.full_name),
    target_kcal: Number(row.target_kcal),
    target_carbs_g: Number(row.target_carbs_g),
    target_protein_g: Number(row.target_protein_g),
    target_fats_g: Number(row.target_fats_g),
    target_water_ml: Number(row.target_water_ml ?? 2500),
    plan_allergies: row.plan_allergies != null ? String(row.plan_allergies) : null,
    plan_dislikes: row.plan_dislikes != null ? String(row.plan_dislikes) : null,
    plan_objective: row.plan_objective != null ? String(row.plan_objective) : null,
    plan_pathologies: row.plan_pathologies != null ? String(row.plan_pathologies) : null,
    has_desayuno: row.has_desayuno !== undefined ? Boolean(row.has_desayuno) : true,
    has_merienda: row.has_merienda !== undefined ? Boolean(row.has_merienda) : true,
    colaciones_count: row.colaciones_count != null ? Number(row.colaciones_count) : 1,
    plan_uploaded_at: row.plan_uploaded_at ? String(row.plan_uploaded_at) : null,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapFood(row: Record<string, unknown>): Food {
  return {
    id: String(row.id),
    name: String(row.name),
    category: String(row.category),
    brand: row.brand != null ? String(row.brand) : null,
    barcode: row.barcode != null ? String(row.barcode) : null,
    serving_size_g: Number(row.serving_size_g),
    energy_kcal: Number(row.energy_kcal),
    proteins_g: Number(row.proteins_g),
    total_carbs_g: Number(row.total_carbs_g),
    total_fats_g: Number(row.total_fats_g),
    saturated_fats_g: Number(row.saturated_fats_g ?? 0),
    sugars_g: Number(row.sugars_g ?? 0),
    fiber_g: Number(row.fiber_g ?? 0),
    sodium_mg: Number(row.sodium_mg ?? 0),
    calcium_mg: Number(row.calcium_mg ?? 0),
    iron_mg: Number(row.iron_mg ?? 0),
    potassium_mg: Number(row.potassium_mg ?? 0),
    zinc_mg: Number(row.zinc_mg ?? 0),
    vitamin_c_mg: Number(row.vitamin_c_mg ?? 0),
    source: row.source != null ? String(row.source) : 'seed',
    unit_label: row.unit_label != null ? String(row.unit_label) : null,
    unit_weight_g: row.unit_weight_g != null ? Number(row.unit_weight_g) : null,
    is_official: Boolean(row.is_official),
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

export function mapRecipe(row: Record<string, unknown>): Recipe {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    title: String(row.title),
    description: row.description != null ? String(row.description) : null,
    servings: Number(row.servings),
    meal_type: (row.meal_type as MealType) || 'almuerzo',
    ingredients: [],
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

