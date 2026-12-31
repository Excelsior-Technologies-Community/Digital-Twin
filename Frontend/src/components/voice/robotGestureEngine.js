import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const GREETING_RE = /\b(hello|hi|hey|introduce|who are you|about yourself|welcome|good morning|good afternoon|good evening)\b/i;
const THINKING_RE = /\b(challenge|challenges|weakness|weaknesses|gap|gaps|problem|problems|bug|bugs|fix|why|tradeoff|trade-off|debug|hardest|difficult|mistake|conflict|failure)\b/i;
const ENUMERATING_RE = /\b(skills|list|experience|years|projects|compare|strengths|top|education|roles|certifications|stack|summary|highlights|achievements)\b/i;
const EXPLAINING_RE = /\b(technical|project|architecture|react|node|flutter|api|database|sql|mysql|docker|kubernetes|system|how|walk through|design|build|code|backend|frontend|pipeline|model|agent|security|performance)\b/i;
const AFFIRMATIVE_RE = /\b(thanks|thank you|great|awesome|good|proud|impact|result|results|hire|ready|yes|appreciate|pleasure|excited|glad|perfect)\b/i;

const damp = (current, target, speed, delta) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-speed * delta));

const dampEuler = (euler, tx, ty, tz, speed, delta) => {
  const factor = 1 - Math.exp(-speed * delta);
  euler.x = THREE.MathUtils.lerp(euler.x, tx, factor);
  euler.y = THREE.MathUtils.lerp(euler.y, ty, factor);
  euler.z = THREE.MathUtils.lerp(euler.z, tz, factor);
};

export function classifyConversationIntent({
  status = 'idle',
  latestUserText = '',
  latestModelText = '',
} = {}) {
  const userStr = String(latestUserText || '').trim();
  const modelStr = String(latestModelText || '').trim();
  const combined = `${userStr} ${modelStr}`.trim();

  if (status === 'error') {
    return { pose: 'error', expression: 'amber', energyBias: 0.1 };
  }

  if (status === 'connecting' || status === 'thinking') {
    return { pose: 'thinking', expression: 'thinking', energyBias: 0.35 };
  }

  if (status === 'idle' || status === 'ended') {
    return { pose: 'idle', expression: 'calm', energyBias: 0.18 };
  }

  if (status === 'listening') {
    if (userStr && GREETING_RE.test(userStr)) {
      return { pose: 'greeting', expression: 'happy', energyBias: 0.5 };
    }
    if (userStr && THINKING_RE.test(userStr)) {
      return { pose: 'thinking', expression: 'thinking', energyBias: 0.45 };
    }
    return { pose: 'listening', expression: 'attentive', energyBias: 0.48 };
  }

  if (GREETING_RE.test(userStr) || (modelStr.length < 180 && GREETING_RE.test(modelStr))) {
    return { pose: 'greeting', expression: 'happy', energyBias: 0.8 };
  }
  if (THINKING_RE.test(userStr)) {
    return { pose: 'thinking', expression: 'thinking', energyBias: 0.72 };
  }
  if (AFFIRMATIVE_RE.test(userStr) || (modelStr.length < 220 && AFFIRMATIVE_RE.test(modelStr))) {
    return { pose: 'affirmative', expression: 'happy', energyBias: 0.76 };
  }
  if (ENUMERATING_RE.test(combined)) {
    return { pose: 'enumerating', expression: 'focused', energyBias: 0.82 };
  }
  if (EXPLAINING_RE.test(combined)) {
    return { pose: 'explaining', expression: 'focused', energyBias: 0.86 };
  }

  return { pose: 'explaining', expression: 'attentive', energyBias: 0.75 };
}

const drawRoundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const createVisorController = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const drawDotMatrixEye = (cx, cy, w, h, color, glowColor, scaleY, tiltRad, mode) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);

    const effectiveH = Math.max(4, h * scaleY);

    if (mode === 'happy' && scaleY > 0.35) {
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, effectiveH * 0.28, w * 0.44, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      ctx.shadowBlur = 6;
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, effectiveH * 0.28, w * 0.44, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = glowColor;
    ctx.globalAlpha = 0.28;
    drawRoundedRectPath(ctx, -w / 2 - 4, -effectiveH / 2 - 4, w + 8, effectiveH + 8, Math.min(w, effectiveH) * 0.44);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.save();
    drawRoundedRectPath(ctx, -w / 2, -effectiveH / 2, w, effectiveH, Math.min(w, effectiveH) * 0.42);
    ctx.clip();

    const baseGrad = ctx.createRadialGradient(0, -effectiveH * 0.14, 4, 0, 0, Math.max(w, effectiveH) * 0.65);
    baseGrad.addColorStop(0, '#E0F7FF');
    baseGrad.addColorStop(0.55, color);
    baseGrad.addColorStop(1, glowColor);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(-w / 2 - 2, -effectiveH / 2 - 2, w + 4, effectiveH + 4);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(6, 18, 32, 0.32)';
    const step = 7;
    for (let y = -effectiveH / 2; y <= effectiveH / 2; y += step) {
      ctx.fillRect(-w / 2 - 2, y, w + 4, 2);
    }
    for (let x = -w / 2; x <= w / 2; x += step) {
      ctx.fillRect(x, -effectiveH / 2 - 2, 2, effectiveH + 4);
    }

    ctx.restore();
    ctx.restore();
  };

  const render = ({
    expression = 'calm',
    blink = 0,
    gazeX = 0,
    gazeY = 0,
    mouthEnergy = 0,
    bass = 0,
    mid = 0,
    treble = 0,
    elapsed = 0,
    isSpeaking = false,
  }) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isError = expression === 'amber';
    const coreColor = isError ? '#FCD34D' : '#7DD3FC';
    const glowColor = isError ? '#F59E0B' : '#38BDF8';

    const eyeScaleY = Math.max(0.08, 1 - blink);
    const gx = THREE.MathUtils.clamp(gazeX, -14, 14);
    const gy = THREE.MathUtils.clamp(gazeY, -10, 10);
    const eyeY = 104 + gy;
    const leftEyeX = 180 + gx;
    const rightEyeX = 332 + gx;
    const eyeW = expression === 'attentive' ? 76 : 72;
    const eyeH = expression === 'focused' ? 46 : 54;
    const leftTilt = expression === 'focused' ? 0.08 : 0;
    const rightTilt = expression === 'focused' ? -0.08 : 0;
    const mode = expression === 'happy' ? 'happy' : 'rect';

    drawDotMatrixEye(leftEyeX, eyeY, eyeW, eyeH, coreColor, glowColor, eyeScaleY, leftTilt, mode);
    drawDotMatrixEye(rightEyeX, eyeY, eyeW, eyeH, coreColor, glowColor, eyeScaleY, rightTilt, mode);

    const mouthCenterY = 178;
    const mouthCenterX = 256 + gx * 0.4;

    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.lineCap = 'round';

    if (isSpeaking && mouthEnergy > 0.025) {
      const barCount = 11;
      const barSpacing = 12;
      const totalWidth = (barCount - 1) * barSpacing;
      const startX = mouthCenterX - totalWidth / 2;

      for (let i = 0; i < barCount; i += 1) {
        const norm = (i / (barCount - 1)) * 2 - 1;
        const envelope = Math.cos(norm * Math.PI * 0.48);
        const freqWeight =
          Math.abs(norm) < 0.35 ? bass * 0.75 + mid * 0.55 : mid * 0.65 + treble * 0.75;
        const wave = 0.62 + 0.38 * Math.sin(elapsed * 21 + i * 0.92);
        const barH = Math.max(6, Math.min(44, (8 + mouthEnergy * 28 + freqWeight * 24) * envelope * wave));
        const bx = startX + i * barSpacing;

        ctx.shadowBlur = 14;
        ctx.fillStyle = glowColor;
        drawRoundedRectPath(ctx, bx - 3.6, mouthCenterY - barH / 2, 7.2, barH, 3.6);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#E0F7FF';
        drawRoundedRectPath(ctx, bx - 1.9, mouthCenterY - barH * 0.42, 3.8, barH * 0.84, 2);
        ctx.fill();
      }
    } else {
      const smileDepth = expression === 'happy' ? 20 : expression === 'thinking' ? 5 : 13;
      const smileHalfW = expression === 'happy' ? 56 : expression === 'thinking' ? 38 : 48;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(mouthCenterX - smileHalfW, mouthCenterY - 2);
      ctx.quadraticCurveTo(mouthCenterX, mouthCenterY + smileDepth, mouthCenterX + smileHalfW, mouthCenterY - 2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = isError ? '#FEF3C7' : '#E0F7FF';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(mouthCenterX - smileHalfW, mouthCenterY - 2);
      ctx.quadraticCurveTo(mouthCenterX, mouthCenterY + smileDepth, mouthCenterX + smileHalfW, mouthCenterY - 2);
      ctx.stroke();
    }

    ctx.restore();
    texture.needsUpdate = true;
  };

  render({ expression: 'calm', blink: 0, gazeX: 0, gazeY: 0, mouthEnergy: 0, elapsed: 0, isSpeaking: false });

  return {
    texture,
    render,
    dispose: () => {
      texture.dispose();
    },
  };
};

