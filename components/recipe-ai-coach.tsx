'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Send, Loader2, Bot } from 'lucide-react';
import { askRecipeCoach, CoachMessage, RecipeCoachContext } from '@/app/actions/recipe-coach';

interface RecipeAiCoachProps {
  context: RecipeCoachContext;
}

export default function RecipeAiCoach({ context }: RecipeAiCoachProps) {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const protGap = Math.round((context.targets.mealProtein - context.perServing.proteins_g) * 10) / 10;

  const quickPrompts = [
    protGap > 2
      ? `Me faltan ${protGap}g de proteína en esta receta, ¿cómo la fortifico?`
      : '¿Cómo puedo mejorar el perfil nutricional de esta receta?',
    '¿Cómo ajusto las calorías sin perder saciedad?',
    'Sugerime 2 ideas rápidas para este momento del día',
  ];

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: CoachMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await askRecipeCoach(nextMessages, context);
      if (res.ok && res.reply) {
        setMessages((prev) => [...prev, { role: 'assistant', content: res.reply! }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: res.error || 'No pude responder ahora, intenta de nuevo.' },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  if (!mounted) return null;

  return createPortal(
    <>
      {/* Botón flotante siempre anclado al viewport */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="btn-uiverse btn-uiverse-navy fixed bottom-24 right-4 md:bottom-6 md:right-6 z-40 space-x-2 px-4 py-2.5 !rounded-full text-xs shadow-xl"
          aria-label="Abrir Asistente IA de Recetas"
        >
          <Sparkles className="w-4 h-4 text-brand-gold" />
          <span>Mejorar con IA</span>
        </button>
      )}

      {/* Drawer / Ventana de Chat */}
      {isOpen && (
        <div className="animate-modal-enter fixed bottom-24 right-3 left-3 sm:left-auto sm:right-6 md:bottom-6 z-50 sm:w-96 card-uiverse-static flex flex-col overflow-hidden max-h-[70dvh]">
          <div className="bg-brand-navy text-white px-5 py-3.5 flex items-center justify-between border-b border-brand-gold/25">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 rounded-xl bg-brand-gold/20 text-brand-gold">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-heading font-bold text-sm text-white">Asistente de Recetas IA</h3>
                <p className="text-[11px] text-brand-cream/70">
                  Objetivo {context.mealType}: {context.targets.mealKcal} kcal • {context.targets.mealProtein}g prot
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="btn-tactile p-1.5 rounded-xl text-brand-cream/70 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-brand-cream/40 min-h-[200px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="bg-white border border-brand-navy/10 rounded-2xl p-3.5 text-xs text-brand-navy/80 leading-relaxed space-y-1.5">
                  <p>
                    ¡Hola! Ya estoy viendo los ingredientes y macros de tu receta actual. Preguntame cómo fortificarla o elegí una sugerencia rápida:
                  </p>
                  {!context.title.trim() && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      💡 Tip: ponerle un nombre a tu receta (ej. &quot;Avena nocturna fría&quot;) ayuda a que te sugiera ingredientes exactos para esa preparación.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="btn-tactile w-full text-left px-3.5 py-2.5 rounded-xl bg-white hover:bg-brand-sage/40 border border-brand-navy/15 text-xs font-semibold text-brand-navy transition-colors"
                    >
                      ✨ {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-brand-navy text-white rounded-br-sm'
                        : 'bg-white border border-brand-navy/10 text-brand-navy rounded-bl-sm shadow-sm'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-brand-navy/10 rounded-2xl px-3.5 py-2.5 text-xs text-brand-navy/70 flex items-center space-x-2 shadow-sm">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-gold" />
                  <span>Pensando opciones para tu receta...</span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-brand-navy/10 flex items-center space-x-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: ¿Qué le sumo para llegar a la proteína?"
              className="input-uiverse flex-1 px-3.5 py-2 text-base sm:text-xs"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn-uiverse btn-uiverse-primary p-2.5 disabled:opacity-40"
              aria-label="Enviar consulta"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>,
    document.body
  );
}
