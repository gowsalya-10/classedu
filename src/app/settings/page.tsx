import { requireAuth } from '@/lib/guards';

export const instant = false;

export default async function Settings() {
  await requireAuth();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <p className="text-muted-foreground">Configure your preferences here.</p>
    </div>
  );
}
