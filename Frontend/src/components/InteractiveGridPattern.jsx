import { useEffect, useRef } from 'react';

const FADE_DURATION_MS = 160;

export default function InteractiveGridPattern({
  cellSize = 32,
  className = 'absolute inset-0 pointer-events-none z-0',
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const wrapperEl = wrapperRef.current;
    const canvasEl = canvasRef.current;
    const hostEl = wrapperEl?.parentElement;
    if (!wrapperEl || !canvasEl || !hostEl || typeof window === 'undefined') {
      return undefined;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePrimary = window.matchMedia('(pointer: coarse)').matches;
    const hasFinePointer = window.matchMedia('(any-pointer: fine)').matches;

    if (prefersReduced || (isCoarsePrimary && !hasFinePointer)) {
      return undefined;
    }

    const ctx = canvasEl.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    const stepSize = Math.max(8, Number(cellSize) || 32);
    const cellsMap = new Map();
    let activeKey = null;
    let rafId = null;
    let isDark = document.documentElement.classList.contains('dark');
    let width = 0;
    let height = 0;
    let isDisposed = false;

    const renderFrame = (now) => {
      if (isDisposed) return false;
      ctx.clearRect(0, 0, width, height);

      let hasFadingCells = false;
      cellsMap.forEach((cell, key) => {
        if (cell.isLeaving) {
          const elapsed = Math.max(0, now - cell.lastTime);
          cell.alpha = Math.max(0, cell.alpha - elapsed / FADE_DURATION_MS);
          cell.lastTime = now;
          if (cell.alpha <= 0.005) {
            cellsMap.delete(key);
            return;
          }
          hasFadingCells = true;
        } else {
          cell.alpha = 1;
          cell.lastTime = now;
        }

        const x = cell.col * stepSize;
        const y = cell.row * stepSize;
        const a = cell.alpha;

        if (isDark) {
          ctx.fillStyle = `rgba(141, 185, 240, ${(0.17 * a).toFixed(3)})`;
          ctx.strokeStyle = `rgba(141, 185, 240, ${(0.52 * a).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(141, 185, 240, ${(0.24 * a).toFixed(3)})`;
          ctx.strokeStyle = `rgba(45, 41, 94, ${(0.34 * a).toFixed(3)})`;
        }

        ctx.fillRect(x, y, stepSize, stepSize);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, stepSize - 1, stepSize - 1);
      });

      return hasFadingCells;
    };

    const tick = (now) => {
      rafId = null;
      const shouldContinue = renderFrame(now);
      if (shouldContinue && !isDisposed) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const scheduleFrame = () => {
      if (rafId !== null || isDisposed) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const updateCanvasSize = () => {
      if (isDisposed) return;
      const rect = wrapperEl.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = nextWidth;
      height = nextHeight;
      canvasEl.width = Math.max(1, Math.round(nextWidth * dpr));
      canvasEl.height = Math.max(1, Math.round(nextHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderFrame(performance.now());
    };

    const clearActiveCell = (now) => {
      if (activeKey && cellsMap.has(activeKey)) {
        const previous = cellsMap.get(activeKey);
        previous.isLeaving = true;
        previous.lastTime = now;
      }
      activeKey = null;
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = wrapperEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) {
        if (activeKey) {
          clearActiveCell(performance.now());
          scheduleFrame();
        }
        return;
      }

      const col = Math.floor(relX / stepSize);
      const row = Math.floor(relY / stepSize);
      const nextKey = `${col}:${row}`;

      if (nextKey === activeKey) return;

      const now = performance.now();
      clearActiveCell(now);

      activeKey = nextKey;
      cellsMap.set(nextKey, {
        col,
        row,
        alpha: 1,
        isLeaving: false,
        lastTime: now,
      });

      renderFrame(now);
      if (cellsMap.size > 1) {
        scheduleFrame();
      }
    };

    const handlePointerLeave = () => {
      if (!activeKey && cellsMap.size === 0) return;
      clearActiveCell(performance.now());
      scheduleFrame();
    };

    updateCanvasSize();

    let resizeObserver = null;
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(updateCanvasSize);
      resizeObserver.observe(wrapperEl);
    } else {
      window.addEventListener('resize', updateCanvasSize);
    }

    const themeObserver = new MutationObserver(() => {
      const nextIsDark = document.documentElement.classList.contains('dark');
      if (nextIsDark !== isDark) {
        isDark = nextIsDark;
        renderFrame(performance.now());
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    hostEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    hostEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      isDisposed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', updateCanvasSize);
      }
      themeObserver.disconnect();
      hostEl.removeEventListener('pointermove', handlePointerMove);
      hostEl.removeEventListener('pointerleave', handlePointerLeave);
      cellsMap.clear();
    };
  }, [cellSize]);

  const gridSizeValue = `${cellSize}px ${cellSize}px`;

  return (
    <div ref={wrapperRef} aria-hidden="true" className={className}>
      <div
        className="pointer-events-none absolute inset-0 dark:hidden"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(17, 19, 34, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 19, 34, 0.045) 1px, transparent 1px)',
          backgroundSize: gridSizeValue,
          backgroundPosition: '0 0',
        }}
      />
      <div
        className="pointer-events-none hidden dark:block absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(244, 246, 251, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(244, 246, 251, 0.05) 1px, transparent 1px)',
          backgroundSize: gridSizeValue,
          backgroundPosition: '0 0',
        }}
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 w-full h-full"
      />
    </div>
  );
}
