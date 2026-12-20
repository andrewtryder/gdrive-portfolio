import type { GridPhoto } from "@/lib/types";
import {
  matchesLibraryFilter,
  statusLabel,
  type LibraryFilter,
} from "@/lib/statusLabels";

interface SidebarProps {
  photos: GridPhoto[];
  total: number;
  libraryFilter: LibraryFilter;
  activeTag: string | null;
  onLibraryFilterChange: (filter: LibraryFilter) => void;
  onTagChange: (tag: string | null) => void;
}

function countByFilter(photos: GridPhoto[], filter: LibraryFilter): number {
  return photos.filter((p) => matchesLibraryFilter(p.status, p.tags, filter))
    .length;
}

export function Sidebar({
  photos,
  total,
  libraryFilter,
  activeTag,
  onLibraryFilterChange,
  onTagChange,
}: SidebarProps) {
  const tagCounts = new Map<string, number>();
  for (const photo of photos) {
    for (const tag of photo.tags || []) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
  }
  const sortedTags = [...tagCounts.entries()].sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  const libraryItems: { id: LibraryFilter; label: string; count: number }[] = [
    { id: "all", label: "All photos", count: total },
    {
      id: "ready",
      label: statusLabel.completed,
      count: countByFilter(photos, "ready"),
    },
    {
      id: "missing",
      label: statusLabel.pending,
      count: countByFilter(photos, "missing"),
    },
    {
      id: "processing",
      label: statusLabel.processing,
      count: countByFilter(photos, "processing"),
    },
    {
      id: "failed",
      label: statusLabel.error,
      count: countByFilter(photos, "failed"),
    },
    {
      id: "untagged",
      label: "Untagged",
      count: countByFilter(photos, "untagged"),
    },
  ];

  return (
    <aside className="console-sidebar">
      <div className="console-sidebar-section">
        <div className="console-section-label">Library</div>
        {libraryItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`console-nav-item ${libraryFilter === item.id && !activeTag ? "active" : ""}`}
            onClick={() => {
              onLibraryFilterChange(item.id);
              onTagChange(null);
            }}
          >
            <span>{item.label}</span>
            <span className="console-count">{item.count}</span>
          </button>
        ))}
      </div>

      {sortedTags.length > 0 && (
        <div className="console-sidebar-section">
          <div className="console-section-label">Tags</div>
          {sortedTags.map(([tag, count]) => (
            <button
              key={tag}
              type="button"
              className={`console-nav-item ${activeTag === tag ? "active" : ""}`}
              onClick={() => {
                onTagChange(activeTag === tag ? null : tag);
                onLibraryFilterChange("all");
              }}
            >
              <span>{tag}</span>
              <span className="console-count">{count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="console-sidebar-section">
        <div className="console-section-label">Drive</div>
        <div className="console-nav-item" style={{ cursor: "default" }}>
          <span>Catalog</span>
          <span style={{ color: "var(--ink-3)", fontSize: 12 }}>D1 cache</span>
        </div>
        <div className="console-nav-item" style={{ cursor: "default" }}>
          <span>Source</span>
          <span style={{ color: "var(--ink-3)", fontSize: 12 }}>
            Google Drive
          </span>
        </div>
      </div>
    </aside>
  );
}
