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
        <div className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[#fdba74] bg-[#fff7ed] px-3 py-2.5 text-xs text-[#7c2d12] shadow-lg">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ea580c]" />
          <div className="flex-1">
            <p className="leading-snug">{storageWarning}</p>
            <button
              type="button"
              onClick={onOpenExport}
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#ea580c] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#c2410c]"
            >
              <Download className="h-3 w-3" />
              Export Backup
            </button>
          </div>
          <button
            type="button"
            onClick={onDismissStorage}
            className="rounded p-1 text-[#c2410c]/70 hover:text-[#7c2d12]"
            aria-label="Dismiss storage warning"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {undoMessage && (
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-[#efc8a6] bg-white px-3 py-2.5 text-xs text-[#2b1d12] shadow-lg">
          <span className="truncate font-medium">{undoMessage}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#ea580c] px-2.5 font-semibold text-white hover:bg-[#c2410c]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={onDismissUndo}
              className="rounded p-1 text-[#84654f] hover:text-[#2b1d12]"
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
