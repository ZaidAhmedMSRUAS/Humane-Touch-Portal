import { NextResponse } from 'next/server';
import { OtpType } from '@prisma/client';
import { randomInt } from 'crypto';
import { prisma } from '@/lib/prisma';
import { sendMobileOtp } from '@/lib/otpService';
import { validateAndCleanPhone } from '@/lib/validation';
import { getStaffProfileUser } from '@/lib/staffProfile';

export async function POST(req: Request) {
  try {
    const user = await getStaffProfileUser();
    if (!user) return NextResponse.json({ error: 'Staff authorization required.' }, { status: 403 });

    const body = await req.json();
    const phoneCheck = validateAndCleanPhone(body.phone);
    if (!phoneCheck.isValid) return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    if (phoneCheck.cleaned === user.phone) {
      return NextResponse.json({ error: 'Enter a different mobile number.' }, { status: 400 });
    }

    const existingPhone = await prisma.user.findFirst({
      where: { phone: phoneCheck.cleaned, id: { not: user.id } },
      select: { id: true },
    });
    if (existingPhone) return NextResponse.json({ error: 'This mobile number is already registered.' }, { status: 409 });

    const identifier = `STAFF_PROFILE:${user.id}:${phoneCheck.cleaned}`;
    const otpCode = randomInt(100000, 1000000).toString();
    await prisma.otpVerification.deleteMany({
      where: { identifier, type: OtpType.PHONE_VERIFY },
    });
    await prisma.otpVerification.create({
      data: {
        identifier,
        code: otpCode,
        type: OtpType.PHONE_VERIFY,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    if (!await sendMobileOtp(phoneCheck.cleaned, otpCode)) {
      await prisma.otpVerification.deleteMany({ where: { identifier, type: OtpType.PHONE_VERIFY } });
      return NextResponse.json({ error: 'SMS delivery is not configured. Please contact support.' }, { status: 503 });
    }

    return NextResponse.json({ success: true, message: 'A verification code was sent to the new mobile number.' });
  } catch (error) {
    console.error('Staff profile phone OTP error:', error);
    return NextResponse.json({ error: 'Could not send a verification code.' }, { status: 500 });
  }
}
