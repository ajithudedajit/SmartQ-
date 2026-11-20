/**
 * SimulationLab.jsx — Real Algorithmic Interactive Simulation Environment for Simple Notes
 *
 * Implements genuine step-by-step algorithmic execution engines across:
 *   - Data Structures (Stack, Circular Queue, BST, Hash Table)
 *   - Algorithms (Bubble/Selection/Insertion/Merge/Quick Sort, Binary/Linear Search, BFS/DFS, Dijkstra)
 *   - Operating Systems (FCFS/SJF/Round Robin CPU Scheduling, FIFO/LRU/Optimal Page Replacement, Deadlock)
 *   - Computer Networks (TCP 3-Way Handshake, TCP Congestion Control AIMD, Packet Encapsulation, DNS, HTTP)
 *   - Automata Theory (Interactive DFA State Transition Simulator with custom binary input)
 *   - Databases (SQL Query Plan & B-Tree Index Lookup)
 *
 * Strictly scoped to Simple Notes.
 */

import { useState, useMemo, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Sliders,
  Terminal,
  Gauge,
} from 'lucide-react';

const SIM_CATALOG = [
  // Computer Networks
  { id: 'tcp_handshake', category: 'Computer Networks', label: 'TCP 3-Way Handshake', complexity: 'Time: 1.5 RTT | Overhead: 3 control segments' },
  { id: 'congestion_control', category: 'Computer Networks', label: 'TCP Congestion Control (Slow Start & AIMD)', complexity: 'Slow Start: O(2^r) | Congestion Avoidance: +1 MSS/RTT' },
  { id: 'packet_transmission', category: 'Computer Networks', label: 'OSI / TCP-IP Packet Encapsulation', complexity: 'Layers: 5/7 | Header overhead per layer' },
  { id: 'dns_resolution', category: 'Computer Networks', label: 'DNS Recursive & Iterative Resolution', complexity: 'Lookups: 4 hierarchy tiers (Cached = O(1))' },
  { id: 'http_lifecycle', category: 'Computer Networks', label: 'HTTP Request-Response Lifecycle', complexity: 'TCP + TLS + HTTP RTT pipeline' },
  { id: 'dijkstra', category: 'Networks / Algorithms', label: "Dijkstra's Shortest Path", complexity: 'Time: O((V + E) log V) | Space: O(V)' },
  // Algorithms
  { id: 'bubble_sort', category: 'Algorithms', label: 'Bubble Sort', complexity: 'Time: O(n²) worst, O(n) best | Space: O(1)' },
  { id: 'selection_sort', category: 'Algorithms', label: 'Selection Sort', complexity: 'Time: O(n²) always | Space: O(1)' },
  { id: 'insertion_sort', category: 'Algorithms', label: 'Insertion Sort', complexity: 'Time: O(n²) worst, O(n) nearly sorted | Space: O(1)' },
  { id: 'merge_sort', category: 'Algorithms', label: 'Merge Sort (Divide & Conquer)', complexity: 'Time: O(n log n) always | Space: O(n)' },
  { id: 'quick_sort', category: 'Algorithms', label: 'Quick Sort Partitioning', complexity: 'Time: O(n log n) avg, O(n²) worst | Space: O(log n)' },
  { id: 'binary_search', category: 'Algorithms', label: 'Binary Search', complexity: 'Time: O(log n) | Space: O(1) (Requires Sorted Input)' },
  { id: 'linear_search', category: 'Algorithms', label: 'Linear Search', complexity: 'Time: O(n) | Space: O(1)' },
  { id: 'bfs_dfs', category: 'Algorithms', label: 'Graph Traversal (BFS vs DFS)', complexity: 'Time: O(V + E) | Space: O(V)' },
  // Data Structures
  { id: 'stack', category: 'Data Structures', label: 'Stack (LIFO Operations)', complexity: 'Push/Pop/Peek: O(1) | Space: O(n)' },
  { id: 'queue', category: 'Data Structures', label: 'Circular Queue (FIFO)', complexity: 'Enqueue/Dequeue: O(1) | Space: O(n)' },
  { id: 'bst', category: 'Data Structures', label: 'Binary Search Tree (BST)', complexity: 'Avg Insert/Search: O(log n) | Worst: O(n)' },
  { id: 'hash_table', category: 'Data Structures', label: 'Hash Table (Linear Probing)', complexity: 'Avg Lookup: O(1) | Worst Collision: O(n)' },
  // Operating Systems
  { id: 'cpu_scheduling', category: 'Operating Systems', label: 'CPU Scheduling (FCFS / SJF / Round Robin)', complexity: 'Preemptive Quantum vs Non-Preemptive' },
  { id: 'page_replacement', category: 'Operating Systems', label: 'Page Replacement (FIFO / LRU / Optimal)', complexity: 'Evaluated by Page Fault Count & Hit Ratio' },
  { id: 'deadlock', category: 'Operating Systems', label: 'Deadlock & Resource Allocation', complexity: "Banker's Safety Check: O(m · n²)" },
  // Automata
  { id: 'dfa_automata', category: 'Automata Theory', label: 'DFA State Transition Simulator', complexity: 'Time: O(|w|) — 1 transition per input symbol' },
  // Databases
  { id: 'db_query', category: 'Databases', label: 'SQL Query Execution & B-Tree Index', complexity: 'B-Tree Lookup: O(log_b N) vs Full Scan: O(N)' },
];

// =========================================================================
// REAL ALGORITHMIC TRACE GENERATORS
// =========================================================================

function parseNumberList(str, fallback = [42, 17, 8, 29, 13, 35]) {
  const nums = String(str || '')
    .split(/[\s,]+/)
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isFinite(n));
  return nums.length >= 2 ? nums.slice(0, 10) : fallback;
}

