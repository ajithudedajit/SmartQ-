/**
 * NotesSvgDiagram.jsx — Locally Generated Responsive SVG Diagram
 *
 * Renders structured diagrams (flowcharts, processes, architectures, classifications)
 * with zero external dependencies, web requests, or search APIs.
 */

import { useMemo } from 'react';
import { Network } from 'lucide-react';

export default function NotesSvgDiagram({ diagram }) {
  const { title = 'Conceptual Diagram', type = 'flowchart' } = diagram || {};
  const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];

  const { layout, renderedLinks } = useMemo(() => {
    const rawNodes = Array.isArray(diagram?.nodes) ? diagram.nodes : [];
    const connections = Array.isArray(diagram?.connections) ? diagram.connections : [];
    const nodeCount = rawNodes.length;

    if (nodeCount === 0) {
      return {
        layout: { width: 500, height: 100, positions: {} },
        renderedLinks: [],
      };
    }

    const diagType = diagram?.type || 'flowchart';
    const isLinear = diagType === 'process' || diagType === 'flowchart' || nodeCount <= 4;
    const nodeWidth = 150;
    const nodeHeight = 65;
    const paddingX = 40;
    const paddingY = 40;

    const positions = {};
    let totalWidth;
    let totalHeight;

    if (isLinear && nodeCount <= 5) {
      totalWidth = paddingX * 2 + nodeCount * nodeWidth + (nodeCount - 1) * 60;
      totalHeight = paddingY * 2 + nodeHeight;

      rawNodes.forEach((node, idx) => {
        const x = paddingX + idx * (nodeWidth + 60);
        const y = paddingY;
        positions[node.id] = { x, y, width: nodeWidth, height: nodeHeight };
      });
    } else {
      const cols = nodeCount > 4 ? 3 : 2;
      const rows = Math.ceil(nodeCount / cols);
      const gapX = 60;
      const gapY = 55;

      totalWidth = paddingX * 2 + cols * nodeWidth + (cols - 1) * gapX;
      totalHeight = paddingY * 2 + rows * nodeHeight + (rows - 1) * gapY;

      rawNodes.forEach((node, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = paddingX + col * (nodeWidth + gapX);
        const y = paddingY + row * (nodeHeight + gapY);
        positions[node.id] = { x, y, width: nodeWidth, height: nodeHeight };
      });
    }

    const computedLayout = {
      width: Math.max(totalWidth, 540),
      height: totalHeight,
      positions,
    };

    let links = [];
    if (connections.length > 0) {
      links = connections.map((conn, idx) => {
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
        };
      }).filter(Boolean);
    } else {
      for (let i = 0; i < rawNodes.length - 1; i++) {
        const fromPos = positions[rawNodes[i].id];
        const toPos = positions[rawNodes[i + 1].id];
        if (fromPos && toPos) {
          links.push({
            id: `seq-${i}`,
            x1: fromPos.x + fromPos.width,
            y1: fromPos.y + fromPos.height / 2,
            x2: toPos.x,
            y2: toPos.y + toPos.height / 2,
            label: '',
          });
        }
      }
    }

    return {
      layout: computedLayout,
      renderedLinks: links,
    };
  }, [diagram]);

  if (nodes.length === 0) {
    return null;
  }

  return (
    <div className="sq-card p-4 sm:p-5 bg-[#06110C] border border-[#14281f] space-y-3 select-none my-4">
      {/* Diagram Title Banner */}
      <div className="flex items-center justify-between pb-2 border-b border-[#1f382a]">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-[#A31C1B]" />
          <h4 className="text-xs font-bold text-white font-sans tracking-wide">
            {title}
          </h4>
        </div>
        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#171717] border border-[#292929] text-[#A1A1AA]">
          {type} diagram
        </span>
      </div>

      {/* SVG Container */}
      <div className="w-full overflow-x-auto py-2">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full min-w-[450px] max-h-[320px] mx-auto block"
          style={{ overflow: 'visible' }}
        >
          <defs>
            <marker
              id="arrowhead-red"
              markerWidth="8"
              markerHeight="6"
              refX="7"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 8 3, 0 6" fill="#A31C1B" />
            </marker>
            <linearGradient id="nodeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1a1a1a" />
              <stop offset="100%" stopColor="#121212" />
            </linearGradient>
          </defs>

          {/* Connection Lines & Arrows */}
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
                  stroke="#A31C1B"
                  strokeWidth="1.75"
                  strokeDasharray="4 2"
                  markerEnd="url(#arrowhead-red)"
                />
                {link.label && (
                  <text
                    x={midX}
                    y={midY - 6}
                    fill="#A1A1AA"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                    className="bg-[#06110C]"
                  >
                    {link.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Diagram Nodes */}
          {nodes.map((node, idx) => {
            const pos = layout.positions[node.id] || { x: 0, y: 0, width: 140, height: 60 };
            return (
              <g key={node.id} transform={`translate(${pos.x}, ${pos.y})`}>
                {/* Node Box */}
                <rect
                  width={pos.width}
                  height={pos.height}
                  rx="6"
                  fill="url(#nodeGrad)"
                  stroke="#292929"
                  strokeWidth="1.2"
                  className="filter drop-shadow-sm"
                />

                {/* Left Accent Bar */}
                <rect
                  x="0"
                  y="0"
                  width="4"
                  height={pos.height}
                  rx="2"
                  fill="#A31C1B"
                />

                {/* Index Monospace Badge */}
                <text
                  x="12"
                  y="16"
                  fill="#71717A"
                  fontSize="8"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  #{idx + 1}
                </text>

                {/* Node Label */}
                <text
                  x="12"
                  y="32"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontFamily="sans-serif"
                  fontWeight="bold"
                >
                  {node.label.length > 20 ? `${node.label.slice(0, 18)}...` : node.label}
                </text>

                {/* Node Description */}
                {node.description && (
                  <text
                    x="12"
                    y="47"
                    fill="#A1A1AA"
                    fontSize="9"
                    fontFamily="sans-serif"
                  >
                    {node.description.length > 24
                      ? `${node.description.slice(0, 22)}...`
                      : node.description}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="text-[10px] text-zinc-500 font-mono text-center pt-1 border-t border-[#14281f]/60">
        Locally generated vector diagram · Derived from syllabus notes
      </div>
    </div>
  );
}
