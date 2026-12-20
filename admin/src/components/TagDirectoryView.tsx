import { useState } from "react";
import { ChevronRight, ChevronDown, Images } from "lucide-react";
import { PhotoCard } from "./PhotoCard";

interface Photo {
  id: string;
  filename: string;
  thumbnail?: string;
  status: "pending" | "processing" | "completed" | "error";
  tags?: string[];
}

interface TagDirectoryViewProps {
  photos: Photo[];
  onPhotoClick: (photo: Photo) => void;
  selectionMode?: boolean;
  selectedPhotos?: Set<string>;
  onSelectionChange?: (id: string, selected: boolean) => void;
}

export function TagDirectoryView({
  photos,
  onPhotoClick,
  selectionMode = false,
  selectedPhotos = new Set(),
  onSelectionChange,
}: TagDirectoryViewProps) {
  const [expandedTags, setExpandedTags] = useState<Set<string>>(new Set());

  // Group photos by tags
  const tagMap = new Map<string, Photo[]>();
  const untaggedPhotos: Photo[] = [];

  photos.forEach((photo) => {
    if (photo.tags && photo.tags.length > 0) {
      photo.tags.forEach((tag) => {
        if (!tagMap.has(tag)) {
          tagMap.set(tag, []);
        }
        tagMap.get(tag)!.push(photo);
      });
    } else {
      untaggedPhotos.push(photo);
    }
  });

  const sortedTags = Array.from(tagMap.keys()).sort();
  const untaggedCount = untaggedPhotos.length;

  const toggleTag = (tag: string) => {
    const newSet = new Set(expandedTags);
    if (newSet.has(tag)) {
      newSet.delete(tag);
    } else {
      newSet.add(tag);
    }
    setExpandedTags(newSet);
  };

  return (
    <div className="space-y-4 p-4">
      <div className="text-sm text-muted-foreground mb-6">
        Browsing {photos.length} photos organized by tags
      </div>

      {/* Untagged Photos Section */}
      {untaggedCount > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          <button
            onClick={() => toggleTag("__untagged__")}
            className="w-full flex items-center gap-3 p-4 hover:bg-muted transition-colors bg-muted/50"
          >
            {expandedTags.has("__untagged__") ? (
              <ChevronDown className="size-4" />
            ) : (
              <ChevronRight className="size-4" />
            )}
            <div className="flex items-center gap-2 flex-1">
              <Images className="size-4 text-muted-foreground" />
              <span className="font-medium">Untagged</span>
              <span className="text-xs bg-muted-foreground/20 px-2 py-0.5 rounded">
                {untaggedCount}
              </span>
            </div>
          </button>

          {expandedTags.has("__untagged__") && (
            <div className="border-t border-border p-4 bg-background">
              <div className="grid grid-cols-7 gap-4">
                {untaggedPhotos.map((photo) => (
                  <PhotoCard
                    key={photo.id}
                    {...photo}
                    onClick={() => onPhotoClick(photo)}
                    isSelected={selectedPhotos.has(photo.id)}
                    onSelectionChange={(selected) =>
                      onSelectionChange?.(photo.id, selected)
                    }
                    selectionMode={selectionMode}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tagged Photos Sections */}
      {sortedTags.map((tag) => {
        const tagPhotos = tagMap.get(tag) || [];
        return (
          <div
            key={tag}
            className="border border-border rounded-lg overflow-hidden"
          >
            <button
              onClick={() => toggleTag(tag)}
              className="w-full flex items-center gap-3 p-4 hover:bg-muted transition-colors bg-muted/50"
            >
              {expandedTags.has(tag) ? (
                <ChevronDown className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
              <div className="flex items-center gap-2 flex-1">
                <span className="font-medium capitalize">{tag}</span>
                <span className="text-xs bg-muted-foreground/20 px-2 py-0.5 rounded">
                  {tagPhotos.length}
                </span>
              </div>
            </button>

            {expandedTags.has(tag) && (
              <div className="border-t border-border p-4 bg-background">
                <div className="grid grid-cols-7 gap-4">
                  {tagPhotos.map((photo) => (
                    <PhotoCard
                      key={photo.id}
                      {...photo}
                      onClick={() => onPhotoClick(photo)}
                      isSelected={selectedPhotos.has(photo.id)}
                      onSelectionChange={(selected) =>
                        onSelectionChange?.(photo.id, selected)
                      }
                      selectionMode={selectionMode}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {sortedTags.length === 0 && untaggedCount === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No photos to display
        </div>
      )}
    </div>
  );
}
