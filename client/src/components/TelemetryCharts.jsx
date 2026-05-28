export default function TelemetryCharts({ metricsHistory }) {
  const data = metricsHistory || [];
  
  // Ensure we have at least 2 points to draw lines
  const pointsCount = data.length;

  // Render a clean SVG Line Chart
  const renderLineChart = (title, keyY, colorY, maxVal = 100, unit = '', extraLineKey = null, extraLineColor = null) => {
    const width = 450;
    const height = 150;
    const padding = { top: 15, right: 15, bottom: 20, left: 40 };

    // Find dynamic max value
    let computedMax = maxVal;
    data.forEach(d => {
      if (d[keyY] > computedMax) computedMax = d[keyY] * 1.1;
      if (extraLineKey && d[extraLineKey] > computedMax) computedMax = d[extraLineKey] * 1.1;
    });
    
    // Safety check for 0
    if (computedMax === 0) computedMax = 10;
    computedMax = Math.ceil(computedMax);

    // Grid coordinates calculations
    const getX = (index) => {
      if (pointsCount <= 1) return padding.left;
      return padding.left + (index / (pointsCount - 1)) * (width - padding.left - padding.right);
    };

    const getY = (value) => {
      return height - padding.bottom - (value / computedMax) * (height - padding.top - padding.bottom);
    };

    // Construct SVG path string
    let pathString = '';
    let extraPathString = '';

    if (pointsCount > 0) {
      data.forEach((d, idx) => {
        const x = getX(idx);
        const y = getY(d[keyY]);
        if (idx === 0) {
          pathString = `M ${x} ${y}`;
        } else {
          pathString += ` L ${x} ${y}`;
        }

        if (extraLineKey) {
          const ey = getY(d[extraLineKey]);
          if (idx === 0) {
            extraPathString = `M ${x} ${ey}`;
          } else {
            extraPathString += ` L ${x} ${ey}`;
          }
        }
      });
    }

    return (
      <div className="bg-zinc-900/80 border border-zinc-800 rounded-md p-3 shadow-sm">
        <div className="flex justify-between items-center mb-1">
          <h4 className="text-xs font-semibold text-zinc-400 uppercase">{title}</h4>
          <span className="text-xs text-zinc-500 font-mono">Max: {computedMax}{unit}</span>
        </div>
        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
            {/* Horizontal Grid lines */}
            {[0, 0.5, 1].map((ratio, idx) => {
              const yVal = computedMax * ratio;
              const yCo = getY(yVal);
              return (
                <g key={idx}>
                  <line 
                    x1={padding.left} 
                    y1={yCo} 
                    x2={width - padding.right} 
                    y2={yCo} 
                    stroke="#27272a" 
                    strokeWidth="1" 
                    strokeDasharray="4,4" 
                  />
                  <text 
                    x={padding.left - 8} 
                    y={yCo + 4} 
                    fill="#71717a" 
                    fontSize="9" 
                    fontFamily="monospace"
                    textAnchor="end"
                  >
                    {Math.round(yVal)}
                  </text>
                </g>
              );
            })}

            {/* Empty state overlay */}
            {pointsCount === 0 && (
              <text 
                x={width / 2} 
                y={height / 2} 
                fill="#71717a" 
                fontSize="12" 
                textAnchor="middle"
              >
                Awaiting telemetry stream...
              </text>
            )}

            {/* Plotted Line 1 */}
            {pointsCount > 0 && (
              <path 
                d={pathString} 
                fill="none" 
                stroke={colorY} 
                strokeWidth="2.5" 
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Plotted Line 2 (Optional) */}
            {pointsCount > 0 && extraLineKey && (
              <path 
                d={extraPathString} 
                fill="none" 
                stroke={extraLineColor} 
                strokeWidth="2" 
                strokeDasharray="3,2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Pulse dots for the most recent point */}
            {pointsCount > 0 && (
              <circle 
                cx={getX(pointsCount - 1)} 
                cy={getY(data[pointsCount - 1][keyY])} 
                r="4" 
                fill={colorY} 
                className="opacity-90"
              />
            )}
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Chart 1: Throughput */}
      {renderLineChart(
        'Throughput (RPS)',
        'rps',
        '#e4e4e7',
        10,
        ' RPS',
        'successes',
        '#22c55e'
      )}

      {/* Chart 2: Latency Percentiles */}
      {renderLineChart(
        'Latency Percentiles (ms)',
        'p90',
        '#f59e0b',
        100,
        'ms',
        'p50',
        '#a1a1aa'
      )}

      {/* Chart 3: Error Rate */}
      {renderLineChart(
        'System Error Rate (%)',
        'errorRate',
        '#ef4444',
        100,
        '%'
      )}
    </div>
  );
}
