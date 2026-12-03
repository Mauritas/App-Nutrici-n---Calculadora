'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Profile, Recipe } from '@/types/nutrition';
import RecipeCard from '@/components/recipe-card';
import { BookOpen, Plus } from 'lucide-react';
import { deleteRecipe } from '@/app/actions/recipes';

interface RecipesClientProps {
  initialRecipes: Recipe[];
  profile?: Profile | null;
}

export default function RecipesClient({ initialRecipes, profile }: RecipesClientProps) {
  const [recipes, setRecipes] = useState<Recipe[]>(initialRecipes);

  const handleDeleteRecipe = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar esta receta?')) return;

    const prev = recipes;
    setRecipes((curr) => curr.filter((r) => r.id !== id));

    try {
      await deleteRecipe(id);
    } catch (err) {
      console.error(err);
      setRecipes(prev);
      alert('No se pudo eliminar la receta.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in-up">
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center space-x-2">
            <BookOpen className="w-6 h-6 text-brand-red" />
            <h1 className="font-heading text-2xl font-bold text-brand-navy">Mis Recetas Guardadas</h1>
          </div>
          <p className="text-xs text-brand-navy/70 mt-1">
            Revisa y gestiona las preparaciones que has armado para tu plan alimentario.
          </p>
        </div>

        <Link
          href="/calculator"
          className="btn-uiverse btn-uiverse-primary space-x-2 px-4 py-2.5 text-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Receta</span>
        </Link>
      </div>

      {recipes.length === 0 ? (
        <div className="card-uiverse-static p-12 text-center space-y-4">
          <div className="w-16 h-16 bg-brand-cream rounded-full border-2 border-brand-navy/20 flex items-center justify-center mx-auto text-brand-navy/40">
            <BookOpen className="w-8 h-8" />
          </div>
          <h3 className="font-heading text-lg font-bold text-brand-navy">Aún no has guardado recetas</h3>
          <p className="text-xs text-brand-navy/60 max-w-sm mx-auto">
            Usa la Calculadora de Raciones para armar tus comidas, evaluar tu rinde y guardarlas en tu cuenta.
          </p>
          <Link
            href="/calculator"
            className="btn-uiverse btn-uiverse-navy space-x-2 px-5 py-2.5 text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Crear mi primera receta</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} profile={profile} onDelete={handleDeleteRecipe} />
          ))}
        </div>
      )}
    </div>
  );
}
