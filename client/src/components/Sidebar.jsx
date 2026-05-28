import { 
  Activity, Shield, Server, Zap, Database, Layers, 
  Plus, HelpCircle, HardDrive
} from 'lucide-react';

export default function Sidebar({ onAddNode, onClearCanvas }) {
  const nodeTemplates = [
    {
      type: 'client',
      name: 'Client Agent',
      description: 'Simulates web browsers, mobile apps, or external APIs firing traffic requests.',
      icon: <Activity size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'gateway',
      name: 'API Gateway',
      description: 'Handles rate limiting (Token Bucket), authentication, and downstream routing.',
      icon: <Shield size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'load_balancer',
      name: 'Load Balancer',
      description: 'Distributes traffic to backend services. Supports Round-Robin and Least-Connections.',
      icon: <Layers size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'service',
      name: 'Microservice Pod',
      description: 'Processes HTTP requests. Equipped with customizable latencies and active Circuit Breakers.',
      icon: <Server size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'cache',
      name: 'Redis Cache',
      description: 'Stores frequently accessed records. Extremely fast (5ms) lookup time on hit.',
      icon: <Zap size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'database',
      name: 'SQL Database',
      description: 'Persistent disk storage. Experiences severe starvation under excessive active connections.',
      icon: <Database size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    },
    {
      type: 'queue',
      name: 'Kafka Queue',
      description: 'Decouples producer writes from consumer reads. Acts as a buffer to handle heavy load spikes.',
      icon: <HardDrive size={16} className="text-zinc-400" />,
      colorClass: 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/70'
    }
  ];

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-md p-4 h-full flex flex-col justify-between shadow-sm">
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-zinc-400 uppercase mb-2">Component Palette</h3>
          <p className="text-[11px] text-zinc-500 leading-normal mb-3">
            Click on any item below to provision a new instance on the canvas workspace.
          </p>
        </div>

        {/* Templates list */}
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
          {nodeTemplates.map(tmpl => (
            <button
              key={tmpl.type}
              onClick={() => onAddNode(tmpl.type)}
              className={`w-full flex items-start space-x-2.5 p-2 rounded-md border text-left transition-colors ${tmpl.colorClass}`}
            >
              <div className="p-1 rounded-sm bg-zinc-900 border border-zinc-800 shrink-0 mt-0.5">
                {tmpl.icon}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-zinc-200 leading-snug flex items-center space-x-1">
                  <span>{tmpl.name}</span>
                  <Plus size={10} className="text-zinc-500" />
                </div>
                <p className="text-[10px] text-zinc-500 line-clamp-2 leading-relaxed mt-0.5">
                  {tmpl.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Workspace control utilities */}
      <div className="border-t border-zinc-800 pt-4 mt-4 space-y-2">
        <div className="flex items-center space-x-1.5 text-zinc-500 text-[10px] leading-relaxed mb-1">
          <HelpCircle size={12} className="text-zinc-600" />
          <span>Need help? Draw lines by dragging from connector handles on nodes.</span>
        </div>
        <button
          onClick={onClearCanvas}
          className="w-full py-1.5 px-3 rounded-md text-[11px] font-medium border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors uppercase"
        >
          Reset Canvas Grid
        </button>
      </div>
    </div>
  );
}