const createExtrudedArmorPlate = (points, depth, bevelSize = 0.018, bevelThickness = 0.018) => {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  geometry.center();
  return geometry;
};

const createHandRig = (sideSign, materials) => {
  const wristPivot = new THREE.Group();
  wristPivot.position.set(0, -0.345, 0);

  const wristJoint = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.042, 0.056, 20),
    materials.darkMetal
  );
  wristPivot.add(wristJoint);

  const wristRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.006, 10, 24),
    materials.silverTrim
  );
  wristRing.rotation.x = Math.PI / 2;
  wristPivot.add(wristRing);

  const handGroup = new THREE.Group();
  handGroup.position.set(0, -0.045, 0);
  wristPivot.add(handGroup);

  const palmArmor = new THREE.Mesh(
    new RoundedBoxGeometry(0.056, 0.132, 0.122, 4, 0.018),
    materials.pearlArmor
  );
  palmArmor.position.set(-sideSign * 0.004, -0.064, 0);
  handGroup.add(palmArmor);

  const palmPad = new THREE.Mesh(
    new RoundedBoxGeometry(0.022, 0.098, 0.096, 3, 0.01),
    materials.darkMetal
  );
  palmPad.position.set(sideSign * 0.022, -0.062, 0);
  handGroup.add(palmPad);

  const palmLed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.006, 16),
    materials.cyanGlow
  );
  palmLed.rotation.z = Math.PI / 2;
  palmLed.position.set(sideSign * 0.032, -0.062, 0);
  handGroup.add(palmLed);

  const fingerSpecs = [
    { z: 0.041, len1: 0.048, len2: 0.04, r: 0.0115 },
    { z: 0.014, len1: 0.056, len2: 0.044, r: 0.012 },
    { z: -0.014, len1: 0.051, len2: 0.041, r: 0.0115 },
    { z: -0.041, len1: 0.042, len2: 0.034, r: 0.01 },
  ];

  const fingers = fingerSpecs.map((spec) => {
    const proximalPivot = new THREE.Group();
    proximalPivot.position.set(0, -0.128, spec.z);
    handGroup.add(proximalPivot);

    const knuckle = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r * 1.04, 12, 10),
      materials.darkMetal
    );
    proximalPivot.add(knuckle);

    const seg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r * 0.92, spec.len1 * 0.72, 6, 12),
      materials.pearlArmor
    );
    seg1.position.set(0, -spec.len1 * 0.52, 0);
    proximalPivot.add(seg1);

    const distalPivot = new THREE.Group();
    distalPivot.position.set(0, -spec.len1, 0);
    proximalPivot.add(distalPivot);

    const midJoint = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r * 0.92, 10, 8),
      materials.darkMetal
    );
    distalPivot.add(midJoint);

    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(spec.r * 0.84, spec.len2 * 0.68, 6, 12),
      materials.pearlArmor
    );
    seg2.position.set(0, -spec.len2 * 0.5, 0);
    distalPivot.add(seg2);

    const tipPad = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r * 0.7, 10, 8),
      materials.darkMetal
    );
    tipPad.position.set(sideSign * 0.002, -spec.len2 * 0.92, 0);
    distalPivot.add(tipPad);

    return { proximalPivot, distalPivot };
  });

  const thumbBasePivot = new THREE.Group();
  thumbBasePivot.position.set(sideSign * 0.012, -0.044, 0.062);
  thumbBasePivot.rotation.set(-0.42, 0, sideSign * 0.28);
  handGroup.add(thumbBasePivot);

  const thumbJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 12, 10),
    materials.darkMetal
  );
  thumbBasePivot.add(thumbJoint);

  const thumbSeg1 = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0125, 0.036, 6, 12),
    materials.pearlArmor
  );
  thumbSeg1.position.set(0, -0.026, 0.014);
  thumbSeg1.rotation.x = -0.46;
  thumbBasePivot.add(thumbSeg1);

  const thumbDistalPivot = new THREE.Group();
  thumbDistalPivot.position.set(0, -0.048, 0.028);
  thumbBasePivot.add(thumbDistalPivot);

  const thumbJoint2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.0115, 10, 8),
    materials.darkMetal
  );
  thumbDistalPivot.add(thumbJoint2);

  const thumbSeg2 = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.0108, 0.026, 6, 12),
    materials.pearlArmor
  );
  thumbSeg2.position.set(0, -0.022, 0.008);
  thumbSeg2.rotation.x = -0.25;
  thumbDistalPivot.add(thumbSeg2);

  return {
    wristPivot,
    handGroup,
    fingers,
    thumbBasePivot,
    thumbDistalPivot,
  };
};

