import { useState, useEffect, useRef } from 'react';
import { Terminal as TerminalIcon, Trash2, ShieldAlert, Cpu, Zap, Database, Server } from 'lucide-react';

export default function Terminal({ logs, onClear }) {
  const [filter, setFilter] = useState('all');
  const terminalEndRef = useRef(null);

  // Auto-scroll logs to bottom
  useEffect(() => {
    //terminalEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [logs, filter]);

  const filteredLogs = logs.filter(log => {
    if (filter === 'all') return true;
    return log.type === filter;
  });

  const getLogBadgeStyle = (type) => {
    switch (type) {
      case 'system':
        return 'bg-zinc-900 text-zinc-300 border border-zinc-800';
      case 'gateway':
        return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
      case 'service':
        return 'bg-zinc-900 text-zinc-300 border border-zinc-800';
      case 'cache':
        return 'bg-zinc-900 text-zinc-300 border border-zinc-800';
      case 'database':
        return 'bg-red-500/10 text-red-400 border border-red-500/20';
      case 'queue':
        return 'bg-zinc-900 text-zinc-300 border border-zinc-800';
      case 'load_balancer':
        return 'bg-zinc-900 text-zinc-300 border border-zinc-800';
      default:
        return 'bg-zinc-900 text-zinc-400 border border-zinc-800';
    }
  };

  const getLogBadgeIcon = (type) => {
    const size = 11;
    switch (type) {
      case 'system': return <Cpu size={size} className="mr-1" />;
      case 'gateway': return <ShieldAlert size={size} className="mr-1" />;
      case 'service': return <Server size={size} className="mr-1" />;
      case 'cache': return <Zap size={size} className="mr-1" />;
      case 'database': return <Database size={size} className="mr-1" />;
      default: return null;
    }
  };

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-md shadow-sm flex flex-col h-72">
      {/* Terminal Header */}
      <div className="flex justify-between items-center px-4 py-2 bg-zinc-900 border-b border-zinc-800">
        <div className="flex items-center space-x-2">
          <TerminalIcon size={16} className="text-zinc-500" />
          <span className="text-xs font-semibold font-mono text-zinc-300">SYSTEM_LOGS_STREAM</span>
        </div>
        <div className="flex items-center space-x-2">
          {/* Quick Filter tabs */}
          {['all', 'system', 'gateway', 'load_balancer', 'service', 'cache', 'database', 'queue'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2 py-0.5 rounded-sm text-[10px] font-mono capitalize transition-colors ${
                filter === f 
                  ? 'bg-zinc-100 text-zinc-950 font-medium' 
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {f === 'load_balancer' ? 'LB' : f}
            </button>
          ))}
          <div className="w-px h-4 bg-zinc-800 mx-1" />
          <button
            onClick={onClear}
            title="Clear Terminal logs"
            className="p-1 hover:bg-zinc-800 text-zinc-500 hover:text-red-400 rounded-sm transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Terminal Body */}
      <div className="flex-1 p-3 font-mono text-[11px] overflow-y-auto space-y-1.5 scrollbar-thin scrollbar-thumb-zinc-800">
        {filteredLogs.length === 0 ? (
          <div className="text-zinc-600 text-center py-12">
            No active events in stream. Adjust RPS or toggle load to trigger system telemetry logs.
          </div>
        ) : (
          filteredLogs.map((log, index) => (
            <div key={index} className="flex items-start space-x-2 text-zinc-300 py-0.5 hover:bg-zinc-900/70 rounded-sm px-1 transition-colors">
              <span className="text-zinc-600 font-normal shrink-0">[{log.time}]</span>
              <span className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[9px] font-semibold shrink-0 uppercase ${getLogBadgeStyle(log.type)}`}>
                {getLogBadgeIcon(log.type)}
                {log.type}
              </span>
              <span className="text-zinc-300 break-all leading-normal font-normal">
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={terminalEndRef} />
      </div>
    </div>
  );
}
