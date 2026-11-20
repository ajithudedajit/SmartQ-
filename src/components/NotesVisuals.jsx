/**
 * NotesVisuals.jsx — Dual Visuals & Diagram Studio for Simple Notes
 *
 * Implements:
 *   1. Static Exam Drawing Guide: Clean, reproducible schematic diagram formatted for university
 *      examinations, complete with drawing instructions, mandatory marks-bearing labels, and tips.
 *   2. Interactive Visual Simulation: Local SVG simulation with step-by-step state playback,
 *      active node pulses, and clickable component details.
 *   3. Original Professor's Notes Figures: Embedded diagrams extracted directly from the uploaded PDF.
 *   4. Wikimedia Commons Educational Illustrations: High-resolution open-access diagrams with license attribution.
 *   5. Direct Visual Explanation: Crystal-clear explanation of what every visual shows.
 */

import { useState, useMemo, useEffect } from 'react';
import {
  PenTool,
  Play,
  RotateCcw,
  CheckSquare,
  Sparkles,
  Image as ImageIcon,
  Globe,
  ChevronRight,
  ChevronLeft,
  Info,
  ExternalLink,
} from 'lucide-react';
import { fetchEducationalImage } from '../lib/apiClient';

export default function NotesVisuals({
  note,
  topicTitle = '',
  subjectName = 'Computer Networks',
}) {
  const [activeTab, setActiveTab] = useState('exam'); // 'exam' | 'interactive' | 'professor' | 'wikimedia'
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [clickedNode, setClickedNode] = useState(null);

  // Wikimedia educational image state
  const [wikiImage, setWikiImage] = useState(null);

  // Professor's notes images
  const professorImages = useMemo(() => {
    return Array.isArray(note?.images) && note.images.length > 0 ? note.images : [];
  }, [note]);

  // Exam Drawing Guide data
  const examGuide = useMemo(() => {
    return note?.examDrawingGuide || {
      title: `Exam Schematic: ${topicTitle || 'Core Concept'}`,
      whatToDraw: 'Draw clean rectangular boxes representing the sender and receiver, connected by a bidirectional transmission path.',
      componentsToLabel: ['Sender / Source', 'Transmission Medium', 'Receiver / Destination', 'Protocol Rules'],
      drawingTips: 'Use neat ruled lines and write label names clearly inside boxes for full exam marks.',
    };
  }, [note, topicTitle]);

  // Interactive Simulation data
  const simulation = useMemo(() => {
    const raw = note?.interactiveSimulation || note?.diagram || {};
    const nodes = Array.isArray(raw.nodes) && raw.nodes.length > 0
      ? raw.nodes
      : [
          { id: '1', label: 'Sender', role: 'Source Node', description: 'Originates data stream' },
          { id: '2', label: 'Medium', role: 'Physical Path', description: 'Carries physical signals' },
          { id: '3', label: 'Receiver', role: 'Destination Node', description: 'Decodes incoming payload' },
        ];
    const connections = Array.isArray(raw.connections) && raw.connections.length > 0
      ? raw.connections
      : [
          { from: '1', to: '2', label: 'Transmit' },
          { from: '2', to: '3', label: 'Deliver' },
        ];
    const steps = Array.isArray(raw.steps) && raw.steps.length > 0
      ? raw.steps
      : [
          { step: 1, activeNodeId: '1', action: 'Sender prepares and frames data packet' },
          { step: 2, activeNodeId: '2', action: 'Signal propagates through transmission channel' },
          { step: 3, activeNodeId: '3', action: 'Receiver accepts and acknowledges receipt' },
        ];
    return {
      title: raw.title || topicTitle || 'System Architecture',
      nodes,
      connections,
      steps,
    };
  }, [note, topicTitle]);

  // Fetch Wikimedia Commons diagram asynchronously (non-blocking)
  useEffect(() => {
    let cancelled = false;
    async function loadWikiImage() {
      if (!topicTitle) return;
      try {
        const img = await fetchEducationalImage(topicTitle, subjectName);
        if (!cancelled && img) {
          setWikiImage(img);
        }
      } catch {
        // gracefully ignore
      }
    }
    loadWikiImage();
    return () => { cancelled = true; };
  }, [topicTitle, subjectName]);

  // Step autoplay timer
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % simulation.steps.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [isPlaying, simulation.steps.length]);

  const currentStep = simulation.steps[activeStepIdx] || simulation.steps[0];
  const activeNodeId = currentStep?.activeNodeId || '1';

  // Layout calculation for Interactive Simulation SVG
  const { layout, renderedLinks } = useMemo(() => {
    const rawNodes = simulation.nodes;
    const connections = simulation.connections;
    const nodeCount = rawNodes.length;

    const nodeWidth = 140;
    const nodeHeight = 60;
    const paddingX = 40;
    const paddingY = 40;
    const positions = {};

    let totalWidth;
    let totalHeight;

    if (nodeCount <= 4) {
      totalWidth = paddingX * 2 + nodeCount * nodeWidth + (nodeCount - 1) * 70;
      totalHeight = paddingY * 2 + nodeHeight;

      rawNodes.forEach((node, idx) => {
        positions[node.id] = {
          x: paddingX + idx * (nodeWidth + 70),
          y: paddingY,
          width: nodeWidth,
          height: nodeHeight,
        };
      });
    } else {
      const cols = 3;
      const rows = Math.ceil(nodeCount / cols);
      const gapX = 65;
      const gapY = 55;

      totalWidth = paddingX * 2 + cols * nodeWidth + (cols - 1) * gapX;
      totalHeight = paddingY * 2 + rows * nodeHeight + (rows - 1) * gapY;

      rawNodes.forEach((node, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        positions[node.id] = {
          x: paddingX + col * (nodeWidth + gapX),
          y: paddingY + row * (nodeHeight + gapY),
          width: nodeWidth,
          height: nodeHeight,
        };
      });
    }

    const links = connections.map((conn, idx) => {
      const fromPos = positions[conn.from];
      const toPos = positions[conn.to];
      if (!fromPos || !toPos) return null;

      const x1 = fromPos.x + fromPos.width;
      const y1 = fromPos.y + fromPos.height / 2;
      const x2 = toPos.x;
      const y2 = toPos.y + toPos.height / 2;

      return {
        id: `conn-${idx}`,
        x1,
        y1,
        x2,
        y2,
        label: conn.label || '',
        isActive: String(conn.from) === activeNodeId,
      };
    }).filter(Boolean);

    return {
      layout: { width: Math.max(totalWidth, 520), height: totalHeight, positions },
      renderedLinks: links,
    };
  }, [simulation, activeNodeId]);

  return (
    <div className="sq-card p-4 sm:p-5 bg-[#06110C] border border-[#14281f] space-y-4 my-5 select-none rounded-xl shadow-lg">
      {/* Top Visual Mode Navigation Deck */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1f382a] gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#A31C1B] animate-pulse" />
          <h4 className="text-xs font-bold text-white tracking-wide uppercase font-mono">
            Concept Visuals & Drawing Studio
          </h4>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#111111] rounded-lg border border-[#292929]">
          <button
            type="button"
            onClick={() => setActiveTab('exam')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-all flex items-center gap-1.5 ${
              activeTab === 'exam'
                ? 'bg-[#A31C1B] text-white shadow-xs font-semibold'
                : 'text-[#A1A1AA] hover:text-white hover:bg-[#1a1a1a]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Exam Drawing Guide</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('interactive')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-all flex items-center gap-1.5 ${
              activeTab === 'interactive'
                ? 'bg-[#A31C1B] text-white shadow-xs font-semibold'
                : 'text-[#A1A1AA] hover:text-white hover:bg-[#1a1a1a]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive Visual</span>
          </button>

          {professorImages.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('professor')}
              className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-all flex items-center gap-1.5 ${
                activeTab === 'professor'
                  ? 'bg-[#A31C1B] text-white shadow-xs font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-[#1a1a1a]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Notes Figure ({professorImages.length})</span>
            </button>
          )}

          {wikiImage && (
            <button
              type="button"
              onClick={() => setActiveTab('wikimedia')}
              className={`px-3 py-1 rounded text-xs font-medium cursor-pointer transition-all flex items-center gap-1.5 ${
                activeTab === 'wikimedia'
                  ? 'bg-[#A31C1B] text-white shadow-xs font-semibold'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-[#1a1a1a]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Reference Diagram</span>
            </button>
          )}
        </div>
      </div>

      {/* =========================================================================
          TAB 1: EXAM DRAWING GUIDE (Reproducible exam schematic + tips)
          ========================================================================= */}
      {activeTab === 'exam' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-col md:flex-row items-start justify-between gap-3 bg-[#111111] p-3.5 rounded-lg border border-[#292929]">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#A31C1B] tracking-wider font-bold">
                VTU Written Examination Blueprint
              </span>
              <h5 className="text-sm font-bold text-white mt-0.5">
                {examGuide.title}
              </h5>
            </div>
            <span className="text-[10px] font-mono bg-[#171717] px-2.5 py-1 rounded text-[#A1A1AA] border border-[#292929]">
              High Marks Scoring Diagram
            </span>
          </div>

          {/* Clean Exam Schematic Drawing Box */}
          <div className="p-6 bg-[#0f1713] rounded-lg border border-[#1f382a] flex flex-col items-center justify-center relative overflow-hidden">
            <div className="absolute top-2 right-2 text-[10px] font-mono text-emerald-500/70 border border-emerald-900/60 bg-emerald-950/40 px-2 py-0.5 rounded">
              Clean University Layout
            </div>

            {/* Dynamic schematic boxes */}
            <div className="flex flex-wrap items-center justify-center gap-4 max-w-2xl my-4 py-2">
              {examGuide.componentsToLabel.map((label, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="px-4 py-3 rounded bg-[#171717] border-2 border-[#A31C1B]/80 text-white font-mono text-xs font-bold text-center shadow-md min-w-[110px]">
                    <div className="text-[9px] text-[#A1A1AA] uppercase font-sans">Entity {idx + 1}</div>
                    <div className="mt-0.5 text-white">{label}</div>
                  </div>
                  {idx < examGuide.componentsToLabel.length - 1 && (
                    <div className="flex flex-col items-center justify-center text-[#A31C1B]">
                      <span className="text-[10px] font-mono text-[#A1A1AA]">flow</span>
                      <div className="w-8 h-0.5 bg-[#A31C1B]" />
                      <div className="text-[10px] -mt-1 font-bold">▶</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Exam Instructions & Scoring Rubric Deck */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* What to Draw */}
            <div className="p-3.5 bg-[#171717] rounded-lg border border-[#292929] space-y-2">
              <div className="flex items-center gap-1.5 text-white font-semibold">
                <PenTool className="w-4 h-4 text-[#A31C1B]" />
                <span>What to Draw in Exam</span>
              </div>
              <p className="text-[#D4D4D8] leading-relaxed text-[11px]">
                {examGuide.whatToDraw}
              </p>
            </div>

            {/* Drawing Tips for Full Marks */}
            <div className="p-3.5 bg-[#171717] rounded-lg border border-[#292929] space-y-2">
              <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <Info className="w-4 h-4" />
                <span>Full Marks Drawing Advice</span>
              </div>
              <p className="text-[#D4D4D8] leading-relaxed text-[11px]">
                {examGuide.drawingTips}
              </p>
            </div>
          </div>

          {/* Mandatory Labels Checklist */}
          <div className="p-3.5 bg-[#111111] rounded-lg border border-[#292929] space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-semibold text-xs">
                <CheckSquare className="w-4 h-4 text-[#A31C1B]" />
                <span>Essential Labels to Include for Marks</span>
              </div>
              <span className="text-[10px] font-mono text-[#A1A1AA]">
                {examGuide.componentsToLabel.length} required labels
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {examGuide.componentsToLabel.map((lbl, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded bg-[#171717] border border-[#292929] text-[11px] font-mono text-white flex items-center gap-1.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{lbl}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: INTERACTIVE VISUAL SIMULATION (Clickable + Step-by-step playback)
          ========================================================================= */}
      {activeTab === 'interactive' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Step Playback Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-[#111111] rounded-lg border border-[#292929] gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white font-mono">
                Step {currentStep.step} of {simulation.steps.length}:
              </span>
              <span className="text-xs text-[#D4D4D8]">
                {currentStep.action}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveStepIdx((prev) => (prev > 0 ? prev - 1 : simulation.steps.length - 1))}
                className="p-1.5 rounded bg-[#171717] border border-[#292929] text-[#A1A1AA] hover:text-white cursor-pointer"
                title="Previous Step"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="px-3 py-1 rounded bg-[#A31C1B] text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                {isPlaying ? <RotateCcw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlaying ? 'Pause' : 'Play Flow'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStepIdx((prev) => (prev + 1) % simulation.steps.length)}
                className="p-1.5 rounded bg-[#171717] border border-[#292929] text-[#A1A1AA] hover:text-white cursor-pointer"
                title="Next Step"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Diagram Canvas */}
          <div className="w-full overflow-x-auto py-3 bg-[#0d1410] rounded-lg border border-[#1f382a] relative">
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              className="w-full min-w-[500px] max-h-[300px] mx-auto block"
              style={{ overflow: 'visible' }}
            >
              <defs>
                <marker
                  id="arrow-red"
                  markerWidth="8"
                  markerHeight="6"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 8 3, 0 6" fill="#A31C1B" />
                </marker>
                <marker
                  id="arrow-active"
                  markerWidth="8"
                  markerHeight="6"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <polygon points="0 0, 8 3, 0 6" fill="#10B981" />
                </marker>
              </defs>

              {/* Connections */}
              {renderedLinks.map((link) => {
                const midX = (link.x1 + link.x2) / 2;
                const midY = (link.y1 + link.y2) / 2;
                return (
                  <g key={link.id}>
                    <line
                      x1={link.x1}
                      y1={link.y1}
                      x2={link.x2}
                      y2={link.y2}
                      stroke={link.isActive ? '#10B981' : '#A31C1B'}
                      strokeWidth={link.isActive ? '2.5' : '1.75'}
                      strokeDasharray={link.isActive ? 'none' : '4 2'}
                      markerEnd={link.isActive ? 'url(#arrow-active)' : 'url(#arrow-red)'}
                      className={link.isActive ? 'transition-all duration-300' : ''}
                    />
                    {link.label && (
                      <text
                        x={midX}
                        y={midY - 6}
                        fill={link.isActive ? '#10B981' : '#A1A1AA'}
                        fontSize="9"
                        fontFamily="monospace"
                        textAnchor="middle"
                        fontWeight={link.isActive ? 'bold' : 'normal'}
                      >
                        {link.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Interactive Nodes */}
              {simulation.nodes.map((node) => {
                const pos = layout.positions[node.id] || { x: 0, y: 0, width: 140, height: 60 };
                const isCurrentActive = String(node.id) === activeNodeId;
                const isClicked = clickedNode?.id === node.id;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setClickedNode(node)}
                    className="cursor-pointer transition-all duration-200"
                  >
                    {/* Node Rectangle */}
                    <rect
                      width={pos.width}
                      height={pos.height}
                      rx="6"
                      ry="6"
                      fill={isCurrentActive ? '#15241b' : isClicked ? '#241a1a' : '#171717'}
                      stroke={isCurrentActive ? '#10B981' : isClicked ? '#A31C1B' : '#292929'}
                      strokeWidth={isCurrentActive || isClicked ? '2' : '1'}
                      className="shadow-sm"
                    />

                    {/* Active Pulse Ring */}
                    {isCurrentActive && (
                      <rect
                        width={pos.width}
                        height={pos.height}
                        rx="6"
                        ry="6"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="1.5"
                        opacity="0.6"
                        className="animate-ping"
                      />
                    )}

                    {/* Role Tag */}
                    <text
                      x="10"
                      y="18"
                      fill={isCurrentActive ? '#34D399' : '#A1A1AA'}
                      fontSize="8"
                      fontFamily="monospace"
                      textTransform="uppercase"
                      fontWeight="bold"
                    >
                      {node.role}
                    </text>

                    {/* Node Label */}
                    <text
                      x="10"
                      y="35"
                      fill="#FFFFFF"
                      fontSize="11"
                      fontFamily="sans-serif"
                      fontWeight="bold"
                    >
                      {node.label}
                    </text>

                    {/* Description preview */}
                    <text
                      x="10"
                      y="48"
                      fill="#71717A"
                      fontSize="8"
                      fontFamily="sans-serif"
                    >
                      {node.description ? node.description.slice(0, 24) + '...' : 'Click for details'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Clicked Node Detail Card */}
          {clickedNode && (
            <div className="p-3 bg-[#171717] rounded-lg border border-[#A31C1B]/60 text-xs flex items-start justify-between gap-3 animate-in fade-in">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white text-xs">{clickedNode.label}</span>
                  <span className="text-[10px] font-mono text-[#A31C1B] uppercase px-1.5 py-0.5 bg-[#111111] rounded border border-[#292929]">
                    {clickedNode.role}
                  </span>
                </div>
                <p className="text-[11px] text-[#A1A1AA] mt-1">
                  {clickedNode.description || 'Core network functional component.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClickedNode(null)}
                className="text-zinc-500 hover:text-white text-xs font-mono px-2 py-0.5"
              >
                ✕ Close
              </button>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 3: PROFESSOR'S NOTES EMBEDDED FIGURES (From uploaded PDF)
          ========================================================================= */}
      {activeTab === 'professor' && professorImages.length > 0 && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="p-3 bg-[#111111] rounded-lg border border-[#292929] flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              Original Diagram from Uploaded Course Notes
            </span>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-900/50">
              Grounded in PDF
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {professorImages.map((img, idx) => (
              <div
                key={idx}
                className="bg-[#111111] rounded-lg border border-[#292929] p-3 space-y-2 flex flex-col items-center"
              >
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-[#A1A1AA] pb-1 border-b border-[#1f1f1f]">
                  <span>Figure {idx + 1}</span>
                  <span className="text-white font-bold">Page {img.pageNumber}</span>
                </div>
                <div className="w-full max-h-[340px] overflow-hidden rounded bg-white/5 flex items-center justify-center p-2">
                  <img
                    src={img.dataUrl}
                    alt={`Professor notes figure from page ${img.pageNumber}`}
                    className="max-h-[320px] max-w-full object-contain rounded"
                  />
                </div>
                <div className="text-[11px] text-[#A1A1AA] text-center w-full">
                  {img.caption || `Diagram from page ${img.pageNumber} of professor notes`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: WIKIMEDIA COMMONS EDUCATIONAL DIAGRAM
          ========================================================================= */}
      {activeTab === 'wikimedia' && wikiImage && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="p-3 bg-[#111111] rounded-lg border border-[#292929] flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white">
                Educational Reference: {wikiImage.title}
              </span>
              <div className="text-[10px] text-[#A1A1AA]">
                Open-access academic illustration from Wikimedia Commons
              </div>
            </div>
            <a
              href={wikiImage.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-[#A31C1B] hover:underline flex items-center gap-1 font-mono"
            >
              <span>View Source</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="bg-[#111111] rounded-lg border border-[#292929] p-4 flex flex-col items-center space-y-3">
            <div className="w-full max-h-[360px] overflow-hidden rounded bg-white/5 flex items-center justify-center p-2">
              <img
                src={wikiImage.thumbUrl || wikiImage.url}
                alt={wikiImage.title}
                className="max-h-[340px] max-w-full object-contain rounded"
              />
            </div>
            <div className="w-full flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-[#A1A1AA] pt-2 border-t border-[#1f1f1f] gap-2">
              <span>Author: {wikiImage.artist || 'Wikimedia Contributor'}</span>
              <span className="px-2 py-0.5 rounded bg-[#171717] border border-[#292929] text-white">
                License: {wikiImage.license}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          BOTTOM BANNER: DIRECT VISUAL EXPLANATION (Required for all visuals)
          ========================================================================= */}
      <div className="p-3.5 bg-[#171717] rounded-lg border border-[#292929] flex items-start gap-3">
        <div className="p-1 rounded bg-[#A31C1B]/20 text-[#A31C1B] shrink-0 mt-0.5">
          <Info className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <span className="text-[10px] font-mono text-[#A31C1B] uppercase font-bold tracking-wider">
            Visual Explanation · Understanding the Diagram
          </span>
          <p className="text-xs text-[#E4E4E7] leading-relaxed">
            {note?.visualExplanation ||
              'This diagram illustrates the directional communication flow and functional interaction between the primary entities defined in syllabus guidelines.'}
          </p>
        </div>
      </div>
    </div>
  );
}
