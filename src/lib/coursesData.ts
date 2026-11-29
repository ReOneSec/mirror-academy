import { COURSE_STREAMS, type CourseStream } from '@/lib/constants';
import { createPublicClient } from '@/lib/supabase/public';
import { COURSE_COLUMNS, toStreams, type CourseRow } from '@/lib/courses';

/**
 * Courses as admin set them, grouped into streams. Falls back to the built-in list when Supabase
 * is not set up, the read fails, or migration 009 has not been run (no batch_types column yet).
 */
export async function loadCourseStreams(): Promise<CourseStream[]> {
  const supabase = createPublicClient();
  if (!supabase) return COURSE_STREAMS;
  try {
    const { data, error } = await supabase.from('courses').select(COURSE_COLUMNS).order('sort_order');
    if (error || !data || data.length === 0) {
      if (error && error.code !== '42703') console.error('Public courses error:', error);
      return COURSE_STREAMS;
    }
    const streams = toStreams(data as unknown as CourseRow[]);
    return streams.length ? streams : COURSE_STREAMS;
  } catch (err) {
    console.error('Public courses error:', err);
    return COURSE_STREAMS;
  }
}

/** Every course ever listed, hidden ones included, for naming old registrations. */
export async function loadCourseDirectory(): Promise<Map<string, { name: string; stream: string }>> {
  const map = new Map<string, { name: string; stream: string }>();
  for (const s of COURSE_STREAMS) for (const c of s.courses) map.set(c.slug, { name: c.name, stream: s.stream });
  const supabase = createPublicClient();
  if (!supabase) return map;
  try {
    const { data, error } = await supabase.from('courses').select('name, slug, stream');
    if (!error && data) {
      for (const r of data as { name: string; slug: string; stream: string }[]) {
        map.set(r.slug, { name: r.name, stream: r.stream });
      }
    }
  } catch {
    // keep the built-in names
  }
  return map;
}
