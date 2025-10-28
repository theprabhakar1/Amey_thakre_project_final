import React, { useState, useMemo, useEffect } from 'react';
// import { render } from 'react-dom'; // Import legacy render - REMOVED
// import { createRoot } from 'react-dom/client'; // Import createRoot for React 18 - REMOVED due to environment conflict
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Car, // Changed from Cpu
  Play,
  Plus,
  Trash2,
  BarChart2,
  Github,
  Info,
  User,
  Heart,
  ChevronDown,
  ChevronUp,
  // Sparkles, // Removed for Gemini feature
} from 'lucide-react';

// --- Algorithm Logic ---

/**
 * Calculates Shortest Job First (SJF) non-preemptive scheduling.
 * @param {Array<Object>} processes - Array of process objects.
 * @returns {Object} - Contains gantt chart, stats, and averages.
 */
const runSJF = (processes) => {
  // Create a deep copy to avoid mutating the original state
  let procs = JSON.parse(JSON.stringify(processes));
  let n = procs.length;
  let currentTime = 0;
  let completed = 0;
  let ganttChart = [];
  let processStats = [];
  
  // Add flags to track completion
  procs.forEach(p => p.isCompleted = false);

  while (completed < n) {
    // 1. Find all processes that have arrived and are not yet completed
    let availableProcs = procs.filter(
      (p) => p.arrival <= currentTime && !p.isCompleted
    );

    if (availableProcs.length === 0) {
      // 2. If no process is available, CPU is idle
      // Check for the next process to arrive
      let nextArrival = Math.min(
        ...procs.filter(p => !p.isCompleted).map(p => p.arrival)
      );
      
      // If currentTime is less than nextArrival, CPU is idle
      if (isFinite(nextArrival) && currentTime < nextArrival) {
          ganttChart.push({
            id: 'Idle',
            start: currentTime,
            end: nextArrival,
          });
          currentTime = nextArrival;
      } else if (!isFinite(nextArrival) && completed < n) {
          // Should not happen if logic is correct, but as a safeguard
          break;
      }
      continue; // Restart the loop to find available processes at the new currentTime
    }

    // 3. From available processes, find the one with the shortest burst time
    availableProcs.sort((a, b) => a.burst - b.burst);
    let shortestJob = availableProcs[0];

    // 4. "Run" the process
    let process = procs.find(p => p.id === shortestJob.id);
    let startTime = currentTime;
    let completionTime = startTime + process.burst;
    
    // 5. Calculate metrics
    let turnaroundTime = completionTime - process.arrival;
    let waitingTime = turnaroundTime - process.burst;

    // 6. Update state
    currentTime = completionTime;
    process.isCompleted = true;
    completed++;

    // 7. Store results
    ganttChart.push({
      id: process.id,
      start: startTime,
      end: completionTime,
    });

    processStats.push({
      ...process,
      completionTime,
      turnaroundTime,
      waitingTime,
    });
  }

  // Calculate averages
  let totalWaitingTime = processStats.reduce((acc, p) => acc + p.waitingTime, 0);
  let totalTurnaroundTime = processStats.reduce((acc, p) => acc + p.turnaroundTime, 0);
  const avgWaitingTime = n > 0 ? totalWaitingTime / n : 0;
  const avgTurnaroundTime = n > 0 ? totalTurnaroundTime / n : 0;

  return {
    ganttChart,
    processStats: processStats.sort((a, b) => a.id - b.id),
    avgWaitingTime: avgWaitingTime,
    avgTurnaroundTime: avgTurnaroundTime,
  };
};

/**
 * Calculates Priority (non-preemptive) scheduling.
 * @param {Array<Object>} processes - Array of process objects.
 * @returns {Object} - Contains gantt chart, stats, and averages.
 */
