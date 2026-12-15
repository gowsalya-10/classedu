import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY!;

const adminSupabase = createClient(supabaseUrl, supabaseSecretKey);

const TEST_MODE = process.env.TEST_MODE === 'true';

// Test user credentials for development/testing
// These users must be created in Supabase Auth dashboard first
const testUsers = [
  { email: 'staff@sece.ac.in', role: 'staff' },
  { email: 'rep@sece.ac.in', role: 'representative' },
  { email: 'student1@sece.ac.in', role: 'student' },
  { email: 'student2@sece.ac.in', role: 'student' },
];

async function seed() {
  if (!TEST_MODE) {
    console.log('Skipping seed: TEST_MODE is not enabled');
    console.log('Set TEST_MODE=true to run seed in development');
    return;
  }

  console.log('Starting seed...');

  try {
    // Create default class
    const { error: classError } = await adminSupabase
      .from('classes')
      .upsert(
        {
          id: '00000000-0000-0000-0000-000000000001',
          name: 'Computer Science - 2026',
          term: 'Odd Semester 2026-27',
        },
        { onConflict: 'id' }
      );

    if (classError) throw classError;
    console.log('✓ Default class created');

    // Create memberships for test users
    for (const testUser of testUsers) {
      // Check if user exists in profiles
      const { data: existingUser } = await adminSupabase
        .from('profiles')
        .select('id')
        .eq('email', testUser.email)
        .single();

      if (!existingUser) {
        console.log(`⚠ User ${testUser.email} not found in profiles. Create via sign-in first.`);
        continue;
      }

      // Create membership
      const { error: memberError } = await adminSupabase
        .from('class_members')
        .upsert(
          {
            class_id: '00000000-0000-0000-0000-000000000001',
            user_id: existingUser.id,
            role: testUser.role,
          },
          { onConflict: 'class_id,user_id' }
        );

      if (memberError) throw memberError;
      console.log(`✓ Membership created for ${testUser.email} as ${testUser.role}`);
    }

    console.log('Seed completed successfully');
    console.log('\nTest users (create in Supabase Auth dashboard first):');
    testUsers.forEach((user) => {
      console.log(`  - ${user.email} (${user.role})`);
    });
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
}

seed();
