'use server';

import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { getDb, mapFood, mapRecipe } from '@/lib/db';
import { MealType, Recipe, RecipeIngredientInput } from '@/types/nutrition';
import { getOrCreateProfile } from './profile';

export async function getUserRecipes(): Promise<Recipe[]> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  const sql = getDb();
  const recipeRows = await sql`
    SELECT *
    FROM public.recipes
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;

  if (recipeRows.length === 0) return [];

  const ingredientRows = await sql`
    SELECT
      ri.recipe_id,
      ri.weight_g,
      f.*
    FROM public.recipe_ingredients ri
    JOIN public.recipes r ON r.id = ri.recipe_id
    JOIN public.foods f ON f.id = ri.food_id
    WHERE r.user_id = ${userId}
  `;

  const ingredientsByRecipe = new Map<string, RecipeIngredientInput[]>();
  for (const row of ingredientRows) {
    const recipeId = String(row.recipe_id);
    const list = ingredientsByRecipe.get(recipeId) || [];
    list.push({
      food: mapFood(row),
      weight_g: Number(row.weight_g),
    });
    ingredientsByRecipe.set(recipeId, list);
  }

  return recipeRows.map((row) => {
    const recipe = mapRecipe(row);
    recipe.ingredients = ingredientsByRecipe.get(recipe.id || '') || [];
    return recipe;
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_MEAL_TYPES = new Set<MealType>([
  'desayuno',
  'almuerzo',
  'merienda',
  'cena',
  'colación',
]);

export async function createRecipe(input: {
  title: string;
  servings: number;
  meal_type: MealType;
  ingredients: { food_id: string; weight_g: number }[];
}): Promise<Recipe> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  const title = typeof input?.title === 'string' ? input.title.trim().slice(0, 120) : '';
  if (!title) {
    throw new Error('El título de la receta es obligatorio.');
  }

  const servings = Number.isFinite(Number(input?.servings))
    ? Math.max(1, Math.min(100, Math.round(Number(input.servings))))
    : 1;

  if (!VALID_MEAL_TYPES.has(input?.meal_type)) {
    throw new Error('Tipo de comida inválido.');
  }

  if (!Array.isArray(input?.ingredients) || input.ingredients.length === 0 || input.ingredients.length > 50) {
    throw new Error('La receta debe tener entre 1 y 50 ingredientes.');
  }

  const validIngredients = input.ingredients.map((item) => {
    if (typeof item?.food_id !== 'string' || !UUID_RE.test(item.food_id)) {
      throw new Error('Ingrediente inválido.');
    }
    const weight = Number(item?.weight_g);
    if (!Number.isFinite(weight) || weight <= 0 || weight > 10000) {
      throw new Error('Peso de ingrediente inválido.');
    }
    return { food_id: item.food_id, weight_g: Math.round(weight * 100) / 100 };
  });

  // Asegurar que el perfil del usuario exista para respetar la FK
  await getOrCreateProfile();

  const sql = getDb();
  const insertedRecipes = await sql`
    INSERT INTO public.recipes (user_id, title, servings, meal_type)
    VALUES (${userId}, ${title}, ${servings}, ${input.meal_type})
    RETURNING *
  `;

  const recipe = mapRecipe(insertedRecipes[0]);

  for (const item of validIngredients) {
    await sql`
      INSERT INTO public.recipe_ingredients (recipe_id, food_id, weight_g)
      VALUES (${recipe.id}, ${item.food_id}, ${item.weight_g})
    `;
  }

  revalidatePath('/recipes');
  return recipe;
}

export async function deleteRecipe(recipeId: string): Promise<void> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('No autorizado.');
  }

  if (typeof recipeId !== 'string' || !UUID_RE.test(recipeId)) {
    throw new Error('ID de receta inválido.');
  }

  const sql = getDb();
  await sql`
    DELETE FROM public.recipes
    WHERE id = ${recipeId} AND user_id = ${userId}
  `;

  revalidatePath('/recipes');
}

