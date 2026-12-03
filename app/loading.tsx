export default function Loading() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 animate-fade-in-up">
      <div className="card-uiverse-static px-8 py-7 flex flex-col items-center space-y-4 bg-white">
        <div className="w-32 h-24 flex items-center justify-center animate-logo-float overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/Logo negro_vertical.svg"
            alt="Lic. Mauro Gómez - Nutricionista"
            className="w-full h-full object-contain scale-110"
          />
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
