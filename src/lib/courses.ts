import { COURSE_STREAMS, type Course, type CourseStream } from '@/lib/constants';
import type { BatchType } from '@/types';

/** Courses are edited from admin (migration 009). The list in constants.ts is the fallback. */
export const BATCH_TYPES: BatchType[] = ['Free batch', 'Paid batch', 'Interview batch'];

export const COURSE_NAME_MAX = 80;
export const COURSE_ABOUT_MAX = 200;
export const COURSE_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const COURSE_COLUMNS = 'id, stream, stream_slug, name, slug, sort_order, is_active, about, about_bn, batch_types';

export interface CourseRow {
  id: string;
  stream: string;
  stream_slug: string | null;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean | null;
  about: string | null;
  about_bn: string | null;
  batch_types: string[] | null;
}

/** One course as admin sees it. */
export interface AdminCourse {
  id: string;
  name: string;
  slug: string;
  streamSlug: string;
  stream: string;
  sortOrder: number;
  active: boolean;
  about: string;
  aboutBn: string;
  batchTypes: BatchType[];
}

export function cleanBatchTypes(value: unknown): BatchType[] {
  if (!Array.isArray(value)) return [...BATCH_TYPES];
  const set = new Set(value.filter((v): v is BatchType => BATCH_TYPES.includes(v as BatchType)));
  return BATCH_TYPES.filter((b) => set.has(b));
}

export function streamSlugFor(row: Pick<CourseRow, 'stream' | 'stream_slug'>): string {
  if (row.stream_slug) return row.stream_slug;
  return COURSE_STREAMS.find((s) => s.stream === row.stream)?.slug ?? 'public-services';
}

export function toAdminCourse(row: CourseRow): AdminCourse {
  const streamSlug = streamSlugFor(row);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    streamSlug,
    stream: COURSE_STREAMS.find((s) => s.slug === streamSlug)?.stream ?? row.stream,
    sortOrder: row.sort_order,
    active: row.is_active !== false,
    about: row.about ?? '',
    aboutBn: row.about_bn ?? '',
    batchTypes: row.batch_types ? cleanBatchTypes(row.batch_types) : [...BATCH_TYPES],
  };
}

/** Groups visible courses into the five streams, in sort order; empty streams are left out. */
export function toStreams(rows: CourseRow[]): CourseStream[] {
  const courses = rows
    .filter((r) => r.is_active !== false)
    .map(toAdminCourse)
    .filter((c) => c.batchTypes.length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return COURSE_STREAMS.map((s) => ({
    stream: s.stream,
    slug: s.slug,
    courses: courses
      .filter((c) => c.streamSlug === s.slug)
      .map<Course>((c) => ({
        name: c.name,
        slug: c.slug,
        sortOrder: c.sortOrder,
        about: c.about || undefined,
        aboutBn: c.aboutBn || undefined,
        batchTypes: c.batchTypes,
      })),
  })).filter((s) => s.courses.length > 0);
}

export function flatCourses(streams: CourseStream[]) {
  return streams.flatMap((s) => s.courses.map((c) => ({ ...c, stream: s.stream, streamSlug: s.slug })));
}

/** Batches a course is offered in; all three when the course does not say. */
export function batchesFor(course: Pick<Course, 'batchTypes'> | undefined): BatchType[] {
  return course?.batchTypes?.length ? course.batchTypes : [...BATCH_TYPES];
}
