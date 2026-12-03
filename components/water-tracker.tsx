'use client';

import { useEffect, useState } from 'react';
import { Droplets, Plus, Minus, Bell, BellOff, CheckCircle2, RotateCcw } from 'lucide-react';
import { setTodayWaterIntake } from '@/app/actions/water';

interface WaterTrackerProps {
  initialAmountMl: number;
  targetMl: number;
}

export default function WaterTracker({ initialAmountMl, targetMl }: WaterTrackerProps) {
  const [amountMl, setAmountMl] = useState(initialAmountMl);
  const [remindersOn, setRemindersOn] = useState(false);
  const [saving, setSaving] = useState(false);

  const safeTarget = Math.max(500, targetMl);
  const remainingMl = Math.max(0, safeTarget - amountMl);
  const percentage = Math.min(100, Math.round((amountMl / safeTarget) * 100));
  const glasses = Math.floor(amountMl / 250);
  const isGoalReached = amountMl >= safeTarget;

  useEffect(() => {
    if (!remindersOn) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const interval = setInterval(() => {
      if (Notification.permission === 'granted' && amountMl < safeTarget) {
        new Notification('Recordatorio de Hidratación 💧', {
          body: `Llevás ${amountMl} ml hoy. ¡Te faltan ${Math.max(0, safeTarget - amountMl)} ml para tu meta diaria!`,
          icon: '/logos/Logo_Isotipo.png',
        });
      }
    }, 1000 * 60 * 120); // Cada 2 horas

    return () => clearInterval(interval);
  }, [remindersOn, amountMl, safeTarget]);

  const updateAmount = async (nextMl: number) => {
    const clamped = Math.max(0, Math.min(10000, nextMl));
    setAmountMl(clamped);
    setSaving(true);
    try {
      await setTodayWaterIntake(clamped);
    } catch (err) {
      console.error('Error guardando hidratación:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReminders = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Tu navegador no soporta notificaciones de escritorio.');
      return;
    }

    if (remindersOn) {
      setRemindersOn(false);
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setRemindersOn(true);
      new Notification('Recordatorios activados 💧', {
        body: 'Te avisaremos cada 2 horas mientras tengas la app abierta para ayudarte a cumplir tu meta de agua.',
        icon: '/logos/Logo_Isotipo.png',
      });
    } else {
      alert('Habilita el permiso de notificaciones en tu navegador para recibir recordatorios.');
    }
  };

  return (
    <div className="card-uiverse-static p-6 space-y-5 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-sky-500/15 text-sky-600 rounded-2xl">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-heading text-lg font-bold text-brand-navy">
              Objetivo de Agua Diario
            </h3>
            <p className="text-xs text-brand-navy/60">
              Registra lo que vas tomando hoy ({glasses} {glasses === 1 ? 'vaso' : 'vasos'} de 250 ml)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleReminders}
          className={`btn-tactile flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-heading font-semibold border ${
            remindersOn
              ? 'bg-sky-50 border-sky-300 text-sky-800'
              : 'bg-brand-cream/70 border-brand-navy/10 text-brand-navy/70 hover:text-brand-navy'
          }`}
          title="Activar recordatorios cada 2 horas"
        >
          {remindersOn ? <Bell className="w-3.5 h-3.5 text-sky-600" /> : <BellOff className="w-3.5 h-3.5" />}
          <span>{remindersOn ? 'Recordatorio ON' : 'Recordatorios'}</span>
        </button>
      </div>

      {/* Progreso visual */}
      <div className="space-y-2.5">
        <div className="flex items-end justify-between">
          <div>
            <span className="font-heading text-3xl font-extrabold text-brand-navy tabular-nums">
              {(amountMl / 1000).toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-brand-navy/60 ml-1 tabular-nums">
              / {(safeTarget / 1000).toFixed(2)} L
            </span>
          </div>

          {isGoalReached ? (
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-heading font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>¡Meta cumplida!</span>
            </span>
          ) : (
            <span className="text-xs font-semibold text-sky-700 tabular-nums">
              Te faltan <strong>{remainingMl} ml</strong> ({percentage}%)
            </span>
          )}
        </div>

        {/* Barra de hidratación animada */}
        <div className="h-3.5 w-full bg-sky-50 rounded-full overflow-hidden border border-sky-200/70">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out-expo ${
              isGoalReached
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                : 'bg-gradient-to-r from-sky-600 to-cyan-400'
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>

      {/* Controles rápidos */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => updateAmount(amountMl + 250)}
            className="btn-uiverse btn-uiverse-navy inline-flex items-center space-x-1.5 px-3.5 py-2 font-heading font-bold text-xs"
          >
            <Plus className="w-3.5 h-3.5 text-sky-300" />
            <span>+250 ml (Vaso)</span>
          </button>

          <button
            type="button"
            onClick={() => updateAmount(amountMl + 500)}
            className="btn-uiverse inline-flex items-center space-x-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-heading font-bold text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+500 ml (Botella)</span>
          </button>

          <button
            type="button"
            onClick={() => updateAmount(amountMl - 250)}
            disabled={amountMl === 0}
            className="btn-uiverse btn-uiverse-cream inline-flex items-center space-x-1 px-3 py-2 font-heading font-semibold text-xs"
            title="Restar 250 ml"
          >
            <Minus className="w-3.5 h-3.5" />
            <span>250</span>
          </button>
        </div>

        <div className="flex items-center space-x-2">
          {saving && <span className="text-[11px] text-brand-navy/50">Guardando...</span>}
          {amountMl > 0 && (
            <button
              type="button"
              onClick={() => updateAmount(0)}
              className="btn-tactile p-2 rounded-xl text-brand-navy/40 hover:text-brand-red hover:bg-brand-red/10 transition-colors"
              title="Reiniciar contador de hoy"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

