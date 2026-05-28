import { 
  Sliders, Shield, Server, Zap, Database, Activity, 
  Trash2, AlertTriangle, Layers
} from 'lucide-react';

export default function Inspector({ 
  selectedNode, 
  updateNodeConfig, 
  removeNode, 
  toggleOutage 
}) {
  if (!selectedNode) {
    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-md p-5 h-full flex flex-col justify-center items-center text-center text-zinc-500 shadow-sm">
        <Sliders size={32} className="mb-3 text-zinc-700" />
        <h3 className="text-sm font-semibold text-zinc-300 mb-1">Component Inspector</h3>
        <p className="text-xs max-w-xs leading-relaxed">
          Select any system component on the workspace canvas to configure parameters, inspect active states, or inject infrastructure faults.
        </p>
      </div>
    );
  }

  const { id, type, name, config = {}, metrics = {} } = selectedNode;

  const handleSliderChange = (key, value) => {
    updateNodeConfig(id, { [key]: Number(value) });
  };

  const handleSelectChange = (key, value) => {
    updateNodeConfig(id, { [key]: value });
  };

  const getHeaderIcon = () => {
    const size = 18;
    switch (type) {
      case 'client': return <Activity size={size} className="text-zinc-400" />;
      case 'gateway': return <Shield size={size} className="text-zinc-400" />;
      case 'load_balancer': return <Layers size={size} className="text-zinc-400" />;
      case 'service': return <Server size={size} className="text-zinc-400" />;
      case 'cache': return <Zap size={size} className="text-zinc-400" />;
      case 'database': return <Database size={size} className="text-zinc-400" />;
      default: return <Sliders size={size} className="text-zinc-400" />;
    }
  };

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-md p-5 h-full flex flex-col justify-between shadow-sm">
      <div className="space-y-5">
        {/* Header section */}
        <div className="flex justify-between items-start border-b border-zinc-800 pb-3">
          <div className="flex items-center space-x-2">
            {getHeaderIcon()}
            <div>
              <h3 className="text-sm font-semibold text-zinc-50 leading-none">{name}</h3>
              <span className="text-[10px] font-mono text-zinc-500">{id}</span>
            </div>
          </div>
          <button
            onClick={() => removeNode(id)}
            className="p-1.5 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-sm transition-colors"
            title="Decommission node"
          >
            <Trash2 size={14} />
          </button>
        </div>

        {/* Real-time Metrics readout */}
        <div className="bg-zinc-950 rounded-md border border-zinc-800 p-3 space-y-1.5 font-mono text-xs">
          <div className="text-[10px] text-zinc-500 uppercase mb-1 font-semibold">Live Node Telemetry</div>
          
          {type === 'gateway' && (
            <>
              <div className="flex justify-between">
                <span className="text-zinc-500">Rate Limiter Pool:</span>
                <span className="text-zinc-200 font-semibold">{metrics.tokens || 0} / {metrics.capacity || 0} tkn</span>
              </div>
              <div className="w-full bg-zinc-900 h-1.5 rounded-sm overflow-hidden">
                <div 
                  className="bg-zinc-300 h-full transition-all duration-100" 
                  style={{ width: `${((metrics.tokens || 0) / (metrics.capacity || 1)) * 100}%` }}
                />
              </div>
            </>
          )}

          {type === 'service' && (
            <>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Circuit Breaker:</span>
                <span className={`px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase ${
                  metrics.cbState === 'CLOSED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                  metrics.cbState === 'OPEN' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                  'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {metrics.cbState || 'CLOSED'}
                </span>
              </div>
              {config.circuitBreakerEnabled && (
                <div className="flex justify-between">
                  <span className="text-zinc-500">Failures Logged:</span>
                  <span className="text-red-400 font-semibold">{metrics.cbFailures || 0} / {config.cbFailureThreshold || 3}</span>
                </div>
              )}
            </>
          )}

          {type === 'database' && (
            <>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Service Status:</span>
                <span className={`px-1.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase ${
                  config.outage ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                }`}>
                  {config.outage ? 'OFFLINE' : 'ONLINE'}
                </span>
              </div>
            </>
          )}

          {type === 'queue' && (
            <>
              <div className="flex justify-between">
                <span className="text-zinc-500">Queue Depth:</span>
                <span className={`font-semibold ${metrics.size > (config.capacity * 0.8) ? 'text-red-400' : 'text-zinc-200'}`}>
                  {metrics.size || 0} / {config.capacity || 500} msgs
                </span>
              </div>
              <div className="w-full bg-zinc-900 h-1.5 rounded-sm overflow-hidden">
                <div 
                  className={`h-full transition-all duration-100 ${metrics.size > (config.capacity * 0.8) ? 'bg-red-500' : 'bg-zinc-300'}`} 
                  style={{ width: `${((metrics.size || 0) / (config.capacity || 1)) * 100}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
                <span>Peak Backlog:</span>
                <span>{metrics.peakSize || 0} msgs</span>
              </div>
            </>
          )}

          {type === 'client' && (
            <div className="text-zinc-500 text-[10px] leading-relaxed">
              Generates request packages and monitors total latency and success rates.
            </div>
          )}

          {type === 'load_balancer' && (
            <div className="text-zinc-500 text-[10px] leading-relaxed">
              Distributes workloads evenly to downstream service replicas using the active routing algorithm.
            </div>
          )}

          {type === 'cache' && (
            <div className="text-zinc-500 text-[10px] leading-relaxed">
              High-speed memory cache. Resolves request paths in under 5ms on a Cache Hit, bypassing slow database queries.
            </div>
          )}
        </div>

        {/* Dynamic configurations forms based on component types */}
        <div className="space-y-4">
          <h4 className="text-xs font-semibold text-zinc-400 uppercase">Adjust System Parameters</h4>

          {type === 'client' && (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Generation Rate (RPS)</span>
                  <span className="text-emerald-400 font-mono font-bold">{config.rps} requests/sec</span>
                </div>
                <input 
                  type="range" min="1" max="100" value={config.rps || 10}
                  onChange={(e) => handleSliderChange('rps', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
              <div>
                <label className="block text-xs mb-1 text-zinc-300">Traffic Distribution Pattern</label>
                <select
                  value={config.pattern || 'constant'}
                  onChange={(e) => handleSelectChange('pattern', e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-md p-1.5 text-xs font-sans outline-none focus:border-zinc-500"
                >
                  <option value="constant">Constant Traffic (Static)</option>
                  <option value="sine">Undulating Waves (Sine Wave)</option>
                  <option value="spike">Spike Surges (Surges every 10s)</option>
                </select>
              </div>
            </div>
          )}

          {type === 'gateway' && (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Rate Limit (RPS)</span>
                  <span className="text-amber-400 font-mono font-bold">{config.rateLimit} req/sec</span>
                </div>
                <input 
                  type="range" min="5" max="120" value={config.rateLimit || 30}
                  onChange={(e) => handleSliderChange('rateLimit', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Token Bucket Burst Capacity</span>
                  <span className="text-amber-400 font-mono font-bold">{config.bucketCapacity} tokens</span>
                </div>
                <input 
                  type="range" min="5" max="150" value={config.bucketCapacity || 30}
                  onChange={(e) => handleSliderChange('bucketCapacity', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
            </div>
          )}

          {type === 'load_balancer' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs mb-1 text-zinc-300">Load Balancing Algorithm</label>
                <select
                  value={config.algorithm || 'ROUND_ROBIN'}
                  onChange={(e) => handleSelectChange('algorithm', e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-md p-1.5 text-xs font-sans outline-none focus:border-zinc-500"
                >
                  <option value="ROUND_ROBIN">Round Robin (Cyclic)</option>
                  <option value="LEAST_CONNECTIONS">Least Connections (Dynamic Weight)</option>
                  <option value="RANDOM">Random Selection</option>
                </select>
              </div>
            </div>
          )}

          {type === 'service' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Server Processing Speed</span>
                  <span className="text-zinc-200 font-mono font-bold">{config.processingTime}ms</span>
                </div>
                <input 
                  type="range" min="20" max="400" value={config.processingTime || 50}
                  onChange={(e) => handleSliderChange('processingTime', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Injected Fault Rate (HTTP 500)</span>
                  <span className="text-red-400 font-mono font-bold">{config.errorRate || 0}%</span>
                </div>
                <input 
                  type="range" min="0" max="60" value={config.errorRate || 0}
                  onChange={(e) => handleSliderChange('errorRate', e.target.value)}
                  className="w-full accent-red-500 bg-zinc-800"
                />
              </div>

              {/* Circuit Breaker Settings */}
              <div className="border-t border-zinc-800 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="cb_enabled" className="text-xs font-semibold text-zinc-300">Enable Circuit Breaker</label>
                  <input
                    id="cb_enabled"
                    type="checkbox"
                    checked={config.circuitBreakerEnabled || false}
                    onChange={(e) => updateNodeConfig(id, { circuitBreakerEnabled: e.target.checked })}
                    className="w-4 h-4 rounded-sm bg-zinc-950 border-zinc-800 accent-zinc-400"
                  />
                </div>
                {config.circuitBreakerEnabled && (
                  <div>
                    <div className="flex justify-between text-xs mb-1 text-zinc-500">
                      <span>CB Failure Threshold</span>
                      <span className="font-mono font-bold">{config.cbFailureThreshold || 3} faults</span>
                    </div>
                    <input 
                      type="range" min="2" max="10" value={config.cbFailureThreshold || 3}
                      onChange={(e) => handleSliderChange('cbFailureThreshold', e.target.value)}
                      className="w-full accent-zinc-400 bg-zinc-800"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {type === 'cache' && (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Cache Hit Rate</span>
                  <span className="text-zinc-200 font-mono font-bold">{config.hitRate}%</span>
                </div>
                <input 
                  type="range" min="10" max="100" value={config.hitRate || 85}
                  onChange={(e) => handleSliderChange('hitRate', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Memory Lookup Latency</span>
                  <span className="text-zinc-200 font-mono font-bold">{config.processingTime}ms</span>
                </div>
                <input 
                  type="range" min="2" max="30" value={config.processingTime || 5}
                  onChange={(e) => handleSliderChange('processingTime', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
            </div>
          )}

          {type === 'database' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Disk Query Latency</span>
                  <span className="text-red-400 font-mono font-bold">{config.processingTime}ms</span>
                </div>
                <input 
                  type="range" min="40" max="500" value={config.processingTime || 120}
                  onChange={(e) => handleSliderChange('processingTime', e.target.value)}
                  className="w-full accent-red-500 bg-zinc-800"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Connection Pool Limit</span>
                  <span className="text-red-400 font-mono font-bold">{config.maxConnections} connections</span>
                </div>
                <input 
                  type="range" min="5" max="80" value={config.maxConnections || 15}
                  onChange={(e) => handleSliderChange('maxConnections', e.target.value)}
                  className="w-full accent-red-500 bg-zinc-800"
                />
              </div>

              {/* Fault Injection Button */}
              <div className="border-t border-zinc-800 pt-3">
                <button
                  onClick={() => toggleOutage(id)}
                  className={`w-full py-2 px-3 rounded-md text-xs font-semibold border flex items-center justify-center space-x-1.5 transition-colors ${
                    config.outage 
                      ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-950 border-zinc-100' 
                      : 'bg-red-500/10 hover:bg-red-500/15 text-red-400 border-red-500/30'
                  }`}
                >
                  <AlertTriangle size={13} />
                  <span>{config.outage ? 'RESTORE SYSTEM / RECONNECT' : 'SIMULATE CRITICAL OUTAGE'}</span>
                </button>
              </div>
            </div>
          )}

          {type === 'queue' && (
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Queue Buffer Capacity</span>
                  <span className="text-zinc-200 font-mono font-bold">{config.capacity} messages</span>
                </div>
                <input 
                  type="range" min="50" max="2000" step="50" value={config.capacity || 500}
                  onChange={(e) => handleSliderChange('capacity', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 text-zinc-300">
                  <span>Worker Consumption Rate</span>
                  <span className="text-zinc-200 font-mono font-bold">{config.consumptionRate} msgs/sec</span>
                </div>
                <input 
                  type="range" min="2" max="60" value={config.consumptionRate || 10}
                  onChange={(e) => handleSliderChange('consumptionRate', e.target.value)}
                  className="w-full accent-zinc-400 bg-zinc-800"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer warning indicators */}
      <div className="mt-4 border-t border-zinc-800 pt-3 text-[10px] text-zinc-500 leading-relaxed font-sans">
        Live Updates Active. All changes directly adjust real-time discrete simulation equations.
      </div>
    </div>
  );
}
