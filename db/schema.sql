-- Esquema de Base de Datos en Neon (PostgreSQL) - Consultorio Lic. Mauro Gómez
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "unaccent";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Wrapper inmutable de unaccent para índices de búsqueda rápida en español
CREATE OR REPLACE FUNCTION public.f_unaccent(text)
RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS
$$ SELECT public.unaccent('public.unaccent', $1) $$;

-- 1. Tabla de Perfiles de Paciente (id = Clerk User ID, ej: "user_2abc...")
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  target_kcal NUMERIC(6,2) NOT NULL DEFAULT 2000.00,
  target_carbs_g NUMERIC(6,2) NOT NULL DEFAULT 250.00,
  target_protein_g NUMERIC(6,2) NOT NULL DEFAULT 100.00,
  target_fats_g NUMERIC(6,2) NOT NULL DEFAULT 66.00,
  target_water_ml INTEGER NOT NULL DEFAULT 2500,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS target_water_ml INTEGER NOT NULL DEFAULT 2500;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_allergies TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_dislikes TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_objective TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_pathologies TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_desayuno BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_merienda BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS colaciones_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan_uploaded_at TIMESTAMPTZ;

-- 1b. Registro Diario de Hidratación por Paciente
CREATE TABLE IF NOT EXISTS public.water_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount_ml INTEGER NOT NULL DEFAULT 0 CHECK (amount_ml >= 0),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, log_date)
);

-- 1c. Control de Cuota Diaria de IA por Paciente (Guardrail anti-abuso)
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('recipe_coach', 'label_scan')),
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, action_type, usage_date)
);

-- 2. Tabla de Alimentos (ARGENFOODS UNLu + Góndola Argentina Open Food Facts)
CREATE TABLE IF NOT EXISTS public.foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  brand TEXT,
  barcode TEXT UNIQUE,
  serving_size_g NUMERIC(6,2) NOT NULL DEFAULT 100.00,
  energy_kcal NUMERIC(7,2) NOT NULL,
  proteins_g NUMERIC(6,2) NOT NULL,
  total_carbs_g NUMERIC(6,2) NOT NULL,
  total_fats_g NUMERIC(6,2) NOT NULL,
  saturated_fats_g NUMERIC(6,2) DEFAULT 0.00,
  sugars_g NUMERIC(6,2) DEFAULT 0.00,
  fiber_g NUMERIC(6,2) DEFAULT 0.00,
  sodium_mg NUMERIC(7,2) DEFAULT 0.00,
  calcium_mg NUMERIC(7,2) DEFAULT 0.00,
  iron_mg NUMERIC(6,2) DEFAULT 0.00,
  potassium_mg NUMERIC(7,2) DEFAULT 0.00,
  zinc_mg NUMERIC(6,2) DEFAULT 0.00,
  vitamin_c_mg NUMERIC(6,2) DEFAULT 0.00,
  source TEXT NOT NULL DEFAULT 'seed',
  source_id TEXT UNIQUE,
  search_aliases TEXT,
  is_official BOOLEAN DEFAULT true,
  owner_user_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Migración idempotente para bases existentes
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS owner_user_id TEXT REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS saturated_fats_g NUMERIC(6,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS sugars_g NUMERIC(6,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS calcium_mg NUMERIC(7,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS iron_mg NUMERIC(6,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS potassium_mg NUMERIC(7,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS zinc_mg NUMERIC(6,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS vitamin_c_mg NUMERIC(6,2) DEFAULT 0.00;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'seed';
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS source_id TEXT;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS search_aliases TEXT;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS unit_label TEXT;
ALTER TABLE public.foods ADD COLUMN IF NOT EXISTS unit_weight_g NUMERIC(6,2);
ALTER TABLE public.foods ALTER COLUMN energy_kcal TYPE NUMERIC(7,2);
ALTER TABLE public.foods ALTER COLUMN sodium_mg TYPE NUMERIC(7,2);

-- 3. Tabla de Recetas Creadas por Pacientes
CREATE TABLE IF NOT EXISTS public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  servings INTEGER NOT NULL DEFAULT 1 CHECK (servings > 0),
  meal_type TEXT CHECK (meal_type IN ('desayuno', 'almuerzo', 'merienda', 'cena', 'colación')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabla de Ingredientes por Receta
CREATE TABLE IF NOT EXISTS public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  food_id UUID NOT NULL REFERENCES public.foods(id) ON DELETE RESTRICT,
  weight_g NUMERIC(6,2) NOT NULL CHECK (weight_g > 0)
);

-- Índices para consultas y búsqueda inteligente en español (stemming + sin tildes + difusa)
DROP INDEX IF EXISTS public.idx_foods_source_id;
CREATE UNIQUE INDEX IF NOT EXISTS idx_foods_source_id ON public.foods (source_id);
CREATE INDEX IF NOT EXISTS idx_foods_fts_es ON public.foods USING GIN (
  to_tsvector(
    'spanish',
    public.f_unaccent(
      COALESCE(name, '') || ' ' || COALESCE(brand, '') || ' ' || COALESCE(category, '') || ' ' || COALESCE(search_aliases, '')
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_foods_name_trgm ON public.foods USING GIN (
  lower(public.f_unaccent(COALESCE(name, '') || ' ' || COALESCE(brand, ''))) gin_trgm_ops
);
CREATE INDEX IF NOT EXISTS idx_recipes_user_id ON public.recipes (user_id);
CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe_id ON public.recipe_ingredients (recipe_id);
