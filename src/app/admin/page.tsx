import { requireStaff } from '@/lib/guards';

export const instant = false;

export default async function AdminPage() {
  await requireStaff();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Admin Panel</h1>
      <p className="text-muted-foreground">Staff-only administration area.</p>
    </div>
  );
}
