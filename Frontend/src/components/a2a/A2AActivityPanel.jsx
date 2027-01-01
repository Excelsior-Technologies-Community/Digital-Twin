import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronRight,
  Play,
  RefreshCw,
} from 'lucide-react';
import { fetchOwnerA2ATasks } from '../../services/a2aApi';
import './a2a.css';

const DEFAULT_VISIBLE_COUNT = 4;

const SKILL_LABELS = {
  'credential-verification': 'Credential Check',
  'technical-interview': 'Technical Interview',
  'role-fit-evaluation': 'Role-Fit Evaluation',
  'discover-candidates': 'Directory Discovery',
};

const formatSkillLabel = (skillId) => {
  if (typeof skillId !== 'string' || !skillId.trim()) {
    return 'Agent Screening';
  }
  const normalized = skillId.trim().toLowerCase();
  if (SKILL_LABELS[normalized]) {
    return SKILL_LABELS[normalized];
  }
  return normalized
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const formatStateMeta = (state) => {
  if (state === 'completed') {
    return { label: 'Completed', className: 'a2a-badge a2a-badge--ok' };
  }
  if (state === 'failed') {
    return { label: 'Failed', className: 'a2a-badge a2a-badge--err' };
  }
  if (state === 'canceled') {
    return { label: 'Canceled', className: 'a2a-badge a2a-badge--warn' };
  }
  if (state === 'working' || state === 'submitted' || state === 'input-required') {
    return { label: 'In Progress', className: 'a2a-badge' };
  }
  return { label: 'Pending', className: 'a2a-badge' };
};

const formatTaskTimestamp = (value) => {
  if (!value) return 'Recent';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleString([], {
    dateStyle: 'short',
    timeStyle: 'short',
  });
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
  onOpenSimulator,
}) {
  const [manualTick, setManualTick] = useState(0);
  const [expandedTaskIds, setExpandedTaskIds] = useState({});
  const [showAll, setShowAll] = useState(false);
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
            'Unable to load agent activity.',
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
  const hasOverflow = tasks.length > DEFAULT_VISIBLE_COUNT;
  const primaryTasks = tasks.slice(0, DEFAULT_VISIBLE_COUNT);
  const extraTasks = hasOverflow ? tasks.slice(DEFAULT_VISIBLE_COUNT) : [];
  const hiddenCount = extraTasks.length;

  const renderTaskCard = (task, isHidden = false) => {
    const expanded = Boolean(expandedTaskIds[task.id]);
    const preview = extractTaskPreview(task);
    const stateMeta = formatStateMeta(task.state);
    return (
      <div key={task.id} className="a2a-activity-card space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-semibold text-[#111322] dark:text-[#F4F6FB] truncate">
              {task.callerAgentName || 'External Agent'}
            </span>
            <span className="a2a-badge a2a-badge--label">
              {formatSkillLabel(task.skillId)}
            </span>
            <span className={stateMeta.className}>{stateMeta.label}</span>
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

          <span className="text-[11px] font-mono text-[#6E748F] dark:text-[#7A819E] shrink-0">
            {formatTaskTimestamp(task.createdAt)}
          </span>
        </div>

        {(preview.text || preview.data) && (
          <button
            type="button"
            tabIndex={isHidden ? -1 : undefined}
            onClick={() => toggleExpand(task.id)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2D295E] dark:text-[#8DB9F0] hover:underline cursor-pointer rounded"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{expanded ? 'Hide Output' : 'View Output'}</span>
          </button>
        )}

        {expanded && (
          <div className="space-y-2.5 pt-1">
            {preview.text && (
              <p className="text-xs leading-relaxed text-[#4E536B] dark:text-[#A3A9C2] whitespace-pre-wrap bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-3.5">
                {preview.text}
              </p>
            )}
            {preview.data && (
              <pre className="a2a-raw-code">
                {JSON.stringify(preview.data, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label="A2A Agent Activity"
      className="bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-5 sm:p-6 shadow-sm dark:shadow-black/25 space-y-4"
    >
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E2E5F0] dark:border-[#23293D]">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate">
            Agent Activity
          </h2>
          <span className="a2a-badge">{tasks.length}</span>
        </div>

        <button
          type="button"
          onClick={() => setManualTick((prev) => prev + 1)}
          disabled={status === 'loading' || !slug}
          className="a2a-btn a2a-btn--soft shrink-0"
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
            className="a2a-btn a2a-btn--primary"
          >
            Retry
          </button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="a2a-surface p-6 text-center space-y-3">
          <Bot className="w-6 h-6 mx-auto text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-[#111322] dark:text-[#F4F6FB]">
              No agent activity yet
            </h3>
            <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] max-w-md mx-auto leading-relaxed">
              External recruiter agent checks, interviews, and role-fit evaluations will appear here once run.
            </p>
          </div>
          {onOpenSimulator && (
            <button
              type="button"
              onClick={() => onOpenSimulator()}
              disabled={!slug}
              className="a2a-btn a2a-btn--primary"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Run First Handshake</span>
            </button>
          )}
        </div>
      ) : (
        <div>
          <div className="space-y-2.5">
            {primaryTasks.map((task) => renderTaskCard(task, false))}
          </div>

          {hasOverflow && (
            <>
              <div
                aria-hidden={!showAll}
                className={`a2a-extra-collapse ${showAll ? 'a2a-extra-collapse--open' : ''}`}
              >
                <div className="a2a-extra-collapse-inner">
                  <div className="space-y-2.5 pt-2.5">
                    {extraTasks.map((task, idx) => (
                      <div
                        key={task.id}
                        className="a2a-extra-item"
                        style={{
                          '--a2a-item-delay': `${Math.min(idx * 80, 480)}ms`,
                        }}
                      >
                        {renderTaskCard(task, !showAll)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3.5 flex justify-center">
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => setShowAll((prev) => !prev)}
                  className="a2a-btn a2a-btn--ghost"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 a2a-chevron ${showAll ? 'a2a-chevron--open' : ''}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{showAll ? 'Show less' : `Show more (${hiddenCount})`}</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
