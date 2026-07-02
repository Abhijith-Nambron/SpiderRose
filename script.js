/* ==========================================================================
   Spider Rose Landing Page Interactivity & Simulation Script
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const canvas = document.getElementById('canvas-area');
    const svg = document.getElementById('connection-svg');
    const wireBg = document.getElementById('wire-bg');
    const wireFg = document.getElementById('wire-fg');
    const nodeScraper = document.getElementById('node-scraper');
    const nodeStore = document.getElementById('node-store');
    const btnRun = document.getElementById('btn-run');
    const btnReset = document.getElementById('btn-reset');
    const consoleLogs = document.getElementById('console-logs');
    const consoleExecTime = document.getElementById('console-execution-time');
    const inspectorContent = document.getElementById('inspector-content');
    const inspectorNodeType = document.getElementById('inspector-node-type');
    const lastRunStatus = document.getElementById('last-run-status');

    // State variables
    let activeDragNode = null;
    let dragOffset = { x: 0, y: 0 };
    let selectedNodeId = null; // 'scraper', 'store', or null (workspace)
    let executionState = 'idle'; // 'idle', 'running', 'completed'
    let executionTimeouts = [];

    // Node details data (configurations and outputs)
    const nodeData = {
        scraper: {
            title: "Web Scraper",
            subtitle: "Google Careers Scraper Block",
            badge: "scraper",
            config: `id: scraper
type: web-scraper
url: https://careers.google.com
selector: .job-card
fields:
  title: .job-title
  location: .job-location
  link: a.apply-link`,
            output: `[
  {
    "title": "Software Engineer, Core Infrastructure",
    "location": "Sunnyvale, CA, USA",
    "link": "https://careers.google.com/jobs/results/123..."
  },
  {
    "title": "Developer Relations Engineer, Android",
    "location": "Mountain View, CA, USA",
    "link": "https://careers.google.com/jobs/results/456..."
  },
  {
    "title": "Staff UX Researcher, Gemini Agents",
    "location": "San Francisco, CA, USA",
    "link": "https://careers.google.com/jobs/results/789..."
  }
]`
        },
        store: {
            title: "Store / RAG",
            subtitle: "SQLite Local DB Writer",
            badge: "store",
            config: `id: store
type: store-sqlite
database: ./jobs.db
table: google_jobs
schema:
  title: TEXT
  location: TEXT
  link: TEXT
  scraped_at: TIMESTAMP`,
            output: `sqlite> SELECT count(*) FROM google_jobs;
3 records in table.

sqlite> SELECT title, location FROM google_jobs LIMIT 2;
+-----------------------+-----------------------+
| title                 | location              |
+-----------------------+-----------------------+
| Software Engineer...  | Sunnyvale, CA, USA    |
| Developer Relations...| Mountain View, CA, USA|
+-----------------------+-----------------------+`
        }
    };

    // ==========================================================================
    // 1. SVG Wire Calculation & Drawing
    // ==========================================================================
    function getPortCenter(portId) {
        const port = document.getElementById(portId);
        const dot = port ? port.querySelector('.port-dot') : null;
        const target = dot || port;

        if (!target) return null;

        const canvasRect = canvas.getBoundingClientRect();
        const rect = target.getBoundingClientRect();

        return {
            x: rect.left - canvasRect.left + rect.width / 2,
            y: rect.top - canvasRect.top + rect.height / 2
        };
    }

    function updateConnectionWire() {
        if (!nodeScraper || !nodeStore || !wireBg || !wireFg) return;

        const start = getPortCenter('port-scraper-out');
        const end = getPortCenter('port-store-in');

        if (!start || !end) return;

        const x1 = start.x;
        const y1 = start.y;
        const x2 = end.x;
        const y2 = end.y;
        const deltaX = x2 - x1;
        const deltaY = y2 - y1;
        const isVerticalFlow = Math.abs(deltaY) > Math.abs(deltaX);
        const controlOffset = Math.max(56, Math.max(Math.abs(deltaX), Math.abs(deltaY)) * 0.35);
        const direction = deltaX >= 0 ? 1 : -1;
        const cx1 = isVerticalFlow ? x1 : x1 + controlOffset * direction;
        const cy1 = isVerticalFlow ? y1 + controlOffset : y1;
        const cx2 = isVerticalFlow ? x2 : x2 - controlOffset * direction;
        const cy2 = isVerticalFlow ? y2 - controlOffset : y2;

        const pathData = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

        wireBg.setAttribute('d', pathData);
        wireFg.setAttribute('d', pathData);
    }

    // Call on load and resize
    requestAnimationFrame(updateConnectionWire);
    window.addEventListener('resize', updateConnectionWire);

    // ==========================================================================
    // 2. Node Drag-and-Drop Implementation
    // ==========================================================================
    const draggableNodes = document.querySelectorAll('.draggable-node');
    let activePointerId = null;

    draggableNodes.forEach(node => {
        node.addEventListener('pointerdown', (e) => {
            beginNodeDrag(node, e);
        });
    });

    function beginNodeDrag(node, event) {
        selectNode(node.getAttribute('data-node-id'));

        activeDragNode = node;
        activePointerId = event.pointerId;
        const nodeRect = node.getBoundingClientRect();

        dragOffset.x = event.clientX - nodeRect.left;
        dragOffset.y = event.clientY - nodeRect.top;

        if (node.setPointerCapture) {
            node.setPointerCapture(event.pointerId);
        }

        event.preventDefault();
        event.stopPropagation();
    }

    function moveActiveNode(clientX, clientY) {
        if (!activeDragNode) return;

        const canvasRect = canvas.getBoundingClientRect();

        let newX = clientX - canvasRect.left - dragOffset.x;
        let newY = clientY - canvasRect.top - dragOffset.y;

        // Constraint within canvas boundaries
        const maxX = canvasRect.width - activeDragNode.offsetWidth;
        const maxY = canvasRect.height - activeDragNode.offsetHeight;
        
        newX = Math.max(0, Math.min(newX, maxX));
        newY = Math.max(0, Math.min(newY, maxY));

        activeDragNode.style.left = `${newX}px`;
        activeDragNode.style.top = `${newY}px`;

        updateConnectionWire();
    }

    function endNodeDrag(event) {
        if (!activeDragNode) return;

        if (event && activeDragNode.releasePointerCapture && activePointerId !== null) {
            try {
                activeDragNode.releasePointerCapture(activePointerId);
            } catch (error) {
                // Pointer capture can already be released by the browser on touch cancel.
            }
        }

        activeDragNode = null;
        activePointerId = null;
    }

    document.addEventListener('pointermove', (e) => {
        if (!activeDragNode || e.pointerId !== activePointerId) return;
        moveActiveNode(e.clientX, e.clientY);
        e.preventDefault();
    });

    document.addEventListener('pointerup', endNodeDrag);
    document.addEventListener('pointercancel', endNodeDrag);

    if (!window.PointerEvent) {
        draggableNodes.forEach(node => {
            node.addEventListener('mousedown', (e) => {
                beginNodeDrag(node, e);
            });

            node.addEventListener('touchstart', (e) => {
                const touch = e.touches[0];
                if (!touch) return;
                beginNodeDrag(node, {
                    clientX: touch.clientX,
                    clientY: touch.clientY,
                    pointerId: 'touch',
                    preventDefault: () => e.preventDefault(),
                    stopPropagation: () => e.stopPropagation()
                });
            }, { passive: false });
        });

        document.addEventListener('mousemove', (e) => {
            if (!activeDragNode) return;
            moveActiveNode(e.clientX, e.clientY);
        });

        document.addEventListener('mouseup', endNodeDrag);

        document.addEventListener('touchmove', (e) => {
            if (!activeDragNode) return;
            const touch = e.touches[0];
            if (!touch) return;
            moveActiveNode(touch.clientX, touch.clientY);
            e.preventDefault();
        }, { passive: false });

        document.addEventListener('touchend', endNodeDrag);
    }

    // Deselect nodes when clicking canvas background
    canvas.addEventListener('mousedown', (e) => {
        if (e.target === canvas || e.target.classList.contains('canvas-grid') || e.target.tagName === 'svg' || e.target.tagName === 'path') {
            selectNode(null);
        }
    });

    // ==========================================================================
    // 3. Node Selection & Inspector Panel Updating
    // ==========================================================================
    function selectNode(nodeId) {
        selectedNodeId = nodeId;
        
        // Remove active-node styling from all
        draggableNodes.forEach(node => {
            node.classList.remove('active-node');
        });

        if (nodeId === 'scraper') {
            nodeScraper.classList.add('active-node');
            renderInspectorContent('scraper');
        } else if (nodeId === 'store') {
            nodeStore.classList.add('active-node');
            renderInspectorContent('store');
        } else {
            renderInspectorContent('workspace');
        }
    }

    function renderInspectorContent(view) {
        if (view === 'workspace') {
            inspectorNodeType.innerText = "Workspace";
            inspectorNodeType.className = "badge";
            
            let statusText = "No runs yet";
            if (executionState === 'running') statusText = "Running web...";
            if (executionState === 'completed') statusText = "Success (7.4s)";

            inspectorContent.innerHTML = `
                <div class="inspector-default-view">
                    <h4 class="node-title" style="margin-block-start: 0; font-size: 1.15rem; color: var(--color-text)">
                        careers_scraper.rose
                    </h4>
                    <p class="text-muted" style="font-size: 0.85rem; margin-block-end: 1.5rem">
                        Select any node in the grid to inspect its real-time configurations, schema mapping, and runtime outputs.
                    </p>
                    <div class="inspector-stat-group">
                        <div class="inspector-stat-row">
                            <span>Total Nodes</span>
                            <span class="value font-mono">2</span>
                        </div>
                        <div class="inspector-stat-row">
                            <span>Target Environment</span>
                            <span class="value font-mono">localhost</span>
                        </div>
                        <div class="inspector-stat-row">
                            <span>Last Run Status</span>
                            <span class="value font-mono ${executionState === 'completed' ? 'text-success' : ''}" id="last-run-status">${statusText}</span>
                        </div>
                        <div class="inspector-stat-row">
                            <span>Execution Engine</span>
                            <span class="value font-mono">CLI Runtime v0.1</span>
                        </div>
                    </div>
                    <div class="config-snippet-header" style="margin-block-start: 1.5rem">
                        <span>web.yaml</span>
                        <i class="fas fa-file-code text-muted"></i>
                    </div>
                    <pre class="code-block"><code>name: google-careers-web
version: 0.1
spiders:
  - id: scraper
    type: web-scraper
  - id: store
    type: sqlite-store
connections:
  - from: scraper.jobs_data
    to: store.in_jobs</code></pre>
                </div>
            `;
        } else {
            const data = nodeData[view];
            inspectorNodeType.innerText = data.badge;
            inspectorNodeType.className = `badge badge-accent`;

            // Tab structure for code vs outputs
            const isScraped = (executionState === 'completed');
            
            inspectorContent.innerHTML = `
                <h4 class="node-title" style="margin-block-start: 0; font-size: 1.15rem; color: var(--color-text)">
                    ${data.title}
                </h4>
                <p class="text-muted" style="font-size: 0.8rem; margin-block-end: 1.25rem">
                    ${data.subtitle}
                </p>
                
                <div class="inspector-tabs" style="display: flex; border-bottom: 1px solid var(--color-border); margin-block-end: 12px; gap: 16px;">
                    <button class="inspector-tab-btn active-itab" id="tab-btn-config" style="background:none; border:none; padding-block-end:6px; font-weight:600; color:var(--color-text); font-size:0.75rem; cursor:pointer; border-bottom: 2px solid var(--color-rose)">Configuration</button>
                    <button class="inspector-tab-btn" id="tab-btn-output" style="background:none; border:none; padding-block-end:6px; font-weight:600; color:var(--color-muted); font-size:0.75rem; cursor:pointer;" ${!isScraped ? 'disabled title="Run the workflow to view outputs"' : ''}>
                        Output ${isScraped ? '✓' : '(No data)'}
                    </button>
                </div>

                <div id="inspector-tab-body">
                    <div class="config-snippet-header">
                        <span>${view}.yaml</span>
                        <i class="fas fa-file-code text-muted"></i>
                    </div>
                    <pre class="code-block"><code>${data.config}</code></pre>
                </div>
            `;

            // Set up click handlers for tabs
            const tabBtnConfig = document.getElementById('tab-btn-config');
            const tabBtnOutput = document.getElementById('tab-btn-output');
            const tabBody = document.getElementById('inspector-tab-body');

            if (tabBtnConfig && tabBtnOutput) {
                tabBtnConfig.addEventListener('click', () => {
                    tabBtnConfig.style.color = 'var(--color-text)';
                    tabBtnConfig.style.borderBottom = '2px solid var(--color-rose)';
                    tabBtnOutput.style.color = 'var(--color-muted)';
                    tabBtnOutput.style.borderBottom = 'none';
                    
                    tabBody.innerHTML = `
                        <div class="config-snippet-header">
                            <span>${view}.yaml</span>
                            <i class="fas fa-file-code text-muted"></i>
                        </div>
                        <pre class="code-block"><code>${data.config}</code></pre>
                    `;
                });

                if (isScraped) {
                    tabBtnOutput.addEventListener('click', () => {
                        tabBtnOutput.style.color = 'var(--color-text)';
                        tabBtnOutput.style.borderBottom = '2px solid var(--color-rose)';
                        tabBtnConfig.style.color = 'var(--color-muted)';
                        tabBtnConfig.style.borderBottom = 'none';

                        tabBody.innerHTML = `
                            <div class="config-snippet-header">
                                <span>${view === 'scraper' ? 'output.json' : 'database_query'}</span>
                                <i class="fas fa-database text-muted"></i>
                            </div>
                            <pre class="code-block"><code style="color: var(--color-success)">${data.output}</code></pre>
                        `;
                    });
                }
            }
        }
    }

    // Set up click handlers on cards to trigger selection directly (fallback for pointer bounds)
    nodeScraper.addEventListener('click', () => selectNode('scraper'));
    nodeStore.addEventListener('click', () => selectNode('store'));

    // ==========================================================================
    // 4. Execution Simulation Engine
    // ==========================================================================
    function logToConsole(message, type = 'info') {
        const line = document.createElement('div');
        line.className = 'console-line';
        
        // Timing token
        const now = new Date();
        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        
        let colorClass = 'text-muted';
        if (type === 'scraper') colorClass = 'text-vine';
        if (type === 'store') colorClass = 'text-rose';
        if (type === 'success') colorClass = 'text-success';
        if (type === 'system') colorClass = 'text-muted';
        
        line.innerHTML = `<span class="timestamp">[${timeStr}]</span> <span class="${colorClass}">${message}</span>`;
        consoleLogs.appendChild(line);
        consoleLogs.scrollTop = consoleLogs.scrollHeight;
    }

    function runWorkflowSimulation() {
        if (executionState === 'running') return;
        
        // Reset state before running
        resetWorkflowSimulation();
        
        executionState = 'running';
        btnRun.classList.add('running');
        btnRun.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Running...';
        btnRun.disabled = true;

        consoleLogs.innerHTML = '';
        consoleExecTime.innerText = 'Run duration: 0.0s';
        
        let startTime = Date.now();
        const timeInterval = setInterval(() => {
            if (executionState !== 'running') {
                clearInterval(timeInterval);
                return;
            }
            const duration = ((Date.now() - startTime) / 1000).toFixed(1);
            consoleExecTime.innerText = `Run duration: ${duration}s`;
        }, 100);

        // Sequence of simulated events
        // Step 1: System Init (0ms)
        logToConsole("Initializing local execution runtime...", 'system');
        updateNodeStatus('scraper', 'running');
        const progressBarScraper = document.getElementById('progress-scraper');
        const progressContainerScraper = nodeScraper.querySelector('.node-progress-container');
        progressContainerScraper.style.display = 'block';

        // Step 2: Scraper Spawns Browser (1000ms)
        queueTimeout(() => {
            logToConsole("[scraper] Spawning headless Chrome instance (local sandbox)", 'scraper');
            progressBarScraper.style.width = '30%';
        }, 1000);

        // Step 3: Scraper Navigating & Scraping (2500ms)
        queueTimeout(() => {
            logToConsole("[scraper] Navigating to target source: https://careers.google.com/jobs", 'scraper');
            progressBarScraper.style.width = '65%';
        }, 2500);

        // Step 4: Scraper completes extraction (4000ms)
        queueTimeout(() => {
            logToConsole("[scraper] Found 3 matching items. Executing JSDOM mapping rules...", 'scraper');
            progressBarScraper.style.width = '100%';
            updateNodeStatus('scraper', 'success');
        }, 4000);

        // Step 5: Streaming starts (4500ms)
        queueTimeout(() => {
            logToConsole("[system] Block: 'scraper' output generated. Streaming packet structure to 'store'", 'system');
            
            // Activate the SVG wire flowing particles
            wireFg.classList.add('glowing-path');
            updateNodeStatus('store', 'running');
        }, 4500);

        // Step 6: Store inserts records (6000ms)
        queueTimeout(() => {
            logToConsole("[store] Connecting to local database files: SQLite (./jobs.db)", 'store');
            logToConsole("[store] Inserting rows: 3 entries mapped into SQLite table: google_jobs", 'store');
            
            const storeStats = document.getElementById('store-stats');
            storeStats.innerText = "3 entries stored";
            storeStats.style.color = "var(--color-success)";
        }, 6000);

        // Step 7: Completed (7400ms)
        queueTimeout(() => {
            logToConsole("SQLite indexing completed. Writing cache files.", 'store');
            logToConsole("✓ Web execution completed successfully in 7.4s.", 'success');
            
            updateNodeStatus('store', 'success');
            
            // Finalize execution values
            executionState = 'completed';
            btnRun.classList.remove('running');
            btnRun.innerHTML = '<i class="fas fa-play"></i> Run Web';
            btnRun.disabled = false;
            
            // Disable glow path but keep connection green
            wireFg.classList.remove('glowing-path');
            
            // Sync inspector state (update tabs if currently viewing nodes)
            if (selectedNodeId) {
                renderInspectorContent(selectedNodeId);
            } else {
                renderInspectorContent('workspace');
            }
        }, 7400);
    }

    function resetWorkflowSimulation() {
        // Clear all timers
        executionTimeouts.forEach(clearTimeout);
        executionTimeouts = [];

        // Reset variables
        executionState = 'idle';
        btnRun.classList.remove('running');
        btnRun.innerHTML = '<i class="fas fa-play"></i> Run Web';
        btnRun.disabled = false;
        
        consoleExecTime.innerText = '';
        consoleLogs.innerHTML = '<div class="console-line text-muted">Initialize the simulated workspace. Click "Run Web" above to begin...</div>';

        // Reset status badges
        updateNodeStatus('scraper', 'idle');
        updateNodeStatus('store', 'idle');

        // Reset elements
        document.getElementById('progress-scraper').style.width = '0%';
        nodeScraper.querySelector('.node-progress-container').style.display = 'none';
        
        const storeStats = document.getElementById('store-stats');
        storeStats.innerText = "0 entries stored";
        storeStats.style.color = "var(--color-muted)";

        // Reset SVG Connection Wires
        wireFg.classList.remove('glowing-path');

        // Refresh currently active inspector panel
        if (selectedNodeId) {
            renderInspectorContent(selectedNodeId);
        } else {
            renderInspectorContent('workspace');
        }
    }

    function updateNodeStatus(nodeId, status) {
        const indicator = document.getElementById(`status-${nodeId}`);
        if (!indicator) return;

        indicator.className = `status-indicator status-${status}`;
        indicator.innerText = status;
    }

    function queueTimeout(fn, delay) {
        const timeout = setTimeout(fn, delay);
        executionTimeouts.push(timeout);
    }

    // Bind event listeners to simulation controls
    btnRun.addEventListener('click', runWorkflowSimulation);
    btnReset.addEventListener('click', resetWorkflowSimulation);
});
