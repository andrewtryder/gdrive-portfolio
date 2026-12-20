interface SelectionBarProps {
  selectedCount: number;
  visible: boolean;
  onAddTags: () => void;
  onGenerate: () => void;
  onClear: () => void;
}

export function SelectionBar({
  selectedCount,
  visible,
  onAddTags,
  onGenerate,
  onClear,
}: SelectionBarProps) {
  return (
    <div className={`console-selection-bar ${visible ? "visible" : ""}`}>
      <strong>
        <span>{selectedCount}</span> selected
      </strong>
      <div className="console-row">
        <button
          type="button"
          className="console-btn console-btn-primary"
          onClick={onAddTags}
        >
          Add tags
        </button>
        <button type="button" className="console-btn" onClick={onGenerate}>
          Generate sizes
        </button>
        <button
          type="button"
          className="console-btn console-btn-ghost"
          onClick={onClear}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
