'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { getDesignation } from '@/lib/designations';

type StaffProfile = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: string;
  profilePhotoUrl: string | null;
};

export default function ProfilePage() {
  const { data: session, update } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [otpSentFor, setOtpSentFor] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(profilePhotoUrl);
      return;
    }

    const objectUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile, profilePhotoUrl]);

  useEffect(() => {
    let active = true;
    fetch('/api/profile')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load your profile.');
        if (!active) return;
        const loadedProfile = data.profile as StaffProfile;
        setProfile(loadedProfile);
        setFullName(loadedProfile.fullName);
        setEmail(loadedProfile.email || '');
        setPhone(loadedProfile.phone);
        setProfilePhotoUrl(loadedProfile.profilePhotoUrl);
      })
      .catch((loadError: Error) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const sendPhoneOtp = async () => {
    setError('');
    setNotice('');
    setSendingOtp(true);
    try {
      const response = await fetch('/api/profile/phone-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not send verification code.');
      setOtpSentFor(phone);
      setPhoneOtp('');
      setNotice(data.message || 'Verification code sent.');
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Could not send verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  const selectPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Profile photos must be JPG, PNG, or WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photos must be 5 MB or smaller.');
      return;
    }
    setError('');
    setNotice('');
    setPhotoFile(file);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!profile) return;

    if (phone !== profile.phone && otpSentFor !== phone) {
      setError('Send a verification code to the new mobile number before saving.');
      return;
    }

    setError('');
    setNotice('');
    setSaving(true);
    try {
      let updatedPhotoUrl = profilePhotoUrl;
      if (photoFile) {
        const formData = new FormData();
        formData.append('file', photoFile);
        formData.append('purpose', 'profile-photo');
        const uploadResponse = await fetch('/api/upload', { method: 'POST', body: formData });
        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok || !uploadData.success) {
          throw new Error(uploadData.error || 'Could not upload profile photo.');
        }
        updatedPhotoUrl = uploadData.secure_url;
      }

      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          profilePhotoUrl: updatedPhotoUrl,
          phoneOtpCode: phoneOtp,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not save your profile.');

      const savedProfile = data.profile as StaffProfile;
      setProfile(savedProfile);
      setFullName(savedProfile.fullName);
      setEmail(savedProfile.email || '');
      setPhone(savedProfile.phone);
      setProfilePhotoUrl(savedProfile.profilePhotoUrl);
      setPhotoFile(null);
      setPhoneOtp('');
      setOtpSentFor('');
      setNotice('Your profile has been updated.');

      try {
        await update();
      } catch {
        setNotice('Your profile was saved. Refresh the page to update the header details.');
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const designation = getDesignation({
    fullName,
    role: profile?.role || (session?.user as any)?.role,
    phone,
  });
  const phoneChanged = Boolean(profile && phone !== profile.phone);

  if (loading) {
    return <div className="mx-auto max-w-3xl py-16 text-center text-sm font-semibold text-slate-500">Loading your profile...</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-amber-700">Account settings</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">My Profile</h1>
          <p className="mt-1 text-sm text-slate-500">Manage the details associated with your staff account.</p>
        </div>
        <Link href="/" className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-white">
          Back to portal
        </Link>
      </div>

      {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}
      {notice && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</div>}

      {profile && (
        <form onSubmit={saveProfile} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <section aria-label="Profile photo" className="flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            {photoPreview ? (
              <img src={photoPreview} alt={`${fullName || 'Your'} profile`} className="h-24 w-24 rounded-2xl border border-slate-200 object-cover" />
            ) : (
              <div aria-label="Profile photo placeholder" className="grid h-24 w-24 place-items-center rounded-2xl bg-emerald-50 text-3xl font-black text-emerald-800">
                {(fullName || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1">
              <h2 className="text-sm font-black text-slate-900">Profile photo</h2>
              <p className="mt-1 text-xs text-slate-500">JPG, PNG, or WebP · maximum 5 MB</p>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={selectPhoto} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={saving} onClick={() => fileInputRef.current?.click()} className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-900 disabled:opacity-50">
                  Choose photo
                </button>
                {photoPreview && (
                  <button type="button" disabled={saving} onClick={() => { setPhotoFile(null); setProfilePhotoUrl(null); }} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
                    Remove photo
                  </button>
                )}
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Role</p>
              <p className="mt-1 text-xs font-bold text-emerald-800">{designation}</p>
            </div>
          </section>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="mb-1.5 block text-xs font-bold text-slate-700">Full name</label>
              <input id="profile-name" required minLength={3} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-semibold outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100" />
            </div>
            <div>
              <label htmlFor="profile-email" className="mb-1.5 block text-xs font-bold text-slate-700">Email address</label>
              <input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-semibold outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100" />
            </div>
          </div>

          <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <h2 className="text-xs font-black text-slate-900">Mobile number</h2>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">Your number is used to sign in. A verification code is required before changing it.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input
                id="profile-phone"
                type="tel"
                required
                maxLength={10}
                inputMode="numeric"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value.replace(/\D/g, '').slice(0, 10));
                  setPhoneOtp('');
                  setOtpSentFor('');
                }}
                aria-label="Mobile number"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
              />
              {phoneChanged && (
                <button type="button" disabled={sendingOtp || phone.length !== 10} onClick={sendPhoneOtp} className="rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {sendingOtp ? 'Sending...' : otpSentFor === phone ? 'Resend code' : 'Send verification code'}
                </button>
              )}
            </div>
            {phoneChanged && otpSentFor === phone && (
              <div>
                <label htmlFor="profile-phone-otp" className="mb-1.5 block text-xs font-bold text-slate-700">Verification code</label>
                <input id="profile-phone-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={phoneOtp} onChange={(event) => setPhoneOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter the 6-digit code" className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-mono text-sm tracking-widest outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100 sm:max-w-xs" />
              </div>
            )}
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Link href="/" className="rounded-xl border border-slate-200 px-5 py-3 text-center text-xs font-bold text-slate-600 transition hover:bg-slate-50">Cancel</Link>
            <button type="submit" disabled={saving} className="rounded-xl bg-amber-500 px-6 py-3 text-xs font-black text-slate-950 shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? 'Saving profile...' : 'Save changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
