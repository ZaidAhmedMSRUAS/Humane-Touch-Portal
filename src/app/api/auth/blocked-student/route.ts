import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const aadhaarNumber = String(body.aadhaarNumber || '').replace(/\D/g, '');
    if (!/^\d{12}$/.test(aadhaarNumber)) {
      return NextResponse.json({ error: 'Aadhaar number must contain 12 digits.' }, { status: 400 });
    }

    const blockedStudent = await prisma.blockedStudent.findUnique({
      where: { aadhaarNumber },
      select: { id: true },
    });
    if (blockedStudent) return NextResponse.json({ blocked: true, applicationExists: false });

    const application = await prisma.application.findFirst({
      where: { aadhaarNumber },
      select: { id: true },
    });
    return NextResponse.json({ blocked: false, applicationExists: Boolean(application) });
  } catch (error) {
    console.error('Blocked-student registration check failed:', error);
    return NextResponse.json({ error: 'Could not verify this Aadhaar number.' }, { status: 500 });
  }
}