const createArmRig = (sideSign, materials) => {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(sideSign * 0.49, 0.895, -0.01);

  const shoulderSocket = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 28, 22),
    materials.darkMetal
  );
  shoulderPivot.add(shoulderSocket);

  const pauldron = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
    materials.pearlArmor
  );
  pauldron.scale.set(1.06, 0.94, 1.05);
  pauldron.position.set(sideSign * 0.018, 0.032, 0);
  pauldron.rotation.z = -sideSign * 0.34;
  shoulderPivot.add(pauldron);

  const pauldronTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.128, 0.008, 10, 32),
    materials.silverTrim
  );
  pauldronTrim.rotation.x = Math.PI / 2;
  pauldronTrim.rotation.y = sideSign * 0.32;
  pauldronTrim.position.set(sideSign * 0.016, 0.016, 0);
  shoulderPivot.add(pauldronTrim);

  const upperCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.06, 0.34, 24),
    materials.darkMetal
  );
  upperCore.position.set(0, -0.19, 0);
  shoulderPivot.add(upperCore);

  const bicepArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.08, 0.23, 28),
    materials.pearlArmor
  );
  bicepArmor.scale.set(0.95, 1, 1.04);
  bicepArmor.position.set(sideSign * 0.006, -0.185, 0);
  shoulderPivot.add(bicepArmor);

  const bicepBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.084, 0.007, 10, 26),
    materials.silverTrim
  );
  bicepBand.rotation.x = Math.PI / 2;
  bicepBand.position.set(sideSign * 0.005, -0.295, 0);
  shoulderPivot.add(bicepBand);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -0.37, 0);
  shoulderPivot.add(elbowPivot);

  const elbowSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 22, 18),
    materials.darkMetal
  );
  elbowPivot.add(elbowSphere);

  const elbowCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.142, 18),
    materials.silverTrim
  );
  elbowCap.rotation.z = Math.PI / 2;
  elbowPivot.add(elbowCap);

  const forearmCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.048, 0.31, 24),
    materials.darkMetal
  );
  forearmCore.position.set(0, -0.17, 0);
  elbowPivot.add(forearmCore);

  const forearmArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.086, 0.062, 0.26, 28),
    materials.pearlArmor
  );
  forearmArmor.scale.set(0.92, 1, 1.08);
  forearmArmor.position.set(sideSign * 0.004, -0.165, 0.004);
  elbowPivot.add(forearmArmor);

  const forearmLed = new THREE.Mesh(
    new RoundedBoxGeometry(0.01, 0.15, 0.014, 2, 0.003),
    materials.cyanGlow
  );
  forearmLed.position.set(sideSign * 0.072, -0.16, 0.025);
  elbowPivot.add(forearmLed);

  const handRig = createHandRig(-sideSign, materials);
  elbowPivot.add(handRig.wristPivot);

  return {
    shoulderPivot,
    elbowPivot,
    wristPivot: handRig.wristPivot,
    handGroup: handRig.handGroup,
    fingers: handRig.fingers,
    thumbBasePivot: handRig.thumbBasePivot,
    thumbDistalPivot: handRig.thumbDistalPivot,
  };
};

