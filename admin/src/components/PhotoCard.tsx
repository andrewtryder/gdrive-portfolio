import type { PhotoStatus } from "@/lib/types";
import { statusIcon, statusLabel } from "@/lib/statusLabels";

interface PhotoCardProps {
  id: string;
  filename: string;
  thumbnail?: string;
  status: PhotoStatus;
  tags?: string[];
  isSelected?: boolean;
  onToggle: () => void;
}

const dotColor: Record<PhotoStatus, string> = {
  pending: "var(--status-pending)",
  processing: "var(--status-processing)",
  completed: "var(--status-completed)",
  error: "var(--status-error)",
};

export function PhotoCard({
  filename,
  thumbnail,
  status,
  tags,
  isSelected = false,
  onToggle,
}: PhotoCardProps) {
  const ready = status === "completed" && !!thumbnail;

  return (
    <article
      className={`console-photo-card ${isSelected ? "selected" : ""}`}
      onClick={onToggle}
    >
      <div className={`console-media ${ready ? "ready" : ""}`}>
        <span className="console-thumb-badge">
          <span className="console-dot" style={{ color: dotColor[status] }} />
          {statusLabel[status]}
        </span>
        <span className="console-check">✓</span>
        {ready ? (
          <img src={thumbnail} alt={filename} loading="lazy" />
        ) : (
          <div className="console-state-stack">
            <div className="console-state-icon">{statusIcon[status]}</div>
            <div>{statusLabel[status]}</div>
          </div>
        )}
      </div>
      <div className="console-card-meta">
        <div className="console-filename" title={filename}>
          {filename}
        </div>
        <div className="console-meta-line">
          <span>Synced from Drive</span>
        </div>
        <div className="console-tag-row">
          {tags && tags.length > 0 ? (
            tags.slice(0, 3).map((tag, i) => (
              <span
                key={tag}
                className={`console-tag ${i === 0 ? "dark" : ""}`}
              >
                {tag}
              </span>
            ))
          ) : (
            <span className="console-tag gray">Untagged</span>
          )}
        </div>
      </div>
    </article>
  );
}
