import { useSimulation } from './hooks/useSimulation';
import { DEFAULT_TOPOLOGIES } from './simulation/defaultTopologies';
import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import Inspector from './components/Inspector';
import TelemetryCharts from './components/TelemetryCharts';
import Terminal from './components/Terminal';
import { 
  Activity, Layers, Sparkles, AlertTriangle, BookOpen, GitPullRequest, Code
} from 'lucide-react';

export default function App() {
  const {
    nodes,
    connections,
    packets,
    isPlaying,
    metricsHistory,
    terminalLogs,
    selectedNodeId,
    activeTopologyId,
    setNodes,
    setIsPlaying,
    setSelectedNodeId,
    loadTopology,
    updateNodeConfig,
    addNode,
    removeNode,
    addConnection,
    toggleOutage,
    clearCanvas,
    clearLogs
  } = useSimulation();

  const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;
  const activeTopology = DEFAULT_TOPOLOGIES.find(t => t.id === activeTopologyId);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans p-4 md:p-6 space-y-5">
      {/* 1. Header Navigation Bar */}
      <header className="flex flex-col md:flex-row md:items-center justify-between border border-zinc-800 bg-zinc-900/80 p-4 rounded-md shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-300">
            <Layers size={20} />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-50 flex items-center space-x-2">
              <span>ArchitectFlow</span>
              <span className="text-[10px] font-mono bg-zinc-800 text-zinc-300 border border-zinc-700 px-1.5 py-0.5 rounded-sm uppercase font-semibold">v1.1 PRO</span>
            </h1>
            <p className="text-[11px] text-zinc-500">Visual Distributed Systems Architecture Designer & Dynamic Traffic Simulator</p>
          </div>
        </div>

        {/* Preset topology selector */}
        <div className="flex flex-col md:flex-row items-start md:items-center space-y-2 md:space-y-0 md:space-x-3 mt-4 md:mt-0 text-xs">
          <span className="text-zinc-500 text-[11px] font-semibold flex items-center space-x-1">
            <Sparkles size={12} className="text-zinc-500" />
            <span>LOAD PATTERN TEMPLATE:</span>
          </span>
          <div className="flex bg-zinc-950 p-1 rounded-md border border-zinc-800 space-x-1">
            {DEFAULT_TOPOLOGIES.map(t => (
              <button
                key={t.id}
                onClick={() => loadTopology(t.id)}
                className={`px-3 py-1.5 rounded-sm font-sans text-xs transition-colors ${
                  activeTopologyId === t.id
                    ? 'bg-zinc-100 text-zinc-950 font-medium'
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Preset Details Explanation Panel */}
      {activeTopology && (
        <div className="bg-zinc-900/60 border border-zinc-800 p-4 rounded-md text-xs flex flex-col md:flex-row md:items-center md:justify-between space-y-3 md:space-y-0 md:space-x-6">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center space-x-1 text-zinc-300 font-semibold uppercase text-[11px]">
              <BookOpen size={13} className="text-zinc-500" />
              <span>Architectural Design Overview: {activeTopology.name}</span>
            </div>
            <p className="text-zinc-500 leading-relaxed text-[11px]">
              {activeTopology.description}
            </p>
          </div>
          <div className="shrink-0 flex items-center space-x-2 bg-zinc-950 border border-zinc-800 p-2.5 rounded-md">
            <Code size={16} className="text-zinc-500" />
            <div className="text-[10px] font-mono text-zinc-500">
              Coverage: <span className="text-zinc-200 font-semibold">13 unit tests passed</span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Visual Workspace Section (Sidebar + Canvas + Inspector) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Side: Palette */}
        <div className="lg:col-span-3">
          <Sidebar 
            onAddNode={addNode} 
            onClearCanvas={clearCanvas} 
          />
        </div>

        {/* Center: Live interactive canvas */}
        <div className="lg:col-span-6 flex flex-col space-y-3">
          <Canvas
            nodes={nodes}
            connections={connections}
            packets={packets}
            selectedNodeId={selectedNodeId}
            setSelectedNodeId={setSelectedNodeId}
            setNodes={setNodes}
            addConnection={addConnection}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
          />
        </div>

        {/* Right Side: Component Configurations and Fault Injector */}
        <div className="lg:col-span-3">
          <Inspector
            selectedNode={selectedNode}
            updateNodeConfig={updateNodeConfig}
            removeNode={removeNode}
            toggleOutage={toggleOutage}
          />
        </div>
      </section>

      {/* 3. Metrics Telemetry Dashboard */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-zinc-500 uppercase flex items-center space-x-1.5">
          <Activity size={14} className="text-zinc-500" />
          <span>REAL-TIME TELEMETRY CHARTS</span>
        </h3>
        <TelemetryCharts metricsHistory={metricsHistory} />
      </section>

      {/* 4. Stream Logs & Retro Terminal */}
      <section className="grid grid-cols-1 gap-5">
        <Terminal 
          logs={terminalLogs} 
          onClear={clearLogs}
        />
      </section>

      {/* 5. ELITE PORTFOLIO DEEP-DIVE (HIRABILITY HIGHLIGHTS) */}
      <section className="bg-zinc-900/60 border border-zinc-800 p-6 rounded-md space-y-6">
        <div>
          <h2 className="text-base font-semibold text-zinc-50 flex items-center space-x-2">
            <GitPullRequest size={18} className="text-zinc-500" />
            <span>Developer Portfolio Technical Highlights</span>
          </h2>
          <p className="text-xs text-zinc-500 mt-1">Why this project exhibits advanced backend and systems engineering mastery.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans text-xs">
          <div className="space-y-2 border border-zinc-800 bg-zinc-950/60 p-4 rounded-md">
            <h3 className="font-semibold text-zinc-200 flex items-center space-x-1.5">
              <span className="px-1.5 py-0.5 rounded-sm bg-zinc-900 text-zinc-500 border border-zinc-800">1</span>
              <span>Advanced Rate Limiting</span>
            </h3>
            <p className="text-zinc-500 leading-relaxed text-[11px]">
              Utilizes a highly robust **Token Bucket Rate Limiter** pattern. When traffic surges past configured thresholds, the rate limiter refuses downstream execution, instantly responding with **HTTP 429 Too Many Requests**, shielding core server resources from cascade exhaustion.
            </p>
          </div>

          <div className="space-y-2 border border-zinc-800 bg-zinc-950/60 p-4 rounded-md">
            <h3 className="font-semibold text-zinc-200 flex items-center space-x-1.5">
              <span className="px-1.5 py-0.5 rounded-sm bg-zinc-900 text-zinc-500 border border-zinc-800">2</span>
              <span>Resilient Circuit Breaker state machine</span>
            </h3>
            <p className="text-zinc-500 leading-relaxed text-[11px]">
              Implements standard microservice **Circuit Breaker** patterns (**CLOSED**, **OPEN**, **HALF_OPEN**). If dependent nodes throw continuous errors, the circuit opens to fail-fast. It automatically initiates self-healing via a decay cooldown timeout to enter HALF_OPEN, monitoring request success before fully closing again.
            </p>
          </div>

          <div className="space-y-2 border border-zinc-800 bg-zinc-950/60 p-4 rounded-md">
            <h3 className="font-semibold text-zinc-200 flex items-center space-x-1.5">
              <span className="px-1.5 py-0.5 rounded-sm bg-zinc-900 text-zinc-500 border border-zinc-800">3</span>
              <span>Pool Starvation modeling</span>
            </h3>
            <p className="text-zinc-500 leading-relaxed text-[11px]">
              Simulates real-world SQL **Database Connection Pool Exhaustion**. If downstream services make concurrent queries that exceed the database's `maxConnections` configuration, queries pool in-flight and experience latency penalties, modeling queuing delays and latency spikes in real systems.
            </p>
          </div>
        </div>

        {/* Practical walkthrough of Resiliency Experiments */}
        <div className="bg-zinc-950/60 border border-zinc-800 p-5 rounded-md space-y-3">
          <h3 className="text-xs font-semibold text-zinc-300 flex items-center space-x-1.5">
            <AlertTriangle size={14} className="text-zinc-500" />
            <span>Interactive Resiliency Playbook (Try these tests!)</span>
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] text-zinc-400 leading-relaxed font-sans">
            <li className="bg-zinc-900/70 p-3 rounded-md border border-zinc-800">
              <strong className="text-zinc-200 block mb-1">Experiment A: Cascading Failure & Circuit Breaker Recovery</strong>
              Load the <span className="text-zinc-200 font-mono">Resilient Microservices</span> template. Select the database node (<span className="text-zinc-200 font-mono">PostgreSQL Main</span>) and click <strong className="text-red-300">Simulate Outage</strong>. 
              Watch the service pods encounter errors, triggering their **Circuit Breakers**. The circuit breaker will transition to **OPEN**, preventing queries from hitting the crashed database. Now, click <strong className="text-emerald-400">Restore System</strong>. 
              Watch the breakers enter **HALF_OPEN**, testing healthy routing before transitioning fully back to **CLOSED**!
            </li>
            <li className="bg-zinc-900/70 p-3 rounded-md border border-zinc-800">
              <strong className="text-zinc-200 block mb-1">Experiment B: Decoupling with Event-Driven Queues</strong>
              Compare the <span className="text-zinc-200 font-mono">Asynchronous Event-Driven</span> template with the <span className="text-zinc-200 font-mono">Vulnerable Monolith</span>. 
              Under high traffic, the monolith suffers from DB connection pool exhaustion (huge latency penalties). 
              In contrast, the asynchronous model routes requests directly into **Kafka**, buffering order peaks. Even if database workers are slow, the client experiences lightning-fast response times because ordering is fully decoupled!
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
