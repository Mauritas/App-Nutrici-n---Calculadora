import DashboardClient from '@/components/dashboard-client';
import { getOrCreateProfile } from '@/app/actions/profile';
import { getTodayWaterLog } from '@/app/actions/water';

export default async function DashboardPage() {
  const [profile, waterLog] = await Promise.all([
    getOrCreateProfile().catch(() => null),
    getTodayWaterLog().catch(() => ({
      log_date: new Date().toISOString().slice(0, 10),
      amount_ml: 0,
      target_ml: 2500,
    })),
  ]);

  return <DashboardClient initialProfile={profile} initialWaterLog={waterLog} />;
}
