'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { COURSE_STREAMS } from '@/lib/constants';
import { BATCH_TYPES, type AdminCourse } from '@/lib/courses';
import type { RegistrationRecord } from '@/types';

/** Lets admin correct what a student typed: name, mobile, course, batch, gender, address and notes. */
export default function AdminEditRegistration({
  record,
  onSaved,
  onCancel,
}: {
  record: RegistrationRecord;
  onSaved: (updated: RegistrationRecord) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: record.name,
    phone: record.phone,
    courseSlug: record.courseSlug,
    batchType: record.batchType,
    gender: record.gender === 'Female' ? 'Female' : 'Male',
    address: record.address === 'Not specified' ? '' : record.address,
    message: record.message ?? '',
  });
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Every course, hidden ones included, so an old registration keeps its course.
  useEffect(() => {
    let active = true;
    fetch('/api/admin/courses')
      .then((r) => r.json())
      .then((d) => active && d.success && setCourses(d.courses ?? []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const groups = COURSE_STREAMS.map((s) => ({
    stream: s.stream,
    slug: s.slug,
    courses: courses
      ? courses.filter((c) => c.streamSlug === s.slug).map((c) => ({ slug: c.slug, name: c.name + (c.active ? '' : ' (hidden)') }))
      : s.courses.map((c) => ({ slug: c.slug, name: c.name })),
  }));
  const known = groups.some((g) => g.courses.some((c) => c.slug === form.courseSlug));
  const offered = courses?.find((c) => c.slug === form.courseSlug)?.batchTypes;

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/admin/enquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: record.id, details: form }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) return setError(data.message || 'Could not save the changes.');
      onSaved({ ...record, ...(data.registration ?? {}) });
    } catch {
      setError('Network error while saving.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="record adm-edit" onSubmit={save} noValidate>
      <div className="adm-follow__row">
        <label>
          <span className="field-label">Student name</span>
          <input className="field" value={form.name} maxLength={100} onChange={(e) => set('name', e.target.value)} required />
        </label>
        <label>
          <span className="field-label">Mobile</span>
          <input
            className="field"
            value={form.phone}
            inputMode="numeric"
            maxLength={14}
            onChange={(e) => set('phone', e.target.value)}
            required
          />
        </label>
      </div>
      <div className="adm-follow__row">
        <label>
          <span className="field-label">Course</span>
          <select className="field" value={form.courseSlug} onChange={(e) => set('courseSlug', e.target.value)}>
            {!known && <option value={form.courseSlug}>{record.courseName}</option>}
            {groups.map((g) =>
              g.courses.length ? (
                <optgroup key={g.slug} label={g.stream}>
                  {g.courses.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ) : null
            )}
          </select>
        </label>
        <label>
          <span className="field-label">Batch</span>
          <select className="field" value={form.batchType} onChange={(e) => set('batchType', e.target.value)}>
            {BATCH_TYPES.map((b) => (
              <option key={b} value={b}>
                {b}
                {offered && !offered.includes(b) ? ' (not offered for this course)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="adm-batches">
        <legend className="field-label">Gender</legend>
        <div className="adm-batches__row">
          {(['Male', 'Female'] as const).map((g) => (
            <label key={g} className="adm-check adm-batch">
              <input type="radio" name="adm-gender" checked={form.gender === g} onChange={() => set('gender', g)} />
              {g}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <span className="field-label">
          Address <span className="sub">{form.address.length}/300</span>
        </span>
        <textarea className="field" rows={2} maxLength={300} value={form.address} onChange={(e) => set('address', e.target.value)} />
      </label>
      <label>
        <span className="field-label">
          Questions or notes <span className="sub">{form.message.length}/400</span>
        </span>
        <textarea className="field" rows={2} maxLength={400} value={form.message} onChange={(e) => set('message', e.target.value)} />
      </label>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="links">
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save details'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
