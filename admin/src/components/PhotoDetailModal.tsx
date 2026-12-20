import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { GeneratedImageLink } from "@/lib/types";
import { verifyImageUrl } from "@/lib/renderLinks";
import { cn } from "@/lib/utils";

interface PhotoDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  photo: {
    id: string;
    filename: string;
    largeUrl?: string;
    tags?: string[];
    collections?: string[];
    sortOrder?: string;
    generatedImages?: GeneratedImageLink[];
  } | null;
  onSave: (patch: {
    tags: string[];
    collections: string[];
    sortOrder: number | null;
  }) => void;
  onGenerate: () => void;
  saving?: boolean;
  generating?: boolean;
}

type LinkCheckState = "pending" | "checking" | "ok" | "missing";

const linkDotClass: Record<LinkCheckState, string> = {
  pending: "bg-status-pending",
  checking: "bg-status-processing animate-pulse",
  ok: "bg-status-completed",
  missing: "bg-status-error",
};

const linkDotTitle: Record<LinkCheckState, string> = {
  pending: "Needs generating",
  checking: "Checking…",
  ok: "Generated",
  missing: "Not generated",
};

function linkState(
  checking: Record<string, LinkCheckState>,
  url: string
): LinkCheckState {
  return checking[url] ?? "pending";
}

export function PhotoDetailModal({
  isOpen,
  onClose,
  photo,
  onSave,
  onGenerate,
  saving = false,
  generating = false,
}: PhotoDetailModalProps) {
  const [tags, setTags] = useState("");
  const [collections, setCollections] = useState("");
  const [sortOrder, setSortOrder] = useState("");
  const [linkChecks, setLinkChecks] = useState<Record<string, LinkCheckState>>(
    {}
  );

  useEffect(() => {
    if (!photo) return;
    setTags(photo.tags?.join(", ") || "");
    setCollections(photo.collections?.join(", ") || "");
    setSortOrder(photo.sortOrder || "");
    setLinkChecks({});
  }, [photo?.id, isOpen]);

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
    if (parsed !== null && !Number.isFinite(parsed)) {
      return;
    }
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

  if (!photo) return null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="photo-detail-dialog !flex flex-col overflow-hidden p-5">
        <div className="flex h-full min-h-0 gap-6">
          <div className="flex w-[420px] shrink-0 flex-col gap-3">
            <div>
              <h2 className="truncate text-base font-semibold">
                {photo.filename}
              </h2>
              <p className="truncate font-mono text-xs text-muted-foreground">
                {photo.id}
              </p>
            </div>

            <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg bg-muted p-3">
              {photo.largeUrl ? (
                <img
                  src={photo.largeUrl}
                  alt={photo.filename}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-sm text-muted-foreground">
                  No preview available
                </span>
              )}
            </div>

            <Button
              variant="outline"
              className="w-full shrink-0"
              onClick={onGenerate}
              disabled={generating}
            >
              {generating ? "Queueing…" : "Generate images"}
            </Button>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-hidden">
            <div className="shrink-0 space-y-3">
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Tags (comma-separated)
                </label>
                <Input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Enter tags..."
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Collections (comma-separated)
                </label>
                <Input
                  value={collections}
                  onChange={(e) => setCollections(e.target.value)}
                  placeholder="Enter collections..."
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Sort Order (blank = none)
                </label>
                <Input
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  placeholder="Enter sort order..."
                  className="mt-1"
                />
              </div>

              <Button className="w-full" onClick={handleSave} disabled={saving}>
                {saving ? "Saving…" : "Save metadata"}
              </Button>
            </div>

            {photo.generatedImages && photo.generatedImages.length > 0 && (
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
                <div className="flex shrink-0 items-center justify-between">
                  <h3 className="text-sm font-semibold">Generated images</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void verifyAllLinks(photo.generatedImages!)}
                  >
                    Verify links
                  </Button>
                </div>
                <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
                  {photo.generatedImages.map((img) => {
                    const state = linkState(linkChecks, img.url);
                    return (
                      <li key={img.name} className="flex items-center gap-2">
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-full",
                            linkDotClass[state]
                          )}
                          title={linkDotTitle[state]}
                        />
                        <a
                          href={img.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={img.url}
                          className="min-w-0 flex-1 truncate text-xs text-primary hover:underline"
                        >
                          {img.name}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
