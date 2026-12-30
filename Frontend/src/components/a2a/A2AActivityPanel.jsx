import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronRight,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { fetchOwnerA2ATasks } from '../../services/a2aApi';
import './a2a.css';

const formatTaskTimestamp = (value) => {
  if (!value) return 'Recent';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short',
  });
};

const getStateBadgeClass = (state) => {
  if (state === 'completed') return 'a2a-badge a2a-badge--ok';
  if (state === 'failed') return 'a2a-badge a2a-badge--err';
  if (state === 'canceled') return 'a2a-badge a2a-badge--warn';
  return 'a2a-badge';
};

const extractTaskPreview = (task) => {
  const firstArtifact = Array.isArray(task?.artifacts) ? task.artifacts[0] : null;
  const parts = Array.isArray(firstArtifact?.parts) ? firstArtifact.parts : [];
  const textPart = parts.find((part) => part?.kind === 'text' || part?.type === 'text');
  const dataPart = parts.find((part) => part?.kind === 'data' || part?.type === 'data');
  const metaFitScore = task?.metadata?.fitScore;
  const dataFitScore = dataPart?.data?.fitScore;
  const rawScore =
    typeof metaFitScore === 'number'
      ? metaFitScore
      : typeof dataFitScore === 'number'
        ? dataFitScore
        : null;
  return {
    text: typeof textPart?.text === 'string' ? textPart.text : '',
    data: dataPart?.data || null,
    fitScore: rawScore !== null ? Math.min(100, Math.max(0, Math.round(rawScore))) : null,
  };
};

export default function A2AActivityPanel({
  slug,
  editToken,
  refreshKey = 0,
  onOpenCard,
  onOpenSimulator,
}) {
  const [manualTick, setManualTick] = useState(0);
  const [expandedTaskIds, setExpandedTaskIds] = useState({});
  const [panelState, setPanelState] = useState({
    status: 'loading',
    tasks: [],
    error: null,
  });

  useEffect(() => {
    if (!slug) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    const load = async () => {
      await Promise.resolve();
      if (!active || controller.signal.aborted) return;
      setPanelState((prev) => ({
        status: 'loading',
        tasks: prev.tasks,
        error: null,
      }));

      try {
        const tasks = await fetchOwnerA2ATasks(slug, editToken, controller.signal);
        if (!active || controller.signal.aborted) return;
        setPanelState({
          status: 'ready',
          tasks,
          error: null,
        });
      } catch (err) {
        if (
          controller.signal.aborted ||
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'CanceledError'
        ) {
          return;
        }
        if (!active) return;
        setPanelState({
          status: 'error',
          tasks: [],
          error:
            err?.response?.data?.message ||
            err?.message ||
            'Unable to load A2A agent activity.',
        });
      }
    };

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, editToken, refreshKey, manualTick]);

  const toggleExpand = (taskId) => {
    setExpandedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const { status, tasks, error } = panelState;

  return (
    <section
      aria-label="A2A Agent Activity"
      className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-black/25 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
              Agent-to-Agent Telemetry
            </span>
            <span className="a2a-badge">{tasks.length}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB]">
            A2A Agent Activity
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setManualTick((prev) => prev + 1)}
            disabled={status === 'loading' || !slug}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0] ${
                status === 'loading' ? 'animate-spin motion-reduce:animate-none' : ''
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCard?.()}
            disabled={!slug}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1B2032] hover:bg-[#EEF0F8] dark:hover:bg-[#232940] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
            <span>Inspect Card</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSimulator?.()}
            disabled={!slug}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Run Simulator</span>
          </button>
        </div>
      </div>

      {status === 'loading' && tasks.length === 0 ? (
        <div className="space-y-2.5 animate-pulse motion-reduce:animate-none" aria-busy="true">
          <div className="h-16 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]" />
          <div className="h-16 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D]" />
        </div>
      ) : status === 'error' ? (
        <div className="a2a-trust-banner a2a-trust-banner--warning">
          <div className="flex items-center gap-2 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setManualTick((prev) => prev + 1)}
            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="a2a-surface p-6 text-center space-y-3">
          <Bot className="w-6 h-6 mx-auto text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-[#111322] dark:text-[#F4F6FB]">
              No external A2A agent tasks yet
            </h3>
            <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] max-w-md mx-auto leading-relaxed">
              Run a simulated recruiter agent handshake to verify ES256 discovery, streamed screening, role-fit scoring, and task logging.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenSimulator?.()}
            disabled={!slug}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Run First A2A Handshake</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[28rem] overflow-y-auto pr-1">
          {tasks.map((task) => {
            const expanded = Boolean(expandedTaskIds[task.id]);
            const preview = extractTaskPreview(task);
            const latencyMs =
              typeof task?.metadata?.latencyMs === 'number'
                ? task.metadata.latencyMs
                : null;
            return (
              <div key={task.id} className="a2a-activity-card space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB] truncate">
                      {task.callerAgentName || 'External A2A Agent'}
                    </span>
                    <span className="a2a-badge">{task.skillId}</span>
                    <span className={getStateBadgeClass(task.state)}>{task.state}</span>
                    {preview.fitScore !== null && (
                      <span
                        className={`a2a-badge ${
                          preview.fitScore >= 80
                            ? 'a2a-badge--ok'
                            : preview.fitScore < 60
                              ? 'a2a-badge--warn'
                              : ''
                        }`}
                      >
                        Fit {preview.fitScore}/100
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#6E748F] dark:text-[#7A819E] shrink-0">
                    {latencyMs !== null && <span>{latencyMs}ms</span>}
                    <span>{formatTaskTimestamp(task.createdAt)}</span>
                  </div>
                </div>

                {(preview.text || preview.data) && (
                  <button
                    type="button"
                    onClick={() => toggleExpand(task.id)}
                    aria-expanded={expanded}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2D295E] dark:text-[#8DB9F0] hover:underline cursor-pointer"
                  >
                    {expanded ? (
                      <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{expanded ? 'Hide Artifact Output' : 'Preview Artifact Output'}</span>
                  </button>
                )}

                {expanded && (
                  <div className="space-y-2 pt-1">
                    {preview.text && (
                      <p className="text-xs leading-relaxed text-[#4E536B] dark:text-[#A3A9C2] whitespace-pre-wrap bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-lg p-3">
                        {preview.text}
                      </p>
                    )}
                    {preview.data && (
                      <pre className="a2a-code-block">
                        {JSON.stringify(preview.data, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
