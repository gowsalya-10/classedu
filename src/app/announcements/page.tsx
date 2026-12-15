import { requireAuth } from '@/lib/guards';

export const instant = false;

export default async function Announcements() {
  await requireAuth();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Announcements</h1>
      <p className="text-muted-foreground">View class announcements here.</p>
    </div>
  );
}
