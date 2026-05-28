import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { DEFAULT_TOPOLOGIES } from '../simulation/defaultTopologies';
import { TokenBucketRateLimiter, LoadBalancer, CircuitBreaker } from '../simulation/engine';

const TICK_RATE_MS = 50; // 20 ticks per second
const MAX_METRICS_POINTS = 30;
const MAX_LOG_COUNT = 100;

const createShortId = (prefix, length = 5) => (
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 2 + length)}`
);

const cloneTopology = (topology) => ({
  nodes: structuredClone(topology.nodes),
  connections: structuredClone(topology.connections)
});

const createInitialLogs = (topology) => [
  { time: new Date().toLocaleTimeString(), type: 'system', message: `Initialized architecture: ${topology.name}` },
  { time: new Date().toLocaleTimeString(), type: 'system', message: 'Ready. Adjust RPS or toggle faults to begin testing resiliency.' }
];

const createRuntimeState = (nodes) => {
  const runtime = {
    rateLimiters: {},
    loadBalancers: {},
    circuitBreakers: {},
    dbConnections: {},
    queueBuffers: {}
  };

  nodes.forEach(node => {
    if (node.type === 'gateway') {
      runtime.rateLimiters[node.id] = new TokenBucketRateLimiter(
        node.config.bucketCapacity || 20,
        node.config.rateLimit || 10
      );
    } else if (node.type === 'load_balancer') {
      runtime.loadBalancers[node.id] = new LoadBalancer(node.config.algorithm || 'ROUND_ROBIN');
    } else if (node.type === 'service' && node.config.circuitBreakerEnabled) {
      runtime.circuitBreakers[node.id] = new CircuitBreaker({
        failureThreshold: node.config.cbFailureThreshold || 3,
        recoveryTimeout: 5000,
        halfOpenMaxRequests: 2
      });
    } else if (node.type === 'database') {
      runtime.dbConnections[node.id] = 0;
    } else if (node.type === 'queue') {
      runtime.queueBuffers[node.id] = [];
    }
  });

  return runtime;
};

export function useSimulation() {
  const initialTopology = useMemo(() => {
    const topology = DEFAULT_TOPOLOGIES[0];
    const topologyData = cloneTopology(topology);
    return {
      ...topologyData,
      logs: createInitialLogs(topology),
      runtime: createRuntimeState(topologyData.nodes)
    };
  }, []);

  const [activeTopologyId, setActiveTopologyId] = useState(DEFAULT_TOPOLOGIES[0].id);
  const [nodes, setNodes] = useState(() => initialTopology.nodes);
  const [connections, setConnections] = useState(() => initialTopology.connections);
  const [packets, setPackets] = useState([]);
  const [isPlaying, setIsPlaying] = useState(true);
  
  // Real-time telemetry state
  const [metricsHistory, setMetricsHistory] = useState([]);
  const [terminalLogs, setTerminalLogs] = useState(() => initialTopology.logs);
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const nodesRef = useRef(nodes);
  const connectionsRef = useRef(connections);

  // Instantiated system design helpers mapped by Node ID
  const rateLimitersRef = useRef(initialTopology.runtime.rateLimiters);
  const loadBalancersRef = useRef(initialTopology.runtime.loadBalancers);
  const circuitBreakersRef = useRef(initialTopology.runtime.circuitBreakers);
  const dbConnectionsRef = useRef(initialTopology.runtime.dbConnections);

  // Metrics accumulators for the current 1-second window
  const requestCountRef = useRef(0);
  const successCountRef = useRef(0);
  const errorCountRef = useRef(0);
  const rateLimitCountRef = useRef(0);
  const latencySumRef = useRef(0);
  const latenciesRef = useRef([]);

  // Queue buffer state: node-id -> list of packet objects waiting
  const queueBuffersRef = useRef(initialTopology.runtime.queueBuffers);

  // Keeps track of the simulation tick index
  const tickIndexRef = useRef(0);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    connectionsRef.current = connections;
  }, [connections]);

  // Initialize selected topology
  const loadTopology = useCallback((topologyId) => {
    const topology = DEFAULT_TOPOLOGIES.find(t => t.id === topologyId) || DEFAULT_TOPOLOGIES[0];
    setActiveTopologyId(topology.id);
    
    const { nodes: clonedNodes, connections: clonedConnections } = cloneTopology(topology);
    const runtime = createRuntimeState(clonedNodes);

    nodesRef.current = clonedNodes;
    connectionsRef.current = clonedConnections;
    
    setNodes(clonedNodes);
    setConnections(clonedConnections);
    setPackets([]);
    setTerminalLogs(createInitialLogs(topology));
    setSelectedNodeId(null);
    setMetricsHistory([]);

    rateLimitersRef.current = runtime.rateLimiters;
    loadBalancersRef.current = runtime.loadBalancers;
    circuitBreakersRef.current = runtime.circuitBreakers;
    dbConnectionsRef.current = runtime.dbConnections;
    queueBuffersRef.current = runtime.queueBuffers;
  }, []);

  // Append a log line
  const addLog = useCallback((type, message) => {
    const time = new Date().toLocaleTimeString();
    setTerminalLogs(prev => {
      const updated = [...prev, { time, type, message }];
      if (updated.length > MAX_LOG_COUNT) {
        return updated.slice(updated.length - MAX_LOG_COUNT);
      }
      return updated;
    });
  }, []);

  const clearLogs = useCallback(() => {
    setTerminalLogs([
      { time: new Date().toLocaleTimeString(), type: 'system', message: 'Log buffer cleared.' }
    ]);
  }, []);

  // Update node configuration dynamically
  const updateNodeConfig = useCallback((nodeId, newConfig) => {
    setNodes(prevNodes => prevNodes.map(node => {
      if (node.id === nodeId) {
        const mergedConfig = { ...node.config, ...newConfig };
        
        // Re-initialize any dynamic simulator class
        if (node.type === 'gateway') {
          rateLimitersRef.current[nodeId] = new TokenBucketRateLimiter(
            mergedConfig.bucketCapacity || 20,
            mergedConfig.rateLimit || 10
          );
        } else if (node.type === 'load_balancer') {
          if (loadBalancersRef.current[nodeId]) {
            loadBalancersRef.current[nodeId].setAlgorithm(mergedConfig.algorithm);
          } else {
            loadBalancersRef.current[nodeId] = new LoadBalancer(mergedConfig.algorithm);
          }
        } else if (node.type === 'service') {
          if (mergedConfig.circuitBreakerEnabled) {
            circuitBreakersRef.current[nodeId] = new CircuitBreaker({
              failureThreshold: mergedConfig.cbFailureThreshold || 3,
              recoveryTimeout: 5000,
              halfOpenMaxRequests: 2
            });
          } else {
            delete circuitBreakersRef.current[nodeId];
          }
        }
        
        return { ...node, config: mergedConfig };
      }
      return node;
    }));
  }, []);

  // Add a connection
  const addConnection = useCallback((fromId, toId) => {
    if (fromId === toId) return;
    const currentConnections = connectionsRef.current;
    const currentNodes = nodesRef.current;
    const exists = currentConnections.some(c => c.from === fromId && c.to === toId);
    if (exists) return;

    const newConn = {
      id: createShortId('conn', 4),
      from: fromId,
      to: toId
    };
    connectionsRef.current = [...currentConnections, newConn];
    setConnections(prev => [...prev, newConn]);
    
    const fromNode = currentNodes.find(n => n.id === fromId);
    const toNode = currentNodes.find(n => n.id === toId);
    addLog('system', `Connected ${fromNode?.name || fromId} -> ${toNode?.name || toId}`);
  }, [addLog]);

  // Remove a connection
  const removeConnection = useCallback((connId) => {
    connectionsRef.current = connectionsRef.current.filter(c => c.id !== connId);
    setConnections(prev => prev.filter(c => c.id !== connId));
    addLog('system', `Removed network connector [${connId}]`);
  }, [addLog]);

  // Add a new node onto the canvas
  const addNode = useCallback((type, x = 300, y = 200) => {
    const id = `${type}-${Date.now().toString().slice(-4)}`;
    let nodeDefinition;

    switch (type) {
      case 'client':
        nodeDefinition = { name: 'Client Agent', config: { rps: 10, pattern: 'constant' } };
        break;
      case 'gateway':
        nodeDefinition = { name: 'API Gateway', config: { rateLimit: 30, bucketCapacity: 30 } };
        rateLimitersRef.current[id] = new TokenBucketRateLimiter(30, 30);
        break;
      case 'load_balancer':
        nodeDefinition = { name: 'Load Balancer', config: { algorithm: 'ROUND_ROBIN' } };
        loadBalancersRef.current[id] = new LoadBalancer('ROUND_ROBIN');
        break;
      case 'service':
        nodeDefinition = {
          name: 'App Microservice',
          config: { replicas: 1, processingTime: 50, errorRate: 1, circuitBreakerEnabled: true, cbFailureThreshold: 3 }
        };
        circuitBreakersRef.current[id] = new CircuitBreaker({ failureThreshold: 3, recoveryTimeout: 5000 });
        break;
      case 'cache':
        nodeDefinition = { name: 'Redis Cache', config: { hitRate: 85, processingTime: 5 } };
        break;
      case 'database':
        nodeDefinition = { name: 'SQL Database', config: { processingTime: 100, maxConnections: 15, outage: false } };
        dbConnectionsRef.current[id] = 0;
        break;
      case 'queue':
        nodeDefinition = { name: 'RabbitMQ Queue', config: { capacity: 500, consumptionRate: 10 } };
        queueBuffersRef.current[id] = [];
        break;
      default:
        return;
    }

    const newNode = {
      id,
      type,
      name: nodeDefinition.name,
      x,
      y,
      config: nodeDefinition.config,
      metrics: {}
    };

    nodesRef.current = [...nodesRef.current, newNode];
    setNodes(prev => [...prev, newNode]);
    addLog('system', `Provisioned new component: ${nodeDefinition.name} [${id}]`);
  }, [addLog]);

  // Remove a node
  const removeNode = useCallback((nodeId) => {
    nodesRef.current = nodesRef.current.filter(n => n.id !== nodeId);
    connectionsRef.current = connectionsRef.current.filter(c => c.from !== nodeId && c.to !== nodeId);
    setNodes(prev => prev.filter(n => n.id !== nodeId));
    setConnections(prev => prev.filter(c => c.from !== nodeId && c.to !== nodeId));
    setPackets(prev => prev.filter(p => p.sourceId !== nodeId && p.targetId !== nodeId));
    
    // Clean up references
    delete rateLimitersRef.current[nodeId];
    delete loadBalancersRef.current[nodeId];
    delete circuitBreakersRef.current[nodeId];
    delete dbConnectionsRef.current[nodeId];
    delete queueBuffersRef.current[nodeId];

    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
    addLog('system', `Decommissioned component [${nodeId}] and re-routed associated traffic.`);
  }, [selectedNodeId, addLog]);

  // Simulation step logic
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      tickIndexRef.current++;
      const currentNodes = nodesRef.current;
      const currentConnections = connectionsRef.current;

      // ----------------------------------------------------
      // 1. GENERATE NEW REQUESTS FROM CLIENTS
      // ----------------------------------------------------
      const newPackets = [];
      currentNodes.forEach(node => {
        if (node.type === 'client') {
          let rps = node.config.rps || 0;
          
          // Traffic pattern modulation
          if (node.config.pattern === 'spike') {
            // Emulate periodic surges (every 10 seconds, spikes 4x)
            const cycle = Math.floor(Date.now() / 10000) % 2;
            if (cycle === 0) {
              rps = rps * 4.5;
            }
          } else if (node.config.pattern === 'sine') {
            // Smooth undulating traffic
            const sineWave = Math.sin(Date.now() / 4000);
            rps = Math.max(1, Math.round(rps * (1 + sineWave)));
          }

          // Fractional accumulation: check if we should release a packet this tick
          const packetsPerTick = rps / (1000 / TICK_RATE_MS);
          const integerPackets = Math.floor(packetsPerTick);
          const fractionalRemainder = packetsPerTick - integerPackets;

          let numToGenerate = integerPackets;
          if (Math.random() < fractionalRemainder) {
            numToGenerate += 1;
          }

          // Generate the requests
          for (let i = 0; i < numToGenerate; i++) {
            // Find target node from connections
            const downstreamConns = currentConnections.filter(c => c.from === node.id);
            if (downstreamConns.length > 0) {
              const targetConn = downstreamConns[Math.floor(Math.random() * downstreamConns.length)];
              
              requestCountRef.current++;
              
              newPackets.push({
                id: createShortId('p'),
                originId: node.id,
                sourceId: node.id,
                targetId: targetConn.to,
                progress: 0,
                status: 'pending',
                timestamp: Date.now(),
                history: [node.id],
                processingRemaining: 0,
                direction: 'forward' // 'forward' | 'backward' (response returning)
              });
            }
          }
        }
      });

      // ----------------------------------------------------
      // 2. PROCESS AND UPDATE EXISTING PACKETS
      // ----------------------------------------------------
      setPackets(prevPackets => {
        const updatedPackets = [];

        // Combine old and newly generated packets
        const allPackets = [...prevPackets, ...newPackets];

        allPackets.forEach(packet => {
          // If returning response is already at client, collect metrics and terminate
          if (packet.direction === 'backward' && packet.targetId === packet.originId && packet.progress >= 1) {
            const latency = Date.now() - packet.timestamp;
            latencySumRef.current += latency;
            latenciesRef.current.push(latency);

            if (packet.status === 'success') {
              successCountRef.current++;
            } else if (packet.status === 'rate_limited') {
              rateLimitCountRef.current++;
              errorCountRef.current++;
            } else {
              errorCountRef.current++;
            }
            return; // Terminate packet (reaches destination)
          }

          // Case A: Packet is in transit along a wire
          if (packet.progress < 1) {
            // Speed up returning responses slightly
            const transitSpeed = packet.direction === 'backward' ? 0.25 : 0.15;
            packet.progress = Math.min(1, packet.progress + transitSpeed);
            updatedPackets.push(packet);
            return;
          }

          // Case B: Packet has arrived at targetId (progress === 1) and is waiting or processing
          const targetNode = currentNodes.find(n => n.id === packet.targetId);
          if (!targetNode) {
            // Orphaned packet, send back failed
            packet.direction = 'backward';
            packet.status = 'failed';
            packet.targetId = packet.originId;
            packet.progress = 0;
            updatedPackets.push(packet);
            return;
          }

          // Forward processing
          if (packet.direction === 'forward') {
            if (packet.status === 'pending') {
              // LANDED AT NEW NODE: Handle initial gate check
              
              // 1. API GATEWAY RATE LIMITER
              if (targetNode.type === 'gateway') {
                const limiter = rateLimitersRef.current[targetNode.id];
                if (limiter && !limiter.tryConsume(1)) {
                  packet.status = 'rate_limited';
                  packet.direction = 'backward';
                  packet.targetId = packet.originId;
                  packet.progress = 0;
                  addLog('gateway', `Rate Limit Triggered [429] at ${targetNode.name} for request ${packet.id.slice(-4)}`);
                } else {
                  // Gateway passed: Route to next
                  const outgoing = currentConnections.filter(c => c.from === targetNode.id);
                  if (outgoing.length === 0) {
                    packet.status = 'failed';
                    packet.direction = 'backward';
                    packet.targetId = packet.originId;
                    packet.progress = 0;
                  } else {
                    const next = outgoing[Math.floor(Math.random() * outgoing.length)];
                    packet.sourceId = targetNode.id;
                    packet.targetId = next.to;
                    packet.progress = 0;
                    packet.history.push(targetNode.id);
                  }
                }
                updatedPackets.push(packet);
                return;
              }

              // 2. LOAD BALANCER ROUTING
              if (targetNode.type === 'load_balancer') {
                const lb = loadBalancersRef.current[targetNode.id];
                const outgoing = currentConnections.filter(c => c.from === targetNode.id);
                
                // Construct target health list
                const targets = outgoing.map(conn => {
                  const nodeObj = currentNodes.find(n => n.id === conn.to);
                  const isHealthy = nodeObj ? (nodeObj.config.outage !== true) : false;
                  
                  // Compute active connections for least connections LB
                  let activeConns = 0;
                  if (nodeObj) {
                    activeConns = updatedPackets.filter(p => p.targetId === nodeObj.id && p.status === 'processing').length;
                  }

                  return {
                    id: conn.to,
                    healthy: isHealthy,
                    activeConnections: activeConns
                  };
                });

                const selectedTarget = lb ? lb.select(targets) : targets.filter(t => t.healthy)[0];

                if (!selectedTarget) {
                  // No healthy services connected
                  packet.status = 'failed';
                  packet.direction = 'backward';
                  packet.targetId = packet.originId;
                  packet.progress = 0;
                  addLog('load_balancer', `LB Alert: ${targetNode.name} has no healthy downstreams! [503 Gateway Timeout]`);
                } else {
                  packet.sourceId = targetNode.id;
                  packet.targetId = selectedTarget.id;
                  packet.progress = 0;
                  packet.history.push(targetNode.id);
                }
                updatedPackets.push(packet);
                return;
              }

              // 3. MICROSERVICE PROCESSING (WITH CIRCUIT BREAKER)
              if (targetNode.type === 'service') {
                const cb = circuitBreakersRef.current[targetNode.id];
                const hasCb = targetNode.config.circuitBreakerEnabled;
                
                if (hasCb && cb && !cb.canRequest()) {
                  // Circuit Breaker Open: Drop Request instantly
                  packet.status = 'failed';
                  packet.direction = 'backward';
                  packet.targetId = packet.originId;
                  packet.progress = 0;
                  updatedPackets.push(packet);
                  return;
                }

                // Node starts processing
                packet.status = 'processing';
                // Convert processing ms to simulation ticks
                const procTicks = Math.max(1, Math.round((targetNode.config.processingTime || 50) / TICK_RATE_MS));
                packet.processingRemaining = procTicks;
                updatedPackets.push(packet);
                return;
              }

              // 4. CACHE (REDIS) HIT/MISS SIMULATOR
              if (targetNode.type === 'cache') {
                packet.status = 'processing';
                packet.processingRemaining = Math.max(1, Math.round((targetNode.config.processingTime || 5) / TICK_RATE_MS));
                updatedPackets.push(packet);
                return;
              }

              // 5. DATABASE PROCESSING (POOL CAPACITY SIMULATION)
              if (targetNode.type === 'database') {
                if (targetNode.config.outage) {
                  packet.status = 'failed';
                  packet.direction = 'backward';
                  packet.targetId = packet.originId;
                  packet.progress = 0;
                  addLog('database', `DB Error: Connection rejected at ${targetNode.name} (Service Offline)`);
                  updatedPackets.push(packet);
                  return;
                }

                // Get count of currently processing DB requests
                const currentConnections = updatedPackets.filter(p => p.targetId === targetNode.id && p.status === 'processing').length;
                let procTime = targetNode.config.processingTime || 100;

                // Connection Pool Starvation Model
                const maxConns = targetNode.config.maxConnections || 15;
                if (currentConnections >= maxConns) {
                  // Severe performance degradation
                  const penalty = Math.round((currentConnections - maxConns) * 120);
                  procTime += penalty;
                  
                  if (tickIndexRef.current % 15 === 0) {
                    addLog('database', `DB Starvation Alert: ${targetNode.name} connection pool full (${currentConnections}/${maxConns}). Latency spiked by +${penalty}ms!`);
                  }
                }

                packet.status = 'processing';
                packet.processingRemaining = Math.max(1, Math.round(procTime / TICK_RATE_MS));
                updatedPackets.push(packet);
                return;
              }

              // 6. MESSAGE QUEUE (BUFFER BUFFERING)
              if (targetNode.type === 'queue') {
                const buffer = queueBuffersRef.current[targetNode.id] || [];
                const cap = targetNode.config.capacity || 500;

                if (buffer.length >= cap) {
                  // Buffer Overflow - Drop
                  packet.status = 'failed';
                  packet.direction = 'backward';
                  packet.targetId = packet.originId;
                  packet.progress = 0;
                  addLog('queue', `Queue Overflow! Kafka Topic [${targetNode.name}] is full. Messages are being rejected.`);
                } else {
                  // Enqueue
                  packet.status = 'queued';
                  buffer.push(packet);
                  queueBuffersRef.current[targetNode.id] = buffer;
                }
                // Do not add to updatedPackets because it remains "frozen" in the queue
                return;
              }
            }

            // IS ALREADY IN "PROCESSING" STATE
            if (packet.status === 'processing') {
              packet.processingRemaining -= 1;
              
              if (packet.processingRemaining <= 0) {
                // Completed processing on this node! Decide route
                
                // A. Microservice Complete
                if (targetNode.type === 'service') {
                  const isFailure = Math.random() * 100 < (targetNode.config.errorRate || 0);
                  const cb = circuitBreakersRef.current[targetNode.id];
                  
                  if (isFailure) {
                    if (cb && targetNode.config.circuitBreakerEnabled) cb.recordFailure();
                    
                    packet.status = 'failed';
                    packet.direction = 'backward';
                    packet.targetId = packet.originId;
                    packet.progress = 0;
                    
                    addLog('service', `Server Fault [500] in ${targetNode.name}`);
                    updatedPackets.push(packet);
                  } else {
                    // Success! Check if we need to query a DB/Cache or return
                    const outgoing = currentConnections.filter(c => c.from === targetNode.id);
                    if (outgoing.length > 0) {
                      // Forward to cache/database
                      const next = outgoing[Math.floor(Math.random() * outgoing.length)];
                      packet.sourceId = targetNode.id;
                      packet.targetId = next.to;
                      packet.progress = 0;
                      packet.status = 'pending';
                      packet.history.push(targetNode.id);
                    } else {
                      // End of path: Return success
                      if (cb && targetNode.config.circuitBreakerEnabled) cb.recordSuccess();
                      packet.status = 'success';
                      packet.direction = 'backward';
                      packet.targetId = packet.originId;
                      packet.progress = 0;
                    }
                    updatedPackets.push(packet);
                  }
                  return;
                }

                // B. Cache Complete
                if (targetNode.type === 'cache') {
                  const isHit = Math.random() * 100 < (targetNode.config.hitRate || 80);
                  if (isHit) {
                    // Cache Hit: Return immediately!
                    packet.status = 'success';
                    packet.direction = 'backward';
                    packet.targetId = packet.originId;
                    packet.progress = 0;
                    
                    if (tickIndexRef.current % 10 === 0) {
                      addLog('cache', `Cache HIT at ${targetNode.name} (Speedy 5ms resolve)`);
                    }
                    updatedPackets.push(packet);
                  } else {
                    // Cache Miss: Query SQL Database
                    if (tickIndexRef.current % 10 === 0) {
                      addLog('cache', `Cache MISS at ${targetNode.name}. Falling back to persistent Database...`);
                    }
                    
                    const outgoing = currentConnections.filter(c => c.from === targetNode.id);
                    if (outgoing.length > 0) {
                      const next = outgoing[Math.floor(Math.random() * outgoing.length)];
                      packet.sourceId = targetNode.id;
                      packet.targetId = next.to;
                      packet.progress = 0;
                      packet.status = 'pending';
                      packet.history.push(targetNode.id);
                    } else {
                      // No database attached
                      packet.status = 'success'; // Treat as fallback success
                      packet.direction = 'backward';
                      packet.targetId = packet.originId;
                      packet.progress = 0;
                    }
                    updatedPackets.push(packet);
                  }
                  return;
                }

                // C. Database Complete
                if (targetNode.type === 'database') {
                  // DB successful. Returns to the caller node (the last node in packet history)
                  packet.status = 'success';
                  packet.direction = 'backward';
                  
                  // Pop the service node off history
                  const callerNodeId = packet.history.pop() || packet.originId;
                  packet.targetId = callerNodeId;
                  packet.progress = 0;
                  updatedPackets.push(packet);
                  return;
                }
              } else {
                // Keep ticking down processing time
                updatedPackets.push(packet);
              }
            }
          }

          // Backward processing (Responses going back home)
          if (packet.direction === 'backward') {
            // Check if there are other hops on the return path, or go straight back
            const previousHop = packet.history.pop();
            
            if (previousHop) {
              packet.sourceId = packet.targetId;
              packet.targetId = previousHop;
              packet.progress = 0;
            } else {
              packet.sourceId = packet.targetId;
              packet.targetId = packet.originId;
              packet.progress = 0;
            }
            updatedPackets.push(packet);
          }
        });

        // ----------------------------------------------------
        // 3. MESSAGE QUEUE CONSUMPTION TICK
        // ----------------------------------------------------
        // For each queue, retrieve items and consume based on worker rates
        currentNodes.forEach(node => {
          if (node.type === 'queue') {
            const buffer = queueBuffersRef.current[node.id] || [];
            if (buffer.length > 0) {
              // Find worker microservices listening to this queue
              const consumerConns = currentConnections.filter(c => c.from === node.id);
              if (consumerConns.length > 0) {
                const consumptionRate = node.config.consumptionRate || 10;
                // Messages consumed this tick
                const consumedPerTick = consumptionRate / (1000 / TICK_RATE_MS);
                
                let numToConsume = Math.floor(consumedPerTick);
                if (Math.random() < (consumedPerTick - numToConsume)) {
                  numToConsume += 1;
                }

                numToConsume = Math.min(numToConsume, buffer.length);

                for (let i = 0; i < numToConsume; i++) {
                  const dequeuedPacket = buffer.shift();
                  if (dequeuedPacket) {
                    // Choose an active listening worker node
                    const activeConn = consumerConns[Math.floor(Math.random() * consumerConns.length)];
                    
                    dequeuedPacket.direction = 'forward';
                    dequeuedPacket.status = 'pending';
                    dequeuedPacket.sourceId = node.id;
                    dequeuedPacket.targetId = activeConn.to;
                    dequeuedPacket.progress = 0;
                    dequeuedPacket.history.push(node.id);
                    
                    updatedPackets.push(dequeuedPacket);
                  }
                }
                queueBuffersRef.current[node.id] = buffer;
              }
            }
          }
        });

        return updatedPackets;
      });

      // Update Node specific metrics in the UI
      setNodes(prevNodes => prevNodes.map(node => {
        if (node.type === 'queue') {
          const buffer = queueBuffersRef.current[node.id] || [];
          return {
            ...node,
            metrics: {
              size: buffer.length,
              peakSize: Math.max(node.metrics?.peakSize || 0, buffer.length)
            }
          };
        }
        if (node.type === 'service') {
          const cb = circuitBreakersRef.current[node.id];
          return {
            ...node,
            metrics: {
              cbState: cb ? cb.getState() : 'DISABLED',
              cbFailures: cb ? cb.failureCount : 0
            }
          };
        }
        if (node.type === 'gateway') {
          const limiter = rateLimitersRef.current[node.id];
          return {
            ...node,
            metrics: {
              tokens: limiter ? Math.round(limiter.tokens) : 0,
              capacity: limiter ? limiter.capacity : 0
            }
          };
        }
        return node;
      }));

    }, TICK_RATE_MS);

    return () => clearInterval(interval);
  }, [isPlaying, addLog]);

  // Aggregate Metrics History Every 1-second interval
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const totalRps = requestCountRef.current;
      const successes = successCountRef.current;
      const errors = errorCountRef.current;
      const rateLimits = rateLimitCountRef.current;

      // Calculate latency percentiles
      let p50 = 0, p90 = 0, p99 = 0;
      const sorted = [...latenciesRef.current].sort((a, b) => a - b);
      if (sorted.length > 0) {
        p50 = sorted[Math.floor(sorted.length * 0.50)];
        p90 = sorted[Math.floor(sorted.length * 0.90)];
        p99 = sorted[Math.floor(sorted.length * 0.99)];
      }

      const errorRate = totalRps > 0 ? Math.round((errors / totalRps) * 100) : 0;

      const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      setMetricsHistory(prev => {
        const updated = [...prev, {
          time: timeLabel,
          rps: totalRps,
          successes,
          errors,
          rateLimits,
          errorRate,
          p50,
          p90,
          p99
        }];
        if (updated.length > MAX_METRICS_POINTS) {
          return updated.slice(updated.length - MAX_METRICS_POINTS);
        }
        return updated;
      });

      // Log a consolidated status every 5 seconds
      if (Math.floor(Date.now() / 1000) % 5 === 0 && totalRps > 0) {
        addLog('system', `Network Telemetry - RPS: ${totalRps} | Error Rate: ${errorRate}% | p95 Latency: ${p90 || 0}ms`);
      }

      // Reset window metrics
      requestCountRef.current = 0;
      successCountRef.current = 0;
      errorCountRef.current = 0;
      rateLimitCountRef.current = 0;
      latencySumRef.current = 0;
      latenciesRef.current = [];

    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, addLog]);

  // Inject a service outage (failure state)
  const toggleOutage = useCallback((nodeId) => {
    setNodes(prev => prev.map(node => {
      if (node.id === nodeId) {
        const isOffline = !node.config.outage;
        addLog('system', `Fault Injection: ${node.name} has been set to ${isOffline ? 'OFFLINE (Outage)' : 'ONLINE'}`);
        return {
          ...node,
          config: { ...node.config, outage: isOffline }
        };
      }
      return node;
    }));
  }, [addLog]);

  // Clean the slate
  const clearCanvas = useCallback(() => {
    nodesRef.current = [];
    connectionsRef.current = [];
    setNodes([]);
    setConnections([]);
    setPackets([]);
    setMetricsHistory([]);
    addLog('system', 'Cleared system design canvas. Provision new nodes using the sidebar controls.');
  }, [addLog]);

  return {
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
    removeConnection,
    toggleOutage,
    clearCanvas,
    addLog,
    clearLogs
  };
}
