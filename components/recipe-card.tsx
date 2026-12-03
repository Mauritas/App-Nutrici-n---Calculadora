'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MealType, Profile, Recipe } from '@/types/nutrition';
import { calculateRecipeNutrition, evaluateMealAdequacy, MEAL_DISTRIBUTION } from '@/lib/nutrition/calculator';
import { Utensils, Clock, Trash2, PieChart, CheckCircle2, Flame, Dumbbell, Wheat, Droplet, X } from 'lucide-react';

interface RecipeCardProps {
  recipe: Recipe;
  profile?: Profile | null;
  onDelete?: (id: string) => void;
}

export default function RecipeCard({ recipe, profile, onDelete }: RecipeCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const summary = calculateRecipeNutrition(
    recipe.ingredients || [],
    recipe.servings || 1,
    recipe.meal_type || 'almuerzo',
    profile
  );

  const ownAdequacy = summary.adequacy;
  const ownMealLabel =
    (recipe.meal_type || 'almuerzo').charAt(0).toUpperCase() +
    (recipe.meal_type || 'almuerzo').slice(1);

  // Evaluar en qué momentos del día esta receta cumple en Kcal y Proteína
  const matchingMeals = (Object.keys(MEAL_DISTRIBUTION) as MealType[]).filter((meal) => {
    const res = evaluateMealAdequacy(
      summary.perServingNutrition.energy_kcal,
      meal,
      profile,
      summary.perServingNutrition.proteins_g
    );
    return res.kcalStatus === 'optimal' && res.proteinStatus === 'optimal';
  });

  // Si ninguno fue "optimal" exacto en ambos, mostrar los "aceptables" (ni kcal ni prot desviados)
  const acceptableMeals =
    matchingMeals.length > 0
      ? matchingMeals
      : (Object.keys(MEAL_DISTRIBUTION) as MealType[]).filter((meal) => {
          const res = evaluateMealAdequacy(
            summary.perServingNutrition.energy_kcal,
            meal,
            profile,
            summary.perServingNutrition.proteins_g
          );
          return res.kcalStatus !== 'deviated' && res.proteinStatus !== 'deviated';
        });

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className="card-uiverse p-5 flex flex-col justify-between space-y-4 cursor-pointer text-left"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading font-bold text-base text-brand-navy line-clamp-1">{recipe.title}</h3>
            <span className="bg-brand-sage text-brand-navy text-[10px] font-heading font-bold px-2.5 py-1 rounded-full border border-brand-navy/15 capitalize shrink-0">
              {recipe.meal_type}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-navy/70 tabular-nums">
            <span className="flex items-center space-x-1">
              <Flame className="w-3.5 h-3.5 text-brand-red" />
              <strong className="text-brand-navy">{summary.perServingNutrition.energy_kcal} kcal</strong>
            </span>
            <span className="flex items-center space-x-1">
              <Dumbbell className="w-3.5 h-3.5 text-emerald-700" />
              <strong className="text-brand-navy">{summary.perServingNutrition.proteins_g}g prot</strong>
            </span>
            <span className="flex items-center space-x-1">
              <PieChart className="w-3.5 h-3.5 text-brand-gold" />
              <span>{recipe.servings} {recipe.servings === 1 ? 'porción' : 'porciones'}</span>
            </span>
            <span className="flex items-center space-x-1">
              <Utensils className="w-3.5 h-3.5 text-brand-navy/50" />
              <span>{recipe.ingredients?.length || 0} ing.</span>
            </span>
          </div>

          {/* Tags verdes de comidas en las que cumple Kcal + Proteína */}
          {acceptableMeals.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-heading font-semibold text-emerald-800">
                {matchingMeals.length > 0 ? 'Cumple para:' : 'Apta para:'}
              </span>
              {acceptableMeals.map((meal) => (
                <span
                  key={meal}
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-heading font-bold capitalize"
                >
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                  <span>{meal}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-brand-navy/10 flex items-center justify-between">
          <span className="text-[11px] text-brand-navy/50 flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>{recipe.created_at ? new Date(recipe.created_at).toLocaleDateString('es-AR') : 'Reciente'}</span>
          </span>

          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-heading font-bold text-brand-red">Ver detalle →</span>
            {onDelete && recipe.id && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(recipe.id!);
                }}
                className="btn-tactile p-1.5 text-brand-navy/40 hover:text-brand-red hover:bg-brand-red/10 rounded-lg transition-colors"
                title="Eliminar receta"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Detalle de la Receta */}
      {isOpen &&
        mounted &&
        createPortal(
          <div
            className="animate-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => setIsOpen(false)}
          >
            <div
              className="animate-modal-enter card-uiverse-static max-w-lg w-full p-5 sm:p-6 relative space-y-5 max-h-[88dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn-tactile absolute top-4 right-4 p-2 text-brand-navy/60 hover:text-brand-navy hover:bg-brand-cream rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="pr-8 space-y-1.5">
                <span className="inline-block bg-brand-sage text-brand-navy text-[10px] font-heading font-bold px-2.5 py-0.5 rounded-full border border-brand-navy/15 capitalize">
                  {recipe.meal_type} • Rinde {recipe.servings} {recipe.servings === 1 ? 'porción' : 'porciones'}
                </span>
                <h2 className="font-heading text-xl font-extrabold text-brand-navy">{recipe.title}</h2>
              </div>

              {/* Comida asignada + otras comidas donde cumple en Kcal + Proteína */}
              <div className="p-3.5 rounded-2xl bg-brand-cream/70 border border-brand-navy/10 space-y-2.5">
                <p className="text-[11px] font-heading font-bold text-brand-navy uppercase tracking-wider">
                  Evaluación para tu {ownMealLabel} (Kcal + Proteínas)
                </p>

                <div
                  className={`p-2.5 rounded-xl border text-xs font-heading font-bold flex items-center justify-between gap-2 ${
                    ownAdequacy.status === 'optimal'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : ownAdequacy.status === 'moderate'
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-brand-red/10 border-brand-red/30 text-brand-red'
                  }`}
                >
                  <span>
                    {ownAdequacy.status === 'optimal'
                      ? `Ideal para tu ${ownMealLabel}`
                      : ownAdequacy.status === 'moderate'
                        ? `Aceptable para tu ${ownMealLabel}`
                        : `No cumple el objetivo de tu ${ownMealLabel}`}
                  </span>
                  <span className="text-[11px] font-sans font-semibold tabular-nums shrink-0">
                    {ownAdequacy.percentage}% kcal • {ownAdequacy.proteinPercentage}% prot
                  </span>
                </div>

                {acceptableMeals.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-brand-navy/70 font-semibold">
                      Cumple para:
                    </span>
                    {acceptableMeals.map((meal) => (
                      <span
                        key={meal}
                        className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-heading font-bold capitalize"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{meal}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Macros por porción */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 bg-brand-navy text-white rounded-xl">
                  <div className="flex items-center space-x-1 text-[10px] text-brand-gold font-heading font-bold">
                    <Flame className="w-3 h-3 text-brand-red" />
                    <span>Kcal</span>
                  </div>
                  <div className="font-heading text-lg font-extrabold tabular-nums">
                    {summary.perServingNutrition.energy_kcal}
                  </div>
                </div>
                <div className="p-3 bg-brand-navy text-white rounded-xl">
                  <div className="flex items-center space-x-1 text-[10px] text-emerald-300 font-heading font-bold">
                    <Dumbbell className="w-3 h-3" />
                    <span>Prot</span>
                  </div>
                  <div className="font-heading text-lg font-extrabold tabular-nums">
                    {summary.perServingNutrition.proteins_g}g
                  </div>
                </div>
                <div className="p-3 bg-brand-navy text-white rounded-xl">
                  <div className="flex items-center space-x-1 text-[10px] text-brand-gold font-heading font-bold">
                    <Wheat className="w-3 h-3" />
                    <span>Carbs</span>
                  </div>
                  <div className="font-heading text-lg font-extrabold tabular-nums">
                    {summary.perServingNutrition.total_carbs_g}g
                  </div>
                </div>
                <div className="p-3 bg-brand-navy text-white rounded-xl">
                  <div className="flex items-center space-x-1 text-[10px] text-rose-300 font-heading font-bold">
                    <Droplet className="w-3 h-3" />
                    <span>Grasas</span>
                  </div>
                  <div className="font-heading text-lg font-extrabold tabular-nums">
                    {summary.perServingNutrition.total_fats_g}g
                  </div>
                </div>
              </div>

              {/* Lista de ingredientes usados */}
              <div className="space-y-2.5">
                <h3 className="font-heading text-xs font-bold text-brand-navy uppercase tracking-wider">
                  Ingredientes utilizados ({recipe.ingredients?.length || 0})
                </h3>
                {recipe.ingredients && recipe.ingredients.length > 0 ? (
                  <div className="space-y-2">
                    {recipe.ingredients.map((item, idx) => {
                      const factor = item.weight_g / 100;
                      const itemKcal = Math.round(item.food.energy_kcal * factor);
                      const itemProt = Math.round(item.food.proteins_g * factor * 10) / 10;
                      return (
                        <div
                          key={`${item.food.id}-${idx}`}
                          className="p-3 bg-brand-cream/50 border border-brand-navy/10 rounded-xl flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-heading font-bold text-xs text-brand-navy">
                              {item.food.name}
                            </div>
                            <div className="text-[11px] text-brand-navy/60 tabular-nums">
                              {item.weight_g}g
                              {item.food.brand ? ` • ${item.food.brand}` : ''}
                            </div>
                          </div>
                          <div className="text-right text-[11px] tabular-nums shrink-0">
                            <div className="font-heading font-bold text-brand-navy">{itemKcal} kcal</div>
                            <div className="text-emerald-700 font-semibold">{itemProt}g prot</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-brand-navy/60 italic">No hay ingredientes registrados en esta receta.</p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
