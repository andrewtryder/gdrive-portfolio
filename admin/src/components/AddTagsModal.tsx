import { useMemo, useState } from "react";
import type { GridPhoto } from "@/lib/types";

interface AddTagsModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: GridPhoto[];
  onApply: (tags: string[]) => void;
}

export function AddTagsModal({
  isOpen,
  onClose,
  photos,
  onApply,
}: AddTagsModalProps) {
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Set<string>>(new Set());

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    for (const photo of photos) {
      for (const tag of photo.tags || []) tags.add(tag);
    }
    return [...tags].sort((a, b) => a.localeCompare(b));
  }, [photos]);

  const filtered = availableTags.filter(
    (t) => !search || t.toLowerCase().includes(search.toLowerCase())
  );

  function toggleTag(tag: string) {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }

  function createTag() {
    const val = search.trim();
    if (!val) return;
    setDraft((prev) => new Set(prev).add(val));
    setSearch("");
  }

  function handleApply() {
    if (draft.size === 0) return;
    onApply([...draft]);
    setDraft(new Set());
    setSearch("");
    onClose();
  }

  if (!isOpen) return null;

  return (
    <div
      className="console-modal-backdrop open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="console-modal">
        <div className="console-modal-header">
          <div>
            <h2>Add tags</h2>
            <p>Apply tags to selected photos. Create new tags inline.</p>
          </div>
          <button type="button" className="console-icon-btn" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="console-modal-body">
          <div className="console-row" style={{ alignItems: "stretch" }}>
            <input
              className="console-field"
              style={{ flex: 1 }}
              placeholder="Create or search tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") createTag();
              }}
            />
            <button type="button" className="console-btn" onClick={createTag}>
              Create
            </button>
          </div>

          {filtered.length > 0 && (
            <>
              <div
                className="console-section-label"
                style={{ padding: 0, marginTop: 18 }}
              >
                Suggested
              </div>
              <div className="console-tag-grid">
                {filtered.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`console-tag-option ${draft.has(tag) ? "active" : ""}`}
                    onClick={() => toggleTag(tag)}
                  >
                    <span>{tag}</span>
                    <span>{draft.has(tag) ? "✓" : "+"}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <div
            className="console-row"
            style={{ justifyContent: "flex-end", marginTop: 18 }}
          >
            <button type="button" className="console-btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="console-btn console-btn-primary"
              onClick={handleApply}
              disabled={draft.size === 0}
            >
              Apply tags
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
