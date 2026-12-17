'use client';

import React, { useEffect, useRef, useState } from 'react';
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

export default function StaffProfileSection() {
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fullName = session?.user?.name || 'Staff member';
  const role = (session?.user as any)?.role || '';
  const phone = (session?.user as any)?.phone || '';
  const email = session?.user?.email || '';
  const designation = getDesignation({ fullName, role, phone });

  useEffect(() => {
    let active = true;
    fetch('/api/profile')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load your profile.');
        if (active) setProfilePhotoUrl((data.profile as StaffProfile).profilePhotoUrl);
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

  const updatePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setNotice('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', 'profile-photo');
      const uploadResponse = await fetch('/api/upload', { method: 'POST', body: formData });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok || !uploadData.success) {
        throw new Error(uploadData.error || 'Could not upload profile photo.');
      }

      const profileResponse = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePhotoUrl: uploadData.secure_url }),
      });
      const profileData = await profileResponse.json();
      if (!profileResponse.ok || !profileData.success) {
        throw new Error(profileData.error || 'Could not save your profile photo.');
      }

      setProfilePhotoUrl(profileData.profile.profilePhotoUrl);
      setNotice('Profile photo updated.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not update your profile photo.');
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profilePhotoUrl: null }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not remove your profile photo.');
      setProfilePhotoUrl(null);
      setNotice('Profile photo removed.');
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not remove your profile photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <section aria-labelledby="staff-profile-heading" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center gap-4">
          {profilePhotoUrl ? (
            <img src={profilePhotoUrl} alt={`${fullName}'s profile`} className="h-20 w-20 rounded-2xl border border-slate-200 object-cover" />
          ) : (
            <div aria-label="Profile photo placeholder" className="grid h-20 w-20 place-items-center rounded-2xl bg-emerald-50 text-2xl font-black text-emerald-800">
              {fullName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="sm:hidden">
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">Your profile</p>
            <h2 id="staff-profile-heading" className="mt-1 text-lg font-black text-slate-900">{fullName}</h2>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="hidden text-[10px] font-black uppercase tracking-widest text-amber-700 sm:block">Your profile</p>
          <h2 className="hidden text-lg font-black text-slate-900 sm:mt-1 sm:block">{fullName}</h2>
          <p className="mt-1 text-sm font-bold text-emerald-800">{designation}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
            <span><span className="font-bold text-slate-800">Mobile:</span> {phone || 'Not provided'}</span>
            <span><span className="font-bold text-slate-800">Email:</span> {email || 'Not provided'}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Choose profile photo"
            className="hidden"
            onChange={updatePhoto}
          />
          <button
            type="button"
            disabled={loading || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? 'Updating...' : profilePhotoUrl ? 'Change photo' : 'Add photo'}
          </button>
          {profilePhotoUrl && (
            <button
              type="button"
              disabled={loading || uploading}
              onClick={removePhoto}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{notice}</p>}
      <p className="mt-3 text-[11px] text-slate-400">Upload a JPG, PNG, or WebP image up to 5 MB.</p>
    </section>
  );
}
