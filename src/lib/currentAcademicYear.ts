import { prisma } from '@/lib/prisma';

export async function getCurrentAcademicYear(): Promise<string> {
  const activeYear = await prisma.academicYear.findFirst({
    where: { isActive: true },
    select: { year: true },
  });
  if (!activeYear) throw new Error('No active academic year is configured. Ask an administrator to activate one.');
  return activeYear.year;
}
