export default function Loading() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 animate-fade-in-up">
      <div className="card-uiverse-static px-8 py-7 flex flex-col items-center space-y-4 bg-white">
        <div className="flex flex-col items-center justify-center animate-logo-float">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/plania-apple-dark.svg"
            alt="PlanIA"
            className="w-16 h-11 object-contain"
          />
          <span className="font-heading font-extrabold text-brand-navy text-2xl tracking-tight leading-none mt-1">
            PlanIA
          </span>
        </div>

        <div className="w-36 h-1.5 bg-brand-cream rounded-full overflow-hidden border border-brand-navy/15">
          <div className="w-16 h-full bg-brand-red rounded-full animate-loader-bar" />
        </div>

        <p className="font-heading text-xs font-bold text-brand-navy/70 tracking-wide uppercase">
          Cargando...
        </p>
      </div>
    </div>
  );
}
