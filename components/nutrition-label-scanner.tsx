'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Camera,
  Upload,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Calculator,
} from 'lucide-react';
import { Food } from '@/types/nutrition';
import { scanNutritionLabel, saveScannedFood } from '@/app/actions/scan-label';

interface NutritionLabelScannerProps {
  isOpen: boolean;
  onClose: () => void;
  onFoodCreated: (food: Food) => void;
}

async function compressImageToDataUrl(file: File, maxWidth = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function NutritionLabelScanner({
  isOpen,
  onClose,
  onFoodCreated,
}: NutritionLabelScannerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Campos normalizados cada 100g
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Almacén / Góndola');
  const [kcal, setKcal] = useState(0);
  const [proteins, setProteins] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fats, setFats] = useState(0);
  const [fiber, setFiber] = useState(0);
  const [sodium, setSodium] = useState(0);
  const [calcium, setCalcium] = useState(0);
  const [iron, setIron] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const resetAll = () => {
    setPreviewUrl(null);
    setAnalyzing(false);
    setSaving(false);
    setError(null);
    setNotice(null);
    setShowForm(false);
    setName('');
    setBrand('');
    setCategory('Almacén / Góndola');
    setKcal(0);
    setProteins(0);
    setCarbs(0);
    setFats(0);
    setFiber(0);
    setSodium(0);
    setCalcium(0);
    setIron(0);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setNotice(null);
    setAnalyzing(true);

    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPreviewUrl(dataUrl);

      const res = await scanNutritionLabel(dataUrl);
      if (res.ok && res.data) {
        setName(res.data.name || '');
        setBrand(res.data.brand || '');
        setCategory(res.data.category || 'Almacén / Góndola');
        setKcal(res.data.energy_kcal);
        setProteins(res.data.proteins_g);
        setCarbs(res.data.total_carbs_g);
        setFats(res.data.total_fats_g);
        setFiber(res.data.fiber_g);
        setSodium(res.data.sodium_mg);
        setCalcium(res.data.calcium_mg);
        setIron(res.data.iron_mg);
        setShowForm(true);
        setNotice(
          res.data.detected_basis_g !== 100
            ? `Tabla leída sobre porción de ${res.data.detected_basis_g}g y convertida automáticamente a valores cada 100g.`
            : 'Tabla nutricional leída automáticamente cada 100g. Revisa los datos antes de guardar.'
        );
      } else {
        setError(res.error || 'No se pudo leer la imagen.');
        setShowForm(true);
      }
    } catch (err) {
      console.error(err);
      setError('No se pudo procesar la imagen seleccionada.');
      setShowForm(true);
    } finally {
      setAnalyzing(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Ingresa un nombre para identificar este alimento.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const created = await saveScannedFood({
        name,
        brand,
        category,
        energy_kcal: kcal,
        proteins_g: proteins,
        total_carbs_g: carbs,
        total_fats_g: fats,
        fiber_g: fiber,
        sodium_mg: sodium,
        calcium_mg: calcium,
        iron_mg: iron,
      });
      onFoodCreated(created);
      handleClose();
    } catch (err) {
      console.error(err);
      setError('No se pudo guardar el alimento en la base de datos.');
      setSaving(false);
    }
  };

  return createPortal(
    <div className="animate-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="animate-modal-enter card-uiverse-static max-w-lg w-full p-5 sm:p-6 relative space-y-4 max-h-[88dvh] overflow-y-auto">
        <button
          type="button"
          onClick={handleClose}
          className="btn-tactile absolute top-4 right-4 p-2 text-brand-navy/60 hover:text-brand-navy hover:bg-brand-cream rounded-xl"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Encabezado */}
        <div className="flex items-center space-x-3 pr-8">
          <div className="p-2.5 bg-brand-navy text-white rounded-2xl">
            <Camera className="w-5 h-5 text-brand-gold" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-brand-navy text-base">
              Escanear Tabla Nutricional
            </h3>
            <p className="text-xs text-brand-navy/60">
              Saca foto a la etiqueta del envase y calculamos los macros cada 100g automáticamente
            </p>
          </div>
        </div>

        {/* Inputs ocultos de cámara y galería */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelected}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelected}
          className="hidden"
        />

        {/* Botones de captura compactos en 2 columnas */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={analyzing}
            onClick={() => cameraInputRef.current?.click()}
            className="btn-tactile flex items-center justify-center space-x-2 py-2.5 px-3 rounded-xl bg-brand-navy hover:bg-brand-navy/90 text-white font-heading font-bold text-xs shadow-sm disabled:opacity-50"
          >
            <Camera className="w-4 h-4 text-brand-gold shrink-0" />
            <span>Sacar Foto</span>
          </button>

          <button
            type="button"
            disabled={analyzing}
            onClick={() => galleryInputRef.current?.click()}
            className="btn-tactile flex items-center justify-center space-x-2 py-2.5 px-3 rounded-xl bg-brand-cream hover:bg-brand-navy/10 text-brand-navy font-heading font-bold text-xs border border-brand-navy/15 disabled:opacity-50"
          >
            <Upload className="w-4 h-4 text-brand-red shrink-0" />
            <span>Galería</span>
          </button>
        </div>

        {/* Vista previa + Estado de análisis */}
        {previewUrl && (
          <div className="relative rounded-2xl overflow-hidden border border-brand-navy/10 bg-brand-cream/40 max-h-44 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Tabla nutricional" className="max-h-44 object-contain" />
            {analyzing && (
              <div className="absolute inset-0 bg-brand-navy/75 backdrop-blur-[2px] flex flex-col items-center justify-center text-white space-y-2">
                <Loader2 className="w-6 h-6 animate-spin text-brand-gold" />
                <span className="font-heading text-xs font-bold">
                  Leyendo tabla y calculando cada 100g...
                </span>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="p-3 bg-brand-red/10 border border-brand-red/30 text-brand-red text-xs rounded-xl flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && !error && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start space-x-2">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{notice}</span>
          </div>
        )}

        {!showForm && !analyzing && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="text-xs font-semibold text-brand-navy/60 hover:text-brand-navy underline"
            >
              O cargar los datos de la tabla manualmente
            </button>
          </div>
        )}

        {/* Formulario editable de verificación (valores cada 100g) */}
        {showForm && !analyzing && (
          <form onSubmit={handleSave} className="space-y-4 pt-2 border-t border-brand-navy/10">
            <div className="flex items-center space-x-1.5 text-xs font-heading font-bold text-brand-navy">
              <Calculator className="w-4 h-4 text-brand-gold" />
              <span>Valores normalizados cada 100 g / 100 ml</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-heading font-bold text-brand-navy uppercase mb-1">
                  Nombre del Producto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Leche Proteica Descremada"
                  className="w-full px-3 py-2 bg-brand-cream/50 border border-brand-navy/20 rounded-xl text-xs font-semibold text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-gold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-heading font-bold text-brand-navy uppercase mb-1">
                  Marca (opcional)
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Ej: La Serenísima"
                  className="w-full px-3 py-2 bg-brand-cream/50 border border-brand-navy/20 rounded-xl text-xs font-semibold text-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/80 uppercase mb-1">
                  Kcal / 100g
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={kcal}
                  onChange={(e) => setKcal(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-white border border-brand-navy/20 rounded-xl text-xs font-heading font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/80 uppercase mb-1">
                  Prot (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={proteins}
                  onChange={(e) => setProteins(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-white border border-brand-navy/20 rounded-xl text-xs font-heading font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/80 uppercase mb-1">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={carbs}
                  onChange={(e) => setCarbs(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-white border border-brand-navy/20 rounded-xl text-xs font-heading font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/80 uppercase mb-1">
                  Grasas (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={fats}
                  onChange={(e) => setFats(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-white border border-brand-navy/20 rounded-xl text-xs font-heading font-bold text-brand-navy tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/70 uppercase mb-1">
                  Fibra (g)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={fiber}
                  onChange={(e) => setFiber(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-brand-cream/40 border border-brand-navy/15 rounded-xl text-xs font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/70 uppercase mb-1">
                  Sodio (mg)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={sodium}
                  onChange={(e) => setSodium(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-brand-cream/40 border border-brand-navy/15 rounded-xl text-xs font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/70 uppercase mb-1">
                  Calcio (mg)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={calcium}
                  onChange={(e) => setCalcium(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-brand-cream/40 border border-brand-navy/15 rounded-xl text-xs font-bold text-brand-navy tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10px] font-heading font-bold text-brand-navy/70 uppercase mb-1">
                  Hierro (mg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={iron}
                  onChange={(e) => setIron(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 bg-brand-cream/40 border border-brand-navy/15 rounded-xl text-xs font-bold text-brand-navy tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="btn-tactile px-4 py-2.5 rounded-xl border border-brand-navy/20 text-brand-navy font-heading font-semibold text-xs hover:bg-brand-cream"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-tactile flex items-center space-x-2 px-5 py-2.5 bg-brand-red hover:bg-brand-red/90 text-white font-heading font-bold rounded-xl text-xs shadow-md disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Guardar y Agregar a Receta</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}

