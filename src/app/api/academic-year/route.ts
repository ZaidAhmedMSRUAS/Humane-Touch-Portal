import { NextResponse } from 'next/server';
import { getCurrentAcademicYear } from '@/lib/currentAcademicYear';

export async function GET() {
  try {
    return NextResponse.json({ academicYear: await getCurrentAcademicYear() });
  } catch (error) {
    console.error('Could not load active academic year:', error);
    return NextResponse.json({ error: 'The active academic year is not configured.' }, { status: 503 });
  }
}
