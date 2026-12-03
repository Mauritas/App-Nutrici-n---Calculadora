import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Montserrat, Karla } from "next/font/google";
import Navigation from "@/components/navigation";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-montserrat",
  display: "swap",
});

const karla = Karla({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-karla",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Lic. Mauro Gómez - Calculadora de Raciones Nutricionales",
  description: "Calculadora de raciones inteligente y evaluación de planes alimentarios para pacientes.",
  icons: {
    icon: "/logos/Logo_Isotipo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider signInUrl="/login" afterSignOutUrl="/login">
      <html lang="es" className={`${montserrat.variable} ${karla.variable}`}>
        <body className="font-sans bg-brand-cream text-brand-navy min-h-screen antialiased flex flex-col selection:bg-brand-gold/30 selection:text-brand-navy">
          <Navigation />
          <main className="flex-1 pb-24 md:pb-0">{children}</main>
        </body>
      </html>
    </ClerkProvider>
  );
}
