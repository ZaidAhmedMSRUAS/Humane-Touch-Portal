import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { normalizeAcademicYear } from '@/lib/academicYear';
import { prisma } from '@/lib/prisma';

async function isAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user && (session.user as { role?: string }).role === UserRole.ADMIN;
}

export async function GET() {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
    const years = await prisma.academicYear.findMany({ orderBy: { year: 'desc' } });
    return NextResponse.json({ years });
  } catch (error) {
    console.error('Could not load academic years:', error);
    return NextResponse.json({ error: 'Could not load academic year settings.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Admin authorization required.' }, { status: 403 });
    const body = await req.json();

    if (body.action === 'ACTIVATE') {
      const year = normalizeAcademicYear(body.year);
      if (!year) return NextResponse.json({ error: 'Select a valid academic year.' }, { status: 400 });
      const target = await prisma.academicYear.findUnique({ where: { year } });
      if (!target) return NextResponse.json({ error: 'Academic year not found.' }, { status: 404 });

      await prisma.$transaction(async (tx) => {
        await tx.academicYear.updateMany({ where: { isActive: true }, data: { isActive: false } });
        await tx.academicYear.update({ where: { id: target.id }, data: { isActive: true } });
      });
      return NextResponse.json({ success: true, activeAcademicYear: year });
    }

    if (body.action !== 'CREATE_AND_ACTIVATE') {
      return NextResponse.json({ error: 'Choose a supported academic year action.' }, { status: 400 });
    }

    const startYear = Number(body.startYear);
    if (!Number.isInteger(startYear) || startYear < 2000 || startYear > 2098) {
      return NextResponse.json({ error: 'Enter a valid academic year start.' }, { status: 400 });
    }
    const year = `${startYear}-${startYear + 1}`;
    if (await prisma.academicYear.findUnique({ where: { year } })) {
      return NextResponse.json({ error: `${year} already exists. Activate it from the list instead.` }, { status: 409 });
    }

    const current = await prisma.academicYear.findFirst({ where: { isActive: true } });
    if (current) {
      const currentStart = Number(current.year.slice(0, 4));
      if (startYear !== currentStart + 1) {
        return NextResponse.json({ error: `Create the next cycle, ${currentStart + 1}-${currentStart + 2}, before activating a later year.` }, { status: 400 });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.academicYear.updateMany({ where: { isActive: true }, data: { isActive: false } });
      await tx.academicYear.create({ data: { year, isActive: true } });
    });
    return NextResponse.json({ success: true, activeAcademicYear: year }, { status: 201 });
  } catch (error) {
    console.error('Academic year update failed:', error);
    return NextResponse.json({ error: 'Could not update academic year settings.' }, { status: 500 });
  }
}