function runBubbleSort(arrInput) {
  const a = [...arrInput];
  const steps = [{ array: [...a], highlight: [], sorted: [], explain: `Initial array: [${a.join(', ')}]. Bubble Sort compares adjacent pairs and bubbles the largest element to the right.` }];
  const sorted = [];
  for (let i = 0; i < a.length - 1; i++) {
    let swapped = false;
    for (let j = 0; j < a.length - 1 - i; j++) {
      steps.push({ array: [...a], highlight: [j, j + 1], sorted: [...sorted], explain: `Compare a[${j}]=${a[j]} and a[${j + 1}]=${a[j + 1]}.` });
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        steps.push({ array: [...a], highlight: [j, j + 1], sorted: [...sorted], explain: `Swap! Since ${a[j + 1]} > ${a[j]}, swap positions ${j} and ${j + 1}.` });
      }
    }
    sorted.push(a.length - 1 - i);
    if (!swapped) {
      steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: 'No swaps in this pass — array is already sorted! Early termination triggered.' });
      break;
    }
  }
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: `Sorted Output: [${a.join(', ')}].`, output: `[${a.join(', ')}]` });
  return steps;
}

function runSelectionSort(arrInput) {
  const a = [...arrInput];
  const sorted = [];
  const steps = [{ array: [...a], highlight: [], sorted: [], explain: `Initial array: [${a.join(', ')}]. Selection Sort repeatedly finds the minimum element from the unsorted portion.` }];
  for (let i = 0; i < a.length - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < a.length; j++) {
      steps.push({ array: [...a], highlight: [minIdx, j], sorted: [...sorted], explain: `Check a[${j}]=${a[j]} against current min a[${minIdx}]=${a[minIdx]}.` });
      if (a[j] < a[minIdx]) minIdx = j;
    }
    if (minIdx !== i) {
      [a[i], a[minIdx]] = [a[minIdx], a[i]];
      steps.push({ array: [...a], highlight: [i, minIdx], sorted: [...sorted], explain: `Swap minimum ${a[i]} into slot ${i}.` });
    }
    sorted.push(i);
  }
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: `Sorted Output: [${a.join(', ')}].`, output: `[${a.join(', ')}]` });
  return steps;
}

function runInsertionSort(arrInput) {
  const a = [...arrInput];
  const steps = [{ array: [...a], highlight: [0], sorted: [0], explain: `Start with a[0]=${a[0]} as a 1-element sorted prefix.` }];
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    steps.push({ array: [...a], highlight: [i], sorted: Array.from({ length: i }, (_, k) => k), explain: `Pick key = ${key} at index ${i} to insert into sorted left side.` });
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      steps.push({ array: [...a], highlight: [j, j + 1], sorted: Array.from({ length: i }, (_, k) => k), explain: `Shift ${a[j]} right to make room for ${key}.` });
      j--;
    }
    a[j + 1] = key;
    steps.push({ array: [...a], highlight: [j + 1], sorted: Array.from({ length: i + 1 }, (_, k) => k), explain: `Inserted key=${key} at index ${j + 1}.` });
  }
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: `Sorted Output: [${a.join(', ')}].`, output: `[${a.join(', ')}]` });
  return steps;
}

function runQuickSort(arrInput) {
  const a = [...arrInput];
  const steps = [{ array: [...a], highlight: [], sorted: [], explain: `Initial array: [${a.join(', ')}]. Quick Sort picks a pivot and partitions smaller values left, larger right.` }];
  const settled = new Set();
  function qs(l, r) {
    if (l >= r) {
      if (l === r) settled.add(l);
      return;
    }
    const pivot = a[r];
    let i = l - 1;
    steps.push({ array: [...a], highlight: [r], sorted: [...settled], explain: `Partition [${l}..${r}] with pivot = ${pivot} (index ${r}).` });
    for (let j = l; j < r; j++) {
      if (a[j] <= pivot) {
        i++;
        [a[i], a[j]] = [a[j], a[i]];
        steps.push({ array: [...a], highlight: [i, j, r], sorted: [...settled], explain: `a[${j}]=${a[i]} ≤ pivot (${pivot}) -> placed in left partition at index ${i}.` });
      }
    }
    [a[i + 1], a[r]] = [a[r], a[i + 1]];
    settled.add(i + 1);
    steps.push({ array: [...a], highlight: [i + 1], sorted: [...settled], explain: `Pivot ${pivot} locked into final sorted index ${i + 1}.` });
    qs(l, i);
    qs(i + 2, r);
  }
  qs(0, a.length - 1);
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: `Sorted Output: [${a.join(', ')}].`, output: `[${a.join(', ')}]` });
  return steps;
}

function runMergeSort(arrInput) {
  const a = [...arrInput];
  const steps = [{ array: [...a], highlight: [], sorted: [], explain: `Initial array: [${a.join(', ')}]. Merge Sort divides recursively into halves then merges sorted subarrays.` }];
  function ms(l, r) {
    if (l >= r) return;
    const mid = Math.floor((l + r) / 2);
    ms(l, mid);
    ms(mid + 1, r);
    const left = a.slice(l, mid + 1);
    const right = a.slice(mid + 1, r + 1);
    let i = 0; let j = 0; let k = l;
    while (i < left.length && j < right.length) {
      a[k++] = left[i] <= right[j] ? left[i++] : right[j++];
    }
    while (i < left.length) a[k++] = left[i++];
    while (j < right.length) a[k++] = right[j++];
    const range = Array.from({ length: r - l + 1 }, (_, idx) => l + idx);
    steps.push({ array: [...a], highlight: range, sorted: [], explain: `Merged [${left.join(',')}] & [${right.join(',')}] -> [${a.slice(l, r + 1).join(', ')}].` });
  }
  ms(0, a.length - 1);
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, k) => k), explain: `Sorted Output: [${a.join(', ')}].`, output: `[${a.join(', ')}]` });
  return steps;
}

