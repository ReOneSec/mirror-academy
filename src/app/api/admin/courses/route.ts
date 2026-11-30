import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getAuthenticatedUser } from '@/lib/adminAuth';
import { COURSE_STREAMS } from '@/lib/constants';
import {
  COURSE_ABOUT_MAX,
  COURSE_COLUMNS,
  COURSE_NAME_MAX,
  COURSE_SLUG_RE,
  cleanBatchTypes,
  toAdminCourse,
  type CourseRow,
} from '@/lib/courses';
import { slugBase } from '@/lib/articles';

function fail(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}
const unauthorized = () => fail('Unauthorized. Please sign in.', 401);
const NEEDS_009 = 'To manage courses, run migration 009 in Supabase first.';

type Fields = {
  name?: string;
  stream?: string;
  stream_slug?: string;
  about?: string | null;
  about_bn?: string | null;
  batch_types?: string[];
  is_active?: boolean;
};

function readFields(input: Record<string, unknown>, requireAll: boolean): string | Fields {
  const out: Fields = {};
  if (requireAll || 'name' in input) {
    const name = String(input.name ?? '').trim();
    if (!name) return 'Add the course name.';
    if (name.length > COURSE_NAME_MAX) return `Keep the name under ${COURSE_NAME_MAX} characters.`;
    out.name = name;
  }
  if (requireAll || 'streamSlug' in input) {
    const stream = COURSE_STREAMS.find((s) => s.slug === input.streamSlug);
    if (!stream) return 'Choose a stream.';
    out.stream = stream.stream;
    out.stream_slug = stream.slug;
  }
  for (const [key, col] of [
    ['about', 'about'],
    ['aboutBn', 'about_bn'],
  ] as const) {
    if (key in input) {
      const v = String(input[key] ?? '').trim();
      if (v.length > COURSE_ABOUT_MAX) return `Keep the description under ${COURSE_ABOUT_MAX} characters.`;
      out[col] = v || null;
    }
  }
  if (requireAll || 'batchTypes' in input) {
    const batches = cleanBatchTypes(input.batchTypes);
    if (batches.length === 0) return 'Pick at least one batch: Free, Paid or Interview.';
    out.batch_types = batches;
  }
  if (typeof input.active === 'boolean') out.is_active = input.active;
  return out;
}

async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function listAll() {
  return createAdminClient().from('courses').select(COURSE_COLUMNS).order('sort_order', { ascending: true });
}

export async function GET(request: NextRequest) {
  if (!(await getAuthenticatedUser(request))) return unauthorized();
  const { data, error } = await listAll();
  if (error) {
    if (error.code === '42703') return fail(NEEDS_009, 500);
    console.error('Admin courses error:', error);
    return fail('Could not load courses.', 500);
  }
  return NextResponse.json({ success: true, courses: (data as unknown as CourseRow[]).map(toAdminCourse) });
}

export async function POST(request: NextRequest) {
  if (!(await getAuthenticatedUser(request))) return unauthorized();
  const input = await readJson(request);
  if (!input) return fail('Invalid request.', 400);
  const fields = readFields(input, true);
  if (typeof fields === 'string') return fail(fields, 400);

  const typed = String(input.slug ?? '').trim().toLowerCase();
  const slug = typed || slugBase(fields.name!);
  if (!COURSE_SLUG_RE.test(slug) || slug.length > 80 || slug === 'article') {
    return fail('Give the course a short English code, like wbcs or food-si (letters, numbers, hyphens).', 400);
  }

  const admin = createAdminClient();
  const { data: last } = await admin.from('courses').select('sort_order').order('sort_order', { ascending: false }).limit(1);
  const sortOrder = ((last?.[0] as { sort_order: number } | undefined)?.sort_order ?? 0) + 1;

  const { data, error } = await admin
    .from('courses')
    .insert({ ...fields, slug, sort_order: sortOrder, is_active: fields.is_active ?? true })
    .select(COURSE_COLUMNS)
    .single();
  if (error?.code === '23505') return fail(`A course with the code "${slug}" already exists. Use a different code.`, 409);
  if (error?.code === '42703') return fail(NEEDS_009, 500);
  if (error || !data) {
    console.error('Course insert error:', error);
    return fail('Could not add the course.', 500);
  }
  return NextResponse.json({ success: true, course: toAdminCourse(data as unknown as CourseRow), message: 'Course added.' });
}

export async function PATCH(request: NextRequest) {
  if (!(await getAuthenticatedUser(request))) return unauthorized();
  const input = await readJson(request);
  if (!input) return fail('Invalid request.', 400);
  const id = typeof input.id === 'string' ? input.id : '';
  if (!id) return fail('Missing course id.', 400);
  const admin = createAdminClient();

  // Move up or down within its stream by swapping places with the neighbour.
  if (input.move === 'up' || input.move === 'down') {
    const { data, error } = await listAll();
    if (error || !data) return fail(error?.code === '42703' ? NEEDS_009 : 'Could not reorder.', 500);
    const all = (data as unknown as CourseRow[]).map(toAdminCourse);
    const me = all.find((c) => c.id === id);
    if (!me) return fail('Course not found.', 404);
    const same = all.filter((c) => c.streamSlug === me.streamSlug);
    const i = same.findIndex((c) => c.id === id);
    const other = same[input.move === 'up' ? i - 1 : i + 1];
    if (!other) return NextResponse.json({ success: true, message: 'Already at the end.' });
    // Both rows change in one database statement (migration 011), so a failure can't leave half a swap.
    // p_a is the course that should end up first.
    const [first, second] = input.move === 'up' ? [me, other] : [other, me];
    const swap = await admin.rpc('swap_course_order', { p_a: first.id, p_b: second.id });
    if (swap.error) {
      if (swap.error.code !== 'PGRST202' && swap.error.code !== '42883') return fail('Could not reorder.', 500);
      // Migration 011 not run yet: fall back to two updates.
      const a = await admin.from('courses').update({ sort_order: other.sortOrder }).eq('id', me.id);
      const b = await admin.from('courses').update({ sort_order: me.sortOrder }).eq('id', other.id);
      if (a.error || b.error) return fail('Could not reorder.', 500);
    }
    return NextResponse.json({ success: true, message: 'Order saved.' });
  }

  const fields = readFields(input, false);
  if (typeof fields === 'string') return fail(fields, 400);
  if (Object.keys(fields).length === 0) return fail('Nothing to update.', 400);

  const { data, error } = await admin
    .from('courses')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(COURSE_COLUMNS)
    .single();
  if (error?.code === '42703') return fail(NEEDS_009, 500);
  if (error || !data) {
    console.error('Course update error:', error);
    return fail('Could not update the course.', 500);
  }
  return NextResponse.json({ success: true, course: toAdminCourse(data as unknown as CourseRow), message: 'Course updated.' });
}

export async function DELETE(request: NextRequest) {
  if (!(await getAuthenticatedUser(request))) return unauthorized();
  const id = request.nextUrl.searchParams.get('id');
  if (!id) return fail('Missing course id.', 400);
  const { error } = await createAdminClient().from('courses').delete().eq('id', id);
  if (error?.code === '23503') {
    return fail('Students have registered for this course, so it can’t be deleted. Hide it instead: it leaves the website and their registrations stay.', 409);
  }
  if (error) {
    console.error('Course delete error:', error);
    return fail('Could not delete the course.', 500);
  }
  return NextResponse.json({ success: true, message: 'Course deleted.' });
}
