import { NextRequest, NextResponse } from 'next/server';
import type { EnquiryResponse, LookupResponse } from '@/types';
import { loadCourseDirectory, loadCourseStreams } from '@/lib/coursesData';
import { batchesFor, flatCourses } from '@/lib/courses';

import { allowRequest, clientIp } from '@/lib/rateLimit';
import { isValidMobile, normalizeMobile } from '@/lib/phone';
import { TURNSTILE_ACTION } from '@/lib/turnstile';

const validatePhone = isValidMobile;

/** Outside local development a missing database is an error, never a pretend success. */
const DEV = process.env.NODE_ENV === 'development';
const UNAVAILABLE = 'Registration is not available right now. Please call 9732424300.';

export async function POST(request: NextRequest) {
  const ip = clientIp(request);

  if (!(await allowRequest(`register:${ip}`, 10, 60))) {
    return NextResponse.json<EnquiryResponse>(
      {
        success: false,
        message: 'Too many requests. Please wait a minute and try again.',
      },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Invalid request body.' },
      { status: 400 }
    );
  }

  const name = (typeof body.name === 'string' ? body.name : '').trim();
  const phone = normalizeMobile(typeof body.phone === 'string' ? body.phone : '');
  const courseSlug = typeof body.courseSlug === 'string' ? body.courseSlug : '';
  const batchType =
    body.batchType === 'Paid batch' || body.batchType === 'Interview batch'
      ? body.batchType
      : 'Free batch';
  const gender = (typeof body.gender === 'string' ? body.gender : '').trim();
  const address = (typeof body.address === 'string' ? body.address : '').trim();
  const message = (typeof body.message === 'string' ? body.message : '').trim();
  const turnstileToken = typeof body.turnstileToken === 'string' ? body.turnstileToken : '';
  const allowDuplicate = body.allowDuplicate === true;

  // Validate required fields
  if (!name || name.length > 100) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Student name is required (maximum 100 characters).' },
      { status: 400 }
    );
  }

  if (!phone || !validatePhone(phone)) {
    return NextResponse.json<EnquiryResponse>(
      {
        success: false,
        message: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
      },
      { status: 400 }
    );
  }

  if (!gender || !['Male', 'Female'].includes(gender)) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Please select gender (Male or Female).' },
      { status: 400 }
    );
  }

  if (!address || address.length > 300) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Residential address is required (maximum 300 characters).' },
      { status: 400 }
    );
  }

  if (message.length > 400) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Questions or notes cannot exceed 400 characters.' },
      { status: 400 }
    );
  }

  const course = courseSlug ? flatCourses(await loadCourseStreams()).find((c) => c.slug === courseSlug) : undefined;
  if (!course) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: 'Please select a valid course.' },
      { status: 400 }
    );
  }
  if (!batchesFor(course).includes(batchType)) {
    return NextResponse.json<EnquiryResponse>(
      { success: false, message: `${course.name} is not offered in the ${batchType}. Please choose another batch.` },
      { status: 400 }
    );
  }

  // Turnstile: mandatory whenever TURNSTILE_SECRET_KEY is set. A missing token or a failed
  // check is refused, and so is a check that cannot reach Cloudflare (fail closed).
  // The widget's hostnames and action are checked too, so a token minted on another site or for
  // another form is refused. TURNSTILE_HOSTNAMES overrides the production hostnames.
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET;
  if (turnstileSecret) {
    const expectedHostnames = new Set(
      (process.env.TURNSTILE_HOSTNAMES || 'www.themirroracademy.in,themirroracademy.in')
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean)
    );
    if (!turnstileToken || turnstileToken.length > 2048) {
      return NextResponse.json<EnquiryResponse>(
        { success: false, message: 'Please complete the security check and try again.' },
        { status: 403 }
      );
    }
    let verified = false;
    try {
      const verifyRes = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: turnstileToken,
            remoteip: ip,
          }),
          signal: AbortSignal.timeout(10_000),
        }
      );
      if (!verifyRes.ok) throw new Error(`siteverify ${verifyRes.status}`);
      const verifyData = await verifyRes.json();
      verified =
        verifyData.success === true &&
        verifyData.action === TURNSTILE_ACTION &&
        expectedHostnames.has(verifyData.hostname);
      if (!verified) console.error('Turnstile refused', verifyData['error-codes'], verifyData.action, verifyData.hostname);
    } catch {
      console.error('Turnstile verification failed to connect');
    }
    if (!verified) {
      return NextResponse.json<EnquiryResponse>(
        {
          success: false,
          message: 'Security verification failed. Please refresh and try again.',
        },
        { status: 403 }
      );
    }
  }

  // Insert into Supabase
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && supabaseServiceKey) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      // Same phone, same course, not cancelled: warn first, register only if the student insists.
      if (!allowDuplicate) {
        const { data: existing } = await supabase
          .from('enquiries')
          .select('id')
          .eq('phone', phone)
          .eq('course_slug', courseSlug)
          .neq('status', 'cancelled')
          .limit(1);
        if (existing && existing.length > 0) {
          return NextResponse.json<EnquiryResponse>(
            {
              success: false,
              duplicate: true,
              message:
                'This mobile number is already registered for this course. You can check your registration, or register again anyway.',
            },
            { status: 409 }
          );
        }
      }

      const { data, error } = await supabase
        .from('enquiries')
        .insert({
          name,
          phone,
          course_slug: courseSlug,
          batch_type: batchType,
          gender,
          address,
          message: message || null,
          status: 'new',
        })
        .select('id, created_at')
        .single();

      if (error) {
        console.error('Supabase registration insert error:', error);
        return NextResponse.json<EnquiryResponse>(
          {
            success: false,
            message: 'Could not save your registration. Please try again or call 9732424300.',
          },
          { status: 500 }
        );
      }

      return NextResponse.json<EnquiryResponse>({
        success: true,
        message: 'Your registration has been submitted successfully.',
        id: data?.id,
        createdAt: data?.created_at,
      });
    } catch (err) {
      console.error('Supabase connection error:', err);
      return NextResponse.json<EnquiryResponse>(
        {
          success: false,
          message: 'Server error. Please try again or call 9732424300 directly.',
        },
        { status: 500 }
      );
    }
  }

  if (!DEV) {
    console.error('Registration refused: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set.');
    return NextResponse.json<EnquiryResponse>({ success: false, message: UNAVAILABLE }, { status: 503 });
  }
  return NextResponse.json<EnquiryResponse>({
    success: true,
    message: 'Your registration has been recorded.',
    id: `dev-${Date.now()}`,
    createdAt: new Date().toISOString(),
  });
}

