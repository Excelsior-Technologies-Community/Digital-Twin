import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, ShieldCheck, X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import AgentCardModal from './AgentCardModal';
import RecruiterAgentSimulatorModal from './RecruiterAgentSimulatorModal';
import './a2a.css';

const TABS = [
  { id: 'card', label: 'Agent Card', Icon: ShieldCheck },
  { id: 'simulate', label: 'Simulate Agent', Icon: Bot },
];

export default function A2AAgentModal({
  isOpen,
  onClose,
  slug,
  twinName,
  initialTab = 'card',
  onSimulationComplete,
}) {
  const modalRef = useRef(null);
  const [activeTab, setActiveTab] = useState(
    initialTab === 'simulate' ? 'simulate' : 'card'
  );

  useFocusTrap(isOpen, modalRef, onClose);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleTabKeyDown = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    const nextEl = document.getElementById(`a2a-tab-${nextTab.id}`);
    nextEl?.focus();
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="a2a-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="a2a-unified-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="a2a-modal a2a-modal--unified"
      >
        <div className="a2a-modal-header">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="a2a-unified-modal-title"
              className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#111322] dark:text-[#F4F6FB] truncate"
            >
              A2A Agent
            </h2>
            {twinName && (
              <p className="text-xs text-[#4E536B] dark:text-[#A3A9C2] truncate">
                {twinName}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close A2A Agent modal"
            className="a2a-icon-close shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="a2a-tabs-bar">
          <div
            role="tablist"
            aria-label="A2A Agent views"
            className="a2a-tabs"
          >
            {TABS.map((tab, idx) => {
              const isSelected = activeTab === tab.id;
              const TabIcon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  id={`a2a-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`a2a-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`a2a-tab ${isSelected ? 'a2a-tab--active' : ''}`}
                >
                  <TabIcon
                    className="w-3.5 h-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="a2a-modal-body">
          <div
            id="a2a-panel-card"
            role="tabpanel"
            aria-labelledby="a2a-tab-card"
            hidden={activeTab !== 'card'}
            className={activeTab === 'card' ? 'block' : 'hidden'}
          >
            <AgentCardModal
              embedded
              isOpen={isOpen}
              onClose={onClose}
              slug={slug}
              twinName={twinName}
              onOpenSimulator={() => setActiveTab('simulate')}
            />
          </div>

          <div
            id="a2a-panel-simulate"
            role="tabpanel"
            aria-labelledby="a2a-tab-simulate"
            hidden={activeTab !== 'simulate'}
            className={activeTab === 'simulate' ? 'block' : 'hidden'}
          >
            <RecruiterAgentSimulatorModal
              embedded
              isOpen={isOpen}
              onClose={onClose}
              slug={slug}
              twinName={twinName}
              onSimulationComplete={onSimulationComplete}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
