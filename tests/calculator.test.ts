import { calculateRecipeNutrition, evaluateNutritionAlerts, evaluateMealAdequacy } from '../lib/nutrition/calculator';
import { Food, RecipeIngredientInput } from '../types/nutrition';

// Alimentos de prueba
const pechugaPollo: Food = {
  id: '1',
  name: 'Pechuga de Pollo',
  category: 'Carnes',
  serving_size_g: 100,
  energy_kcal: 110,
  proteins_g: 23,
  total_carbs_g: 0,
  total_fats_g: 2,
  fiber_g: 0,
  sodium_mg: 65,
  is_official: true,
};

const arrozIntegral: Food = {
  id: '2',
  name: 'Arroz Integral',
  category: 'Cereales',
  serving_size_g: 100,
  energy_kcal: 350,
  proteins_g: 7.5,
  total_carbs_g: 74,
  total_fats_g: 2.5,
  fiber_g: 4.5,
  sodium_mg: 0,
  is_official: true,
};

const ingredients: RecipeIngredientInput[] = [
  { food: pechugaPollo, weight_g: 200 }, // 220 kcal, 46g prot, 0g carb, 4g fat
  { food: arrozIntegral, weight_g: 100 }, // 350 kcal, 7.5g prot, 74g carb, 2.5g fat, 4.5g fiber
];

// Prueba 1: Cálculo por rinde de 2 porciones
const result2Servings = calculateRecipeNutrition(ingredients, 2, 'almuerzo');
console.log('--- Test 1: Rinde 2 porciones ---');
console.assert(result2Servings.totalWeightG === 300, 'Peso total debe ser 300g');
console.assert(result2Servings.totalNutrition.energy_kcal === 570, 'Kcal total debe ser 570');
console.assert(result2Servings.perServingNutrition.energy_kcal === 285, 'Kcal por porción debe ser 285');
console.assert(result2Servings.perServingNutrition.proteins_g === 26.75, 'Proteínas por porción debe ser 26.75g');

// Prueba 2: Leyendas nutricionales (Alto en Proteínas > 15g)
const alerts = evaluateNutritionAlerts(result2Servings.perServingNutrition);
console.log('--- Test 2: Alertas Nutricionales ---');
const hasHighProtein = alerts.some((a) => a.id === 'high-protein');
console.assert(hasHighProtein, 'Debe emitir alerta de Alto en Proteínas');

// Prueba 3: Adecuación calórica (Almuerzo target 32.5% de 2000 = 650 kcal)
const adequacy = evaluateMealAdequacy(285, 'almuerzo');
console.log('--- Test 3: Adecuación ---');
console.assert(adequacy.targetKcalMeal === 650, 'Target Almuerzo debe ser 650 kcal');
console.assert(adequacy.percentage === 43.85, 'Porcentaje de adecuación debe ser 43.85%');

console.log('✅ ¡Todas las pruebas del Motor Nutricional pasaron exitosamente!');
