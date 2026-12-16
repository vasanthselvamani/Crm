import { useEffect, useState } from 'react';
import { ExternalLink, MessageSquare, X } from 'lucide-react';
import { buildWhatsAppUrl, renderTemplateMessage } from '../shared/csv.ts';
import type { Customer, FeedbackInput, MessageTemplate } from '../shared/types.ts';

interface WhatsAppModalProps {
  customer: Customer | null;
  templates: MessageTemplate[];
  defaultCountryCode: string;
  onClose: () => void;
  onLogSent: (customerId: string, feedback: FeedbackInput) => Promise<void>;
}

export function WhatsAppModal({
  customer,
  templates,
  defaultCountryCode,
  onClose,
  onLogSent,
}: WhatsAppModalProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<number>(0);
  const [messageText, setMessageText] = useState('');
  const [openedChat, setOpenedChat] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!customer) return;
    setOpenedChat(false);
    if (templates.length > 0) {
      setSelectedTemplateId(templates[0].id);
      setMessageText(renderTemplateMessage(templates[0].text, customer));
    } else {
      setSelectedTemplateId(0);
      setMessageText(`Hello ${customer.Name}, following up on your enquiry.`);
    }
  }, [customer, templates]);

  if (!customer) return null;

  const targetNumber = customer.WhatsAppNo || customer.Mobile;
  const waUrl = buildWhatsAppUrl(targetNumber, messageText, defaultCountryCode);
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  function handleSelectTemplate(id: number) {
    setSelectedTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl && customer) {
      setMessageText(renderTemplateMessage(tpl.text, customer));
    }
  }

  async function handleConfirmSent() {
    if (!customer) return;
    setSaving(true);
    try {
      const tplNote = selectedTemplate ? `Template "${selectedTemplate.name}": ` : '';
      await onLogSent(customer.CustomerID, {
        type: 'WhatsApp',
        result: 'Message Sent',
        notes: `${tplNote}${messageText.slice(0, 140)}`,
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
      aria-labelledby="wa-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="wa-modal-title" className="text-lg font-semibold text-slate-900">
              WhatsApp · {customer.Name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {targetNumber} · Click-to-chat handoff
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp composer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label htmlFor="wa-template" className="block text-sm font-medium text-slate-700 mb-1">
              Message Template
            </label>
            <select
              id="wa-template"
              value={selectedTemplateId}
              onChange={(e) => handleSelectTemplate(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </option>
              ))}
              {templates.length === 0 && <option value={0}>Custom Message</option>}
            </select>
          </div>

          <div>
            <label htmlFor="wa-message" className="block text-sm font-medium text-slate-700 mb-1">
              Pre-filled Message
            </label>
            <textarea
              id="wa-message"
              rows={4}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full p-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <p className="text-xs text-slate-500 mt-1.5">
              WhatsApp opens with this draft ready. Nothing is sent until you tap Send inside WhatsApp.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenedChat(true)}
              className="min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              Open in WhatsApp
            </a>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleConfirmSent()}
              className={`min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                openedChat
                  ? 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              {saving ? 'Logging...' : 'Mark as Sent & Log Activity'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
