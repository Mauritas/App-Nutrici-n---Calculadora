'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Profile, WaterLog } from '@/types/nutrition';
import { MEAL_DISTRIBUTION } from '@/lib/nutrition/calculator';
import WaterTracker from '@/components/water-tracker';
import {
  Calculator,
  BookOpen,
  Camera,
  Flame,
  Dumbbell,
  Wheat,
  Droplet,
  Sparkles,
  ChevronRight,
  FileUp,
  Lock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { importPlanPdf } from '@/app/actions/import-plan-pdf';

interface DashboardClientProps {
  initialProfile: Profile | null;
  initialWaterLog: WaterLog;
}

export default function DashboardClient({ initialProfile, initialWaterLog }: DashboardClientProps) {
  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const handlePlanPdfSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPdf(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await importPlanPdf(formData);
      if (res.ok && res.profile) {
        setProfile(res.profile);
        setUploadSuccess(
          `Plan cargado: ${res.profile.target_kcal} kcal • ${res.profile.target_protein_g}g prot • ${(res.profile.target_water_ml / 1000).toFixed(1)}L agua.`
        );
      } else {
        setUploadError(res.error || 'No se pudo leer el PDF.');
      }
    } catch (err) {
      console.error(err);
      setUploadError('Error al subir el plan alimentario.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const targetKcal = profile?.target_kcal || 2000;
  const targetProtein = profile?.target_protein_g || 100;
  const targetCarbs = profile?.target_carbs_g || 250;
  const targetFats = profile?.target_fats_g || 66;
  const targetWater = profile?.target_water_ml || 2500;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Input oculto para subir PDF del Plan Alimentario */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handlePlanPdfSelected}
        className="hidden"
      />

      {/* Tarjeta de Bienvenida del Paciente */}
      <div className="animate-fade-in-up card-uiverse-dark p-5 sm:p-8 relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-2 z-10">
          <div className="inline-flex items-center space-x-2 bg-brand-gold/20 text-brand-gold px-3 py-1 rounded-full text-xs font-heading font-semibold border border-brand-gold/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Consultorio Lic. Mauro Gómez</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
            ¡Hola, {profile?.full_name || 'Paciente'}!
          </h1>
          <p className="text-sm text-brand-cream/85 max-w-3xl leading-relaxed">
            {profile?.plan_objective
              ? profile.plan_objective
              : 'Bienvenido a tu calculadora de raciones. Carga tu Plan Alimentario en PDF para sincronizar automáticamente tus metas diarias.'}
          </p>
          {(profile?.plan_allergies || profile?.plan_dislikes) && (
            <div className="flex flex-wrap gap-2 mt-1">
              {profile?.plan_allergies && (
                <div className="inline-flex items-center space-x-1.5 bg-brand-red/25 border border-brand-red/50 text-rose-100 px-3 py-1 rounded-full text-xs font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  <span>Alergia / Intolerancia: {profile.plan_allergies}</span>
                </div>
              )}
              {profile?.plan_dislikes && (
                <div className="inline-flex items-center space-x-1.5 bg-white/10 border border-white/20 text-brand-cream/90 px-3 py-1 rounded-full text-xs font-medium">
                  <span>Evita: {profile.plan_dislikes}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Accesos Rápidos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 animate-fade-in-up">
        <Link
          href="/calculator"
          className="card-uiverse btn-tactile group p-5 sm:p-6 flex items-center justify-between"
        >
          <div className="flex items-center space-x-4">
            <div className="p-3.5 bg-brand-red text-white rounded-2xl shadow-sm group-hover:scale-105 transition-transform duration-200 ease-out-expo">
              <Calculator className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-brand-navy">Calculadora de Raciones</h3>
              <p className="text-xs text-brand-navy/65">Arma recetas y evalúa porciones</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-brand-navy/40 group-hover:text-brand-navy group-hover:translate-x-0.5 transition-all" />
        </Link>

        <Link
          href="/calculator?scan=1"
          className="card-uiverse btn-tactile group p-5 sm:p-6 flex items-center justify-between"
        >
          <div className="flex items-center space-x-4">
            <div className="p-3.5 bg-brand-gold text-brand-navy rounded-2xl shadow-sm group-hover:scale-105 transition-transform duration-200 ease-out-expo">
              <Camera className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-brand-navy">Escanear Tabla Nutricional</h3>
              <p className="text-xs text-brand-navy/65">Foto de etiqueta → cálculo cada 100g</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-brand-navy/40 group-hover:text-brand-navy group-hover:translate-x-0.5 transition-all" />
        </Link>

        <Link
          href="/recipes"
          className="card-uiverse btn-tactile group p-5 sm:p-6 flex items-center justify-between"
        >
          <div className="flex items-center space-x-4">
            <div className="p-3.5 bg-brand-navy text-white rounded-2xl shadow-sm group-hover:scale-105 transition-transform duration-200 ease-out-expo">
              <BookOpen className="w-6 h-6 text-brand-sage" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-base text-brand-navy">Mis Recetas</h3>
              <p className="text-xs text-brand-navy/65">Gestiona tus comidas guardadas</p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-brand-navy/40 group-hover:text-brand-navy group-hover:translate-x-0.5 transition-all" />
        </Link>
      </div>

      {/* Contador Dinámico de Agua Diario */}
      <WaterTracker initialAmountMl={initialWaterLog.amount_ml} targetMl={targetWater} />

      {/* Resumen de Fórmula Sintética (Solo lectura — se actualiza cargando el PDF oficial) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 animate-fade-in-up">
        <div className="lg:col-span-6 card-uiverse-static p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-heading text-lg font-bold text-brand-navy">Tu Plan Alimentario Diario</h3>
                <span
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-brand-navy/5 text-brand-navy/70 text-[10px] font-heading font-semibold"
                  title="Valores bloqueados — se cargan desde tu plan oficial en PDF"
                >
                  <Lock className="w-2.5 h-2.5" />
                  <span>Oficial</span>
                </span>
              </div>
              <p className="text-xs text-brand-navy/60">
                Se sincroniza automáticamente desde el PDF de tu consulta
              </p>
            </div>

            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="btn-uiverse btn-uiverse-primary flex items-center space-x-2 px-4 py-2 text-xs font-heading font-bold"
            >
              {uploadingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Leyendo PDF...</span>
                </>
              ) : (
                <>
                  <FileUp className="w-3.5 h-3.5" />
                  <span>Cargar Plan PDF</span>
                </>
              )}
            </button>
          </div>

          {uploadError && (
            <div className="p-3 rounded-xl bg-brand-red/10 border border-brand-red/30 text-brand-red text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          {uploadSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-brand-cream rounded-2xl border border-brand-navy/10">
              <div className="flex items-center space-x-2 text-brand-red text-xs font-heading font-bold mb-1">
                <Flame className="w-4 h-4" />
                <span>Energía Diaria</span>
              </div>
              <div className="font-heading text-2xl font-extrabold text-brand-navy tabular-nums">
                {targetKcal} <span className="font-sans text-xs font-semibold opacity-70">kcal</span>
              </div>
            </div>

            <div className="p-4 bg-brand-cream rounded-2xl border border-brand-navy/10">
              <div className="flex items-center space-x-2 text-brand-navy text-xs font-heading font-bold mb-1">
                <Dumbbell className="w-4 h-4 text-emerald-700" />
                <span>Proteínas Objetivo</span>
              </div>
              <div className="font-heading text-2xl font-extrabold text-brand-navy tabular-nums">
                {targetProtein} <span className="font-sans text-xs font-semibold opacity-70">g</span>
              </div>
            </div>

            <div className="p-4 bg-brand-cream rounded-2xl border border-brand-navy/10">
              <div className="flex items-center space-x-2 text-brand-navy text-xs font-heading font-bold mb-1">
                <Wheat className="w-4 h-4 text-brand-gold" />
                <span>Carbohidratos</span>
              </div>
              <div className="font-heading text-2xl font-extrabold text-brand-navy tabular-nums">
                {targetCarbs} <span className="font-sans text-xs font-semibold opacity-70">g</span>
              </div>
            </div>

            <div className="p-4 bg-brand-cream rounded-2xl border border-brand-navy/10">
              <div className="flex items-center space-x-2 text-brand-red text-xs font-heading font-bold mb-1">
                <Droplet className="w-4 h-4" />
                <span>Grasas Totales</span>
              </div>
              <div className="font-heading text-2xl font-extrabold text-brand-navy tabular-nums">
                {targetFats} <span className="font-sans text-xs font-semibold opacity-70">g</span>
              </div>
            </div>
          </div>
        </div>

        {/* Distribución por Momentos del Día (Kcal + Proteína) */}
        <div className="lg:col-span-6 card-uiverse-static p-6 space-y-6">
          <div>
            <h3 className="font-heading text-lg font-bold text-brand-navy">Distribución por Momentos del Día</h3>
            <p className="text-xs text-brand-navy/60">Presupuesto calórico y proteico sugerido por comida</p>
          </div>

          <div className="space-y-3">
            {Object.entries(MEAL_DISTRIBUTION).map(([key, info]) => {
              const targetKcalMeal = Math.round(targetKcal * info.targetRatio);
              const targetProtMeal = Math.round(targetProtein * info.targetRatio);
              return (
                <div
                  key={key}
                  className="p-3.5 bg-brand-cream/55 rounded-2xl border border-brand-navy/10 flex items-center justify-between hover:border-brand-gold/60 transition-colors"
                >
                  <div>
                    <span className="font-heading font-bold text-sm text-brand-navy capitalize">{key}</span>
                    <span className="block text-[11px] text-brand-navy/60">
                      Rango recomendado: {Math.round(info.minRatio * 100)}% - {Math.round(info.maxRatio * 100)}%
                    </span>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="font-heading font-extrabold text-sm text-brand-navy">
                      {targetKcalMeal} kcal
                    </span>
                    <span className="block text-xs font-semibold text-emerald-700">
                      {targetProtMeal} g proteína
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
