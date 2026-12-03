'use client';

import { NutritionAlert } from '@/types/nutrition';
import { ShieldCheck, Flame, Heart, AlertTriangle, Sparkles } from 'lucide-react';

interface NutritionBadgesProps {
  alerts: NutritionAlert[];
}

export default function NutritionBadges({ alerts }: NutritionBadgesProps) {
  if (!alerts || alerts.length === 0) {
    return (
      <div className="text-xs text-brand-cream/65 italic py-1">
        Sin leyendas destacadas para esta porción.
      </div>
    );
  }

  // Estilos de alto contraste pensados sobre fondo oscuro (bg-brand-navy)
  const getAlertStyle = (type: NutritionAlert['type']) => {
    switch (type) {
      case 'success':
        return 'bg-emerald-400/20 text-emerald-100 border-emerald-400/45 font-semibold';
      case 'info':
        return 'bg-sky-400/20 text-sky-100 border-sky-300/45 font-semibold';
      case 'warning':
        return 'bg-amber-400/20 text-amber-100 border-amber-400/50 font-semibold';
      case 'danger':
        return 'bg-rose-500/25 text-rose-100 border-rose-400/55 font-bold';
      default:
        return 'bg-white/15 text-white border-white/25 font-medium';
    }
  };

  const getIcon = (id: string) => {
    switch (id) {
      case 'high-protein':
        return <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
      case 'low-fat':
        return <Heart className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
      case 'high-fat':
      case 'high-kcal':
        return <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
      case 'source-fiber':
        return <Sparkles className="w-3.5 h-3.5 text-brand-gold shrink-0" />;
      default:
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {alerts.map((alert) => (
        <span
          key={alert.id}
          title={alert.description}
          className={`animate-fade-in-up inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs border shadow-sm cursor-help ${getAlertStyle(
            alert.type
          )}`}
        >
          {getIcon(alert.id)}
          <span>{alert.label}</span>
        </span>
      ))}
    </div>
  );
}
