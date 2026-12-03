'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { Food, Profile, RecipeIngredientInput, MealType } from '@/types/nutrition';
import { calculateRecipeNutrition } from '@/lib/nutrition/calculator';
import FoodSearch from './food-search';
import NutritionBadges from './nutrition-badges';
import AdequacyGauge from './adequacy-gauge';
import {
  Utensils,
  Trash2,
  Save,
  Camera,
  Flame,
  Dumbbell,
  Wheat,
  Droplet,
  Loader2,
  CheckCircle,
} from 'lucide-react';
import { createRecipe } from '@/app/actions/recipes';

const NutritionLabelScanner = dynamic(() => import('./nutrition-label-scanner'), {
  ssr: false,
});

const RecipeAiCoach = dynamic(() => import('./recipe-ai-coach'), {
  ssr: false,
});

interface RecipeBuilderProps {
  profile?: Profile | null;
}

export default function RecipeBuilder({ profile }: RecipeBuilderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [title, setTitle] = useState('');
  const [servings, setServings] = useState(1);
  const [mealType, setMealType] = useState<MealType>('almuerzo');
  const [ingredients, setIngredients] = useState<RecipeIngredientInput[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (searchParams.get('scan') === '1') {
      setIsScannerOpen(true);
    }
  }, [searchParams]);

  // Recálculo nutricional en tiempo real usando el plan real del paciente (Kcal + Proteínas)
  const nutritionSummary = calculateRecipeNutrition(ingredients, servings, mealType, profile);
  const { perServingNutrition, alerts, adequacy } = nutritionSummary;

  const handleAddFood = (food: Food) => {
    const hasUnit = Boolean(food.unit_label && food.unit_weight_g && food.unit_weight_g > 0);
    setIngredients((prev) => [
      ...prev,
      {
        food,
        weight_g: hasUnit ? Number(food.unit_weight_g) : 100,
        inputMode: hasUnit ? 'unit' : 'grams',
        unitQty: hasUnit ? 1 : undefined,
      },
    ]);
  };

  const handleUpdateWeight = (index: number, weight_g: number) => {
    setIngredients((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, weight_g } : item))
    );
  };

  const handleUpdateUnitQty = (index: number, qty: number) => {
    setIngredients((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const unitW = item.food.unit_weight_g || 100;
        const safeQty = Math.max(0, qty);
        return {
          ...item,
          unitQty: safeQty,
          weight_g: Math.round(safeQty * unitW * 10) / 10,
        };
      })
    );
  };

  const handleToggleInputMode = (index: number) => {
    setIngredients((prev) =>
      prev.map((item, idx) => {
        if (idx !== index || !item.food.unit_weight_g) return item;
        const unitW = item.food.unit_weight_g;
        if (item.inputMode === 'unit') {
          return { ...item, inputMode: 'grams' };
        }
        const qty = Math.max(0.5, Math.round((item.weight_g / unitW) * 2) / 2);
        return {
          ...item,
          inputMode: 'unit',
          unitQty: qty,
          weight_g: Math.round(qty * unitW * 10) / 10,
        };
      })
    );
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveRecipe = async () => {
    if (!title.trim()) {
      alert('Por favor ingresa un título para tu receta.');
      return;
    }
    if (ingredients.length === 0) {
      alert('Agrega al menos un ingrediente a la receta.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);

    try {
      await createRecipe({
        title,
        servings,
        meal_type: mealType,
        ingredients: ingredients.map((item) => ({
          food_id: item.food.id,
          weight_g: item.weight_g,
        })),
      });

      setSaveSuccess(true);
      setTimeout(() => {
        router.push('/recipes');
      }, 1200);
    } catch (err) {
      alert('Ocurrió un detalle al guardar la receta. Revisa la consola o vuelve a intentar.');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-8 gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Utensils className="w-6 h-6 text-brand-red" />
            <h1 className="text-2xl font-bold text-brand-navy">Calculadora de Raciones</h1>
          </div>
          <p className="text-xs text-brand-navy/70 mt-1">
            Diseña tu receta, define las porciones rábidas y evalúa la calidad nutricional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="btn-uiverse btn-uiverse-cream space-x-2 px-4 py-2.5 text-xs"
          >
            <Camera className="w-4 h-4 text-brand-gold" />
            <span>Escanear Tabla Nutricional</span>
          </button>

          <button
            type="button"
            onClick={handleSaveRecipe}
            disabled={saving || ingredients.length === 0}
            className="btn-uiverse btn-uiverse-primary space-x-2 px-5 py-2.5 text-xs"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : saveSuccess ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saveSuccess ? '¡Guardado!' : 'Guardar Receta'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Columna Izquierda: Formulario de Receta */}
        <div className="lg:col-span-7 space-y-6">
          <div className="card-uiverse-static p-6 space-y-5">
            {/* Título de la Receta */}
            <div>
              <label className="block text-xs font-heading font-bold text-brand-navy uppercase tracking-wider mb-2">
                Nombre de la Receta / Preparación
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Omelette de Espinaca y Queso, Tarta Integral..."
                className="input-uiverse w-full px-4 py-3 font-semibold text-sm"
              />
            </div>

            {/* Rinde en Porciones */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-heading font-bold text-brand-navy uppercase tracking-wider mb-2">
                  Rinde (Porciones / Unidades)
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={servings}
                  onChange={(e) => setServings(Math.max(1, parseInt(e.target.value) || 1))}
                  className="input-uiverse w-full px-4 py-2.5 font-heading font-bold text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-heading font-bold text-brand-navy uppercase tracking-wider mb-2">
                  Momento del Día
                </label>
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="input-uiverse w-full px-4 py-2.5 font-heading font-bold text-sm capitalize"
                >
                  <option value="desayuno">Desayuno</option>
                  <option value="almuerzo">Almuerzo</option>
                  <option value="merienda">Merienda</option>
                  <option value="cena">Cena</option>
                  <option value="colación">Colación</option>
                </select>
              </div>
            </div>

            {/* Buscador de Alimentos */}
            <div>
              <label className="block text-xs font-bold text-brand-navy uppercase tracking-wider mb-2">
                Agregar Alimento a la Receta
              </label>
              <FoodSearch onSelectFood={handleAddFood} />
            </div>
          </div>

          {/* Lista de Ingredientes Ingresados */}
          <div className="card-uiverse-static p-6 space-y-4">
            <h3 className="font-bold text-sm text-brand-navy flex items-center justify-between">
              <span>Ingredientes de la Receta ({ingredients.length})</span>
              <span className="text-xs font-normal text-brand-navy/60">
                Peso total: {nutritionSummary.totalWeightG}g
              </span>
            </h3>

            {ingredients.length === 0 ? (
              <div className="p-8 text-center border-2 border-dashed border-brand-navy/10 rounded-xl">
                <p className="text-xs text-brand-navy/60">
                  Usa la barra de búsqueda o el escáner para agregar alimentos a tu preparación.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {ingredients.map((item, idx) => {
                  const hasUnit = Boolean(item.food.unit_label && item.food.unit_weight_g);
                  const isUnitMode = hasUnit && item.inputMode === 'unit';
                  return (
                    <div
                      key={`${item.food.id}-${idx}`}
                      className="animate-fade-in-up p-3.5 bg-brand-cream/40 border border-brand-navy/10 rounded-xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex-1 min-w-[160px]">
                        <h4 className="font-heading font-bold text-sm text-brand-navy">{item.food.name}</h4>
                        <p className="text-[11px] text-brand-navy/60 tabular-nums">
                          {item.food.energy_kcal} kcal / 100g • {item.food.category}
                          {hasUnit && (
                            <span>
                              {' '}• 1 {item.food.unit_label} ≈ {item.food.unit_weight_g}g
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2">
                        {isUnitMode ? (
                          <>
                            <input
                              type="number"
                              min="0.5"
                              max="50"
                              step="0.5"
                              value={item.unitQty ?? 1}
                              onChange={(e) =>
                                handleUpdateUnitQty(idx, parseFloat(e.target.value) || 0)
                              }
                              className="w-16 px-2 py-1 bg-white border border-brand-navy/20 rounded-lg text-right font-heading font-bold text-sm text-brand-navy tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-gold"
                            />
                            <span className="text-xs font-semibold text-brand-navy/80">
                              {item.food.unit_label}
                              <span className="text-[10px] text-brand-navy/50 ml-1 tabular-nums">
                                ({item.weight_g}g)
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <input
                              type="number"
                              min="1"
                              max="5000"
                              value={item.weight_g}
                              onChange={(e) =>
                                handleUpdateWeight(idx, parseFloat(e.target.value) || 0)
                              }
                              className="w-20 px-2 py-1 bg-white border border-brand-navy/20 rounded-lg text-right font-heading font-bold text-sm text-brand-navy tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-gold"
                            />
                            <span className="text-xs font-semibold text-brand-navy/70">g</span>
                          </>
                        )}

                        {hasUnit && (
                          <button
                            type="button"
                            onClick={() => handleToggleInputMode(idx)}
                            className="btn-tactile px-2 py-1 rounded-lg bg-brand-navy/5 hover:bg-brand-navy/10 text-[10px] font-heading font-bold text-brand-navy border border-brand-navy/10"
                            title="Cambiar entre unidad y gramos"
                          >
                            {isUnitMode ? 'usar g' : `usar ${item.food.unit_label}`}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveIngredient(idx)}
                          className="btn-tactile p-1.5 text-brand-navy/40 hover:text-brand-red hover:bg-brand-red/10 rounded-lg"
                          title="Eliminar ingrediente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Columna Derecha: Panel Nutricional en Tiempo Real */}
        <div className="lg:col-span-5 space-y-6">
          {/* Tarjeta de Información Nutricional por Porción */}
          <div className="card-uiverse-dark p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-brand-gold">
                  Valores Nutricionales
                </span>
                <h3 className="text-lg font-bold text-white">Por Porción Final</h3>
              </div>
              <div className="bg-brand-gold text-brand-navy font-bold text-xs px-3 py-1 rounded-full">
                Rinde: {servings} {servings === 1 ? 'porción' : 'porciones'}
              </div>
            </div>

            {/* Grid de Macros */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 bg-white/10 rounded-xl border border-white/10">
                <div className="flex items-center space-x-1.5 text-brand-gold text-xs font-semibold mb-1">
                  <Flame className="w-4 h-4 text-brand-red" />
                  <span>Energía</span>
                </div>
                <div className="text-xl font-extrabold text-white">
                  {perServingNutrition.energy_kcal} <span className="text-xs font-normal opacity-70">kcal</span>
                </div>
              </div>

              <div className="p-3.5 bg-white/10 rounded-xl border border-white/10">
                <div className="flex items-center space-x-1.5 text-brand-gold text-xs font-semibold mb-1">
                  <Dumbbell className="w-4 h-4 text-brand-sage" />
                  <span>Proteínas</span>
                </div>
                <div className="text-xl font-extrabold text-white">
                  {perServingNutrition.proteins_g} <span className="text-xs font-normal opacity-70">g</span>
                </div>
              </div>

              <div className="p-3.5 bg-white/10 rounded-xl border border-white/10">
                <div className="flex items-center space-x-1.5 text-brand-gold text-xs font-semibold mb-1">
                  <Wheat className="w-4 h-4 text-brand-gold" />
                  <span>Carbohidratos</span>
                </div>
                <div className="text-xl font-extrabold text-white">
                  {perServingNutrition.total_carbs_g} <span className="text-xs font-normal opacity-70">g</span>
                </div>
              </div>

              <div className="p-3.5 bg-white/10 rounded-xl border border-white/10">
                <div className="flex items-center space-x-1.5 text-brand-gold text-xs font-semibold mb-1">
                  <Droplet className="w-4 h-4 text-brand-red" />
                  <span>Grasas Totales</span>
                </div>
                <div className="text-xl font-extrabold text-white">
                  {perServingNutrition.total_fats_g} <span className="text-xs font-normal opacity-70">g</span>
                </div>
              </div>
            </div>

            {/* Leyendas Nutricionales */}
            <div className="pt-2">
              <h4 className="text-xs font-bold text-brand-cream/80 uppercase tracking-wider mb-2">
                Leyendas y Destacados
              </h4>
              <NutritionBadges alerts={alerts} />
            </div>
          </div>

          {/* Medidor de Adecuación al Plan */}
          <AdequacyGauge
            adequacy={adequacy}
            selectedMealType={mealType}
            onSelectMealType={setMealType}
          />
        </div>
      </div>

      {/* Modal Escáner de Tabla Nutricional (OpenRouter Vision + cálculo cada 100g) */}
      {isScannerOpen && (
        <NutritionLabelScanner
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onFoodCreated={(food) => {
            handleAddFood(food);
            setIsScannerOpen(false);
          }}
        />
      )}

      {/* Botón flotante Asistente IA para mejorar y fortificar la receta */}
      <RecipeAiCoach
        context={{
          title,
          mealType,
          servings,
          ingredients: ingredients.map((i) => ({
            name: i.food.name,
            weight_g: i.weight_g,
            kcal_100g: i.food.energy_kcal,
            prot_100g: i.food.proteins_g,
          })),
          perServing: {
            energy_kcal: perServingNutrition.energy_kcal,
            proteins_g: perServingNutrition.proteins_g,
            total_carbs_g: perServingNutrition.total_carbs_g,
            total_fats_g: perServingNutrition.total_fats_g,
            fiber_g: perServingNutrition.fiber_g,
          },
          targets: {
            mealKcal: adequacy.targetKcalMeal,
            mealProtein: adequacy.targetProteinMeal,
            dailyKcal: profile?.target_kcal || 2000,
            dailyProtein: profile?.target_protein_g || 100,
          },
          allergies: profile?.plan_allergies,
          dislikes: profile?.plan_dislikes,
        }}
      />
    </div>
  );
}