export function createSculptedRobotRig({ isDarkMode = false } = {}) {
  const root = new THREE.Group();

  const materials = {
    pearlArmor: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#F4F7FB'),
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      envMapIntensity: isDarkMode ? 1.05 : 1.15,
    }),
    silverTrim: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#94A3B8'),
      metalness: 0.68,
      roughness: 0.3,
      envMapIntensity: isDarkMode ? 1.0 : 1.15,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E293B'),
      metalness: 0.78,
      roughness: 0.34,
      envMapIntensity: isDarkMode ? 1.05 : 0.95,
    }),
    visorGlass: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#090D16'),
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.25,
    }),
    cyanGlow: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#38BDF8'),
      emissive: new THREE.Color('#38BDF8'),
      emissiveIntensity: 1.7,
      roughness: 0.22,
      metalness: 0.1,
    }),
  };

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.26, 0);
  root.add(torsoGroup);

  const lowerWaistBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.245, 0.275, 0.54, 32),
    materials.darkMetal
  );
  lowerWaistBase.scale.set(1, 1, 0.72);
  lowerWaistBase.position.set(0, -0.05, -0.015);
  torsoGroup.add(lowerWaistBase);

  for (let i = 0; i < 4; i += 1) {
    const t = i / 3;
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.268 + t * 0.028, 0.254 + t * 0.024, 0.072, 32),
      materials.silverTrim
    );
    plate.scale.set(1.02, 1, 0.74);
    plate.position.set(0, -0.14 + i * 0.1, -0.008);
    torsoGroup.add(plate);

    const innerGroove = new THREE.Mesh(
      new THREE.TorusGeometry(0.252 + t * 0.024, 0.007, 8, 36),
      materials.darkMetal
    );
    innerGroove.rotation.x = Math.PI / 2;
    innerGroove.scale.set(1.02, 0.74, 1);
    innerGroove.position.set(0, -0.095 + i * 0.1, -0.008);
    torsoGroup.add(innerGroove);
  }

  const abFrontStrip = new THREE.Mesh(
    new RoundedBoxGeometry(0.055, 0.36, 0.03, 3, 0.01),
    materials.darkMetal
  );
  abFrontStrip.position.set(0, 0.06, 0.195);
  torsoGroup.add(abFrontStrip);

  const abCoreLed = new THREE.Mesh(
    new RoundedBoxGeometry(0.014, 0.26, 0.008, 2, 0.003),
    materials.cyanGlow
  );
  abCoreLed.position.set(0, 0.06, 0.212);
  torsoGroup.add(abCoreLed);

  const waistSideGuardLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.09, 0.34, 0.22, 4, 0.028),
    materials.pearlArmor
  );
  waistSideGuardLeft.position.set(0.27, 0.08, -0.01);
  waistSideGuardLeft.rotation.z = -0.12;
  torsoGroup.add(waistSideGuardLeft);

  const waistSideGuardRight = new THREE.Mesh(
    new RoundedBoxGeometry(0.09, 0.34, 0.22, 4, 0.028),
    materials.pearlArmor
  );
  waistSideGuardRight.position.set(-0.27, 0.08, -0.01);
  waistSideGuardRight.rotation.z = 0.12;
  torsoGroup.add(waistSideGuardRight);

  const chestChassis = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.44, 0.36, 5, 0.085),
    materials.darkMetal
  );
  chestChassis.position.set(0, 0.49, -0.01);
  torsoGroup.add(chestChassis);

  const backCarapace = new THREE.Mesh(
    new RoundedBoxGeometry(0.78, 0.48, 0.22, 5, 0.08),
    materials.pearlArmor
  );
  backCarapace.position.set(0, 0.51, -0.13);
  torsoGroup.add(backCarapace);

  const pecPointsRight = [
    [-0.015, -0.16],
    [-0.27, -0.12],
    [-0.35, 0.03],
    [-0.31, 0.19],
    [-0.1, 0.22],
    [-0.01, 0.13],
  ];
  const pecGeoRight = createExtrudedArmorPlate(pecPointsRight, 0.095, 0.032, 0.032);
  const pecRight = new THREE.Mesh(pecGeoRight, materials.pearlArmor);
  pecRight.position.set(-0.185, 0.505, 0.155);
  pecRight.rotation.y = 0.2;
  pecRight.rotation.x = -0.09;
  torsoGroup.add(pecRight);

  const pecPointsLeft = pecPointsRight.map(([x, y]) => [-x, y]);
  const pecGeoLeft = createExtrudedArmorPlate(pecPointsLeft, 0.095, 0.032, 0.032);
  const pecLeft = new THREE.Mesh(pecGeoLeft, materials.pearlArmor);
  pecLeft.position.set(0.185, 0.505, 0.155);
  pecLeft.rotation.y = -0.2;
  pecLeft.rotation.x = -0.09;
  torsoGroup.add(pecLeft);

  const sternumCore = new THREE.Mesh(
    new RoundedBoxGeometry(0.056, 0.28, 0.06, 3, 0.014),
    materials.silverTrim
  );
  sternumCore.position.set(0, 0.515, 0.19);
  torsoGroup.add(sternumCore);

  const chestLedLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.011, 0.014, 2, 0.004),
    materials.cyanGlow
  );
  chestLedLeft.position.set(0.18, 0.345, 0.205);
  chestLedLeft.rotation.z = 0.16;
  chestLedLeft.rotation.y = -0.2;
  torsoGroup.add(chestLedLeft);

  const chestLedRight = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.011, 0.014, 2, 0.004),
    materials.cyanGlow
  );
  chestLedRight.position.set(-0.18, 0.345, 0.205);
  chestLedRight.rotation.z = -0.16;
  chestLedRight.rotation.y = 0.2;
  torsoGroup.add(chestLedRight);

  const chestNodeLed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24),
    materials.cyanGlow
  );
  chestNodeLed.rotation.x = Math.PI / 2;
  chestNodeLed.position.set(0, 0.525, 0.224);
  torsoGroup.add(chestNodeLed);

  const collarLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.26, 0.075, 0.18, 4, 0.026),
    materials.pearlArmor
  );
  collarLeft.position.set(0.21, 0.72, 0.015);
  collarLeft.rotation.z = -0.22;
  torsoGroup.add(collarLeft);

  const collarRight = new THREE.Mesh(
    new RoundedBoxGeometry(0.26, 0.075, 0.18, 4, 0.026),
    materials.pearlArmor
  );
  collarRight.position.set(-0.21, 0.72, 0.015);
  collarRight.rotation.z = 0.22;
  torsoGroup.add(collarRight);

  const collarLedLeft = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.009, 0.014, 2, 0.003),
    materials.cyanGlow
  );
  collarLedLeft.position.set(0.21, 0.708, 0.112);
  collarLedLeft.rotation.z = -0.22;
  torsoGroup.add(collarLedLeft);

  const collarLedRight = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.009, 0.014, 2, 0.003),
    materials.cyanGlow
  );
  collarLedRight.position.set(-0.21, 0.708, 0.112);
  collarLedRight.rotation.z = 0.22;
  torsoGroup.add(collarLedRight);

  const neckCollarRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.155, 0.028, 16, 40),
    materials.darkMetal
  );
  neckCollarRing.rotation.x = Math.PI / 2;
  neckCollarRing.position.set(0, 0.745, 0.0);
  torsoGroup.add(neckCollarRing);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.77, 0.0);
  torsoGroup.add(neckPivot);

  const neckCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.104, 0.27, 28),
    materials.darkMetal
  );
  neckCore.position.set(0, 0.125, -0.005);
  neckPivot.add(neckCore);

  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.098 - i * 0.004, 0.009, 10, 28),
      materials.silverTrim
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.05 + i * 0.072, -0.005);
    neckPivot.add(ring);
  }

  [-1, 1].forEach((side) => {
    const piston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.26, 14),
      materials.silverTrim
    );
    piston.position.set(side * 0.105, 0.11, 0.025);
    piston.rotation.z = side * 0.2;
    piston.rotation.x = -0.1;
    neckPivot.add(piston);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.445, 0.02);
  neckPivot.add(headGroup);

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 48, 36),
    materials.pearlArmor
  );
  cranium.scale.set(0.95, 1.13, 1.04);
  headGroup.add(cranium);

  const crownRidge = new THREE.Mesh(
    new THREE.TorusGeometry(0.292, 0.024, 14, 42, Math.PI * 0.82),
    materials.silverTrim
  );
  crownRidge.rotation.order = 'YXZ';
  crownRidge.rotation.y = Math.PI / 2;
  crownRidge.rotation.z = Math.PI * 0.09;
  crownRidge.scale.set(1.03, 1.13, 1.0);
  crownRidge.position.set(0, 0.005, -0.01);
  headGroup.add(crownRidge);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 28, 22),
      materials.pearlArmor
    );
    cheek.scale.set(0.66, 0.9, 1.02);
    cheek.position.set(side * 0.185, -0.09, 0.07);
    cheek.rotation.y = side * 0.3;
    cheek.rotation.z = side * 0.2;
    headGroup.add(cheek);
  });

  const chinGuard = new THREE.Mesh(
    new RoundedBoxGeometry(0.24, 0.11, 0.18, 4, 0.045),
    materials.pearlArmor
  );
  chinGuard.position.set(0, -0.23, 0.145);
  chinGuard.rotation.x = -0.24;
  headGroup.add(chinGuard);

  const visorFrame = new THREE.Mesh(
    new THREE.SphereGeometry(0.292, 48, 32, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.24, Math.PI * 0.48),
    materials.darkMetal
  );
  visorFrame.scale.set(0.955, 1.13, 1.052);
  visorFrame.position.set(0, 0.015, 0.004);
  headGroup.add(visorFrame);

  const visorShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.296, 48, 32, Math.PI * 0.165, Math.PI * 0.67, Math.PI * 0.265, Math.PI * 0.43),
    materials.visorGlass
  );
  visorShell.scale.set(0.955, 1.13, 1.055);
  visorShell.position.set(0, 0.015, 0.008);
  headGroup.add(visorShell);

  const visorController = createVisorController();
  const visorFaceMat = new THREE.MeshBasicMaterial({
    map: visorController.texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const visorFaceOverlay = new THREE.Mesh(
    new THREE.SphereGeometry(0.299, 48, 32, Math.PI * 0.185, Math.PI * 0.63, Math.PI * 0.29, Math.PI * 0.38),
    visorFaceMat
  );
  visorFaceOverlay.scale.set(0.955, 1.13, 1.058);
  visorFaceOverlay.position.set(0, 0.015, 0.01);
  headGroup.add(visorFaceOverlay);

  [-1, 1].forEach((side) => {
    const earPod = new THREE.Group();
    earPod.position.set(side * 0.268, 0.02, -0.025);
    earPod.rotation.z = Math.PI / 2;

    const earOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.098, 0.056, 32),
      materials.pearlArmor
    );
    earPod.add(earOuter);

    const earInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.064, 0.064, 28),
      materials.darkMetal
    );
    earPod.add(earInner);

    const earRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.058, 0.008, 12, 32),
      materials.cyanGlow
    );
    earRing.rotation.x = Math.PI / 2;
    earRing.position.y = side * 0.032;
    earPod.add(earRing);

    const earCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.072, 20),
      materials.silverTrim
    );
    earPod.add(earCap);

    headGroup.add(earPod);
  });

  const rightArm = createArmRig(-1, materials);
  const leftArm = createArmRig(1, materials);
  rightArm.shoulderPivot.position.y = 0.635;
  leftArm.shoulderPivot.position.y = 0.635;
  torsoGroup.add(rightArm.shoulderPivot);
  torsoGroup.add(leftArm.shoulderPivot);

  const setTheme = (dark) => {
    materials.pearlArmor.envMapIntensity = dark ? 1.05 : 1.15;
    materials.silverTrim.envMapIntensity = dark ? 1.0 : 1.15;
    materials.darkMetal.envMapIntensity = dark ? 1.05 : 0.95;
  };

  const dispose = () => {
    visorController.dispose();
    root.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m?.dispose?.());
        } else if (typeof obj.material.dispose === 'function') {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    isGlb: false,
    root,
    torsoGroup,
    neckPivot,
    headGroup,
    rightArm,
    leftArm,
    visorController,
    materials,
    setTheme,
    dispose,
  };
}

