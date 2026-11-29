'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { COURSE_STREAMS } from '@/lib/constants';
import { BATCH_TYPES, COURSE_ABOUT_MAX, COURSE_NAME_MAX, type AdminCourse } from '@/lib/courses';
import type { BatchType } from '@/types';

const EMPTY = {
  name: '',
  slug: '',
  streamSlug: COURSE_STREAMS[0].slug,
  about: '',
  aboutBn: '',
  batchTypes: ['Free batch', 'Paid batch'] as BatchType[],
  active: true,
};

const SHORT: Record<BatchType, string> = { 'Free batch': 'Free', 'Paid batch': 'Paid', 'Interview batch': 'Interview' };

export default function AdminCourses({ onToast }: { onToast: (msg: string) => void }) {
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function load() {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/courses');
      const data = await res.json();
      if (data.success) setCourses(data.courses ?? []);
      else setLoadError(data.message || 'Failed to load courses.');
    } catch {
      setLoadError('Could not load courses. Check your connection.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/admin/courses')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.success) setCourses(data.courses ?? []);
        else setLoadError(data.message || 'Failed to load courses.');
      })
      .catch(() => active && setLoadError('Could not load courses. Check your connection.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  function set<K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function toggleBatch(b: BatchType) {
    setForm((f) => ({
      ...f,
      batchTypes: f.batchTypes.includes(b) ? f.batchTypes.filter((x) => x !== b) : BATCH_TYPES.filter((x) => x === b || f.batchTypes.includes(x)),
    }));
  }

  function startEdit(c: AdminCourse) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      slug: c.slug,
      streamSlug: c.streamSlug,
      about: c.about,
      aboutBn: c.aboutBn,
      batchTypes: c.batchTypes,
      active: c.active,
    });
    setFormError('');
    document.getElementById('adm-course-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError('');
  }

  async function send(method: 'POST' | 'PATCH' | 'DELETE', body?: object, query = '') {
    const res = await fetch(`/api/admin/courses${query}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.success, message: (data.message as string) || '' };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) return setFormError('Add the course name.');
    if (form.batchTypes.length === 0) return setFormError('Pick at least one batch: Free, Paid or Interview.');
    setSaving(true);
    try {
      const { slug, ...rest } = form;
      const r = editingId ? await send('PATCH', { id: editingId, ...rest }) : await send('POST', { ...rest, slug });
      if (!r.ok) return setFormError(r.message || 'Could not save the course.');
      onToast(editingId ? 'Course updated.' : 'Course added.');
      cancelEdit();
      load();
    } catch {
      setFormError('Network error while saving.');
    } finally {
      setSaving(false);
    }
  }

  async function act(c: AdminCourse, what: 'hide' | 'show' | 'up' | 'down' | 'delete') {
    if (what === 'delete' && !window.confirm(`Delete the course "${c.name}"? It leaves the website.`)) return;
    try {
      const r =
        what === 'delete'
          ? await send('DELETE', undefined, `?id=${encodeURIComponent(c.id)}`)
          : what === 'up' || what === 'down'
            ? await send('PATCH', { id: c.id, move: what })
            : await send('PATCH', { id: c.id, active: what === 'show' });
      if (!r.ok) return onToast(r.message || 'Could not update the course.');
      if (what === 'delete' && editingId === c.id) cancelEdit();
      onToast(
        what === 'delete' ? 'Course deleted.' : what === 'hide' ? 'Hidden from the website.' : what === 'show' ? 'Shown on the website.' : 'Order saved.'
      );
      load();
    } catch {
      onToast('Network error.');
    }
  }

  return (
    <>
      <section className="adm-section" aria-labelledby="adm-course-form-title">
        <form id="adm-course-form" className="panel adm-nform" onSubmit={handleSubmit} noValidate>
          <h3 id="adm-course-form-title">{editingId ? `Edit ${form.name || 'course'}` : 'Add a course'}</h3>
          <div className="adm-follow__row">
            <label>
              <span className="field-label">
                Course name <span className="sub">{form.name.length}/{COURSE_NAME_MAX}</span>
              </span>
              <input
                className="field"
                value={form.name}
                maxLength={COURSE_NAME_MAX}
                onChange={(e) => set('name', e.target.value)}
                placeholder="e.g. WBCS"
                required
              />
            </label>
            <label>
              <span className="field-label">Stream</span>
              <select className="field" value={form.streamSlug} onChange={(e) => set('streamSlug', e.target.value)}>
                {COURSE_STREAMS.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.stream}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset className="adm-batches">
            <legend className="field-label">Batches this course is offered in</legend>
            <div className="adm-batches__row">
              {BATCH_TYPES.map((b) => (
                <label key={b} className="adm-check adm-batch">
                  <input type="checkbox" checked={form.batchTypes.includes(b)} onChange={() => toggleBatch(b)} />
                  {b}
                </label>
              ))}
            </div>
            <span className="field-hint">Students can only pick these batches for this course on the registration form.</span>
          </fieldset>

          <label>
            <span className="field-label">
              What the exam is <span className="sub">Optional, English, shown under the course</span>
            </span>
            <input
              className="field"
              value={form.about}
              maxLength={COURSE_ABOUT_MAX}
              onChange={(e) => set('about', e.target.value)}
              placeholder="e.g. West Bengal Civil Service (Exe.) exam, WBPSC"
            />
          </label>
          <label>
            <span className="field-label">
              Bengali line <span className="sub">Optional, shown on the Bengali page</span>
            </span>
            <input
              className="field"
              value={form.aboutBn}
              maxLength={COURSE_ABOUT_MAX}
              onChange={(e) => set('aboutBn', e.target.value)}
            />
          </label>
          {!editingId && (
            <label>
              <span className="field-label">
                Code <span className="sub">Optional, English, used in links (made from the name if empty)</span>
              </span>
              <input
                className="field adm-slug"
                value={form.slug}
                maxLength={80}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, ''))}
                placeholder="e.g. food-si"
              />
            </label>
          )}
          <div className="adm-nform__row">
            <label className="adm-check">
              <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} />
              Show on the website
            </label>
          </div>
          {formError && (
            <p className="field-error" role="alert">
              {formError}
            </p>
          )}
          <div className="links">
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add course'}
            </button>
            {editingId && (
              <button type="button" className="btn" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="adm-section stack" aria-labelledby="adm-course-list">
        <div className="adm-count">
          <h3 id="adm-course-list">
            <strong>{courses.length}</strong> {courses.length === 1 ? 'course' : 'courses'}
          </h3>
          <button type="button" className="adm-textbtn" onClick={load} disabled={loading}>
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
        {loadError && (
          <div className="notice notice--error" role="alert">
            {loadError}
          </div>
        )}
        {COURSE_STREAMS.map((s) => {
          const list = courses.filter((c) => c.streamSlug === s.slug);
          if (list.length === 0) return null;
          return (
            <div key={s.slug} className="adm-course-group">
              <h4 className="adm-course-group__title">{s.stream}</h4>
              <ul className="adm-nlist">
                {list.map((c, i) => (
                  <li key={c.id} className="nb-item" data-hidden={!c.active || undefined}>
                    <div className="nb-meta">
                      {c.batchTypes.map((b) => (
                        <span key={b} className="chip">
                          {SHORT[b]}
                        </span>
                      ))}
                      {!c.active && <span className="chip">Hidden</span>}
                    </div>
                    <p className="nb-title">{c.name}</p>
                    {c.about && <p className="nb-body">{c.about}</p>}
                    <div className="adm-nactions">
                      <button type="button" className="adm-textbtn" onClick={() => startEdit(c)}>
                        Edit
                      </button>
                      <button type="button" className="adm-textbtn" onClick={() => act(c, c.active ? 'hide' : 'show')}>
                        {c.active ? 'Hide' : 'Show'}
                      </button>
                      <button type="button" className="adm-textbtn" disabled={i === 0} onClick={() => act(c, 'up')} aria-label={`Move ${c.name} up`}>
                        ↑
                      </button>
                      <button
                        type="button"
                        className="adm-textbtn"
                        disabled={i === list.length - 1}
                        onClick={() => act(c, 'down')}
                        aria-label={`Move ${c.name} down`}
                      >
                        ↓
                      </button>
                      <button type="button" className="adm-textbtn adm-textbtn--danger" onClick={() => act(c, 'delete')}>
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
    </>
  );
}