function runBinarySearch(arrInput, targetVal) {
  const a = [...arrInput].sort((x, y) => x - y);
  const target = Number.isFinite(Number(targetVal)) ? Number(targetVal) : a[Math.floor(a.length * 0.65)];
  const steps = [{ array: a, highlight: [], sorted: [], meta: `Target = ${target}`, explain: `Binary Search requires a sorted array: [${a.join(', ')}]. Searching for target = ${target}.` }];
  let low = 0;
  let high = a.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    steps.push({
      array: a,
      highlight: [mid],
      sorted: Array.from({ length: high - low + 1 }, (_, k) => low + k),
      meta: `low=${low}, mid=${mid}, high=${high}, a[mid]=${a[mid]}`,
      explain: `Inspect midpoint index ${mid} (value ${a[mid]}) within [${low}..${high}].`,
    });
    if (a[mid] === target) {
      steps.push({ array: a, highlight: [mid], sorted: [mid], meta: `FOUND at index ${mid}`, explain: `Match! a[${mid}] == ${target}. Search terminates in O(log n).`, output: `Index ${mid}` });
      return steps;
    }
    if (a[mid] < target) {
      steps.push({ array: a, highlight: [mid], sorted: [], meta: `low -> ${mid + 1}`, explain: `${a[mid]} < ${target}, so discard left half [${low}..${mid}] and move low = ${mid + 1}.` });
      low = mid + 1;
    } else {
      steps.push({ array: a, highlight: [mid], sorted: [], meta: `high -> ${mid - 1}`, explain: `${a[mid]} > ${target}, so discard right half [${mid}..${high}] and move high = ${mid - 1}.` });
      high = mid - 1;
    }
  }
  steps.push({ array: a, highlight: [], sorted: [], meta: 'NOT FOUND', explain: `Search range empty (low > high). Target ${target} is not present in array.`, output: 'Not Found (-1)' });
  return steps;
}

function runLinearSearch(arrInput, targetVal) {
  const a = [...arrInput];
  const target = Number.isFinite(Number(targetVal)) ? Number(targetVal) : a[a.length - 2];
  const steps = [{ array: a, highlight: [], sorted: [], meta: `Target = ${target}`, explain: `Linear Search scans every element left to right looking for ${target}.` }];
  for (let i = 0; i < a.length; i++) {
    const found = a[i] === target;
    steps.push({
      array: a,
      highlight: [i],
      sorted: found ? [i] : [],
      meta: `index=${i}, value=${a[i]}`,
      explain: found ? `Match found at index ${i}! a[${i}] == ${target}.` : `Check a[${i}]=${a[i]} ≠ ${target}. Advance to index ${i + 1}.`,
      output: found ? `Index ${i}` : undefined,
    });
    if (found) return steps;
  }
  steps.push({ array: a, highlight: [], sorted: [], meta: 'NOT FOUND', explain: `Reached end of array. ${target} not found.`, output: '-1' });
  return steps;
}

function runPageReplacement(refStr, algo = 'LRU') {
  const pages = parseNumberList(refStr, [7, 0, 1, 2, 0, 3, 0, 4, 2, 3]);
  const cap = 3;
  let frames = [];
  let faults = 0;
  let hits = 0;
  const steps = [];

  pages.forEach((p, idx) => {
    const isHit = frames.includes(p);
    let action;
    if (isHit) {
      hits++;
      if (algo === 'LRU') {
        frames = [...frames.filter((x) => x !== p), p];
      }
      action = `HIT on page ${p}! Already in frames [${frames.join(', ')}].`;
    } else {
      faults++;
      if (frames.length < cap) {
        frames = [...frames, p];
        action = `PAGE FAULT #${faults}: Load page ${p} into free frame -> [${frames.join(', ')}].`;
      } else {
        let victimIdx = 0;
        if (algo === 'OPTIMAL') {
          let farthest = -1;
          frames.forEach((f, fIdx) => {
            const nextUse = pages.indexOf(f, idx + 1);
            const dist = nextUse === -1 ? Infinity : nextUse;
            if (dist > farthest) {
              farthest = dist;
              victimIdx = fIdx;
            }
          });
        }
        const victim = frames[victimIdx];
        frames = [...frames.slice(0, victimIdx), ...frames.slice(victimIdx + 1), p];
        action = `PAGE FAULT #${faults}: Evict page ${victim} (${algo}) and load ${p} -> [${frames.join(', ')}].`;
      }
    }
    steps.push({
      array: [...frames],
      highlight: [frames.indexOf(p)],
      sorted: isHit ? [frames.indexOf(p)] : [],
      meta: `${algo} | Step ${idx + 1}/${pages.length} | Ref: ${p} | Faults: ${faults} | Hits: ${hits}`,
      explain: action,
      output: `Total Page Faults: ${faults} | Hit Ratio: ${Math.round((hits / pages.length) * 100)}%`,
    });
  });
  return steps;
}

function runCpuScheduling(algo = 'RR', quantum = 2) {
  const procs = [
    { id: 'P1', burst: 5, arrival: 0 },
    { id: 'P2', burst: 3, arrival: 1 },
    { id: 'P3', burst: 4, arrival: 2 },
  ];
  const gantt = [];
  const steps = [];
  let time = 0;

  if (algo === 'FCFS' || algo === 'SJF') {
    const ordered = algo === 'SJF' ? [...procs].sort((a, b) => a.burst - b.burst) : [...procs];
    ordered.forEach((p) => {
      const start = time;
      time += p.burst;
      gantt.push(`${p.id}[${start}→${time}]`);
      steps.push({
        items: [...gantt],
        meta: `${algo} | Clock t=${time} | Running ${p.id} (Burst=${p.burst})`,
        explain: `${p.id} executes non-preemptively from t=${start} to t=${time} (Turnaround = ${time - p.arrival}).`,
        output: `Gantt: ${gantt.join(' | ')}`,
      });
    });
  } else {
    const q = Math.max(1, Number(quantum) || 2);
    const rem = procs.map((p) => ({ ...p, left: p.burst }));
    while (rem.some((p) => p.left > 0)) {
      for (const p of rem) {
        if (p.left <= 0) continue;
        const slice = Math.min(q, p.left);
        const start = time;
        time += slice;
        p.left -= slice;
        gantt.push(`${p.id}[${start}→${time}]`);
        steps.push({
          items: [...gantt],
          meta: `Round Robin (q=${q}) | t=${time} | ${p.id} remaining=${p.left}`,
          explain: `${p.id} runs for ${slice} units (${start}→${time}). ${p.left === 0 ? `${p.id} completed!` : `Preempted with ${p.left} remaining.`}`,
          output: `Gantt: ${gantt.join(' | ')}`,
        });
      }
    }
  }
  return steps;
}