const findBoneByPatterns = (boneMap, patterns) => {
  for (const pattern of patterns) {
    for (const [name, bone] of boneMap.entries()) {
      if (pattern.test(name)) {
        return bone;
      }
    }
  }
  return null;
};

export async function loadOptionalRobotGlb(url = '/models/robot-twin.glb', { isDarkMode = false } = {}) {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }

  let response;
  try {
    response = await fetch(url, { method: 'GET', cache: 'no-cache' });
  } catch {
    return null;
  }

  if (!response || !response.ok) {
    return null;
  }

  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    return null;
  }

  let arrayBuffer;
  try {
    arrayBuffer = await response.arrayBuffer();
  } catch {
    return null;
  }

  if (!arrayBuffer || arrayBuffer.byteLength < 12) {
    return null;
  }

  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  loader.setDRACOLoader(dracoLoader);

  return new Promise((resolve) => {
    loader.parse(
      arrayBuffer,
      '',
      (gltf) => {
        dracoLoader.dispose();
        const model = gltf?.scene;
        if (!model) {
          resolve(null);
          return;
        }

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxHeight = Math.max(size.y, 0.001);
        const targetHeight = maxHeight > 1.35 ? 2.85 : 1.92;
        const scale = targetHeight / maxHeight;
        model.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSize);

        model.position.x -= scaledCenter.x;
        model.position.z -= scaledCenter.z;
        const waistCropOffset = scaledSize.y > 2.2 ? scaledSize.y * 0.44 : 0;
        model.position.y -= scaledBox.min.y + waistCropOffset;

        const root = new THREE.Group();
        root.add(model);

        const boneMap = new Map();
        model.traverse((node) => {
          if (node.isBone || /head|neck|spine|shoulder|arm|forearm|hand/i.test(node.name || '')) {
            boneMap.set(node.name, node);
          }
          if (node.isMesh && node.material && 'envMapIntensity' in node.material) {
            node.material.envMapIntensity = isDarkMode ? 1.0 : 1.1;
          }
        });

        const discovered = {
          spine: findBoneByPatterns(boneMap, [/spine2/i, /chest/i, /spine1/i, /spine/i]),
          neck: findBoneByPatterns(boneMap, [/neck/i]),
          head: findBoneByPatterns(boneMap, [/head/i]),
          rightShoulder: findBoneByPatterns(boneMap, [/rightarm/i, /right_upperarm/i, /r_arm/i, /rightshoulder/i]),
          rightElbow: findBoneByPatterns(boneMap, [/rightforearm/i, /right_forearm/i, /r_forearm/i, /rightelbow/i]),
          rightHand: findBoneByPatterns(boneMap, [/righthand/i, /right_hand/i, /r_hand/i]),
          leftShoulder: findBoneByPatterns(boneMap, [/leftarm/i, /left_upperarm/i, /l_arm/i, /leftshoulder/i]),
          leftElbow: findBoneByPatterns(boneMap, [/leftforearm/i, /left_forearm/i, /l_forearm/i, /leftelbow/i]),
          leftHand: findBoneByPatterns(boneMap, [/lefthand/i, /left_hand/i, /l_hand/i]),
        };

        const restPoses = {};
        Object.entries(discovered).forEach(([key, bone]) => {
          if (bone) {
            restPoses[key] = bone.rotation.clone();
          }
        });

        resolve({
          isGlb: true,
          root,
          bones: discovered,
          restPoses,
          setTheme: (dark) => {
            model.traverse((node) => {
              if (node.isMesh && node.material && 'envMapIntensity' in node.material) {
                node.material.envMapIntensity = dark ? 1.0 : 1.1;
              }
            });
          },
          dispose: () => {
            model.traverse((obj) => {
              if (obj.geometry && typeof obj.geometry.dispose === 'function') {
                obj.geometry.dispose();
              }
              if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  if (!m) return;
                  Object.values(m).forEach((val) => {
                    if (val && typeof val.dispose === 'function' && val.isTexture) {
                      val.dispose();
                    }
                  });
                  m.dispose?.();
                });
              }
            });
          },
        });
      },
      () => {
        dracoLoader.dispose();
        resolve(null);
      }
    );
  });
}

