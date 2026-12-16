import { classifyFollowUp } from '../shared/csv.ts';

export function StatusIndicator({ status }: { status: string }) {
  const styles: Record<string, string> = {
    New: 'bg-sky-50 text-sky-800 border-sky-200',
    Pending: 'bg-amber-50 text-amber-800 border-amber-200',
    Interested: 'bg-teal-50 text-teal-800 border-teal-200',
    Converted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
    Scheduled: 'bg-teal-50 text-teal-800 border-teal-200',
    Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
  };

  const cls = styles[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${cls}`}
    >
      {status}
    </span>
  );
}

export function FollowUpText({
  date,
  status,
  todayIso,
}: {
  date: string;
  status: string;
  todayIso: string;
}) {
  if (!date) {
    return <span className="text-slate-400 text-xs font-mono">—</span>;
  }

  const urgency = classifyFollowUp(date, status, todayIso);
  if (urgency === 'overdue') {
    return (
      <span className="text-xs font-medium text-rose-700 whitespace-nowrap tabular-nums font-mono">
        {date} · Overdue
      </span>
    );
  }
  if (urgency === 'today') {
    return (
      <span className="text-xs font-medium text-amber-700 whitespace-nowrap tabular-nums font-mono">
        {date} · Due Today
      </span>
    );
  }
  return (
    <span className="text-xs text-slate-600 whitespace-nowrap tabular-nums font-mono">
      {date}
    </span>
  );
}
