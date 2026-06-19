import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AddTagsModal } from "@/components/AddTagsModal";
import { AuthScreen } from "@/components/AuthScreen";
import { BottomStatus } from "@/components/BottomStatus";
import { OperationalConsole } from "@/components/OperationalConsole";
import { PhotoDrawer } from "@/components/PhotoDrawer";
import { PhotoGrid } from "@/components/PhotoGrid";
import { SelectionBar } from "@/components/SelectionBar";
import { Sidebar } from "@/components/Sidebar";
import { Toast } from "@/components/Toast";
import { Toolbar } from "@/components/Toolbar";
import { TopBar } from "@/components/TopBar";
import {
  checkHealth,
  clearAdminToken,
  enqueueActions,
  formatJobTime,
  getAdminToken,
  loadJobs,
  loadPhotos,
  verifyAdmin,
} from "@/lib/api";
import { PAGE_SIZE } from "@/lib/constants";
import { photoStatusFromJobs } from "@/lib/photoStatus";
import {
  getRenderLinksForPhoto,
  placeholderThumb,
} from "@/lib/renderLinks";
import {
  matchesLibraryFilter,
  type LibraryFilter,
} from "@/lib/statusLabels";
import type {
  ArchivedFilter,
  DetailPhoto,
  GridPhoto,
  JobSummary,
  PhotoRecord,
} from "@/lib/types";

function toGridPhoto(photo: PhotoRecord, jobs: JobSummary[]): GridPhoto {
  return {
    id: photo.id,
    filename: photo.filename,
    thumbnail: photo.thumbnailLink || undefined,
    status: photoStatusFromJobs(photo, jobs),
    tags: photo.tags,
    archived: photo.archived,
  };
}