export function createStudioWaveformBackdrop({ isDarkMode = false } = {}) {
  const group = new THREE.Group();
  group.position.set(0, 0.94, -0.72);

  const ringRadii = [0.74, 1.06, 1.4, 1.76];
  const rings = ringRadii.map((radius, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(isDarkMode ? (idx % 2 === 0 ? '#38BDF8' : '#818CF8') : idx % 2 === 0 ? '#818CF8' : '#94A3B8'),
      transparent: true,
      opacity: isDarkMode ? 0.16 - idx * 0.025 : 0.18 - idx * 0.03,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.008, radius, 96), mat);
    ring.position.z = -idx * 0.03;
    group.add(ring);
    return { mesh: ring, material: mat, baseRadius: radius, baseOpacity: isDarkMode ? 0.16 - idx * 0.025 : 0.18 - idx * 0.03 };
  });

  const barsPerSide = 26;
  const bars = [];
  const barGeometry = new THREE.PlaneGeometry(0.022, 1);
  const barMaterialBaseLight = new THREE.Color('#818CF8');
  const barMaterialAccentLight = new THREE.Color('#94A3B8');
  const barMaterialBaseDark = new THREE.Color('#38BDF8');
  const barMaterialAccentDark = new THREE.Color('#818CF8');

  [-1, 1].forEach((side) => {
    for (let i = 0; i < barsPerSide; i += 1) {
      const t = i / (barsPerSide - 1);
      const x = side * (0.44 + i * 0.056);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(
          isDarkMode
            ? (i % 3 === 0 ? barMaterialBaseDark : barMaterialAccentDark)
            : i % 3 === 0 ? barMaterialBaseLight : barMaterialAccentLight
        ),
        transparent: true,
        opacity: (isDarkMode ? 0.42 : 0.34) * (1 - t * 0.58),
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(barGeometry, mat);
      mesh.position.set(x, -0.02, -0.06);
      mesh.scale.set(1, 0.08 + (1 - t) * 0.14, 1);
      group.add(mesh);
      bars.push({
        mesh,
        material: mat,
        norm: t,
        index: i,
        side,
        baseOpacity: 1 - t * 0.58,
      });
    }
  });

  const bokehCount = 46;
  const baseBokeh = new Float32Array(bokehCount * 3);
  const bokehPos = new Float32Array(bokehCount * 3);
  for (let i = 0; i < bokehCount; i += 1) {
    const angle = (i / bokehCount) * Math.PI * 2 + (i % 5) * 0.37;
    const dist = 0.72 + ((i * 19) % 100) / 100 * 1.48;
    const px = Math.cos(angle) * dist * 1.15;
    const py = Math.sin(angle) * dist * 0.62 + 0.14;
    const pz = -0.15 - ((i * 7) % 10) * 0.05;
    baseBokeh[i * 3] = px;
    baseBokeh[i * 3 + 1] = py;
    baseBokeh[i * 3 + 2] = pz;
    bokehPos[i * 3] = px;
    bokehPos[i * 3 + 1] = py;
    bokehPos[i * 3 + 2] = pz;
  }

  const bokehGeometry = new THREE.BufferGeometry();
  bokehGeometry.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
  const bokehMaterial = new THREE.PointsMaterial({
    color: new THREE.Color(isDarkMode ? '#7DD3FC' : '#818CF8'),
    size: 0.045,
    transparent: true,
    opacity: isDarkMode ? 0.34 : 0.24,
    depthWrite: false,
  });
  const bokehPoints = new THREE.Points(bokehGeometry, bokehMaterial);
  group.add(bokehPoints);

  const setTheme = (dark) => {
    rings.forEach((ring, idx) => {
      ring.material.color.set(
        dark ? (idx % 2 === 0 ? '#38BDF8' : '#818CF8') : idx % 2 === 0 ? '#818CF8' : '#94A3B8'
      );
      ring.baseOpacity = dark ? 0.16 - idx * 0.025 : 0.18 - idx * 0.03;
    });
    bars.forEach((bar) => {
      bar.material.color.set(
        dark
          ? bar.index % 3 === 0 ? '#38BDF8' : '#818CF8'
          : bar.index % 3 === 0 ? '#818CF8' : '#94A3B8'
      );
    });
    bokehMaterial.color.set(dark ? '#7DD3FC' : '#818CF8');
    bokehMaterial.opacity = dark ? 0.34 : 0.24;
  };

  let lastIsError = false;
  let lastIsDark = isDarkMode;

  const update = ({ elapsed, energy, bass, mid, treble, isDark, isError, reducedMotion }) => {
    const bassFactor = Math.max(0, bass);
    const midFactor = Math.max(0, mid);
    const trebleFactor = Math.max(0, treble);

    if (lastIsError && !isError) {
      setTheme(isDark);
    } else if (lastIsDark !== isDark) {
      setTheme(isDark);
    }
    lastIsError = Boolean(isError);
    lastIsDark = Boolean(isDark);

    rings.forEach((ring, idx) => {
      const ripple = reducedMotion
        ? 1 + Math.sin(elapsed * 0.6 + idx * 0.7) * 0.015
        : 1 + Math.sin(elapsed * 1.45 - idx * 0.85) * (0.02 + bassFactor * 0.065) + energy * 0.05;
      ring.mesh.scale.setScalar(ripple);
      ring.material.opacity = Math.min(0.42, ring.baseOpacity + energy * 0.14);
      if (isError) {
        ring.material.color.set(isDark ? '#FB7185' : '#D98263');
      }
    });

    bars.forEach((bar) => {
      const env = Math.cos(bar.norm * Math.PI * 0.48);
      const bandValue =
        bar.norm < 0.34 ? bassFactor * 0.9 + midFactor * 0.4 : bar.norm < 0.7 ? midFactor * 0.95 + trebleFactor * 0.3 : trebleFactor * 1.15;
      const shimmer = reducedMotion
        ? 0.65 + 0.15 * Math.sin(elapsed * 0.8 + bar.index * 0.4)
        : 0.55 + 0.45 * Math.sin(elapsed * (3.2 + energy * 4.5) - bar.index * 0.48);
      const idleFloor = 0.06 + env * 0.11;
      const targetHeight = Math.max(0.04, idleFloor + (bandValue * 0.68 + energy * 0.38) * env * shimmer);
      bar.mesh.scale.y = THREE.MathUtils.lerp(bar.mesh.scale.y, targetHeight, 0.24);
      bar.material.opacity = (isDark ? 0.4 : 0.3) * bar.baseOpacity + energy * 0.28 * bar.baseOpacity;
      if (isError) {
        bar.material.color.set(isDark ? '#F59E0B' : '#B45309');
      }
    });

    const attr = bokehGeometry.getAttribute('position');
    const arr = attr.array;
    for (let i = 0; i < bokehCount; i += 1) {
      const o = i * 3;
      const drift = reducedMotion ? 0.015 : 0.045 + energy * 0.05;
      arr[o] = baseBokeh[o] * (1 + energy * 0.08) + Math.sin(elapsed * 0.55 + i) * drift;
      arr[o + 1] = baseBokeh[o + 1] + Math.cos(elapsed * 0.48 + i * 0.7) * drift;
      arr[o + 2] = baseBokeh[o + 2];
    }
    attr.needsUpdate = true;
  };

  const dispose = () => {
    rings.forEach((ring) => {
      ring.mesh.geometry.dispose();
      ring.material.dispose();
    });
    barGeometry.dispose();
    bars.forEach((bar) => bar.material.dispose());
    bokehGeometry.dispose();
    bokehMaterial.dispose();
  };

  return { group, setTheme, update, dispose };
}

