import { requireAuth } from '@/lib/guards';

export const instant = false;

export default async function Calendar() {
  await requireAuth();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Calendar</h1>
      <p className="text-muted-foreground">View your calendar here.</p>
    </div>
  );
}