function toDetailPhoto(photo: PhotoRecord, jobs: JobSummary[]): DetailPhoto {
  return {
    ...toGridPhoto(photo, jobs),
    largeUrl: photo.thumbnailLink || placeholderThumb(photo.filename),
    collections: photo.collections,
    sortOrder:
      photo.sortOrder === null || photo.sortOrder === undefined
        ? ""
        : String(photo.sortOrder),
    generatedImages: getRenderLinksForPhoto(photo.id),
  };
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [authDisabled, setAuthDisabled] = useState(false);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [jobs, setJobs] = useState<JobSummary[]>([]);
  const loadingRef = useRef(false);
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set());
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);

  const [isAddTagsOpen, setIsAddTagsOpen] = useState(false);
  const [archivedFilter, setArchivedFilter] = useState<ArchivedFilter>("all");
  const [search, setSearch] = useState("");
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);

  const [toast, setToast] = useState({ message: "", kind: "" as "" | "ok" | "error" });
  const [savingMeta, setSavingMeta] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [workerHealthy, setWorkerHealthy] = useState(true);
  const jobPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const gridPhotos = useMemo(
    () => photos.map((photo) => toGridPhoto(photo, jobs)),
    [photos, jobs]
  );

  const filteredPhotos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gridPhotos.filter((photo) => {
      if (activeTag && !photo.tags?.includes(activeTag)) return false;
      if (!matchesLibraryFilter(photo.status, photo.tags, libraryFilter))
        return false;
      if (!q) return true;
      const hay = [
        photo.filename,
        photo.status,
        ...(photo.tags || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [gridPhotos, search, libraryFilter, activeTag]);

  const selectedGridPhotos = useMemo(
    () => filteredPhotos.filter((p) => selectedPhotos.has(p.id)),
    [filteredPhotos, selectedPhotos]
  );

  const detailPhoto = useMemo(() => {
    if (selectedPhotos.size !== 1) return null;
    const id = [...selectedPhotos][0];
    const record = photos.find((p) => p.id === id);
    return record ? toDetailPhoto(record, jobs) : null;
  }, [selectedPhotos, photos, jobs]);

  const missingOnPage = gridPhotos.filter((p) => p.status === "pending").length;
  const activeJobCount = jobs.filter(
    (j) => j.status === "queued" || j.status === "running"
  ).length;
  const failureCount = jobs.filter((j) => j.status === "error").length;
  const lastEvent = jobs[0]
    ? `${jobs[0].type.replace(/_/g, " ")} · ${formatJobTime(jobs[0].createdAt)}`
    : "";

  const showToast = useCallback((message: string, kind: "" | "ok" | "error" = "") => {
    setToast({ message, kind });
  }, []);

  const refreshPhotos = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const result = await loadPhotos({
        limit: PAGE_SIZE,
        offset,
        archived: archivedFilter,
      });
      setPhotos(result.photos);
      setTotal(result.total);
    } catch (err) {
      showToast(
        `Load failed: ${err instanceof Error ? err.message : String(err)}`,
        "error"
      );
    } finally {
      loadingRef.current = false;
    }
  }, [offset, archivedFilter, showToast]);

  const refreshJobs = useCallback(async () => {
    const result = await loadJobs(50);
    setJobs(result.jobs);
    if (!result.hasActive && jobPollRef.current) {
      clearInterval(jobPollRef.current);
      jobPollRef.current = null;
      await refreshPhotos();
    }
    return result.hasActive;
  }, [refreshPhotos]);

  const startJobPolling = useCallback(() => {
    void refreshJobs();
    if (jobPollRef.current) return;
    jobPollRef.current = setInterval(() => {
      void refreshJobs();
    }, 2000);
  }, [refreshJobs]);

  const checkWorkerHealth = useCallback(async () => {
    try {
      await checkHealth();
      setWorkerHealthy(true);
    } catch {
      setWorkerHealthy(false);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const result = await verifyAdmin(getAdminToken());
        if (result.authDisabled) {
          setAuthDisabled(true);
          setAuthenticated(true);
          startJobPolling();
          void checkWorkerHealth();
          return;
        }
        if (result.ok && getAdminToken()) {
          setAuthenticated(true);
          startJobPolling();
          void checkWorkerHealth();
        }
      } catch {
        // show login
      }
    }
    void init();
    return () => {
      if (jobPollRef.current) clearInterval(jobPollRef.current);
    };
  }, [startJobPolling, checkWorkerHealth]);

  useEffect(() => {
    if (authenticated) {
      void refreshPhotos();
    }
  }, [authenticated, offset, archivedFilter, refreshPhotos]);

  function togglePhoto(id: string) {
    setSelectedPhotos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSync() {
    try {
      const result = await enqueueActions([{ action: "sync_catalog" }]);
      showToast(`Queued sync (${result.created} job).`, "ok");
      startJobPolling();
      setIsConsoleOpen(true);
    } catch (err) {
      showToast(
        `Queue failed: ${err instanceof Error ? err.message : String(err)}`,
        "error"
      );
    }
  }

  async function handleGenerateMissing() {
    const pending = gridPhotos.filter((p) => p.status === "pending");
    if (!pending.length) {
      showToast("No missing thumbnails on this page.");
      return;
    }
    await handleGenerateImages(pending.map((p) => p.id));
  }

  async function handleSaveMetadata(patch: {
    tags: string[];
    collections: string[];
    sortOrder: number | null;
  }) {
    if (!detailPhoto) return;
    setSavingMeta(true);
    try {
      const result = await enqueueActions([
        { action: "save_metadata", photoId: detailPhoto.id, patch },
      ]);
      showToast(
        `Queued metadata save (${result.created} new, ${result.reused} reused).`,
        "ok"
      );
      startJobPolling();
    } catch (err) {
      showToast(
        `Queue failed: ${err instanceof Error ? err.message : String(err)}`,
        "error"
      );
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleGenerateImages(photoIds: string[]) {
    setGenerating(true);
    try {
      const actions = photoIds.map((id) => ({
        action: "generate_images" as const,
        photoId: id,
        profile: "devotional" as const,
        destPrefix: `admin/generated/${id.slice(0, 8)}`,
      }));
      const result = await enqueueActions(actions);
      const started = result.created + result.requeued;
      if (started === 0) {
        showToast(
          `All renditions already generated (${result.reused} specs up to date).`,
          "ok"
        );
      } else {
        showToast(
          `Generation started: ${result.created} new, ${result.requeued} requeued.`,
          "ok"
        );
      }
      setJobs((prev) => {
        const byId = new Map(prev.map((j) => [j.id, j]));
        for (const job of result.jobs) {
          byId.set(job.id, job);
        }
        return [...byId.values()].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
      startJobPolling();
      setIsConsoleOpen(true);
      void refreshJobs();
    } catch (err) {
      showToast(
        `Queue failed: ${err instanceof Error ? err.message : String(err)}`,
        "error"
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleBatchAddTags(tags: string[]) {
    if (!tags.length) return;
    try {
      const actions = Array.from(selectedPhotos).map((photoId) => {
        const photo = photos.find((p) => p.id === photoId);
        const merged = [...new Set([...(photo?.tags || []), ...tags])];
        return {
          action: "save_metadata" as const,
          photoId,
          patch: { tags: merged },
        };
      });
      const result = await enqueueActions(actions);
      showToast(
        `Queued tag updates (${result.created} new, ${result.reused} reused).`,
        "ok"
      );
      startJobPolling();
    } catch (err) {
      showToast(
        `Queue failed: ${err instanceof Error ? err.message : String(err)}`,
        "error"
      );
    }
  }



  function lock() {
    clearAdminToken();
    setAuthenticated(false);
    setPhotos([]);
    setSelectedPhotos(new Set());
    if (jobPollRef.current) {
      clearInterval(jobPollRef.current);
      jobPollRef.current = null;
    }
  }

  if (!authenticated) {
    return (
      <AuthScreen
        onAuthenticated={() => {
          setAuthenticated(true);
          startJobPolling();
          void checkWorkerHealth();
        }}
      />
    );
  }

  const drawerOpen = selectedPhotos.size > 0;

  return (
    <div className="console-app">
      <TopBar
        workerHealthy={workerHealthy}
        jobCount={jobs.length}
        activeJobCount={activeJobCount}
        onOpenJobs={() => setIsConsoleOpen(true)}
        onLock={lock}
        showLock={!authDisabled}
      />

      <Toolbar
        total={total}
        visibleCount={filteredPhotos.length}
        missingCount={missingOnPage}
        search={search}
        archivedFilter={archivedFilter}
        compact={compact}
        currentPage={currentPage}
        totalPages={totalPages}
        onSearchChange={setSearch}
        onArchivedFilterChange={(filter) => {
          setArchivedFilter(filter);
          setOffset(0);
        }}
        onSync={() => void handleSync()}
        onGenerateMissing={() => void handleGenerateMissing()}
        onToggleCompact={() => setCompact((c) => !c)}
        onReload={() => {
          setOffset(0);
          void refreshPhotos();
          void refreshJobs();
          void checkWorkerHealth();
        }}
        onPageChange={(page) => {
          const nextOffset = (page - 1) * PAGE_SIZE;
          if (nextOffset >= 0 && nextOffset < total) {
            setOffset(nextOffset);
          } else if (page === 1) {
            setOffset(0);
          } else if (page === totalPages) {
            setOffset((totalPages - 1) * PAGE_SIZE);
          }
          setSelectedPhotos(new Set());
        }}
      />

      <main className={`console-layout ${drawerOpen ? "drawer-open" : ""}`}>
        <Sidebar
          photos={gridPhotos}
          total={total}
          libraryFilter={libraryFilter}
          activeTag={activeTag}
          onLibraryFilterChange={(filter) => {
            setLibraryFilter(filter);
            setSelectedPhotos(new Set());
          }}
          onTagChange={(tag) => {
            setActiveTag(tag);
            setSelectedPhotos(new Set());
          }}
        />

        <section className="console-content">
          <SelectionBar
            selectedCount={selectedPhotos.size}
            visible={selectedPhotos.size > 0}
            onAddTags={() => setIsAddTagsOpen(true)}
            onGenerate={() =>
              void handleGenerateImages(Array.from(selectedPhotos))
            }
            onClear={() => setSelectedPhotos(new Set())}
          />
          <PhotoGrid
            photos={filteredPhotos}
            selectedPhotos={selectedPhotos}
            compact={compact}
            onTogglePhoto={togglePhoto}
          />
        </section>

        {drawerOpen && (
          <PhotoDrawer
            selectedPhotos={selectedGridPhotos}
            detailPhoto={detailPhoto}
            onClose={() => setSelectedPhotos(new Set())}
            onAddTags={() => setIsAddTagsOpen(true)}
            onGenerate={(ids) => void handleGenerateImages(ids)}
            onSave={(patch) => void handleSaveMetadata(patch)}
            saving={savingMeta}
            generating={generating}
          />
        )}
      </main>

      <BottomStatus
        workerHealthy={workerHealthy}
        activeJobCount={activeJobCount}
        failureCount={failureCount}
        lastEvent={lastEvent}
        consoleOpen={isConsoleOpen}
        onToggleConsole={() => setIsConsoleOpen((o) => !o)}
      />

      <OperationalConsole
        isOpen={isConsoleOpen}
        onClose={() => setIsConsoleOpen(false)}
        jobs={jobs}
        onRefresh={() => {
          void refreshJobs();
          startJobPolling();
        }}
      />

      <AddTagsModal
        isOpen={isAddTagsOpen}
        onClose={() => setIsAddTagsOpen(false)}
        photos={gridPhotos}
        onApply={(tags) => void handleBatchAddTags(tags)}
      />



      <Toast
        message={toast.message}
        kind={toast.kind}
        onDismiss={() => setToast({ message: "", kind: "" })}
      />
    </div>
  );
}
