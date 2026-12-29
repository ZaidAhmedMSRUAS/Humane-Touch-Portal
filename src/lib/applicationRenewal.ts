import { prisma } from '@/lib/prisma';

export async function hasPreviousApplicationForAadhaar(aadhaarNumber: string): Promise<boolean> {
  const application = await prisma.application.findFirst({
    where: { aadhaarNumber },
    select: { id: true },
  });
  return Boolean(application);
}
