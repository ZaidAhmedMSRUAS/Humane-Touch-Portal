import { getServerSession } from 'next-auth';
import { UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const staffRoles: UserRole[] = [UserRole.ADMIN, UserRole.TRUSTEE, UserRole.VOLUNTEER];

export async function getStaffProfileUser() {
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
