import { createStore } from './store';
import { renderLoop } from './renderLoop';
import { createSimulator } from '../sim/simulator';

export function createApp(root: HTMLElement | null) {
  if (!root) throw new Error('Missing #app root element');
  const rootEl = root;

  const store = createStore();
  const sim = createSimulator({
    mazeId: store.state.selectedMazeId,
    onEvent: (e: string) => store.pushEvent(e),
  });

  rootEl.innerHTML = `
    <div class="mm-root">
      <header class="mm-topbar">
        <div class="mm-brand">
          <div class="mm-brandIcon" aria-hidden="true">⎈</div>
          <div>
            <div class="mm-title">MICROMOUSE_v1.0</div>
            <div class="mm-meta">
              <span id="hudLatency">LATENCY: —</span>
              <span id="hudTickrate">TICKRATE: —</span>
              <span id="hudSession">SESSION: HACK</span>
            </div>
          </div>
        </div>
        <div class="mm-topRight">
          <nav class="mm-nav">
            <a class="mm-navLink" href="#">Terminal</a>
            <a class="mm-navLink" href="#">Maze_Lib</a>
            <a class="mm-navLink" href="#">Docs</a>
          </nav>
          <button class="mm-iconBtn" type="button" title="Settings" aria-label="Settings">⚙</button>
        </div>
      </header>

      <div class="mm-body">
        <aside class="mm-left">
          <div class="mm-leftInner">
            <div class="mm-profile">
              <div class="mm-avatar">◎</div>
              <div>
                <div class="mm-username">HACKER_0x71</div>
                <div class="mm-rank">RANK: #12 / TOP 5%</div>
              </div>
            </div>

            <section class="mm-section">
              <div class="mm-sectionTitle">&gt; Level Selector</div>
              <label class="mm-field">
                <span class="mm-fieldLabel">Maze</span>
                <select id="maze" class="mm-select"></select>
              </label>
              <label class="mm-field">
                <span class="mm-fieldLabel">Controller</span>
                <select id="controller" class="mm-select"></select>
              </label>
              <div class="mm-hint">Edit <code>src/participant/MyController.ts</code> and press Run.</div>
            </section>

            <section class="mm-section">
              <div class="mm-sectionTitle">&gt; Telemetry_Report</div>
              <div class="mm-kv"><span class="mm-k">STATE</span><span class="mm-v" id="hudState">—</span></div>
              <div class="mm-kv"><span class="mm-k">TICK</span><span class="mm-v" id="hudTick">—</span></div>
              <div class="mm-kv"><span class="mm-k">POSE</span><span class="mm-v" id="hudPose">—</span></div>
              <div class="mm-kv"><span class="mm-k">SCORE</span><span class="mm-v" id="hudScore">—</span></div>
            </section>

            <div class="mm-notice">
              <div class="mm-noticeTitle">SYS_NOTICE</div>
              <div class="mm-noticeBody">Algorithm optimization recommended for non-orthogonal turns.</div>
            </div>
          </div>
        </aside>

        <main class="mm-main">
          <div class="mm-scanlines" aria-hidden="true"></div>
          <div class="mm-mainHeader">
            <div class="mm-mainTitle">&gt; Virtual_Environment_01</div>
            <div class="mm-status"><span class="mm-pulseDot" aria-hidden="true"></span><span id="hudStatusText">Idle</span></div>
          </div>

          <div class="mm-canvasStage">
            <div class="mm-canvasFrame">
              <canvas id="canvas" class="mm-canvas"></canvas>
            </div>
          </div>

          <div class="mm-actions">
            <div class="mm-actionButtons">
              <button id="btnRun" class="mm-btnPrimary" type="button">Run</button>
              <button id="btnStop" class="mm-btn" type="button">Pause</button>
              <button id="btnReset" class="mm-btn" type="button">Reset</button>
            </div>
            <div class="mm-actionRight">
              <div class="mm-speed">
                <div class="mm-speedHeader"><span>SPEED</span><span class="mm-speedValue" id="speedValue">1.00x</span></div>
                <input id="speed" class="mm-range" type="range" min="0.25" max="4" step="0.25" value="1" />
              </div>
            </div>
          </div>
        </main>

        <aside class="mm-right">
          <div class="mm-terminalHeader">
            <div class="mm-terminalTitle">System_Output</div>
          </div>
          <div id="log" class="mm-terminal" aria-live="polite"></div>
          <div class="mm-rightFooter">
            <div class="mm-sectionTitle">&gt; Leaderboard_Top_3</div>
            <div class="mm-leaderRow"><span class="mm-place">01</span><span class="mm-name">NULL_PTR</span><span class="mm-time">00:38.1</span></div>
            <div class="mm-leaderRow"><span class="mm-place dim">02</span><span class="mm-name">BIT_WIZARD</span><span class="mm-time dim">00:39.4</span></div>
            <div class="mm-leaderRow"><span class="mm-place dim">03</span><span class="mm-name">HEX_CRUNCHER</span><span class="mm-time dim">00:40.0</span></div>
          </div>
        </aside>
      </div>
    </div>
  `;

  const canvas = rootEl.querySelector<HTMLCanvasElement>('#canvas')!;
  const log = rootEl.querySelector<HTMLDivElement>('#log')!;
  const btnRun = rootEl.querySelector<HTMLButtonElement>('#btnRun')!;
  const btnStop = rootEl.querySelector<HTMLButtonElement>('#btnStop')!;
  const btnReset = rootEl.querySelector<HTMLButtonElement>('#btnReset')!;
  const speed = rootEl.querySelector<HTMLInputElement>('#speed')!;
  const speedValue = rootEl.querySelector<HTMLSpanElement>('#speedValue')!;
  const mazeSelect = rootEl.querySelector<HTMLSelectElement>('#maze')!;
  const controllerSelect = rootEl.querySelector<HTMLSelectElement>('#controller')!;

  const hudState = rootEl.querySelector<HTMLSpanElement>('#hudState')!;
  const hudTick = rootEl.querySelector<HTMLSpanElement>('#hudTick')!;
  const hudPose = rootEl.querySelector<HTMLSpanElement>('#hudPose')!;
  const hudScore = rootEl.querySelector<HTMLSpanElement>('#hudScore')!;
  const hudStatusText = rootEl.querySelector<HTMLSpanElement>('#hudStatusText')!;

  store.subscribe(() => {
    const lines = store.state.events.slice(-200);
    log.innerHTML = lines
      .map((l) => {
        const cls = l.includes('CRASH') || l.includes('ERROR') ? 'err' : l.includes('FINISHED') ? 'ok' : 'dim';
        return `<div class="mm-logLine ${cls}">${escapeHtml(l)}</div>`;
      })
      .join('');
    log.scrollTop = log.scrollHeight;
  });

  // Populate mazes
  for (const m of sim.getMazeCatalog()) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    mazeSelect.appendChild(opt);
  }
  mazeSelect.value = store.state.selectedMazeId;

  // Populate controllers
  for (const c of sim.getControllerCatalog()) {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    controllerSelect.appendChild(opt);
  }
  controllerSelect.value = 'my';

  mazeSelect.addEventListener('change', () => {
    store.setSelectedMazeId(mazeSelect.value);
    sim.setMaze(mazeSelect.value);
  });

  controllerSelect.addEventListener('change', () => {
    sim.setController(controllerSelect.value);
  });

  speed.addEventListener('input', () => {
    sim.setSpeed(Number(speed.value));
    speedValue.textContent = `${Number(speed.value).toFixed(2)}x`;
  });

  btnRun.addEventListener('click', () => {
    store.clearEvents();
    sim.start();
  });

  btnStop.addEventListener('click', () => {
    sim.stop();
  });

  btnReset.addEventListener('click', () => {
    store.clearEvents();
    sim.reset();
  });

  // Responsive canvas sizing: render at device pixel ratio.
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const size = Math.floor(Math.min(rect.width, rect.height));
    const w = Math.max(240, size);
    const h = Math.max(240, size);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ro = new ResizeObserver(() => resizeCanvas());
  ro.observe(canvas);
  resizeCanvas();

  renderLoop({ canvas, sim });

  // HUD loop (reads sim snapshot, updates DOM)
  let lastHudT = performance.now();
  function hudFrame() {
    const snap = sim.getSnapshot();
    hudState.textContent = snap.status;
    hudTick.textContent = String(snap.tick);
    hudPose.textContent = `(${snap.mouse.cell.r},${snap.mouse.cell.c}) half=${snap.mouse.halfOffset} hdg=${snap.mouse.heading}`;
    hudScore.textContent = snap.score.toFixed(0);
    hudStatusText.textContent = snap.status === 'running' ? 'Simulating' : snap.status;

    const now = performance.now();
    const dt = now - lastHudT;
    lastHudT = now;
    const latencyEl = rootEl.querySelector<HTMLSpanElement>('#hudLatency');
    const tickrateEl = rootEl.querySelector<HTMLSpanElement>('#hudTickrate');
    if (latencyEl) latencyEl.textContent = `LATENCY: ${dt.toFixed(0)}ms`;
    if (tickrateEl) tickrateEl.textContent = `TICKRATE: ${Math.min(999, 1000 / Math.max(1, dt)).toFixed(0)}Hz`;
    requestAnimationFrame(hudFrame);
  }
  requestAnimationFrame(hudFrame);

  ensureBaseStyles();
}