export async function GET(request: NextRequest) {
  const ip = clientIp(request);

  // Lookups are cheap to script, so there is a daily cap as well as a per-minute one.
  if (!(await allowRequest(`lookup:${ip}`, 10, 60)) || !(await allowRequest(`lookup-day:${ip}`, 60, 86400))) {
    return NextResponse.json<LookupResponse>(
      {
        success: false,
        message: 'Too many lookup requests. Please wait a minute and try again.',
      },
      { status: 429 }
    );
  }

  const phone = normalizeMobile(request.nextUrl.searchParams.get('phone') ?? '');

  if (!phone || !validatePhone(phone)) {
    return NextResponse.json<LookupResponse>(
      {
        success: false,
        message: 'Enter a valid 10-digit Indian mobile number to check response.',
      },
      { status: 400 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && supabaseServiceKey) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const { data, error } = await supabase
        .from('enquiries')
        .select('name, course_slug, batch_type, message')
        .eq('phone', phone)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase registration lookup error:', error);
        return NextResponse.json<LookupResponse>(
          {
            success: false,
            message: 'Failed to look up registration. Please try again.',
          },
          { status: 500 }
        );
      }

      const coursesMap = await loadCourseDirectory();

      const registrations = (data ?? []).map((row) => {
        const course = coursesMap.get(row.course_slug);
        // Only what the student needs to confirm: no phone, address, gender, ID or date.
        return {
          name: row.name,
          courseName: course?.name ?? row.course_slug,
          stream: course?.stream ?? 'Public Services',
          batchType: row.batch_type ?? 'Free batch',
          message: row.message,
        };
      });

      return NextResponse.json<LookupResponse>({
        success: true,
        registrations,
      });
    } catch (err) {
      console.error('Lookup server error:', err);
      return NextResponse.json<LookupResponse>(
        {
          success: false,
          message: 'Server error while checking registration.',
        },
        { status: 500 }
      );
    }
  }

  if (!DEV) {
    return NextResponse.json<LookupResponse>({ success: false, message: UNAVAILABLE }, { status: 503 });
  }
  return NextResponse.json<LookupResponse>({
    success: true,
    registrations: [],
  });
}
