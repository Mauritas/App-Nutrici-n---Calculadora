# Calculadora de Raciones — Lic. Mauro Gómez

Web App para pacientes del consultorio nutricional del Lic. Mauro Gómez. Permite consultar la fórmula sintética diaria, calcular la composición nutricional de recetas por porción, ver leyendas nutricionales y porcentaje de adecuación por momento del día, escanear códigos de barras EAN y guardar recetas personales.

## Stack
- **Frontend / Backend**: Next.js 15 (App Router + Server Actions) + Tailwind CSS
- **Base de datos**: Neon (PostgreSQL serverless)
- **Autenticación**: Clerk (Core 3)
- **Escáner EAN**: `html5-qrcode`

## Configuración local
1. Copia `.env.example` a `.env.local` y completa tus credenciales de **Neon** y **Clerk**.
2. Instala dependencias:
   ```bash
   npm install
   ```
3. Inicializa las tablas y carga los 20 alimentos iniciales (ENNyS 2 / SARA 2):
   ```bash
   npm run db:init
   ```
4. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## Estructura principal
- `app/` — Páginas (`/login`, `/dashboard`, `/calculator`, `/recipes`) y Server Actions (`app/actions/`).
- `components/` — Componentes de UI (calculadora, buscador de alimentos, escáner, navegación, login).
- `lib/db/` — Conexión y mapeadores para Neon.
- `lib/nutrition/` — Motor puro de cálculos nutricionales y adecuación calórica.
- `db/` — Esquema SQL (`schema.sql`) y datos iniciales (`seed.sql`).
- `scripts/init-db.mjs` — Script para inicializar Neon.
- `public/logos/` — Logos oficiales de marca.
