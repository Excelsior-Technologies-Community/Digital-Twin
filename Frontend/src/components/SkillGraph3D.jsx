import React, { useState, useEffect, useRef, useMemo, memo } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import SpriteText from 'three-spritetext';
import { RotateCcw, X, Move3d, Lock, Network } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';
import ErrorBoundary from './ErrorBoundary';

const MAX_GRAPH_SKILLS = 36;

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

const DOMAIN_RULES = [
  {
    category: 'Databases',
    keywords: [
      'sql',
      'mysql',
      'postgres',
      'postgresql',
      'mongo',
      'mongodb',
      'redis',
      'sqlite',
      'oracle',
      'dynamodb',
      'firestore',
      'supabase',
      'prisma',
      'sequelize',
      'mongoose',
      'elasticsearch',
      'database',
      'nosql'
    ]
  },
  {
    category: 'Data & AI',
    keywords: [
      'gemini',
      'openai',
      'llm',
      'genai',
      'machine learning',
      'deep learning',
      'pytorch',
      'tensorflow',
      'scikit',
      'pandas',
      'numpy',
      'langchain',
      'rag',
      'nlp',
      'spark',
      'tableau',
      'power bi',
      'analytics',
      'data science',
      'data engineering',
      'python',
      'vector',
      'ml',
      'ai'
    ]
  },
  {
    category: 'Frontend & UI',
    keywords: [
      'react',
      'next',
      'vue',
      'angular',
      'svelte',
      'html',
      'css',
      'tailwind',
      'sass',
      'scss',
      'three',
      'webgl',
      'gsap',
      'framer',
      'redux',
      'zustand',
      'typescript',
      'javascript',
      'front'
    ]
  },
  {
    category: 'Cloud & DevOps',
    keywords: [
      'aws',
      'azure',
      'gcp',
      'google cloud',
      'docker',
      'kubernetes',
      'k8s',
      'terraform',
      'ci/cd',
      'jenkins',
      'github actions',
      'linux',
      'nginx',
      'devops',
      'serverless',
      'vercel',
      'cloud',
      'system design',
      'architecture'
    ]
  },
  {
    category: 'Testing & Tools',
    keywords: [
      'jest',
      'vitest',
      'cypress',
      'playwright',
      'selenium',
      'pytest',
      'junit',
      'testing',
      'qa',
      'git',
      'github',
      'gitlab',
      'postman',
      'vite',
      'webpack',
      'storybook',
      'jira'
    ]
  },
  {
    category: 'Backend & API',
    keywords: [
      'node',
      'express',
      'fastapi',
      'django',
      'flask',
      'spring',
      'nest',
      'graphql',
      'rest',
      'api',
      'grpc',
      'microservice',
      'backend',
      'java',
      'golang',
      'rust',
      '.net',
      'php',
      'ruby',
      'kafka',
      'rabbitmq',
      'security',
      'oauth',
      'jwt'
    ]
  },
  {
    category: 'Product & Design',
    keywords: [
      'figma',
      'sketch',
      'adobe',
      'wireframe',
      'prototype',
      'user research',
      'design system',
      'ui/ux',
      'ux',
      'ui',
      'product',
      'roadmap',
      'branding',
      'copywriting'
    ]
  },
  {
    category: 'Leadership & Strategy',
    keywords: [
      'leadership',
      'leader',
      'management',
      'manager',
      'mentor',
      'strategy',
      'strategic',
      'agile',
      'scrum',
      'stakeholder',
      'executive',
      'cross-functional',
      'coaching',
      'communication',
      'hiring'
    ]
  },
  {
    category: 'Finance & Operations',
    keywords: [
      'finance',
      'financial',
      'accounting',
      'budget',
      'forecast',
      'revenue',
      'operations',
      'supply chain',
      'logistics',
      'procurement',
      'compliance',
      'audit',
      'risk',
      'salesforce',
      'crm',
      'erp',
      'excel',
      'marketing',
      'seo',
      'sales'
    ]
  }
];

const categorizeSkill = (skillName) => {
  const s = skillName.toLowerCase();
  for (const rule of DOMAIN_RULES) {
    if (
      rule.keywords.some((kw) => {
        if (kw.length <= 2) {
          return new RegExp(`(^|[^a-z0-9])${kw}([^a-z0-9]|$)`).test(s);
        }
        return s.includes(kw);
      })
    ) {
      return rule.category;
    }
  }
  return 'Core Domain';
};

