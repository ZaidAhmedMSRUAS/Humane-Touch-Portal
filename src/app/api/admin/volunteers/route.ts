import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getDesignation } from '@/lib/designations';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized access.' }, { status: 401 });
    const userId = (session.user as any).id;
    const actor = userId
      ? await prisma.user.findUnique({
          where: { id: userId },
          select: { role: true, isActive: true, fullName: true, phone: true },
        })
      : null;
    const canManageAssignments =
      actor?.isActive &&
      (actor.role === 'ADMIN' ||
        (actor.role === 'VOLUNTEER' && getDesignation(actor) === 'Head Volunteer Coordinator'));
    if (!canManageAssignments) {
      return NextResponse.json({ error: 'Admin or Head Volunteer Coordinator access required.' }, { status: 403 });
    }

    const volunteers = await prisma.user.findMany({
      where: { role: 'VOLUNTEER', isActive: true },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        _count: { select: { assignedApplications: true } },
      },
      orderBy: { fullName: 'asc' },
    });

    return NextResponse.json(volunteers);
  } catch (error: any) {
    console.error('Error fetching volunteers:', error);
    return NextResponse.json({ error: 'Failed to fetch volunteers.' }, { status: 500 });
  }
}