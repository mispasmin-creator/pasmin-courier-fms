import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { ConfirmationState } from '../types/courier';

interface ConfirmDialogProps {
  state: ConfirmationState | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  state,
  busy,
  onCancel,
  onConfirm,
}) => {
  if (!state || !state.isOpen) return null;

  const iconMap = {
    primary: <Info className="w-5 h-5 text-sky-700" />,
    success: <CheckCircle2 className="w-5 h-5 text-emerald-700" />,
    danger: <AlertTriangle className="w-5 h-5 text-rose-700" />,
  };

  const iconBg = {
    primary: 'bg-sky-50 border-sky-200',
    success: 'bg-emerald-50 border-emerald-200',
    danger: 'bg-rose-50 border-rose-200',
  };

  const confirmBtn = {
    primary: 'bg-sky-700 hover:bg-sky-800 text-white',
    success: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    danger: 'bg-rose-700 hover:bg-rose-800 text-white',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md max-h-[90dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-md border ${iconBg[state.variant]}`}>
              {iconMap[state.variant]}
            </div>
            <h3 className="text-base font-semibold text-slate-950">{state.title}</h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="p-1 text-slate-500 hover:text-slate-900 rounded"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-3">
          <p className="text-sm text-slate-800 leading-relaxed">{state.message}</p>
          {state.detailLines && state.detailLines.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
              {state.detailLines.map((line, i) => (
                <div key={i} className="text-xs text-slate-700 font-mono">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors disabled:opacity-60 ${confirmBtn[state.variant]}`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{state.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
