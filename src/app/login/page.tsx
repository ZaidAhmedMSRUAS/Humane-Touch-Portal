'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';

const loginRoles = [
  {
    id: 'STUDENT',
    label: 'Student',
    icon: <path d="M22 10 12 5 2 10l10 5 10-5ZM6 12v5c3.5 2.7 8.5 2.7 12 0v-5M22 10v6" />,
  },
  {
    id: 'VOLUNTEER',
    label: 'Volunteer',
    icon: <path d="M12 21s-8-4.4-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.6-8 11-8 11ZM12 10v8m-4-4h8" />,
  },
  {
    id: 'ADMIN',
    label: 'Admin',
    icon: <path d="M12 3 19 6v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Zm-3 9 2 2 4-4" />,
  },
  {
    id: 'TRUSTEE',
    label: 'Trustee',
    icon: <path d="m3 9 9-5 9 5M5 10v8m5-8v8m4-8v8m5-8v8M3 21h18M2 18h20" />,
  },
] as const;

export default function LoginPage() {
  const router = useRouter();

  // Mode: 'SIGN_IN' or 'REGISTER'
  const [tabMode, setTabMode] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');

  // Sign-in state
  const [role, setRole] = useState<'STUDENT' | 'VOLUNTEER' | 'ADMIN' | 'TRUSTEE'>('STUDENT');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Student registration state
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAadhaar, setRegAadhaar] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtpLoading, setRegOtpLoading] = useState(false);

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Handle Sign In
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await signIn('credentials', {
        redirect: false,
        phone: phone.trim(),
        password: password,
        role: role,
      });

      if (res?.error) {
        setErrorMsg(
          "We couldn't sign you in. Check that your mobile number and password are correct and that you selected the right account type. If your account is awaiting approval, contact an administrator."
        );
      } else if (res?.ok) {
        if (role === 'ADMIN') router.push('/admin');
        else if (role === 'TRUSTEE') router.push('/trustee');
        else if (role === 'VOLUNTEER') router.push('/volunteer');
        else router.push('/student');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const sendRegistrationOtp = async () => {
    const email = regEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Enter a valid email address before requesting your verification code.');
      return;
    }
    setRegOtpLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, type: 'EMAIL_VERIFY' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send verification code.');
      setRegOtpSent(true);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not send verification code.');
    } finally {
      setRegOtpLoading(false);
    }
  };

  // 2. Handle Student Registration -> Auto Login -> Go to /apply
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^\d{12}$/.test(regAadhaar)) {
      setErrorMsg('Student Aadhaar number must contain 12 digits.');
      return;
    }
    if (!/^\d{6}$/.test(regOtpCode)) {
      setErrorMsg('Enter the six-digit email verification code.');
      return;
    }
    setLoading(true);

    try {
      // Step A: Register the student in DB
      const res = await fetch('/api/student/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regFullName,
          phone: regPhone,
          email: regEmail,
          password: regPassword,
          aadhaarNumber: regAadhaar,
          otpCode: regOtpCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete registration.');
      }

      // Step B: Auto sign in with the new credentials
      const signInRes = await signIn('credentials', {
        redirect: false,
        phone: regPhone.trim(),
        password: regPassword,
        role: 'STUDENT',
      });

      if (signInRes?.ok) {
        // Step C: Navigate to application form with active session
        router.push('/apply');
      } else {
        setErrorMsg('Account created, but automatic sign-in failed. Please sign in manually.');
        setTabMode('SIGN_IN');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-slate-200/80 p-6 sm:p-8">
        <div className="flex items-center justify-center gap-3 mb-6">
          <Image src="/logo.png" alt="Humane Touch Trust" width={48} height={48} className="h-12 w-12 object-contain" priority />
          <div>
            <p className="text-lg font-black tracking-tight text-slate-900">Humane Touch</p>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-amber-700">Udaan Scholarship</p>
          </div>
        </div>

        {/* Top Tab Switcher: Sign In vs New Student Register */}
        <div className="grid grid-cols-2 p-1.5 bg-[#f0f4f9] rounded-2xl mb-6">
          <button
            type="button"
            onClick={() => {
              setTabMode('SIGN_IN');
              setErrorMsg(null);
            }}
            className={`py-2.5 px-4 rounded-xl text-sm font-bold transition cursor-pointer ${
              tabMode === 'SIGN_IN'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => router.push('/register')}
            className={`py-2.5 px-4 rounded-xl text-sm font-bold transition cursor-pointer ${
              tabMode === 'REGISTER'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="p-4 bg-rose-50 border border-rose-200/80 rounded-2xl flex items-center gap-3 text-rose-800 text-xs sm:text-sm font-medium mb-6">
            <span className="text-amber-500 text-base">⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ----------------- MODE A: SIGN IN FORM ----------------- */}
        {tabMode === 'SIGN_IN' && (
          <>
            {/* Sign In As Role Section */}
            <div className="space-y-2 mb-6">
              <label className="block text-xs font-bold text-slate-500 tracking-wider">
                SIGN IN AS ROLE:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 p-1.5 bg-[#f0f4f9] rounded-2xl gap-1 items-center">
                {loginRoles.map((item) => {
                  const isActive = role === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setRole(item.id);
                        setErrorMsg(null);
                      }}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-[#111827] text-white shadow-sm ring-1 ring-slate-900'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                      }`}
                    >
                      <span className={`grid h-7 w-7 place-items-center rounded-lg ${isActive ? 'bg-white/10' : 'bg-white text-emerald-800'}`}>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                          {item.icon}
                        </svg>
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSignIn} className="space-y-5">
              {/* Phone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-wider">
                  REGISTERED MOBILE NUMBER
                </label>
                <div className="flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                  <span className="text-slate-400 font-bold text-sm mr-2 select-none">+91</span>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="6854752360"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm tracking-wide placeholder:text-slate-400"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-slate-700 tracking-wider">
                    PASSWORD
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-bold text-amber-600 hover:text-amber-700 hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </Link>
                </div>
                <div className="relative flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm tracking-widest placeholder:tracking-normal placeholder:text-slate-400 pr-8"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 text-slate-400 hover:text-slate-600 transition cursor-pointer select-none"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-black font-extrabold text-sm tracking-wider uppercase rounded-2xl shadow-md transition duration-150 cursor-pointer disabled:opacity-50"
              >
                {loading ? 'SIGNING IN...' : `SIGN IN AS ${role}`}
              </button>
            </form>
          </>
        )}

        {/* ----------------- MODE B: NEW STUDENT REGISTRATION ----------------- */}
        {tabMode === 'REGISTER' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="pb-2 border-b border-slate-200">
              <h2 className="text-base font-extrabold text-slate-800">Student Account Registration</h2>
              <p className="text-xs text-slate-500 mt-0.5">Register below to begin your scholarship application.</p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 tracking-wider">
                STUDENT AADHAAR NUMBER <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                required
                maxLength={12}
                placeholder="12-digit Aadhaar number"
                value={regAadhaar}
                onChange={(e) => setRegAadhaar(e.target.value.replace(/\D/g, '').slice(0, 12))}
                className="w-full rounded-2xl border border-blue-200/60 bg-[#eef4ff] px-4 py-3 font-mono text-sm font-semibold tracking-widest text-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
              />
              <p className="text-[10px] text-slate-500">If an application already exists for this Aadhaar, sign in to that student account and submit a renewal.</p>
            </div>

            {/* 1. Full Name */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 tracking-wider">
                STUDENT FULL NAME <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                <input
                  type="text"
                  required
                  placeholder="e.g. Adeeba Farheen"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 2. Mobile Number */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 tracking-wider">
                MOBILE NUMBER <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                <span className="text-slate-400 font-bold text-sm mr-2 select-none">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm tracking-wide placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 3. Email Address */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 tracking-wider">
                EMAIL ADDRESS <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                <input
                  type="email"
                  required
                  placeholder="student@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 tracking-wider">
                  EMAIL VERIFICATION CODE <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  placeholder="6-digit code"
                  value={regOtpCode}
                  onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-2xl border border-blue-200/60 bg-[#eef4ff] px-4 py-3 font-mono text-sm tracking-widest outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <button type="button" onClick={sendRegistrationOtp} disabled={regOtpLoading} className="rounded-2xl bg-slate-900 px-4 py-3 text-xs font-bold text-white disabled:opacity-50">
                {regOtpLoading ? 'Sending...' : regOtpSent ? 'Resend code' : 'Send code'}
              </button>
              {regOtpSent && <p className="col-span-2 text-[10px] font-semibold text-emerald-700">A verification code was sent to your email.</p>}
            </div>

            {/* 4. Password */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700 tracking-wider">
                CREATE PASSWORD <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center bg-[#eef4ff] border border-blue-200/60 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-amber-500 focus-within:bg-white transition">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full bg-transparent outline-none font-semibold text-slate-900 text-sm tracking-widest placeholder:tracking-normal placeholder:text-slate-400 pr-8"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 text-slate-400 hover:text-slate-600 transition cursor-pointer select-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit & Go to Application CTA */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-black font-extrabold text-sm tracking-wider uppercase rounded-2xl shadow-md transition duration-150 cursor-pointer disabled:opacity-50"
            >
              {loading ? 'CREATING ACCOUNT...' : 'REGISTER & PROCEED TO APPLICATION →'}
            </button>
          </form>
        )}

        {/* Back Link */}
        <div className="text-center mt-6">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
          >
            ← Return to Main Page
          </button>
        </div>

      </div>
    </div>
  );
}
