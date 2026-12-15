import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Mocks ────────────────────────────────────────────────────────────────────
// Mock next/headers so server.ts can be imported in jsdom
vi.mock('next/headers', () => ({
  cookies: () => ({
    getAll: () => [],
    set: vi.fn(),
  }),
}));

// Mock the Supabase server client entirely so tests never need a real connection
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

import { createClient } from '@/lib/supabase/server';
import {
  getCurrentMembership,
  isStaff,
  isRepresentative,
  isStudent,
  type Membership,
} from '@/lib/membership';

// Helper to build a minimal mock Supabase client
function makeSupabase(user: { id: string; email: string } | null, membership: Partial<Membership> | null) {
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

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('getCurrentMembership', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns null when there is no authenticated user', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(makeSupabase(null, null));
    const result = await getCurrentMembership();
    expect(result).toBeNull();
  });

  it('returns the membership record when user is authenticated', async () => {
    const fakeMembership: Membership = {
      class_id: 'cls-1',
      user_id: 'usr-1',
      role: 'student',
      created_at: new Date().toISOString(),
    };
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'usr-1', email: 'student@test.edu' }, fakeMembership)
    );
    const result = await getCurrentMembership();
    expect(result).toEqual(fakeMembership);
  });

  it('returns null when the user has no membership row', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'usr-2', email: 'nobody@test.edu' }, null)
    );
    const result = await getCurrentMembership();
    expect(result).toBeNull();
  });
});

describe('role predicates', () => {
  beforeEach(() => vi.clearAllMocks());

  it('isStaff returns true for a staff member', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'u1', email: 'staff@test.edu' }, { class_id: 'c', user_id: 'u1', role: 'staff', created_at: '' })
    );
    expect(await isStaff()).toBe(true);
  });

  it('isStaff returns false for a student', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'u2', email: 'stu@test.edu' }, { class_id: 'c', user_id: 'u2', role: 'student', created_at: '' })
    );
    expect(await isStaff()).toBe(false);
  });

  it('isRepresentative returns true for a representative', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'u3', email: 'rep@test.edu' }, { class_id: 'c', user_id: 'u3', role: 'representative', created_at: '' })
    );
    expect(await isRepresentative()).toBe(true);
  });

  it('isStudent returns true for a student', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'u4', email: 'stu@test.edu' }, { class_id: 'c', user_id: 'u4', role: 'student', created_at: '' })
    );
    expect(await isStudent()).toBe(true);
  });

  it('all role predicates return false when there is no membership', async () => {
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(
      makeSupabase({ id: 'u5', email: 'x@test.edu' }, null)
    );
    expect(await isStaff()).toBe(false);
    expect(await isRepresentative()).toBe(false);
    expect(await isStudent()).toBe(false);
  });
});
