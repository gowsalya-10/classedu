import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type QueryResult = { data: unknown; error: { message: string } | null };
type CheckResult = 'PASS (allowed)' | 'PASS (denied)' | 'FAIL';

const supabaseUrl =
  process.env.SUPABASE_TEST_URL ?? process.env.API_URL ?? '';
const anonKey =
  process.env.SUPABASE_TEST_ANON_KEY ?? process.env.ANON_KEY ?? '';
const serviceRoleKey =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? '';

if (!supabaseUrl || !anonKey || !serviceRoleKey) {
  throw new Error(
    'Set SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, and SUPABASE_TEST_SERVICE_ROLE_KEY to run the RLS permission suite.'
  );
}

const serviceHost = new URL(supabaseUrl).hostname;
if (!['127.0.0.1', 'localhost'].includes(serviceHost)) {
  throw new Error(
    `Refusing to create and delete RLS test users on non-local host ${serviceHost}.`
  );
}

const classA = randomUUID();
const classB = randomUUID();
const runId = randomUUID().slice(0, 8);
const password = `${randomUUID()}-RlsTest!`;
const authOptions = {
  auth: { autoRefreshToken: false, persistSession: false },
};

const admin = createClient(supabaseUrl, serviceRoleKey, authOptions);
const rows: Array<{ role: string; action: string; result: CheckResult }> = [];
const createdUsers: Array<{ id: string; email: string }> = [];

function hasRows(data: unknown): boolean {
  if (Array.isArray(data)) return data.length > 0;
  return data !== null && data !== undefined;
}

async function recordCheck(
  role: string,
  action: string,
  allowed: boolean,
  execute: () => PromiseLike<QueryResult>
): Promise<unknown> {
  const { data, error } = await execute();
  const succeeded = error === null && hasRows(data);
  const passed = allowed ? succeeded : !succeeded;
  rows.push({
    role,
    action,
    result: passed ? (allowed ? 'PASS (allowed)' : 'PASS (denied)') : 'FAIL',
  });
  if (!passed) {
    throw new Error(
      `${role}: expected ${allowed ? 'allowed' : 'denied'} for ${action}; got ${error?.message ?? JSON.stringify(data)}`
    );
  }
  return data;
}

function makeClient(): SupabaseClient {
  return createClient(supabaseUrl, anonKey, authOptions);
}

async function createTestUser(role: string) {
  const email = `${role}-${runId}@sece.ac.in`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(`Could not create ${role} test user: ${error?.message}`);
  }
  createdUsers.push({ id: data.user.id, email });

  const client = makeClient();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) {
    throw new Error(`Could not sign in ${role} test user: ${signInError.message}`);
  }
  return { id: data.user.id, client };
}

async function requireNoError(label: string, error: { message: string } | null) {
  if (error) throw new Error(`${label}: ${error.message}`);
}

