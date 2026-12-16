import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { deriveStatusFromFeedback } from '../shared/csv.ts';
import type { AppConfig, Customer, FeedbackInput } from '../shared/types.ts';

interface FeedbackModalProps {
  customer: Customer | null;
  config: AppConfig;
  onClose: () => void;
  onSaveFeedback: (customerId: string, feedback: FeedbackInput) => Promise<void>;
}

export function FeedbackModal({
  customer,
  config,
  onClose,
  onSaveFeedback,
}: FeedbackModalProps) {
  const [type, setType] = useState('Call');
  const [result, setResult] = useState(config.feedbackCategories[0] || 'Interested');
  const [notes, setNotes] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [statusOverride, setStatusOverride] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setType('Call');
    setResult(config.feedbackCategories[0] || 'Interested');
    setNotes('');
    setNextFollowUp(customer.NextFollowUp || '');
    setStatusOverride('');
  }, [customer, config]);

  if (!customer) return null;

  const predictedStatus = deriveStatusFromFeedback(
    customer.Status,
    result,
    statusOverride || undefined
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customer) return;
    setSaving(true);
    try {
      await onSaveFeedback(customer.CustomerID, {
        type,
        result,
        notes,
        nextFollowUp,
        updateStatus: statusOverride || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="feedback-modal-title" className="text-lg font-semibold text-slate-900">
              Log Interaction · {customer.Name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">{customer.CustomerID}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close interaction dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fb-type" className="block text-sm font-medium text-slate-700 mb-1">
                Channel
              </label>
              <select
                id="fb-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Call">Call</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Visit">In-Person Visit</option>
                <option value="Note">Internal Note</option>
              </select>
            </div>

            <div>
              <label htmlFor="fb-result" className="block text-sm font-medium text-slate-700 mb-1">
                Feedback Outcome
              </label>
              <select
                id="fb-result"
                value={result}
                onChange={(e) => setResult(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {config.feedbackCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fb-followup" className="block text-sm font-medium text-slate-700 mb-1">
                Next Follow-up Date
              </label>
              <input
                id="fb-followup"
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="fb-status" className="block text-sm font-medium text-slate-700 mb-1">
                Customer Status
              </label>
              <select
                id="fb-status"
                value={statusOverride}
                onChange={(e) => setStatusOverride(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">Auto ({predictedStatus})</option>
                {config.statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="fb-notes" className="block text-sm font-medium text-slate-700 mb-1">
              Call / Interaction Notes
            </label>
            <textarea
              id="fb-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize what was discussed and any next steps..."
              className="w-full p-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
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
              {saving ? 'Saving...' : 'Save Interaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
