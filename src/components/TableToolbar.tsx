import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
} from 'lucide-react';

export interface TableFilterState {
  search: string;
  status: string;
  company: string;
  department: string;
  fromDate: string;
  toDate: string;
}

interface TableToolbarProps {
  filters: TableFilterState;
  onChange: (next: TableFilterState) => void;
  statusOptions?: string[];
  companies?: string[];
  departments?: string[];
  onExportExcel?: () => void;
  onExportPdf?: () => void;
  totalCount: number;
  placeholder?: string;
}

export const TableToolbar: React.FC<TableToolbarProps> = ({
  filters,
  onChange,
  statusOptions = [],
  companies = [],
  departments = [],
  onExportExcel,
  onExportPdf,
  totalCount,
  placeholder = 'Search by Request ID, employee, vendor, receiver, bill or voucher...',
}) => {
  const hasFilters =
    filters.search ||
    filters.status ||
    filters.company ||
    filters.department ||
    filters.fromDate ||
    filters.toDate;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder={placeholder}
            className="w-full pl-9 pr-3 py-2 text-sm text-slate-950 bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:border-sky-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-600 tabular-nums px-1">
            {totalCount} {totalCount === 1 ? 'record' : 'records'}
          </span>
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          )}
          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {statusOptions.length > 0 && (
          <select
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
            className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:border-sky-600 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        {companies.length > 0 && (
          <select
            value={filters.company}
            onChange={(e) => onChange({ ...filters, company: e.target.value })}
            className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:border-sky-600 focus:outline-none"
          >
            <option value="">All Companies</option>
            {companies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}

        {departments.length > 0 && (
          <select
            value={filters.department}
            onChange={(e) => onChange({ ...filters, department: e.target.value })}
            className="px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-md focus:border-sky-600 focus:outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 whitespace-nowrap">From</span>
          <input
            type="date"
            value={filters.fromDate}
            onChange={(e) => onChange({ ...filters, fromDate: e.target.value })}
            className="w-full px-2 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-200 rounded-md focus:border-sky-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 whitespace-nowrap">To</span>
          <input
            type="date"
            value={filters.toDate}
            onChange={(e) => onChange({ ...filters, toDate: e.target.value })}
            className="w-full px-2 py-1.5 text-xs font-mono text-slate-900 bg-white border border-slate-200 rounded-md focus:border-sky-600 focus:outline-none"
          />
          {hasFilters && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  search: '',
                  status: '',
                  company: '',
                  department: '',
                  fromDate: '',
                  toDate: '',
                })
              }
              title="Reset filters"
              className="p-1.5 text-slate-600 hover:text-slate-950 bg-slate-100 rounded-md shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-700">
      <div className="tabular-nums">
        Showing <span className="font-semibold text-slate-950">{start}</span> to{' '}
        <span className="font-semibold text-slate-950">{end}</span> of{' '}
        <span className="font-semibold text-slate-950">{totalItems}</span> entries
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>
        <span className="px-2 font-mono tabular-nums text-slate-900">
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
