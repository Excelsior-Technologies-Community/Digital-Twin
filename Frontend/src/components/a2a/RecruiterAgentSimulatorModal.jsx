import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Loader2,
  Play,
  ShieldCheck,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import {
  fetchJwks,
  fetchTwinAgentCard,
  sendA2ARpc,
  streamA2AMessage,
  verifyAgentCardWithJwksRefresh,
} from '../../services/a2aApi';
import './a2a.css';

const ROLE_PRESETS = [
  {
    id: 'mern',
    label: 'Full-Stack MERN Engineer',
    question:
      'Describe how you architected a full-stack API and React frontend to stay reliable under load.',
    jobDescription:
      'We are hiring a Full-Stack MERN Engineer skilled in React, Node.js, Express, MongoDB or SQL databases, REST API design, authentication, Docker, and CI/CD pipelines. Experience shipping accessible UIs and writing automated verification tests is strongly preferred.',
  },
  {
    id: 'ai-fullstack',
    label: 'AI Full-Stack Engineer',
    question:
      'Walk through an applied AI or LLM feature you built and how you grounded responses to prevent hallucinations.',
    jobDescription:
      'Seeking an AI Full-Stack Engineer experienced with JavaScript/Node.js, React, LLM orchestration (Gemini/OpenAI), structured JSON extraction, prompt injection defense, streaming SSE interfaces, and cloud-ready API architecture.',
  },
  {
    id: 'backend-node',
    label: 'Backend Node.js Engineer',
    question:
      'Explain your approach to database indexing, API rate limiting, and securing multi-tenant backend endpoints.',
    jobDescription:
      'Hiring a Backend Node.js Engineer with strong proficiency in Express, MySQL/PostgreSQL or MongoDB, Sequelize/ORM schema design, security hardening, JWT/HttpOnly cookie auth, Docker containerization, and observability.',
  },
];

const INITIAL_STEPS = [
  { id: 'discover', label: '1. Discover Card', status: 'pending', elapsedMs: null },
  { id: 'verify', label: '2. Verify ES256', status: 'pending', elapsedMs: null },
  { id: 'stream', label: '3. Stream Screening', status: 'pending', elapsedMs: null },
  { id: 'persist', label: '4. Verify Persistence', status: 'pending', elapsedMs: null },
];

const createContextId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ctx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
};

const getTimeLabel = () =>
  new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

const waitWithAbort = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });

const extractArtifactPart = (artifacts, kind) => {
  if (!Array.isArray(artifacts) || artifacts.length === 0) return null;
  const parts = Array.isArray(artifacts[0]?.parts) ? artifacts[0].parts : [];
  return parts.find((item) => item && (item.kind === kind || item.type === kind)) || null;
};