async function run() {
  const setupClass = await admin.from('classes').upsert(
    [
      { id: classA, name: 'RLS Test Class A', term: 'Permission Test' },
      { id: classB, name: 'RLS Test Class B', term: 'Permission Test' },
    ],
    { onConflict: 'id' }
  );
  await requireNoError('Could not set up RLS test classes', setupClass.error);

  const staff = await createTestUser('staff');
  const representative = await createTestUser('representative');
  const student = await createTestUser('student');
  const otherStudent = await createTestUser('other-student');
  const outsider = await createTestUser('outsider');

  const memberRows = [
    { class_id: classA, user_id: staff.id, role: 'staff' },
    { class_id: classA, user_id: representative.id, role: 'representative' },
    { class_id: classA, user_id: student.id, role: 'student' },
    { class_id: classA, user_id: otherStudent.id, role: 'student' },
    { class_id: classB, user_id: outsider.id, role: 'student' },
  ];
  const addMembers = await admin
    .from('class_members')
    .upsert(memberRows, { onConflict: 'class_id,user_id' });
  await requireNoError('Could not set up RLS test roles', addMembers.error);

  const categoryResult = await admin
    .from('announcement_categories')
    .select('id')
    .eq('name', 'General')
    .single();
  await requireNoError('General category is missing from seed data', categoryResult.error);
  const categoryId = categoryResult.data!.id as string;

  const announcementResult = await admin
    .from('announcements')
    .insert([
      {
        class_id: classA,
        category_id: categoryId,
        title: `Published ${runId}`,
        body: 'Visible to class members',
        status: 'published',
        created_by: staff.id,
      },
      {
        class_id: classA,
        category_id: categoryId,
        title: `Draft ${runId}`,
        body: 'Visible only to publishers',
        status: 'draft',
        created_by: staff.id,
      },
      {
        class_id: classB,
        category_id: categoryId,
        title: `Other class ${runId}`,
        body: 'Must not cross the class boundary',
        status: 'published',
        created_by: outsider.id,
      },
    ])
    .select('id,class_id,status');
  await requireNoError('Could not set up RLS test announcements', announcementResult.error);
  const [published, draft, otherClassAnnouncement] = announcementResult.data!;

  const anonymous = makeClient();
  await recordCheck('Anonymous', 'read categories', false, () =>
    anonymous.from('announcement_categories').select('id')
  );
  await recordCheck('Anonymous', 'read announcements', false, () =>
    anonymous.from('announcements').select('id')
  );
  await recordCheck('Anonymous', 'insert announcement', false, () =>
    anonymous
      .from('announcements')
      .insert({
        class_id: classA,
        category_id: categoryId,
        title: 'Anonymous announcement',
        body: 'Should be rejected',
        created_by: staff.id,
      })
      .select('id')
  );
  await recordCheck('Anonymous', 'insert suggestion', false, () =>
    anonymous
      .from('suggestions')
      .insert({
        class_id: classA,
        submitted_by: student.id,
        kind: 'new',
        title: 'Anonymous suggestion',
        body: 'Should be rejected',
      })
      .select('id')
  );
  await recordCheck('Anonymous', 'read announcement versions', false, () =>
    anonymous.from('announcement_versions').select('id')
  );
  await recordCheck('Anonymous', 'read audit log', false, () =>
    anonymous.from('audit_log').select('id')
  );
  await recordCheck('Anonymous', 'write announcement version', false, () =>
    anonymous
      .from('announcement_versions')
      .insert({
        announcement_id: published.id,
        class_id: classA,
        version_number: 999,
        snapshot: {},
      })
      .select('id')
  );
  await recordCheck('Anonymous', 'write audit log', false, () =>
    anonymous
      .from('audit_log')
      .insert({
        class_id: classA,
        action: 'forged',
        entity: 'announcement',
        entity_id: published.id,
      })
      .select('id')
  );
  await recordCheck('Anonymous', 'write announcement category', false, () =>
    anonymous
      .from('announcement_categories')
      .insert({ name: `Anonymous ${runId}` })
      .select('id')
  );

  await recordCheck('Student', 'read own-class published announcement', true, () =>
    student.client
      .from('announcements')
      .select('id')
      .eq('id', published.id)
  );
  await recordCheck('Student', 'read own-class draft', false, () =>
    student.client.from('announcements').select('id').eq('id', draft.id)
  );
  await recordCheck('Student', 'read another class announcement', false, () =>
    student.client
      .from('announcements')
      .select('id')
      .eq('id', otherClassAnnouncement.id)
  );
  await recordCheck('Student', 'create announcement', false, () =>
    student.client
      .from('announcements')
      .insert({
        class_id: classA,
        category_id: categoryId,
        title: 'Student announcement',
        body: 'Should be rejected',
        created_by: student.id,
      })
      .select('id')
  );
  await recordCheck('Student', 'pin or archive announcement', false, () =>
    student.client
      .from('announcements')
      .update({ pinned: true, status: 'archived' })
      .eq('id', published.id)
      .select('id')
  );
  await recordCheck('Representative', 'change announcement class or creator', false, () =>
    representative.client
      .from('announcements')
      .update({ class_id: classB, created_by: outsider.id })
      .eq('id', published.id)
      .select('id')
  );
  await recordCheck('Student', 'delete announcement', false, () =>
    student.client.from('announcements').delete().eq('id', published.id).select('id')
  );

  const studentSuggestion = (await recordCheck(
    'Student',
    'submit own suggestion',
    true,
    () =>
      student.client
        .from('suggestions')
        .insert({
          class_id: classA,
          submitted_by: student.id,
          kind: 'correction',
          target_announcement_id: published.id,
          title: `Student suggestion ${runId}`,
          body: 'The announcement needs a correction',
          status: 'pending',
        })
        .select('id,submitted_by,status')
        .single()
  )) as { id: string };
  await recordCheck('Student', 'read own suggestion', true, () =>
    student.client.from('suggestions').select('id').eq('id', studentSuggestion.id)
  );
  await recordCheck('Student', 'read another student suggestion', false, () =>
    student.client
      .from('suggestions')
      .select('id')
      .eq('submitted_by', otherStudent.id)
  );
  await recordCheck('Student', 'submit suggestion as another user', false, () =>
    student.client
      .from('suggestions')
      .insert({
        class_id: classA,
        submitted_by: otherStudent.id,
        kind: 'new',
        title: 'Forged author',
        body: 'Should be rejected',
      })
      .select('id')
  );
  await recordCheck('Student', 'review own suggestion', false, () =>
    student.client
      .from('suggestions')
      .update({
        status: 'approved',
        reviewed_by: student.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', studentSuggestion.id)
      .select('id')
  );
  await recordCheck('Student', 'read announcement versions', false, () =>
    student.client
      .from('announcement_versions')
      .select('id')
      .eq('announcement_id', published.id)
  );
  await recordCheck('Student', 'read audit log', false, () =>
    student.client.from('audit_log').select('id').eq('entity_id', published.id)
  );

  const otherSuggestion = (await recordCheck(
    'Other student',
    'submit another own suggestion',
    true,
    () =>
      otherStudent.client
        .from('suggestions')
        .insert({
          class_id: classA,
          submitted_by: otherStudent.id,
          kind: 'new',
          title: `Other student suggestion ${runId}`,
          body: 'Visible to publishers and its author',
        })
        .select('id')
        .single()
  )) as { id: string };

  await recordCheck('Staff', 'read class drafts', true, () =>
    staff.client.from('announcements').select('id').eq('id', draft.id)
  );
  await recordCheck('Staff', 'read class suggestions', true, () =>
    staff.client.from('suggestions').select('id').eq('id', studentSuggestion.id)
  );
  await recordCheck('Staff', 'review pending suggestion', true, () =>
    staff.client
      .from('suggestions')
      .update({
        status: 'approved',
        reviewed_by: staff.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', studentSuggestion.id)
      .select('id')
  );
  await recordCheck('Staff', 'create announcement', true, () =>
    staff.client
      .from('announcements')
      .insert({
        class_id: classA,
        category_id: categoryId,
        title: `Staff draft ${runId}`,
        body: 'Staff can create announcements',
        created_by: staff.id,
      })
      .select('id')
  );

  const editableResult = await staff.client
    .from('announcements')
    .insert({
      class_id: classA,
      category_id: categoryId,
      title: `Lifecycle ${runId}`,
      body: 'Draft content',
      created_by: staff.id,
    })
    .select('id')
    .single();
  await requireNoError('Staff could not create lifecycle announcement', editableResult.error);
  const lifecycleId = editableResult.data!.id as string;

  await recordCheck('Staff', 'publish announcement', true, () =>
    staff.client
      .from('announcements')
      .update({ status: 'published' })
      .eq('id', lifecycleId)
      .select('id')
  );
  await recordCheck('Staff', 'edit published announcement', true, () =>
    staff.client
      .from('announcements')
      .update({ title: `Edited ${runId}`, pinned: true })
      .eq('id', lifecycleId)
      .select('id')
  );
  await recordCheck('Staff', 'archive announcement', true, () =>
    staff.client
      .from('announcements')
      .update({ status: 'archived' })
      .eq('id', lifecycleId)
      .select('id')
  );

  const versionRead = await staff.client
    .from('announcement_versions')
    .select('version_number')
    .eq('announcement_id', lifecycleId)
    .order('version_number');
  await requireNoError('Staff could not read announcement versions', versionRead.error);
  if (versionRead.data!.length !== 3) {
    throw new Error(`Expected 3 announcement versions; found ${versionRead.data!.length}`);
  }
  rows.push({ role: 'Staff', action: 'history written on each update', result: 'PASS (allowed)' });

  const auditRead = await staff.client
    .from('audit_log')
    .select('action')
    .eq('entity_id', lifecycleId)
    .order('created_at');
  await requireNoError('Staff could not read audit history', auditRead.error);
  const actions = auditRead.data!.map((entry: { action: string }) => entry.action);
  if (actions.join(',') !== 'publish,edit,archive') {
    throw new Error(`Expected publish,edit,archive audit actions; found ${actions.join(',')}`);
  }
  rows.push({ role: 'Staff', action: 'publish/edit/archive audit rows written', result: 'PASS (allowed)' });

  await recordCheck('Staff', 'write audit row directly', false, () =>
    staff.client
      .from('audit_log')
      .insert({
        class_id: classA,
        actor_id: staff.id,
        action: 'forged',
        entity: 'announcement',
        entity_id: lifecycleId,
      })
      .select('id')
  );
  await recordCheck('Staff', 'write version directly', false, () =>
    staff.client
      .from('announcement_versions')
      .insert({
        announcement_id: lifecycleId,
        class_id: classA,
        version_number: 999,
        snapshot: {},
        changed_by: staff.id,
      })
      .select('id')
  );
  await recordCheck('Staff', 'delete announcement', true, () =>
    staff.client
      .from('announcements')
      .delete()
      .eq('id', draft.id)
      .select('id')
  );

  await recordCheck('Representative', 'create announcement', true, () =>
    representative.client
      .from('announcements')
      .insert({
        class_id: classA,
        category_id: categoryId,
        title: `Representative ${runId}`,
        body: 'Representative can publish',
        created_by: representative.id,
      })
      .select('id')
  );
  await recordCheck('Representative', 'review suggestion', true, () =>
    representative.client
      .from('suggestions')
      .update({
        status: 'declined',
        reviewed_by: representative.id,
        reviewed_at: new Date().toISOString(),
      })
        .eq('id', otherSuggestion.id)
      .select('id')
  );
  await recordCheck('Representative', 'read versions', true, () =>
    representative.client
      .from('announcement_versions')
      .select('id')
      .eq('announcement_id', lifecycleId)
  );
  await recordCheck('Representative', 'read audit log', false, () =>
    representative.client.from('audit_log').select('id').eq('entity_id', lifecycleId)
  );
  await recordCheck('Representative', 'delete announcement', false, () =>
    representative.client
      .from('announcements')
      .delete()
      .eq('id', otherClassAnnouncement.id)
      .select('id')
  );

  await recordCheck('Outsider', 'read another class announcement', false, () =>
    outsider.client
      .from('announcements')
      .select('id')
      .eq('id', published.id)
  );
  await recordCheck('Outsider', 'create announcement in another class', false, () =>
    outsider.client
      .from('announcements')
      .insert({
        class_id: classA,
        category_id: categoryId,
        title: 'Cross-class write',
        body: 'Should be rejected',
        created_by: outsider.id,
      })
      .select('id')
  );
  await recordCheck('Outsider', 'read another class suggestion', false, () =>
    outsider.client.from('suggestions').select('id').eq('id', studentSuggestion.id)
  );
  await recordCheck('Outsider', 'read another class versions', false, () =>
    outsider.client
      .from('announcement_versions')
      .select('id')
      .eq('announcement_id', lifecycleId)
  );
  await recordCheck('Outsider', 'read another class audit log', false, () =>
    outsider.client.from('audit_log').select('id').eq('entity_id', lifecycleId)
  );

  await recordCheck('Staff', 'review suggestion body is immutable', false, () =>
    staff.client
      .from('suggestions')
      .update({ body: 'Reviewer cannot edit submitted content' })
      .eq('id', otherSuggestion.id)
      .select('id')
  );

  // Confirm that seeded categories remain readable to authenticated class members.
  await recordCheck('Student', 'read announcement categories', true, () =>
    student.client.from('announcement_categories').select('name')
  );

  const failed = rows.filter((row) => row.result === 'FAIL');
  console.log('\nRole | Action | Result');
  console.log('--- | --- | ---');
  for (const row of rows) {
    console.log(`${row.role} | ${row.action} | ${row.result}`);
  }
  if (failed.length > 0) {
    throw new Error(`${failed.length} RLS permission check(s) failed`);
  }
}

try {
  await run();
} finally {
  await admin.from('classes').delete().in('id', [classA, classB]);
  for (const user of createdUsers) {
    await admin.auth.admin.deleteUser(user.id);
  }
}
