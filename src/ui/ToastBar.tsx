import { AlertTriangle, Download, Undo2, X } from 'lucide-react';

interface ToastBarProps {
  undoMessage: string | null;
  onUndo: () => void;
  onDismissUndo: () => void;
  storageWarning: string | null;
  onOpenExport: () => void;
  onDismissStorage: () => void;
}

export function ToastBar({
  undoMessage,
  onUndo,
  onDismissUndo,
  storageWarning,
  onOpenExport,
  onDismissStorage,
}: ToastBarProps) {
  if (!undoMessage && !storageWarning) return null;

  return (
    <div className="no-print pointer-events-none fixed inset-x-3 bottom-4 z-50 mx-auto flex max-w-md flex-col gap-2">
      {storageWarning && (
        <div className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-[#1f1a11] px-3 py-2.5 text-xs text-amber-100 shadow-xl">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1">
            <p className="leading-snug">{storageWarning}</p>
            <button
              type="button"
              onClick={onOpenExport}
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30"
            >
              <Download className="h-3 w-3" />
              Export Backup
            </button>
          </div>
          <button
            type="button"
            onClick={onDismissStorage}
            className="rounded p-1 text-amber-300/70 hover:text-amber-100"
            aria-label="Dismiss storage warning"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {undoMessage && (
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-[#324056] bg-[#1a2232] px-3 py-2.5 text-xs text-[#f0ede6] shadow-xl">
          <span className="truncate">{undoMessage}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#e6b86a] px-2.5 font-semibold text-[#0c1017] hover:bg-[#f0c980]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={onDismissUndo}
              className="rounded p-1 text-[#9aa4b2] hover:text-[#f0ede6]"
              aria-label="Dismiss undo notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