export default function RecruiterAgentSimulatorModal({
  isOpen,
  onClose,
  slug,
  twinName,
  onSimulationComplete,
}) {
  const modalRef = useRef(null);
  const abortRef = useRef(null);
  const copyTimerRef = useRef(null);
  const wireSeqRef = useRef(0);

  const [selectedPresetId, setSelectedPresetId] = useState(ROLE_PRESETS[0].id);
  const [interviewQuestion, setInterviewQuestion] = useState(ROLE_PRESETS[0].question);
  const [jobDescription, setJobDescription] = useState(ROLE_PRESETS[0].jobDescription);
  const [mobileTab, setMobileTab] = useState('visual');

  const [isRunning, setIsRunning] = useState(false);
  const [steps, setSteps] = useState(INITIAL_STEPS);
  const [runError, setRunError] = useState(null);
  const [contextId, setContextId] = useState(null);
  const [credentialsResult, setCredentialsResult] = useState(null);
  const [interviewResult, setInterviewResult] = useState({
    statusText: '',
    answerText: '',
    taskId: null,
  });
  const [roleFitResult, setRoleFitResult] = useState({
    statusText: '',
    scorecard: null,
    summaryText: '',
    taskId: null,
  });
  const [persistenceResult, setPersistenceResult] = useState(null);
  const [wireLog, setWireLog] = useState([]);
  const [expandedWireIds, setExpandedWireIds] = useState({});
  const [wireCopied, setWireCopied] = useState(false);

  const handleClose = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsRunning(false);
    onClose();
  };

  useFocusTrap(isOpen, modalRef, handleClose);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const updateStep = (stepId, nextStatus, elapsedMs = null) => {
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId
          ? { ...step, status: nextStatus, elapsedMs: elapsedMs ?? step.elapsedMs }
          : step
      )
    );
  };

  const appendWireEntry = (direction, label, payload) => {
    wireSeqRef.current += 1;
    const id = `wire-${wireSeqRef.current}`;
    const entry = {
      id,
      timestamp: getTimeLabel(),
      direction,
      label,
      payload,
    };
    setWireLog((prev) => [...prev, entry]);
  };

  const handlePresetSelect = (preset) => {
    setSelectedPresetId(preset.id);
    setInterviewQuestion(preset.question);
    setJobDescription(preset.jobDescription);
  };

  const handleStopSimulation = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsRunning(false);
    setRunError('Simulation stopped by user.');
  };

  const handleCopyWireLog = async () => {
    if (wireLog.length === 0) return;
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(JSON.stringify(wireLog, null, 2));
      setWireCopied(true);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setWireCopied(false);
      }, 1800);
    } catch {
      setWireCopied(false);
    }
  };

  const toggleWireEntry = (id) => {
    setExpandedWireIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunSimulation = async () => {
    if (isRunning || !slug) return;

    const trimmedQuestion = interviewQuestion.trim();
    const trimmedJd = jobDescription.trim();
    if (!trimmedQuestion || !trimmedJd) {
      setRunError('Please enter both a technical interview question and a job description.');
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    const activeContextId = createContextId();
    setContextId(activeContextId);
    setIsRunning(true);
    setRunError(null);
    setSteps(INITIAL_STEPS);
    setCredentialsResult(null);
    setInterviewResult({ statusText: '', answerText: '', taskId: null });
    setRoleFitResult({ statusText: '', scorecard: null, summaryText: '', taskId: null });
    setPersistenceResult(null);
    setWireLog([]);
    setExpandedWireIds({});

    let activeStepId = 'discover';

    try {
      activeStepId = 'discover';
      updateStep('discover', 'active');
      const discoverStarted = performance.now();
      const [card, jwks] = await Promise.all([
        fetchTwinAgentCard(slug, controller.signal),
        fetchJwks(controller.signal),
      ]);
      const discoverMs = Math.max(0, Math.round(performance.now() - discoverStarted));
      appendWireEntry('IN', `GET /a2a/${slug}/.well-known/agent-card.json (${discoverMs}ms)`, card);
      appendWireEntry('IN', 'GET /.well-known/jwks.json', jwks);
      updateStep('discover', 'done', discoverMs);

      activeStepId = 'verify';
      updateStep('verify', 'active');
      const verifyStarted = performance.now();
      const { verification, jwks: refreshedJwks, retriedJwks } =
        await verifyAgentCardWithJwksRefresh(card, jwks, controller.signal);
      const verifyMs = Math.max(0, Math.round(performance.now() - verifyStarted));
      if (retriedJwks) {
        appendWireEntry('IN', 'GET /.well-known/jwks.json (rotated key refresh)', refreshedJwks);
      }
      appendWireEntry('LOCAL', `Web Crypto ES256 Verify (${verifyMs}ms)`, verification);
      if (!verification.verified && !verification.unavailable) {
        throw new Error(verification.reason || 'ES256 signature verification failed.');
      }
      updateStep('verify', 'done', verifyMs);

      activeStepId = 'stream';
      updateStep('stream', 'active');
      const streamStarted = performance.now();

      const turn1Params = {
        message: {
          role: 'user',
          contextId: activeContextId,
          parts: [
            {
              kind: 'text',
              text: 'Verify candidate credentials, skills matrix, and experience timeline.',
            },
          ],
        },
        metadata: {
          skillId: 'credential-verification',
          callerAgentName: 'Acme Recruiter Agent',
        },
      };
      appendWireEntry('OUT', 'POST message/send [credential-verification]', turn1Params);
      const turn1 = await sendA2ARpc(
        slug,
        'message/send',
        turn1Params,
        controller.signal
      );
      appendWireEntry(
        'IN',
        `200 OK credential-verification (${turn1.latencyMs}ms)`,
        turn1.rpcResponse
      );
      const turn1Data = extractArtifactPart(
        turn1.rpcResponse?.result?.artifacts,
        'data'
      )?.data;
      setCredentialsResult(turn1Data || null);

      const turn2Params = {
        message: {
          role: 'user',
          contextId: activeContextId,
          parts: [{ kind: 'text', text: trimmedQuestion }],
        },
        metadata: {
          skillId: 'technical-interview',
          callerAgentName: 'Acme Recruiter Agent',
        },
      };
      appendWireEntry('OUT', 'POST message/stream [technical-interview]', turn2Params);
      let turn2FailureReason = '';
      const turn2 = await streamA2AMessage(slug, turn2Params, {
        signal: controller.signal,
        onFrame: (frame, meta) => {
          const result = frame?.result;
          appendWireEntry(
            'SSE',
            `interview ${result?.kind || 'event'} ${result?.status?.state || ''} (${meta.elapsedMs}ms)`.trim(),
            frame
          );
          if (result?.kind === 'status-update') {
            const statusText =
              result?.status?.message?.parts?.[0]?.text ||
              `Status: ${result?.status?.state || 'updating'}`;
            if (result?.status?.state === 'failed' && result?.status?.message?.parts?.[0]?.text) {
              turn2FailureReason = result.status.message.parts[0].text;
            }
            setInterviewResult((prev) => ({
              ...prev,
              statusText,
              taskId: result.taskId || prev.taskId,
            }));
          } else if (result?.kind === 'artifact-update') {
            const textPart = extractArtifactPart([result.artifact], 'text');
            setInterviewResult((prev) => ({
              ...prev,
              answerText: textPart?.text || '',
              taskId: result.taskId || prev.taskId,
            }));
          }
        },
      });
      if (turn2.finalState === 'failed') {
        throw new Error(turn2FailureReason || 'Technical interview stream failed on backend.');
      }

      await waitWithAbort(600, controller.signal);

      const turn3Params = {
        message: {
          role: 'user',
          contextId: activeContextId,
          parts: [
            {
              kind: 'text',
              text: 'Evaluate role fit for this target job description.',
            },
          ],
        },
        metadata: {
          skillId: 'role-fit-evaluation',
          callerAgentName: 'Acme Recruiter Agent',
          jobDescription: trimmedJd,
        },
      };
      appendWireEntry('OUT', 'POST message/stream [role-fit-evaluation]', turn3Params);
      let turn3FailureReason = '';
      const turn3 = await streamA2AMessage(slug, turn3Params, {
        signal: controller.signal,
        onFrame: (frame, meta) => {
          const result = frame?.result;
          appendWireEntry(
            'SSE',
            `role-fit ${result?.kind || 'event'} ${result?.status?.state || ''} (${meta.elapsedMs}ms)`.trim(),
            frame
          );
          if (result?.kind === 'status-update') {
            const statusText =
              result?.status?.message?.parts?.[0]?.text ||
              `Status: ${result?.status?.state || 'updating'}`;
            if (result?.status?.state === 'failed' && result?.status?.message?.parts?.[0]?.text) {
              turn3FailureReason = result.status.message.parts[0].text;
            }
            setRoleFitResult((prev) => ({
              ...prev,
              statusText,
              taskId: result.taskId || prev.taskId,
            }));
          } else if (result?.kind === 'artifact-update') {
            const textPart = extractArtifactPart([result.artifact], 'text');
            const dataPart = extractArtifactPart([result.artifact], 'data');
            setRoleFitResult((prev) => ({
              ...prev,
              summaryText: textPart?.text || '',
              scorecard: dataPart?.data || null,
              taskId: result.taskId || prev.taskId,
            }));
          }
        },
      });
      if (turn3.finalState === 'failed') {
        throw new Error(turn3FailureReason || 'Role-fit evaluation stream failed on backend.');
      }
      if (!turn3.finalTaskId) {
        throw new Error('Role-fit evaluation did not return a persisted task ID.');
      }
      const streamMs = Math.max(0, Math.round(performance.now() - streamStarted));
      updateStep('stream', 'done', streamMs);

      activeStepId = 'persist';
      updateStep('persist', 'active');
      const getParams = { id: turn3.finalTaskId, historyLength: 10 };
      appendWireEntry('OUT', 'POST tasks/get', getParams);
      const persisted = await sendA2ARpc(
        slug,
        'tasks/get',
        getParams,
        controller.signal
      );
      appendWireEntry(
        'IN',
        `200 OK tasks/get (${persisted.latencyMs}ms)`,
        persisted.rpcResponse
      );
      const taskRecord = persisted.rpcResponse?.result;
      setPersistenceResult({
        id: taskRecord?.id || turn3.finalTaskId,
        state: taskRecord?.status?.state || 'unknown',
        historyCount: Array.isArray(taskRecord?.history) ? taskRecord.history.length : 0,
        latencyMs: persisted.latencyMs,
      });
      updateStep('persist', 'done', persisted.latencyMs);
      onSimulationComplete?.();
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        return;
      }
      updateStep(activeStepId, 'error');
      const message = err?.message || 'A2A handshake simulation failed.';
      setRunError(message);
      appendWireEntry('ERR', message, err?.rpcResponse || { message });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsRunning(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const scorecard = roleFitResult.scorecard;
  const fitScore =
    typeof scorecard?.fitScore === 'number'
      ? Math.min(100, Math.max(0, Math.round(scorecard.fitScore)))
      : 0;
  const gaugeRadius = 38;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - fitScore / 100);
  const gaugeArcClass =
    fitScore >= 80
      ? 'a2a-gauge-arc a2a-gauge-arc--strong'
      : fitScore < 60
        ? 'a2a-gauge-arc a2a-gauge-arc--warn'
        : 'a2a-gauge-arc';

  return createPortal(
    <div
      className="a2a-backdrop"
      onClick={handleClose}
      role="presentation"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="a2a-sim-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="a2a-modal a2a-modal--sim"
      >
        <div className="a2a-modal-header">
          <div className="min-w-0 space-y-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block">
              Autonomous Screening Simulator
            </span>
            <h2
              id="a2a-sim-modal-title"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate"
            >
              {twinName ? `Simulate Recruiter Agent — ${twinName}` : 'Simulate Recruiter Agent'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Recruiter Agent Simulator"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="a2a-modal-body flex flex-col gap-3.5 overflow-y-auto">
          <div className="a2a-surface p-3.5 space-y-3 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => handlePresetSelect(preset)}
                    className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                      selectedPresetId === preset.id
                        ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                        : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D] hover:border-[#2D295E] dark:hover:border-[#8DB9F0]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isRunning ? (
                  <button
                    type="button"
                    onClick={handleStopSimulation}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Stop Simulation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunSimulation}
                    disabled={!slug}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#2D295E] hover:bg-[#201C47] dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] text-white dark:text-[#0B0E17] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Run Live A2A Handshake</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block space-y-1 min-w-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                  Technical Interview Question
                </span>
                <input
                  type="text"
                  value={interviewQuestion}
                  onChange={(e) => setInterviewQuestion(e.target.value)}
                  disabled={isRunning}
                  maxLength={1000}
                  className="dt-input-sunlight w-full min-h-[38px] rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] px-3 py-2 text-xs text-[#111322] dark:text-[#F4F6FB]"
                />
              </label>

              <label className="block space-y-1 min-w-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                  Target Job Description
                </span>
                <textarea
                  rows={2}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  disabled={isRunning}
                  maxLength={4000}
                  className="dt-input-sunlight w-full rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] px-3 py-2 text-xs text-[#111322] dark:text-[#F4F6FB] resize-none"
                />
              </label>
            </div>
          </div>

          <div className="a2a-stepper shrink-0">
            {steps.map((step) => (
              <div
                key={step.id}
                className={`a2a-step ${
                  step.status === 'active'
                    ? 'a2a-step--active'
                    : step.status === 'done'
                      ? 'a2a-step--done'
                      : step.status === 'error'
                        ? 'a2a-step--error'
                        : ''
                }`}
              >
                {step.status === 'active' ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                ) : step.status === 'done' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : step.status === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full border border-current shrink-0 opacity-60" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold truncate">{step.label}</p>
                  {step.elapsedMs !== null && (
                    <p className="font-mono text-[10px] opacity-80">{step.elapsedMs}ms</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {runError && (
            <div className="a2a-trust-banner a2a-trust-banner--warning shrink-0">
              <div className="flex items-center gap-2 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{runError}</span>
              </div>
            </div>
          )}

          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileTab('visual')}
              className={`flex-1 min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer ${
                mobileTab === 'visual'
                  ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                  : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D]'
              }`}
            >
              Visual Handshake
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('wire')}
              className={`flex-1 min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer ${
                mobileTab === 'wire'
                  ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0]'
                  : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] border-[#E2E5F0] dark:border-[#23293D]'
              }`}
            >
              Wire Log ({wireLog.length})
            </button>
          </div>

          <div className="a2a-sim-grid">
            <div className={`a2a-pane ${mobileTab !== 'visual' ? 'a2a-pane--hidden-mobile' : ''}`}>
              <div className="a2a-pane-header">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#111322] dark:text-[#F4F6FB]">
                  Visual Handshake &amp; Scorecard
                </span>
                {contextId && (
                  <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E] truncate">
                    ctx {contextId.slice(0, 8)}
                  </span>
                )}
              </div>

              <div className="a2a-pane-scroll space-y-3.5">
                {!credentialsResult && !interviewResult.statusText && !roleFitResult.statusText && !isRunning ? (
                  <div className="h-full min-h-[12rem] flex flex-col items-center justify-center text-center gap-2 px-4">
                    <ShieldCheck className="w-7 h-7 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.6} aria-hidden="true" />
                    <p className="font-display text-sm font-bold text-[#111322] dark:text-[#F4F6FB]">
                      Ready to run live A2A protocol handshake
                    </p>
                    <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] max-w-md leading-relaxed">
                      Executes discovery, browser ES256 verification, credential verification, streamed technical Q&amp;A, structured role-fit evaluation, and MySQL task persistence checks against this Digital Twin.
                    </p>
                  </div>
                ) : (
                  <>
                    {credentialsResult && (
                      <div className="a2a-surface-elevated p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2D295E] dark:text-[#8DB9F0]">
                            Turn 1 &middot; Credential Verification
                          </span>
                          <span className="a2a-badge a2a-badge--ok">Verified Record</span>
                        </div>
                        <p className="text-xs font-semibold text-[#111322] dark:text-[#F4F6FB]">
                          {credentialsResult.name}
                          {credentialsResult.title ? ` — ${credentialsResult.title}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {(credentialsResult.skills || []).slice(0, 12).map((skill) => (
                            <span key={skill} className="a2a-chip">
                              {skill}
                            </span>
                          ))}
                        </div>
                        <p className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E]">
                          {(credentialsResult.experience || []).length} experience entries &middot;{' '}
                          {(credentialsResult.education || []).length} education entries &middot; PII redacted
                        </p>
                      </div>
                    )}

                    {(interviewResult.statusText || interviewResult.answerText) && (
                      <div className="a2a-surface-elevated p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2D295E] dark:text-[#8DB9F0]">
                            Turn 2 &middot; Technical Interview (SSE)
                          </span>
                          {interviewResult.statusText && (
                            <span className="a2a-badge">{interviewResult.statusText}</span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[#4E536B] dark:text-[#A3A9C2]">
                          Q: {interviewQuestion}
                        </p>
                        {interviewResult.answerText ? (
                          <p className="text-xs sm:text-sm leading-relaxed text-[#111322] dark:text-[#F4F6FB] whitespace-pre-wrap">
                            {interviewResult.answerText}
                          </p>
                        ) : (
                          <div className="inline-flex items-center gap-2 text-xs text-[#6E748F] dark:text-[#7A819E]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                            <span>Streaming grounded answer...</span>
                          </div>
                        )}
                      </div>
                    )}

                    {(roleFitResult.statusText || scorecard) && (
                      <div className="a2a-surface-elevated p-4 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#2D295E] dark:text-[#8DB9F0]">
                            Turn 3 &middot; Role-Fit Scorecard (SSE)
                          </span>
                          {roleFitResult.statusText && !scorecard && (
                            <span className="a2a-badge">{roleFitResult.statusText}</span>
                          )}
                          {scorecard?.evaluationMode === 'fallback' && (
                            <span className="a2a-badge a2a-badge--warn">Local Fallback</span>
                          )}
                          {scorecard?.verdict && (
                            <span
                              className={`a2a-badge ${
                                fitScore >= 80
                                  ? 'a2a-badge--ok'
                                  : fitScore < 60
                                    ? 'a2a-badge--warn'
                                    : ''
                              }`}
                            >
                              {scorecard.verdict}
                            </span>
                          )}
                        </div>

                        {scorecard ? (
                          <>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                              <div className="a2a-gauge" aria-label={`Fit score ${fitScore} out of 100`}>
                                <svg viewBox="0 0 100 100" aria-hidden="true">
                                  <circle cx="50" cy="50" r={gaugeRadius} className="a2a-gauge-track" />
                                  <circle
                                    cx="50"
                                    cy="50"
                                    r={gaugeRadius}
                                    className={gaugeArcClass}
                                    strokeDasharray={gaugeCircumference}
                                    strokeDashoffset={gaugeOffset}
                                  />
                                </svg>
                                <div className="a2a-gauge-label">
                                  <span className="font-display text-lg font-bold text-[#111322] dark:text-[#F4F6FB] leading-none">
                                    {fitScore}
                                  </span>
                                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E]">
                                    / 100
                                  </span>
                                </div>
                              </div>
                              <p className="text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed flex-1">
                                {scorecard.summary}
                              </p>
                            </div>

                            {Array.isArray(scorecard.matchedSkills) && scorecard.matchedSkills.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                                  Matched Skills
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {scorecard.matchedSkills.map((skill) => (
                                    <span key={`match-${skill}`} className="a2a-chip a2a-chip--match">
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {Array.isArray(scorecard.transferableSkills) && scorecard.transferableSkills.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                                  Transferable Skills
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {scorecard.transferableSkills.map((skill) => (
                                    <span key={`transfer-${skill}`} className="a2a-chip">
                                      {skill}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {Array.isArray(scorecard.gaps) && scorecard.gaps.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                                  Gaps To Probe
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {scorecard.gaps.map((gap) => (
                                    <span key={`gap-${gap}`} className="a2a-chip a2a-chip--gap">
                                      {gap}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {Array.isArray(scorecard.followUpQuestions) && scorecard.followUpQuestions.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block">
                                  Follow-Up Interview Questions
                                </span>
                                <ul className="space-y-1 text-xs text-[#4E536B] dark:text-[#A3A9C2] list-disc pl-4">
                                  {scorecard.followUpQuestions.map((question) => (
                                    <li key={question}>{question}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="inline-flex items-center gap-2 text-xs text-[#6E748F] dark:text-[#7A819E]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                            <span>Streaming role-fit scorecard...</span>
                          </div>
                        )}
                      </div>
                    )}

                    {persistenceResult && (
                      <div className="a2a-trust-banner a2a-trust-banner--verified">
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            Persisted task {persistenceResult.id.slice(0, 8)} verified via tasks/get
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="a2a-badge a2a-badge--ok">{persistenceResult.state}</span>
                          <span className="a2a-badge">{persistenceResult.historyCount} history msgs</span>
                          <span className="a2a-badge">{persistenceResult.latencyMs}ms</span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className={`a2a-pane ${mobileTab !== 'wire' ? 'a2a-pane--hidden-mobile' : ''}`}>
              <div className="a2a-pane-header">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#111322] dark:text-[#F4F6FB]">
                  <Terminal className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
                  <span>Live Wire Log (JSON-RPC / SSE)</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyWireLog}
                  disabled={wireLog.length === 0}
                  className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[11px] font-medium text-[#111322] dark:text-[#F4F6FB] disabled:opacity-50 cursor-pointer"
                >
                  {wireCopied ? (
                    <>
                      <Check className="w-3 h-3 text-[#059669] dark:text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                      <span className="text-[#059669] dark:text-[#34D399]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>Copy Wire Log</span>
                    </>
                  )}
                </button>
              </div>

              <div className="a2a-pane-scroll space-y-2">
                {wireLog.length === 0 ? (
                  <p className="font-mono text-xs text-[#6E748F] dark:text-[#7A819E] py-8 text-center">
                    Raw HTTP, JSON-RPC 2.0, and SSE frames will stream here.
                  </p>
                ) : (
                  wireLog.map((entry) => {
                    const expanded = Boolean(expandedWireIds[entry.id]);
                    return (
                      <div key={entry.id} className="a2a-wire-entry">
                        <button
                          type="button"
                          onClick={() => toggleWireEntry(entry.id)}
                          aria-expanded={expanded}
                          className="a2a-wire-summary"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                            {expanded ? (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            )}
                            <span className="font-bold text-[#8DB9F0] shrink-0">[{entry.direction}]</span>
                            <span className="truncate">{entry.label}</span>
                          </span>
                          <span className="opacity-65 shrink-0">{entry.timestamp}</span>
                        </button>
                        {expanded && (
                          <pre className="a2a-wire-pre">
                            {JSON.stringify(entry.payload, null, 2)}
                          </pre>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="a2a-modal-footer">
          <span className="font-mono text-[10px] text-[#6E748F] dark:text-[#7A819E]">
            Live protocol traffic &middot; Zero mock data &middot; PII redacted
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] text-xs font-semibold text-[#111322] dark:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
