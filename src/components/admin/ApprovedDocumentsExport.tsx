'use client';

import React, { useState } from 'react';
import CertificatePDF from '@/components/CertificatePDF';
import SanctionLetterPDF from '@/components/SanctionLetterPDF';

interface ApprovedApplication {
  id: string;
  status: string;
  academicYear?: string | null;
  student?: { fullName?: string | null } | null;
}

interface ApprovedDocumentsExportProps {
  applications: ApprovedApplication[];
}

export default function ApprovedDocumentsExport({ applications }: ApprovedDocumentsExportProps) {
  const [selectedYear, setSelectedYear] = useState('');
  const [downloading, setDownloading] = useState<'award' | 'certificate' | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        const element = document.getElementById(`bulk-${type}-${application.id}-page`);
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

      <div aria-hidden="true" style={{ position: 'fixed', left: 0, top: 0, transform: 'translateX(-110%)', zIndex: -1, pointerEvents: 'none' }}>
        {matchingApplications.map((application) => (
          <React.Fragment key={application.id}>
            <SanctionLetterPDF
              application={application}
              onClose={() => undefined}
              exportId={`bulk-award-${application.id}`}
            />
            <CertificatePDF
              application={application}
              onClose={() => undefined}
              exportId={`bulk-certificate-${application.id}`}
            />
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
