import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useTheme } from '../../context/ThemeContext';
import {
  classifyConversationIntent,
  createAnimationState,
  createSculptedRobotRig,
  createStudioWaveformBackdrop,
  loadOptionalRobotGlb,
  updateRobotStage,
} from './robotGestureEngine';
import './voice.css';

const checkWebGLSupport = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      return false;
    }
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

const computeCameraZ = (aspect) => {
  if (!aspect || aspect >= 1.4) return 3.85;
  if (aspect >= 1.0) return 3.85 + (1.4 - aspect) * 1.15;
  return 4.35 + (1.0 - aspect) * 1.85;
};

export default function VoiceTwinStage3D({
  status = 'idle',
  getAudioMetrics,
  twinName = 'Digital Twin',
  latestUserText = '',
  latestModelText = '',
}) {
  const containerRef = useRef(null);
  const { isDarkMode } = useTheme();
  const isDarkRef = useRef(isDarkMode);
  const statusRef = useRef(status);
  const userTextRef = useRef(latestUserText);
  const modelTextRef = useRef(latestModelText);
  const metricsFnRef = useRef(getAudioMetrics);
  const [isWebGLUnavailable, setIsWebGLUnavailable] = useState(() => !checkWebGLSupport());

  useEffect(() => {
    isDarkRef.current = isDarkMode;
  }, [isDarkMode]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    userTextRef.current = latestUserText;
  }, [latestUserText]);

  useEffect(() => {
    modelTextRef.current = latestModelText;
  }, [latestModelText]);

  useEffect(() => {
    metricsFnRef.current = getAudioMetrics;
  }, [getAudioMetrics]);

  useEffect(() => {
    if (isWebGLUnavailable) return undefined;
    const container = containerRef.current;
    if (!container) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(1, container.clientWidth || 640);
    let height = Math.max(1, container.clientHeight || 340);
    let isDisposed = false;

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      container.appendChild(renderer.domElement);
    } catch {
      if (renderer) {
        if (renderer.domElement && container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
        if (typeof renderer.dispose === 'function') {
          renderer.dispose();
        }
      }
      const fallbackId = requestAnimationFrame(() => {
        setIsWebGLUnavailable(true);
      });
      return () => cancelAnimationFrame(fallbackId);
    }

    const onContextLost = (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      isDisposed = true;
      setIsWebGLUnavailable(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(30, aspect, 0.1, 50);
    camera.position.set(0, 0.98, computeCameraZ(aspect));
    camera.lookAt(0, 0.94, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf8fbff, 0xcbd5e1, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.55);
    keyLight.position.set(3.2, 4.4, 5.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.88);
    fillLight.position.set(-4.2, 2.2, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-2.2, 3.1, -3.8);
    scene.add(rimLight);

    const backdrop = createStudioWaveformBackdrop({ isDarkMode: isDarkRef.current });
    scene.add(backdrop.group);

    let activeRig = createSculptedRobotRig({ isDarkMode: isDarkRef.current });
    scene.add(activeRig.root);

    loadOptionalRobotGlb('/models/robot-twin.glb', { isDarkMode: isDarkRef.current }).then(
      (glbRig) => {
        if (!glbRig) return;
        if (isDisposed) {
          glbRig.dispose();
          return;
        }
        const previousRig = activeRig;
        scene.remove(previousRig.root);
        previousRig.dispose();
        activeRig = glbRig;
        scene.add(activeRig.root);
      }
    );

    const resizeToContainer = () => {
      if (isDisposed) return;
      width = Math.max(1, container.clientWidth || 1);
      height = Math.max(1, container.clientHeight || 1);
      const nextAspect = width / height;
      camera.aspect = nextAspect;
      camera.position.z = computeCameraZ(nextAspect);
      camera.lookAt(0, 0.94, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    };

    const resizeObserver =
      typeof ResizeObserver === 'function' ? new ResizeObserver(resizeToContainer) : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }

    let isDocumentVisible = typeof document !== 'undefined' ? !document.hidden : true;
    const onVisibilityChange = () => {
      isDocumentVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const animState = createAnimationState();
    let lastDark = isDarkRef.current;
    let prevTime = performance.now();
    let elapsed = 0;
    let rafId = null;

    const animate = (now) => {
      if (isDisposed) return;
      rafId = requestAnimationFrame(animate);
      if (!isDocumentVisible) {
        prevTime = now;
        return;
      }

      const delta = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += delta;

      const dark = isDarkRef.current;
      if (dark !== lastDark) {
        lastDark = dark;
        activeRig.setTheme(dark);
        backdrop.setTheme(dark);
        hemiLight.intensity = dark ? 0.56 : 0.72;
        rimLight.intensity = dark ? 1.25 : 0.95;
        renderer.toneMappingExposure = dark ? 1.06 : 1.12;
      }

      const currentStatus = statusRef.current;
      const metrics =
        typeof metricsFnRef.current === 'function' ? metricsFnRef.current() : null;
      const intent = classifyConversationIntent({
        status: currentStatus,
        latestUserText: userTextRef.current,
        latestModelText: modelTextRef.current,
      });

      updateRobotStage(activeRig, backdrop, animState, {
        delta,
        elapsed,
        status: currentStatus,
        intent,
        metrics,
        isDarkMode: dark,
        reducedMotion: prefersReduced,
      });

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      isDisposed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      scene.remove(activeRig.root);
      activeRig.dispose();
      scene.remove(backdrop.group);
      backdrop.dispose();

      scene.environment = null;
      envRenderTarget.dispose();
      scene.clear();
      renderer.dispose();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isWebGLUnavailable]);

  if (isWebGLUnavailable) {
    const bustStateClass =
      status === 'speaking'
        ? 'voice-fallback-bust--speaking'
        : status === 'listening'
          ? 'voice-fallback-bust--listening'
          : status === 'error'
            ? 'voice-fallback-bust--error'
            : '';

    return (
      <div
        className={`voice-fallback-bust-scene ${bustStateClass}`}
        role="img"
        aria-label={`${twinName} waist-up robot assistant (${status})`}
      >
        <div className="voice-fallback-ring voice-fallback-ring--outer" aria-hidden="true" />
        <div className="voice-fallback-ring" aria-hidden="true" />
        <svg
          viewBox="0 0 220 200"
          className="voice-fallback-bust-svg"
          aria-hidden="true"
        >
          <path
            d="M66 200 C66 146 78 124 110 124 C142 124 154 146 154 200 Z"
            className="voice-fallback-armor"
          />
          <rect x="97" y="106" width="26" height="22" rx="6" className="voice-fallback-metal" />
          <rect x="74" y="42" width="72" height="68" rx="32" className="voice-fallback-armor" />
          <rect x="83" y="59" width="54" height="36" rx="14" className="voice-fallback-visor" />
          <rect x="95" y="71" width="10" height="7" rx="3.5" className="voice-fallback-led" />
          <rect x="115" y="71" width="10" height="7" rx="3.5" className="voice-fallback-led" />
          <path
            d="M101 86 Q110 91 119 86"
            fill="none"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="voice-fallback-led-stroke"
          />
          <circle cx="71" cy="76" r="8" className="voice-fallback-metal" />
          <circle cx="149" cy="76" r="8" className="voice-fallback-metal" />
          <circle cx="71" cy="76" r="4" className="voice-fallback-led" />
          <circle cx="149" cy="76" r="4" className="voice-fallback-led" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="voice-stage-canvas-host"
      role="img"
      aria-label={`${twinName} interactive 3D humanoid voice twin (${status})`}
    />
  );
}