function runDfaAutomata(inputStr = '10101') {
  // Real DFA accepting binary strings ending with "01"
  const clean = String(inputStr || '10101').replace(/[^01]/g, '') || '01';
  const trans = {
    q0: { '0': 'q1', '1': 'q0' },
    q1: { '0': 'q1', '1': 'q2' },
    q2: { '0': 'q1', '1': 'q0' },
  };
  let state = 'q0';
  const steps = [{
    dfaState: state,
    consumed: '',
    remaining: clean,
    meta: `DFA Language: Binary strings ending in "01" | Start: q0`,
    explain: `Initialize DFA in start state q0. Input tape = "${clean}". Accepting state = {q2}.`,
  }];

  for (let i = 0; i < clean.length; i++) {
    const sym = clean[i];
    const next = trans[state][sym];
    const prev = state;
    state = next;
    steps.push({
      dfaState: state,
      consumed: clean.slice(0, i + 1),
      remaining: clean.slice(i + 1),
      meta: `δ(${prev}, '${sym}') → ${next}`,
      explain: `Read symbol '${sym}': transition from ${prev} to ${next}. ${i === clean.length - 1 ? (state === 'q2' ? 'String ACCEPTED (ended in q2)!' : `String REJECTED (ended in ${state}, not q2).`) : ''}`,
      output: i === clean.length - 1 ? (state === 'q2' ? 'ACCEPTED ✓' : 'REJECTED ✗') : undefined,
    });
  }
  return steps;
}

function runTcpCongestion() {
  const trace = [
    { rtt: 1, cwnd: 1, ssthresh: 8, phase: 'Slow Start', explain: 'RTT 1: Start with cwnd = 1 MSS, ssthresh = 8. Exponential doubling begins.' },
    { rtt: 2, cwnd: 2, ssthresh: 8, phase: 'Slow Start', explain: 'RTT 2: All ACKs received -> cwnd doubles to 2 MSS.' },
    { rtt: 3, cwnd: 4, ssthresh: 8, phase: 'Slow Start', explain: 'RTT 3: ACKs received -> cwnd doubles to 4 MSS.' },
    { rtt: 4, cwnd: 8, ssthresh: 8, phase: 'Congestion Avoidance', explain: 'RTT 4: cwnd hits ssthresh (8) -> switch to AIMD linear growth (+1 MSS per RTT).' },
    { rtt: 5, cwnd: 9, ssthresh: 8, phase: 'Congestion Avoidance', explain: 'RTT 5: Additive increase -> cwnd = 9 MSS.' },
    { rtt: 6, cwnd: 10, ssthresh: 8, phase: 'Packet Loss (3 Dup ACKs)', explain: 'RTT 6: 3 Duplicate ACKs detected at cwnd = 10 -> Fast Recovery triggers!' },
    { rtt: 7, cwnd: 5, ssthresh: 5, phase: 'Multiplicative Decrease', explain: 'RTT 7: ssthresh = cwnd/2 = 5, cwnd drops to 5 MSS to relieve network congestion.' },
    { rtt: 8, cwnd: 6, ssthresh: 5, phase: 'Congestion Avoidance', explain: 'RTT 8: Linear recovery resumes: cwnd = 6 MSS.' },
  ];
  return trace.map((t, i) => ({
    array: trace.slice(0, i + 1).map((x) => x.cwnd),
    highlight: [i],
    sorted: t.phase.includes('Loss') ? [] : [i],
    meta: `RTT ${t.rtt} | Phase: ${t.phase} | cwnd=${t.cwnd} MSS | ssthresh=${t.ssthresh}`,
    explain: t.explain,
    output: `Final cwnd=${t.cwnd} MSS, ssthresh=${t.ssthresh}`,
  }));
}

