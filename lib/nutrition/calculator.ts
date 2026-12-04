import {
  RecipeIngredientInput,
  NutritionPerServing,
  NutritionAlert,
  MealAdequacy,
  MealType,
  RecipeNutritionSummary,
  Profile,
} from '@/types/nutrition';

/**
 * Calcula la composición nutricional total de una lista de ingredientes y la porción final según el rinde.
 */
export function calculateRecipeNutrition(
  ingredients: RecipeIngredientInput[],
  servings: number,
  mealType: MealType = 'almuerzo',
  profile?: Profile | null
): RecipeNutritionSummary {
  const safeServings = Math.max(1, servings);

  let totalWeightG = 0;
  const totalNutrition: NutritionPerServing = {
    energy_kcal: 0,
    proteins_g: 0,
    total_carbs_g: 0,
    total_fats_g: 0,
    fiber_g: 0,
    sodium_mg: 0,
  };

  ingredients.forEach(({ food, weight_g }) => {
    const factor = Math.max(0, weight_g) / 100;
    totalWeightG += weight_g;

    totalNutrition.energy_kcal += food.energy_kcal * factor;
    totalNutrition.proteins_g += food.proteins_g * factor;
    totalNutrition.total_carbs_g += food.total_carbs_g * factor;
    totalNutrition.total_fats_g += food.total_fats_g * factor;
    totalNutrition.fiber_g += (food.fiber_g || 0) * factor;
    totalNutrition.sodium_mg += (food.sodium_mg || 0) * factor;
  });

  const perServingNutrition: NutritionPerServing = {
    energy_kcal: roundToTwoDecimals(totalNutrition.energy_kcal / safeServings),
    proteins_g: roundToTwoDecimals(totalNutrition.proteins_g / safeServings),
    total_carbs_g: roundToTwoDecimals(totalNutrition.total_carbs_g / safeServings),
    total_fats_g: roundToTwoDecimals(totalNutrition.total_fats_g / safeServings),
    fiber_g: roundToTwoDecimals(totalNutrition.fiber_g / safeServings),
    sodium_mg: roundToTwoDecimals(totalNutrition.sodium_mg / safeServings),
  };

  const alerts = evaluateNutritionAlerts(perServingNutrition);
  const adequacy = evaluateMealAdequacy(
    perServingNutrition.energy_kcal,
    mealType,
    profile,
    perServingNutrition.proteins_g
  );

  return {
    totalWeightG: roundToTwoDecimals(totalWeightG),
    servings: safeServings,
    totalNutrition: {
      energy_kcal: roundToTwoDecimals(totalNutrition.energy_kcal),
      proteins_g: roundToTwoDecimals(totalNutrition.proteins_g),
      total_carbs_g: roundToTwoDecimals(totalNutrition.total_carbs_g),
      total_fats_g: roundToTwoDecimals(totalNutrition.total_fats_g),
      fiber_g: roundToTwoDecimals(totalNutrition.fiber_g),
      sodium_mg: roundToTwoDecimals(totalNutrition.sodium_mg),
    },
    perServingNutrition,
    alerts,
    adequacy,
  };
}

/**
 * Evalúa leyendas y alertas nutricionales visuales según la porción final.
 */
export function evaluateNutritionAlerts(serving: NutritionPerServing): NutritionAlert[] {
  const alerts: NutritionAlert[] = [];

  if (serving.proteins_g >= 15) {
    alerts.push({
      id: 'high-protein',
      label: 'Alto en Proteínas',
      type: 'success',
      description: 'Aporta 15g o más de proteína por porción.',
    });
  }

  if (serving.total_fats_g <= 3 && serving.energy_kcal > 0) {
    alerts.push({
      id: 'low-fat',
      label: 'Bajo en Grasas',
      type: 'info',
      description: 'Contiene 3g o menos de grasa por porción.',
    });
  } else if (serving.total_fats_g >= 17.5) {
    alerts.push({
      id: 'high-fat',
      label: 'Alto en Grasas',
      type: 'warning',
      description: 'Contiene 17.5g o más de grasa total por porción.',
    });
  }

  if (serving.energy_kcal >= 400) {
    alerts.push({
      id: 'high-kcal',
      label: 'Alto en Calorías',
      type: 'warning',
      description: 'Aporta 400 kcal o más por porción.',
    });
  }

  if (serving.fiber_g >= 3) {
    alerts.push({
      id: 'source-fiber',
      label: 'Fuente de Fibra',
      type: 'info',
      description: 'Aporta 3g o más de fibra por porción.',
    });
  }

  return alerts;
}

/**
 * Distribución calórica por defecto para momentos del día:
 * - Desayuno: 22.5% (20% - 25%)
 * - Almuerzo: 32.5% (30% - 35%)
 * - Merienda: 12.5% (10% - 15%)
 * - Cena: 22.5% (20% - 25%)
 * - Colación: 10%
 */
