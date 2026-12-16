import { useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, MessageSquare, Phone, Plus, X } from 'lucide-react';
import { classifyFollowUp } from '../shared/csv.ts';
import type { Appointment, Customer } from '../shared/types.ts';
import { FollowUpText, StatusIndicator } from './StatusText.tsx';

interface TasksAndCalendarViewProps {
  mode: 'followups' | 'appointments';
  customers: Customer[];
  appointments: Appointment[];
  todayIso: string;
  onSelectCustomer: (customerId: string) => void;
  onOpenWhatsApp: (customer: Customer) => void;
  onOpenFeedback: (customer: Customer) => void;
  onOpenAppointmentModal: () => void;
  onUpdateAppointmentStatus: (appointmentId: string, status: string) => Promise<void>;
}

export function TasksAndCalendarView({
  mode,
  customers,
  appointments,
  todayIso,
  onSelectCustomer,
  onOpenWhatsApp,
  onOpenFeedback,
  onOpenAppointmentModal,
  onUpdateAppointmentStatus,
}: TasksAndCalendarViewProps) {
  const [calendarMode, setCalendarMode] = useState<'list' | 'calendar'>('list');
  const [monthOffset, setMonthOffset] = useState(0);

  const customerMap = new Map(customers.map((c) => [c.CustomerID, c]));

  const dueFollowUps = customers
    .filter((c) => {
      const u = classifyFollowUp(c.NextFollowUp, c.Status, todayIso);
      return u === 'overdue' || u === 'today';
    })
    .sort((a, b) => a.NextFollowUp.localeCompare(b.NextFollowUp));

  const upcomingFollowUps = customers
    .filter((c) => classifyFollowUp(c.NextFollowUp, c.Status, todayIso) === 'upcoming')
    .sort((a, b) => a.NextFollowUp.localeCompare(b.NextFollowUp));

  const sortedAppointments = [...appointments].sort((a, b) =>
    a.DateTime.localeCompare(b.DateTime)
  );

  // Calendar grid helper
  const [baseYear, baseMonth] = todayIso.split('-').map((n) => Number.parseInt(n, 10));
  const viewDate = new Date(baseYear, baseMonth - 1 + monthOffset, 1);
  const viewYear = viewDate.getFullYear();
  const viewMonthIdx = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(viewYear, viewMonthIdx + 1, 0).getDate();
  const startWeekday = viewDate.getDay();

  const calendarCells: Array<{ day: number | null; iso?: string }> = [];
  for (let i = 0; i < startWeekday; i += 1) calendarCells.push({ day: null });
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${viewYear}-${String(viewMonthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarCells.push({ day: d, iso });
  }

  if (mode === 'followups') {
    return (
      <div className="space-y-6">
        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Due Today & Overdue ({dueFollowUps.length})
              </h2>
              <p className="text-xs text-slate-500">
                Customers requiring immediate follow-up contact
              </p>
            </div>
          </div>

          {dueFollowUps.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              No overdue or due-today follow-ups remaining.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {dueFollowUps.map((cust) => (
                <li
                  key={cust.CustomerID}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(cust.CustomerID)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900">{cust.Name}</span>
                      <span className="text-xs font-mono text-slate-400">{cust.CustomerID}</span>
                      <StatusIndicator status={cust.Status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      <span className="font-mono">{cust.Mobile}</span> ·{' '}
                      <FollowUpText
                        date={cust.NextFollowUp}
                        status={cust.Status}
                        todayIso={todayIso}
                      />
                    </p>
                    {cust.Remarks && (
                      <p className="text-xs text-slate-600 mt-1 truncate">{cust.Remarks}</p>
                    )}
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`tel:${cust.Mobile}`}
                      className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenWhatsApp(cust)}
                      className="min-h-[40px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFeedback(cust)}
                      className="min-h-[40px] px-3 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                    >
                      Log Feedback
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Upcoming Follow-ups ({upcomingFollowUps.length})
            </h2>
          </div>
          {upcomingFollowUps.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No upcoming follow-ups scheduled.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {upcomingFollowUps.map((cust) => (
                <li
                  key={cust.CustomerID}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(cust.CustomerID)}
                    className="text-left min-w-0 flex-1"
                  >
                    <span className="text-sm font-medium text-slate-900">{cust.Name}</span>
                    <span className="text-xs text-slate-500 ml-2 font-mono">{cust.Mobile}</span>
                  </button>
                  <FollowUpText
                    date={cust.NextFollowUp}
                    status={cust.Status}
                    todayIso={todayIso}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white border border-slate-200">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setCalendarMode('list')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              calendarMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Schedule List
          </button>
          <button
            type="button"
            onClick={() => setCalendarMode('calendar')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              calendarMode === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Month Grid
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAppointmentModal}
          className="min-h-[38px] px-4 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Book Appointment
        </button>
      </div>

      {calendarMode === 'list' ? (
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          {sortedAppointments.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-600">No appointments booked yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {sortedAppointments.map((apt) => {
                const cust = customerMap.get(apt.CustomerID);
                return (
                  <li
                    key={apt.AppointmentID}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <button
                      type="button"
                      onClick={() => cust && onSelectCustomer(cust.CustomerID)}
                      className="text-left min-w-0 flex-1 space-y-1"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-slate-500">
                          {apt.AppointmentID}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {cust?.Name || apt.CustomerID}
                        </span>
                        <StatusIndicator status={apt.Status} />
                      </div>
                      <p className="text-sm text-slate-700">{apt.Purpose}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {apt.DateTime.replace('T', ' ')} · {apt.Location}
                      </p>
                    </button>

                    {apt.Status === 'Scheduled' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAppointmentStatus(apt.AppointmentID, 'Completed')
                          }
                          className="min-h-[38px] px-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Complete
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateAppointmentStatus(apt.AppointmentID, 'Cancelled')
                          }
                          className="min-h-[38px] px-3 inline-flex items-center gap-1 text-xs font-medium text-rose-700 bg-white border border-slate-300 rounded-lg hover:bg-rose-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">{monthLabel}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset(0)}
                className="px-3 h-9 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[640px] space-y-2">
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.iso) {
                    return (
                      <div key={`empty-${idx}`} className="min-h-[84px] bg-slate-50/60 rounded-lg" />
                    );
                  }
                  const dayApts = appointments
                    .filter((a) => a.DateTime.startsWith(cell.iso!))
                    .sort((a, b) => a.DateTime.localeCompare(b.DateTime));
                  const isToday = cell.iso === todayIso;
                  return (
                    <div
                      key={cell.iso}
                      className={`min-h-[84px] p-1.5 rounded-lg border text-left ${
                        isToday ? 'border-teal-500 bg-teal-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isToday ? 'font-bold text-teal-800' : 'text-slate-500'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayApts.map((apt) => {
                          const cust = customerMap.get(apt.CustomerID);
                          return (
                            <button
                              key={apt.AppointmentID}
                              type="button"
                              onClick={() => cust && onSelectCustomer(cust.CustomerID)}
                              className="w-full text-left px-1.5 py-0.5 rounded text-[11px] bg-teal-50 border border-teal-200 text-teal-900 truncate hover:bg-teal-100"
                              title={`${apt.DateTime.slice(11, 16)} ${cust?.Name || apt.CustomerID} — ${apt.Purpose}`}
                            >
                              {apt.DateTime.slice(11, 16)} {cust?.Name || apt.CustomerID}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
