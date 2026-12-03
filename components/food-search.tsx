'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, Plus, Sparkles, ShoppingBag, Globe, Loader2 } from 'lucide-react';
import { Food } from '@/types/nutrition';
import {
  searchFoods as searchFoodsAction,
  searchGondolaLive,
  selectGondolaProduct,
} from '@/app/actions/foods';
import type { OffProductCandidate } from '@/lib/nutrition/openfoodfacts';

interface FoodSearchProps {
  onSelectFood: (food: Food) => void;
}

export default function FoodSearch({ onSelectFood }: FoodSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Food[]>([]);
  const [gondolaResults, setGondolaResults] = useState<OffProductCandidate[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingGondola, setLoadingGondola] = useState(false);
  const [savingBarcode, setSavingBarcode] = useState<string | null>(null);
  const [gondolaSearched, setGondolaSearched] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setGondolaResults([]);
    setGondolaSearched(false);

    if (!query.trim()) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const searchFoods = async () => {
      setLoading(true);
      try {
        const data = await searchFoodsAction(query);
        setResults(data || []);
      } catch (err) {
        console.error('Error buscando alimentos:', err);
        setResults([]);
      } finally {
        setLoading(false);
        setIsOpen(true);
      }
    };

    const timer = setTimeout(searchFoods, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchGondola = async () => {
    if (!query.trim() || loadingGondola) return;
    setLoadingGondola(true);
    try {
      const live = await searchGondolaLive(query);
      setGondolaResults(live);
      setGondolaSearched(true);
    } catch (err) {
      console.error('Error buscando en góndola:', err);
      setGondolaResults([]);
      setGondolaSearched(true);
    } finally {
      setLoadingGondola(false);
    }
  };

  const handleSelect = (food: Food) => {
    onSelectFood(food);
    setQuery('');
    setIsOpen(false);
  };

  const handleSelectGondola = async (candidate: OffProductCandidate) => {
    setSavingBarcode(candidate.barcode);
    try {
      const savedFood = await selectGondolaProduct(candidate);
      onSelectFood(savedFood);
      setQuery('');
      setGondolaResults([]);
      setIsOpen(false);
    } catch (err) {
      console.error('Error guardando producto de góndola:', err);
    } finally {
      setSavingBarcode(null);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-navy/50" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar alimento o marca (ej: nuez, leche proteica, serenísima, pechuga...)"
          className="input-uiverse w-full pl-11 pr-4 py-3 text-sm placeholder-brand-navy/45"
        />
      </div>

      {/* Menú Flotante de Resultados */}
      {isOpen && (
        <div className="animate-popover absolute left-0 right-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-brand-navy/10 overflow-hidden z-50 max-h-96 overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-xs text-brand-navy/60 flex items-center justify-center space-x-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-gold" />
              <span>Buscando en base argentina (ARGENFOODS + Góndola)...</span>
            </div>
          ) : (
            <>
              {results.length > 0 ? (
                results.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => handleSelect(food)}
                    className="w-full text-left px-4 py-3 hover:bg-brand-cream/60 transition-colors flex items-center justify-between border-b border-gray-100"
                  >
                    <div className="pr-3">
                      <div className="font-semibold text-sm text-brand-navy flex flex-wrap items-center gap-1.5">
                        <span>{food.name}</span>
                        {food.source === 'openfoodfacts' ? (
                          <span className="bg-brand-gold/20 text-brand-navy text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center space-x-1">
                            <ShoppingBag className="w-2.5 h-2.5 text-brand-gold" />
                            <span>Góndola</span>
                          </span>
                        ) : (
                          <span className="bg-brand-sage/50 text-brand-navy text-[10px] px-2 py-0.5 rounded-full font-medium flex items-center space-x-1">
                            <Sparkles className="w-2.5 h-2.5 text-brand-gold" />
                            <span>ARGENFOODS</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-brand-navy/60 flex flex-wrap items-center gap-x-2 mt-0.5 tabular-nums">
                        <span>{food.category}</span>
                        {food.brand && <span>• {food.brand}</span>}
                        <span>• {food.energy_kcal} kcal</span>
                        <span>• {food.proteins_g}g prot / 100g</span>
                        {food.unit_label && food.unit_weight_g && (
                          <span className="text-brand-navy/80 font-semibold">
                            • 1 {food.unit_label} ({food.unit_weight_g}g)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="bg-brand-navy/5 p-2 rounded-lg text-brand-navy hover:bg-brand-red hover:text-white transition-colors shrink-0">
                      <Plus className="w-4 h-4" />
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-brand-navy/60 border-b border-gray-100">
                  No encontramos &quot;{query}&quot; en la base local.
                </div>
              )}

              {/* Resultados en vivo de Open Food Facts Argentina */}
              {gondolaResults.length > 0 && (
                <div className="bg-brand-cream/40">
                  <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-brand-navy/60 border-b border-brand-navy/10">
                    Resultados en vivo — Góndola Argentina (Open Food Facts)
                  </div>
                  {gondolaResults.map((item) => (
                    <button
                      key={item.barcode}
                      type="button"
                      disabled={savingBarcode === item.barcode}
                      onClick={() => handleSelectGondola(item)}
                      className="w-full text-left px-4 py-3 hover:bg-brand-cream transition-colors flex items-center justify-between border-b border-gray-100 last:border-0 disabled:opacity-60"
                    >
                      <div className="pr-3">
                        <div className="font-semibold text-sm text-brand-navy">
                          {item.name}
                        </div>
                        <div className="text-xs text-brand-navy/60 flex flex-wrap items-center gap-x-2 mt-0.5">
                          {item.brand && <span className="font-medium">{item.brand}</span>}
                          <span>• {item.energy_kcal} kcal</span>
                          <span>• {item.proteins_g}g prot / 100g</span>
                        </div>
                      </div>
                      <div className="bg-brand-gold/20 p-2 rounded-lg text-brand-navy shrink-0">
                        {savingBarcode === item.barcode ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {gondolaSearched && gondolaResults.length === 0 && (
                <div className="p-3 text-center text-xs text-brand-navy/60 bg-brand-cream/30">
                  No se encontraron productos adicionales en Open Food Facts Argentina para &quot;{query}&quot;.
                </div>
              )}

              {/* Botón de búsqueda en vivo en góndola argentina */}
              {!gondolaSearched && query.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={handleSearchGondola}
                  disabled={loadingGondola}
                  className="w-full px-4 py-3 bg-brand-cream/50 hover:bg-brand-cream text-xs font-semibold text-brand-navy flex items-center justify-center space-x-2 transition-colors border-t border-brand-navy/10"
                >
                  {loadingGondola ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-gold" />
                      <span>Buscando en supermercados argentinos...</span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5 text-brand-red" />
                      <span>¿Buscás un producto de marca? Buscar en góndola argentina</span>
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
