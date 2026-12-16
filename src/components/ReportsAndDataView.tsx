import React, { useState } from 'react';
import {
  Archive,
  Download,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Activity,
  AppConfig,
  Appointment,
  Customer,
  ImportResult,
  MessageTemplate,
} from '../shared/types.ts';

interface ReportsAndDataViewProps {
  customers: Customer[];
  activities: Activity[];
  appointments: Appointment[];
  templates: MessageTemplate[];
  config: AppConfig;
  onSaveTemplates: (templates: MessageTemplate[]) => Promise<void>;
  onSaveConfig: (partial: Partial<AppConfig>) => Promise<void>;
  onImportCustomersCsv: (csvText: string, mode: 'append' | 'replace') => Promise<ImportResult>;
  onRestoreBackupZip: (base64Zip: string) => Promise<{ restoredFiles: string[] }>;
}

export function ReportsAndDataView({
  customers,
  activities,
  appointments,
  templates,
  config,
  onSaveTemplates,
  onSaveConfig,
  onImportCustomersCsv,
  onRestoreBackupZip,
}: ReportsAndDataViewProps) {
  const [localTemplates, setLocalTemplates] = useState<MessageTemplate[]>(templates);
  const [templatesSavedMsg, setTemplatesSavedMsg] = useState('');

  const [countryCode, setCountryCode] = useState(config.defaultCountryCode || '91');
  const [sourcesText, setSourcesText] = useState(config.enquirySources.join(', '));
  const [configSavedMsg, setConfigSavedMsg] = useState('');

  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [restoreMsg, setRestoreMsg] = useState('');
  const [restoreError, setRestoreError] = useState('');

  // Analytics calculations
  const statusMap = new Map<string, number>();
  const monthMap = new Map<string, number>();
  for (const c of customers) {
    statusMap.set(c.Status, (statusMap.get(c.Status) || 0) + 1);
    const ym = (c.EnquiryDate || '').slice(0, 7) || 'Unknown';
    monthMap.set(ym, (monthMap.get(ym) || 0) + 1);
  }
  const monthRows = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const maxMonth = Math.max(1, ...monthRows.map((r) => r[1]));

  const convertedCount = statusMap.get('Converted') || 0;
  const conversionPct =
    customers.length > 0 ? ((convertedCount / customers.length) * 100).toFixed(1) : '0.0';

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await onImportCustomersCsv(text, importMode);
    setImportResult(res);
    e.target.value = '';
  }

  async function handleZipUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreMsg('');
    setRestoreError('');
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Zip = btoa(binary);
      const res = await onRestoreBackupZip(base64Zip);
      setRestoreMsg(`Restored ${res.restoredFiles.length} files: ${res.restoredFiles.join(', ')}`);
    } catch (err) {
      setRestoreError((err as Error).message || 'Failed to restore ZIP backup.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleSaveTemplatesClick() {
    await onSaveTemplates(localTemplates);
    setTemplatesSavedMsg('Saved to config/message_templates.json');
    setTimeout(() => setTemplatesSavedMsg(''), 3000);
  }

  async function handleSaveConfigClick() {
    const nextSources = sourcesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await onSaveConfig({
      defaultCountryCode: countryCode.replace(/[^\d]/g, '') || '91',
      enquirySources: nextSources.length > 0 ? nextSources : config.enquirySources,
    });
    setConfigSavedMsg('Saved to config/config.json');
    setTimeout(() => setConfigSavedMsg(''), 3000);
  }

  return (
    <div className="space-y-6">
      {/* Analytics Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Lead Pipeline Summary</h2>
            <span className="text-xs font-mono text-emerald-700 font-medium tabular-nums">
              {conversionPct}% converted
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 border border-slate-200 rounded-lg overflow-hidden divide-x divide-y divide-slate-200 bg-slate-50/50">
            {config.statuses.map((st) => (
              <div key={st} className="p-3.5 bg-white">
                <span className="text-xs text-slate-500 block">{st}</span>
                <span className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5 block">
                  {statusMap.get(st) || 0}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>Total logged interactions: {activities.length}</span>
            <span>Total appointments: {appointments.length}</span>
          </div>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Enquiries by Month</h2>
          {monthRows.length === 0 ? (
            <p className="text-sm text-slate-500">No dated enquiries yet.</p>
          ) : (
            <div className="space-y-3">
              {monthRows.map(([ym, count]) => (
                <div key={ym} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-700">{ym}</span>
                    <span className="font-mono text-slate-600 tabular-nums">{count} leads</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full"
                      style={{ width: `${Math.round((count / maxMonth) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Export, Import & Backup/Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">CSV Data Export</h2>
          <p className="text-xs text-slate-500">
            Download RFC 4180 UTF-8 CSV files directly from local storage.
          </p>
          <div className="space-y-2 pt-1">
            <a
              href="/api/export/customers"
              download="customers.csv"
              className="w-full min-h-[40px] px-4 py-2 inline-flex items-center justify-between text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              <span>customers.csv ({customers.length})</span>
              <Download className="w-4 h-4 text-slate-500" />
            </a>
            <a
              href="/api/export/activities"
              download="activities.csv"
              className="w-full min-h-[40px] px-4 py-2 inline-flex items-center justify-between text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              <span>activities.csv ({activities.length})</span>
              <Download className="w-4 h-4 text-slate-500" />
            </a>
            <a
              href="/api/export/appointments"
              download="appointments.csv"
              className="w-full min-h-[40px] px-4 py-2 inline-flex items-center justify-between text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100"
            >
              <span>appointments.csv ({appointments.length})</span>
              <Download className="w-4 h-4 text-slate-500" />
            </a>
          </div>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">CSV Customer Import</h2>
          <p className="text-xs text-slate-500">
            Upload a CSV with Name and Mobile columns (RFC 4180 headers).
          </p>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="import-mode"
                checked={importMode === 'append'}
                onChange={() => setImportMode('append')}
              />
              Append to existing
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="import-mode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
              />
              Replace all
            </label>
          </div>
          <label className="w-full min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 cursor-pointer">
            <Upload className="w-4 h-4" />
            Choose CSV File to Import
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvUpload(e)}
              className="sr-only"
            />
          </label>
          {importResult && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p className="font-medium text-slate-900">
                Imported {importResult.importedCount} rows (Skipped {importResult.skippedCount})
              </p>
              {importResult.duplicateWarnings.map((w, i) => (
                <p key={i} className="text-amber-700">
                  {w}
                </p>
              ))}
              {importResult.errors.map((err, i) => (
                <p key={i} className="text-rose-700">
                  {err}
                </p>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Backup & Restore (.zip)</h2>
          <p className="text-xs text-slate-500">
            Archives all CSV records, templates, and config into a single timestamped ZIP.
          </p>
          <a
            href="/api/backup"
            className="w-full min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
          >
            <Archive className="w-4 h-4" />
            Download Backup Archive (.zip)
          </a>

          <label className="w-full min-h-[42px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
            <RotateCcw className="w-4 h-4" />
            Restore from Backup (.zip)
            <input
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => void handleZipUpload(e)}
              className="sr-only"
            />
          </label>

          {restoreMsg && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              {restoreMsg}
            </p>
          )}
          {restoreError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
              {restoreError}
            </p>
          )}
        </section>
      </div>

      {/* WhatsApp Templates & Config Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                WhatsApp Message Templates
              </h2>
              <p className="text-xs text-slate-500">
                Use placeholders like {'{Name}'}, {'{CustomerID}'}, or {'{Source}'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setLocalTemplates((prev) => [
                  ...prev,
                  {
                    id: Date.now(),
                    name: 'New Template',
                    text: 'Hello {Name}, ',
                  },
                ])
              }
              className="px-3 py-1.5 inline-flex items-center gap-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Template
            </button>
          </div>

          <div className="space-y-3">
            {localTemplates.map((tpl, index) => (
              <div
                key={tpl.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    aria-label={`Template ${index + 1} name`}
                    value={tpl.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocalTemplates((prev) =>
                        prev.map((item, idx) => (idx === index ? { ...item, name: val } : item))
                      );
                    }}
                    className="h-9 px-2.5 rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-900 flex-1"
                  />
                  <button
                    type="button"
                    aria-label={`Remove template ${tpl.name}`}
                    onClick={() =>
                      setLocalTemplates((prev) => prev.filter((_, idx) => idx !== index))
                    }
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  aria-label={`Template ${index + 1} message`}
                  value={tpl.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLocalTemplates((prev) =>
                      prev.map((item, idx) => (idx === index ? { ...item, text: val } : item))
                    );
                  }}
                  className="w-full p-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-700">{templatesSavedMsg}</span>
            <button
              type="button"
              onClick={() => void handleSaveTemplatesClick()}
              className="min-h-[38px] px-4 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              <Save className="w-3.5 h-3.5" />
              Save Templates
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-5 space-y-4 h-fit">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Local Settings</h2>
            <p className="text-xs text-slate-500">Stored in config/config.json</p>
          </div>

          <div>
            <label htmlFor="cfg-cc" className="block text-xs font-medium text-slate-700 mb-1">
              Default WhatsApp Country Code (for 10-digit numbers)
            </label>
            <input
              id="cfg-cc"
              type="text"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="cfg-sources" className="block text-xs font-medium text-slate-700 mb-1">
              Enquiry Sources (comma separated)
            </label>
            <textarea
              id="cfg-sources"
              rows={3}
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              className="w-full p-3 rounded-lg border border-slate-300 text-xs text-slate-800"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-700">{configSavedMsg}</span>
            <button
              type="button"
              onClick={() => void handleSaveConfigClick()}
              className="min-h-[38px] px-4 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              <Save className="w-3.5 h-3.5" />
              Save Settings
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