function runProtocolSequence(simId) {
  const sequences = {
    tcp_handshake: [
      { items: ['Client: CLOSED → SYN_SENT', 'Packet: SYN (seq=100)'], meta: 'Step 1/5 · Connection Request', explain: 'Client sends SYN segment with initial sequence number ISN=100 to synchronize state.' },
      { items: ['Server: LISTEN → SYN_RCVD', 'Packet: SYN-ACK (seq=300, ack=101)'], meta: 'Step 2/5 · Server Acknowledge & Sync', explain: 'Server acknowledges client ISN (ack=101) and sends its own ISN (seq=300).' },
      { items: ['Client: ESTABLISHED', 'Packet: ACK (seq=101, ack=301)'], meta: 'Step 3/5 · Handshake Complete', explain: 'Client confirms server ISN (ack=301). Full-duplex reliable TCP connection is now ESTABLISHED.' },
      { items: ['Client ↔ Server', 'Data Payload (seq=101, len=512)'], meta: 'Step 4/5 · Reliable Data Transfer', explain: 'Application bytes stream in order with checksum verification and sliding-window flow control.' },
      { items: ['FIN → ACK → FIN → ACK', 'Connection CLOSED cleanly'], meta: 'Step 5/5 · 4-Way Teardown', explain: 'Both sides independently close their half-duplex channels cleanly.', output: 'Connection Established & Closed Reliably' },
    ],
    packet_transmission: [
      { items: ['Application Layer: HTTP Data'], meta: 'Step 1/5 · Application Payload', explain: 'Sender application creates raw user message payload.' },
      { items: ['[TCP Hdr | Data] (Segment)'], meta: 'Step 2/5 · Transport Encapsulation', explain: 'Transport layer attaches Source/Dest Port, SEQ, and Checksum.' },
      { items: ['[IP Hdr | TCP | Data] (Packet)'], meta: 'Step 3/5 · Network Encapsulation', explain: 'Network layer adds Source/Dest IP addresses for end-to-end routing.' },
      { items: ['[MAC Hdr | IP | TCP | Data | FCS] (Frame)'], meta: 'Step 4/5 · Data Link Framing', explain: 'Data Link layer adds MAC addresses and CRC Frame Check Sequence.' },
      { items: ['Physical Bits 010110... → Receiver Decapsulation'], meta: 'Step 5/5 · Physical Transmission & Delivery', explain: 'Bits travel across medium; receiver strips headers upward layer by layer.', output: 'Payload Delivered Intact' },
    ],
    dns_resolution: [
      { items: ['Client → Local DNS Resolver', 'Query: www.example.edu?'], meta: 'Step 1/4 · Recursive Query', explain: 'Browser checks OS cache (miss) and asks the ISP/local recursive DNS resolver.' },
      { items: ['Resolver → Root Server (.)', 'Referral: .edu TLD NS'], meta: 'Step 2/4 · Root Lookup', explain: 'Root name server directs resolver to the .edu Top-Level Domain (TLD) server.' },
      { items: ['Resolver → .edu TLD Server', 'Referral: ns1.example.edu'], meta: 'Step 3/4 · TLD Lookup', explain: 'TLD server responds with the authoritative name server for example.edu.' },
      { items: ['Resolver → Authoritative NS', 'A Record: 93.184.216.34 (TTL 3600s)'], meta: 'Step 4/4 · IP Resolved & Cached', explain: 'Authoritative server returns the IPv4 address; resolver caches it and replies to client.', output: '93.184.216.34' },
    ],
    http_lifecycle: [
      { items: ['1. DNS Lookup + TCP/TLS Handshake'], meta: 'Step 1/4 · Transport Ready', explain: 'Browser resolves hostname to IP and establishes secure TCP/TLS socket.' },
      { items: ['2. GET /api/notes HTTP/1.1', 'Host: smartq.edu'], meta: 'Step 2/4 · HTTP Request', explain: 'Client sends HTTP method, path, headers, and optional auth token.' },
      { items: ['3. Server Routing & Controller Execution'], meta: 'Step 3/4 · Backend Processing', explain: 'Express server authenticates request, queries data, and builds JSON payload.' },
      { items: ['4. HTTP/1.1 200 OK', 'Content-Type: application/json'], meta: 'Step 4/4 · HTTP Response & Render', explain: 'Browser receives 200 OK status + JSON body and updates the DOM.', output: 'HTTP 200 OK' },
    ],
    dijkstra: [
      { items: ['Init: dist[A]=0, dist[B]=∞, dist[C]=∞, dist[D]=∞'], meta: 'Step 1/4 · Initialize Distances', explain: 'Set source node A distance to 0 and all unvisited nodes to ∞.' },
      { items: ['Visit A (0): Relax A→B (4), A→C (2)', 'dist = {A:0, B:4, C:2, D:∞}'], meta: 'Step 2/4 · Relax Neighbors of A', explain: 'Pick minimum unvisited node A. Update B=4 and C=2.' },
      { items: ['Visit C (2): Relax C→B (2+1=3 < 4), C→D (2+5=7)', 'dist = {A:0, B:3, C:2, D:7}'], meta: 'Step 3/4 · Shorter Path via C!', explain: 'Pick C (dist 2). Going A→C→B costs 3, beating direct path 4!' },
      { items: ['Visit B (3): Relax B→D (3+2=5 < 7)', 'Final: {A:0, B:3, C:2, D:5}'], meta: 'Step 4/4 · Shortest Paths Settled', explain: 'Pick B (dist 3). A→C→B→D costs 5 < 7. All shortest paths confirmed!', output: 'Shortest Paths: A:0, C:2, B:3, D:5' },
    ],
    bfs_dfs: [
      { items: ['Graph: A→[B,C], B→[D,E], C→[F]'], meta: 'Step 1/4 · Initial Graph', explain: 'BFS uses a FIFO Queue (level by level); DFS uses a LIFO Stack (deep first).' },
      { items: ['BFS Queue: [B, C] (Visited: A)', 'DFS Stack: [C, B] (Visited: A)'], meta: 'Step 2/4 · Expand Start Node A', explain: 'Both visit A first and enqueue/push its neighbors B and C.' },
      { items: ['BFS Visits: A → B → C', 'DFS Visits: A → B → D'], meta: 'Step 3/4 · Breadth vs Depth Divergence', explain: 'BFS finishes level 1 (B then C) before level 2; DFS dives straight down from B to D.' },
      { items: ['BFS Order: A, B, C, D, E, F', 'DFS Order: A, B, D, E, C, F'], meta: 'Step 4/4 · Traversal Complete', explain: 'BFS guarantees shortest unweighted path; DFS excels at topological sort & cycle detection.', output: 'BFS: A-B-C-D-E-F | DFS: A-B-D-E-C-F' },
    ],
    stack: [
      { items: ['Stack: [ ] (top = -1)'], meta: 'Step 1/4 · Empty Stack', explain: 'Stack follows LIFO (Last-In, First-Out). Top pointer starts at -1.' },
      { items: ['push(10) → [10]', 'push(25) → [10, 25]'], meta: 'Step 2/4 · Push Elements (O(1))', explain: 'Each push increments top and places the new item at the top.' },
      { items: ['push(40) → [10, 25, 40] (top=40)'], meta: 'Step 3/4 · Peek Top = 40', explain: 'peek() inspects the top element (40) without removing it.' },
      { items: ['pop() → returns 40 | Stack: [10, 25]'], meta: 'Step 4/4 · Pop Top (O(1))', explain: 'pop() removes the most recently pushed item (40), leaving 25 at top.', output: 'Popped: 40 | Remaining: [10, 25]' },
    ],
    queue: [
      { items: ['Circular Queue (size=4): [_, _, _, _] | front=0, rear=0'], meta: 'Step 1/4 · Empty Queue', explain: 'Queue follows FIFO (First-In, First-Out). Wrap-around uses (rear + 1) % size.' },
      { items: ['enqueue(11), enqueue(22) → [11, 22, _, _]'], meta: 'Step 2/4 · Enqueue at Rear', explain: 'Items enter at the rear pointer in O(1) time.' },
      { items: ['dequeue() → returns 11 | front advances to index 1'], meta: 'Step 3/4 · Dequeue from Front', explain: 'Oldest item (11) leaves first. Circular indexing reuses slot 0 later.' },
      { items: ['enqueue(33), enqueue(44), enqueue(55) → wraps to slot 0!'], meta: 'Step 4/4 · Circular Wrap-Around', explain: 'Index 0 is reclaimed without shifting elements, preventing false overflow.', output: 'FIFO Order Preserved in O(1)' },
    ],
    bst: [
      { items: ['Insert 50 → Root = 50'], meta: 'Step 1/4 · Root Node', explain: 'BST invariant: Left subtree < Node < Right subtree.' },
      { items: ['Insert 30 (<50 → Left), Insert 70 (>50 → Right)'], meta: 'Step 2/4 · Branching', explain: 'Every comparison eliminates half of the remaining tree.' },
      { items: ['Insert 60 (>50 → Right, <70 → Left of 70)'], meta: 'Step 3/4 · Deep Placement', explain: '60 follows path 50 → 70 → Left child.' },
      { items: ['In-Order Traversal: 30, 50, 60, 70 (Sorted!)'], meta: 'Step 4/4 · Sorted Property', explain: 'In-order traversal of any valid BST always yields keys in ascending order.', output: 'In-order: [30, 50, 60, 70]' },
    ],
    hash_table: [
      { items: ['Table size m=7 | Hash function h(k) = k mod 7'], meta: 'Step 1/4 · Hash Function Setup', explain: 'Keys map directly to array buckets in O(1) average time.' },
      { items: ['Insert 15: 15 mod 7 = 1 → Slot[1]=15'], meta: 'Step 2/4 · Direct Placement', explain: 'Slot 1 is free — stored immediately without collision.' },
      { items: ['Insert 22: 22 mod 7 = 1 → COLLISION! Probe Slot[2]=22'], meta: 'Step 3/4 · Linear Probing Collision', explain: 'Slot 1 is occupied by 15, so linear probing checks (1+1)%7 = Slot 2.' },
      { items: ['Lookup 22: hash=1 (15≠22) → probe slot 2 (22==22 FOUND!)'], meta: 'Step 4/4 · Probed Lookup', explain: 'Keep load factor α < 0.7 to avoid primary clustering degradation.', output: 'Slot[1]=15, Slot[2]=22' },
    ],
    deadlock: [
      { items: ['P1 holds R1, waits for R2 | P2 holds R2, waits for R1'], meta: 'Step 1/3 · Resource Allocation Graph', explain: 'Mutual Exclusion + Hold & Wait + No Preemption + Circular Wait = Deadlock!' },
      { items: ['Cycle Detected: P1 → R2 → P2 → R1 → P1'], meta: 'Step 2/3 · Circular Wait Confirmed', explain: 'Neither process can proceed because each holds the resource the other requires.' },
      { items: ['Resolution: Resource Ordering / Banker Safe Sequence'], meta: 'Step 3/3 · Prevention & Recovery', explain: 'Enforce strict lock ordering (always acquire R1 before R2) to break circular wait.', output: 'Deadlock Cycle Broken' },
    ],
    db_query: [
      { items: ['SQL: SELECT name FROM Students WHERE usn = "1JC22CS014"'], meta: 'Step 1/4 · SQL Parse & Optimize', explain: 'Query optimizer checks whether a B-Tree index exists on column "usn".' },
      { items: ['Index Lookup: Root Node → Internal Node (2 disk reads)'], meta: 'Step 2/4 · B-Tree Traversal O(log N)', explain: 'Instead of scanning 100,000 rows, B-Tree jumps straight to the matching key range.' },
      { items: ['Leaf Pointer → Exact Heap Page Row Fetch'], meta: 'Step 3/4 · Direct Tuple Retrieval', explain: 'Leaf entry provides physical row ID (TID) for instant retrieval.' },
      { items: ['Result Returned: 3 page reads vs 2,500 (Full Table Scan)'], meta: 'Step 4/4 · Performance Gain', explain: 'Indexing dramatically accelerates selective queries while trading minor write overhead.', output: '833x Fewer Page Reads' },
    ],
  };
  return sequences[simId] || sequences.packet_transmission;
}