const runPriority = (processes) => {
  // This logic is identical to SJF, except for the sorting criteria.
  let procs = JSON.parse(JSON.stringify(processes));
  let n = procs.length;
  let currentTime = 0;
  let completed = 0;
  let ganttChart = [];
  let processStats = [];
  
  procs.forEach(p => p.isCompleted = false);

  while (completed < n) {
    // 1. Find all arrived and incomplete processes
    let availableProcs = procs.filter(
      (p) => p.arrival <= currentTime && !p.isCompleted
    );

    if (availableProcs.length === 0) {
      // 2. Handle CPU Idle
      let nextArrival = Math.min(
        ...procs.filter(p => !p.isCompleted).map(p => p.arrival)
      );
      if (isFinite(nextArrival) && currentTime < nextArrival) {
          ganttChart.push({
            id: 'Idle',
            start: currentTime,
            end: nextArrival,
          });
          currentTime = nextArrival;
      } else if (!isFinite(nextArrival) && completed < n) {
          break;
      }
      continue;
    }

    // 3. Find process with highest priority (lowest number)
    // This is the *only* difference from SJF.
    availableProcs.sort((a, b) => a.priority - b.priority);
    let highestPriorityJob = availableProcs[0];

    // 4. "Run" the process
    let process = procs.find(p => p.id === highestPriorityJob.id);
    let startTime = currentTime;
    let completionTime = startTime + process.burst;
    
    // 5. Calculate metrics
    let turnaroundTime = completionTime - process.arrival;
    let waitingTime = turnaroundTime - process.burst;

    // 6. Update state
    currentTime = completionTime;
    process.isCompleted = true;
    completed++;

    // 7. Store results
    ganttChart.push({
      id: process.id,
      start: startTime,
      end: completionTime,
    });

    processStats.push({
      ...process,
      completionTime,
      turnaroundTime,
      waitingTime,
    });
  }

  // Calculate averages
  let totalWaitingTime = processStats.reduce((acc, p) => acc + p.waitingTime, 0);
  let totalTurnaroundTime = processStats.reduce((acc, p) => acc + p.turnaroundTime, 0);
  const avgWaitingTime = n > 0 ? totalWaitingTime / n : 0;
  const avgTurnaroundTime = n > 0 ? totalTurnaroundTime / n : 0;

  return {
    ganttChart,
    processStats: processStats.sort((a, b) => a.id - b.id),
    avgWaitingTime: avgWaitingTime,
    avgTurnaroundTime: avgTurnaroundTime,
  };
};

/**
 * Calculates Round Robin (preemptive) scheduling.
 * @param {Array<Object>} processes - Array of process objects.
 * @param {number} timeQuantum - The time quantum.
 * @returns {Object} - Contains gantt chart, stats, and averages.
 */
