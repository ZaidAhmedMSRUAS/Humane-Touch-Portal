import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ApplicationStatus } from '@prisma/client';
import { getDesignation } from '@/lib/designations';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    const sessionUserId = (session.user as any).id;
    const actor = sessionUserId
      ? await prisma.user.findUnique({
          where: { id: sessionUserId },
          select: { id: true, role: true, isActive: true, fullName: true, phone: true },
        })
      : null;
    if (!actor?.isActive) return NextResponse.json({ error: 'Active account required.' }, { status: 403 });

    const isAdmin = actor.role === 'ADMIN';
    const isHeadCoordinator =
      actor.role === 'VOLUNTEER' && getDesignation(actor) === 'Head Volunteer Coordinator';
    if (!isAdmin && !isHeadCoordinator) {
      return NextResponse.json({ error: 'Admin or Head Volunteer Coordinator access required.' }, { status: 403 });
    }

    const { applicationId, volunteerId } = await req.json();

    if (!applicationId || !volunteerId) {
      return NextResponse.json({ error: 'Application ID and Volunteer ID are required.' }, { status: 400 });
    }

    const [application, volunteer] = await Promise.all([
      prisma.application.findUnique({ where: { id: String(applicationId) } }),
      prisma.user.findFirst({
        where: { id: String(volunteerId), role: 'VOLUNTEER', isActive: true },
        select: { id: true, fullName: true },
      }),
    ]);
    if (!application) return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    if (!volunteer) return NextResponse.json({ error: 'Select an active volunteer account.' }, { status: 400 });
    if (isHeadCoordinator && application.assignedVolunteerId !== actor.id) {
      return NextResponse.json({ error: 'You can only forward applications assigned to you.' }, { status: 403 });
    }
    if (isHeadCoordinator && volunteer.id === actor.id) {
      return NextResponse.json({ error: 'Choose another volunteer to forward this application.' }, { status: 400 });
    }
    if (application.assignedVolunteerId === volunteer.id) {
      return NextResponse.json({ success: true, application, message: 'Application is already assigned to this volunteer.' });
    }
    if (
      application.status !== ApplicationStatus.SUBMITTED &&
      application.status !== ApplicationStatus.DOC_VERIFICATION
    ) {
      return NextResponse.json({ error: 'Applications can only be reassigned before trustee review begins.' }, { status: 409 });
    }

    const updatedApp = await prisma.application.update({
      where: { id: application.id },
      data: {
        assignedVolunteerId: volunteer.id,
        ...(application.status === ApplicationStatus.SUBMITTED
          ? { status: ApplicationStatus.DOC_VERIFICATION }
          : {}),
      },
      include: {
        assignedVolunteer: { select: { id: true, fullName: true, phone: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: `Assigned to ${updatedApp.assignedVolunteer?.fullName}`,
      application: updatedApp,
    });
  } catch (error: any) {
    console.error('Prisma Allocation Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to allocate volunteer.' },
      { status: 500 }
    );
  }
}
