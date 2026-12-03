'use client';

import { MealAdequacy, MealType } from '@/types/nutrition';
import { MEAL_DISTRIBUTION } from '@/lib/nutrition/calculator';
import { Target, CheckCircle2, AlertTriangle, XCircle, Flame, Dumbbell } from 'lucide-react';

interface AdequacyGaugeProps {
  adequacy: MealAdequacy;
  selectedMealType: MealType;
  onSelectMealType: (meal: MealType) => void;
}

export default function AdequacyGauge({ adequacy, selectedMealType, onSelectMealType }: AdequacyGaugeProps) {
  const getStatusStyle = (status: 'optimal' | 'moderate' | 'deviated') => {
    switch (status) {
      case 'optimal':
        return {
          bg: 'bg-emerald-50',
          text: 'text-emerald-800',
          border: 'border-emerald-200',
          bar: 'bg-emerald-600',
          icon: CheckCircle2,
        };
      case 'moderate':
        return {
          bg: 'bg-amber-50',
          text: 'text-amber-900',
          border: 'border-amber-300',
          bar: 'bg-brand-gold',
          icon: AlertTriangle,
        };
      case 'deviated':
      default:
        return {
          bg: 'bg-brand-red/10',
          text: 'text-brand-red',
          border: 'border-brand-red/30',
          bar: 'bg-brand-red',
          icon: XCircle,
        };
    }
  };

  const overallStyle = getStatusStyle(adequacy.status);
  const kcalStyle = getStatusStyle(adequacy.kcalStatus);
  const proteinStyle = getStatusStyle(adequacy.proteinStatus);
  const StatusIcon = overallStyle.icon;

  const clampedKcal = Math.min(100, Math.max(0, adequacy.percentage));
  const clampedProtein = Math.min(100, Math.max(0, adequacy.proteinPercentage));

  return (
    <div className="card-uiverse-static p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <Target className="w-5 h-5 text-brand-navy" />
          <h3 className="font-heading font-bold text-sm text-brand-navy">
            Adecuación al Plan Alimentario
          </h3>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center space-x-1.5 ${overallStyle.bg} ${overallStyle.text} ${overallStyle.border}`}
        >
          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{adequacy.statusLabel}</span>
        </span>
      </div>

      {/* Selector de Momento del Día */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-brand-cream p-1 rounded-xl">
        {(Object.keys(MEAL_DISTRIBUTION) as MealType[]).map((meal) => {
          const info = MEAL_DISTRIBUTION[meal];
          const isSelected = selectedMealType === meal;
          return (
            <button
              key={meal}
              type="button"
              onClick={() => onSelectMealType(meal)}
              className={`btn-tactile py-1.5 px-2 rounded-lg text-xs font-heading font-semibold capitalize ${
                isSelected
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'text-brand-navy/70 hover:text-brand-navy hover:bg-white/60'
              }`}
            >
              {meal}
              <span className="block font-sans text-[10px] font-normal opacity-75 tabular-nums">
                {Math.round(info.minRatio * 100)}-{Math.round(info.maxRatio * 100)}%
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. Barra de Adecuación Calórica */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-brand-navy/80 flex items-center space-x-1.5">
            <Flame className="w-3.5 h-3.5 text-brand-red" />
            <span>
              Energía: <strong className="text-brand-navy tabular-nums">{adequacy.actualKcalServing} kcal</strong>
            </span>
          </span>
          <span className="font-heading font-bold text-brand-navy text-sm tabular-nums">
            {adequacy.percentage}%
          </span>
        </div>

        <div className="h-2.5 w-full bg-brand-cream rounded-full overflow-hidden border border-brand-navy/10">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out-expo ${kcalStyle.bar}`}
            style={{ width: `${clampedKcal}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-[11px] text-brand-navy/60">
          <span>
            Objetivo {adequacy.mealType}: <strong className="tabular-nums">{adequacy.targetKcalMeal} kcal</strong>
          </span>
          <span>Ideal: 90% - 110%</span>
        </div>
      </div>

      {/* 2. Barra de Adecuación Proteica */}
      <div className="space-y-1.5 pt-2 border-t border-brand-navy/10">
        <div className="flex justify-between items-baseline text-xs">
          <span className="text-brand-navy/80 flex items-center space-x-1.5">
            <Dumbbell className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              Proteínas: <strong className="text-brand-navy tabular-nums">{adequacy.actualProteinServing} g</strong>
            </span>
          </span>
          <span className="font-heading font-bold text-brand-navy text-sm tabular-nums">
            {adequacy.proteinPercentage}%
          </span>
        </div>

        <div className="h-2.5 w-full bg-brand-cream rounded-full overflow-hidden border border-brand-navy/10">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out-expo ${proteinStyle.bar}`}
            style={{ width: `${clampedProtein}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-[11px] text-brand-navy/60">
          <span>
            Objetivo {adequacy.mealType}: <strong className="tabular-nums">{adequacy.targetProteinMeal} g</strong>
          </span>
          <span>Ideal: 85% - 125%</span>
        </div>
      </div>
    </div>
  );
}
