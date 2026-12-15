import { requireAuth } from '@/lib/guards';
import { getCurrentMembership } from '@/lib/membership';

export const instant = false;

export default async function Home() {
  const user = await requireAuth();

  const membership = await getCurrentMembership();
  const role = membership?.role;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Home</h1>
      <p className="text-muted-foreground mb-4">
        Welcome to ClassEdu - your class coordination hub.
      </p>
      <div className="bg-muted p-4 rounded-lg">
        <p className="text-sm">
          <strong>Email:</strong> {user.email}
        </p>
        <p className="text-sm">
          <strong>Role:</strong> {role || 'Not assigned'}
        </p>
      </div>
    </div>
  );
}