function ensureBaseStyles() {
  const style = document.createElement('style');
  style.textContent = `
    :root{
      color-scheme: dark;
      --primary: #00bfff;
      --bg: #0c0e10;
      --panel: rgba(255,255,255,0.04);
      --border: rgba(255,255,255,0.10);
      --border2: rgba(255,255,255,0.06);
      --text: rgba(255,255,255,0.92);
      --muted: rgba(255,255,255,0.55);
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      --font: ui-sans-serif, system-ui, Segoe UI, Roboto, Arial;
    }
    body{margin:0; background:var(--bg); color:var(--text); font-family: var(--font);}
    code{color:var(--primary); font-family: var(--mono);}
    a{color:inherit}

    .mm-root{height:100vh; display:flex; flex-direction:column; overflow:hidden;}
    .mm-topbar{display:flex; align-items:center; justify-content:space-between; gap:16px; padding:12px 18px; border-bottom:1px solid var(--border2); background: rgba(12,14,16,0.85); backdrop-filter: blur(10px);}
    .mm-brand{display:flex; align-items:center; gap:12px;}
    .mm-brandIcon{width:38px; height:38px; display:flex; align-items:center; justify-content:center; border-radius:10px; background: rgba(0,191,255,0.15); border:1px solid rgba(0,191,255,0.35); color: var(--primary); font-weight:900;}
    .mm-title{font-weight:800; letter-spacing:0.12em; font-size:13px; color: var(--primary);}
    .mm-meta{display:flex; gap:14px; font-family: var(--mono); font-size:10px; color: rgba(0,191,255,0.55);}
    .mm-topRight{display:flex; align-items:center; gap:16px;}
    .mm-nav{display:flex; gap:14px;}
    .mm-navLink{font-size:11px; font-weight:800; letter-spacing:0.16em; text-transform:uppercase; color: rgba(255,255,255,0.65); text-decoration:none;}
    .mm-navLink:hover{color: var(--primary);}
    .mm-iconBtn{height:36px; width:36px; border-radius:10px; background: var(--panel); border:1px solid var(--border); color: var(--text); cursor:pointer;}
    .mm-iconBtn:hover{background: rgba(255,255,255,0.08)}

    .mm-body{flex:1; display:flex; overflow:hidden;}
    .mm-left{width:300px; border-right:1px solid var(--border2); background: var(--bg); overflow:auto;}
    .mm-leftInner{padding:14px; display:flex; flex-direction:column; gap:14px; min-height:100%;}
    .mm-profile{display:flex; gap:10px; align-items:center; padding-bottom:10px; border-bottom:1px solid var(--border2);}
    .mm-avatar{width:40px; height:40px; border-radius:10px; display:flex; align-items:center; justify-content:center; background: rgba(0,191,255,0.12); border:1px solid rgba(0,191,255,0.25); color: var(--primary); font-weight:900;}
    .mm-username{font-weight:900; font-size:13px;}
    .mm-rank{font-family: var(--mono); font-size:10px; color: rgba(0,191,255,0.7)}

    .mm-section{background: rgba(255,255,255,0.02); border:1px solid var(--border2); border-radius:14px; padding:12px;}
    .mm-sectionTitle{font-family: var(--mono); font-size:10px; font-weight:900; letter-spacing:0.18em; text-transform:uppercase; color: rgba(255,255,255,0.35); margin-bottom:10px;}
    .mm-field{display:flex; flex-direction:column; gap:6px; margin-bottom:10px;}
    .mm-fieldLabel{font-family: var(--mono); font-size:10px; color: rgba(255,255,255,0.45);}
    .mm-select{width:100%; background: rgba(255,255,255,0.05); border:1px solid var(--border); border-radius:12px; color: var(--text); padding:10px 10px; font-size:12px; outline:none;}
    .mm-select:focus{border-color: rgba(0,191,255,0.6); box-shadow: 0 0 0 3px rgba(0,191,255,0.12)}
    .mm-hint{font-size:11px; color: rgba(255,255,255,0.55);}

    .mm-kv{display:flex; justify-content:space-between; gap:8px; padding:7px 0; border-bottom:1px solid rgba(255,255,255,0.05)}
    .mm-k{font-family: var(--mono); font-size:10px; color: rgba(255,255,255,0.38)}
    .mm-v{font-family: var(--mono); font-size:12px; color: var(--primary)}

    .mm-notice{margin-top:auto; border-radius:14px; border:1px solid rgba(0,191,255,0.20); background: rgba(0,191,255,0.05); padding:12px;}
    .mm-noticeTitle{font-family: var(--mono); font-weight:900; letter-spacing:0.18em; font-size:10px; color: var(--primary);}
    .mm-noticeBody{margin-top:6px; font-size:11px; color: rgba(255,255,255,0.6); line-height:1.35;}

    .mm-main{flex:1; position:relative; display:flex; flex-direction:column; background: var(--bg); overflow:hidden;}
    .mm-scanlines{position:absolute; inset:0; pointer-events:none; opacity:0.25; background: linear-gradient(to bottom, rgba(0,191,255,0.05) 50%, rgba(0,0,0,0) 50%); background-size: 100% 4px;}
    .mm-mainHeader{display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid var(--border2); background: rgba(12,14,16,0.6);}
    .mm-mainTitle{font-family: var(--mono); font-size:12px; font-weight:900; letter-spacing:0.18em; text-transform:uppercase;}
    .mm-status{display:flex; align-items:center; gap:8px; font-family: var(--mono); font-size:10px; letter-spacing:0.18em; text-transform:uppercase; color: var(--primary);}
    .mm-pulseDot{width:8px; height:8px; border-radius:999px; background: var(--primary); animation: mmPulse 1.2s infinite;}
    @keyframes mmPulse{0%{opacity:0.3}50%{opacity:1}100%{opacity:0.3}}

    .mm-canvasStage{flex:1; display:flex; align-items:center; justify-content:center; padding:18px; background: rgba(0,0,0,0.35);}
    .mm-canvasFrame{width:min(720px, 100%); aspect-ratio: 1 / 1; border-radius:16px; border:2px solid rgba(0,191,255,0.20); background: radial-gradient(#20404b 1px, transparent 1px); background-size: 20px 20px; padding:12px; box-sizing:border-box;}
    .mm-canvas{width:100%; height:100%; display:block; border-radius:12px; background: rgba(12,14,16,0.55); border:1px solid rgba(255,255,255,0.06);}

    .mm-actions{display:flex; align-items:center; justify-content:space-between; gap:14px; padding:14px 18px; border-top:1px solid var(--border2); background: rgba(12,14,16,0.85);}
    .mm-actionButtons{display:flex; gap:10px;}
    .mm-btn,.mm-btnPrimary{border-radius:12px; padding:10px 14px; font-weight:900; font-size:12px; letter-spacing:0.12em; text-transform:uppercase; cursor:pointer;}
    .mm-btn{background: rgba(255,255,255,0.05); border:1px solid var(--border); color: var(--text);}
    .mm-btn:hover{background: rgba(255,255,255,0.08)}
    .mm-btnPrimary{background: var(--primary); border:1px solid rgba(0,191,255,0.5); color: #000;}
    .mm-btnPrimary:hover{filter: brightness(0.95)}

    .mm-speed{width:170px; display:flex; flex-direction:column; gap:8px;}
    .mm-speedHeader{display:flex; justify-content:space-between; font-family: var(--mono); font-size:10px; letter-spacing:0.18em; color: rgba(255,255,255,0.40);}
    .mm-speedValue{color: var(--primary)}
    .mm-range{width:100%; height:4px; border-radius:999px; background: rgba(255,255,255,0.10); accent-color: var(--primary);}

    .mm-right{width:340px; border-left:1px solid var(--border2); background: var(--bg); display:flex; flex-direction:column; overflow:hidden;}
    .mm-terminalHeader{padding:12px 14px; border-bottom:1px solid var(--border2); background: rgba(255,255,255,0.04);}
    .mm-terminalTitle{font-family: var(--mono); font-weight:900; font-size:10px; letter-spacing:0.18em; text-transform:uppercase;}
    .mm-terminal{flex:1; padding:12px 14px; overflow:auto; font-family: var(--mono); font-size:11px; line-height:1.35;}
    .mm-logLine{white-space:pre-wrap; padding:1px 0;}
    .mm-logLine.dim{color: rgba(255,255,255,0.45)}
    .mm-logLine.ok{color: rgba(0,191,255,0.75)}
    .mm-logLine.err{color: rgba(255, 99, 132, 0.95)}

    .mm-rightFooter{padding:12px 14px; border-top:1px solid var(--border2); background: rgba(255,255,255,0.04);}
    .mm-leaderRow{display:grid; grid-template-columns: 28px 1fr auto; gap:10px; align-items:center; font-size:12px; padding:4px 0;}
    .mm-place{color: var(--primary); font-weight:900; font-family: var(--mono)}
    .mm-place.dim{color: rgba(255,255,255,0.45)}
    .mm-name{color: rgba(255,255,255,0.85)}
    .mm-time{color: var(--primary); font-family: var(--mono)}
    .mm-time.dim{color: rgba(255,255,255,0.55)}

    @media (max-width: 1100px){
      .mm-left{display:none;}
      .mm-right{width: 320px;}
    }
    @media (max-width: 900px){
      .mm-right{display:none;}
      .mm-actions{flex-direction:column; align-items:stretch;}
      .mm-speed{width:100%;}
      .mm-actionButtons{justify-content:space-between;}
    }
  `;
  document.head.appendChild(style);
}

function escapeHtml(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
