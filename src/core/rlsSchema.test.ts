import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createSupabaseClient } from './supabaseClient';

const EXPECTED_TABLES = [
  'profiles',
  'contacts',
  'conversations',
  'conversation_members',
  'messages',
  'attachments',
  'calls',
  'call_participants',
  'meetings',
  'push_subscriptions',
] as const;

describe('RLS migration integrity', () => {
  const migrationPath = resolve(
    process.cwd(),
    'supabase/migrations/20261230000001_initial_schema.sql',
  );
  const sql = readFileSync(migrationPath, 'utf8');

  it('enables Row Level Security and defines policies for every table', () => {
    for (const table of EXPECTED_TABLES) {
      expect(sql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`,
      );
      expect(sql).toMatch(new RegExp(`ON public\\.${table}\\b`));
    }
  });

  it('pins search_path on every SECURITY DEFINER function', () => {
    const definerMatches = sql.match(/SECURITY DEFINER[\s\S]*?AS \$\$/g) ?? [];
    expect(definerMatches.length).toBeGreaterThan(0);
    for (const block of definerMatches) {
      expect(block).toContain("SET search_path = ''");
    }
  });
});

const supabaseUrl = process.env.TEST_SUPABASE_URL;
const supabaseKey = process.env.TEST_SUPABASE_PUBLISHABLE_KEY;
const userAEmail = process.env.TEST_USER_A_EMAIL;
const userAPassword = process.env.TEST_USER_A_PASSWORD;
const userBEmail = process.env.TEST_USER_B_EMAIL;
const userBPassword = process.env.TEST_USER_B_PASSWORD;

const hasLiveTestEnv = Boolean(
  supabaseUrl &&
    supabaseKey &&
    userAEmail &&
    userAPassword &&
    userBEmail &&
    userBPassword,
);

describe.skipIf(!hasLiveTestEnv)('Live two-user RLS isolation', () => {
  it('prevents User B from reading User A private data', async () => {
    const clientA = createSupabaseClient(supabaseUrl!, supabaseKey!);
    const clientB = createSupabaseClient(supabaseUrl!, supabaseKey!);

    const signInA = await clientA.auth.signInWithPassword({
      email: userAEmail!,
      password: userAPassword!,
    });
    expect(signInA.error).toBeNull();
    const userAId = signInA.data.user!.id;

    const signInB = await clientB.auth.signInWithPassword({
      email: userBEmail!,
      password: userBPassword!,
    });
    expect(signInB.error).toBeNull();

    // User A creates a private meeting
    const slug = `rls-test-${Date.now()}`;
    const insertMeeting = await clientA.from('meetings').insert({
      slug,
      title: 'Private Meeting',
      host_id: userAId,
    });
    expect(insertMeeting.error).toBeNull();

    // User B attempts to read User A's profile and private meeting
    const readProfile = await clientB
      .from('profiles')
      .select('id')
      .eq('id', userAId);
    expect(readProfile.error).toBeNull();
    expect(readProfile.data).toEqual([]);

    const readMeeting = await clientB
      .from('meetings')
      .select('id')
      .eq('slug', slug);
    expect(readMeeting.error).toBeNull();
    expect(readMeeting.data).toEqual([]);

    // Cleanup
    await clientA.from('meetings').delete().eq('slug', slug);
    await clientA.auth.signOut();
    await clientB.auth.signOut();
  });
});
