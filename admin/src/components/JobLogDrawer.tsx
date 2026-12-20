import { cn } from "@/lib/utils";
import { ChevronUp, ChevronDown, RefreshCw } from "lucide-react";

interface JobLogEntry {
  id: string;
  timestamp: string;
  status: "success" | "error" | "warning";
  message: string;
  details?: string;
}

interface JobLogDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  entries: JobLogEntry[];
  onRefresh?: () => void;
  onHide?: () => void;
}

const statusDot: Record<string, string> = {
  success: "bg-emerald-400",
  error: "bg-red-400",
  warning: "bg-yellow-400",
};

export function JobLogDrawer({
  isOpen,
  onOpenChange,
  entries,
  onRefresh,
}: JobLogDrawerProps) {
  const errorCount = entries.filter((e) => e.status === "error").length;

  return (
    <div className="shrink-0 border-t border-border bg-card">
      {/* Toggle bar */}
      <button
        onClick={() => onOpenChange(!isOpen)}
        className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-accent"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Job log
          </span>
          {entries.length > 0 && (
            <span
              className={cn(
                "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold",
                errorCount > 0
                  ? "bg-red-500/20 text-red-400"
                  : "bg-emerald-500/20 text-emerald-400"
              )}
            >
              {entries.length}
            </span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {onRefresh && isOpen && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRefresh();
              }}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className="size-3" />
            </button>
          )}
          {isOpen ? (
            <ChevronDown className="size-3.5 text-muted-foreground" />
          ) : (
            <ChevronUp className="size-3.5 text-muted-foreground" />
          )}
        </div>
      </button>

      {/* Log entries */}
      {isOpen && (
        <div className="max-h-44 overflow-y-auto border-t border-border">
          {entries.length === 0 ? (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              No jobs recorded yet.
            </p>
          ) : (
            <table className="w-full text-xs">
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-border/50 last:border-0 hover:bg-accent/50"
                  >
                    <td className="w-20 py-2 pl-4 font-mono text-muted-foreground/60">
                      {entry.timestamp}
                    </td>
                    <td className="w-6 py-2 pl-2">
                      <span
                        className={cn(
                          "inline-block size-1.5 rounded-full",
                          statusDot[entry.status]
                        )}
                      />
                    </td>
                    <td className="py-2 pl-2 text-muted-foreground">
                      {entry.message}
                    </td>
                    <td className="py-2 pl-4 pr-4 font-mono text-muted-foreground/60">
                      {entry.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
