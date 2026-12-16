import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  MessageSquare,
  Phone,
  Plus,
} from 'lucide-react';
import { addDaysIsoDate, classifyFollowUp } from '../shared/csv.ts';
import type { Activity, Appointment, Customer } from '../shared/types.ts';
import { FollowUpText, StatusIndicator } from './StatusText.tsx';

interface DashboardViewProps {
  customers: Customer[];
  activities: Activity[];
  appointments: Appointment[];
  todayIso: string;
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
  onOpenWhatsApp: (customer: Customer) => void;
  onOpenFeedback: (customer: Customer) => void;
  onNavigateTab: (tab: 'customers' | 'followups' | 'appointments' | 'reports', filter?: string) => void;
}

export function DashboardView({
  customers,
  activities,
  appointments,
  todayIso,
  onSelectCustomer,
  onOpenAddCustomer,
  onOpenWhatsApp,
  onOpenFeedback,
  onNavigateTab,
}: DashboardViewProps) {
  const tomorrowIso = addDaysIsoDate(todayIso, 1);

  const dueOrOverdueCustomers = customers
    .filter((c) => {
      const u = classifyFollowUp(c.NextFollowUp, c.Status, todayIso);
      return u === 'overdue' || u === 'today';
    })
    .sort((a, b) => a.NextFollowUp.localeCompare(b.NextFollowUp));

  const todaysAppointments = appointments
    .filter((a) => a.Status === 'Scheduled' && a.DateTime.startsWith(todayIso))
    .sort((a, b) => a.DateTime.localeCompare(b.DateTime));

  const tomorrowsAppointments = appointments
    .filter((a) => a.Status === 'Scheduled' && a.DateTime.startsWith(tomorrowIso))
    .sort((a, b) => a.DateTime.localeCompare(b.DateTime));

  const convertedCount = customers.filter((c) => c.Status === 'Converted').length;
  const activePipelineCount = customers.filter(
    (c) => c.Status !== 'Converted' && c.Status !== 'Rejected' && c.Status !== 'Inactive'
  ).length;

  const customerMap = new Map(customers.map((c) => [c.CustomerID, c]));

  // Leads by Source
  const sourceCounts = new Map<string, number>();
  for (const c of customers) {
    const src = c.Source || 'Other';
    sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
  }
  const sourceRows = Array.from(sourceCounts.entries()).sort((a, b) => b[1] - a[1]);
  const maxSourceCount = Math.max(1, ...sourceRows.map((r) => r[1]));

  // Recent activities
  const recentActivities = [...activities]
    .sort((a, b) => b.DateTime.localeCompare(a.DateTime))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Startup Follow-up & Reminder Banner */}
      {(dueOrOverdueCustomers.length > 0 || todaysAppointments.length > 0) && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-sm text-amber-950">
              <span className="font-semibold">
                {dueOrOverdueCustomers.length} follow-up
                {dueOrOverdueCustomers.length === 1 ? '' : 's'} due today or overdue
              </span>
              {todaysAppointments.length > 0 && (
                <span>
                  {' '}
                  · {todaysAppointments.length} appointment
                  {todaysAppointments.length === 1 ? '' : 's'} scheduled today
                </span>
              )}
              {tomorrowsAppointments.length > 0 && (
                <span>
                  {' '}
                  · {tomorrowsAppointments.length} tomorrow
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('followups')}
            className="min-h-[38px] px-4 py-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            Review Due Tasks
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('customers', 'All')}
          className="text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 block">Total Customers</span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
            {customers.length}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {activePipelineCount} active in pipeline
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('followups')}
          className="text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 block">Due Follow-ups</span>
          <span className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1 block">
            {dueOrOverdueCustomers.length}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">Today & overdue</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('appointments')}
          className="text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 block">Appointments Today</span>
          <span className="text-2xl font-bold text-teal-700 font-mono tabular-nums mt-1 block">
            {todaysAppointments.length}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {tomorrowsAppointments.length} tomorrow
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('customers', 'Converted')}
          className="text-left p-4 rounded-xl bg-white border border-slate-200 hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500 block">Converted Leads</span>
          <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
            {convertedCount}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {customers.length > 0
              ? `${Math.round((convertedCount / customers.length) * 100)}% conversion rate`
              : '0% conversion rate'}
          </span>
        </button>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Priority Queue + Appointments */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Follow-ups Due Today & Overdue
                </h2>
                <p className="text-xs text-slate-500">
                  Contact leads and log call feedback to reschedule
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddCustomer}
                className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Quick Lead
              </button>
            </div>

            {dueOrOverdueCustomers.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm text-slate-600">All follow-ups are caught up for today.</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('customers', 'All')}
                  className="mt-3 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Browse All Customers
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {dueOrOverdueCustomers.slice(0, 6).map((cust) => (
                  <li
                    key={cust.CustomerID}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCustomer(cust.CustomerID)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-slate-900 truncate">
                          {cust.Name}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          {cust.CustomerID}
                        </span>
                        <StatusIndicator status={cust.Status} />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                        <span className="font-mono">{cust.Mobile}</span>
                        <span aria-hidden="true">·</span>
                        <FollowUpText
                          date={cust.NextFollowUp}
                          status={cust.Status}
                          todayIso={todayIso}
                        />
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`tel:${cust.Mobile}`}
                        aria-label={`Call ${cust.Name}`}
                        className="min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Call</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenWhatsApp(cust)}
                        aria-label={`WhatsApp ${cust.Name}`}
                        className="min-h-[38px] min-w-[38px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">WhatsApp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFeedback(cust)}
                        className="min-h-[38px] px-3 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 whitespace-nowrap"
                      >
                        Log Call
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Tomorrow's Reminders & Today's Appointments */}
          <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Today & Tomorrow Appointments
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('appointments')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900"
              >
                Open Calendar
              </button>
            </div>
            {todaysAppointments.length === 0 && tomorrowsAppointments.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No appointments scheduled for today or tomorrow.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {[...todaysAppointments, ...tomorrowsAppointments].map((apt) => {
                  const cust = customerMap.get(apt.CustomerID);
                  const isToday = apt.DateTime.startsWith(todayIso);
                  return (
                    <li
                      key={apt.AppointmentID}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <button
                        type="button"
                        onClick={() => cust && onSelectCustomer(cust.CustomerID)}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {cust?.Name || apt.CustomerID} — {apt.Purpose}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono">
                          {isToday ? 'Today' : 'Tomorrow'} · {apt.DateTime.slice(11, 16)} ·{' '}
                          {apt.Location}
                        </p>
                      </button>
                      <StatusIndicator status={apt.Status} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right 5 cols: Source Breakdown & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Leads by Enquiry Source</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="text-xs font-medium text-teal-700 hover:text-teal-900"
              >
                Full Report
              </button>
            </div>
            {sourceRows.length === 0 ? (
              <p className="text-sm text-slate-500">No leads recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {sourceRows.map(([src, count]) => {
                  const pct = Math.round((count / maxSourceCount) * 100);
                  return (
                    <div key={src} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{src}</span>
                        <span className="font-mono text-slate-600 tabular-nums">{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Recent Interactions</h2>
            </div>
            {recentActivities.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No interactions recorded yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {recentActivities.map((act) => {
                  const cust = customerMap.get(act.CustomerID);
                  return (
                    <li key={act.ActivityID} className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => cust && onSelectCustomer(cust.CustomerID)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {cust?.Name || act.CustomerID}
                          </span>
                          <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                            {act.DateTime.replace('T', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {act.Type} · {act.Result}
                          {act.Notes ? ` — ${act.Notes}` : ''}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
