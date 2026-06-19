import { useMemo, useState } from "react";
import type { JobSummary } from "@/lib/types";
import { formatJobTime } from "@/lib/api";

type JobFilter = "all" | "running" | "queued" | "errors";

interface OperationalConsoleProps {
  isOpen: boolean;
  onClose: () => void;
  jobs: JobSummary[];
  onRefresh: () => void;
}

const FILTERS: { id: JobFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "running", label: "Running" },
  { id: "queued", label: "Queued" },
  { id: "errors", label: "Errors" },
];

function jobStatusLabel(status: string): string {
  switch (status) {
    case "ok":
      return "Complete";
    case "skipped":
      return "Skipped";
    case "error":
      return "Failed";
    case "queued":
      return "Queued";
    case "running":
      return "Running";
    default:
      return status;
  }
}

function jobTypeLabel(type: string): string {
  return type.replace(/_/g, " ");
}

function matchesFilter(job: JobSummary, filter: JobFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "running":
      return job.status === "running";
    case "queued":
      return job.status === "queued";
    case "errors":
      return job.status === "error";
    default:
      return true;
  }
}

export function OperationalConsole({
  isOpen,
  onClose,
  jobs,
  onRefresh,
}: OperationalConsoleProps) {
  const [filter, setFilter] = useState<JobFilter>("all");

  const counts = useMemo(
    () => ({
      all: jobs.length,
      running: jobs.filter((j) => j.status === "running").length,
      queued: jobs.filter((j) => j.status === "queued").length,
      errors: jobs.filter((j) => j.status === "error").length,
    }),
    [jobs]
  );

  const filteredJobs = useMemo(
    () => jobs.filter((job) => matchesFilter(job, filter)),
    [jobs, filter]
  );

  const emptyMessage =
    filter === "all"
      ? "No jobs yet."
      : filter === "running"
        ? "Nothing is running right now."
        : filter === "queued"
          ? "Nothing is waiting in the queue."
          : "No failed jobs.";

  return (
    <section className={`console-panel ${isOpen ? "open" : ""}`}>
      <div className="console-panel-header">
        <div>
          <div className="console-panel-title">Job activity</div>
          <div className="console-panel-subtitle">
            Sync, catalog thumbnails, and rendition jobs
          </div>
        </div>
        <div className="console-row">
          <button
            type="button"
            className="console-btn"
            style={{ height: 32 }}
            onClick={onRefresh}
          >
            Refresh
          </button>
          <button type="button" className="console-icon-btn" onClick={onClose}>
            ×
          </button>
        </div>
      </div>

      <div className="console-filters">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={`console-filter-chip ${filter === id ? "active" : ""} ${id === "errors" && counts.errors > 0 ? "has-errors" : ""}`}
            onClick={() => setFilter(id)}
          >
            {label}
            <span className="console-filter-count">{counts[id]}</span>
          </button>
        ))}
      </div>

      <div className="console-panel-body console-panel-body-jobs">
        {filteredJobs.length === 0 ? (
          <div className="console-job-row">
            <div className="console-job-note">{emptyMessage}</div>
          </div>
        ) : (
          filteredJobs.map((job) => (
            <div key={job.id} className="console-job-row">
              <div className="console-job-head">
                <strong>{jobTypeLabel(job.type)}</strong>
                <span
                  className={`console-job-status console-job-status-${job.status}`}
                >
                  {jobStatusLabel(job.status)}
                </span>
              </div>
              <div className="console-job-note">
                {job.filename
                  ? `${job.filename} · ${job.label}`
                  : job.label || job.type}
                {" · "}
                {formatJobTime(job.createdAt)}
              </div>
              {job.status === "error" && job.error && (
                <div className="console-job-error">{job.error}</div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
