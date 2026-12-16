import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  Download,
  LayoutDashboard,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { classifyFollowUp, extractMaxNumericId } from './shared/csv.ts';
import type {
  AppConfig,
  AppointmentInput,
  BootstrapPayload,
  Customer,
  CustomerInput,
  DuplicateMatch,
  FeedbackInput,
  ImportResult,
  MessageTemplate,
} from './shared/types.ts';
import { AppointmentModal } from './components/AppointmentModal.tsx';
import { CustomerDetailDrawer } from './components/CustomerDetailDrawer.tsx';
import { CustomerFormModal } from './components/CustomerFormModal.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import { ReportsAndDataView } from './components/ReportsAndDataView.tsx';
import { TasksAndCalendarView } from './components/TasksAndCalendarView.tsx';
import { WhatsAppModal } from './components/WhatsAppModal.tsx';

type NavTab = 'dashboard' | 'customers' | 'followups' | 'appointments' | 'reports';

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'followup'>('newest');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [whatsAppCustomer, setWhatsAppCustomer] = useState<Customer | null>(null);
  const [feedbackCustomer, setFeedbackCustomer] = useState<Customer | null>(null);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [appointmentCustomerId, setAppointmentCustomerId] = useState<string | null>(null);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as BootstrapPayload;
      setData(json);
      setLoadError('');
    } catch (err) {
      setLoadError((err as Error).message || 'Could not load local CRM data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  async function handleSaveCustomer(
    input: CustomerInput,
    forceDuplicate: boolean,
    editingId?: string
  ): Promise<{ ok: boolean; errors?: string[]; duplicate?: DuplicateMatch | null }> {
    const endpoint = editingId ? `/api/customers/${editingId}` : '/api/customers';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, forceDuplicate }),
    });
    const body = await res.json();
    if (!res.ok) {
      return {
        ok: false,
        errors: body.errors || ['Failed to save customer.'],
        duplicate: body.duplicate || null,
      };
    }
    await loadBootstrap();
    return { ok: true };
  }

  async function handleDeleteOrArchive(customerId: string, mode: 'archive' | 'delete') {
    const res = await fetch(`/api/customers/${customerId}?mode=${mode}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('Could not update customer lifecycle.');
    }
    await loadBootstrap();
  }

  async function handleSaveFeedback(customerId: string, feedback: FeedbackInput) {
    const res = await fetch(`/api/customers/${customerId}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feedback),
    });
    if (!res.ok) {
      throw new Error('Failed to log interaction.');
    }
    await loadBootstrap();
  }

  async function handleCreateAppointment(input: AppointmentInput) {
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.errors?.[0] || 'Failed to schedule appointment.');
    }
    await loadBootstrap();
  }

  async function handleUpdateAppointmentStatus(appointmentId: string, status: string) {
    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update appointment.');
    await loadBootstrap();
  }

  async function handleSaveTemplates(templates: MessageTemplate[]) {
    const res = await fetch('/api/templates', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templates }),
    });
    if (!res.ok) throw new Error('Failed to save templates.');
    await loadBootstrap();
  }

  async function handleSaveConfig(partial: Partial<AppConfig>) {
    const res = await fetch('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial),
    });
    if (!res.ok) throw new Error('Failed to save config.');
    await loadBootstrap();
  }

  async function handleImportCsv(
    csvText: string,
    mode: 'append' | 'replace'
  ): Promise<ImportResult> {
    const res = await fetch('/api/import/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText, mode }),
    });
    const body = (await res.json()) as ImportResult;
    await loadBootstrap();
    return body;
  }

  async function handleRestoreZip(base64Zip: string) {
    const res = await fetch('/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ base64Zip }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.errors?.[0] || 'Failed to restore ZIP backup.');
    }
    await loadBootstrap();
    return body as { restoredFiles: string[] };
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="h-6 w-40 bg-slate-200 rounded animate-pulse" />
          <div className="h-24 w-full bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-40 w-full bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-xl bg-white border border-rose-200 space-y-3">
          <h1 className="text-lg font-semibold text-slate-900">Unable to load CRM data</h1>
          <p className="text-sm text-rose-700">{loadError || 'Unknown error'}</p>
          <button
            type="button"
            onClick={() => void loadBootstrap()}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const dueCount = data.customers.filter((c) => {
    const u = classifyFollowUp(c.NextFollowUp, c.Status, data.serverToday);
    return u === 'overdue' || u === 'today';
  }).length;

  const selectedCustomer =
    data.customers.find((c) => c.CustomerID === selectedCustomerId) || null;

  const nextCustomerSeq = Math.max(
    data.config.lastIds?.customer ?? 0,
    extractMaxNumericId(
      data.customers.map((c) => c.CustomerID),
      'CUS'
    )
  );

  const navItems: Array<{
    id: NavTab;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'customers',
      label: 'Customers',
      mobileLabel: 'Customers',
      icon: Users,
      count: data.customers.length,
    },
    {
      id: 'followups',
      label: 'Follow-ups',
      mobileLabel: 'Tasks',
      icon: CheckSquare,
      count: dueCount,
    },
    { id: 'appointments', label: 'Appointments', mobileLabel: 'Calendar', icon: Calendar },
    { id: 'reports', label: 'Reports & Data', mobileLabel: 'More', icon: BarChart3 },
  ];

  const pageTitles: Record<NavTab, string> = {
    dashboard: 'Sales Overview',
    customers: 'Customers Directory',
    followups: 'Follow-up Queue',
    appointments: 'Appointments & Calendar',
    reports: 'Reports, CSV & Backups',
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200 min-h-screen sticky top-0 h-screen">
        <div className="px-5 h-16 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            LedgerLine
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 flex items-center justify-between rounded-lg text-sm font-medium whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <a
            href="/api/backup"
            className="w-full min-h-[40px] px-3 py-2 inline-flex items-center justify-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Backup CSV/JSON
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Bar (3 zones: title/brand — search — 1 primary CTA) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 lg:gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold text-slate-900 whitespace-nowrap shrink-0">
              LedgerLine
            </span>
            <h1 className="hidden lg:block text-lg font-semibold text-slate-900 truncate">
              {pageTitles[activeTab]}
            </h1>
          </div>

          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'customers' && e.target.value.trim() !== '') {
                  setActiveTab('customers');
                }
              }}
              aria-label="Global customer search"
              placeholder="Search customers by name, mobile, or ID..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingCustomer(null);
              setFormOpen(true);
            }}
            className="min-h-[40px] px-3.5 lg:px-4 py-2 inline-flex items-center gap-1.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              customers={data.customers}
              activities={data.activities}
              appointments={data.appointments}
              todayIso={data.serverToday}
              onSelectCustomer={(id) => setSelectedCustomerId(id)}
              onOpenAddCustomer={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
              onOpenWhatsApp={(cust) => setWhatsAppCustomer(cust)}
              onOpenFeedback={(cust) => setFeedbackCustomer(cust)}
              onNavigateTab={(tab, filter) => {
                if (filter) setStatusFilter(filter);
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              customers={data.customers}
              config={data.config}
              todayIso={data.serverToday}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onSelectCustomer={(id) => setSelectedCustomerId(id)}
              onOpenAddCustomer={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
              onOpenWhatsApp={(cust) => setWhatsAppCustomer(cust)}
            />
          )}

          {(activeTab === 'followups' || activeTab === 'appointments') && (
            <TasksAndCalendarView
              mode={activeTab}
              customers={data.customers}
              appointments={data.appointments}
              todayIso={data.serverToday}
              onSelectCustomer={(id) => setSelectedCustomerId(id)}
              onOpenWhatsApp={(cust) => setWhatsAppCustomer(cust)}
              onOpenFeedback={(cust) => setFeedbackCustomer(cust)}
              onOpenAppointmentModal={() => {
                setAppointmentCustomerId(null);
                setAppointmentOpen(true);
              }}
              onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsAndDataView
              customers={data.customers}
              activities={data.activities}
              appointments={data.appointments}
              templates={data.templates}
              config={data.config}
              onSaveTemplates={handleSaveTemplates}
              onSaveConfig={handleSaveConfig}
              onImportCustomersCsv={handleImportCsv}
              onRestoreBackupZip={handleRestoreZip}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (64px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <CustomerDetailDrawer
        customer={selectedCustomer}
        activities={data.activities}
        appointments={data.appointments}
        todayIso={data.serverToday}
        onClose={() => setSelectedCustomerId(null)}
        onEdit={(cust) => {
          setEditingCustomer(cust);
          setFormOpen(true);
        }}
        onOpenWhatsApp={(cust) => setWhatsAppCustomer(cust)}
        onOpenFeedback={(cust) => setFeedbackCustomer(cust)}
        onOpenAppointment={(cust) => {
          setAppointmentCustomerId(cust.CustomerID);
          setAppointmentOpen(true);
        }}
        onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
        onDeleteOrArchive={handleDeleteOrArchive}
      />

      <CustomerFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        config={data.config}
        nextCustomerSeq={nextCustomerSeq}
        editingCustomer={editingCustomer}
        onSave={handleSaveCustomer}
        onSelectExisting={(id) => setSelectedCustomerId(id)}
      />

      <WhatsAppModal
        customer={whatsAppCustomer}
        templates={data.templates}
        defaultCountryCode={data.config.defaultCountryCode || '91'}
        onClose={() => setWhatsAppCustomer(null)}
        onLogSent={handleSaveFeedback}
      />

      <FeedbackModal
        customer={feedbackCustomer}
        config={data.config}
        onClose={() => setFeedbackCustomer(null)}
        onSaveFeedback={handleSaveFeedback}
      />

      <AppointmentModal
        isOpen={appointmentOpen}
        customers={data.customers}
        initialCustomerId={appointmentCustomerId}
        onClose={() => setAppointmentOpen(false)}
        onCreateAppointment={handleCreateAppointment}
      />
    </div>
  );
}
