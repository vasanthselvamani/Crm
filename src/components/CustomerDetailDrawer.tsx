import { useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  Edit3,
  MessageSquare,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getCustomerTimeline } from '../shared/csv.ts';
import type { Activity, Appointment, Customer } from '../shared/types.ts';
import { FollowUpText, StatusIndicator } from './StatusText.tsx';

interface CustomerDetailDrawerProps {
  customer: Customer | null;
  activities: Activity[];
  appointments: Appointment[];
  todayIso: string;
  onClose: () => void;
  onEdit: (customer: Customer) => void;
  onOpenWhatsApp: (customer: Customer) => void;
  onOpenFeedback: (customer: Customer) => void;
  onOpenAppointment: (customer: Customer) => void;
  onUpdateAppointmentStatus: (appointmentId: string, status: string) => Promise<void>;
  onDeleteOrArchive: (customerId: string, mode: 'archive' | 'delete') => Promise<void>;
}

export function CustomerDetailDrawer({
  customer,
  activities,
  appointments,
  todayIso,
  onClose,
  onEdit,
  onOpenWhatsApp,
  onOpenFeedback,
  onOpenAppointment,
  onUpdateAppointmentStatus,
  onDeleteOrArchive,
}: CustomerDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<'timeline' | 'appointments' | 'details'>('timeline');
  const [confirmMode, setConfirmMode] = useState<'archive' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActiveTab('timeline');
    setConfirmMode(null);
  }, [customer?.CustomerID]);

  if (!customer) return null;

  const timeline = getCustomerTimeline(customer.CustomerID, activities, appointments);
  const custAppointments = appointments
    .filter((a) => a.CustomerID === customer.CustomerID)
    .sort((a, b) => b.DateTime.localeCompare(a.DateTime));

  async function handleConfirmAction() {
    if (!customer || !confirmMode) return;
    setBusy(true);
    try {
      await onDeleteOrArchive(customer.CustomerID, confirmMode);
      setConfirmMode(null);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-cust-name"
    >
      <div className="w-full sm:max-w-2xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-xs font-medium text-slate-500">
                {customer.CustomerID}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <StatusIndicator status={customer.Status} />
            </div>
            <h2
              id="drawer-cust-name"
              className="text-xl font-semibold text-slate-900 mt-1 truncate"
            >
              {customer.Name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {customer.Type} · {customer.Source}
              {customer.AssignedTo ? ` · Assigned to ${customer.AssignedTo}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer profile"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Outreach & Action Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <a
            href={`tel:${customer.Mobile}`}
            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            Call {customer.Mobile}
          </a>
          <button
            type="button"
            onClick={() => onOpenWhatsApp(customer)}
            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedback(customer)}
            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Interaction
          </button>
          <button
            type="button"
            onClick={() => onOpenAppointment(customer)}
            className="min-h-[38px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" />
            Book Appointment
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'timeline'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Timeline ({timeline.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appointments')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'appointments'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Appointments ({custAppointments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-3 text-sm font-medium border-b-2 whitespace-nowrap ${
              activeTab === 'details'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Details & Manage
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'timeline' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-slate-500 block">
                    Next Follow-up
                  </span>
                  <FollowUpText
                    date={customer.NextFollowUp}
                    status={customer.Status}
                    todayIso={todayIso}
                  />
                </div>
                <div className="text-right">
                  <span className="text-xs font-medium text-slate-500 block">
                    Enquiry Date
                  </span>
                  <span className="text-xs font-mono text-slate-700 tabular-nums">
                    {customer.EnquiryDate || '—'}
                  </span>
                </div>
              </div>

              {customer.Remarks && (
                <div className="p-4 rounded-lg border border-slate-200 bg-white">
                  <p className="text-xs font-medium text-slate-500 mb-1">Enquiry Remarks</p>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{customer.Remarks}</p>
                </div>
              )}

              {timeline.length === 0 ? (
                <div className="text-center py-10 border border-dashed border-slate-200 rounded-lg">
                  <p className="text-sm text-slate-600">No interactions logged yet.</p>
                  <button
                    type="button"
                    onClick={() => onOpenFeedback(customer)}
                    className="mt-3 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                  >
                    Log First Interaction
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white">
                  {timeline.map((item) => (
                    <li key={item.id} className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-slate-900">{item.title}</span>
                        <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                          {item.dateTime.replace('T', ' ')}
                        </span>
                      </div>
                      {item.subtitle && (
                        <p className="text-sm text-slate-600 whitespace-pre-wrap">
                          {item.subtitle}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'appointments' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Scheduled Meetings</h3>
                <button
                  type="button"
                  onClick={() => onOpenAppointment(customer)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  New Appointment
                </button>
              </div>
              {custAppointments.length === 0 ? (
                <div className="text-center py-10 border border-dashed border-slate-200 rounded-lg">
                  <p className="text-sm text-slate-600">No appointments booked for this customer.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {custAppointments.map((apt) => (
                    <div
                      key={apt.AppointmentID}
                      className="p-4 rounded-lg border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">
                            {apt.AppointmentID}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <StatusIndicator status={apt.Status} />
                        </div>
                        <p className="text-sm font-medium text-slate-900">{apt.Purpose}</p>
                        <p className="text-xs text-slate-600 font-mono">
                          {apt.DateTime.replace('T', ' ')} · {apt.Location}
                        </p>
                      </div>
                      {apt.Status === 'Scheduled' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateAppointmentStatus(apt.AppointmentID, 'Completed')
                            }
                            className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateAppointmentStatus(apt.AppointmentID, 'Cancelled')
                            }
                            className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-slate-300 rounded-md hover:bg-rose-50"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'details' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Contact & Lead Details</h3>
                <button
                  type="button"
                  onClick={() => onEdit(customer)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Record
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg border border-slate-200 bg-slate-50 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Mobile</dt>
                  <dd className="font-mono text-slate-900 mt-0.5">{customer.Mobile}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">WhatsApp</dt>
                  <dd className="font-mono text-slate-900 mt-0.5">
                    {customer.WhatsAppNo || customer.Mobile}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Customer Type</dt>
                  <dd className="text-slate-900 mt-0.5">{customer.Type}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Enquiry Source</dt>
                  <dd className="text-slate-900 mt-0.5">{customer.Source}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Assigned Person</dt>
                  <dd className="text-slate-900 mt-0.5">{customer.AssignedTo || 'Unassigned'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Next Follow-up</dt>
                  <dd className="mt-0.5">
                    <FollowUpText
                      date={customer.NextFollowUp}
                      status={customer.Status}
                      todayIso={todayIso}
                    />
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Address</dt>
                  <dd className="text-slate-900 mt-0.5">{customer.Address || '—'}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Remarks</dt>
                  <dd className="text-slate-900 mt-0.5 whitespace-pre-wrap">
                    {customer.Remarks || '—'}
                  </dd>
                </div>
              </dl>

              {/* Archive / Delete Zone */}
              <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">Record Lifecycle</h4>
                {!confirmMode ? (
                  <div className="flex flex-wrap items-center gap-3">
                    {customer.Status !== 'Inactive' && (
                      <button
                        type="button"
                        onClick={() => setConfirmMode('archive')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        Archive Customer (Mark Inactive)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmMode('delete')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Permanently
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 space-y-3">
                    <p className="text-sm text-rose-900">
                      {confirmMode === 'archive'
                        ? `Mark ${customer.Name} (${customer.CustomerID}) as Inactive? Their activity history stays preserved.`
                        : `Permanently delete ${customer.Name} (${customer.CustomerID}) and all linked activities and appointments?`}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConfirmAction()}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-rose-700 rounded-md hover:bg-rose-800"
                      >
                        {busy
                          ? 'Processing...'
                          : confirmMode === 'archive'
                            ? 'Confirm Archive'
                            : 'Confirm Permanent Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmMode(null)}
                        className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