const parseNormalizedSkills = (rawSkills) => {
  let candidateList = [];
  if (Array.isArray(rawSkills)) {
    candidateList = rawSkills;
  } else if (typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          candidateList = parsed;
        } else {
          candidateList = trimmed.split(',');
        }
      } catch {
        candidateList = trimmed.split(',');
      }
    }
  }

  const validStrings = Array.isArray(candidateList)
    ? candidateList.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  const seenLower = new Set();
  const uniqueSkills = [];
  for (const entry of validStrings) {
    const trimmed = entry.trim();
    const lower = trimmed.toLowerCase();
    if (seenLower.has(lower)) continue;
    seenLower.add(lower);
    uniqueSkills.push(trimmed);
  }

  return {
    totalSkillCount: uniqueSkills.length,
    graphSkills: uniqueSkills.slice(0, MAX_GRAPH_SKILLS),
    allSkills: uniqueSkills
  };
};

const parseExperienceList = (rawExperience) => {
  if (Array.isArray(rawExperience)) return rawExperience;
  if (typeof rawExperience === 'string') {
    try {
      const parsed = JSON.parse(rawExperience);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  return [];
};

const disposeSprite = (sprite) => {
  if (!sprite) return;
  if (sprite.material) {
    if (sprite.material.map && typeof sprite.material.map.dispose === 'function') {
      sprite.material.map.dispose();
    }
    if (typeof sprite.material.dispose === 'function') {
      sprite.material.dispose();
    }
  }
  if (sprite.geometry && typeof sprite.geometry.dispose === 'function') {
    sprite.geometry.dispose();
  }
};

const disposeSpriteCache = (cache) => {
  if (!cache) return;
  cache.forEach((entry) => disposeSprite(entry?.sprite || entry));
  cache.clear();
};

const getDefaultCameraZ = (width) => {
  if (!width || width >= 500) return 240;
  return Math.min(310, Math.max(290, Math.round(240 * (460 / width))));
};

function SkillGraphFallbackCard({ candidateDisplayName, skills }) {
  const groupedSkills = useMemo(() => {
    const groups = new Map();
    for (const rule of DOMAIN_RULES) {
      groups.set(rule.category, []);
    }
    groups.set('Core Domain', []);

    for (const skill of skills) {
      const category = categorizeSkill(skill);
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category).push(skill);
    }

    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }, [skills]);

  return (
    <div className="w-full h-full overflow-y-auto p-4 sm:p-6 bg-[#F7F8FC] dark:bg-[#0B0E17] flex transition-colors duration-300 select-text">
      <div className="m-auto max-w-2xl w-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-4 sm:p-6 shadow-sm dark:shadow-black/25 space-y-4">
        <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl px-3 py-2 flex items-center gap-2.5">
          <Network className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0] shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-xs font-medium text-[#4E536B] dark:text-[#A3A9C2]">
            Interactive 3D view unavailable on this device
          </span>
        </div>

        <div className="min-w-0">
          <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block mb-0.5">
            Verified Competency Map
          </span>
          <h3 className="font-display font-bold tracking-tight text-base sm:text-lg text-[#111322] dark:text-[#F4F6FB] break-words">
            {candidateDisplayName}
          </h3>
          <p className="text-xs text-[#6E748F] dark:text-[#7A819E] mt-0.5">
            Showing {skills.length} verified skills organized by domain
          </p>
        </div>

        <div className="space-y-3 pt-1">
          {groupedSkills.map(([category, domainSkills]) => (
            <div key={category} className="space-y-1.5">
              <h4 className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E]">
                {category}
              </h4>
              <ul className="flex flex-wrap gap-1.5" aria-label={`${category} skills`}>
                {domainSkills.map((skill) => (
                  <li
                    key={skill}
                    className="max-w-full px-2.5 py-1 rounded-full text-xs font-sans font-medium bg-[#EEF0F8] dark:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] break-words"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SkillGraph3D({ resumeData }) {
  const { isDarkMode } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef(null);
  const fgRef = useRef();
  const spriteCacheRef = useRef(new Map());
  const hasAppliedInitialCameraRef = useRef(false);
  const isMountedRef = useRef(true);
  const debounceTimerRef = useRef(null);

  const [dimensions, setDimensions] = useState(() => ({
    width: 0,
    height: typeof window !== 'undefined' && window.innerWidth < 640 ? 350 : 450
  }));

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedNode, setSelectedNode] = useState(null);
  const [isTouchInteractive, setIsTouchInteractive] = useState(false);
  const [isWebGLUnavailable, setIsWebGLUnavailable] = useState(() => !checkWebGLSupport());

  useEffect(() => {
    isMountedRef.current = true;
    const cache = spriteCacheRef.current;
    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      disposeSpriteCache(cache);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateDimensions = () => {
      if (!containerRef.current || !isMountedRef.current) return;
      const clientWidth = containerRef.current.clientWidth;
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const clientHeight = containerRef.current.clientHeight || (isMobile ? 350 : 450);
      setDimensions({
        width: clientWidth > 0 ? clientWidth : 700,
        height: clientHeight
      });
    };

    const handleResize = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        updateDimensions();
      }, 150);
    };

    updateDimensions();

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', handleResize);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!selectedNode) return;
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setSelectedNode(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [selectedNode]);

  useEffect(() => {
    if (dimensions.width <= 0 || hasAppliedInitialCameraRef.current || !fgRef.current) return;
    hasAppliedInitialCameraRef.current = true;
    if (dimensions.width < 500 && typeof fgRef.current.cameraPosition === 'function') {
      const targetZ = getDefaultCameraZ(dimensions.width);
      const frameId = requestAnimationFrame(() => {
        if (fgRef.current && typeof fgRef.current.cameraPosition === 'function') {
          fgRef.current.cameraPosition({ x: 0, y: 0, z: targetZ }, { x: 0, y: 0, z: 0 }, 0);
        }
      });
      return () => cancelAnimationFrame(frameId);
    }
  }, [dimensions.width]);

  const candidateDisplayName =
    typeof resumeData?.name === 'string' && resumeData.name.trim()
      ? resumeData.name.trim()
      : 'Candidate';

  const { graphSkills, totalSkillCount, allSkills } = useMemo(
    () => parseNormalizedSkills(resumeData?.skills),
    [resumeData?.skills]
  );

  const hasSkills = graphSkills.length > 0;

  useEffect(() => {
    if (!hasSkills || isWebGLUnavailable || dimensions.width <= 0) return;

    const getCanvasElement = () => {
      const rendererDom =
        fgRef.current && typeof fgRef.current.renderer === 'function'
          ? fgRef.current.renderer()?.domElement
          : null;
      return rendererDom || containerRef.current?.querySelector('canvas') || null;
    };

    const handleContextLost = (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      setIsWebGLUnavailable(true);
    };

    let boundCanvas = getCanvasElement();
    let frameId = null;

    if (boundCanvas) {
      boundCanvas.addEventListener('webglcontextlost', handleContextLost, false);
    } else {
      frameId = requestAnimationFrame(() => {
        if (!isMountedRef.current) return;
        boundCanvas = getCanvasElement();
        if (boundCanvas) {
          boundCanvas.addEventListener('webglcontextlost', handleContextLost, false);
        }
      });
    }

    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
      if (boundCanvas) {
        boundCanvas.removeEventListener('webglcontextlost', handleContextLost);
      }
    };
  }, [hasSkills, isWebGLUnavailable, dimensions.width]);

  const graphData = useMemo(() => {
    const finalSkillsList = graphSkills;

    const nodes = [
      {
        id: 'center-core',
        name: candidateDisplayName,
        role: 'Central Persona Core',
        category: 'Core Profile',
        color: isDarkMode ? '#8DB9F0' : '#2D295E',
        val: 22,
        isCenter: true
      }
    ];

    finalSkillsList.forEach((skill) => {
      nodes.push({
        id: skill,
        name: skill,
        role: 'Verified Technical Competency',
        category: categorizeSkill(skill),
        color: isDarkMode ? '#8DB9F0' : '#4F6FA8',
        val: 11,
        isCenter: false
      });
    });

    const links = finalSkillsList.map((skill) => ({
      source: 'center-core',
      target: skill
    }));

    const linkSet = new Set(links.map((l) => `${l.source}=>${l.target}`));
    const addLink = (a, b) => {
      if (!a || !b || a === b) return;
      const forward = `${a}=>${b}`;
      const reverse = `${b}=>${a}`;
      if (!linkSet.has(forward) && !linkSet.has(reverse)) {
        linkSet.add(forward);
        links.push({ source: a, target: b });
      }
    };

    const byCategory = new Map();
    nodes.forEach((n) => {
      if (n.isCenter) return;
      if (!byCategory.has(n.category)) byCategory.set(n.category, []);
      byCategory.get(n.category).push(n.id);
    });

    byCategory.forEach((groupIds) => {
      for (let i = 0; i < groupIds.length - 1; i++) {
        addLink(groupIds[i], groupIds[i + 1]);
      }
    });

    const clusterPairs = [
      ['React', 'TailwindCSS'],
      ['React', 'Next.js'],
      ['Node.js', 'Express'],
      ['Express', 'REST APIs'],
      ['MySQL', 'Sequelize'],
      ['Node.js', 'MySQL'],
      ['Gemini AI', 'Node.js'],
      ['TypeScript', 'React'],
      ['Docker', 'System Design']
    ];

    const lowerLookup = new Map(finalSkillsList.map((s) => [s.toLowerCase(), s]));
    clusterPairs.forEach(([s1, s2]) => {
      const m1 = lowerLookup.get(s1.toLowerCase());
      const m2 = lowerLookup.get(s2.toLowerCase());
      if (m1 && m2) {
        addLink(m1, m2);
      }
    });

    return { nodes, links };
  }, [candidateDisplayName, graphSkills, isDarkMode]);

  const categories = useMemo(() => {
    const cats = new Set();
    graphData.nodes.forEach((n) => {
      if (!n.isCenter && n.category) {
        cats.add(n.category);
      }
    });
    return ['All', ...Array.from(cats)];
  }, [graphData]);

  useEffect(() => {
    const activeNodeSignatures = new Set(
      graphData.nodes.map((n) => `${n.id}_${n.name || ''}`)
    );
    const cache = spriteCacheRef.current;
    for (const [key, entry] of cache.entries()) {
      if (!entry || entry.isDark !== isDarkMode || !activeNodeSignatures.has(entry.nodeKey)) {
        disposeSprite(entry?.sprite || entry);
        cache.delete(key);
      }
    }
  }, [isDarkMode, graphData]);

  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : 'All';

  const focusNode = (node) => {
    if (!node || !fgRef.current || typeof fgRef.current.cameraPosition !== 'function') return;
    const distance = 95;
    const nx = Number.isFinite(node.x) ? node.x : 0;
    const ny = Number.isFinite(node.y) ? node.y : 0;
    const nz = Number.isFinite(node.z) ? node.z : 0;
    const hypot = Math.hypot(nx, ny, nz);
    if (hypot < 0.001) {
      fgRef.current.cameraPosition({ x: 0, y: 0, z: 120 }, { x: 0, y: 0, z: 0 }, 800);
      return;
    }
    const distRatio = 1 + distance / hypot;
    fgRef.current.cameraPosition(
      {
        x: nx * distRatio,
        y: ny * distRatio,
        z: nz * distRatio
      },
      { x: nx, y: ny, z: nz },
      800
    );
  };

  const handleNodeClick = (node) => {
    if (!node) return;
    setSelectedNode(node);
    focusNode(node);
  };

  const handleResetCamera = () => {
    setSelectedNode(null);
    setSelectedCategory('All');
    if (fgRef.current && typeof fgRef.current.cameraPosition === 'function') {
      const resetZ = getDefaultCameraZ(dimensions.width);
      fgRef.current.cameraPosition({ x: 0, y: 0, z: resetZ }, { x: 0, y: 0, z: 0 }, 1000);
    }
  };

  const getResumeSnippet = (node) => {
    if (node.isCenter) {
      return (
        resumeData?.bio ||
        resumeData?.summary ||
        'Executive AI Digital Twin representative grounded in verified candidate career data.'
      );
    }

    const skillLower = (node.name || '').toLowerCase();
    const altToken = skillLower.endsWith('.js') ? skillLower.slice(0, -3) : skillLower;
    const matchesSkill = (text) => {
      if (!text || typeof text !== 'string') return false;
      const lower = text.toLowerCase();
      if (lower.includes(skillLower)) return true;
      return altToken.length >= 3 && lower.includes(altToken);
    };

    const experienceList = parseExperienceList(resumeData?.experience);
    for (const exp of experienceList) {
      if (!exp || typeof exp !== 'object') continue;
      const roleTitle = exp.role || exp.title || '';
      const company = exp.company ? ` @ ${exp.company}` : '';
      const description = typeof exp.description === 'string' ? exp.description : '';

      if (matchesSkill(description)) {
        const sentences = description.split(/(?<=[.?!])\s+/);
        const matchedSentence = sentences.find((s) => matchesSkill(s));
        const excerpt = (matchedSentence || description).trim();
        return roleTitle ? `${roleTitle}${company}: ${excerpt}` : excerpt;
      }

      if (matchesSkill(roleTitle)) {
        return description
          ? `${roleTitle}${company}: ${description.trim()}`
          : `${roleTitle}${company}${exp.duration ? ` (${exp.duration})` : ''}`;
      }
    }

    const bioText = `${resumeData?.bio || ''} ${resumeData?.summary || ''}`.trim();
    if (bioText && matchesSkill(bioText)) {
      const sentences = bioText.split(/(?<=[.?!])\s+/);
      const matchingSentence = sentences.find((s) => matchesSkill(s));
      if (matchingSentence && matchingSentence.trim()) {
        return matchingSentence.trim();
      }
    }

    return 'Verified competency extracted from uploaded resume.';
  };

  const siblingSkills = useMemo(() => {
    if (!selectedNode || selectedNode.isCenter) return [];
    return graphData.nodes
      .filter((n) => !n.isCenter && n.category === selectedNode.category && n.id !== selectedNode.id)
      .slice(0, 4);
  }, [selectedNode, graphData]);

  const handleSiblingClick = (sibling) => {
    setSelectedNode(sibling);
    focusNode(sibling);
  };

  if (!hasSkills) {
    return (
      <div
        ref={containerRef}
        role="region"
        aria-label="Interactive 3D Skill Graph"
        className="relative w-full h-full flex items-center justify-center p-6 bg-[#F7F8FC] dark:bg-[#0B0E17] transition-colors duration-300"
      >
        <div className="max-w-sm w-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-6 text-center space-y-3 shadow-sm dark:shadow-black/25">
          <div aria-hidden="true" className="w-11 h-11 rounded-xl bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] text-[#2D295E] dark:text-[#8DB9F0] flex items-center justify-center mx-auto">
            <Network className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h3 className="font-display font-bold tracking-tight text-base text-[#111322] dark:text-[#F4F6FB]">
            Skill Constellation Pending
          </h3>
          <p className="text-xs sm:text-sm text-[#4E536B] dark:text-[#A3A9C2] leading-relaxed">
            No technical skills extracted yet &mdash; add skills in Resume Builder to populate your 3D Skill Graph.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Interactive 3D Skill Graph"
      className="relative w-full h-full overflow-hidden select-none bg-[#F7F8FC] dark:bg-[#0B0E17] transition-colors duration-300"
    >
      {isWebGLUnavailable ? (
        <SkillGraphFallbackCard
          candidateDisplayName={candidateDisplayName}
          skills={allSkills}
        />
      ) : (
        <ErrorBoundary
          fallback={
            <SkillGraphFallbackCard
              candidateDisplayName={candidateDisplayName}
              skills={allSkills}
            />
          }
        >
          <AnimatePresence>
        {dimensions.width === 0 && (
          <motion.div
            key="orbital-loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35, ease: 'easeOut' } }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#F7F8FC] dark:bg-[#0B0E17] z-20 pointer-events-none transition-colors duration-300"
          >
            <div className="relative flex items-center justify-center w-16 h-16 mb-3">
              <motion.div
                className="absolute inset-0 rounded-full border-2 border-[#2D295E]/25 dark:border-[#8DB9F0]/35"
                animate={{
                  scale: [1, 1.4, 1],
                  opacity: [0.6, 0.15, 0.6]
                }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  ease: 'easeInOut'
                }}
              />
              <motion.div
                className="w-10 h-10 rounded-full border border-[#2D295E]/55 dark:border-[#8DB9F0]/65 bg-[#2D295E]/10 dark:bg-[#8DB9F0]/15 flex items-center justify-center"
                animate={{
                  scale: [0.92, 1.06, 0.92]
                }}
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  ease: 'easeInOut'
                }}
              >
                <div className="w-3.5 h-3.5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0]" />
              </motion.div>
            </div>
            <span className="text-xs font-display font-medium tracking-wide text-[#4E536B] dark:text-[#A3A9C2]">
              Initializing 3D spatial canvas...
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {dimensions.width > 0 && (
        <motion.div
          key="spatial-canvas"
          className="w-full h-full cursor-grab active:cursor-grabbing [&_canvas]:cursor-grab [&_canvas:active]:cursor-grabbing"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
          transition={
            shouldReduceMotion
              ? { duration: 0.15 }
              : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <ForceGraph3D
            ref={fgRef}
            width={dimensions.width}
            height={dimensions.height}
            graphData={graphData}
            backgroundColor={isDarkMode ? '#0B0E17' : '#F7F8FC'}
            nodeColor={(node) => {
              if (node.isCenter) {
                if (selectedNode && selectedNode.id === node.id) {
                  return isDarkMode ? '#F5B69E' : '#D98263';
                }
                return isDarkMode ? '#8DB9F0' : '#2D295E';
              }
              const isMatch = activeCategory === 'All' || node.category === activeCategory;
              if (isMatch) {
                if (selectedNode && selectedNode.id === node.id) {
                  return isDarkMode ? '#F5B69E' : '#D98263';
                }
                return isDarkMode ? '#8DB9F0' : '#4F6FA8';
              }
              return isDarkMode ? 'rgba(141, 185, 240, 0.16)' : 'rgba(79, 111, 168, 0.16)';
            }}
            nodeVal={(node) => node.val}
            nodeResolution={dimensions.width > 0 && dimensions.width < 500 ? 14 : 24}
            linkColor={(link) => {
              const sourceNode = typeof link.source === 'object' ? link.source : graphData.nodes.find((n) => n.id === link.source);
              const targetNode = typeof link.target === 'object' ? link.target : graphData.nodes.find((n) => n.id === link.target);
              const touchesSelected =
                selectedNode &&
                ((sourceNode && sourceNode.id === selectedNode.id) || (targetNode && targetNode.id === selectedNode.id));
              if (activeCategory === 'All') {
                if (touchesSelected) {
                  return isDarkMode ? '#F5B69E' : '#D98263';
                }
                return isDarkMode ? '#23293D' : '#D8DCEC';
              }
              const isMatch =
                sourceNode &&
                (sourceNode.isCenter || sourceNode.category === activeCategory) &&
                targetNode &&
                (targetNode.isCenter || targetNode.category === activeCategory);
              return isMatch
                ? isDarkMode ? '#F5B69E' : '#D98263'
                : isDarkMode ? 'rgba(35, 41, 61, 0.2)' : 'rgba(216, 220, 236, 0.25)';
            }}
            linkWidth={(link) => {
              const sourceNode = typeof link.source === 'object' ? link.source : graphData.nodes.find((n) => n.id === link.source);
              const targetNode = typeof link.target === 'object' ? link.target : graphData.nodes.find((n) => n.id === link.target);
              if (activeCategory === 'All') {
                const touchesSelected =
                  selectedNode &&
                  ((sourceNode && sourceNode.id === selectedNode.id) || (targetNode && targetNode.id === selectedNode.id));
                return touchesSelected ? 2 : 1.5;
              }
              const isMatch =
                sourceNode &&
                (sourceNode.isCenter || sourceNode.category === activeCategory) &&
                targetNode &&
                (targetNode.isCenter || targetNode.category === activeCategory);
              return isMatch ? 2 : 0.8;
            }}
            linkOpacity={(link) => {
              if (activeCategory === 'All') return isDarkMode ? 0.9 : 0.8;
              const sourceNode = typeof link.source === 'object' ? link.source : graphData.nodes.find((n) => n.id === link.source);
              const targetNode = typeof link.target === 'object' ? link.target : graphData.nodes.find((n) => n.id === link.target);
              const isMatch =
                sourceNode &&
                (sourceNode.isCenter || sourceNode.category === activeCategory) &&
                targetNode &&
                (targetNode.isCenter || targetNode.category === activeCategory);
              return isMatch ? 0.9 : 0.15;
            }}
            nodeThreeObjectExtend={true}
            nodeThreeObject={(node) => {
              const isMatch = activeCategory === 'All' || node.isCenter || node.category === activeCategory;
              const isSelected = selectedNode && selectedNode.id === node.id;
              const cacheKey = `${node.id}_${node.name || ''}_${isDarkMode ? 'dark' : 'light'}_${isMatch ? 'match' : 'dim'}_${isSelected ? 'sel' : 'norm'}`;
              const cache = spriteCacheRef.current;
              const cachedEntry = cache.get(cacheKey);
              if (cachedEntry) {
                return cachedEntry.sprite;
              }

              const labelText = node.isCenter ? (node.name || 'Candidate') : (node.name || node.id);
              const sprite = new SpriteText(labelText);

              if (isSelected) {
                sprite.color = isDarkMode ? '#0B0E17' : '#111322';
                sprite.backgroundColor = isDarkMode ? '#F5B69E' : '#D98263';
                sprite.borderColor = isDarkMode ? '#F5B69E' : '#D98263';
              } else if (node.isCenter && isMatch) {
                sprite.color = isDarkMode ? '#0B0E17' : '#FFFFFF';
                sprite.backgroundColor = isDarkMode ? '#8DB9F0' : '#2D295E';
                sprite.borderColor = isDarkMode ? '#8DB9F0' : '#2D295E';
              } else if (isMatch) {
                sprite.color = isDarkMode ? '#F4F6FB' : '#111322';
                sprite.backgroundColor = isDarkMode ? '#131724' : '#FFFFFF';
                sprite.borderColor = isDarkMode ? '#23293D' : '#E2E5F0';
              } else {
                sprite.color = isDarkMode ? 'rgba(244, 246, 251, 0.22)' : 'rgba(17, 19, 34, 0.22)';
                sprite.backgroundColor = isDarkMode ? 'rgba(19, 23, 36, 0.22)' : 'rgba(255, 255, 255, 0.25)';
                sprite.borderColor = isDarkMode ? 'rgba(35, 41, 61, 0.22)' : 'rgba(226, 229, 240, 0.25)';
              }

              sprite.borderWidth = 1;
              sprite.padding = [4, 2];
              sprite.borderRadius = 4;
              sprite.textHeight = node.isCenter ? 5.5 : 4;
              sprite.fontFace = 'Inter, sans-serif';
              sprite.fontWeight = 'bold';
              sprite.position.y = node.isCenter ? -16 : -11;

              cache.set(cacheKey, {
                sprite,
                isDark: isDarkMode,
                nodeKey: `${node.id}_${node.name || ''}`
              });
              return sprite;
            }}
            showNavInfo={false}
            enableNodeDrag={true}
            enableNavigationControls={true}
            onNodeClick={handleNodeClick}
            onBackgroundClick={() => setSelectedNode(null)}
          />
        </motion.div>
      )}

      <div className="absolute top-3 inset-x-3 sm:inset-x-4 z-10 flex items-start justify-between gap-2 pointer-events-none">
        <div className="flex-1 min-w-0 pointer-events-auto">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSelectedNode(null);
                  }}
                  aria-pressed={isActive}
                  className={`shrink-0 inline-flex items-center min-h-[36px] px-3 py-1.5 sm:min-h-[32px] rounded-full text-[10px] sm:text-[11px] font-sans font-medium transition-all duration-150 border select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] ${
                    isActive
                      ? 'bg-[#2D295E] text-white border-[#2D295E] dark:bg-[#8DB9F0] dark:text-[#0B0E17] dark:border-[#8DB9F0] shadow-sm'
                      : 'bg-white dark:bg-[#131724] text-[#4E536B] dark:text-[#A3A9C2] hover:text-[#111322] dark:hover:text-[#F4F6FB] hover:border-[#CFD4E6] dark:hover:border-[#323A54] border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1.5 pointer-events-auto">
          {isTouchInteractive && (
            <button
              type="button"
              onClick={() => setIsTouchInteractive(false)}
              aria-pressed={isTouchInteractive}
              aria-label="Lock 3D canvas and restore page scrolling"
              className="lg:hidden min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] transition-colors flex items-center gap-1.5 text-xs font-sans font-medium shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            >
              <Lock className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
              <span>Lock Scroll</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetCamera}
            className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] hover:border-[#CFD4E6] dark:hover:border-[#323A54] text-[#111322] dark:text-[#F4F6FB] border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] transition-colors flex items-center justify-center gap-1.5 text-xs font-sans font-medium shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
            title="Reset 3D graph view"
            aria-label="Reset 3D graph view"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Reset View</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {selectedNode && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-3 bottom-3 top-auto w-auto max-h-[54%] overflow-y-auto sm:top-14 sm:bottom-auto sm:left-auto sm:right-4 sm:w-72 sm:max-h-[calc(100%-5rem)] bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] rounded-2xl p-3.5 sm:p-4 shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] z-20 pointer-events-auto"
          >
            <div className="flex items-start justify-between gap-2 mb-2.5">
              <div className="min-w-0">
                <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E] block truncate">
                  {selectedNode.category || (selectedNode.isCenter ? 'Core Profile' : 'Technical Skill')}
                </span>
                <h4 className="font-display font-bold tracking-tight text-base text-[#111322] dark:text-[#F4F6FB] truncate">
                  {selectedNode.name || selectedNode.id}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                aria-label="Close skill details"
                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center shrink-0 rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#7A819E] dark:hover:text-[#F4F6FB] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-3">
              <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1">
                {selectedNode.isCenter ? 'Candidate Profile' : 'Resume Context'}
              </span>
              <div className="bg-[#EEF0F8] dark:bg-[#1B2032] border border-[#E2E5F0] dark:border-[#23293D] rounded-xl p-2.5 text-xs text-[#111322] dark:text-[#A3A9C2] leading-relaxed max-h-28 overflow-y-auto">
                {getResumeSnippet(selectedNode)}
              </div>
            </div>

            {siblingSkills.length > 0 && (
              <div>
                <span className="font-mono font-semibold text-[10px] uppercase tracking-widest text-[#6E748F] dark:text-[#7A819E] block mb-1.5">
                  Related Skills in Domain
                </span>
                <div className="flex flex-wrap gap-1">
                  {siblingSkills.map((sibling) => (
                    <button
                      key={sibling.id}
                      type="button"
                      onClick={() => handleSiblingClick(sibling)}
                      className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 sm:min-h-[30px] sm:py-1 rounded-full text-[10px] font-sans font-medium bg-[#EEF0F8] dark:bg-[#1B2032] hover:bg-[#2D295E] hover:text-white dark:hover:bg-[#8DB9F0] dark:hover:text-[#0B0E17] hover:border-[#2D295E] dark:hover:border-[#8DB9F0] text-[#111322] dark:text-[#A3A9C2] border border-[#E2E5F0] dark:border-[#23293D] transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                    >
                      {sibling.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute bottom-3 left-3 sm:left-4 right-3 sm:right-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pointer-events-none text-[10px] sm:text-[11px] font-mono">
        <div className="flex items-center gap-2.5 sm:gap-3 bg-white dark:bg-[#131724] px-3 sm:px-3.5 py-1.5 rounded-full border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] pointer-events-auto min-w-0 max-w-full">
          <div className="flex items-center gap-1.5 min-w-0">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[#2D295E] dark:bg-[#8DB9F0] shrink-0"></span>
            <span className="font-sans text-[#111322] dark:text-[#F4F6FB] font-semibold truncate max-w-[120px] sm:max-w-[200px] lg:max-w-none">
              {candidateDisplayName}
            </span>
          </div>
          <span aria-hidden="true" className="text-[#CFD4E6] dark:text-[#323A54] shrink-0">&bull;</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[#4F6FA8] dark:bg-[#F5B69E] shrink-0"></span>
            <span className="text-[#4E536B] dark:text-[#A3A9C2]">
              {totalSkillCount > MAX_GRAPH_SKILLS
                ? `Showing ${MAX_GRAPH_SKILLS} of ${totalSkillCount} skills`
                : `Skills & Systems (${graphData.nodes.length - 1})`}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 bg-white dark:bg-[#131724] px-3.5 py-1.5 rounded-full border border-[#E2E5F0] dark:border-[#23293D] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] text-[#6E748F] dark:text-[#7A819E]">
          <span>Rotate: Left Click + Drag</span>
          <span aria-hidden="true" className="text-[#CFD4E6] dark:text-[#323A54]">&bull;</span>
          <span>Zoom: Scroll</span>
          <span aria-hidden="true" className="text-[#CFD4E6] dark:text-[#323A54]">&bull;</span>
          <span>Pan: Right Click</span>
        </div>
      </div>

      {!isTouchInteractive && (
        <div
          className="absolute inset-0 z-10 lg:hidden flex items-end justify-center pb-12 pointer-events-auto bg-[#F7F8FC]/85 dark:bg-[#0B0E17]/80"
          style={{ touchAction: 'pan-y' }}
        >
          <button
            type="button"
            onClick={() => setIsTouchInteractive(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white dark:bg-[#131724] border border-[#E2E5F0] dark:border-[#23293D] hover:border-[#CFD4E6] dark:hover:border-[#323A54] shadow-[0_8px_24px_-12px_rgba(17,19,34,0.16)] dark:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.65)] text-xs font-sans font-medium text-[#111322] dark:text-[#F4F6FB] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
          >
            <Move3d className="w-4 h-4 text-[#2D295E] dark:text-[#8DB9F0]" strokeWidth={1.75} aria-hidden="true" />
            <span>Tap to Interact with 3D Graph</span>
          </button>
        </div>
      )}
        </ErrorBoundary>
      )}
    </div>
  );
}

export default memo(SkillGraph3D);