const getPoseTargets = ({ pose, elapsed, energy, bass, mid, treble, userLevel, reducedMotion }) => {
  const sway = reducedMotion ? 0.15 : 1;
  const breath = Math.sin(elapsed * 1.45);
  const speechPulse = Math.sin(elapsed * 6.4) * (0.25 + mid * 0.75 + energy * 0.4);
  const speechPulseAlt = Math.cos(elapsed * 5.2) * (0.22 + treble * 0.7 + energy * 0.35);

  const poseDef = {
    torso: [breath * 0.018, Math.sin(elapsed * 0.5) * 0.028 * sway, 0],
    neck: [breath * 0.015, 0, 0],
    head: [0, 0, 0],
    rShoulder: [-0.26, 0.08, -0.14],
    rElbow: [-0.46, 0, 0.04],
    rWrist: [0, -0.18, 0.08],
    rFingerCurl: 0.34,
    lShoulder: [-0.28, -0.08, 0.14],
    lElbow: [-0.52, 0, -0.04],
    lWrist: [0, 0.18, -0.08],
    lFingerCurl: 0.34,
    gazeX: 0,
    gazeY: 0,
  };

  if (pose === 'idle') {
    poseDef.torso = [breath * 0.016, Math.sin(elapsed * 0.42) * 0.025 * sway, 0];
    poseDef.rShoulder = [-0.42 - breath * 0.02, 0.12, -0.22];
    poseDef.rElbow = [-0.62, 0.1, 0.12];
    poseDef.rWrist = [0.06, -0.68, 0.1];
    poseDef.rFingerCurl = 0.24;
    poseDef.lShoulder = [-0.36 - breath * 0.015, -0.08, 0.12];
    poseDef.lElbow = [-0.95, 0, -0.44];
    poseDef.lWrist = [0.08, 0.46, -0.12];
    poseDef.lFingerCurl = 0.32;
    return poseDef;
  }

  if (pose === 'greeting') {
    const wave = reducedMotion ? 0 : Math.sin(elapsed * 7.2) * 0.24;
    poseDef.torso = [-0.02, -0.08, 0.02];
    poseDef.head = [-0.04, 0.08, 0.07 * sway];
    poseDef.rShoulder = [-1.18, 0.14, -0.58];
    poseDef.rElbow = [-0.56, 0, -0.34 + wave];
    poseDef.rWrist = [0.08, -1.22, wave * 0.6];
    poseDef.rFingerCurl = 0.06;
    poseDef.lShoulder = [-0.38, -0.1, 0.15];
    poseDef.lElbow = [-0.92, 0, -0.38];
    poseDef.lWrist = [0.04, 0.54, -0.08];
    poseDef.lFingerCurl = 0.28;
    poseDef.gazeY = -1;
    return poseDef;
  }

  if (pose === 'thinking') {
    poseDef.torso = [0.03, 0.07, -0.015];
    poseDef.head = [-0.08, -0.12, -0.09 * sway];
    poseDef.rShoulder = [-1.12, 0.26, 0.16];
    poseDef.rElbow = [-1.32, 0.1, 0.36];
    poseDef.rWrist = [0.18, -0.82, 0.12];
    poseDef.rFingerCurl = 0.58;
    poseDef.lShoulder = [-0.42, -0.08, 0.1];
    poseDef.lElbow = [-1.06, 0, -0.48];
    poseDef.lWrist = [0.06, 0.38, -0.08];
    poseDef.lFingerCurl = 0.44;
    poseDef.gazeX = 7;
    poseDef.gazeY = -6;
    return poseDef;
  }

  if (pose === 'listening') {
    const nod = userLevel > 0.14 ? Math.sin(elapsed * 5.8) * Math.min(0.11, userLevel * 0.34) : 0;
    poseDef.torso = [0.045 + breath * 0.01, 0, 0];
    poseDef.head = [0.04 + nod * sway, Math.sin(elapsed * 0.9) * 0.035 * sway, 0.025 * sway];
    poseDef.rShoulder = [-0.46, 0.12, -0.2];
    poseDef.rElbow = [-0.72, 0.06, 0.14];
    poseDef.rWrist = [0.05, -0.62, 0.08];
    poseDef.rFingerCurl = 0.28;
    poseDef.lShoulder = [-0.4, -0.1, 0.12];
    poseDef.lElbow = [-0.96, 0, -0.42];
    poseDef.lWrist = [0.04, 0.42, -0.1];
    poseDef.lFingerCurl = 0.3;
    return poseDef;
  }

  if (pose === 'enumerating') {
    const alt = Math.sin(elapsed * 3.1) * sway;
    poseDef.torso = [breath * 0.018, alt * 0.05, 0];
    poseDef.head = [speechPulse * 0.04 * sway, alt * 0.06, alt * 0.03];
    poseDef.rShoulder = [-0.72 + alt * 0.14, 0.18, -0.34 - Math.max(0, alt) * 0.08];
    poseDef.rElbow = [-0.62 - speechPulse * 0.12 * sway, 0, 0.12];
    poseDef.rWrist = [0.12 + speechPulse * 0.08, -1.16, 0.08];
    poseDef.rFingerCurl = Math.max(0.05, 0.16 - mid * 0.12);
    poseDef.lShoulder = [-0.68 - alt * 0.14, -0.18, 0.32 + Math.max(0, -alt) * 0.08];
    poseDef.lElbow = [-0.64 + speechPulseAlt * 0.12 * sway, 0, -0.12];
    poseDef.lWrist = [0.12 - speechPulseAlt * 0.08, 1.14, -0.08];
    poseDef.lFingerCurl = Math.max(0.05, 0.18 - treble * 0.12);
    return poseDef;
  }

  if (pose === 'affirmative') {
    const nod = reducedMotion ? 0 : Math.sin(elapsed * 4.5) * 0.085;
    poseDef.torso = [-0.025, 0, 0];
    poseDef.head = [nod, 0.03 * Math.sin(elapsed * 1.4), 0.04 * sway];
    poseDef.rShoulder = [-0.78, 0.2, -0.4];
    poseDef.rElbow = [-0.46 - energy * 0.12 * sway, 0, 0.08];
    poseDef.rWrist = [0.12, -1.24, 0.06];
    poseDef.rFingerCurl = 0.08;
    poseDef.lShoulder = [-0.76, -0.2, 0.4];
    poseDef.lElbow = [-0.46 - energy * 0.1 * sway, 0, -0.08];
    poseDef.lWrist = [0.12, 1.24, -0.06];
    poseDef.lFingerCurl = 0.08;
    return poseDef;
  }

  if (pose === 'error') {
    poseDef.torso = [0.04, 0, 0];
    poseDef.head = [0.07, 0, -0.04];
    poseDef.rShoulder = [-0.22, 0.04, -0.1];
    poseDef.rElbow = [-0.36, 0, 0.04];
    poseDef.lShoulder = [-0.22, -0.04, 0.1];
    poseDef.lElbow = [-0.36, 0, -0.04];
    poseDef.rFingerCurl = 0.46;
    poseDef.lFingerCurl = 0.46;
    poseDef.gazeY = 3;
    return poseDef;
  }

  poseDef.torso = [0.015 + breath * 0.015, -0.055 + speechPulse * 0.035 * sway, 0];
  poseDef.head = [speechPulse * 0.055 * sway, 0.045 + Math.sin(elapsed * 0.85) * 0.045 * sway, 0.03 * sway];
  poseDef.rShoulder = [-0.82 - energy * 0.09 * sway, 0.18, -0.38 - speechPulse * 0.06 * sway];
  poseDef.rElbow = [-0.52 - bass * 0.16 * sway, 0.04, 0.12];
  poseDef.rWrist = [0.14 + speechPulse * 0.12 * sway, -1.18, 0.08];
  poseDef.rFingerCurl = Math.max(0.06, 0.14 - energy * 0.08);
  poseDef.lShoulder = [-0.42 - breath * 0.015, -0.08, 0.12];
  poseDef.lElbow = [-1.04 - speechPulseAlt * 0.08 * sway, 0, -0.46];
  poseDef.lWrist = [0.08, 0.48, -0.12];
  poseDef.lFingerCurl = 0.3;
  return poseDef;
};

export function createAnimationState() {
  return {
    blinkTimer: 2.8,
    blinkProgress: 0,
    isBlinking: false,
    smoothedBass: 0,
    smoothedMid: 0,
    smoothedTreble: 0,
    smoothedEnergy: 0,
    smoothedUser: 0,
  };
}

