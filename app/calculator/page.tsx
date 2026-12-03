import { Suspense } from 'react';
import RecipeBuilder from '@/components/recipe-builder';
import Loading from '@/app/loading';
import { getOrCreateProfile } from '@/app/actions/profile';

export default async function CalculatorPage() {
  const profile = await getOrCreateProfile().catch(() => null);
  return (
    <Suspense fallback={<Loading />}>
      <RecipeBuilder profile={profile} />
    </Suspense>
  );
}
