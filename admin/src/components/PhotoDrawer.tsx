import { useEffect, useState } from "react";
import type { DetailPhoto, GeneratedImageLink, GridPhoto } from "@/lib/types";
import { statusLabel } from "@/lib/statusLabels";
import { verifyImageUrl } from "@/lib/renderLinks";

interface PhotoDrawerProps {
  selectedPhotos: GridPhoto[];
  detailPhoto: DetailPhoto | null;
  onClose: () => void;
  onAddTags: () => void;
  onGenerate: (ids: string[]) => void;
  onSave: (patch: {
    tags: string[];
    collections: string[];
    sortOrder: number | null;
  }) => void;
  saving?: boolean;
  generating?: boolean;
}

type LinkCheckState = "pending" | "checking" | "ok" | "missing";

const linkDotColor: Record<LinkCheckState, string> = {
  pending: "var(--status-pending)",
  checking: "var(--status-processing)",
  ok: "var(--status-completed)",
  missing: "var(--status-error)",
};

export function PhotoDrawer({
  selectedPhotos,
  detailPhoto,
  onClose,
  onAddTags,
  onGenerate,
  onSave,
  saving = false,
  generating = false,
}: PhotoDrawerProps) {
  const [tags, setTags] = useState("");
  const [collections, setCollections] = useState("");
  const [sortOrder, setSortOrder] = useState("");
  const [linkChecks, setLinkChecks] = useState<Record<string, LinkCheckState>>(
    {}
  );

  useEffect(() => {
    if (!detailPhoto) return;
    setTags(detailPhoto.tags?.join(", ") || "");
    setCollections(detailPhoto.collections?.join(", ") || "");
    setSortOrder(detailPhoto.sortOrder || "");
    setLinkChecks({});
  }, [detailPhoto?.id]);

  async function verifyAllLinks(images: GeneratedImageLink[]) {
    const next: Record<string, LinkCheckState> = {};
    for (const img of images) {
      next[img.url] = "checking";
      setLinkChecks({ ...next });
      const ok = await verifyImageUrl(img.url);
      next[img.url] = ok ? "ok" : "missing";
      setLinkChecks({ ...next });
    }
  }

  function handleSave() {
    const sortRaw = sortOrder.trim();
    const parsed = sortRaw === "" ? null : Number.parseInt(sortRaw, 10);
    if (parsed !== null && !Number.isFinite(parsed)) return;
    onSave({
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      collections: collections
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      sortOrder: parsed,
    });
  }

  if (selectedPhotos.length === 0) return null;

  if (selectedPhotos.length > 1) {
    const missing = selectedPhotos.filter((p) => p.status === "pending").length;
    const untagged = selectedPhotos.filter((p) => !p.tags?.length).length;

    return (
      <aside className="console-drawer">
        <div className="console-drawer-header">
          <div>
            <div className="console-drawer-title">
              {selectedPhotos.length} photos selected
            </div>
            <div className="console-drawer-subtitle">Bulk editing mode</div>
          </div>
          <button type="button" className="console-icon-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="console-drawer-section" style={{ borderTop: 0 }}>
          <h3>Selection summary</h3>
          <div className="console-kv">
            <span>Selected</span>
            <span>{selectedPhotos.length}</span>
          </div>
          <div className="console-kv">
            <span>No thumbnail</span>
            <span>{missing}</span>
          </div>
          <div className="console-kv">
            <span>Untagged</span>
            <span>{untagged}</span>
          </div>
        </div>

        <div className="console-drawer-section">
          <h3>Bulk actions</h3>
          <div style={{ display: "grid", gap: 8 }}>
            <button
              type="button"
              className="console-btn console-btn-primary"
              onClick={onAddTags}
            >
              Add tags to selection
            </button>
            <button
              type="button"
              className="console-btn"
              disabled={generating}
              onClick={() => onGenerate(selectedPhotos.map((p) => p.id))}
            >
              {generating ? "Queueing…" : "Generate thumbnails and sizes"}
            </button>
          </div>
        </div>
      </aside>
    );
  }

  const photo = detailPhoto || selectedPhotos[0];
  const ready = photo.status === "completed" && !!photo.thumbnail;

  return (
    <aside className="console-drawer">
      <div className="console-drawer-header">
        <div>
          <div className="console-drawer-title">Photo details</div>
          <div className="console-drawer-subtitle">{photo.filename}</div>
        </div>
        <button type="button" className="console-icon-btn" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="console-drawer-preview">
        {ready && photo.thumbnail ? (
          <img src={photo.thumbnail} alt={photo.filename} />
        ) : (
          statusLabel[photo.status]
        )}
      </div>

      <div className="console-drawer-section" style={{ borderTop: 0 }}>
        <h3>Metadata</h3>
        <div className="console-kv">
          <span>Status</span>
          <span>{statusLabel[photo.status]}</span>
        </div>
        <div className="console-kv">
          <span>Drive ID</span>
          <span style={{ wordBreak: "break-all" }}>{photo.id}</span>
        </div>
      </div>

      <div className="console-drawer-section">
        <h3>Tags</h3>
        <input
          className="console-field"
          style={{ width: "100%", marginBottom: 8 }}
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="Comma-separated tags"
        />
        <input
          className="console-field"
          style={{ width: "100%", marginBottom: 8 }}
          value={collections}
          onChange={(e) => setCollections(e.target.value)}
          placeholder="Comma-separated collections"
        />
        <input
          className="console-field"
          style={{ width: "100%", marginBottom: 8 }}
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          placeholder="Sort order (blank = none)"
        />
        <button
          type="button"
          className="console-btn console-btn-primary"
          style={{ width: "100%", marginBottom: 8 }}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save metadata"}
        </button>
        <button type="button" className="console-btn" onClick={onAddTags}>
          Add tags
        </button>
      </div>

      {detailPhoto?.generatedImages &&
        detailPhoto.generatedImages.length > 0 && (
          <div className="console-drawer-section">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <h3 style={{ margin: 0 }}>Renditions</h3>
              <button
                type="button"
                className="console-btn console-btn-ghost"
                style={{ height: 28, fontSize: 11 }}
                onClick={() =>
                  void verifyAllLinks(detailPhoto.generatedImages!)
                }
              >
                Verify links
              </button>
            </div>
            {detailPhoto.generatedImages.map((img) => {
              const state = linkChecks[img.url] ?? "pending";
              return (
                <div key={img.name} className="console-rendition">
                  <div>
                    <strong>{img.name}</strong>
                    <span>
                      <span
                        className="console-link-dot"
                        style={{
                          display: "inline-block",
                          marginRight: 6,
                          background: linkDotColor[state],
                        }}
                      />
                      {state === "ok"
                        ? "Available through API"
                        : state === "missing"
                          ? "Not generated"
                          : state === "checking"
                            ? "Checking…"
                            : "Pending thumbnail pipeline"}
                    </span>
                  </div>
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="console-btn"
                    style={{ height: 28, fontSize: 11, padding: "0 9px" }}
                  >
                    Open
                  </a>
                </div>
              );
            })}
          </div>
        )}

      <div className="console-drawer-section">
        <h3>Actions</h3>
        <div className="console-row" style={{ flexWrap: "wrap" }}>
          <button
            type="button"
            className="console-btn console-btn-primary"
            disabled={generating}
            onClick={() => onGenerate([photo.id])}
          >
            {generating ? "Queueing…" : "Generate sizes"}
          </button>
        </div>
      </div>
    </aside>
  );
}
