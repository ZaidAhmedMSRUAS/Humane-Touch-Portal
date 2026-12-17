import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStaffProfileUser } from '@/lib/staffProfile';

export async function GET() {
  try {
    const user = await getStaffProfileUser();
    if (!user) return NextResponse.json({ error: 'Staff authorization required.' }, { status: 403 });
    return NextResponse.json({ profile: user });
  } catch (error) {
    console.error('Profile fetch error:', error);
    return NextResponse.json({ error: 'Could not load your profile.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getStaffProfileUser();
    if (!user) return NextResponse.json({ error: 'Staff authorization required.' }, { status: 403 });

    const body = await req.json();
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    if (fullName.length < 3 || fullName.length > 100) {
      return NextResponse.json({ error: 'Name must be between 3 and 100 characters.' }, { status: 400 });
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return NextResponse.json({ error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });
    }

    const photoUrl = body.profilePhotoUrl;
    if (photoUrl !== null && (typeof photoUrl !== 'string' || !photoUrl.startsWith('https://res.cloudinary.com/'))) {
      return NextResponse.json({ error: 'Choose a valid uploaded profile photo.' }, { status: 400 });
    }

    const phoneChanged = phone !== user.phone;
    if (phoneChanged) {
      if (!/^\d{6}$/.test(String(body.phoneOtpCode || ''))) {
        return NextResponse.json({ error: 'Verify the new mobile number with its six-digit OTP.' }, { status: 400 });
      }

      const existingPhone = await prisma.user.findFirst({
        where: { phone, id: { not: user.id } },
        select: { id: true },
      });
      if (existingPhone) {
        return NextResponse.json({ error: 'This mobile number is already registered.' }, { status: 409 });
      }
    }

    const emailChanged = email !== (user.email || '');
    if (emailChanged && email) {
      const existingEmail = await prisma.user.findFirst({
        where: { email, id: { not: user.id } },
        select: { id: true },
      });
      if (existingEmail) {
        return NextResponse.json({ error: 'This email address is already registered.' }, { status: 409 });
      }
    }

    const profile = await prisma.$transaction(async (tx) => {
      if (phoneChanged) {
        const identifier = `STAFF_PROFILE:${user.id}:${phone}`;
        const otp = await tx.otpVerification.findFirst({
          where: {
            identifier,
            code: String(body.phoneOtpCode),
            type: 'PHONE_VERIFY',
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        if (!otp) throw new Error('PHONE_OTP_INVALID');
        await tx.otpVerification.delete({ where: { id: otp.id } });
      }

      return tx.user.update({
        where: { id: user.id },
        data: {
          fullName,
          email: email || null,
          phone,
          profilePhotoUrl: photoUrl,
          ...(phoneChanged ? { isPhoneVerified: true } : {}),
          ...(emailChanged ? { isEmailVerified: false } : {}),
        },
        select: { id: true, fullName: true, phone: true, email: true, role: true, profilePhotoUrl: true },
      });
    });

    return NextResponse.json({ success: true, profile });
  } catch (error) {
    if (error instanceof Error && error.message === 'PHONE_OTP_INVALID') {
      return NextResponse.json({ error: 'The mobile verification code is invalid or expired. Request a new code.' }, { status: 400 });
    }
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'This mobile number or email address is already registered.' }, { status: 409 });
    }
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Could not update your profile.' }, { status: 500 });
  }
}
