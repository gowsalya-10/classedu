import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
vi.mock('next/headers', () => ({
  cookies: () => ({
    getAll: () => [],
    set: vi.fn(),
  }),
}));

// next/navigation's redirect() throws a Next.js-internal NEXT_REDIRECT error.
// We replace it with a plain throw so tests can assert it was called.
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireAuth, requireStaff } from '@/lib/guards';

function makeSupabase(
  user: { id: string } | null,
  membership: { role: string } | null
) {
  const selectBuilder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: membership, error: null }),
  };
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
    },
    from: vi.fn().mockReturnValue(selectBuilder),
  };
}

// ─── requireAuth ──────────────────────────────────────────────────────────────
describe('requireAuth', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the user when authenticated', async () => {
    const fakeUser = { id: 'usr-1' };
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(makeSupabase(fakeUser, null));
    const user = await requireAuth();
    expect(user).toEqual(fakeUser);
  });

  it('redirects to /auth/sign-in when no user', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(makeSupabase(null, null));
    await expect(requireAuth()).rejects.toThrow('REDIRECT:/auth/sign-in');
    expect(redirect).toHaveBeenCalledWith('/auth/sign-in');
  });
});

// ─── requireStaff ─────────────────────────────────────────────────────────────
describe('requireStaff', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the user when the user is staff', async () => {
    const fakeUser = { id: 'usr-2' };
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase(fakeUser, { role: 'staff' })
    );
    const user = await requireStaff();
    expect(user).toEqual(fakeUser);
  });

  it('redirects to / when the user is not staff (student)', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'usr-3' }, { role: 'student' })
    );
    await expect(requireStaff()).rejects.toThrow('REDIRECT:/');
    expect(redirect).toHaveBeenCalledWith('/');
  });

  it('redirects to / when the user is not staff (representative)', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'usr-4' }, { role: 'representative' })
    );
    await expect(requireStaff()).rejects.toThrow('REDIRECT:/');
    expect(redirect).toHaveBeenCalledWith('/');
  });

  it('redirects to /auth/sign-in when no user', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(makeSupabase(null, null));
    await expect(requireStaff()).rejects.toThrow('REDIRECT:/auth/sign-in');
    expect(redirect).toHaveBeenCalledWith('/auth/sign-in');
  });
});
