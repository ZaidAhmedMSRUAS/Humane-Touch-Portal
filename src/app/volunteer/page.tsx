'use client';
import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import RequestStudentDeletionModal from '@/components/RequestStudentDeletionModal';
import VolunteerDeletionTracker from '@/components/volunteer/VolunteerDeletionTracker';
import VolunteerVerificationModal from '@/components/volunteer/VolunteerVerificationModal';
import StaffProfileSection from '@/components/StaffProfileSection';
import { getDesignation } from '@/lib/designations';

export default function VolunteerDashboardPage() {
  const { data: session } = useSession();
  const [applications, setApplications] = useState<any[]>([]);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [forwardTargets, setForwardTargets] = useState<Record<string, string>>({});
  const [forwardingApplicationId, setForwardingApplicationId] = useState<string | null>(null);

  // Modals state
  const [selectedAppForVerification, setSelectedAppForVerification] = useState<any | null>(null);
  const [selectedStudentForDeletion, setSelectedStudentForDeletion] = useState<any | null>(null);
  const isHeadCoordinator =
    getDesignation(session?.user || {}) === 'Head Volunteer Coordinator';
  const currentUserId = (session?.user as any)?.id;

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/volunteer/applications');
      const data = await res.json();
      if (res.ok) {
        setApplications(data.applications || []);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    if (!isHeadCoordinator) return;
    fetch('/api/admin/volunteers')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load active volunteers.');
        setVolunteers(Array.isArray(data) ? data : []);
      })
      .catch((error) => {
        console.error('Error fetching volunteers for forwarding:', error);
        alert(error.message || 'Could not load active volunteers.');
      });
  }, [isHeadCoordinator]);

  const forwardApplication = async (app: any) => {
    const volunteerId = forwardTargets[app.id];
    const target = volunteers.find((volunteer) => volunteer.id === volunteerId);
    if (!target) {
      alert('Select an active volunteer first.');
      return;
    }
    if (!window.confirm(`Forward ${app.referenceNumber || 'this application'} to ${target.fullName}? It will be removed from your assigned list.`)) {
      return;
    }

    setForwardingApplicationId(app.id);
    try {
      const res = await fetch('/api/admin/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: app.id, volunteerId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not forward application.');
      setForwardTargets((current) => {
        const updated = { ...current };
        delete updated[app.id];
        return updated;
      });
      await fetchApplications();
    } catch (error: any) {
      alert(error.message || 'Could not forward application.');
    } finally {
      setForwardingApplicationId(null);
    }
  };

  const pendingVerificationCount = applications.filter((app) => app.status === 'DOC_VERIFICATION').length;
  const verifiedCount = applications.filter((app) => Boolean(app.verificationReport)).length;
  const pendingPayeeCount = applications.filter((app) => !app.chequeInFavourOf).length;

  const visibleApplications = applications.filter((app) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return [
      app.referenceNumber,
      app.academicYear,
      app.student?.fullName || app.studentName,
      app.student?.phone || app.studentPhone,
      app.student?.email,
      app.courseName,
      app.collegeName,
      app.chequeInFavourOf,
      app.status,
    ].some((value) => String(value || '').toLowerCase().includes(query));
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-6 rounded-3xl shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-md">
            Volunteer Verification & Field Portal
          </span>
          <h1 className="text-2xl font-black mt-2">Allotted Student Dossiers & Verification</h1>
          <p className="text-xs text-slate-300 mt-1">
            Conduct document scrutiny, record the official "Cheque In Favour Of" payee, or forward deletion requests
          </p>
        </div>
        <button
          onClick={fetchApplications}
          className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow transition cursor-pointer"
        >
          🔄 Refresh
        </button>
      </div>

      <StaffProfileSection />

      <section aria-label="Your application statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Assigned to you', value: applications.length, tone: 'text-slate-900' },
          { label: 'Awaiting verification', value: pendingVerificationCount, tone: 'text-amber-800' },
          { label: 'Verification reports', value: verifiedCount, tone: 'text-emerald-800' },
          { label: 'Payee details pending', value: pendingPayeeCount, tone: 'text-blue-800' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className={`mt-1 text-2xl font-black ${stat.tone}`}>{stat.value}</p>
          </div>
        ))}
      </section>

      {/* Applications List Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-black text-slate-900">Allotted Student Applications</h2>
            <p className="text-xs text-slate-500 mt-1">Showing {visibleApplications.length} of {applications.length} assigned applications</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="search"
              aria-label="Search assigned student applications"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, phone, ref, course..."
              className="min-w-64 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-300"
            />
          </div>
        </div>
        
        {loading ? (
          <p className="text-xs text-slate-400 py-8 text-center">Loading assigned applications...</p>
        ) : applications.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-xs font-bold text-slate-500">No student applications allotted to you at the moment.</p>
          </div>
        ) : visibleApplications.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <p className="text-xs font-bold text-slate-500">No assigned applications match “{searchQuery}”.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold">
                <tr>
                  <th className="py-3 px-3">Ref ID</th>
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Course & College</th>
                  <th className="py-3 px-3">Cheque Payee (In Favour Of)</th>
                  <th className="py-3 px-3">Verification Status</th>
                  {isHeadCoordinator && <th className="py-3 px-3">Forward to volunteer</th>}
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleApplications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-3 font-mono font-bold text-amber-800">
                      {app.referenceNumber || 'N/A'}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-900">{app.student?.fullName || app.studentName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{app.student?.phone || app.studentPhone}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-slate-800">{app.courseName}</div>
                      <div className="text-[11px] text-slate-400">{app.collegeName}</div>
                    </td>
                    <td className="py-3.5 px-3">
                      {app.chequeInFavourOf ? (
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {app.chequeInFavourOf}
                        </span>
                      ) : (
                        <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 italic">
                          Pending Payee Entry
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3">
                      {app.verificationReport ? (
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 font-bold rounded text-[10px] border border-emerald-200">
                          ✓ {app.verificationReport.status || 'Verified'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-bold rounded text-[10px]">
                          {app.status}
                        </span>
                      )}
                    </td>
                    {isHeadCoordinator && (
                      <td className="py-3.5 px-3">
                        <div className="flex min-w-56 gap-2">
                          <select
                            aria-label={`Select volunteer for ${app.referenceNumber || 'application'}`}
                            value={forwardTargets[app.id] || ''}
                            onChange={(event) => setForwardTargets((current) => ({ ...current, [app.id]: event.target.value }))}
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-[11px]"
                          >
                            <option value="">Select volunteer</option>
                            {volunteers.filter((volunteer) => volunteer.id !== currentUserId).map((volunteer) => (
                              <option key={volunteer.id} value={volunteer.id}>
                                {volunteer.fullName} ({volunteer._count?.assignedApplications ?? 0})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => forwardApplication(app)}
                            disabled={!forwardTargets[app.id] || forwardingApplicationId === app.id || !['SUBMITTED', 'DOC_VERIFICATION'].includes(app.status)}
                            className="rounded-lg bg-indigo-700 px-2 py-1 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {forwardingApplicationId === app.id ? 'Forwarding…' : 'Forward'}
                          </button>
                        </div>
                      </td>
                    )}
                    <td className="py-3.5 px-3 text-right space-x-1.5">
                      {/* 1. Verification & Cheque Payee Button */}
                      <button
                        onClick={() => setSelectedAppForVerification(app)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl transition text-[11px] shadow-sm cursor-pointer"
                      >
                        📋 Verify & Set Cheque Payee
                      </button>

                      {/* 2. Deletion Request Button */}
                      <button
                        onClick={() =>
                          setSelectedStudentForDeletion({
                            id: app.student?.id || app.studentId,
                            fullName: app.student?.fullName || app.studentName,
                            phone: app.student?.phone || app.studentPhone || '',
                          })
                        }
                        className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl border border-rose-200 transition text-[11px] cursor-pointer"
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Volunteer Deletion Tracker Panel */}
      <VolunteerDeletionTracker />

      {/* Verification & Cheque Payee Modal */}
      {selectedAppForVerification && (
        <VolunteerVerificationModal
          app={selectedAppForVerification}
          onClose={() => setSelectedAppForVerification(null)}
          onSuccess={() => fetchApplications()}
        />
      )}

      {/* Deletion Request Modal */}
      {selectedStudentForDeletion && (
        <RequestStudentDeletionModal
          student={selectedStudentForDeletion}
          onClose={() => setSelectedStudentForDeletion(null)}
          onSuccess={() => fetchApplications()}
        />
      )}

    </div>
  );
}
