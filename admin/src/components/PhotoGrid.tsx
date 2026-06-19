import { PhotoCard } from "./PhotoCard";
import type { GridPhoto } from "@/lib/types";

interface PhotoGridProps {
  photos: GridPhoto[];
  selectedPhotos: Set<string>;
  compact: boolean;
  onTogglePhoto: (id: string) => void;
}

export function PhotoGrid({
  photos,
  selectedPhotos,
  compact,
  onTogglePhoto,
}: PhotoGridProps) {
  return (
    <div className="console-grid-wrap">
      <div className={`console-photo-grid ${compact ? "compact" : ""}`}>
        {photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            id={photo.id}
            filename={photo.filename}
            thumbnail={photo.thumbnail}
            status={photo.status}
            tags={photo.tags}
            isSelected={selectedPhotos.has(photo.id)}
            onToggle={() => onTogglePhoto(photo.id)}
          />
        ))}
      </div>
      <div className={`console-empty ${photos.length === 0 ? "visible" : ""}`}>
        <h2>No assets match this view</h2>
        <p>Try clearing the search or switching back to all photos.</p>
      </div>
    </div>
  );
}