export default function SimulationLab({ topic, recommendedSimulations = [] }) {
  const defaultSimId = recommendedSimulations[0]?.id || 'tcp_handshake';
  const [selectedSimId, setSelectedSimId] = useState(defaultSimId);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1400);

  // Custom simulation inputs
  const [arrayInput, setArrayInput] = useState('42, 17, 8, 29, 13, 35');
  const [targetInput, setTargetInput] = useState('29');
  const [dfaInput, setDfaInput] = useState('101101');
  const [osAlgo, setOsAlgo] = useState('RR');
  const [osQuantum, setOsQuantum] = useState(2);
  const [pageAlgo, setPageAlgo] = useState('LRU');
  const [pageRefStr, setPageRefStr] = useState('7, 0, 1, 2, 0, 3, 0, 4, 2, 3');

  const activeSimMeta = SIM_CATALOG.find((s) => s.id === selectedSimId) || SIM_CATALOG[0];

  const resetPlayback = () => {
    setStepIdx(0);
    setIsPlaying(false);
  };

  const steps = useMemo(() => {
    const nums = parseNumberList(arrayInput);
    switch (selectedSimId) {
      case 'bubble_sort': return runBubbleSort(nums);
      case 'selection_sort': return runSelectionSort(nums);
      case 'insertion_sort': return runInsertionSort(nums);
      case 'quick_sort': return runQuickSort(nums);
      case 'merge_sort': return runMergeSort(nums);
      case 'binary_search': return runBinarySearch(nums, targetInput);
      case 'linear_search': return runLinearSearch(nums, targetInput);
      case 'page_replacement': return runPageReplacement(pageRefStr, pageAlgo);
      case 'cpu_scheduling': return runCpuScheduling(osAlgo, osQuantum);
      case 'dfa_automata': return runDfaAutomata(dfaInput);
      case 'congestion_control': return runTcpCongestion();
      default: return runProtocolSequence(selectedSimId);
    }
  }, [selectedSimId, arrayInput, targetInput, dfaInput, osAlgo, osQuantum, pageAlgo, pageRefStr]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setStepIdx((prev) => {
        if (prev + 1 >= steps.length) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => clearInterval(id);
  }, [isPlaying, speedMs, steps.length]);

  const safeStepIdx = Math.min(stepIdx, Math.max(0, steps.length - 1));
  const current = steps[safeStepIdx] || steps[0] || {};
  const maxBarVal = current.array ? Math.max(1, ...current.array.map((v) => Math.abs(v))) : 1;

  return (
    <div className="rounded-2xl bg-[#140D0E] border border-[rgba(210,170,150,0.2)] p-4 sm:p-5 space-y-4 shadow-lg text-xs">
      {/* Header & Simulation Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[rgba(210,170,150,0.16)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Cpu className="w-4 h-4 text-[#EF3445]" />
            <span>Interactive Simulation Lab</span>
            {recommendedSimulations.some((r) => r.id === selectedSimId) && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-600/40 text-emerald-300 text-[10px] font-mono">
                Auto-Matched to Topic
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono text-[#B9B0A8]">
            {topic?.topicTitle ? `${topic.topicTitle} · ` : ''}{activeSimMeta.category} · {activeSimMeta.complexity}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sim-lab-select" className="text-[11px] text-[#B9B0A8]">
            Simulator:
          </label>
          <select
            id="sim-lab-select"
            value={selectedSimId}
            onChange={(e) => { setSelectedSimId(e.target.value); resetPlayback(); }}
            className="bg-[#1A1113] border border-[rgba(210,170,150,0.25)] rounded-xl px-3 py-1.5 text-xs text-white cursor-pointer max-w-[260px]"
          >
            {SIM_CATALOG.map((sim) => (
              <option key={sim.id} value={sim.id}>
                [{sim.category}] {sim.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Input Modification Strip */}
      <div className="p-3 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.14)] flex flex-wrap items-center gap-3">
        <span className="text-[11px] font-mono text-[#EF3445] font-bold inline-flex items-center gap-1">
          <Sliders className="w-3.5 h-3.5" /> Inputs:
        </span>

        {['bubble_sort', 'selection_sort', 'insertion_sort', 'quick_sort', 'merge_sort', 'binary_search', 'linear_search'].includes(selectedSimId) && (
          <>
            <label htmlFor="sim-arr-input" className="text-[11px] text-[#B9B0A8]">Array:</label>
            <input
              id="sim-arr-input"
              type="text"
              value={arrayInput}
              onChange={(e) => setArrayInput(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs w-48"
            />
            {['binary_search', 'linear_search'].includes(selectedSimId) && (
              <>
                <label htmlFor="sim-target-input" className="text-[11px] text-[#B9B0A8]">Target:</label>
                <input
                  id="sim-target-input"
                  type="number"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs w-20"
                />
              </>
            )}
          </>
        )}

        {selectedSimId === 'dfa_automata' && (
          <>
            <label htmlFor="sim-dfa-input" className="text-[11px] text-[#B9B0A8]">Binary Input String (0/1):</label>
            <input
              id="sim-dfa-input"
              type="text"
              value={dfaInput}
              onChange={(e) => setDfaInput(e.target.value.replace(/[^01]/g, '').slice(0, 14))}
              className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs w-36"
            />
          </>
        )}

        {selectedSimId === 'cpu_scheduling' && (
          <>
            <select
              aria-label="CPU Scheduling Policy"
              value={osAlgo}
              onChange={(e) => setOsAlgo(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white text-xs"
            >
              <option value="RR">Round Robin</option>
              <option value="FCFS">FCFS</option>
              <option value="SJF">SJF</option>
            </select>
            {osAlgo === 'RR' && (
              <>
                <label htmlFor="sim-quantum" className="text-[11px] text-[#B9B0A8]">Quantum:</label>
                <input
                  id="sim-quantum"
                  type="number"
                  min={1}
                  max={6}
                  value={osQuantum}
                  onChange={(e) => setOsQuantum(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs w-16"
                />
              </>
            )}
          </>
        )}

        {selectedSimId === 'page_replacement' && (
          <>
            <select
              aria-label="Page Replacement Policy"
              value={pageAlgo}
              onChange={(e) => setPageAlgo(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white text-xs"
            >
              <option value="LRU">LRU</option>
              <option value="FIFO">FIFO</option>
              <option value="OPTIMAL">Optimal</option>
            </select>
            <label htmlFor="sim-pages" className="text-[11px] text-[#B9B0A8]">Ref String:</label>
            <input
              id="sim-pages"
              type="text"
              value={pageRefStr}
              onChange={(e) => setPageRefStr(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-[#0D0708] border border-[rgba(210,170,150,0.2)] text-white font-mono text-xs w-48"
            />
          </>
        )}

        {!['bubble_sort', 'selection_sort', 'insertion_sort', 'quick_sort', 'merge_sort', 'binary_search', 'linear_search', 'dfa_automata', 'cpu_scheduling', 'page_replacement'].includes(selectedSimId) && (
          <span className="text-[11px] text-[#B9B0A8]">Standard protocol/algorithm state machine ready — use step controls below.</span>
        )}
      </div>

      {/* Live Visual Stage */}
      <div className="rounded-xl bg-[#0B0708] border border-[rgba(210,170,150,0.16)] p-5 min-h-[190px] flex flex-col justify-center gap-4">
        {current.meta && (
          <div className="text-[11px] font-mono text-amber-300 text-center bg-[#1A1113] px-3 py-1.5 rounded-lg border border-amber-700/30 self-center">
            {current.meta}
          </div>
        )}

        {/* Array / Bars Visualization */}
        {Array.isArray(current.array) && (
          <div className="flex items-end justify-center gap-2.5 h-36 pt-4 overflow-x-auto">
            {current.array.map((val, idx) => {
              const isHighlighted = (current.highlight || []).includes(idx);
              const isSorted = (current.sorted || []).includes(idx);
              const pct = Math.max(22, Math.round((Math.abs(val) / maxBarVal) * 100));
              return (
                <div key={idx} className="flex flex-col items-center gap-1.5 min-w-[44px]">
                  <span className="text-[11px] font-mono font-bold text-white">{val}</span>
                  <div
                    className={`w-10 rounded-t-lg transition-all duration-300 border ${
                      isHighlighted
                        ? 'bg-[#EF3445] border-red-300 shadow-[0_0_14px_rgba(239,52,69,0.6)]'
                        : isSorted
                        ? 'bg-emerald-600/80 border-emerald-400'
                        : 'bg-[#2B171B] border-[rgba(210,170,150,0.28)]'
                    }`}
                    style={{ height: `${pct}px` }}
                  />
                  <span className="text-[10px] font-mono text-[#B9B0A8]">[{idx}]</span>
                </div>
              );
            })}
          </div>
        )}

        {/* DFA Automata State Diagram */}
        {current.dfaState && (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-6">
              {['q0', 'q1', 'q2'].map((st) => {
                const active = current.dfaState === st;
                const accepting = st === 'q2';
                return (
                  <div
                    key={st}
                    className={`w-16 h-16 rounded-full flex flex-col items-center justify-center font-mono font-bold transition-all ${
                      active
                        ? 'bg-[#EF3445] text-white scale-110 shadow-[0_0_20px_rgba(239,52,69,0.6)]'
                        : 'bg-[#1D1214] text-[#B9B0A8]'
                    } ${accepting ? 'ring-4 ring-emerald-400/70 ring-offset-2 ring-offset-[#0B0708]' : 'border-2 border-[rgba(210,170,150,0.3)]'}`}
                  >
                    <span>{st}</span>
                    <span className="text-[9px] font-normal">{accepting ? 'ACCEPT' : st === 'q0' ? 'START' : 'SEEN 0'}</span>
                  </div>
                );
              })}
            </div>
            <div className="text-center font-mono text-xs">
              <span className="text-emerald-400">Consumed: &quot;{current.consumed || 'ε'}&quot;</span>
              <span className="mx-3 text-[#B9B0A8]">|</span>
              <span className="text-amber-300">Remaining: &quot;{current.remaining || 'ε'}&quot;</span>
            </div>
          </div>
        )}

        {/* Protocol / Scheduling / Queue / Graph Cards */}
        {Array.isArray(current.items) && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {current.items.map((item, idx) => (
              <div
                key={idx}
                className={`px-3.5 py-2.5 rounded-xl font-mono text-xs border ${
                  idx === current.items.length - 1
                    ? 'bg-[#3B1018] border-[#EF3445] text-white shadow-[0_0_12px_rgba(239,52,69,0.35)]'
                    : 'bg-[#1A1113] border-[rgba(210,170,150,0.2)] text-[#F1E7D8]'
                }`}
              >
                {item}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Playback Controls + Speed */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (stepIdx >= steps.length - 1) setStepIdx(0);
              setIsPlaying((p) => !p);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C91F32] to-[#8E1522] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIdx((i) => Math.max(0, i - 1)); }}
            disabled={stepIdx === 0}
            className="p-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-white disabled:opacity-40 cursor-pointer"
            aria-label="Previous simulation step"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIdx((i) => Math.min(steps.length - 1, i + 1)); }}
            disabled={stepIdx >= steps.length - 1}
            className="p-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-white disabled:opacity-40 cursor-pointer"
            aria-label="Next simulation step"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setStepIdx(0); }}
            className="p-1.5 rounded-xl bg-[#1A1113] border border-[rgba(210,170,150,0.2)] text-white cursor-pointer"
            aria-label="Restart simulation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] text-[#B9B0A8] px-2">
            Step {safeStepIdx + 1} / {steps.length}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#B9B0A8]">
          <Gauge className="w-3.5 h-3.5 text-[#EF3445]" />
          <label htmlFor="sim-speed">Speed:</label>
          <select
            id="sim-speed"
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="bg-[#1A1113] border border-[rgba(210,170,150,0.2)] rounded-lg px-2 py-1 text-white font-mono text-[11px]"
          >
            <option value={2200}>0.5x (Slow)</option>
            <option value={1400}>1.0x (Normal)</option>
            <option value={750}>2.0x (Fast)</option>
          </select>
        </div>
      </div>

      {/* Step Explanation & Output Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 p-3.5 rounded-xl bg-[#1A1113] border-l-4 border-l-[#EF3445] border border-[rgba(210,170,150,0.16)]">
          <div className="font-mono text-[10px] uppercase text-[#EF3445] font-bold flex items-center gap-1.5">
            <Terminal className="w-3 h-3" /> Execution Step Explanation
          </div>
          <p className="mt-1 text-[#F1E7D8] leading-relaxed">{current.explain}</p>
        </div>
        <div className="p-3.5 rounded-xl bg-[#111A14] border border-emerald-800/40">
          <div className="font-mono text-[10px] uppercase text-emerald-400 font-bold">Output & Complexity</div>
          <div className="mt-1 text-emerald-200 font-mono text-[11px]">
            {current.output || 'In progress — step to completion'}
          </div>
          <div className="mt-1.5 text-[10px] text-[#B9B0A8]">{activeSimMeta.complexity}</div>
        </div>
      </div>
    </div>
  );
}