const runRoundRobin = (processes, timeQuantum) => {
  let procs = JSON.parse(JSON.stringify(processes));
  let n = procs.length;
  if (n === 0) {
    return { 
      ganttChart: [], 
      processStats: [], 
      avgWaitingTime: 0, 
      avgTurnaroundTime: 0 
    };
  }

  let currentTime = 0;
  let completed = 0;
  let ganttChart = [];
  let processStats = new Array(n);
  
  // Use a ready queue
  let readyQueue = [];
  
  // Add remainingBurstTime to each process
  procs.forEach((p, index) => {
    p.remainingBurst = p.burst;
    p.originalIndex = index; // To map back to processStats
  });

  // Sort processes by arrival time to simulate their arrival
  let arrivalSortedProcs = [...procs].sort((a, b) => a.arrival - b.arrival);
  let processIndex = 0; // To track next process to arrive

  // Find the first arrival time to start the clock
  if (arrivalSortedProcs.length > 0 && currentTime < arrivalSortedProcs[0].arrival) {
      ganttChart.push({
        id: 'Idle',
        start: currentTime,
        end: arrivalSortedProcs[0].arrival,
      });
      currentTime = arrivalSortedProcs[0].arrival;
  }

  while (completed < n) {
    // 1. Add processes to readyQueue as they arrive
    while (processIndex < n && arrivalSortedProcs[processIndex].arrival <= currentTime) {
      readyQueue.push(arrivalSortedProcs[processIndex]);
      processIndex++;
    }

    // 2. If readyQueue is empty, CPU is idle
    if (readyQueue.length === 0) {
      // If no more processes are left to arrive, we are done
      if (processIndex >= n) break; 
      
      // Otherwise, jump to the next process arrival time
      let nextArrivalTime = arrivalSortedProcs[processIndex].arrival;
      if (currentTime < nextArrivalTime) {
          ganttChart.push({
            id: 'Idle',
            start: currentTime,
            end: nextArrivalTime,
          });
          currentTime = nextArrivalTime;
      }
      continue; // Restart loop to add the newly arrived process
    }

    // 3. Pick the next process from the queue
    let process = readyQueue.shift();
    let startTime = currentTime;

    // 4. Determine run time: either time quantum or remaining burst time
    let runTime = Math.min(timeQuantum, process.remainingBurst);
    
    // 5. "Run" the process
    process.remainingBurst -= runTime;
    currentTime += runTime;

    ganttChart.push({
      id: process.id,
      start: startTime,
      end: currentTime,
    });

    // 6. IMPORTANT: Check for new arrivals *during* this process's execution
    while (processIndex < n && arrivalSortedProcs[processIndex].arrival <= currentTime) {
      readyQueue.push(arrivalSortedProcs[processIndex]);
      processIndex++;
    }

    // 7. Handle process completion or re-queuing
    if (process.remainingBurst === 0) {
      // Process is finished
      completed++;
      let completionTime = currentTime;
      let turnaroundTime = completionTime - process.arrival;
      let waitingTime = turnaroundTime - process.burst;

      // Store stats
      processStats[process.originalIndex] = {
        ...process,
        completionTime,
        turnaroundTime,
        waitingTime,
      };
    } else {
      // Process not finished, add it back to the end of the queue
      readyQueue.push(process);
    }
  }
  
  // Calculate averages
  let totalWaitingTime = processStats.reduce((acc, p) => acc + p.waitingTime, 0);
  let totalTurnaroundTime = processStats.reduce((acc, p) => acc + p.turnaroundTime, 0);
  const avgWaitingTime = n > 0 ? totalWaitingTime / n : 0;
  const avgTurnaroundTime = n > 0 ? totalTurnaroundTime / n : 0;

  return {
    ganttChart,
    processStats: processStats.sort((a, b) => a.id - b.id),
    avgWaitingTime: avgWaitingTime,
    avgTurnaroundTime: avgTurnaroundTime,
  };
};

// --- Color Utility ---
const processColors = [
  '#34d399', // emerald-400
  '#60a5fa', // blue-400
  '#f87171', // red-400
  '#fbbf24', // amber-400
  '#c084fc', // purple-400
  '#22d3ee', // cyan-400
  '#f472b6', // pink-400
  '#a3e635', // lime-400
];

const getProcessColor = (pid) => {
  if (pid === 'Idle') return '#cbd5e1'; // slate-300
  return processColors[(pid - 1) % processColors.length];
};

// --- React Components ---

/**
 * A reusable Card component
 */
const Card = ({ children, className = '' }) => (
  <div
    className={`bg-white shadow-lg rounded-2xl p-4 md:p-6 ${className}`}
  >
    {children}
  </div>
);

/**
 * A reusable Button component
 */
const Button = ({ onClick, children, className = '', icon: Icon }) => (
  <button
    onClick={onClick}
    className={`flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 ${className}`}
  >
    {Icon && <Icon size={18} />}
    <span>{children}</span>
  </button>
);

/**
 * A reusable Input component
 */
const Input = ({ label, value, onChange, type = 'number', ...props }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {label}
    </label>
    <input
      type={type}
      value={value}
      onChange={onChange}
      min="0"
      className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all duration-200 shadow-sm"
      {...props}
    />
  </div>
);

/**
 * Navbar Component
 */
const Navbar = () => (
  <nav className="bg-white shadow-md sticky top-0 z-50">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between items-center h-16">
        <div className="flex-shrink-0 flex items-center space-x-2">
          <Car className="text-blue-600" size={32} />
          <span className="text-2xl font-bold text-gray-800">
            Ride Allocator
          </span>
        </div>
        <div className="hidden md:flex space-x-4">
          <a
            href="#"
            className="flex items-center space-x-1 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <Info size={18} />
            <span>About</span>
          </a>
          <a
            href="#"
            className="flex items-center space-x-1 text-gray-600 hover:text-blue-600 transition-colors"
          >
            <User size={18} />
            <span>Credits</span>
          </a>
        </div>
      </div>
    </div>
  </nav>
);

