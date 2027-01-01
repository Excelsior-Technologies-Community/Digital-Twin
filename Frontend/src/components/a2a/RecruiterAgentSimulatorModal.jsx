import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Play,
  ShieldCheck,
  Square,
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
  { id: 'discover', label: '1. Discover Profile', status: 'pending' },
  { id: 'verify', label: '2. Verify Signature', status: 'pending' },
  { id: 'stream', label: '3. Live Screening', status: 'pending' },
  { id: 'persist', label: '4. Save Record', status: 'pending' },
];

const createContextId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ctx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
};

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
  embedded = false,
}) {
  const modalRef = useRef(null);
  const abortRef = useRef(null);

  const [selectedPresetId, setSelectedPresetId] = useState(ROLE_PRESETS[0].id);
  const [interviewQuestion, setInterviewQuestion] = useState(ROLE_PRESETS[0].question);
  const [jobDescription, setJobDescription] = useState(ROLE_PRESETS[0].jobDescription);
  const [isJdOpen, setIsJdOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [steps, setSteps] = useState(INITIAL_STEPS);
  const [runError, setRunError] = useState(null);
  const [credentialsResult, setCredentialsResult] = useState(null);
  const [interviewResult, setInterviewResult] = useState({
    statusText: '',
    answerText: '',
  });
  const [roleFitResult, setRoleFitResult] = useState({
    statusText: '',
    scorecard: null,
  });
  const [isRecordSaved, setIsRecordSaved] = useState(false);

  const handleClose = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsRunning(false);
    onClose();
  };

  useFocusTrap(Boolean(isOpen && !embedded), modalRef, handleClose);

  useEffect(() => {
    if (!isOpen || embedded) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, embedded]);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, []);

  const updateStep = (stepId, nextStatus) => {
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, status: nextStatus } : step
      )
    );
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
    setRunError('Simulation stopped.');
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
    setIsRunning(true);
    setRunError(null);
    setSteps(INITIAL_STEPS);
    setCredentialsResult(null);
    setInterviewResult({ statusText: '', answerText: '' });
    setRoleFitResult({ statusText: '', scorecard: null });
    setIsRecordSaved(false);

    let activeStepId = 'discover';

    try {
      activeStepId = 'discover';
      updateStep('discover', 'active');
      const [card, jwks] = await Promise.all([
        fetchTwinAgentCard(slug, controller.signal),
        fetchJwks(controller.signal),
      ]);
      updateStep('discover', 'done');

      activeStepId = 'verify';
      updateStep('verify', 'active');
      const { verification } = await verifyAgentCardWithJwksRefresh(
        card,
        jwks,
        controller.signal
      );
      if (!verification.verified && !verification.unavailable) {
        throw new Error(verification.reason || 'ES256 signature verification failed.');
      }
      updateStep('verify', 'done');

      activeStepId = 'stream';
      updateStep('stream', 'active');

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
      const turn1 = await sendA2ARpc(
        slug,
        'message/send',
        turn1Params,
        controller.signal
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
      let turn2FailureReason = '';
      const turn2 = await streamA2AMessage(slug, turn2Params, {
        signal: controller.signal,
        onFrame: (frame) => {
          const result = frame?.result;
          if (result?.kind === 'status-update') {
            const statusText =
              result?.status?.message?.parts?.[0]?.text ||
              (result?.status?.state === 'working'
                ? 'Reviewing verified experience...'
                : '');
            if (result?.status?.state === 'failed' && result?.status?.message?.parts?.[0]?.text) {
              turn2FailureReason = result.status.message.parts[0].text;
            }
            if (statusText) {
              setInterviewResult((prev) => ({
                ...prev,
                statusText,
              }));
            }
          } else if (result?.kind === 'artifact-update') {
            const textPart = extractArtifactPart([result.artifact], 'text');
            setInterviewResult({
              statusText: 'Completed',
              answerText: textPart?.text || '',
            });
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
      let turn3FailureReason = '';
      const turn3 = await streamA2AMessage(slug, turn3Params, {
        signal: controller.signal,
        onFrame: (frame) => {
          const result = frame?.result;
          if (result?.kind === 'status-update') {
            const statusText =
              result?.status?.message?.parts?.[0]?.text ||
              (result?.status?.state === 'working'
                ? 'Scoring alignment against role requirements...'
                : '');
            if (result?.status?.state === 'failed' && result?.status?.message?.parts?.[0]?.text) {
              turn3FailureReason = result.status.message.parts[0].text;
            }
            if (statusText) {
              setRoleFitResult((prev) => ({
                ...prev,
                statusText,
              }));
            }
          } else if (result?.kind === 'artifact-update') {
            const dataPart = extractArtifactPart([result.artifact], 'data');
            setRoleFitResult({
              statusText: 'Completed',
              scorecard: dataPart?.data || null,
            });
          }
        },
      });
      if (turn3.finalState === 'failed') {
        throw new Error(turn3FailureReason || 'Role-fit evaluation stream failed on backend.');
      }
      if (!turn3.finalTaskId) {
        throw new Error('Role-fit evaluation did not return a saved task record.');
      }
      updateStep('stream', 'done');

      activeStepId = 'persist';
      updateStep('persist', 'active');
      await sendA2ARpc(
        slug,
        'tasks/get',
        { id: turn3.finalTaskId, historyLength: 10 },
        controller.signal
      );
      setIsRecordSaved(true);
      updateStep('persist', 'done');
      onSimulationComplete?.();
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        return;
      }
      updateStep(activeStepId, 'error');
      setRunError(err?.message || 'A2A handshake simulation failed.');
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

  const hasResults = Boolean(
    credentialsResult || interviewResult.statusText || roleFitResult.statusText || isRunning
  );

  const simulatorContent = (
        <div className="space-y-5">
          <div className="a2a-surface p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                    className="a2a-btn a2a-btn--danger"
                  >
                    <Square className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRunSimulation}
                    disabled={!slug}
                    className="a2a-btn a2a-btn--primary"
                  >
                    <Play className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Run Live A2A Handshake</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1.5 min-w-0">
                <span className="a2a-section-label">Technical Interview Question</span>
                <input
                  type="text"
                  value={interviewQuestion}
                  onChange={(e) => setInterviewQuestion(e.target.value)}
                  disabled={isRunning}
                  maxLength={1000}
                  className="dt-input-sunlight w-full min-h-[40px] rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] px-3.5 py-2 text-xs sm:text-[13px] text-[#111322] dark:text-[#F4F6FB]"
                />
              </label>

              <div>
                <button
                  type="button"
                  onClick={() => setIsJdOpen((prev) => !prev)}
                  aria-expanded={isJdOpen}
                  aria-controls="a2a-custom-jd-panel"
                  className="a2a-inline-toggle"
                >
                  {isJdOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{isJdOpen ? 'Hide job description' : 'Customize job description'}</span>
                </button>

                <div
                  id="a2a-custom-jd-panel"
                  className={`a2a-collapse ${isJdOpen ? 'a2a-collapse--open' : ''}`}
                >
                  <div className="a2a-collapse-inner">
                    <label className="block space-y-1.5 pt-2.5 min-w-0">
                      <span className="a2a-section-label">Target Job Description</span>
                      <textarea
                        rows={3}
                        value={jobDescription}
                        onChange={(e) => setJobDescription(e.target.value)}
                        disabled={isRunning}
                        maxLength={4000}
                        className="dt-input-sunlight w-full rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] px-3.5 py-2 text-xs sm:text-[13px] text-[#111322] dark:text-[#F4F6FB] resize-y"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="a2a-stepper">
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
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                ) : step.status === 'done' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : step.status === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full border border-current shrink-0 opacity-55" aria-hidden="true" />
                )}
                <p className="text-xs font-semibold truncate">{step.label}</p>
              </div>
            ))}
          </div>

          {runError && (
            <div className="a2a-trust-banner a2a-trust-banner--warning">
              <div className="flex items-center gap-2 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{runError}</span>
              </div>
            </div>
          )}

          <div className="a2a-results-stack">
            {!hasResults ? (
              <div className="a2a-surface px-6 py-12 flex flex-col items-center justify-center text-center gap-2.5">
                <ShieldCheck className="w-8 h-8 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.6} aria-hidden="true" />
                <p className="font-display text-base font-bold text-[#111322] dark:text-[#F4F6FB]">
                  Ready to screen this Digital Twin
                </p>
                <p className="text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] max-w-lg leading-relaxed">
                  Select a role preset or customize the prompt above, then run a live recruiter screening to generate a verified profile snapshot, interview answer, and executive role-fit scorecard.
                </p>
              </div>
            ) : (
              <>
                {credentialsResult && (
                  <div className="a2a-surface-elevated p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="a2a-section-label">Verified Profile Snapshot</span>
                        <h3 className="font-display text-base font-bold text-[#111322] dark:text-[#F4F6FB] mt-0.5">
                          {credentialsResult.name}
                          {credentialsResult.title ? ` — ${credentialsResult.title}` : ''}
                        </h3>
                      </div>
                      <span className="a2a-badge a2a-badge--ok">Verified Record</span>
                    </div>

                    <div className="a2a-snapshot-stats">
                      <div className="a2a-stat-cell">
                        <span className="a2a-stat-value">
                          {(credentialsResult.skills || []).length}
                        </span>
                        <span className="a2a-stat-label">Skills</span>
                      </div>
                      <div className="a2a-stat-cell">
                        <span className="a2a-stat-value">
                          {(credentialsResult.experience || []).length}
                        </span>
                        <span className="a2a-stat-label">Experience</span>
                      </div>
                      <div className="a2a-stat-cell">
                        <span className="a2a-stat-value">
                          {(credentialsResult.education || []).length}
                        </span>
                        <span className="a2a-stat-label">Education</span>
                      </div>
                    </div>

                    {Array.isArray(credentialsResult.skills) && credentialsResult.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {credentialsResult.skills.slice(0, 10).map((skill) => (
                          <span key={skill} className="a2a-chip">
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(interviewResult.statusText || interviewResult.answerText) && (
                  <div className="a2a-surface-elevated p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="a2a-section-label">Technical Interview</span>
                      {interviewResult.statusText && !interviewResult.answerText && (
                        <span className="a2a-badge">{interviewResult.statusText}</span>
                      )}
                      {interviewResult.answerText && (
                        <span className="a2a-badge a2a-badge--ok">Completed</span>
                      )}
                    </div>

                    <div className="a2a-qa-question">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E] block mb-1">
                        Recruiter Agent
                      </span>
                      <p className="text-xs sm:text-sm font-medium text-[#111322] dark:text-[#F4F6FB] leading-relaxed">
                        {interviewQuestion}
                      </p>
                    </div>

                    {interviewResult.answerText ? (
                      <div className="a2a-qa-answer">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2D295E] dark:text-[#8DB9F0] block mb-1">
                          {twinName || 'Digital Twin'}
                        </span>
                        <p className="text-xs sm:text-sm leading-relaxed text-[#111322] dark:text-[#F4F6FB] whitespace-pre-wrap">
                          {interviewResult.answerText}
                        </p>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-2 text-xs text-[#6E748F] dark:text-[#7A819E] py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                        <span>Streaming response...</span>
                      </div>
                    )}
                  </div>
                )}

                {(roleFitResult.statusText || scorecard) && (
                  <div className="a2a-surface-elevated p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="a2a-section-label">Executive Role-Fit Scorecard</span>
                      <div className="flex flex-wrap items-center gap-1.5">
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
                    </div>

                    {scorecard ? (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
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
                              <span className="font-display text-xl font-bold text-[#111322] dark:text-[#F4F6FB] leading-none">
                                {fitScore}
                              </span>
                              <span className="font-mono text-[9px] uppercase tracking-wider text-[#6E748F] dark:text-[#7A819E]">
                                / 100
                              </span>
                            </div>
                          </div>
                          <p className="text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed flex-1">
                            {scorecard.summary}
                          </p>
                        </div>

                        <div className="a2a-scorecard-grid">
                          <div className="a2a-surface p-4 space-y-2.5">
                            <span className="a2a-section-label">Matched Skills</span>
                            {Array.isArray(scorecard.matchedSkills) && scorecard.matchedSkills.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {scorecard.matchedSkills.map((skill) => (
                                  <span key={`match-${skill}`} className="a2a-chip a2a-chip--match">
                                    {skill}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-[#6E748F] dark:text-[#7A819E]">
                                No direct skill matches flagged.
                              </p>
                            )}
                          </div>

                          <div className="a2a-surface p-4 space-y-2.5">
                            <span className="a2a-section-label">Areas to Explore / Gaps</span>
                            {Array.isArray(scorecard.gaps) && scorecard.gaps.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {scorecard.gaps.map((gap) => (
                                  <span key={`gap-${gap}`} className="a2a-chip a2a-chip--gap">
                                    {gap}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-[#6E748F] dark:text-[#7A819E]">
                                No major capability gaps flagged.
                              </p>
                            )}
                          </div>
                        </div>

                        {Array.isArray(scorecard.transferableSkills) && scorecard.transferableSkills.length > 0 && (
                          <div className="space-y-2">
                            <span className="a2a-section-label">Transferable Strengths</span>
                            <div className="flex flex-wrap gap-1.5">
                              {scorecard.transferableSkills.map((skill) => (
                                <span key={`transfer-${skill}`} className="a2a-chip">
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {Array.isArray(scorecard.followUpQuestions) && scorecard.followUpQuestions.length > 0 && (
                          <div className="space-y-2.5 pt-2 border-t border-[#E2E5F0] dark:border-[#23293D]">
                            <span className="a2a-section-label">Suggested Follow-Up Questions</span>
                            <ol className="a2a-question-list">
                              {scorecard.followUpQuestions.map((question, idx) => (
                                <li key={question} className="a2a-question-item">
                                  <span className="a2a-question-num">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
                                    {question}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="inline-flex items-center gap-2 text-xs text-[#6E748F] dark:text-[#7A819E] py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75} aria-hidden="true" />
                        <span>Evaluating candidate fit...</span>
                      </div>
                    )}
                  </div>
                )}

                {isRecordSaved && (
                  <div className="a2a-trust-banner a2a-trust-banner--verified">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Screening record saved to Agent Activity.</span>
                    </div>
                    <span className="a2a-badge a2a-badge--ok">Completed</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
  );

  if (embedded) {
    return simulatorContent;
  }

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
              Autonomous Screening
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
            className="a2a-icon-close shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="a2a-modal-body">
          {simulatorContent}
        </div>

        <div className="a2a-modal-footer">
          <span className="text-xs text-[#6E748F] dark:text-[#7A819E]">
            Live verified screening • Contact details protected
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="a2a-btn a2a-btn--outline"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