export const MEAL_DISTRIBUTION: Record<MealType, { targetRatio: number; minRatio: number; maxRatio: number; label: string }> = {
  desayuno: { targetRatio: 0.225, minRatio: 0.20, maxRatio: 0.25, label: 'Desayuno (20-25%)' },
  almuerzo: { targetRatio: 0.325, minRatio: 0.30, maxRatio: 0.35, label: 'Almuerzo (30-35%)' },
  merienda: { targetRatio: 0.125, minRatio: 0.10, maxRatio: 0.15, label: 'Merienda (10-15%)' },
  cena: { targetRatio: 0.225, minRatio: 0.20, maxRatio: 0.25, label: 'Cena (20-25%)' },
  colación: { targetRatio: 0.10, minRatio: 0.05, maxRatio: 0.15, label: 'Colación (5-15%)' },
};

/**
 * Calcula los porcentajes adaptativos según la cantidad de comidas elegidas por el paciente
 * (mínimo 2 principales: Almuerzo y Cena; opcionales: Desayuno, Merienda y 0, 1 o 2 Colaciones).
 */
export function getAdaptiveMealRatios(profile?: Profile | null): Record<MealType, number> {
  const hasDesayuno = profile?.has_desayuno ?? true;
  const hasMerienda = profile?.has_merienda ?? true;
  const colaciones = Math.max(0, Math.min(2, Math.round(profile?.colaciones_count ?? 1)));

  const base = {
    desayuno: hasDesayuno ? 0.225 : 0,
    almuerzo: 0.325,
    merienda: hasMerienda ? 0.125 : 0,
    cena: 0.225,
    colación: colaciones > 0 ? 0.10 : 0,
  };

  const totalWeight =
    base.desayuno + base.almuerzo + base.merienda + base.cena + colaciones * 0.10;

  return {
    desayuno: base.desayuno > 0 ? base.desayuno / totalWeight : 0,
    almuerzo: base.almuerzo / totalWeight,
    merienda: base.merienda > 0 ? base.merienda / totalWeight : 0,
    cena: base.cena / totalWeight,
    colación: base.colación > 0 ? base.colación / totalWeight : 0,
  };
}

/**
 * Evalúa si una porción se adecua al presupuesto calórico y proteico del momento del día.
 */
export function evaluateMealAdequacy(
  actualKcalServing: number,
  mealType: MealType,
  profile?: Profile | null,
  actualProteinServing = 0
): MealAdequacy {
  const targetDailyKcal = profile?.target_kcal || 2000;
  const targetDailyProtein = profile?.target_protein_g || 100;
  const adaptiveRatios = getAdaptiveMealRatios(profile);
  const ratio =
    adaptiveRatios[mealType] > 0
      ? adaptiveRatios[mealType]
      : (MEAL_DISTRIBUTION[mealType] || MEAL_DISTRIBUTION.almuerzo).targetRatio;

  const targetKcalMeal = roundToTwoDecimals(targetDailyKcal * ratio);
  const percentage = targetKcalMeal > 0 ? roundToTwoDecimals((actualKcalServing / targetKcalMeal) * 100) : 0;

  let kcalStatus: 'optimal' | 'moderate' | 'deviated' = 'deviated';
  if (percentage >= 90 && percentage <= 110) {
    kcalStatus = 'optimal';
  } else if ((percentage >= 75 && percentage < 90) || (percentage > 110 && percentage <= 125)) {
    kcalStatus = 'moderate';
  }

  const targetProteinMeal = roundToTwoDecimals(targetDailyProtein * ratio);
  const proteinPercentage =
    targetProteinMeal > 0 ? roundToTwoDecimals((actualProteinServing / targetProteinMeal) * 100) : 0;

  let proteinStatus: 'optimal' | 'moderate' | 'deviated' = 'deviated';
  if (proteinPercentage >= 85 && proteinPercentage <= 125) {
    proteinStatus = 'optimal';
  } else if ((proteinPercentage >= 65 && proteinPercentage < 85) || (proteinPercentage > 125 && proteinPercentage <= 150)) {
    proteinStatus = 'moderate';
  }

  let status: 'optimal' | 'moderate' | 'deviated' = 'deviated';
  let statusLabel = 'Desviado del objetivo del momento';

  if (kcalStatus === 'optimal' && proteinStatus === 'optimal') {
    status = 'optimal';
    statusLabel = 'Óptima adecuación (Kcal y Proteína)';
  } else if (kcalStatus === 'deviated' || proteinStatus === 'deviated') {
    if (kcalStatus === 'optimal' && proteinStatus !== 'optimal') {
      status = 'moderate';
      statusLabel = 'Kcal OK • Ajustar proteína';
    } else if (proteinStatus === 'optimal' && kcalStatus !== 'optimal') {
      status = 'moderate';
      statusLabel = 'Proteína OK • Ajustar calorías';
    } else {
      status = 'deviated';
      statusLabel = 'Desviado del objetivo del momento';
    }
  } else {
    status = 'moderate';
    statusLabel = 'Adecuación aceptable';
  }

  return {
    mealType,
    targetKcalMeal,
    actualKcalServing,
    percentage,
    kcalStatus,
    targetProteinMeal,
    actualProteinServing: roundToTwoDecimals(actualProteinServing),
    proteinPercentage,
    proteinStatus,
    status,
    statusLabel,
  };
}

function roundToTwoDecimals(val: number): number {
  return Math.round((val + Number.EPSILON) * 10) / 10;
}
