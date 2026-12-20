interface BottomStatusProps {
  workerHealthy: boolean;
  activeJobCount: number;
  failureCount: number;
  lastEvent: string;
  consoleOpen: boolean;
  onToggleConsole: () => void;
}

export function BottomStatus({
  workerHealthy,
  activeJobCount,
  failureCount,
  lastEvent,
  consoleOpen,
  onToggleConsole,
}: BottomStatusProps) {
  return (
    <footer className="console-bottom-status">
      <div className="console-status-cluster">
        <span className="console-status-item">
          <span
            className="console-dot"
            style={{ color: workerHealthy ? "#4ade80" : "#f87171" }}
          />
          <span>
            <span className="label">Worker</span>{" "}
            {workerHealthy ? "OK" : "Down"}
          </span>
        </span>
        <span className="console-status-item">
          <span className="label">Queue</span> {activeJobCount} active
        </span>
        <span className="console-status-item">
          <span className="label">Failures</span> {failureCount}
        </span>
        {lastEvent && (
          <span className="console-status-item console-last-event">
            <span className="label">Last event</span> {lastEvent}
          </span>
        )}
      </div>
      <button
        type="button"
        className="console-btn console-btn-ghost"
        style={{ height: 28 }}
        onClick={onToggleConsole}
      >
        {consoleOpen ? "Close Console" : "Open Console"}
      </button>
    </footer>
  );
}
