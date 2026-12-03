import RecipesClient from '@/components/recipes-client';
import { getUserRecipes } from '@/app/actions/recipes';
import { getOrCreateProfile } from '@/app/actions/profile';

export default async function RecipesPage() {
  const [recipes, profile] = await Promise.all([
    getUserRecipes().catch(() => []),
    getOrCreateProfile().catch(() => null),
  ]);
  return <RecipesClient initialRecipes={recipes} profile={profile} />;
}