/**
 * Footer Component
 */
const Footer = () => (
  <footer className="bg-white mt-16 border-t border-gray-200">
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 text-center text-gray-500">
      <p className="flex items-center justify-center space-x-1">
        <span>Made with</span>
        <Heart size={16} className="text-red-500" />
        <span>by a fan of Operating Systems.</span>
      </p>
      <a
        href="https://github.com/google/gemini-pro"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center space-x-1 text-blue-600 hover:text-blue-800 transition-colors mt-2"
      >
        <Github size={16} />
        <span>View on GitHub</span>
      </a>
    </div>
  </footer>
);

/**
 * Component to manage process inputs
 */
const ProcessInput = ({
  processes,
  setProcesses,
  activeTab,
  timeQuantum,
  setTimeQuantum,
  onRunAll,
}) => {
  const [newProcess, setNewProcess] = useState({
    id: '',
    arrival: '',
    burst: '',
    priority: '',
  });

  // Effect to set next available Process ID
  useEffect(() => {
    const nextId =
      processes.length > 0
        ? Math.max(...processes.map((p) => p.id)) + 1
        : 1;
    setNewProcess((p) => ({ ...p, id: nextId }));
  }, [processes]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewProcess((prev) => ({
      ...prev,
      [name]: value === '' ? '' : parseInt(value, 10),
    }));
  };

  const handleAddProcess = (e) => {
    e.preventDefault();
    if (newProcess.arrival === '' || newProcess.burst === '') {
      // Use a custom modal or inline message instead of alert()
      console.warn('Please fill in at least Arrival Time and Burst Time.');
      // For this example, we'll just return, but a user-facing message is better
      return;
    }
    
    // Set default priority if not provided
    const priority = newProcess.priority === '' ? 0 : newProcess.priority;

    setProcesses((prev) => [
      ...prev,
      {
        id: newProcess.id,
        arrival: newProcess.arrival,
        burst: newProcess.burst,
        priority: priority,
      },
    ]);

    // Reset form
    setNewProcess({ id: '', arrival: '', burst: '', priority: '' });
  };

  const handleRemoveProcess = (id) => {
    setProcesses((prev) => prev.filter((p) => p.id !== id));
  };
  
  const handleReset = () => {
    setProcesses([]);
    setNewProcess({ id: 1, arrival: '', burst: '', priority: '' });
  };

  return (
    <Card className="mb-8">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Process Input</h2>

      {/* --- Input Form --- */}
      <form
        onSubmit={handleAddProcess}
        className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end mb-6"
      >
        <Input
          label="Process ID"
          name="id"
          value={newProcess.id}
          onChange={handleInputChange}
          disabled
          className="bg-gray-100"
        />
        <Input
          label="Arrival Time"
          name="arrival"
          value={newProcess.arrival}
          onChange={handleInputChange}
        />
        <Input
          label="Burst Time"
          name="burst"
          value={newProcess.burst}
          onChange={handleInputChange}
        />
        
        {/* Conditional Input for Priority */}
        <motion.div
           animate={{ 
             opacity: activeTab === 'PRIORITY' ? 1 : 0.5,
             height: activeTab === 'PRIORITY' ? 'auto' : 'auto' // keep height auto to prevent layout shift
           }}
           transition={{ duration: 0.3 }}
        >
          <Input
            label="Priority"
            name="priority"
            value={newProcess.priority}
            onChange={handleInputChange}
            disabled={activeTab !== 'PRIORITY'}
          />
        </motion.div>

        <Button
          type="submit"
          className="bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500 w-full md:col-span-1"
          icon={Plus}
        >
          Add Process
        </Button>
      </form>

      {/* --- Conditional Input for Time Quantum --- */}
      <AnimatePresence>
        {activeTab === 'RR' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-6"
          >
            <Input
              label="Time Quantum (for RR)"
              type="number"
              value={timeQuantum}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (val > 0) {
                  setTimeQuantum(val);
                } else {
                  setTimeQuantum(1); // Or keep old value, but ensure it's > 0
                }
              }}
              className="max-w-xs"
            />
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* --- Action Buttons --- */}
      <div className="flex space-x-4 mb-6">
        <Button
          onClick={onRunAll}
          className="bg-green-600 text-white hover:bg-green-700 focus:ring-green-500"
          icon={Play}
        >
          Run & Compare All
        </Button>
         <Button
          onClick={handleReset}
          className="bg-red-500 text-white hover:bg-red-600 focus:ring-red-500"
          icon={Trash2}
        >
          Reset All
        </Button>
      </div>

      {/* --- Process List Table --- */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full min-w-max">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3 text-left text-sm font-semibold text-gray-600">
                P. ID
              </th>
              <th className="p-3 text-left text-sm font-semibold text-gray-600">
                Arrival
              </th>
              <th className="p-3 text-left text-sm font-semibold text-gray-600">
                Burst
              </th>
              <th className="p-3 text-left text-sm font-semibold text-gray-600">
                Priority
              </th>
              <th className="p-3 text-left text-sm font-semibold text-gray-600">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {processes.length === 0 && (
              <tr>
                <td colSpan="5" className="p-4 text-center text-gray-500">
                  No processes added yet.
                </td>
              </tr>
            )}
            {processes.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                <td className="p-3 text-sm font-medium text-gray-800">
                  {p.id}
                </td>
                <td className="p-3 text-sm text-gray-600">{p.arrival}</td>
                <td className="p-3 text-sm text-gray-600">{p.burst}</td>
                <td className="p-3 text-sm text-gray-600">{p.priority}</td>
                <td className="p-3">
                  <Button
                    onClick={() => handleRemoveProcess(p.id)}
                    className="p-1.5 text-red-500 hover:bg-red-100 rounded-full focus:ring-red-500"
                  >
                    <Trash2 size={16} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

/**
 * Component to display the Gantt Chart
 */
const GanttChart = ({ data }) => {
  if (!data || data.length === 0) {
    return (
      <Card>
        <h3 className="text-xl font-bold text-gray-800 mb-4">Gantt Chart</h3>
        <p className="text-gray-500">Run an algorithm to see the Gantt Chart.</p>
      </Card>
    );
  }

  const totalDuration = useMemo(() => Math.max(...data.map((d) => d.end)), [
    data,
  ]);
  
  // Create timeline ticks
  const timelineTicks = useMemo(() => {
    if (totalDuration === 0) return [0];
    const ticks = new Set([0]);
    data.forEach(d => ticks.add(d.end));
    return Array.from(ticks).sort((a,b) => a - b);
  }, [data, totalDuration]);

  return (
    <Card>
      <h3 className="text-xl font-bold text-gray-800 mb-6">Gantt Chart</h3>
      <div className="w-full overflow-x-auto pb-4">
        {/* The Gantt Bar */}
        <div className="flex w-full h-14 rounded-lg overflow-hidden border-2 border-gray-300 bg-gray-100 min-w-[600px]">
          {data.map((block, index) => {
            const duration = block.end - block.start;
            if (duration === 0) return null; // Don't render zero-duration blocks
            const widthPercent = (duration / totalDuration) * 100;
            return (
              <div
                key={index}
                style={{
                  width: `${widthPercent}%`,
                  backgroundColor: getProcessColor(block.id),
                }}
                className="flex items-center justify-center h-full text-white font-bold text-sm border-r border-gray-500/30 shadow-inner"
                title={`Process ${block.id} (Start: ${block.start}, End: ${block.end})`}
              >
                {block.id}
              </div>
            );
          })}
        </div>
        
        {/* The Timeline Axis */}
        <div className="flex w-full relative h-6 mt-1 min-w-[600px]">
          {timelineTicks.map(time => {
            const positionPercent = totalDuration > 0 ? (time / totalDuration) * 100 : 0;
            return (
              <div 
                key={time}
                className="absolute top-0 flex flex-col items-center"
                style={{ left: `${positionPercent}%` }}
              >
                <span className="text-gray-500 text-xs">|</span>
                <span className="text-gray-700 text-xs font-medium -translate-x-1/2">
                  {time}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  );
};

/**
 * Component to display the results table and averages
 */
const AlgorithmOutput = ({ result, title }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  if (!result) return null;

  const { processStats, avgWaitingTime, avgTurnaroundTime, ganttChart } = result;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold text-gray-800">{title} Results</h2>
        <Button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="text-gray-600 hover:bg-gray-100 p-2 rounded-full"
        >
          {isCollapsed ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
        </Button>
      </div>

      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 lg:grid-cols-1 gap-8 mb-8">
              {/* --- Gantt Chart --- */}
              <GanttChart data={ganttChart} />
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* --- Averages --- */}
                <Card className="md:col-span-1">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Averages</h3>
                  <div className="space-y-4">
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <p className="text-sm font-medium text-blue-700">Avg. Waiting Time</p>
                      <p className="text-3xl font-bold text-blue-900">
                        {avgWaitingTime.toFixed(2)}
                      </p>
                    </div>
                    <div className="p-4 bg-green-50 rounded-lg">
                      <p className="text-sm font-medium text-green-700">Avg. Turnaround Time</p>
                      <p className="text-3xl font-bold text-green-900">
                        {avgTurnaroundTime.toFixed(2)}
                      </p>
                    </div>
                  </div>
                </Card>
                
                {/* --- Results Table --- */}
                <Card className="md:col-span-2">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">
                    Process Statistics
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full min-w-max">
                      <thead className="bg-gray-100">
                        <tr>
                          {['ID', 'AT', 'BT', 'Pri.', 'CT', 'TAT', 'WT'].map((h) => (
                            <th
                              key={h}
                              className="p-3 text-left text-sm font-semibold text-gray-600"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {processStats.map((p) => (
                          <tr key={p.id} className="hover:bg-gray-50">
                            <td className="p-3 text-sm font-medium text-gray-800">{p.id}</td>
                            <td className="p-3 text-sm text-gray-600">{p.arrival}</td>
                            <td className="p-3 text-sm text-gray-600">{p.burst}</td>
                            <td className="p-3 text-sm text-gray-600">{p.priority}</td>
                            <td className="p-3 text-sm text-gray-600">{p.completionTime}</td>
                            <td className="p-3 text-sm text-gray-600">{p.turnaroundTime}</td>
                            <td className="p-3 text-sm text-gray-600">{p.waitingTime}</td>
          
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <hr className="my-8 border-t-2 border-gray-200" />
    </motion.div>
  );
};

/**
 * Component for the Comparison Chart
 */
const ComparisonChart = ({ results }) => {
  const chartData = useMemo(() => {
    return [
      {
        name: 'Avg. Waiting Time',
        SJF: results.sjf ? results.sjf.avgWaitingTime.toFixed(2) : 0,
        RR: results.rr ? results.rr.avgWaitingTime.toFixed(2) : 0,
        Priority: results.priority ? results.priority.avgWaitingTime.toFixed(2) : 0,
      },
      {
        name: 'Avg. Turnaround Time',
        SJF: results.sjf ? results.sjf.avgTurnaroundTime.toFixed(2) : 0,
        RR: results.rr ? results.rr.avgTurnaroundTime.toFixed(2) : 0,
        Priority: results.priority ? results.priority.avgTurnaroundTime.toFixed(2) : 0,
      },
    ];
  }, [results]);

  if (!results.sjf && !results.rr && !results.priority) {
    return (
      <Card>
        <h2 className="text-3xl font-bold text-gray-800 mb-6">Comparison</h2>
        <p className="text-center text-gray-500">
          Run the algorithms to see a comparison chart.
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <h2 className="text-3xl font-bold text-gray-800 mb-6">
        Algorithm Comparison
      </h2>
      <div style={{ width: '100%', height: 400 }}>
        <ResponsiveContainer>
          <BarChart
            data={chartData}
            margin={{
              top: 5,
              right: 30,
              left: 20,
              bottom: 5,
            }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="SJF" fill="#8884d8" />
            <Bar dataKey="RR" fill="#82ca9d" />
            <Bar dataKey="Priority" fill="#ffc658" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};

/**
 * Main App Component
 */
const App = () => {
  const [activeTab, setActiveTab] = useState('SJF'); // 'SJF', 'RR', 'PRIORITY', 'COMPARE'
  const [processes, setProcesses] = useState([
    { id: 1, arrival: 0, burst: 8, priority: 3 },
    { id: 2, arrival: 1, burst: 4, priority: 1 },
    { id: 3, arrival: 2, burst: 9, priority: 4 },
    { id: 4, arrival: 3, burst: 5, priority: 2 },
  ]);
  const [timeQuantum, setTimeQuantum] = useState(4);
  const [results, setResults] = useState({
    sjf: null,
    rr: null,
    priority: null,
  });

  const handleRunAll = () => {
    if(processes.length === 0) {
      console.warn("Please add at least one process.");
      // In a real app, show a modal or toast notification
      return;
    }
    
    // Create a fresh copy for each algorithm
    const pCopy1 = JSON.parse(JSON.stringify(processes));
    const pCopy2 = JSON.parse(JSON.stringify(processes));
    const pCopy3 = JSON.parse(JSON.stringify(processes));

    setResults({
      sjf: runSJF(pCopy1),
      rr: runRoundRobin(pCopy2, timeQuantum),
      priority: runPriority(pCopy3),
    });
    
    // Switch to comparison tab after running all
    setActiveTab('COMPARE');
  };

  const tabs = [
    { id: 'SJF', label: 'Shortest Job First (SJF)' },
    { id: 'RR', label: 'Round Robin (RR)' },
    { id: 'PRIORITY', label: 'Priority (Non-Preemptive)' },
    { id: 'COMPARE', label: 'Compare All', icon: BarChart2 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-inter">
      <Navbar />
      <main className="max-w-7xl mx-auto p-4 md:p-8">
        
        {/* --- Tab Navigation --- */}
        <div className="mb-8">
          <div className="flex flex-wrap space-x-1 sm:space-x-2 border-b-2 border-gray-200">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-3 px-3 sm:px-5 font-semibold rounded-t-lg transition-all duration-200 outline-none -mb-0.5 ${
                  activeTab === tab.id
                    ? 'border-b-4 border-blue-600 text-blue-600'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                }`}
              >
                {tab.icon && <tab.icon size={18} />}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* --- Process Input Section --- */}
        <ProcessInput
          processes={processes}
          setProcesses={setProcesses}
          activeTab={activeTab}
          timeQuantum={timeQuantum}
          setTimeQuantum={setTimeQuantum}
          onRunAll={handleRunAll}
        />

        {/* --- Output Section --- */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'SJF' && (
              <AlgorithmOutput result={results.sjf} title="Shortest Job First (SJF)" />
            )}
            {activeTab === 'RR' && (
              <AlgorithmOutput result={results.rr} title="Round Robin (RR)" />
            )}
            {activeTab === 'PRIORITY' && (
              <AlgorithmOutput result={results.priority} title="Priority (Non-Preemptive)" />
            )}
            {activeTab === 'COMPARE' && (
              <ComparisonChart results={results} />
            )}
          </motion.div>
        </AnimatePresence>
        
        {/* Show all results if they exist, regardless of tab, for comparison */}
        {activeTab !== 'COMPARE' && (
          <div className="mt-8 space-y-8">
             {activeTab !== 'SJF' && results.sjf && (
                <AlgorithmOutput result={results.sjf} title="Shortest Job First (SJF)" />
             )}
             {activeTab !== 'RR' && results.rr && (
                <AlgorithmOutput result={results.rr} title="Round Robin (RR)" />
             )}
             {activeTab !== 'PRIORITY' && results.priority && (
                <AlgorithmOutput result={results.priority} title="Priority (Non-Preemptive)" />
             )}
          </div>
        )}

      </main>
      <Footer />
    </div>
  );
};

// Render the app
// This is the standard entry point for a React app.
// const rootElement = document.getElementById('root');
// if (rootElement) {
//   // REVERT to legacy 'render' method.
//   // The 'createRoot' (React 18) API seems to cause conflicts in this environment.
//   // A React 17-style render is more stable, even if it produces a console warning.
//   render(<App />, rootElement);
// } else {
//   // Fallback for environments without a 'root' div
//   console.warn("Could not find root element, rendering to body.");
//   render(<App />, document.body);
// }

export default App;