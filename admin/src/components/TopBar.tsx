interface TopBarProps {
  workerHealthy: boolean;
  jobCount: number;
  activeJobCount: number;
  onOpenJobs: () => void;
  onLock?: () => void;
  showLock?: boolean;
}

export function TopBar({
  workerHealthy,
  jobCount,
  activeJobCount,
  onOpenJobs,
  onLock,
  showLock,
}: TopBarProps) {
  return (
    <header className="console-topbar">
      <div className="console-brand">
        <div className="console-brand-mark">
          <img
            src={`${import.meta.env.BASE_URL}gdrive-portfolio-icon.svg`}
            alt="gdrive-portfolio"
            width={30}
            height={30}
          />
        </div>
        <div>
          <div className="console-brand-title">gdrive-portfolio</div>
          <div className="console-brand-subtitle">
            Drive-backed image API admin
          </div>
        </div>
      </div>

      <div className="console-row">
        <span className="console-status-pill">
          <span
            className="console-dot"
            style={{ color: workerHealthy ? "#4ade80" : "#f87171" }}
          />
          {workerHealthy ? "Worker healthy" : "Worker unreachable"}
        </span>
        <button type="button" className="console-btn" onClick={onOpenJobs}>
          Jobs{" "}
          <span className="console-count">{activeJobCount || jobCount}</span>
        </button>
        {showLock && onLock && (
          <button
            type="button"
            className="console-icon-btn"
            onClick={onLock}
            title="Lock"
          >
            ⎋
          </button>
        )}
      </div>
    </header>
  );
}
