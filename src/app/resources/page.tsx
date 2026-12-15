import { requireAuth } from '@/lib/guards';

export const instant = false;

export default async function Resources() {
  await requireAuth();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Resources</h1>
      <p className="text-muted-foreground">Access shared resources here.</p>
    </div>
  );
}
