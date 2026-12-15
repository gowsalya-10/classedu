import { requireAuth } from '@/lib/guards';

export const instant = false;

export default async function Messages() {
  await requireAuth();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Messages</h1>
      <p className="text-muted-foreground">Class messaging space.</p>
    </div>
  );
}
