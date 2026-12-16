import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { addDaysIsoDate, getLocalIsoDate } from '../shared/csv.ts';
import type { AppointmentInput, Customer } from '../shared/types.ts';

interface AppointmentModalProps {
  isOpen: boolean;
  customers: Customer[];
  initialCustomerId?: string | null;
  onClose: () => void;
  onCreateAppointment: (input: AppointmentInput) => Promise<void>;
}

export function AppointmentModal({
  isOpen,
  customers,
  initialCustomerId,
  onClose,
  onCreateAppointment,
}: AppointmentModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [date, setDate] = useState(addDaysIsoDate(getLocalIsoDate(), 1));
  const [time, setTime] = useState('10:30');
  const [location, setLocation] = useState('Head Office');
  const [purpose, setPurpose] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setCustomerId(initialCustomerId || customers[0]?.CustomerID || '');
    setDate(addDaysIsoDate(getLocalIsoDate(), 1));
    setTime('10:30');
    setLocation('Head Office');
    setPurpose('');
  }, [isOpen, initialCustomerId, customers]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !date || !time || !purpose.trim()) {
      setError('Customer, date, time, and purpose are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreateAppointment({
        CustomerID: customerId,
        DateTime: `${date}T${time}`,
        Location: location.trim() || 'Head Office',
        Purpose: purpose.trim(),
        Status: 'Scheduled',
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Could not book appointment.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apt-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="apt-modal-title" className="text-lg font-semibold text-slate-900">
              Schedule Appointment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saves to appointments.csv and logs on customer timeline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appointment dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="apt-cust" className="block text-sm font-medium text-slate-700 mb-1">
              Customer
            </label>
            <select
              id="apt-cust"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {customers.map((c) => (
                <option key={c.CustomerID} value={c.CustomerID}>
                  {c.CustomerID} — {c.Name} ({c.Mobile})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="apt-date" className="block text-sm font-medium text-slate-700 mb-1">
                Date
              </label>
              <input
                id="apt-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="apt-time" className="block text-sm font-medium text-slate-700 mb-1">
                Time
              </label>
              <input
                id="apt-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="apt-location" className="block text-sm font-medium text-slate-700 mb-1">
              Location
            </label>
            <input
              id="apt-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Branch office, client site, or video link"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="apt-purpose" className="block text-sm font-medium text-slate-700 mb-1">
              Purpose
            </label>
            <input
              id="apt-purpose"
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Product demo & document verification"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'Scheduling...' : 'Book Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
