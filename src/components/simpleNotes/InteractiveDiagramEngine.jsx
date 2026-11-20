/**
 * InteractiveDiagramEngine.jsx — Interactive Diagrams, Textbook Diagram Intelligence & Knowledge Graph
 *
 * Strictly scoped to Simple Notes. Uses pure interactive SVG (zero heavy dependencies).
 */

import { useState, useMemo, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Search,
  RefreshCw,
  Network,
  Image as ImageIcon,
  PenTool,
  Share2,
  Bookmark,
  Info,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { explainTextbookDiagramApi } from './simpleNotesApi';

const DIAGRAM_MODES = [
  { id: 'interactive', label: 'Interactive Diagram', icon: Network },
  { id: 'exam', label: 'Exam Drawing Guide', icon: PenTool },
  { id: 'textbook', label: 'Textbook Figures', icon: ImageIcon },
  { id: 'graph', label: 'Knowledge Graph', icon: Share2 },
];

export default function InteractiveDiagramEngine({
  topic,
  note,
  knowledgeGraph,
  masteryMap = {},
  subjectName = 'Computer Science',
  onRegenerateVisual,
  regeneratingVisual = false,
  onSelectTopicId,
  onBookmarkItem,
}) {
  const [activeTab, setActiveTab] = useState('interactive');
  const [layoutStyle, setLayoutStyle] = useState('auto'); // 'auto' | 'flowchart' | 'concept_map' | 'tree' | 'architecture'
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeSearch, setNodeSearch] = useState('');

  // Textbook Diagram Intelligence state
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [diagramAnalysis, setDiagramAnalysis] = useState(null);
  const [analyzingDiagram, setAnalyzingDiagram] = useState(false);
  const [activeComponentIdx, setActiveComponentIdx] = useState(0);

  // Knowledge Graph filter state
  const [graphModuleFilter, setGraphModuleFilter] = useState('all');
  const [graphSearch, setGraphSearch] = useState('');
  const [selectedGraphNode, setSelectedGraphNode] = useState(null);

  const visualization = useMemo(() => {
    const raw = note?.visualization || note?.interactiveSimulation || note?.diagram || {};
    const nodes = Array.isArray(raw.nodes) && raw.nodes.length > 0
      ? raw.nodes
      : [
          { id: '1', label: 'Input', role: 'Source', description: 'Receives initial parameters' },
          { id: '2', label: 'Mechanism', role: 'Core', description: `Executes ${topic?.topicTitle || 'core process'}` },
          { id: '3', label: 'Output', role: 'Result', description: 'Delivers verified output' },
        ];
    const connections = Array.isArray(raw.connections) && raw.connections.length > 0
      ? raw.connections
      : nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id, label: 'Next' }));
    const steps = Array.isArray(raw.steps) && raw.steps.length > 0
      ? raw.steps
      : nodes.map((n, i) => ({ step: i + 1, activeNodeId: n.id, action: n.description || `Stage ${i + 1}: ${n.label}` }));
    return {
      type: raw.type || 'flowchart',
      title: raw.title || `${topic?.topicTitle || 'Concept'} Interactive Visual`,
      visualExplanation: raw.visualExplanation || note?.visualExplanation || '',
      nodes,
      connections,
      steps,
    };
  }, [note, topic?.topicTitle]);

  const professorImages = useMemo(() => {
    const fromNote = Array.isArray(note?.images) ? note.images : [];
    const fromTopic = Array.isArray(topic?.images) ? topic.images : [];
    const merged = [...fromNote, ...fromTopic];
    const seen = new Set();
    return merged.filter((img) => {
      if (!img?.dataUrl || seen.has(img.dataUrl)) return false;
      seen.add(img.dataUrl);
      return true;
    });
  }, [note, topic]);

  // Autoplay interval
  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setActiveStepIdx((prev) => (prev + 1) % Math.max(1, visualization.steps.length));
    }, 2000);
    return () => clearInterval(id);
  }, [isPlaying, visualization.steps.length]);

  const effectiveType = layoutStyle === 'auto' ? visualization.type : layoutStyle;

  // Compute node positions according to selected diagram type
  const { width, height, positions } = useMemo(() => {
    const nodes = visualization.nodes;
    const count = nodes.length;
    const nodeW = 152;
    const nodeH = 66;
    const pos = {};

    if (effectiveType === 'concept_map' || effectiveType === 'network') {
      const cx = 330;
      const cy = 185;
      const rx = 210;
      const ry = 115;
      nodes.forEach((n, idx) => {
        if (idx === 0 && count > 2) {
          pos[n.id] = { x: cx - nodeW / 2, y: cy - nodeH / 2, w: nodeW, h: nodeH };
        } else {
          const angle = ((idx - (count > 2 ? 1 : 0)) / Math.max(1, count - (count > 2 ? 1 : 0))) * Math.PI * 2 - Math.PI / 2;
          pos[n.id] = {
            x: cx + Math.cos(angle) * rx - nodeW / 2,
            y: cy + Math.sin(angle) * ry - nodeH / 2,
            w: nodeW,
            h: nodeH,
          };
        }
      });
      return { width: 680, height: 370, positions: pos };
    }

    if (effectiveType === 'tree') {
      const w = 680;
      nodes.forEach((n, idx) => {
        if (idx === 0) {
          pos[n.id] = { x: w / 2 - nodeW / 2, y: 26, w: nodeW, h: nodeH };
        } else {
          const childrenCount = count - 1;
          const spacing = Math.max(nodeW + 24, (w - 40) / Math.max(1, childrenCount));
          const startX = Math.max(24, (w - childrenCount * spacing) / 2 + (spacing - nodeW) / 2);
          pos[n.id] = { x: startX + (idx - 1) * spacing, y: 165, w: nodeW, h: nodeH };
        }
      });
      return { width: Math.max(w, (count - 1) * (nodeW + 24) + 60), height: 270, positions: pos };
    }

    if (effectiveType === 'architecture') {
      // Layered vertical architecture stack
      const w = 560;
      const layerW = 360;
      nodes.forEach((n, idx) => {
        pos[n.id] = { x: (w - layerW) / 2, y: 24 + idx * 84, w: layerW, h: 60 };
      });
      return { width: w, height: Math.max(240, 48 + count * 84), positions: pos };
    }

    // Default: Flowchart / Process / Timeline horizontal or grid
    if (count <= 4) {
      const gap = 58;
      const pad = 36;
      nodes.forEach((n, idx) => {
        pos[n.id] = { x: pad + idx * (nodeW + gap), y: 60, w: nodeW, h: nodeH };
      });
      return { width: pad * 2 + count * nodeW + (count - 1) * gap, height: 195, positions: pos };
    }

    const cols = 3;
    const gapX = 56;
    const gapY = 64;
    const pad = 36;
    nodes.forEach((n, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      pos[n.id] = { x: pad + col * (nodeW + gapX), y: 40 + row * (nodeH + gapY), w: nodeW, h: nodeH };
    });
    const rows = Math.ceil(count / cols);
    return {
      width: pad * 2 + cols * nodeW + (cols - 1) * gapX,
      height: 80 + rows * nodeH + (rows - 1) * gapY,
      positions: pos,
    };
  }, [visualization.nodes, effectiveType]);

  const currentStep = visualization.steps[activeStepIdx] || visualization.steps[0];
  const activeNodeId = currentStep?.activeNodeId || visualization.nodes[0]?.id;
  const inspectedNode =
    visualization.nodes.find((n) => n.id === selectedNodeId) ||
    visualization.nodes.find((n) => n.id === activeNodeId) ||
    visualization.nodes[0];

  const handleAnalyzeTextbookDiagram = async (mode) => {
    const img = professorImages[selectedImgIdx];
    setAnalyzingDiagram(true);
    try {
      const res = await explainTextbookDiagramApi({
        topic,
        imageCaption: img?.caption || '',
        pageNumber: img?.pageNumber || topic?.sourcePages?.[0] || 1,
        mode,
        subjectName,
      });
      if (res.success && res.analysis) {
        setDiagramAnalysis(res.analysis);
        setActiveComponentIdx(0);
      }
    } catch (err) {
      setDiagramAnalysis({
        represents: 'Could not reach AI diagram analyzer.',
        uncertaintyNotice: err.message,
        components: [],
        simplifiedSteps: [],
      });
    } finally {
      setAnalyzingDiagram(false);
    }
  };

  // Filtered Knowledge Graph layout
  const graphView = useMemo(() => {
    const rawNodes = knowledgeGraph?.nodes || [];
    const rawEdges = knowledgeGraph?.edges || [];
    const modules = Array.from(new Set(rawNodes.map((n) => n.moduleNumber))).sort((a, b) => a - b);

    const filteredNodes = rawNodes
      .filter((n) => graphModuleFilter === 'all' || String(n.moduleNumber) === String(graphModuleFilter))
      .filter((n) => !graphSearch.trim() || `${n.label} ${n.fullLabel || ''}`.toLowerCase().includes(graphSearch.toLowerCase()))
      .slice(0, 18); // Keep graph uncluttered

    const visibleIds = new Set(filteredNodes.map((n) => n.id));
    const filteredEdges = rawEdges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to));

    const cols = 3;
    const nodeW = 165;
    const nodeH = 54;
    const gapX = 56;
    const gapY = 52;
    const gPos = {};
    filteredNodes.forEach((n, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      gPos[n.id] = { x: 30 + col * (nodeW + gapX), y: 28 + row * (nodeH + gapY), w: nodeW, h: nodeH };
    });

    const rows = Math.max(1, Math.ceil(filteredNodes.length / cols));
    return {
      modules,
      nodes: filteredNodes,
      edges: filteredEdges,
      positions: gPos,
      w: Math.max(660, 60 + cols * nodeW + (cols - 1) * gapX),
      h: Math.max(220, 60 + rows * nodeH + (rows - 1) * gapY),
    };
  }, [knowledgeGraph, graphModuleFilter, graphSearch]);

  const examGuide = note?.examDrawingGuide;

  return (
    <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] overflow-hidden shadow-lg space-y-0">
      {/* Top Accessible Tab Bar */}
      <div className="px-3 pt-2.5 bg-[#191012] border-b border-[rgba(210,170,150,0.16)] flex items-center justify-between gap-2">
        <div role="tablist" aria-label="Visual learning views" className="flex items-center gap-1 overflow-x-auto flex-nowrap">
          {DIAGRAM_MODES.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-none px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  selected
                    ? 'text-white border-b-2 border-b-[#EF3445] bg-[#241215]/70'
                    : 'text-[#B9B0A8] hover:text-white border-b-2 border-b-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${selected ? 'text-[#EF3445]' : 'text-[#B9B0A8]'}`} />
                <span>{tab.label}</span>
                {tab.id === 'textbook' && professorImages.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#2E1015] text-[#EF3445] font-mono text-[10px]">
                    {professorImages.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'interactive' && (
          <div className="flex items-center gap-1.5 pb-1.5 shrink-0">
            <button
              type="button"
              disabled={regeneratingVisual}
              onClick={() => onRegenerateVisual?.()}
              className="px-2.5 py-1 rounded-lg bg-[#241618] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[11px] text-[#F1E7D8] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 text-[#EF3445] ${regeneratingVisual ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">New Visual</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onBookmarkItem?.({
                  topicId: topic?.topicId,
                  topicTitle: topic?.topicTitle,
                  category: 'diagram',
                  title: visualization.title,
                  content: `${visualization.visualExplanation} Steps: ${visualization.steps.map((s) => s.action).join(' -> ')}`,
                })
              }
              className="p-1.5 rounded-lg bg-[#241618] hover:bg-[#2E1015] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] cursor-pointer"
              aria-label="Save diagram to notebook"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#EF3445]" />
            </button>
          </div>
        )}
      </div>

      {/* =====================================================================
          TAB 1: INTERACTIVE DIAGRAM STUDIO
         ===================================================================== */}
      {activeTab === 'interactive' && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Controls Bar: Playback + Layout Type + Zoom + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStepIdx((p) => (p - 1 + visualization.steps.length) % visualization.steps.length);
                }}
                className="p-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] cursor-pointer"
                aria-label="Previous step"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStepIdx((p) => (p + 1) % visualization.steps.length);
                }}
                className="p-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] cursor-pointer"
                aria-label="Next step"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStepIdx(0);
                  setZoom(1);
                }}
                className="p-1.5 rounded-xl bg-[#1A1113] hover:bg-[#241618] border border-[rgba(210,170,150,0.2)] text-[#F1E7D8] cursor-pointer"
                aria-label="Restart visualization"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono text-[#B9B0A8] px-2">
                Step {activeStepIdx + 1} / {visualization.steps.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Diagram layout type"
                value={layoutStyle}
                onChange={(e) => setLayoutStyle(e.target.value)}
                className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-xl px-2.5 py-1.5 text-[11px] text-[#F1E7D8] cursor-pointer"
              >
                <option value="auto">Auto ({visualization.type})</option>
                <option value="flowchart">Flowchart</option>
                <option value="concept_map">Concept Map</option>
                <option value="architecture">Architecture Layers</option>
                <option value="tree">Hierarchy Tree</option>
              </select>

              <div className="relative">
                <Search className="w-3 h-3 text-[#B9B0A8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={nodeSearch}
                  onChange={(e) => setNodeSearch(e.target.value)}
                  placeholder="Highlight node..."
                  aria-label="Search diagram nodes"
                  className="pl-7 pr-2.5 py-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[11px] text-white placeholder-[#B9B0A8]/60 w-32"
                />
              </div>

              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
                aria-label="Zoom out diagram"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-[#B9B0A8] hover:text-white cursor-pointer"
                aria-label="Zoom in diagram"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Canvas */}
          <figure className="rounded-xl bg-[#0B0708] border border-[rgba(210,170,150,0.16)] p-3 overflow-x-auto">
            <svg
              role="img"
              aria-label={visualization.title}
              viewBox={`0 0 ${width} ${height}`}
              style={{ width: `${Math.round(zoom * 100)}%`, minWidth: '500px', maxHeight: '380px' }}
              className="mx-auto block transition-all duration-200"
            >
              <title>{visualization.title}</title>
              <defs>
                <marker id="sn-arrow" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto">
                  <polygon points="0 0, 9 3.5, 0 7" fill="#EF3445" />
                </marker>
              </defs>

              {/* Connections */}
              {visualization.connections.map((c, idx) => {
                const from = positions[c.from];
                const to = positions[c.to];
                if (!from || !to) return null;
                const x1 = from.x + from.w / 2;
                const y1 = from.y + from.h / 2;
                const x2 = to.x + to.w / 2;
                const y2 = to.y + to.h / 2;
                const isActiveEdge = c.from === activeNodeId || c.to === activeNodeId;
                return (
                  <g key={idx}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isActiveEdge ? '#EF3445' : 'rgba(210,170,150,0.38)'}
                      strokeWidth={isActiveEdge ? 2.6 : 1.6}
                      strokeDasharray={isActiveEdge ? '6 3' : undefined}
                      markerEnd="url(#sn-arrow)"
                    />
                    {c.label && (
                      <text
                        x={(x1 + x2) / 2}
                        y={(y1 + y2) / 2 - 7}
                        textAnchor="middle"
                        fill="#F1E7D8"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {c.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Interactive Nodes */}
              {visualization.nodes.map((node) => {
                const p = positions[node.id];
                if (!p) return null;
                const isActive = node.id === activeNodeId;
                const isSelected = node.id === selectedNodeId;
                const matchesSearch =
                  nodeSearch.trim() &&
                  `${node.label} ${node.role} ${node.description}`.toLowerCase().includes(nodeSearch.toLowerCase());

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={p.x}
                      y={p.y}
                      width={p.w}
                      height={p.h}
                      rx="12"
                      fill={isActive ? '#3B1018' : isSelected ? '#281317' : '#181012'}
                      stroke={matchesSearch ? '#10B981' : isActive ? '#EF3445' : isSelected ? '#F59E0B' : 'rgba(210,170,150,0.32)'}
                      strokeWidth={isActive || matchesSearch ? 2.5 : 1.4}
                    />
                    <text
                      x={p.x + p.w / 2}
                      y={p.y + 26}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {node.label.length > 20 ? `${node.label.slice(0, 18)}…` : node.label}
                    </text>
                    <text
                      x={p.x + p.w / 2}
                      y={p.y + 45}
                      textAnchor="middle"
                      fill={isActive ? '#FCA5A5' : '#B9B0A8'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {node.role?.slice(0, 22) || 'Click to inspect'}
                    </text>
                  </g>
                );
              })}
            </svg>
            <figcaption className="mt-2.5 text-[11px] text-[#B9B0A8] text-center">
              {visualization.visualExplanation} (Click any node to inspect its role.)
            </figcaption>
          </figure>

          {/* Active Step Narrative + Inspected Node Inspector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#1A1113] border-l-4 border-l-[#EF3445] border border-[rgba(210,170,150,0.16)]">
              <div className="font-mono text-[10px] uppercase text-[#EF3445] font-bold">
                Active Execution Step {currentStep?.step || activeStepIdx + 1}
              </div>
              <p className="mt-1 text-[#F1E7D8] leading-relaxed">{currentStep?.action}</p>
            </div>
            {inspectedNode && (
              <div className="p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)]">
                <div className="font-mono text-[10px] uppercase text-amber-400 font-bold flex items-center gap-1.5">
                  <Info className="w-3 h-3" />
                  Component Detail: {inspectedNode.label} ({inspectedNode.role})
                </div>
                <p className="mt-1 text-[#F1E7D8]/90 leading-relaxed">
                  {inspectedNode.description || 'Core functional unit in this system.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: EXAM DRAWING GUIDE
         ===================================================================== */}
      {activeTab === 'exam' && (
        <div className="p-5 space-y-3 text-xs">
          <div className="text-sm font-bold text-white">{examGuide?.title || `Exam Schematic: ${topic?.topicTitle}`}</div>
          <div className="p-3.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)]">
            <strong className="text-[#EF3445]">What to Draw:</strong>{' '}
            <span className="text-[#F1E7D8]">{examGuide?.whatToDraw || 'Draw labeled boxes showing inputs, mechanism, and outputs.'}</span>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-[#B9B0A8]">Mandatory Labels for Full Exam Marks</div>
            <div className="flex flex-wrap gap-1.5">
              {(examGuide?.componentsToLabel || []).map((lbl, i) => (
                <span key={i} className="px-2.5 py-1 rounded-lg bg-[#2E1015] border border-[#C91F32]/50 text-[#F1E7D8] font-mono text-[11px]">
                  {lbl}
                </span>
              ))}
            </div>
          </div>
          {examGuide?.drawingTips && (
            <div className="p-3 rounded-xl bg-[#121A15] border border-emerald-700/35 text-emerald-200">
              <strong>Exam Scoring Tip:</strong> {examGuide.drawingTips}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: TEXTBOOK DIAGRAM INTELLIGENCE (Extracted PDF Figures)
         ===================================================================== */}
      {activeTab === 'textbook' && (
        <div className="p-5 space-y-4 text-xs">
          {professorImages.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.16)] text-center space-y-2">
              <ImageIcon className="w-7 h-7 text-[#B9B0A8] mx-auto" />
              <div className="font-semibold text-white">No Embedded Figures Found on Pages [{(topic?.sourcePages || [1]).join(', ')}]</div>
              <p className="text-[#B9B0A8] max-w-md mx-auto">
                SmartQ never invents unseen textbook figures. Use the Interactive Diagram tab or Exam Drawing Guide above, or upload a figure in the AI Teacher panel to ask questions about it.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {professorImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {professorImages.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setSelectedImgIdx(i);
                        setDiagramAnalysis(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-mono cursor-pointer border ${
                        selectedImgIdx === i
                          ? 'bg-[#2E1015] border-[#EF3445] text-white'
                          : 'bg-[#1A1113] border-[rgba(210,170,150,0.18)] text-[#B9B0A8]'
                      }`}
                    >
                      Figure {i + 1} (p.{img.pageNumber || 1})
                    </button>
                  ))}
                </div>
              )}

              <figure className="rounded-xl bg-white/95 p-3 border border-[rgba(210,170,150,0.2)] text-center">
                <img
                  src={professorImages[selectedImgIdx].dataUrl}
                  alt={professorImages[selectedImgIdx].caption || `Textbook figure from page ${professorImages[selectedImgIdx].pageNumber || 1} for ${topic?.topicTitle}`}
                  className="max-h-72 mx-auto object-contain rounded"
                />
                <figcaption className="mt-2 text-[11px] text-zinc-700 font-mono">
                  Extracted from PDF Page {professorImages[selectedImgIdx].pageNumber || 1}
                  {professorImages[selectedImgIdx].caption ? ` · ${professorImages[selectedImgIdx].caption}` : ''}
                </figcaption>
              </figure>

              {/* Textbook Diagram Intelligence Controls */}
              <div className="flex flex-wrap gap-2">
                {[
                  { mode: 'explain', label: 'Explain Diagram' },
                  { mode: 'simplify', label: 'Simplify Diagram' },
                  { mode: 'components', label: 'Understand Components' },
                  { mode: 'animate', label: 'Animate Process Steps' },
                ].map((btn) => (
                  <button
                    key={btn.mode}
                    type="button"
                    disabled={analyzingDiagram}
                    onClick={() => handleAnalyzeTextbookDiagram(btn.mode)}
                    className="px-3 py-1.5 rounded-xl bg-[#241618] hover:bg-[#2E1015] border border-[rgba(239,52,69,0.5)] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className={`w-3 h-3 text-[#EF3445] ${analyzingDiagram ? 'animate-spin' : ''}`} />
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>

              {diagramAnalysis && (
                <div className="p-4 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] space-y-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase text-[#EF3445] font-bold">What It Represents</div>
                    <p className="mt-1 text-[#F1E7D8] leading-relaxed">{diagramAnalysis.represents}</p>
                  </div>

                  {diagramAnalysis.components?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-mono uppercase text-amber-400 font-bold">
                        Click a Component to Inspect
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {diagramAnalysis.components.map((comp, cIdx) => (
                          <button
                            key={cIdx}
                            type="button"
                            onClick={() => setActiveComponentIdx(cIdx)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border ${
                              activeComponentIdx === cIdx
                                ? 'bg-[#2E1015] border-[#EF3445] text-white'
                                : 'bg-[#140D0E] border-[rgba(210,170,150,0.2)] text-[#B9B0A8]'
                            }`}
                          >
                            {comp.name}
                          </button>
                        ))}
                      </div>
                      {diagramAnalysis.components[activeComponentIdx] && (
                        <div className="p-2.5 rounded-lg bg-[#140D0E] border border-[rgba(210,170,150,0.16)] text-[#F1E7D8]">
                          <strong>{diagramAnalysis.components[activeComponentIdx].name}:</strong>{' '}
                          {diagramAnalysis.components[activeComponentIdx].role}
                        </div>
                      )}
                    </div>
                  )}

                  {diagramAnalysis.arrowsAndRelationships && (
                    <div>
                      <strong className="text-white">Arrows & Relationships:</strong>{' '}
                      <span className="text-[#F1E7D8]/90">{diagramAnalysis.arrowsAndRelationships}</span>
                    </div>
                  )}

                  {diagramAnalysis.simplifiedSteps?.length > 0 && (
                    <ol className="list-decimal list-inside space-y-1 text-[#F1E7D8]/90">
                      {diagramAnalysis.simplifiedSteps.map((st, idx) => <li key={idx}>{st}</li>)}
                    </ol>
                  )}

                  {diagramAnalysis.uncertaintyNotice && (
                    <div className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-700/40 text-amber-200 flex items-start gap-2 text-[11px]">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{diagramAnalysis.uncertaintyNotice}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4: INTERACTIVE CHAPTER KNOWLEDGE GRAPH
         ===================================================================== */}
      {activeTab === 'graph' && (
        <div className="p-4 sm:p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter knowledge graph by module"
                value={graphModuleFilter}
                onChange={(e) => setGraphModuleFilter(e.target.value)}
                className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-xl px-2.5 py-1.5 text-[11px] text-white cursor-pointer"
              >
                <option value="all">All Modules</option>
                {graphView.modules.map((m) => (
                  <option key={m} value={m}>Module {m}</option>
                ))}
              </select>
              <input
                type="text"
                value={graphSearch}
                onChange={(e) => setGraphSearch(e.target.value)}
                placeholder="Filter concepts..."
                aria-label="Filter knowledge graph concepts"
                className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-xl px-3 py-1.5 text-[11px] text-white placeholder-[#B9B0A8]/60"
              />
            </div>

            <div className="flex items-center gap-3 text-[10px] font-mono text-[#B9B0A8]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Mastered (80%+)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Learning</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Weak (&lt;60%)</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B0708] border border-[rgba(210,170,150,0.16)] p-3 overflow-x-auto">
            <svg
              role="img"
              aria-label="Interactive Chapter Knowledge Graph"
              viewBox={`0 0 ${graphView.w} ${graphView.h}`}
              className="w-full min-w-[540px] max-h-[380px] mx-auto block"
            >
              <title>Chapter Concept Knowledge Graph</title>
              {graphView.edges.map((e, i) => {
                const a = graphView.positions[e.from];
                const b = graphView.positions[e.to];
                if (!a || !b) return null;
                return (
                  <g key={i}>
                    <line
                      x1={a.x + a.w / 2}
                      y1={a.y + a.h / 2}
                      x2={b.x + b.w / 2}
                      y2={b.y + b.h / 2}
                      stroke="rgba(210,170,150,0.28)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={(a.x + a.w / 2 + b.x + b.w / 2) / 2}
                      y={(a.y + a.h / 2 + b.y + b.h / 2) / 2 - 4}
                      textAnchor="middle"
                      fill="#B9B0A8"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {e.relation}
                    </text>
                  </g>
                );
              })}

              {graphView.nodes.map((n) => {
                const p = graphView.positions[n.id];
                if (!p) return null;
                const m = masteryMap[n.id];
                const score = m ? m.score : null;
                const borderColor =
                  n.type === 'module'
                    ? '#EF3445'
                    : score === null
                    ? 'rgba(210,170,150,0.35)'
                    : score >= 80
                    ? '#10B981'
                    : score >= 60
                    ? '#F59E0B'
                    : '#EF4444';

                return (
                  <g
                    key={n.id}
                    onClick={() => {
                      setSelectedGraphNode(n);
                      if (n.type === 'topic') onSelectTopicId?.(n.id);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={p.x}
                      y={p.y}
                      width={p.w}
                      height={p.h}
                      rx="10"
                      fill={n.id === topic?.topicId ? '#3B1018' : n.type === 'module' ? '#241014' : '#171011'}
                      stroke={borderColor}
                      strokeWidth={n.id === topic?.topicId ? 2.5 : 1.5}
                    />
                    <text x={p.x + p.w / 2} y={p.y + 23} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="600">
                      {n.label}
                    </text>
                    <text x={p.x + p.w / 2} y={p.y + 40} textAnchor="middle" fill="#B9B0A8" fontSize="9.5" fontFamily="monospace">
                      {n.type === 'module'
                        ? 'Chapter Root'
                        : score !== null
                        ? `Mastery: ${score}%`
                        : `M${n.moduleNumber} · p.${n.sourcePages?.[0] || 1}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {selectedGraphNode && (
            <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.18)] flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-white">{selectedGraphNode.fullLabel || selectedGraphNode.label}</div>
                <div className="text-[11px] text-[#B9B0A8]">
                  Module {selectedGraphNode.moduleNumber}
                  {selectedGraphNode.technicalTerms?.length ? ` · Terms: ${selectedGraphNode.technicalTerms.join(', ')}` : ''}
                </div>
              </div>
              {selectedGraphNode.type === 'topic' && (
                <button
                  type="button"
                  onClick={() => onSelectTopicId?.(selectedGraphNode.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#C91F32] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Open Topic
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
