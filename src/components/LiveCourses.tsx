import { Suspense } from 'react';
import { connection } from 'next/server';
import { COURSE_STREAMS, SITE } from '@/lib/constants';
import { loadCourseStreams } from '@/lib/coursesData';
import { getDict, num, type Lang } from '@/lib/i18n';
import CourseStreams from '@/components/CourseStreams';
import EnquiryForm from '@/components/EnquiryForm';
import type { CourseStream } from '@/lib/constants';

/*
 * Courses come from admin at request time. Until they arrive (and if Supabase is down)
 * the built-in list renders, so the page never waits on the database.
 */

async function LiveCourseStreams({ lang }: { lang: Lang }) {
  await connection();
  return <CourseStreams lang={lang} streams={await loadCourseStreams()} />;
}

export function CoursesSection({ lang }: { lang: Lang }) {
  return (
    <Suspense fallback={<CourseStreams lang={lang} streams={COURSE_STREAMS} />}>
      <LiveCourseStreams lang={lang} />
    </Suspense>
  );
}

async function LiveEnquiryForm({ lang }: { lang: Lang }) {
  await connection();
  return <EnquiryForm lang={lang} streams={await loadCourseStreams()} />;
}

export function EnquirySection({ lang }: { lang: Lang }) {
  return (
    <Suspense fallback={<EnquiryForm lang={lang} streams={COURSE_STREAMS} />}>
      <LiveEnquiryForm lang={lang} />
    </Suspense>
  );
}

function Stats({ lang, streams }: { lang: Lang; streams: CourseStream[] }) {
  const h = getDict(lang).hero;
  const courses = streams.reduce((n, s) => n + s.courses.length, 0);
  const stat = (value: number, label: string) => (
    <div className="stat">
      <p className="stat__fig" data-count={value} data-lang={lang}>
        {num(lang, value)}
      </p>
      <p className="stat__label">{label}</p>
    </div>
  );
  return (
    <div className="stats" aria-label={h.statsAria}>
      {stat(courses, h.statCourses)}
      {stat(streams.length, h.statStreams)}
      {stat(SITE.since, h.statSince)}
      {stat(3, h.statBatches)}
    </div>
  );
}

async function LiveStats({ lang }: { lang: Lang }) {
  await connection();
  return <Stats lang={lang} streams={await loadCourseStreams()} />;
}

export function HeroStats({ lang }: { lang: Lang }) {
  return (
    <Suspense fallback={<Stats lang={lang} streams={COURSE_STREAMS} />}>
      <LiveStats lang={lang} />
    </Suspense>
  );
}
