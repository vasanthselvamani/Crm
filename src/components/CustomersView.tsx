import { MessageSquare, Phone, Plus, Search } from 'lucide-react';
import { filterCustomers, sortCustomers } from '../shared/csv.ts';
import type { AppConfig, Customer } from '../shared/types.ts';
import { FollowUpText, StatusIndicator } from './StatusText.tsx';

interface CustomersViewProps {
  customers: Customer[];
  config: AppConfig;
  todayIso: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusFilterChange: (s: string) => void;
  sortBy: 'newest' | 'name' | 'followup';
  onSortChange: (s: 'newest' | 'name' | 'followup') => void;
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
  onOpenWhatsApp: (customer: Customer) => void;
}

export function CustomersView({
  customers,
  config,
  todayIso,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortChange,
  onSelectCustomer,
  onOpenAddCustomer,
  onOpenWhatsApp,
}: CustomersViewProps) {
  const filtered = sortCustomers(
    filterCustomers(customers, searchQuery, statusFilter, todayIso),
    sortBy
  );

  const filterOptions = [
    { key: 'All', label: 'All' },
    { key: 'DueFollowUp', label: 'Due Follow-up' },
    ...config.statuses.map((s) => ({ key: s, label: s })),
  ];

  return (
    <div className="space-y-4">
      {/* Search, Filter & Sort Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Filter customers"
              placeholder="Search name, mobile, CUS ID, or remarks..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-customers" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              Sort by
            </label>
            <select
              id="sort-customers"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as 'newest' | 'name' | 'followup')}
              className="h-10 px-3 rounded-lg border border-slate-300 text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="newest">Newest Added</option>
              <option value="followup">Next Follow-up</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filterOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onStatusFilterChange(opt.key)}
              className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
                statusFilter === opt.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-white border border-slate-200 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            {customers.length === 0
              ? 'No customers recorded yet.'
              : 'No customers match your search or filter.'}
          </p>
          <p className="text-xs text-slate-500">
            {customers.length === 0
              ? 'Add your first lead to start tracking calls, WhatsApp messages, and appointments.'
              : 'Try clearing the search query or switching back to All customers.'}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onStatusFilterChange('All');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Customer
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <div className="hidden md:block rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Next Follow-up</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((cust) => (
                    <tr
                      key={cust.CustomerID}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {cust.CustomerID}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(cust.CustomerID)}
                          className="text-left group"
                        >
                          <span className="font-medium text-slate-900 group-hover:text-teal-700 block">
                            {cust.Name}
                          </span>
                          <span className="text-xs text-slate-500 block">
                            {cust.Type} · {cust.Source}
                            {cust.AssignedTo ? ` · ${cust.AssignedTo}` : ''}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {cust.Mobile}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusIndicator status={cust.Status} />
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <FollowUpText
                          date={cust.NextFollowUp}
                          status={cust.Status}
                          todayIso={todayIso}
                        />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`tel:${cust.Mobile}`}
                            aria-label={`Call ${cust.Name}`}
                            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Call
                          </a>
                          <button
                            type="button"
                            onClick={() => onOpenWhatsApp(cust)}
                            aria-label={`WhatsApp ${cust.Name}`}
                            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(cust.CustomerID)}
                            className="h-8 px-3 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100"
                          >
                            Open
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((cust) => (
              <div
                key={cust.CustomerID}
                className="p-4 rounded-xl bg-white border border-slate-200 space-y-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectCustomer(cust.CustomerID)}
                  className="w-full text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{cust.CustomerID}</span>
                    <StatusIndicator status={cust.Status} />
                  </div>
                  <p className="text-base font-semibold text-slate-900 mt-1">{cust.Name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {cust.Mobile} · {cust.Type} · {cust.Source}
                  </p>
                  <div className="mt-1.5">
                    <FollowUpText
                      date={cust.NextFollowUp}
                      status={cust.Status}
                      todayIso={todayIso}
                    />
                  </div>
                </button>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={`tel:${cust.Mobile}`}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenWhatsApp(cust)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(cust.CustomerID)}
                    className="min-h-[44px] inline-flex items-center justify-center text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
