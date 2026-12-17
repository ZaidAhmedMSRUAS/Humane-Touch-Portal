import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const staffRoles: UserRole[] = [UserRole.ADMIN, UserRole.TRUSTEE, UserRole.VOLUNTEER];

async function getStaffUser() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id;
  const sessionRole = (session?.user as any)?.role;

  if (!userId || !staffRoles.includes(sessionRole)) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, fullName: true, phone: true, email: true, role: true, profilePhotoUrl: true },
  });

  return user && staffRoles.includes(user.role) ? user : null;
}

export async function GET() {
  try {
    const user = await getStaffUser();
    if (!user) return NextResponse.json({ error: 'Staff authorization required.' }, { status: 403 });
    return NextResponse.json({ profile: user });
  } catch (error) {
    console.error('Profile fetch error:', error);
    return NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getStaffUser();
    if (!user) return NextResponse.json({ error: 'Staff authorization required.' }, { status: 403 });

    const body = await req.json();
    const photoUrl = body.profilePhotoUrl;
    if (photoUrl !== null && (typeof photoUrl !== 'string' || !photoUrl.startsWith('https://res.cloudinary.com/'))) {
      return NextResponse.json({ error: 'Choose a valid uploaded profile photo.' }, { status: 400 });
    }

    const profile = await prisma.user.update({
      where: { id: user.id },
      data: { profilePhotoUrl: photoUrl },
      select: { id: true, fullName: true, phone: true, email: true, role: true, profilePhotoUrl: true },
    });

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Could not update your profile photo.' }, { status: 500 });
  }
}
