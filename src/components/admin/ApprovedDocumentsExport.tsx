'use client';

import React, { useRef, useState } from 'react';
import { academicYearForReference } from '@/lib/academicYear';

interface ApprovedApplication {
  id: string;
  status: string;
  academicYear?: string | null;
  referenceNumber?: string | null;
  student?: { fullName?: string | null } | null;
  courseName?: string | null;
  currentYearOfStudy?: string | null;
  collegeName?: string | null;
  sanctionedAmount?: number | null;
  chequeInFavourOf?: string | null;
  chequeNumber?: string | null;
}

interface ApprovedDocumentsExportProps {
  applications: ApprovedApplication[];
}

const pageStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  background: '#fff',
  color: '#172033',
  fontFamily: 'Arial, sans-serif',
  overflow: 'hidden',
};

function documentReference(application: ApprovedApplication) {
  const year = application.academicYear ? academicYearForReference(application.academicYear) : '';
  return application.referenceNumber || `HT/${year || 'UNASSIGNED'}/${application.id.slice(0, 4).toUpperCase()}`;
}

export default function ApprovedDocumentsExport({ applications }: ApprovedDocumentsExportProps) {
  const [selectedYear, setSelectedYear] = useState('');
  const [downloading, setDownloading] = useState<'award' | 'certificate' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const documentNodes = useRef(new Map<string, HTMLDivElement>());
  const approvedApplications = applications.filter((application) => application.status === 'APPROVED');
  const years = [...new Set(approvedApplications.map((application) => application.academicYear).filter((year): year is string => Boolean(year)))].sort().reverse();
  const matchingApplications = approvedApplications
    .filter((application) => !selectedYear || application.academicYear === selectedYear)
    .sort((a, b) => (a.student?.fullName || '').localeCompare(b.student?.fullName || ''));

  const downloadPdf = async (type: 'award' | 'certificate') => {
    if (matchingApplications.length === 0 || downloading) return;
    setDownloading(type);
    setError(null);
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      const { jsPDF } = await import('jspdf');
      const orientation = type === 'award' ? 'portrait' : 'landscape';
      const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
      let pageCount = 0;

      for (const application of matchingApplications) {
        const element = documentNodes.current.get(`${application.id}:${type}`);
        if (!element) throw new Error(`Could not prepare the ${type} for ${application.student?.fullName || 'a student'}.`);
        const canvas = await html2pdf()
          .set({
            html2canvas: { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' },
            jsPDF: { unit: 'mm', format: 'a4', orientation },
          })
          .from(element)
          .toCanvas()
          .get('canvas');

        if (pageCount > 0) pdf.addPage('a4', orientation);
        const width = pdf.internal.pageSize.getWidth();
        const height = pdf.internal.pageSize.getHeight();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.96), 'JPEG', 0, 0, width, height, undefined, 'FAST');
        canvas.width = 0;
        canvas.height = 0;
        pageCount += 1;
      }

      const cycle = selectedYear ? selectedYear.replace(/[^a-zA-Z0-9-]/g, '') : 'all-years';
      pdf.save(`humane-touch-approved-${type === 'award' ? 'award-letters' : 'certificates'}-${cycle}.pdf`);
    } catch (cause) {
      console.error(`Approved ${type} PDF generation failed:`, cause);
      setError(cause instanceof Error ? cause.message : `Could not generate the ${type} PDF. Please try again.`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-base font-black text-slate-900">Approved students’ award documents</h2>
        <p className="mt-1 text-xs text-slate-500">
          Download award letters or certificates as separate PDFs. Each approved student’s document is on its own page.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="approved-document-year" className="mb-1 block text-xs font-bold text-slate-700">Academic year</label>
          <select
            id="approved-document-year"
            value={selectedYear}
            onChange={(event) => setSelectedYear(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold"
          >
            <option value="">All academic years</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">{matchingApplications.length} approved student{matchingApplications.length === 1 ? '' : 's'} included</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void downloadPdf('award')}
            disabled={downloading !== null || matchingApplications.length === 0}
            className="rounded-xl bg-amber-500 px-5 py-3 text-xs font-black text-slate-950 hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloading === 'award' ? 'Generating award letters PDF…' : 'Download award letters PDF'}
          </button>
          <button
            type="button"
            onClick={() => void downloadPdf('certificate')}
            disabled={downloading !== null || matchingApplications.length === 0}
            className="rounded-xl bg-slate-900 px-5 py-3 text-xs font-black text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloading === 'certificate' ? 'Generating certificates PDF…' : 'Download certificates PDF'}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">{error}</p>}
      {downloading === null && matchingApplications.length === 0 && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">No approved students found for this selection.</p>
      )}

      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: 0, top: 0, transform: 'translateX(-110%)', zIndex: -1, pointerEvents: 'none' }}
      >
        {matchingApplications.map((application) => {
          const studentName = application.student?.fullName || 'Scholarship Recipient';
          const collegeName = application.collegeName || 'Institution';
          const courseName = application.courseName || 'Degree Program';
          const year = application.academicYear || 'Not recorded';
          const reference = documentReference(application);
          const issueDate = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

          return (
            <React.Fragment key={application.id}>
              <div
                ref={(node) => {
                  if (node) documentNodes.current.set(`${application.id}:award`, node);
                  else documentNodes.current.delete(`${application.id}:award`);
                }}
                style={{ ...pageStyle, width: 794, height: 1123, padding: 58, border: '12px solid #172033' }}
              >
                <header style={{ borderBottom: '3px solid #172033', paddingBottom: 22, textAlign: 'center' }}>
                  <p style={{ margin: 0, color: '#a66b00', fontSize: 13, fontWeight: 700, letterSpacing: 3 }}>UDAAN HIGHER EDUCATION SCHOLARSHIP</p>
                  <h1 style={{ margin: '14px 0 4px', fontSize: 29, letterSpacing: 1 }}>HUMANE TOUCH TRUST</h1>
                  <p style={{ margin: 0, color: '#526071', fontSize: 13 }}>OFFICIAL SCHOLARSHIP AWARD LETTER</p>
                </header>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, fontSize: 13 }}>
                  <strong>Ref: {reference}</strong><span>{issueDate}</span>
                </div>
                <div style={{ marginTop: 40, fontSize: 16, lineHeight: 1.7 }}>
                  <p>To,</p>
                  <p style={{ margin: '4px 0', fontWeight: 700 }}>{collegeName}</p>
                  <p style={{ marginTop: 28 }}>Dear {studentName},</p>
                  <p>
                    Humane Touch Trust is pleased to confirm your approval for a scholarship under the Udaan Higher Education Scholarship Program.
                  </p>
                  <p>The award details are recorded below:</p>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 24, fontSize: 14 }}>
                  <tbody>
                    {[
                      ['Student', studentName],
                      ['Course and year', `${courseName} • ${application.currentYearOfStudy || 'Not recorded'}`],
                      ['Academic cycle', year],
                      ['Sanctioned amount', `₹${Number(application.sanctionedAmount || 0).toLocaleString('en-IN')}`],
                      ['Payee', application.chequeInFavourOf || collegeName],
                      ['Cheque / reference', application.chequeNumber || 'Pending Admin Entry'],
                    ].map(([label, value]) => (
                      <tr key={label}>
                        <th style={{ width: '38%', padding: 13, border: '1px solid #cbd5e1', background: '#f8fafc', textAlign: 'left' }}>{label}</th>
                        <td style={{ padding: 13, border: '1px solid #cbd5e1' }}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p style={{ marginTop: 32, fontSize: 14, lineHeight: 1.7 }}>
                  This scholarship is intended exclusively toward the recipient’s higher-education tuition fees. We congratulate you and wish you continued success.
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 105, fontSize: 13 }}>
                  <div><strong>Tazaiyun Oomer</strong><br />Secretary / Authorized Signatory<br />Humane Touch Trust</div>
                  <div style={{ textAlign: 'right' }}><strong>Humane Touch Trust</strong><br />Scholarship Administration</div>
                </div>
              </div>

              <div
                ref={(node) => {
                  if (node) documentNodes.current.set(`${application.id}:certificate`, node);
                  else documentNodes.current.delete(`${application.id}:certificate`);
                }}
                style={{
                  ...pageStyle,
                  width: 1123,
                  height: 794,
                  padding: 44,
                  border: '14px solid #b88628',
                  background: '#fbf7eb',
                  textAlign: 'center',
                }}
              >
                <div style={{ height: '100%', border: '2px solid #d5b66b', padding: '56px 44px', boxSizing: 'border-box' }}>
                  <p style={{ margin: 0, color: '#8a641c', fontSize: 14, fontWeight: 700, letterSpacing: 4 }}>HUMANE TOUCH TRUST • ESTD. 1999</p>
                  <h1 style={{ margin: '38px 0 12px', color: '#152039', fontFamily: 'Georgia, serif', fontSize: 38 }}>Certificate of Accomplishment</h1>
                  <p style={{ margin: 0, color: '#8a641c', fontSize: 16, fontWeight: 700, letterSpacing: 3 }}>UDAAN SCHOLARSHIP • {year}</p>
                  <p style={{ margin: '36px 0 12px', color: '#526071', fontFamily: 'Georgia, serif', fontSize: 17, fontStyle: 'italic' }}>This certificate is conferred upon</p>
                  <h2 style={{ display: 'inline-block', margin: 0, padding: '0 34px 10px', borderBottom: '2px solid #b88628', color: '#152039', fontFamily: 'Georgia, serif', fontSize: 34, textTransform: 'uppercase' }}>{studentName}</h2>
                  <p style={{ margin: '24px 0 6px', color: '#24344b', fontSize: 19, fontWeight: 700 }}>{courseName} • {application.currentYearOfStudy || 'Student'}</p>
                  <p style={{ margin: 0, color: '#526071', fontSize: 15 }}>{collegeName}</p>
                  <p style={{ margin: '24px auto 0', maxWidth: 850, color: '#38465a', fontFamily: 'Georgia, serif', fontSize: 14, lineHeight: 1.6 }}>
                    In recognition of academic merit and dedication to higher learning, and having qualified for educational financial sponsorship.
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', marginTop: 44, color: '#24344b', fontSize: 12 }}>
                    <span style={{ textAlign: 'left' }}>REF: {reference}<br />Awarded: {issueDate}</span>
                    <span style={{ textAlign: 'right' }}><strong style={{ fontFamily: 'Georgia, serif', fontSize: 17, fontStyle: 'italic' }}>Tazaiyun Oomer</strong><br />Secretary • Board of Trustees</span>
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </section>
  );
}
