'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import PendingDeletionsAdminPanel from '@/components/admin/PendingDeletionsAdminPanel';
import CertificateModal from '@/components/documents/CertificateModal';
import AwardLetterModal from '@/components/documents/AwardLetterModal';
import EditApplicationModal from '@/components/admin/EditApplicationModal';
import ApprovedDocumentsExport from '@/components/admin/ApprovedDocumentsExport';
import { getDesignation } from '@/lib/designations';

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<'applications' | 'users' | 'deletions' | 'academic-years' | 'approved-documents'>('applications');
  const [applications, setApplications] = useState<any[]>([]);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [blockedStudents, setBlockedStudents] = useState<any[]>([]);
  const [academicYearRecords, setAcademicYearRecords] = useState<{ id: string; year: string; isActive: boolean }[]>([]);
  const [academicYearStart, setAcademicYearStart] = useState('');
  const [academicYearSaving, setAcademicYearSaving] = useState(false);
  const [academicYearError, setAcademicYearError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState('');
  const [selectedApplicationType, setSelectedApplicationType] = useState('');
  const [applicationSearch, setApplicationSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

  // Modals state
  const [infoModalApp, setInfoModalApp] = useState<any | null>(null);
  const [editModalApp, setEditModalApp] = useState<any | null>(null);
  const [certificateModalApp, setCertificateModalApp] = useState<any | null>(null);
  const [awardLetterModalApp, setAwardLetterModalApp] = useState<any | null>(null);

  // Cheque & Password Reset Modals
  const [chequeModalApp, setChequeModalApp] = useState<any | null>(null);
  const [chequeNumberInput, setChequeNumberInput] = useState('');
  const [chequePayeeInput, setChequePayeeInput] = useState('');
  const [sanctionedAmountInput, setSanctionedAmountInput] = useState('');

  const [passwordResetUser, setPasswordResetUser] = useState<any | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/actions');
      const data = await res.json();
      if (res.ok && data.success) {
        setApplications(data.applications || []);
        setVolunteers(data.volunteers || []);
        setUsers(data.users || []);
        setBlockedStudents(data.blockedStudents || []);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAcademicYears = async () => {
    try {
      const res = await fetch('/api/admin/academic-years');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load academic years.');
      const years = data.years || [];
      setAcademicYearRecords(years);
      const activeYear = years.find((year: { isActive: boolean }) => year.isActive)?.year;
      if (activeYear) setAcademicYearStart(String(Number(activeYear.slice(0, 4)) + 1));
    } catch (error) {
      setAcademicYearError(error instanceof Error ? error.message : 'Could not load academic years.');
    }
  };

  const updateAcademicYear = async (payload: { action: string; startYear?: number; year?: string }) => {
    setAcademicYearSaving(true);
    setAcademicYearError(null);
    try {
      const res = await fetch('/api/admin/academic-years', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update academic year.');
      await fetchAcademicYears();
      setAcademicYearError(null);
    } catch (error) {
      setAcademicYearError(error instanceof Error ? error.message : 'Could not update academic year.');
    } finally {
      setAcademicYearSaving(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
    fetchAcademicYears();
  }, []);

  const academicYears = [...new Set(applications.map((app) => app.academicYear).filter(Boolean))].sort().reverse();
  const unassignedCount = applications.filter((app) => !app.assignedVolunteerId).length;
  const verificationCount = applications.filter((app) => app.status === 'DOC_VERIFICATION').length;
  const laterStageCount = applications.filter((app) =>
    ['TRUSTEE_INTERVIEW', 'ADMIN_FINALIZATION', 'APPROVED', 'REJECTED'].includes(app.status)
  ).length;
  const workloadByVolunteer = new Map<string, {
    id: string;
    fullName: string;
    applicationCount: number;
    isActive: boolean;
  }>();
  volunteers.forEach((volunteer) => {
    workloadByVolunteer.set(volunteer.id, {
      id: volunteer.id,
      fullName: volunteer.fullName,
      applicationCount: 0,
      isActive: true,
    });
  });
  applications.forEach((app) => {
    if (!app.assignedVolunteerId) return;
    const workload = workloadByVolunteer.get(app.assignedVolunteerId);
    if (workload) {
      workload.applicationCount += 1;
    } else {
      workloadByVolunteer.set(app.assignedVolunteerId, {
        id: app.assignedVolunteerId,
        fullName: app.assignedVolunteer?.fullName || 'Inactive volunteer',
        applicationCount: 1,
        isActive: false,
      });
    }
  });
  const volunteerWorkload = Array.from(workloadByVolunteer.values()).sort((a, b) =>
    a.fullName.localeCompare(b.fullName)
  );
  const maxVolunteerWorkload = Math.max(1, ...volunteerWorkload.map((volunteer) => volunteer.applicationCount));
  const visibleApplications = applications.filter((app) => {
    const matchesYear = !selectedAcademicYear || (selectedAcademicYear === '__unassigned__' ? !app.academicYear : app.academicYear === selectedAcademicYear);
    const matchesType = !selectedApplicationType || (selectedApplicationType === '__unassigned__' ? !app.applicationType : app.applicationType === selectedApplicationType);
    const search = applicationSearch.trim().toLowerCase();
    const matchesSearch = !search || [app.referenceNumber, app.student?.fullName, app.student?.phone, app.courseName, app.collegeName]
      .some((value) => String(value || '').toLowerCase().includes(search));
    const matchesStatus = !selectedStatus || app.status === selectedStatus;
    return matchesYear && matchesType && matchesSearch && matchesStatus;
  });

  const downloadApplicationsCsv = () => {
    const columns: { label: string; value: (app: any) => unknown }[] = [
      { label: 'Reference ID', value: (app) => app.referenceNumber },
      { label: 'Academic Year', value: (app) => app.academicYear },
      { label: 'Application Type', value: (app) => app.applicationType },
      { label: 'Sponsor', value: (app) => app.sponsor },
      { label: 'Student Name', value: (app) => app.student?.fullName || app.studentName },
      { label: 'Phone', value: (app) => app.student?.phone || app.studentPhone },
      { label: 'Email', value: (app) => app.student?.email },
      { label: 'Course', value: (app) => app.courseName },
      { label: 'College', value: (app) => app.collegeName },
      { label: 'Current Study Year', value: (app) => app.currentYearOfStudy },
      { label: 'Previous Score (%)', value: (app) => app.previousScoreMarks },
      { label: 'Parent / Guardian', value: (app) => app.parentName },
      { label: 'SSLC Marks Card Link', value: (app) => app.sslcMarksCardUrl },
      { label: 'PUC Marks Card Link', value: (app) => app.pucMarksCardUrl },
      { label: 'Previous Marks Card Link', value: (app) => app.marksCardUrl },
      { label: 'Income Certificate Link', value: (app) => app.incomeCertUrl },
      { label: 'Fee Demand Note Link', value: (app) => app.feeDemandUrl },
      { label: 'Student ID Proof Link', value: (app) => app.idProofUrl },
      { label: 'Household Category', value: (app) => app.householdCategory },
      { label: 'Family Annual Income', value: (app) => app.familyAnnualIncome },
      { label: 'Application Status', value: (app) => app.status },
      { label: 'Cheque Payee', value: (app) => app.chequeInFavourOf },
      { label: 'Cheque Number', value: (app) => app.chequeNumber },
      { label: 'Annual Tuition Fee', value: (app) => app.annualTuitionFee },
      { label: 'Sanctioned Grant', value: (app) => app.sanctionedAmount },
      { label: 'Assigned Volunteer', value: (app) => app.assignedVolunteer?.fullName },
      { label: 'Submitted At', value: (app) => app.createdAt ? new Date(app.createdAt).toISOString() : '' },
    ];
    const escapeCell = (value: unknown) => {
      let text = String(value ?? '').replace(/[\r\n]+/g, ' ');
      if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const csv = [
      columns.map((column) => escapeCell(column.label)).join(','),
      ...visibleApplications.map((app) => columns.map((column) => escapeCell(column.value(app))).join(',')),
    ].join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `applications-${(selectedAcademicYear || 'all-years').replace(/[^a-zA-Z0-9-]/g, '')}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleAssignVolunteer = async (applicationId: string, volunteerId: string) => {
    const application = applications.find((item) => item.id === applicationId);
    const selectedVolunteer = volunteers.find((item) => item.id === volunteerId);
    const currentVolunteer = application?.assignedVolunteer?.fullName || 'the current volunteer';
    const actionText = application?.assignedVolunteerId ? 'Reassign' : 'Assign';
    if (
      application?.assignedVolunteerId &&
      application.assignedVolunteerId !== volunteerId &&
      !window.confirm(`Reassign ${application.referenceNumber || 'this application'} from ${currentVolunteer} to ${selectedVolunteer?.fullName || 'this volunteer'}?`)
    ) {
      return;
    }

    try {
      const res = await fetch('/api/admin/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, volunteerId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (application?.assignedVolunteerId) {
          alert(`${application.referenceNumber || 'Application'} reassigned to ${selectedVolunteer?.fullName || 'the selected volunteer'}.`);
        } else {
          alert(`${actionText}ed successfully`);
        }
        await fetchAdminData();
      } else {
        alert(data.error || 'Failed to assign volunteer');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred');
    }
  };

  const finalizeApplication = async (applicationId: string, decision: 'APPROVED' | 'REJECTED') => {
    const res = await fetch('/api/admin/actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'FINALIZE_APPLICATION', applicationId, decision }) });
    const data = await res.json();
    if (res.ok && data.success) fetchAdminData();
    else alert(data.error || 'Could not finalize application.');
  };

  const approveStaffRegistration = async (userId: string) => {
    setApprovingUserId(userId);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'APPROVE_STAFF_REGISTRATION', targetUserId: userId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not approve account.');
      await fetchAdminData();
      alert(data.message);
    } catch (err: any) {
      alert(err.message || 'Could not approve account.');
    } finally {
      setApprovingUserId(null);
    }
  };

  const handleSaveCheque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chequeModalApp) return;
    if (!sanctionedAmountInput || !Number.isFinite(Number(sanctionedAmountInput)) || Number(sanctionedAmountInput) <= 0) {
      alert('Enter a positive sanctioned amount.');
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_CHEQUE',
          applicationId: chequeModalApp.id,
          chequeNumber: chequeNumberInput,
          chequeInFavourOf: chequePayeeInput,
          sanctionedAmount: Number(sanctionedAmountInput),
          status: 'APPROVED',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert('Cheque & Disbursal details saved successfully!');
        setChequeModalApp(null);
        fetchAdminData();
      } else {
        alert(data.error || 'Failed to save cheque details');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred');
    } finally {
      setActionLoading(false);
    }
  };

  const updateApplicationSponsor = async (applicationId: string, sponsor: string) => {
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_SPONSOR', applicationId, sponsor: sponsor || null }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not update sponsor.');
      await fetchAdminData();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not update sponsor.');
    }
  };

  const setStudentBlocked = async (app: any) => {
    const existing = blockedStudents.find((item) => item.aadhaarNumber === app.aadhaarNumber);
    if (existing) {
      if (!window.confirm(`Unblock ${app.student?.fullName || 'this student'}?`)) return;
    }
    const reason = existing ? '' : window.prompt(`Reason for blocking ${app.student?.fullName || 'this student'}:`);
    if (!existing && !reason?.trim()) return;

    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(existing
          ? { action: 'UNBLOCK_STUDENT', aadhaarNumber: app.aadhaarNumber }
          : { action: 'BLOCK_STUDENT', applicationId: app.id, reason }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not update blocked-student status.');
      await fetchAdminData();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not update blocked-student status.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordResetUser || !newPasswordInput.trim()) return;

    setActionLoading(true);
    try {
      const res = await fetch('/api/admin/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESET_PASSWORD',
          targetUserId: passwordResetUser.id,
          newPassword: newPasswordInput.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(`Password for ${passwordResetUser.fullName} updated successfully.`);
        setPasswordResetUser(null);
        setNewPasswordInput('');
      } else {
        alert(data.error || 'Failed to reset password');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Top Header */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-6 rounded-3xl shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-md">
            Executive Control Center
          </span>
          <h1 className="text-2xl font-black mt-2">Admin Management Dashboard</h1>
          <p className="text-xs text-slate-300 mt-1">
            Supervise disbursements, edit student application dossiers, assign volunteers, and issue documents
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/historical-import"
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow transition"
          >
            📥 Import Historical Data
          </Link>
          <button
            onClick={fetchAdminData}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('applications')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
            activeTab === 'applications' ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          📄 Applications & Documents ({applications.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
            activeTab === 'users' ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          👥 User Directory & Approvals ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('deletions')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
            activeTab === 'deletions' ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          🗑️ Pending Deletions
        </button>
        <button
          onClick={() => setActiveTab('academic-years')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
            activeTab === 'academic-years' ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          📅 Academic Years
        </button>
        <button
          onClick={() => setActiveTab('approved-documents')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer ${
            activeTab === 'approved-documents' ? 'bg-amber-500 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          🏅 Approved Documents
        </button>
      </div>

      {/* Applications & Documents List */}
      {activeTab === 'applications' && (
        <div className="space-y-5">
        <section aria-label="Application statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total applications', value: applications.length, tone: 'text-slate-900' },
            { label: 'Awaiting assignment', value: unassignedCount, tone: 'text-amber-800' },
            { label: 'In volunteer verification', value: verificationCount, tone: 'text-blue-800' },
            { label: 'Past volunteer stage', value: laterStageCount, tone: 'text-emerald-800' },
            { label: 'Blocked-student alerts', value: applications.filter((app) => blockedStudents.some((item) => item.aadhaarNumber === app.aadhaarNumber)).length, tone: 'text-rose-800' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-2xl font-black ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </section>

        <section aria-label="Volunteer application workload" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-black text-slate-900">Volunteer workload</h3>
              <p className="text-[11px] text-slate-500 mt-1">Current applications assigned to each active volunteer</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{volunteers.length} active volunteers</span>
          </div>
          {volunteerWorkload.length === 0 ? (
            <p className="text-xs text-slate-500">No active volunteers.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
              {volunteerWorkload.map((volunteer) => (
                <div key={volunteer.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">
                      {volunteer.fullName}{!volunteer.isActive && <span className="ml-1 text-[10px] text-slate-400">(inactive)</span>}
                    </span>
                    <span className="font-black text-slate-900">{volunteer.applicationCount}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${(volunteer.applicationCount / maxVolunteerWorkload) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-black text-slate-900">Scholarship Applications, Editing & Disbursals</h3>
              <p className="text-xs text-slate-500 mt-1">Showing {visibleApplications.length} of {applications.length} applications</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={downloadApplicationsCsv}
                disabled={loading || visibleApplications.length === 0}
                className="p-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold disabled:cursor-not-allowed"
                title="Download the filtered applications as a CSV for admin use"
              >
                Download CSV
              </button>
              <select aria-label="Filter by academic year" value={selectedAcademicYear} onChange={(e) => setSelectedAcademicYear(e.target.value)} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold">
                <option value="">All academic years</option>
                {academicYears.map((year) => <option key={year} value={year}>{year}</option>)}
                {applications.some((app) => !app.academicYear) && <option value="__unassigned__">Year not assigned</option>}
              </select>
              <select aria-label="Filter by application type" value={selectedApplicationType} onChange={(e) => setSelectedApplicationType(e.target.value)} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold">
                <option value="">All application types</option>
                <option value="FRESH">Fresh</option>
                <option value="RENEWAL">Renewal</option>
                {applications.some((app) => !app.applicationType) && <option value="__unassigned__">Type not recorded</option>}
              </select>
              <select aria-label="Filter by application status" value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)} className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold">
                <option value="">All statuses</option>
                {[...new Set(applications.map((app) => app.status))].sort().map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
              </select>
              <input aria-label="Search applications" value={applicationSearch} onChange={(e) => setApplicationSearch(e.target.value)} placeholder="Search name, ref, college" className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs" />
            </div>
          </div>
          {loading ? (
            <p className="text-xs text-slate-400 py-8 text-center">Loading applications...</p>
          ) : visibleApplications.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No applications found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold">
                  <tr>
                    <th className="py-3 px-3">Ref ID</th>
                    <th className="py-3 px-3">Year</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Course & College</th>
                    <th className="py-3 px-3">Sponsor / Alert</th>
                    <th className="py-3 px-3">Volunteer</th>
                    <th className="py-3 px-3">Cheque Details</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleApplications.map((app) => {
                    const isApproved = app.status === 'APPROVED';
                    const blockedStudent = blockedStudents.find((item) => item.aadhaarNumber === app.aadhaarNumber);

                    return (
                      <tr key={app.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 px-3 font-mono font-bold text-amber-800">{app.referenceNumber || 'N/A'}</td>
                        <td className="py-3 px-3 font-semibold text-slate-600">{app.academicYear || 'Unassigned'}</td>
                        <td className="py-3 px-3 font-semibold text-slate-600">{app.applicationType || 'Not recorded'}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{app.student?.fullName}</div>
                          <div className="text-[11px] text-slate-400">{app.student?.phone}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-800">{app.courseName}</div>
                          <div className="text-[11px] text-slate-400">{app.collegeName}</div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            aria-label={`Sponsor for ${app.referenceNumber || app.student?.fullName}`}
                            value={app.sponsor || ''}
                            onChange={(event) => void updateApplicationSponsor(app.id, event.target.value)}
                            className="mb-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-xs font-semibold"
                          >
                            <option value="">Mark sponsor</option>
                            <option value="Rotary">Rotary</option>
                            <option value="RISE">RISE</option>
                            <option value="Humane Touch">Humane Touch</option>
                          </select>
                          {blockedStudent && (
                            <p role="alert" title={blockedStudent.reason} className="text-[10px] font-bold text-rose-700">
                              Blocked student: {blockedStudent.reason}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={app.assignedVolunteerId || ''}
                            disabled={!['SUBMITTED', 'DOC_VERIFICATION'].includes(app.status)}
                            onChange={(e) => handleAssignVolunteer(app.id, e.target.value)}
                            className="p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold disabled:opacity-70"
                          >
                            <option value="" disabled>{app.assignedVolunteerId ? 'Select volunteer' : 'Unassigned'}</option>
                            {volunteers.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.fullName} ({applications.filter((item) => item.assignedVolunteerId === v.id).length})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          {app.chequeNumber ? (
                            <div>
                              <div className="font-mono font-bold text-emerald-700">#{app.chequeNumber}</div>
                              <div className="text-[11px] text-slate-500">₹{app.sanctionedAmount?.toLocaleString('en-IN')}</div>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Pending Entry</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 font-bold rounded text-[10px] border ${
                            isApproved ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}>
                            {app.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex justify-end items-center gap-1.5 flex-wrap">
                            {/* Info */}
                            <button
                              onClick={() => setInfoModalApp(app)}
                              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg text-[11px] shadow-sm transition cursor-pointer"
                            >
                              ℹ️ Info
                            </button>

                            {/* ✏️ EDIT APPLICATION BUTTON */}
                            <button
                              onClick={() => setEditModalApp(app)}
                              className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-lg text-[11px] shadow-sm transition cursor-pointer flex items-center gap-1"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              onClick={() => void setStudentBlocked(app)}
                              disabled={!app.aadhaarNumber}
                              className={`px-2.5 py-1.5 font-bold rounded-lg text-[11px] border transition cursor-pointer disabled:opacity-50 ${blockedStudent ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}
                            >
                              {blockedStudent ? 'Unblock student' : 'Block student'}
                            </button>

                            {app.status === 'ADMIN_FINALIZATION' && <>
                              <button onClick={() => finalizeApplication(app.id, 'APPROVED')} className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px]">Finalize approval</button>
                              <button onClick={() => finalizeApplication(app.id, 'REJECTED')} className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg text-[11px]">Finalize rejection</button>
                            </>}

                            {/* Cheque Disbursal */}
                            <button
                              onClick={() => {
                                setChequeModalApp(app);
                                setChequeNumberInput(app.chequeNumber || '');
                                setChequePayeeInput(app.chequeInFavourOf || app.collegeName || '');
                                setSanctionedAmountInput(String(app.sanctionedAmount || ''));
                              }}
                              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg text-[11px] border border-slate-300 transition cursor-pointer"
                            >
                              💳 Cheque
                            </button>

                            {/* GATED DOCUMENTS: Accessible after Trustee Approval */}
                            {isApproved ? (
                              <>
                                <button
                                  onClick={() => setCertificateModalApp(app)}
                                  className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold rounded-lg text-[11px] transition cursor-pointer"
                                >
                                  🎓 Certificate
                                </button>
                                <button
                                  onClick={() => setAwardLetterModalApp(app)}
                                  className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold rounded-lg text-[11px] transition cursor-pointer"
                                >
                                  📜 Award Letter
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic px-1">
                                (Awaiting Trustee Approval)
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </div>
      )}

      {/* Users Directory */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
          <h3 className="text-base font-black text-slate-900 mb-1">Accounts & Staff Registration Requests</h3>
          <p className="text-xs text-slate-500 mb-4">Volunteer and trustee accounts remain locked until an admin approves them.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold">
                <tr>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Phone Number</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Account status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{u.fullName}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">{u.phone}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-800 font-bold rounded-lg text-[10px]">
                        {getDesignation(u.fullName, u.role, u.phone)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {!u.isActive && (u.role === 'VOLUNTEER' || u.role === 'TRUSTEE') ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-800">Pending approval</span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-800">Active</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {!u.isActive && (u.role === 'VOLUNTEER' || u.role === 'TRUSTEE') && <button onClick={() => approveStaffRegistration(u.id)} disabled={approvingUserId === u.id} className="mr-2 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50">{approvingUserId === u.id ? 'Approving...' : 'Approve account'}</button>}
                      <button
                        onClick={() => {
                          setPasswordResetUser(u);
                          setNewPasswordInput('');
                        }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-[11px] border border-slate-300 transition cursor-pointer"
                      >
                        🔑 Reset Password
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pending Deletions */}
      {activeTab === 'deletions' && <PendingDeletionsAdminPanel />}

      {activeTab === 'approved-documents' && <ApprovedDocumentsExport applications={applications} />}

      {activeTab === 'academic-years' && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div>
            <h2 className="text-base font-black text-slate-900">Academic year management</h2>
            <p className="mt-1 text-xs text-slate-500">
              Creating the next cycle activates it immediately. New applications and reference numbers use the active year; existing documents keep their application year.
            </p>
          </div>

          {academicYearError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800">
              {academicYearError}
            </p>
          )}

          <form
            className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              void updateAcademicYear({ action: 'CREATE_AND_ACTIVATE', startYear: Number(academicYearStart) });
            }}
          >
            <div className="flex-1">
              <label htmlFor="academic-year-start" className="mb-1 block text-xs font-bold text-slate-700">Next cycle start year</label>
              <input
                id="academic-year-start"
                type="number"
                min="2000"
                max="2098"
                required
                value={academicYearStart}
                onChange={(event) => setAcademicYearStart(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold"
                placeholder="2028"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                The cycle will be {academicYearStart ? `${academicYearStart}-${Number(academicYearStart) + 1}` : 'YYYY-YYYY'}.
              </p>
            </div>
            <button
              type="submit"
              disabled={academicYearSaving || !academicYearStart}
              className="rounded-xl bg-amber-500 px-5 py-3 text-xs font-black text-slate-950 hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {academicYearSaving ? 'Saving...' : 'Create and activate'}
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {academicYearRecords.map((record) => (
              <div key={record.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-slate-900">{record.year}</p>
                  <p className="text-[11px] text-slate-500">{record.isActive ? 'Active application cycle' : 'Inactive historical cycle'}</p>
                </div>
                {record.isActive ? (
                  <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-black text-emerald-800">ACTIVE</span>
                ) : (
                  <button
                    type="button"
                    disabled={academicYearSaving}
                    onClick={() => void updateAcademicYear({ action: 'ACTIVATE', year: record.year })}
                    className="w-fit rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Activate cycle
                  </button>
                )}
              </div>
            ))}
            {academicYearRecords.length === 0 && <p className="p-4 text-xs text-slate-500">No academic years are configured.</p>}
          </div>
        </section>
      )}

      {/* 1. EDIT APPLICATION MODAL */}
      {editModalApp && (
        <EditApplicationModal
          app={editModalApp}
          onClose={() => setEditModalApp(null)}
          onSuccess={() => fetchAdminData()}
        />
      )}

      {/* 2. DOSSIER MODAL */}
      {infoModalApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">{infoModalApp.student?.fullName} - Dossier</h3>
                <p className="text-xs font-mono font-bold text-amber-700">{infoModalApp.referenceNumber}</p>
              </div>
              <button onClick={() => setInfoModalApp(null)} className="w-8 h-8 rounded-full bg-slate-100 font-bold cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Phone:</strong> {infoModalApp.student?.phone}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Course:</strong> {infoModalApp.courseName}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>College:</strong> {infoModalApp.collegeName}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Year:</strong> {infoModalApp.currentYearOfStudy}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Score:</strong> {infoModalApp.previousScoreMarks}%</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Annual Income:</strong> ₹{infoModalApp.familyAnnualIncome?.toLocaleString('en-IN')}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Tuition Fee:</strong> ₹{infoModalApp.annualTuitionFee?.toLocaleString('en-IN')}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Status:</strong> {infoModalApp.status}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Parent / Guardian:</strong> {infoModalApp.parentName || '—'}</div>
              <div className="bg-slate-50 p-3 rounded-xl"><strong>Aadhaar:</strong> {infoModalApp.aadhaarNumber ? `•••• •••• ${infoModalApp.aadhaarNumber.slice(-4)}` : '—'}</div>
            </div>

            {infoModalApp.residentialAddress && (
              <div className="text-xs bg-slate-50 p-3 rounded-xl">
                <strong>Residential Address:</strong> {infoModalApp.residentialAddress}
              </div>
            )}

            {infoModalApp.personalStatement && (
              <div className="text-xs bg-slate-50 p-3 rounded-xl">
                <strong>Personal Statement:</strong> {infoModalApp.personalStatement}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="mb-3 text-xs font-black uppercase tracking-wider text-slate-700">Cloudinary documents</h4>
              <div className="flex flex-wrap gap-2">
                {([['SSLC marks card', infoModalApp.sslcMarksCardUrl], ['PUC marks card', infoModalApp.pucMarksCardUrl], ['Previous marks card', infoModalApp.marksCardUrl], ['Income certificate', infoModalApp.incomeCertUrl], ['Fee demand note', infoModalApp.feeDemandUrl], ['Student ID proof', infoModalApp.idProofUrl]] as [string, string | null][]).filter(([, url]) => !!url).map(([label, url]) => <a key={label} href={url!} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50">{label} ↗</a>)}
                {!infoModalApp.idProofUrl && !infoModalApp.marksCardUrl && <span className="text-xs text-slate-500">No documents were saved on this application.</span>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  setEditModalApp(infoModalApp);
                  setInfoModalApp(null);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs cursor-pointer"
              >
                ✏️ Edit Details
              </button>
              <button
                onClick={() => setInfoModalApp(null)}
                className="px-4 py-2 bg-slate-100 font-bold rounded-xl text-slate-700 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. CHEQUE MODAL */}
      {chequeModalApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Record Cheque & Sanction</h3>
              <button onClick={() => setChequeModalApp(null)} className="w-8 h-8 rounded-full bg-slate-100 font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveCheque} className="space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-xl font-semibold text-slate-800">
                {chequeModalApp.student?.fullName} ({chequeModalApp.referenceNumber})
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cheque Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 408219"
                  value={chequeNumberInput}
                  onChange={(e) => setChequeNumberInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cheque In Favour Of *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. M.S. Ramaiah Institute of Technology"
                  value={chequePayeeInput}
                  onChange={(e) => setChequePayeeInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Sanctioned Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="e.g. 25000"
                  value={sanctionedAmountInput}
                  onChange={(e) => setSanctionedAmountInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChequeModalApp(null)}
                  className="px-4 py-2 bg-slate-100 font-bold rounded-xl text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl shadow transition cursor-pointer"
                >
                  {actionLoading ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. PASSWORD RESET MODAL */}
      {passwordResetUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">Admin Password Override</h3>
              <button onClick={() => setPasswordResetUser(null)} className="w-8 h-8 rounded-full bg-slate-100 font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900">
                Resetting password for <strong>{passwordResetUser.fullName}</strong> ({passwordResetUser.phone})
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Set New Password *</label>
                <input
                  type="text"
                  required
                  placeholder="Enter new password (min 6 characters)"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordResetUser(null)}
                  className="px-4 py-2 bg-slate-100 font-bold rounded-xl text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow transition cursor-pointer"
                >
                  {actionLoading ? 'Updating...' : 'Set Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. DOCUMENT MODALS */}
      {certificateModalApp && (
        <CertificateModal
          app={certificateModalApp}
          onClose={() => setCertificateModalApp(null)}
        />
      )}

      {awardLetterModalApp && (
        <AwardLetterModal
          app={awardLetterModalApp}
          onClose={() => setAwardLetterModalApp(null)}
        />
      )}

    </div>
  );
}
