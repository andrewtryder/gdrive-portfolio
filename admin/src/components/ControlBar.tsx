import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ArchivedFilter } from "@/lib/types";
import { RefreshCw, Activity, ChevronLeft, ChevronRight } from "lucide-react";

interface ControlBarProps {
  photoCount: number;
  currentPage: number;
  totalPages: number;
  archivedFilter: ArchivedFilter;
  tagFilter: string;
  onSync: () => void;
  onHealth: () => void;
  onReload: () => void;
  onArchivedFilterChange: (filter: ArchivedFilter) => void;
  onTagFilterChange: (tag: string) => void;
  onTagFilterSubmit: () => void;
  onPageChange: (page: number) => void;
}

export function ControlBar({
  photoCount,
  currentPage,
  totalPages,
  archivedFilter,
  tagFilter,
  onSync,
  onHealth,
  onReload,
  onArchivedFilterChange,
  onTagFilterChange,
  onTagFilterSubmit,
  onPageChange,
}: ControlBarProps) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-background px-4 gap-3">
      <div className="flex items-center gap-1.5">
        <Button onClick={onSync} size="sm" className="h-7 gap-1.5 px-3 text-xs">
          <RefreshCw className="size-3" />
          Sync Drive
        </Button>
        <Button
          onClick={onHealth}
          variant="outline"
          size="sm"
          className="h-7 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Activity className="size-3" />
          Health
        </Button>
        <Button
          onClick={onReload}
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
        >
          Reload grid
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Select
          value={archivedFilter}
          onValueChange={(value) =>
            onArchivedFilterChange(value as ArchivedFilter)
          }
        >
          <SelectTrigger className="h-7 w-32 text-xs">
            <SelectValue placeholder="All photos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All photos</SelectItem>
            <SelectItem value="active">Active only</SelectItem>
            <SelectItem value="archived">Archived only</SelectItem>
          </SelectContent>
        </Select>

        <Input
          placeholder="Filter by tag..."
          value={tagFilter}
          onChange={(e) => onTagFilterChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onTagFilterSubmit();
          }}
          className="h-7 w-36 text-xs"
        />

        <span className="text-xs tabular-nums text-muted-foreground">
          {photoCount.toLocaleString()} photos
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="min-w-20 text-center text-xs tabular-nums text-muted-foreground">
          {currentPage} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