export function updateRobotStage(
  rig,
  backdrop,
  animState,
  { delta, elapsed, status, intent, metrics, isDarkMode, reducedMotion }
) {
  const dt = Math.min(0.05, Math.max(0.001, delta));
  const rawUser = Number(metrics?.userLevel) || 0;
  const rawTwin = Number(metrics?.twinLevel) || 0;
  const rawBass = Number(metrics?.bass) || 0;
  const rawMid = Number(metrics?.mid) || 0;
  const rawTreble = Number(metrics?.treble) || 0;
  const isSpeaking = status === 'speaking';
  const isListening = status === 'listening';

  const targetEnergy = isSpeaking
    ? Math.max(rawTwin, Number(metrics?.activeLevel) || 0)
    : isListening
      ? rawUser
      : status === 'thinking' || status === 'connecting'
        ? 0.22
        : 0;

  const audioDamp = 1 - Math.exp(-14 * dt);
  animState.smoothedBass = THREE.MathUtils.lerp(
    animState.smoothedBass,
    isSpeaking || isListening ? rawBass : 0,
    audioDamp
  );
  animState.smoothedMid = THREE.MathUtils.lerp(
    animState.smoothedMid,
    isSpeaking || isListening ? rawMid : 0,
    audioDamp
  );
  animState.smoothedTreble = THREE.MathUtils.lerp(
    animState.smoothedTreble,
    isSpeaking || isListening ? rawTreble : 0,
    audioDamp
  );
  animState.smoothedEnergy = THREE.MathUtils.lerp(animState.smoothedEnergy, targetEnergy, audioDamp);
  animState.smoothedUser = THREE.MathUtils.lerp(animState.smoothedUser, isListening ? rawUser : 0, audioDamp);

  animState.blinkTimer -= dt;
  if (animState.blinkTimer <= 0 && !animState.isBlinking) {
    animState.isBlinking = true;
    animState.blinkProgress = 0;
    animState.blinkTimer = 3.1 + ((Math.sin(elapsed * 7.3) * 0.5 + 0.5) * 1.9);
  }
  let blinkAmount = 0;
  if (animState.isBlinking) {
    animState.blinkProgress += dt / 0.16;
    if (animState.blinkProgress >= 1) {
      animState.isBlinking = false;
      blinkAmount = 0;
    } else {
      blinkAmount = Math.sin(animState.blinkProgress * Math.PI);
    }
  }

  const poseTargets = getPoseTargets({
    pose: intent?.pose || 'idle',
    elapsed,
    energy: animState.smoothedEnergy,
    bass: animState.smoothedBass,
    mid: animState.smoothedMid,
    treble: animState.smoothedTreble,
    userLevel: animState.smoothedUser,
    reducedMotion,
  });

  if (backdrop) {
    backdrop.update({
      elapsed,
      energy: animState.smoothedEnergy,
      bass: animState.smoothedBass,
      mid: animState.smoothedMid,
      treble: animState.smoothedTreble,
      isDark: isDarkMode,
      isError: status === 'error',
      reducedMotion,
    });
  }

  if (!rig) return;

  const jointSpeed = reducedMotion ? 3.5 : 5.6;

  if (rig.isGlb) {
    const b = rig.bones;
    const r = rig.restPoses;
    if (b.spine && r.spine) {
      dampEuler(
        b.spine.rotation,
        r.spine.x + poseTargets.torso[0],
        r.spine.y + poseTargets.torso[1],
        r.spine.z + poseTargets.torso[2],
        jointSpeed,
        dt
      );
    }
    if (b.head && r.head) {
      dampEuler(
        b.head.rotation,
        r.head.x + poseTargets.head[0],
        r.head.y + poseTargets.head[1],
        r.head.z + poseTargets.head[2],
        jointSpeed,
        dt
      );
    }
    if (b.rightShoulder && r.rightShoulder) {
      dampEuler(
        b.rightShoulder.rotation,
        r.rightShoulder.x + poseTargets.rShoulder[0] * 0.55,
        r.rightShoulder.y + poseTargets.rShoulder[1] * 0.45,
        r.rightShoulder.z + poseTargets.rShoulder[2] * 0.55,
        jointSpeed,
        dt
      );
    }
    if (b.rightElbow && r.rightElbow) {
      dampEuler(
        b.rightElbow.rotation,
        r.rightElbow.x + poseTargets.rElbow[0] * 0.5,
        r.rightElbow.y,
        r.rightElbow.z + poseTargets.rElbow[2] * 0.4,
        jointSpeed,
        dt
      );
    }
    if (b.leftShoulder && r.leftShoulder) {
      dampEuler(
        b.leftShoulder.rotation,
        r.leftShoulder.x + poseTargets.lShoulder[0] * 0.55,
        r.leftShoulder.y + poseTargets.lShoulder[1] * 0.45,
        r.leftShoulder.z + poseTargets.lShoulder[2] * 0.55,
        jointSpeed,
        dt
      );
    }
    if (b.leftElbow && r.leftElbow) {
      dampEuler(
        b.leftElbow.rotation,
        r.leftElbow.x + poseTargets.lElbow[0] * 0.5,
        r.leftElbow.y,
        r.leftElbow.z + poseTargets.lElbow[2] * 0.4,
        jointSpeed,
        dt
      );
    }
    return;
  }

  dampEuler(rig.torsoGroup.rotation, poseTargets.torso[0], poseTargets.torso[1], poseTargets.torso[2], jointSpeed, dt);
  rig.torsoGroup.position.y = damp(
    rig.torsoGroup.position.y,
    0.26 + Math.sin(elapsed * 1.45) * (reducedMotion ? 0.004 : 0.011),
    jointSpeed,
    dt
  );

  dampEuler(
    rig.neckPivot.rotation,
    poseTargets.neck[0] + poseTargets.head[0] * 0.35,
    poseTargets.neck[1] + poseTargets.head[1] * 0.35,
    poseTargets.neck[2] + poseTargets.head[2] * 0.35,
    jointSpeed,
    dt
  );
  dampEuler(
    rig.headGroup.rotation,
    poseTargets.head[0] * 0.65,
    poseTargets.head[1] * 0.65,
    poseTargets.head[2] * 0.65,
    jointSpeed + 1.2,
    dt
  );

  dampEuler(rig.rightArm.shoulderPivot.rotation, ...poseTargets.rShoulder, jointSpeed, dt);
  dampEuler(rig.rightArm.elbowPivot.rotation, ...poseTargets.rElbow, jointSpeed, dt);
  dampEuler(rig.rightArm.wristPivot.rotation, ...poseTargets.rWrist, jointSpeed, dt);

  dampEuler(rig.leftArm.shoulderPivot.rotation, ...poseTargets.lShoulder, jointSpeed, dt);
  dampEuler(rig.leftArm.elbowPivot.rotation, ...poseTargets.lElbow, jointSpeed, dt);
  dampEuler(rig.leftArm.wristPivot.rotation, ...poseTargets.lWrist, jointSpeed, dt);

  rig.rightArm.fingers.forEach((f, idx) => {
    const spread = (idx - 1.5) * 0.03;
    const curl = poseTargets.rFingerCurl + idx * 0.025;
    f.proximalPivot.rotation.z = damp(f.proximalPivot.rotation.z, curl, jointSpeed + 2, dt);
    f.proximalPivot.rotation.x = damp(f.proximalPivot.rotation.x, spread, jointSpeed + 2, dt);
    f.distalPivot.rotation.z = damp(f.distalPivot.rotation.z, curl * 0.85, jointSpeed + 2, dt);
  });

  rig.leftArm.fingers.forEach((f, idx) => {
    const spread = (idx - 1.5) * 0.03;
    const curl = poseTargets.lFingerCurl + idx * 0.025;
    f.proximalPivot.rotation.z = damp(f.proximalPivot.rotation.z, -curl, jointSpeed + 2, dt);
    f.proximalPivot.rotation.x = damp(f.proximalPivot.rotation.x, spread, jointSpeed + 2, dt);
    f.distalPivot.rotation.z = damp(f.distalPivot.rotation.z, -curl * 0.85, jointSpeed + 2, dt);
  });

  const ledTargetIntensity =
    status === 'error'
      ? 1.15
      : 1.45 + animState.smoothedEnergy * 1.45 + (isListening ? animState.smoothedUser * 0.7 : 0);
  rig.materials.cyanGlow.color.set(status === 'error' ? '#F59E0B' : '#38BDF8');
  rig.materials.cyanGlow.emissive.set(status === 'error' ? '#F59E0B' : '#38BDF8');
  rig.materials.cyanGlow.emissiveIntensity = damp(
    rig.materials.cyanGlow.emissiveIntensity,
    ledTargetIntensity,
    10,
    dt
  );

  rig.visorController.render({
    expression: intent?.expression || 'calm',
    blink: blinkAmount,
    gazeX: poseTargets.gazeX + Math.sin(elapsed * 0.7) * 2.5,
    gazeY: poseTargets.gazeY,
    mouthEnergy: animState.smoothedEnergy,
    bass: animState.smoothedBass,
    mid: animState.smoothedMid,
    treble: animState.smoothedTreble,
    elapsed,
    isSpeaking,
  });
}
