import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Zap, Tag } from "lucide-react";

interface BatchActionBarProps {
  selectedCount: number;
  onGenerateImages: () => void;
  onAddTags: (tags: string) => void;
  onClose: () => void;
}

export function BatchActionBar({
  selectedCount,
  onGenerateImages,
  onAddTags,
  onClose,
}: BatchActionBarProps) {
  const [tagsInput, setTagsInput] = useState("");

  return (
    <div className="fixed bottom-0 left-0 right-0 border-t border-border bg-card shadow-lg animate-in slide-in-from-bottom-4">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium">
            {selectedCount} photo{selectedCount !== 1 ? "s" : ""} selected
          </span>
          <div className="h-5 w-px bg-border" />
          <div className="flex items-center gap-2">
            <Tag className="size-4 text-muted-foreground" />
            <Input
              placeholder="Add tags (comma-separated)"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && tagsInput) {
                  onAddTags(tagsInput);
                  setTagsInput("");
                }
              }}
              className="h-8 w-64"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (tagsInput) {
                onAddTags(tagsInput);
                setTagsInput("");
              }
            }}
            disabled={!tagsInput}
          >
            Add Tags
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onGenerateImages}
            className="gap-2"
          >
            <Zap className="size-4" />
            Generate Images
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose} className="gap-2">
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
