'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import { Home, Calculator, Camera, BookOpen, LogOut } from 'lucide-react';

function NavigationInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { signOut } = useClerk();

  if (pathname === '/login') {
    return null;
  }

  const handleLogout = async () => {
    await signOut({ redirectUrl: '/login' });
  };

  const isScanActive = pathname === '/calculator' && searchParams.get('scan') === '1';

  const navItems = [
    {
      href: '/dashboard',
      label: 'Mi Plan',
      icon: Home,
      isActive: pathname === '/dashboard',
    },
    {
      href: '/calculator',
      label: 'Calculadora',
      icon: Calculator,
      isActive: pathname === '/calculator' && !isScanActive,
    },
    {
      href: '/calculator?scan=1',
      label: 'Escáner',
      icon: Camera,
      isActive: isScanActive,
    },
    {
      href: '/recipes',
      label: 'Recetas',
      icon: BookOpen,
      isActive: pathname === '/recipes',
    },
  ];

  return (
    <>
      {/* Header superior con logo 30% más grande */}
      <header className="sticky top-0 z-40 bg-brand-navy text-white border-b-2 border-brand-gold/40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[4.75rem] md:h-24 flex items-center justify-between">
          <Link href="/dashboard" className="flex flex-col items-center justify-center hover:opacity-95 transition-opacity py-1 leading-none">
            <div className="relative h-7 w-11 md:h-9 md:w-14">
              <Image
                src="/logos/plania-apple-red.svg"
                alt="PlanIA"
                fill
                className="object-contain"
                priority
              />
            </div>
            <span className="font-heading font-extrabold text-white text-lg md:text-2xl tracking-tight leading-none mt-0.5">
              PlanIA
            </span>
          </Link>

          {/* Navegación Desktop */}
          <nav className="hidden md:flex items-center space-x-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`btn-tactile flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-heading font-semibold border-2 transition-all ${
                    item.isActive
                      ? 'bg-brand-red text-white border-brand-red shadow-[0_3px_0_#00000040]'
                      : 'text-brand-cream/85 border-transparent hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Botón Cerrar Sesión */}
          <button
            type="button"
            onClick={handleLogout}
            className="btn-tactile flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-heading font-semibold text-brand-cream/85 border border-brand-cream/25 hover:border-brand-red hover:bg-brand-red hover:text-white"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4 md:w-3.5 md:h-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      {/* Barra de Navegación Inferior Móvil estilo App Nativa (inspirada en Example) */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 bg-white/95 backdrop-blur-md border-2 border-brand-navy rounded-2xl shadow-[4px_4px_0px_#0B192C] px-2 py-2 flex items-center justify-around"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`btn-tactile relative flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors ${
                item.isActive ? 'text-brand-navy' : 'text-brand-navy/40 hover:text-brand-navy/75'
              }`}
              aria-current={item.isActive ? 'page' : undefined}
            >
              <Icon
                className={`w-5 h-5 transition-transform duration-200 ease-out-expo ${
                  item.isActive ? 'scale-110 stroke-[2.5]' : 'stroke-[1.9]'
                }`}
              />
              <span
                className={`text-[10px] font-heading mt-0.5 ${
                  item.isActive ? 'font-bold text-brand-navy' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
              {/* Punto rojo activo minimalista como en el ejemplo */}
              {item.isActive && (
                <span className="animate-dot-pop w-1.5 h-1.5 rounded-full bg-brand-red mt-0.5" />
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export default function Navigation() {
  return (
    <Suspense fallback={<div className="h-16 md:h-20 bg-brand-navy" />}>
      <NavigationInner />
    </Suspense>
  );
}
