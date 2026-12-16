import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { formatNextId, getLocalIsoDate } from '../shared/csv.ts';
import type { AppConfig, Customer, CustomerInput, DuplicateMatch } from '../shared/types.ts';

interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AppConfig;
  nextCustomerSeq: number;
  editingCustomer?: Customer | null;
  onSave: (
    data: CustomerInput,
    forceDuplicate: boolean,
    editingId?: string
  ) => Promise<{ ok: boolean; errors?: string[]; duplicate?: DuplicateMatch | null }>;
  onSelectExisting?: (customerId: string) => void;
}

export function CustomerFormModal({
  isOpen,
  onClose,
  config,
  nextCustomerSeq,
  editingCustomer,
  onSave,
  onSelectExisting,
}: CustomerFormModalProps) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [whatsappNo, setWhatsappNo] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState(config.customerTypes[0] || 'Individual');
  const [source, setSource] = useState(config.enquirySources[0] || 'Walk-in');
  const [enquiryDate, setEnquiryDate] = useState(getLocalIsoDate());
  const [status, setStatus] = useState('New');
  const [assignedTo, setAssignedTo] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');
  const [remarks, setRemarks] = useState('');

  const [errors, setErrors] = useState<string[]>([]);
  const [duplicate, setDuplicate] = useState<DuplicateMatch | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors([]);
    setDuplicate(null);
    if (editingCustomer) {
      setName(editingCustomer.Name);
      setMobile(editingCustomer.Mobile);
      setWhatsappNo(editingCustomer.WhatsAppNo);
      setSameAsMobile(
        !editingCustomer.WhatsAppNo || editingCustomer.WhatsAppNo === editingCustomer.Mobile
      );
      setAddress(editingCustomer.Address);
      setType(editingCustomer.Type || config.customerTypes[0] || 'Individual');
      setSource(editingCustomer.Source || config.enquirySources[0] || 'Walk-in');
      setEnquiryDate(editingCustomer.EnquiryDate || getLocalIsoDate());
      setStatus(editingCustomer.Status || 'New');
      setAssignedTo(editingCustomer.AssignedTo);
      setNextFollowUp(editingCustomer.NextFollowUp);
      setRemarks(editingCustomer.Remarks);
    } else {
      setName('');
      setMobile('');
      setSameAsMobile(true);
      setWhatsappNo('');
      setAddress('');
      setType(config.customerTypes[0] || 'Individual');
      setSource(config.enquirySources[0] || 'Walk-in');
      setEnquiryDate(getLocalIsoDate());
      setStatus('New');
      setAssignedTo('');
      setNextFollowUp('');
      setRemarks('');
    }
  }, [isOpen, editingCustomer, config]);

  if (!isOpen) return null;

  const previewId = editingCustomer
    ? editingCustomer.CustomerID
    : formatNextId('CUS', nextCustomerSeq);

  async function handleSubmit(forceDuplicate = false) {
    setErrors([]);
    setDuplicate(null);
    setSubmitting(true);
    try {
      const payload: CustomerInput = {
        Name: name,
        Mobile: mobile,
        WhatsAppNo: sameAsMobile ? mobile : whatsappNo,
        Address: address,
        Type: type,
        Source: source,
        EnquiryDate: enquiryDate,
        Status: status,
        AssignedTo: assignedTo,
        NextFollowUp: nextFollowUp,
        Remarks: remarks,
      };
      const res = await onSave(payload, forceDuplicate, editingCustomer?.CustomerID);
      if (res.ok) {
        onClose();
      } else {
        setErrors(res.errors || ['Could not save customer.']);
        if (res.duplicate) setDuplicate(res.duplicate);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="customer-modal-title" className="text-lg font-semibold text-slate-900">
              {editingCustomer ? `Edit Customer · ${previewId}` : `Add Customer · ${previewId}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saved directly to local customers.csv
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer form"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            void handleSubmit(false);
          }}
          className="overflow-y-auto px-6 py-5 space-y-4"
        >
          {errors.length > 0 && (
            <div
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-sm space-y-2"
              role="alert"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {errors.map((err, i) => (
                    <p key={i}>{err}</p>
                  ))}
                </div>
              </div>
              {duplicate && (
                <div className="flex flex-wrap items-center gap-2 pt-1 pl-6">
                  {onSelectExisting && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectExisting(duplicate.CustomerID);
                      }}
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-white border border-rose-300 text-rose-800 hover:bg-rose-100 transition-colors"
                    >
                      Open {duplicate.CustomerID} ({duplicate.Name})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSubmit(true)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md bg-rose-700 text-white hover:bg-rose-800 transition-colors"
                  >
                    Save Anyway (Allow Duplicate)
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust-name" className="block text-sm font-medium text-slate-700 mb-1">
                Customer Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="cust-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Priya Nair"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-mobile" className="block text-sm font-medium text-slate-700 mb-1">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <input
                id="cust-mobile"
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="cust-wa" className="block text-sm font-medium text-slate-700">
                  WhatsApp Number
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsMobile}
                    onChange={(e) => setSameAsMobile(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  Same as mobile
                </label>
              </div>
              <input
                id="cust-wa"
                type="tel"
                disabled={sameAsMobile}
                value={sameAsMobile ? mobile : whatsappNo}
                onChange={(e) => setWhatsappNo(e.target.value)}
                placeholder="WhatsApp number"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-type" className="block text-sm font-medium text-slate-700 mb-1">
                Customer Type
              </label>
              <select
                id="cust-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {config.customerTypes.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cust-source" className="block text-sm font-medium text-slate-700 mb-1">
                Enquiry Source <span className="text-rose-600">*</span>
              </label>
              <select
                id="cust-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {config.enquirySources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cust-status" className="block text-sm font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="cust-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {config.statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cust-enq-date" className="block text-sm font-medium text-slate-700 mb-1">
                Enquiry Date
              </label>
              <input
                id="cust-enq-date"
                type="date"
                value={enquiryDate}
                onChange={(e) => setEnquiryDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-followup" className="block text-sm font-medium text-slate-700 mb-1">
                Next Follow-up Date
              </label>
              <input
                id="cust-followup"
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-assigned" className="block text-sm font-medium text-slate-700 mb-1">
                Assigned Person
              </label>
              <input
                id="cust-assigned"
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder="e.g. Ananya"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="cust-address" className="block text-sm font-medium text-slate-700 mb-1">
                Address
              </label>
              <input
                id="cust-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, City"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="cust-remarks" className="block text-sm font-medium text-slate-700 mb-1">
              Remarks & Enquiry Notes
            </label>
            <textarea
              id="cust-remarks"
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Requirements, budget, or context..."
              className="w-full p-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting ? 'Saving...' : editingCustomer ? 'Update Customer' : 'Save Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
