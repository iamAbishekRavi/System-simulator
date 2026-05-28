import { useState, useRef, useEffect } from 'react';
import { 
  Activity, Shield, Server, Zap, Database, Layers, 
  HelpCircle, Sparkles, Play, Pause
} from 'lucide-react';

export default function Canvas({
  nodes,
  connections,
  packets,
  selectedNodeId,
  setSelectedNodeId,
  setNodes,
  addConnection,
  isPlaying,
  setIsPlaying
}) {
  const canvasRef = useRef(null);
  
  // Dragging states
  const [draggedNodeId, setDraggedNodeId] = useState(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  // Connecting states (drawing new arrow line)
  const [connectingSourceId, setConnectingSourceId] = useState(null);
  const [tempMousePos, setTempMousePos] = useState({ x: 0, y: 0 });

  // Width and Height of Node Cards for center-point calculations
  const NODE_WIDTH = 150;
  const NODE_HEIGHT = 70;

  // Track global mouse moves for dragging and drawing lines
  useEffect(() => {
    const handlePointerMove = (e) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (draggedNodeId) {
        // Dragging a node card
        setNodes(prev => prev.map(n => {
          if (n.id === draggedNodeId) {
            // Keep nodes within canvas bounds
            const newX = Math.max(10, Math.min(rect.width - NODE_WIDTH - 10, x - dragOffsetRef.current.x));
            const newY = Math.max(10, Math.min(rect.height - NODE_HEIGHT - 10, y - dragOffsetRef.current.y));
            return { ...n, x: Math.round(newX), y: Math.round(newY) };
          }
          return n;
        }));
      }

      if (connectingSourceId) {
        // Drawing temporary connection arrow
        setTempMousePos({ x, y });
      }
    };

    const handlePointerUp = () => {
      setDraggedNodeId(null);
      if (connectingSourceId) {
        // Cancel line draw if mouse is released not over another node
        setConnectingSourceId(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [draggedNodeId, connectingSourceId, setNodes]);

  // Pointer Down triggers dragging
  const handleNodePointerDown = (e, node) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setDraggedNodeId(node.id);

    // Calculate pointer offset relative to node top-left corner
    const rect = e.currentTarget.getBoundingClientRect();
    dragOffsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  // Node plug click triggers connecting line mode
  const handleStartConnection = (e, sourceNodeId) => {
    e.stopPropagation();
    if (!canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setConnectingSourceId(sourceNodeId);
    setTempMousePos({ x, y });
  };

  // Node hover drop establishes a connection
  const handleEndConnection = (e, targetNodeId) => {
    e.stopPropagation();
    if (connectingSourceId && connectingSourceId !== targetNodeId) {
      addConnection(connectingSourceId, targetNodeId);
    }
    setConnectingSourceId(null);
  };

  // Center coordinates of any node
  const getNodeCenter = (node) => {
    if (!node) return { x: 0, y: 0 };
    return {
      x: node.x + NODE_WIDTH / 2,
      y: node.y + NODE_HEIGHT / 2
    };
  };

  // Calculate Bezier Curve coordinate for connection line
  const makeBezierCurve = (fromCenter, toCenter) => {
    const dx = toCenter.x - fromCenter.x;
    // Control points pull line into an elegant S-curve path
    const controlOffset = Math.min(200, Math.abs(dx) * 0.5);
    const cp1x = fromCenter.x + controlOffset;
    const cp1y = fromCenter.y;
    const cp2x = toCenter.x - controlOffset;
    const cp2y = toCenter.y;
    
    return `M ${fromCenter.x} ${fromCenter.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${toCenter.x} ${toCenter.y}`;
  };

  // Calculate coordinates along Bezier Curve for packet interpolation
  const getPointOnBezier = (fromCenter, toCenter, t) => {
    const dx = toCenter.x - fromCenter.x;
    const controlOffset = Math.min(200, Math.abs(dx) * 0.5);
    const cp1 = { x: fromCenter.x + controlOffset, y: fromCenter.y };
    const cp2 = { x: toCenter.x - controlOffset, y: toCenter.y };

    // Cubic Bezier interpolation formula
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    const t2 = t * t;
    const t3 = t2 * t;

    return {
      x: mt3 * fromCenter.x + 3 * mt2 * t * cp1.x + 3 * mt * t2 * cp2.x + t3 * toCenter.x,
      y: mt3 * fromCenter.y + 3 * mt2 * t * cp1.y + 3 * mt * t2 * cp2.y + t3 * toCenter.y
    };
  };

  const getNodeIcon = (type) => {
    const size = 15;
    switch (type) {
      case 'client': return <Activity size={size} className="text-zinc-400" />;
      case 'gateway': return <Shield size={size} className="text-zinc-400" />;
      case 'load_balancer': return <Layers size={size} className="text-zinc-400" />;
      case 'service': return <Server size={size} className="text-zinc-400" />;
      case 'cache': return <Zap size={size} className="text-zinc-400" />;
      case 'database': return <Database size={size} className="text-zinc-400" />;
      default: return <HelpCircle size={size} className="text-zinc-400" />;
    }
  };

  const getPacketColor = (packet) => {
    if (packet.direction === 'backward') {
      if (packet.status === 'success') return '#22c55e'; // Green (success responses)
      if (packet.status === 'rate_limited') return '#f59e0b'; // Amber (Too Many Requests)
      return '#ef4444'; // Red (failures)
    }
    
    // Forward-going requests
    if (packet.status === 'queued') return '#38bdf8'; // Blue
    if (packet.status === 'processing') return '#a1a1aa'; // Zinc
    return '#71717a'; // Zinc for pending
  };

  return (
    <div className="relative flex-1 bg-zinc-950 rounded-md overflow-hidden border border-zinc-800 shadow-sm select-none h-[480px]">
      {/* Topology Canvas Board */}
      <div 
        ref={canvasRef}
        className="absolute inset-0 canvas-grid"
        onClick={() => setSelectedNodeId(null)}
      >
        {/* SVG Drawing Canvas for connection lines and traveling packets */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
          <defs>
            {/* Simple arrow defs to cap connections */}
            <marker id="arrow" viewBox="0 0 10 10" refX="18" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#3f3f46" />
            </marker>
            <marker id="arrow-selected" viewBox="0 0 10 10" refX="18" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#fafafa" />
            </marker>
          </defs>

          {/* Draw established connection arrows */}
          {connections.map(conn => {
            const fromNode = nodes.find(n => n.id === conn.from);
            const toNode = nodes.find(n => n.id === conn.to);
            if (!fromNode || !toNode) return null;

            const fromCenter = getNodeCenter(fromNode);
            const toCenter = getNodeCenter(toNode);
            const curvePath = makeBezierCurve(fromCenter, toCenter);

            const isSelected = selectedNodeId === fromNode.id || selectedNodeId === toNode.id;

            return (
              <g key={conn.id}>
                <path
                  d={curvePath}
                  fill="none"
                  stroke={isSelected ? '#fafafa' : '#3f3f46'}
                  strokeWidth={isSelected ? '2' : '1.5'}
                  markerEnd={isSelected ? 'url(#arrow-selected)' : 'url(#arrow)'}
                  className="transition-colors duration-150"
                />
                {/* Visual animated request stream indicator if simulation is running */}
                {isPlaying && (
                  <path
                    d={curvePath}
                    fill="none"
                    stroke={isSelected ? 'rgba(250, 250, 250, 0.14)' : 'rgba(113, 113, 122, 0.1)'}
                    strokeWidth="4"
                    className="dash-flow"
                  />
                )}
              </g>
            );
          })}

          {/* Draw temporary drag-connecting line */}
          {connectingSourceId && (() => {
            const sourceNode = nodes.find(n => n.id === connectingSourceId);
            if (!sourceNode) return null;
            const sourceCenter = getNodeCenter(sourceNode);
            const curvePath = makeBezierCurve(sourceCenter, tempMousePos);
            return (
              <path
                d={curvePath}
                fill="none"
                stroke="#e4e4e7"
                strokeWidth="2"
                strokeDasharray="4,4"
              />
            );
          })()}

          {/* Draw animated traveling requests (packets) */}
          {packets.map(packet => {
            const sourceNode = nodes.find(n => n.id === packet.sourceId);
            const targetNode = nodes.find(n => n.id === packet.targetId);
            if (!sourceNode || !targetNode) return null;

            const sourceCenter = getNodeCenter(sourceNode);
            const targetCenter = getNodeCenter(targetNode);
            
            // Calculate actual placement along the bezier curve
            const position = getPointOnBezier(sourceCenter, targetCenter, packet.progress);

            return (
              <circle
                key={packet.id}
                cx={position.x}
                cy={position.y}
                r={packet.direction === 'backward' ? '4.5' : '4'}
                fill={getPacketColor(packet)}
                className="transition-all duration-75"
              />
            );
          })}
        </svg>

        {/* Render Node Cards */}
        {nodes.map(node => {
          const isSelected = selectedNodeId === node.id;
          
          // Compute glows based on active health configurations
          let glowClass = 'border-zinc-800 bg-zinc-900/95';
          if (isSelected) {
            glowClass = 'border-zinc-400 bg-zinc-900 ring-1 ring-zinc-400/20';
          } else if (node.config?.outage) {
            glowClass = 'border-red-500/60 bg-zinc-900';
          } else if (node.metrics?.cbState === 'OPEN') {
            glowClass = 'border-red-500/50 bg-zinc-900';
          } else if (node.metrics?.cbState === 'HALF_OPEN') {
            glowClass = 'border-amber-500/50 bg-zinc-900';
          } else if (node.metrics?.size > (node.config?.capacity * 0.8)) {
            glowClass = 'border-amber-500/40 bg-zinc-900';
          }

          return (
            <div
              key={node.id}
              className={`absolute flex flex-col justify-between p-2.5 rounded-md border shadow-sm transition-colors duration-150 cursor-grab active:cursor-grabbing z-20 hover:border-zinc-600 ${glowClass}`}
              style={{
                left: node.x,
                top: node.y,
                width: NODE_WIDTH,
                height: NODE_HEIGHT
              }}
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onPointerUp={(e) => handleEndConnection(e, node.id)}
            >
              {/* Card Title Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5 min-w-0">
                  {getNodeIcon(node.type)}
                  <span className="text-[11px] font-medium text-zinc-200 truncate pr-1">{node.name}</span>
                </div>
                {/* Tiny type indicator */}
                <span className="text-[8px] font-mono font-medium text-zinc-500 uppercase px-1 py-0.2 bg-zinc-950 border border-zinc-800 rounded-sm shrink-0">
                  {node.type === 'load_balancer' ? 'LB' : node.type}
                </span>
              </div>

              {/* Dynamic Live Metric Readout inside the Card */}
              <div className="font-mono text-[9px] text-zinc-500 border-t border-zinc-800 pt-1.5 flex justify-between items-center mt-1">
                {node.type === 'client' && (
                  <>
                    <span>Traffic Rate:</span>
                    <span className="text-zinc-200 font-semibold">{node.config.rps} RPS</span>
                  </>
                )}
                {node.type === 'gateway' && (
                  <>
                    <span>Rate Limit:</span>
                    <span className="text-zinc-200 font-semibold">{node.config.rateLimit} req/s</span>
                  </>
                )}
                {node.type === 'load_balancer' && (
                  <>
                    <span>Algo:</span>
                    <span className="text-zinc-200 font-semibold truncate max-w-[80px]">{node.config.algorithm?.replace('_', ' ')}</span>
                  </>
                )}
                {node.type === 'service' && (
                  <>
                    <span>State CB:</span>
                    <span className={`font-bold ${
                      node.metrics?.cbState === 'CLOSED' ? 'text-emerald-400' :
                      node.metrics?.cbState === 'OPEN' ? 'text-red-400' : 'text-amber-400'
                    }`}>{node.metrics?.cbState || 'CLOSED'}</span>
                  </>
                )}
                {node.type === 'cache' && (
                  <>
                    <span>Hit Rate:</span>
                    <span className="text-zinc-200 font-semibold">{node.config.hitRate}%</span>
                  </>
                )}
                {node.type === 'database' && (
                  <>
                    <span>Service:</span>
                    <span className={`font-semibold ${node.config.outage ? 'text-red-400' : 'text-emerald-400'}`}>
                      {node.config.outage ? 'CRASHED' : 'ONLINE'}
                    </span>
                  </>
                )}
                {node.type === 'queue' && (
                  <>
                    <span>Buffer backlog:</span>
                    <span className={`font-semibold ${node.metrics?.size > (node.config.capacity * 0.8) ? 'text-red-400' : 'text-zinc-200'}`}>
                      {node.metrics?.size || 0} items
                    </span>
                  </>
                )}
              </div>

              {/* SVG Connector Plug Handles (Right-side outports) */}
              {node.type !== 'database' && (
                <button
                  onPointerDown={(e) => handleStartConnection(e, node.id)}
                  title="Drag arrow to connect downstream"
                  className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-zinc-800 hover:bg-zinc-200 border border-zinc-600 hover:border-zinc-100 z-30 flex items-center justify-center cursor-crosshair transition-colors"
                >
                  <div className="w-1 h-1 rounded-full bg-zinc-400" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Canvas Play/Pause Overlay Controls */}
      <div className="absolute top-4 left-4 z-30 bg-zinc-900/95 border border-zinc-800 rounded-md p-1.5 shadow-sm flex items-center space-x-1">
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className={`p-1.5 rounded-sm transition-colors flex items-center justify-center ${
            isPlaying 
              ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300' 
              : 'bg-zinc-100 text-zinc-950'
          }`}
          title={isPlaying ? 'Pause simulation' : 'Start simulation'}
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <span className="text-[10px] font-mono text-zinc-500 font-medium px-2 uppercase select-none">
          {isPlaying ? 'Simulation streaming live' : 'Simulation paused'}
        </span>
      </div>

      {/* Floating Instructions Banner */}
      {connections.length === 0 && (
        <div className="absolute bottom-4 left-4 right-4 z-30 bg-zinc-900/95 border border-zinc-800 text-zinc-300 p-2 px-3 rounded-md flex items-center justify-between text-xs shadow-sm">
          <div className="flex items-center space-x-2">
            <Sparkles size={14} className="text-zinc-500 shrink-0" />
            <p>
              Your canvas is blank! Select a <strong>Preset template</strong> above or <strong>add nodes</strong> on the sidebar, then drag lines from connector handles to design your system.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
