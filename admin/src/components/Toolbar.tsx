import type { ArchivedFilter } from "@/lib/types";

interface ToolbarProps {
  total: number;
  visibleCount: number;
  missingCount: number;
  search: string;
  archivedFilter: ArchivedFilter;
  compact: boolean;
  currentPage: number;
  totalPages: number;
  onSearchChange: (value: string) => void;
  onArchivedFilterChange: (filter: ArchivedFilter) => void;
  onSync: () => void;
  onGenerateMissing: () => void;
  onToggleCompact: () => void;
  onReload: () => void;
  onPageChange: (page: number) => void;
}

export function Toolbar({
  total,
  visibleCount,
  missingCount,
  search,
  archivedFilter,
  compact,
  currentPage,
  totalPages,
  onSearchChange,
  onArchivedFilterChange,
  onSync,
  onGenerateMissing,
  onToggleCompact,
  onReload,
  onPageChange,
}: ToolbarProps) {
  return (
    <section className="console-toolbar">
      <div className="console-row">
        <div className="console-toolbar-title">
          <strong>Photo Library</strong>
          <span>
            {total.toLocaleString()} synced files ·{" "}
            {missingCount.toLocaleString()} missing thumbnails on this page
          </span>
        </div>
        <button
          type="button"
          className="console-btn console-btn-primary"
          onClick={onSync}
        >
          Sync Drive
        </button>
        <button
          type="button"
          className="console-btn"
          onClick={onGenerateMissing}
        >
          Generate Missing Thumbnails
        </button>
        <button
          type="button"
          className="console-btn console-btn-ghost"
          onClick={onReload}
        >
          Reload
        </button>
      </div>

      <div className="console-row">
        <input
          className="console-field"
          style={{ minWidth: 245 }}
          placeholder="Search filename, tag, status..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <select
          className="console-field"
          style={{ minWidth: 150, color: "var(--ink-2)" }}
          value={archivedFilter}
          onChange={(e) =>
            onArchivedFilterChange(e.target.value as ArchivedFilter)
          }
        >
          <option value="all">All photos</option>
          <option value="active">Active only</option>
          <option value="archived">Archived only</option>
        </select>
        <span className="console-count">
          {currentPage}/{totalPages}
        </span>
        <button
          type="button"
          className="console-icon-btn"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="console-icon-btn"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          ›
        </button>
        <button type="button" className="console-btn" onClick={onToggleCompact}>
          {compact ? "Comfortable" : "Compact"}
        </button>
        <span style={{ color: "var(--ink-3)", fontSize: 12 }}>
          {visibleCount} visible
        </span>
      </div>
    </section>
  );
}
