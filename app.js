// IPL 2025–2027 Auction Arena Engine
// Dynamic 2–10 Team Buttons, Rubber-Stamp SOLD + Drop-Into-Team Animation,
// Expandable/Maximizable Squad Drawer, Team-vs-Team Gradient Theme, Logos, Photos & Stats,
// Custom Purse (₹10 Cr – ₹100 Cr) & Official IPL Bid Slabs

const STORAGE_KEY = 'ipl_auction_arena_v5';
const MIN_PURSE_CR = 10;
const MAX_PURSE_CR = 10000; // Effectively unlimited custom purse!
const MAX_OVERSEAS = 8;
const MAX_SQUAD = 25;
const TIMER_SECONDS = 10; // Strict 10s auto-hammer limit!
const MANUAL_SOLD_UNLOCK_AT = 3; // Prevent accidental base-price steal!

const teamMap = Object.fromEntries(IPL_TEAMS.map(t => [t.code, t]));

let state = loadState();
let dirFilters = { query: '', season: 'ALL', cap: 'ALL', role: 'ALL', team: 'ALL' };
let drawerTeam = state.activeTeams[0] || 'CSK';
let timerHandle = null;
let aiTimeout = null;
let aiThinkingTeam = null;
let aiValuations = {}; // teamCode -> maxBidL for current player
let aiReasons = {};    // teamCode -> short reason string (e.g. "Needs WK", "Star!", "Saving ₹")
let passedTeams = new Set(); // Per-team Skip/Pass tracking for current player!
let timerPaused = false;
let timeLeft = TIMER_SECONDS;
let isAnimatingSold = false;
let audioCtx = null;

function defaultTeamState(purseCr) {
  const purseL = purseCr * 100;
  const obj = {};
  for (const t of IPL_TEAMS) obj[t.code] = { purseL, squad: [], rtmLeft: 2 };
  return obj;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && saved.teams && Array.isArray(saved.activeTeams) && saved.activeTeams.length >= 2) {
      return saved;
    }
  } catch (_) {}
  return {
    purseCr: 100,
    activeTeams: ['MI', 'CSK'], // User picks 2–10 playing teams!
    auctionMode: 'FRIENDS',     // 'FRIENDS' | 'AI'
    humanTeams: ['CSK'],        // 1 to 10 human teams; rest of activeTeams are AI!
    humanTeam: 'CSK',           // Legacy fallback
    aiDifficulty: 'SMARTER',    // 'CHILL' | 'BALANCED' | 'AGGRESSIVE' | 'SMARTER'
    seasonFilter: 'ALL',
    capFilter: 'ALL',   // ALL | CAPPED | UNCAPPED
    roleFilter: 'ALL',  // ALL | BAT | BOWL | AR | WK | OS
    orderMode: 'IPL_MIX', // 'IPL_MIX' (Batters→AR→WK→Bowlers, mixed!) | 'RANDOM' | 'TEAM'
    slabMode: 'OFFICIAL', // 'OFFICIAL' | 'FAST'
    flipTop: false,
    soundOn: true,
    teams: defaultTeamState(100),
    results: {},
    queue: [],
    queueIdx: 0,
    skippedIds: [],
    unsoldIds: [],
    acceleratedRound: false,
    currentBidL: null,
    currentLeader: null,
    bidHistory: [],
    recentSales: [],
    auctionStarted: false,
    customPlayers: [],
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function splitActiveTeams() {
  const list = state.activeTeams;
  const topCount = Math.floor(list.length / 2);
  return {
    top: list.slice(0, topCount),
    bottom: list.slice(topCount),
  };
}

function applyTeamGradientTheme() {
  const { top, bottom } = splitActiveTeams();
  const topT = teamMap[top[0]] || IPL_TEAMS[1];
  const botT = teamMap[bottom[bottom.length - 1]] || IPL_TEAMS[0];
  const root = document.documentElement;
  root.style.setProperty('--top-color', topT.primary);
  root.style.setProperty('--top-dark', topT.dark);
  root.style.setProperty('--bottom-color', botT.primary);
  root.style.setProperty('--bottom-dark', botT.dark);
}

function allPlayers() {
  return [...DEFAULT_PLAYERS, ...state.customPlayers];
}

function fisherYates(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Round-robin interleave across all 10 teams so the same team NEVER repeats back-to-back!
function interleaveByTeam(players) {
  const buckets = {};
  for (const p of players) {
    const tc = playerPrimaryTeam(p);
    if (!buckets[tc]) buckets[tc] = [];
    buckets[tc].push(p);
  }
  Object.keys(buckets).forEach(k => { buckets[k] = fisherYates(buckets[k]); });

  const out = [];
  let lastTeam = null;
  while (true) {
    const keys = Object.keys(buckets).filter(k => buckets[k].length > 0);
    if (!keys.length) break;
    // Sort by bucket size desc + slight randomness, preferring different team than lastTeam
    const choices = keys.filter(k => k !== lastTeam);
    const pool = choices.length ? choices : keys;
    pool.sort((a, b) => (buckets[b].length - buckets[a].length) + (Math.random() * 2.5 - 1.25));
    const pickKey = pool[0];
    const nextP = buckets[pickKey].shift();
    out.push(nextP);
    lastTeam = pickKey;
  }
  return out;
}

// 4 Mixed Role Categories in real IPL auction order (NO Marquee Set — Stars, Capped & Uncapped ALL randomly mixed inside each role!):
function getPlayerSetInfo(player) {
  if (!player) return { num: 0, label: 'AUCTION POOL' };
  if (player.role === 'BAT')  return { num: 1, label: '🏏 BATTERS' };
  if (player.role === 'AR')   return { num: 2, label: '⚡ ALL-ROUNDERS' };
  if (player.role === 'WK')   return { num: 3, label: '🧤 WICKET-KEEPERS' };
  return { num: 4, label: '🎯 BOWLERS' };
}

function getFilteredQueue() {
  const pool = allPlayers().filter(p => {
    const isCapped = p.isCapped !== false;
    if (state.capFilter === 'CAPPED' && !isCapped) return false;
    if (state.capFilter === 'UNCAPPED' && isCapped) return false;
    if (state.roleFilter === 'OS' && !p.isOverseas) return false;
    if (state.roleFilter && state.roleFilter !== 'ALL' && state.roleFilter !== 'OS' && p.role !== state.roleFilter) return false;
    return true;
  });

  const mode = state.orderMode || 'IPL_MIX';
  if (mode === 'TEAM') {
    return pool.map(p => p.id);
  }
  if (mode === 'RANDOM') {
    // Pure random shuffle across ALL teams with strict anti-cluster rule (never same team back-to-back!)
    return interleaveByTeam(fisherYates(pool)).map(p => p.id);
  }
  // IPL_MIX: Stars + Capped + Uncapped ALL randomly mixed inside each Role Category (1–4)
  // AND interleaved across teams so the same team never repeats back-to-back!
  const sets = { 1: [], 2: [], 3: [], 4: [] };
  for (const p of pool) {
    const info = getPlayerSetInfo(p);
    (sets[info.num] || sets[4]).push(p);
  }
  const ordered = [];
  for (let i = 1; i <= 4; i++) {
    if (sets[i].length) ordered.push(...interleaveByTeam(sets[i]));
  }
  return ordered.map(p => p.id);
}

// Re-mix pending remaining players on the fly + refresh failed photos!
function shuffleAndRefreshPool() {
  const doneIds = new Set(Object.keys(state.results).filter(id => {
    const s = state.results[id]?.status;
    return s === 'SOLD' || s === 'UNSOLD';
  }));
  const freshOrder = getFilteredQueue().filter(id => !doneIds.has(id));
  if (!freshOrder.length) {
    showToast('No pending players to shuffle');
    return;
  }
  const doneInQueue = state.queue.filter(id => doneIds.has(id));
  state.queue = [...doneInQueue, ...freshOrder];
  state.queueIdx = doneInQueue.length;
  // Clear empty cached photo misses so online photos can retry
  if (typeof playerPhotoCache !== 'undefined') {
    Object.keys(playerPhotoCache).forEach(k => { if (!playerPhotoCache[k]) delete playerPhotoCache[k]; });
    savePhotoCache();
  }
  loadCurrentPlayer();
  saveState();
  renderAuction();
  startTimer();
  scheduleAiBid();
  showToast(`🔀 Shuffled ${freshOrder.length} players across all 10 teams!`);
}

function getPlayerById(id) {
  return allPlayers().find(p => p.id === id) || null;
}

function formatLakhs(lakhs) {
  if (lakhs == null) return '₹0';
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/0$/, '')} Cr`;
  }
  return `₹${lakhs} L`;
}

// Official IPL Auction Increment Slabs (or Fast Mode for quick friend auctions!)
function getIncrement(currentL) {
  if (state.slabMode === 'FAST') {
    if (currentL < 200) return 25;  // +₹25 L
    if (currentL < 600) return 50;  // +₹50 L
    return 100;                     // +₹1 Cr
  }
  if (currentL < 100) return 5;   // < ₹1 Cr: +₹5 L
  if (currentL < 200) return 10;  // ₹1–2 Cr: +₹10 L
  if (currentL < 500) return 20;  // ₹2–5 Cr: +₹20 L
  return 25;                      // ₹5 Cr+: +₹25 L
}

function nextBidAmount(player) {
  if (state.currentLeader === null) return player.basePriceL;
  return state.currentBidL + getIncrement(state.currentBidL);
}

function getOverseasCount(teamCode) {
  return state.teams[teamCode].squad.filter(item => {
    const p = getPlayerById(item.playerId);
    return p && p.isOverseas;
  }).length;
}

function playerPrimaryTeam(player) {
  const latestYear = Math.max(...player.seasons);
  return String(player.seasonTeams[latestYear] || 'CSK').split(' ')[0];
}

function playSound(kind) {
  if (!state.soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    if (kind === 'bid') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
    } else if (kind === 'stamp') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (kind === 'drop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.25);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now); osc.stop(now + 0.26);
    } else if (kind === 'unsold') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.26);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.start(now); osc.stop(now + 0.27);
    } else if (kind === 'tick') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now); osc.stop(now + 0.07);
    }
  } catch (_) {}
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- Tabs ----------
function switchTab(tab) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${tab}`).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));

  if (tab === 'auction') {
    if (!state.auctionStarted || !state.queue.length) startAuction(false);
    else { renderAuction(); startTimer(); scheduleAiBid(); }
  } else {
    stopTimer();
    clearAiTimer();
    closeSquadDrawer();
  }
  if (tab === 'players') renderDirectory();
  if (tab === 'squads') renderSquads();
  if (tab === 'match' && typeof renderMatchTab === 'function') renderMatchTab();
  if (tab === 'setup') renderSetup();
}

// ---------- Setup Screen (2–10 Teams + Custom Purse) ----------
function clampPurse(val) {
  const n = Math.round(Number(val) || MIN_PURSE_CR);
  return Math.max(MIN_PURSE_CR, Math.min(MAX_PURSE_CR, n));
}

function setPurse(cr) {
  const clamped = clampPurse(cr);
  state.purseCr = clamped;
  const slider = document.getElementById('purseSlider');
  if (slider) slider.value = Math.min(Number(slider.max) || 500, clamped);
  document.getElementById('purseInput').value = clamped;
  document.getElementById('purseLabel').textContent = `₹${clamped} Cr`;
  document.querySelectorAll('[data-purse]').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.purse) === clamped);
  });
  saveState();
}

function isHumanTeamCode(code) {
  if (state.auctionMode !== 'AI') return true;
  if (!Array.isArray(state.humanTeams) || !state.humanTeams.length) {
    state.humanTeams = [state.humanTeam || state.activeTeams[state.activeTeams.length - 1]];
  }
  return state.humanTeams.includes(code);
}

function getHumanTeamsActive() {
  if (state.auctionMode !== 'AI') return [...state.activeTeams];
  return state.activeTeams.filter(c => isHumanTeamCode(c));
}

function getAiTeamsActive() {
  if (state.auctionMode !== 'AI') return [];
  return state.activeTeams.filter(c => !isHumanTeamCode(c));
}

function toggleHumanTeam(code) {
  if (!Array.isArray(state.humanTeams)) state.humanTeams = [state.humanTeam || state.activeTeams[0]];
  const idx = state.humanTeams.indexOf(code);
  if (idx >= 0) {
    if (state.humanTeams.filter(c => state.activeTeams.includes(c)).length <= 1) {
      showToast('At least 1 Human team is required!');
      return;
    }
    state.humanTeams.splice(idx, 1);
  } else {
    state.humanTeams.push(code);
  }
  state.humanTeam = state.humanTeams.find(c => state.activeTeams.includes(c)) || state.activeTeams[0];
  saveState();
  renderSetup();
}

function toggleActiveTeam(code) {
  const idx = state.activeTeams.indexOf(code);
  if (idx >= 0) {
    if (state.activeTeams.length <= 2) {
      showToast('Minimum 2 teams required!');
      return;
    }
    state.activeTeams.splice(idx, 1);
  } else {
    if (state.activeTeams.length >= 10) return;
    state.activeTeams.push(code);
  }
  drawerTeam = state.activeTeams[0];
  saveState();
  renderSetup();
}

function addNextTeam() {
  if (state.activeTeams.length >= 10) return;
  const next = IPL_TEAMS.find(t => !state.activeTeams.includes(t.code));
  if (next) {
    state.activeTeams.push(next.code);
    saveState();
    renderSetup();
    showToast(`Added ${next.code} (${state.activeTeams.length} buttons)`);
  }
}

function removeLastTeam() {
  if (state.activeTeams.length <= 2) {
    showToast('Minimum 2 teams required');
    return;
  }
  const removed = state.activeTeams.pop();
  drawerTeam = state.activeTeams[0];
  saveState();
  renderSetup();
  showToast(`Removed ${removed} (${state.activeTeams.length} buttons)`);
}

function renderSetup() {
  applyTeamGradientTheme();
  setPurse(state.purseCr);

  const count = state.activeTeams.length;
  document.getElementById('selectedCountLabel').textContent = `${count} / 10 teams`;
  document.getElementById('teamCountValue').textContent = count;
  document.getElementById('removeTeamBtn').disabled = count <= 2;
  document.getElementById('addTeamBtn').disabled = count >= 10;

  // Clash preview row showing all selected team logos
  const clash = document.getElementById('clashLogosPreview');
  clash.innerHTML = state.activeTeams.map((code, i) => {
    const t = teamMap[code];
    const sep = i < state.activeTeams.length - 1 && count <= 3 ? `<span style="font-size:10px;font-weight:900;color:var(--gold);margin:0 2px;">VS</span>` : '';
    return `<span class="clash-badge-mini" style="border-color:${t.primary};">
      <span class="team-logo-circle" style="width:20px;height:20px;background:linear-gradient(145deg,${t.primary},${t.dark});">${getTeamLogoSvg(code, 13)}</span>
      ${code}
    </span>${sep}`;
  }).join('');

  // Multi-select 10-team grid
  const grid = document.getElementById('multiTeamGrid');
  grid.innerHTML = '';
  for (const t of IPL_TEAMS) {
    const order = state.activeTeams.indexOf(t.code);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `team-chip ${order >= 0 ? 'selected' : ''}`;
    btn.innerHTML = `
      ${order >= 0 ? `<span class="chip-order-badge">${order + 1}</span>` : ''}
      <div class="team-logo-circle" style="background:linear-gradient(145deg,${t.primary},${t.dark});">${getTeamLogoSvg(t.code, 20)}</div>
      <span class="code-txt">${t.code}</span>
    `;
    btn.onclick = () => toggleActiveTeam(t.code);
    grid.appendChild(btn);
  }

  if (!Array.isArray(state.humanTeams)) state.humanTeams = [state.humanTeam || state.activeTeams[state.activeTeams.length - 1]];
  state.humanTeams = state.humanTeams.filter(c => state.activeTeams.includes(c));
  if (!state.humanTeams.length) state.humanTeams = [state.activeTeams[state.activeTeams.length - 1]];
  state.humanTeam = state.humanTeams[0];

  const aiMode = state.auctionMode === 'AI';
  document.getElementById('modeFriendsBtn').classList.toggle('active', !aiMode);
  document.getElementById('modeAiBtn').classList.toggle('active', aiMode);
  document.getElementById('aiOptionsRow').style.display = aiMode ? 'block' : 'none';
  if (aiMode) {
    const hCnt = state.humanTeams.length;
    const aCnt = state.activeTeams.length - hCnt;
    document.getElementById('humanTeamLabel').textContent = `${hCnt} Player${hCnt > 1 ? 's' : ''} • ${aCnt} AI`;
    const hBox = document.getElementById('humanTeamChips');
    hBox.innerHTML = state.activeTeams.map(c => {
      const isH = state.humanTeams.includes(c);
      return `<button type="button" class="pill-btn ${isH ? 'active' : ''}" data-ht="${c}">${isH ? '👤' : '🤖'} ${c}</button>`;
    }).join('');
    hBox.querySelectorAll('[data-ht]').forEach(b => {
      b.onclick = () => toggleHumanTeam(b.dataset.ht);
    });
    const hints = {
      CHILL: 'Easy — budget-friendly AI',
      BALANCED: 'Realistic IPL valuations',
      AGGRESSIVE: 'Fierce bidding wars!',
      SMARTER: 'Deep squad balance + purse math!',
    };
    document.getElementById('aiDiffHint').textContent = hints[state.aiDifficulty || 'SMARTER'];
    document.querySelectorAll('#aiDiffChips .pill-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.diff === (state.aiDifficulty || 'SMARTER'));
    });
  }

  document.getElementById('flipSetupCheck').checked = state.flipTop;
  document.getElementById('flipToggleBtn').classList.toggle('active', state.flipTop);
  document.getElementById('soundToggleBtn').classList.toggle('active', state.soundOn);
  document.getElementById('soundToggleBtn').textContent = state.soundOn ? '🔊' : '🔇';

  document.querySelectorAll('#capFilterChips .pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.cap === (state.capFilter || 'ALL'));
  });
  document.querySelectorAll('#roleFilterChips .pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.role === (state.roleFilter || 'ALL'));
  });
  document.querySelectorAll('#orderModeChips .pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.order === (state.orderMode || 'IPL_MIX'));
  });
  document.querySelectorAll('#slabModeChips .pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.slab === (state.slabMode || 'OFFICIAL'));
  });
  document.getElementById('poolCountLabel').textContent = `${getFilteredQueue().length} players`;
}

// ---------- Auction Engine ----------
function startAuction(resetTeams = true) {
  if (resetTeams) {
    state.teams = defaultTeamState(state.purseCr);
    state.results = {};
    state.skippedIds = [];
    state.unsoldIds = [];
    state.recentSales = [];
    state.acceleratedRound = false;
  }
  state.queue = getFilteredQueue();
  state.queueIdx = 0;
  state.auctionStarted = true;
  drawerTeam = state.activeTeams[0];
  loadCurrentPlayer();
  saveState();
  renderAuction();
  startTimer();
}

function fastForwardToFinalBid() {
  if (typeof isOnlineGuest === 'function' && isOnlineGuest()) {
    sendGuestAction({ act: 'FAST_FINAL' });
    return;
  }
  if (isAnimatingSold) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;
  stopTimer();
  clearAiTimer();

  // In AI mode, instantly run remaining AI bidding war to the final highest bid!
  if (state.auctionMode === 'AI') {
    let guard = 0;
    while (guard < 250) {
      const amountL = nextBidAmount(player);
      const eligible = state.activeTeams.filter(code => {
        if (isHumanTeamCode(code)) return false; // Human stepped back to watch final bid!
        if ((aiValuations[code] || 0) < amountL) return false;
        return canBid(code, player, amountL).ok;
      });
      if (!eligible.length) break;
      eligible.sort((a, b) => (aiValuations[b] - amountL) - (aiValuations[a] - amountL));
      const winCode = eligible[0];
      state.bidHistory.push({ leader: state.currentLeader, amountL: state.currentBidL, byTeam: winCode, bidL: amountL, at: Date.now() });
      state.currentLeader = winCode;
      state.currentBidL = amountL;
      guard++;
    }
    saveState();
    renderAuction();
    finalizePlayer(state.currentLeader ? 'SOLD' : 'UNSOLD');
    return;
  }

  // In Friends mode (no AI), immediately resolve at 0s (leading bidder wins or UNSOLD)
  finalizePlayer(state.currentLeader ? 'SOLD' : 'UNSOLD');
}

function skipCurrentPlayer() {
  if (isAnimatingSold) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;
  if (!Array.isArray(state.skippedIds)) state.skippedIds = [];
  if (!state.skippedIds.includes(player.id)) state.skippedIds.push(player.id);
  state.results[player.id] = { status: 'SKIPPED' };
  saveState();
  showToast(`⏭ Skipped ${player.name}`);
  nextPlayer();
}

function rerunSkippedPlayers() {
  if (!Array.isArray(state.skippedIds) || !state.skippedIds.length) {
    showToast('No skipped players');
    return;
  }
  const toRun = [...state.skippedIds];
  state.skippedIds = [];
  toRun.forEach(id => {
    if (state.results[id]?.status === 'SKIPPED') delete state.results[id];
  });
  state.queue = toRun;
  state.queueIdx = 0;
  loadCurrentPlayer();
  saveState();
  renderAuction();
  startTimer();
  showToast(`Re-running ${toRun.length} skipped players!`);
}

function rerunUnsoldPlayers() {
  if (!Array.isArray(state.unsoldIds) || !state.unsoldIds.length) {
    showToast('No unsold players to bring back');
    return;
  }
  const toRun = [...state.unsoldIds];
  state.unsoldIds = [];
  state.acceleratedRound = true;
  toRun.forEach(id => {
    if (state.results[id]?.status === 'UNSOLD') delete state.results[id];
  });
  state.queue = toRun;
  state.queueIdx = 0;
  loadCurrentPlayer();
  saveState();
  renderAuction();
  startTimer();
  scheduleAiBid();
  showToast(`↺ Accelerated Round! ${toRun.length} unsold players return!`);
}

function loadCurrentPlayer() {
  clearAiTimer();
  const player = getPlayerById(state.queue[state.queueIdx]);
  state.currentBidL = player ? player.basePriceL : 0;
  state.currentLeader = null;
  state.bidHistory = [];
  timeLeft = TIMER_SECONDS;
  timerPaused = false;
  isAnimatingSold = false;
  aiThinkingTeam = null;
  passedTeams = new Set();
  document.getElementById('stampOverlay').classList.remove('show');
  if (state.auctionMode === 'AI' && player) {
    computeAiValuationsForPlayer(player);
  } else {
    aiValuations = {};
  }
}

// ---------- Smart AI Bidding Brain ----------
function clearAiTimer() {
  if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
  aiThinkingTeam = null;
}

// Shared Cricket Player Rating (0–100) used by BOTH Auction AI and Trade AI!
function computePlayerRating(player) {
  if (!player) return 30;
  const st = player.stats || {};
  const isStar = typeof STAR_STATS !== 'undefined' && Boolean(STAR_STATS[player.name]);
  let score = isStar ? 58 : (player.isCapped !== false ? 42 : 28);
  score += Math.min(18, (st.matches || 0) / 14);
  if (player.role === 'BOWL') {
    score += Math.min(18, (st.wickets || 0) / 11);
    if (st.eco && st.eco < 7.5) score += 8;
    else if (st.eco && st.eco < 8.3) score += 4;
    else if (st.eco && st.eco > 9.3) score -= 5;
  } else if (player.role === 'AR') {
    score += Math.min(12, (st.runs || 0) / 280) + Math.min(12, (st.wickets || 0) / 12);
    if ((st.sr || 0) >= 145) score += 6;
  } else {
    score += Math.min(16, (st.runs || 0) / 420);
    if ((st.sr || 0) >= 150) score += 8;
    else if ((st.sr || 0) >= 138) score += 4;
    if ((st.avg || 0) >= 35) score += 6;
  }
  return Math.max(18, Math.min(99, Math.round(score)));
}

function getTeamRoleCounts(teamCode) {
  const counts = { BAT: 0, BOWL: 0, AR: 0, WK: 0 };
  for (const it of (state.teams[teamCode]?.squad || [])) {
    const p = getPlayerById(it.playerId);
    if (p && counts[p.role] !== undefined) counts[p.role]++;
  }
  return counts;
}

// Franchise Auction Director Personas (realistic IPL table tendencies — NO previous-team loyalty hijack!)
const AI_PERSONAS = {
  CSK:  { tag: 'Veterans',  pref: p => ((p.stats?.matches || 0) >= 75 ? 1.12 : 1.0) * (p.role === 'AR' ? 1.08 : 1.0) },
  MI:   { tag: 'Stars',     pref: p => (p.role === 'BOWL' ? 1.1 : 1.0) * ((p.basePriceL >= 150) ? 1.08 : 1.0) },
  RCB:  { tag: 'Power Bat', pref: p => ((p.stats?.sr || 0) >= 145 ? 1.12 : 1.0) * (p.role === 'BAT' || p.role === 'WK' ? 1.06 : 1.0) },
  KKR:  { tag: 'AR + Spin', pref: p => (p.role === 'AR' ? 1.12 : 1.0) * (p.role === 'BOWL' && (p.stats?.eco || 9) < 7.8 ? 1.1 : 1.0) },
  SRH:  { tag: 'Explosive', pref: p => ((p.stats?.sr || 0) >= 150 ? 1.14 : 1.0) },
  RR:   { tag: 'Youth Gems',pref: p => (p.isCapped === false ? 1.18 : 1.0) * ((p.stats?.sr || 0) >= 140 ? 1.08 : 1.0) },
  DC:   { tag: 'Balanced',  pref: p => (p.role === 'WK' || p.role === 'BAT' ? 1.06 : 1.0) },
  PBKS: { tag: 'Bold Bids', pref: () => 1.09 },
  GT:   { tag: 'Bowl First',pref: p => (p.role === 'BOWL' && (p.stats?.eco || 9) <= 8.2 ? 1.14 : 1.0) },
  LSG:  { tag: 'AR Depth',  pref: p => (p.role === 'AR' || p.role === 'WK' ? 1.1 : 1.0) },
};

function countRemainingQualityByRole(role) {
  let cnt = 0;
  for (let i = state.queueIdx + 1; i < Math.min(state.queue.length, state.queueIdx + 120); i++) {
    const p = getPlayerById(state.queue[i]);
    if (!p || p.role !== role) continue;
    const st = state.results[p.id]?.status;
    if (st === 'SOLD' || st === 'UNSOLD') continue;
    if (computePlayerRating(p) >= 62) cnt++;
  }
  return cnt;
}

function computeAiValuationsForPlayer(player) {
  aiValuations = {};
  aiReasons = {};
  const purseScale = Math.max(0.18, state.purseCr / 100);
  const isSmarter = state.aiDifficulty === 'SMARTER';
  const diffMult = state.aiDifficulty === 'AGGRESSIVE' ? 1.24 : state.aiDifficulty === 'CHILL' ? 0.78 : isSmarter ? 0.98 : 1.0;

  const rating = computePlayerRating(player);
  const roleTarget = { WK: 2, BAT: 5, AR: 4, BOWL: 5 };
  // Real-time scarcity check: if few quality players of this role remain, managers pay a scarcity premium!
  const remainingQuality = countRemainingQualityByRole(player.role);
  const scarcityMult = (rating >= 65 && remainingQuality <= 3) ? 1.22 : (rating >= 60 && remainingQuality <= 6) ? 1.10 : 1.0;

  // Nonlinear star curve: rating 90+ players command massive IPL bids, rating 35 stays cheap!
  const rawMaxL = Math.max(
    player.basePriceL * 1.15,
    player.basePriceL + Math.pow(rating / 32, 2.55) * 105
  );

  for (const code of state.activeTeams) {
    if (isHumanTeamCode(code)) continue;
    const ts = state.teams[code];
    const osCount = getOverseasCount(code);
    const counts = getTeamRoleCounts(code);
    const curRoleCnt = counts[player.role] || 0;
    const targetRole = roleTarget[player.role] || 4;
    const targetSquadSize = Math.min(18, Math.max(11, Math.floor(state.purseCr / 5.5)));
    const slotsLeft = Math.max(1, targetSquadSize - ts.squad.length);
    const xiSlotsLeft = Math.max(0, 11 - ts.squad.length);
    const minReserveL = Math.max(0, (xiSlotsLeft - 1) * 30); // Always keep ₹30L per remaining XI slot!
    const spendablePurseL = Math.max(0, ts.purseL - minReserveL);
    const avgPerSlot = spendablePurseL / slotsLeft;
    const persona = AI_PERSONAS[code] || { tag: 'Balanced', pref: () => 1.0 };

    // 1. Hard overseas cap & picky final OS slots
    if (player.isOverseas && osCount >= MAX_OVERSEAS) {
      aiValuations[code] = 0; aiReasons[code] = '8/8 OS Full'; continue;
    }
    if (spendablePurseL < player.basePriceL && xiSlotsLeft > 1) {
      aiValuations[code] = 0; aiReasons[code] = 'Saving XI ₹'; continue;
    }
    if (player.isOverseas && osCount >= 6 && rating < 64) {
      aiValuations[code] = 0; aiReasons[code] = 'Hold OS Slot'; continue;
    }

    // 2. Squad balance + scarcity intelligence — stop overbuying same role!
    let needMult = 1.0;
    let reason = scarcityMult > 1.15 ? 'Scarcity!' : (rating >= 82 ? 'Star Chase' : (player.basePriceL <= 50 ? 'Value Buy' : persona.tag));
    if (curRoleCnt === 0) {
      needMult = 1.32;
      reason = `Needs ${player.role}`;
    } else if (curRoleCnt < targetRole - 1) {
      needMult = 1.14;
      reason = scarcityMult > 1.1 ? `Low ${player.role}!` : `Wants ${player.role}`;
    } else if (player.role === 'WK' && curRoleCnt >= 2 && rating < 76) {
      aiValuations[code] = 0; aiReasons[code] = 'WK Full'; continue;
    } else if (curRoleCnt >= targetRole + 1 && rating < 74) {
      needMult = 0.56;
      reason = `${player.role} Full`;
    } else if (curRoleCnt >= targetRole) {
      needMult = 0.76;
    }

    // 3. Budget reserve discipline so AI never wastes entire purse on 1 bench player!
    const reserveFactor = rating >= 84 ? 0.48 : rating >= 68 ? 0.31 : 0.17;
    const hardBudgetCap = Math.max(
      player.basePriceL,
      Math.min(spendablePurseL * (state.purseCr <= 20 ? 0.72 : reserveFactor), Math.max(player.basePriceL, avgPerSlot) * (rating >= 82 ? 3.4 : rating >= 66 ? 2.2 : 1.38))
    );

    if (isSmarter && rating < 46 && curRoleCnt >= 2) {
      aiValuations[code] = 0; aiReasons[code] = 'Low Rating'; continue;
    }
    if (isSmarter && player.isOverseas && osCount >= 4 && rating < 72) {
      aiValuations[code] = 0; aiReasons[code] = 'Hold OS Slot'; continue;
    }
    // Pure value + role need + franchise persona + scarcity (NO previous-team loyalty hijack!)
    const personaMult = persona.pref(player);
    const randVar = isSmarter ? (0.94 + Math.random() * 0.12) : (0.86 + Math.random() * 0.28);
    const computed = Math.min(hardBudgetCap, rawMaxL * purseScale * diffMult * needMult * scarcityMult * personaMult * randVar);

    if (isSmarter && slotsLeft > 4 && computed < player.basePriceL * 1.08 && rating < 60) {
      aiValuations[code] = 0; aiReasons[code] = 'Overpriced'; continue;
    }
    if (slotsLeft > 3 && ts.purseL < avgPerSlot * 1.08 && computed < player.basePriceL * 1.05 && rating < 55) {
      aiValuations[code] = 0; aiReasons[code] = 'Budget Cap'; continue;
    }

    aiValuations[code] = computed >= player.basePriceL ? Math.round(computed / 5) * 5 : 0;
    aiReasons[code] = aiValuations[code] > 0 ? reason : 'Pass';
  }
}

function scheduleAiBid() {
  clearAiTimer();
  if (state.auctionMode !== 'AI' || isAnimatingSold || timerPaused) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;
  const st = state.results[player.id]?.status;
  if (st === 'SOLD' || st === 'UNSOLD') return;

  const amountL = nextBidAmount(player);
  const eligibleAi = state.activeTeams.filter(code => {
    if (isHumanTeamCode(code)) return false;
    if ((aiValuations[code] || 0) < amountL) return false;
    return canBid(code, player, amountL).ok;
  });

  if (!eligibleAi.length) {
    // Mark AI teams that dropped out
    state.activeTeams.forEach(tc => {
      if (!isHumanTeamCode(tc) && tc !== state.currentLeader) passedTeams.add(tc);
    });
    return; // AI drops out — timer will auto-sell or auto-unsold (or instant if all humans also skip!)
  }

  // Pick eager AI bidder (prefer higher valuation margin)
  eligibleAi.sort((a, b) => (aiValuations[b] - amountL) - (aiValuations[a] - amountL));
  const pickCode = (eligibleAi.length > 1 && Math.random() < 0.35) ? eligibleAi[1] : eligibleAi[0];
  aiThinkingTeam = pickCode;

  // Dramatic human-like table hesitation: quick bids when cheap, tense pauses near AI's max ceiling!
  const headroomRatio = Math.max(0, Math.min(1, ((aiValuations[pickCode] || amountL) - amountL) / Math.max(100, aiValuations[pickCode] || 100)));
  const nearLimit = headroomRatio < 0.18;
  const delay = nearLimit
    ? 1750 + Math.random() * 1450
    : (state.currentLeader === null ? 850 + Math.random() * 900 : 700 + Math.random() * 1050);

  aiTimeout = setTimeout(() => {
    aiThinkingTeam = null;
    if (state.auctionMode !== 'AI' || isAnimatingSold || timerPaused) return;
    const curPlayer = getPlayerById(state.queue[state.queueIdx]);
    if (!curPlayer || curPlayer.id !== player.id) return;
    const nextL = nextBidAmount(curPlayer);
    if ((aiValuations[pickCode] || 0) >= nextL && canBid(pickCode, curPlayer, nextL).ok) {
      placeBid(pickCode, true);
    }
  }, delay);
}

// Per-team Skip / Pass (global scope): if all other teams skip -> INSTANT UNSOLD or SOLD!
function teamSkipPlayer(code) {
  if (typeof isOnlineGuest === 'function' && isOnlineGuest()) {
    if (code !== mp.myTeam) { showToast(`Only ${mp.myTeam} can skip!`); return; }
    sendGuestAction({ act: 'SKIP', teamCode: code });
    return;
  }
  if (isAnimatingSold) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;
  passedTeams.add(code);

  if (state.auctionMode === 'AI' && isHumanTeamCode(code)) {
    const amountL = nextBidAmount(player);
    const anyHumanLeft = state.activeTeams.some(tc => isHumanTeamCode(tc) && !passedTeams.has(tc) && tc !== state.currentLeader);
    const anyAiWants = state.activeTeams.some(tc => !isHumanTeamCode(tc) && !passedTeams.has(tc) && (aiValuations[tc] || 0) >= amountL && canBid(tc, player, amountL).ok);
    if (!anyHumanLeft && !anyAiWants) {
      showToast(state.currentLeader ? `All passed — SOLD to ${state.currentLeader}!` : `All skipped — UNSOLD!`);
      finalizePlayer(state.currentLeader ? 'SOLD' : 'UNSOLD');
      return;
    }
    renderAuction();
    showToast(`⏭ ${code} skipped ${player.name}`);
    scheduleAiBid();
    return;
  }

  const remaining = state.activeTeams.filter(tc => !passedTeams.has(tc) && tc !== state.currentLeader);
  if (remaining.length === 0) {
    showToast(state.currentLeader ? `All others skipped — SOLD to ${state.currentLeader}!` : `All teams skipped — UNSOLD!`);
    finalizePlayer(state.currentLeader ? 'SOLD' : 'UNSOLD');
    return;
  }
  showToast(`⏭ ${code} skipped (${passedTeams.size}/${state.activeTeams.length})`);
  renderAuction();
}
window.teamSkipPlayer = teamSkipPlayer;

function toggleTimerPause() {
  if (typeof isOnlineGuest === 'function' && isOnlineGuest()) {
    sendGuestAction({ act: 'WAIT' });
    return;
  }
  if (isAnimatingSold) return;
  timerPaused = !timerPaused;
  if (timerPaused) {
    clearAiTimer();
    showToast('⏳ WAIT — timer held! Bid to restart 10s');
  } else {
    showToast('▶ Timer continuing');
    scheduleAiBid();
  }
  updateTimerUI();
  if (typeof broadcastMpState === 'function' && isOnlineHost()) broadcastMpState(true);
}

function startTimer() {
  stopTimer();
  if (typeof isOnlineGuest === 'function' && isOnlineGuest()) {
    updateTimerUI();
    return; // Guest receives authoritative timer ticks from Host!
  }
  updateTimerUI();
  timerHandle = setInterval(() => {
    if (isAnimatingSold || timerPaused) return;
    if (timeLeft > 0) {
      timeLeft -= 1;
      if (timeLeft > 0 && timeLeft <= 3) playSound('tick');
      updateTimerUI();
      if (typeof broadcastMpState === 'function' && isOnlineHost()) broadcastMpState(true);
    }
    if (timeLeft <= 0) {
      stopTimer();
      clearAiTimer();
      // Auto-hammer at 0s: highest bidder wins SOLD, or no bidder = UNSOLD!
      finalizePlayer(state.currentLeader ? 'SOLD' : 'UNSOLD');
    }
  }, 1000);
}

function stopTimer() {
  if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
}

function updateTimerUI() {
  const pill = document.getElementById('timerPill');
  const fill = document.getElementById('timerFill');
  const pauseBtn = document.getElementById('pauseBtn');
  if (!pill || !fill) return;

  if (timerPaused) {
    pill.textContent = `⏳ WAIT ${timeLeft}s`;
    pill.classList.remove('urgent', 'call-out');
  } else if (timeLeft <= 3 && timeLeft > 0) {
    pill.textContent = timeLeft === 3 ? 'ONCE! 3s' : timeLeft === 2 ? 'TWICE! 2s' : 'FINAL! 1s';
    pill.classList.add('urgent', 'call-out');
  } else {
    pill.textContent = `${timeLeft}s`;
    pill.classList.toggle('urgent', timeLeft <= 4);
    pill.classList.remove('call-out');
  }
  fill.style.width = `${(timeLeft / TIMER_SECONDS) * 100}%`;

  if (pauseBtn) {
    pauseBtn.textContent = timerPaused ? '⏳ Waiting' : '⏳ Wait';
    pauseBtn.style.background = timerPaused ? 'rgba(56,189,248,0.28)' : '';
    pauseBtn.style.borderColor = timerPaused ? '#38bdf8' : 'rgba(56,189,248,0.45)';
  }

  // Manual SOLD button removed — strictly auto-sells to currentLeader ONLY when timer hits 0s!
  const autoStatus = document.getElementById('autoTimerStatus');
  if (autoStatus) {
    if (timerPaused) {
      autoStatus.textContent = '⏳ Timer Held';
    } else if (!state.currentLeader) {
      autoStatus.textContent = `0s → UNSOLD`;
      autoStatus.style.color = '#fda4af';
      autoStatus.style.borderColor = 'rgba(244,63,94,0.4)';
      autoStatus.style.background = 'rgba(244,63,94,0.14)';
    } else {
      autoStatus.textContent = `0s → ${state.currentLeader}`;
      autoStatus.style.color = '#6ee7b7';
      autoStatus.style.borderColor = 'rgba(16,185,129,0.45)';
      autoStatus.style.background = 'rgba(16,185,129,0.16)';
    }
  }
}

function canBid(teamCode, player, amountL) {
  const ts = state.teams[teamCode];
  if (!player || isAnimatingSold) return { ok: false, reason: '...' };
  const status = state.results[player.id]?.status;
  if (status === 'SOLD' || status === 'UNSOLD') return { ok: false, reason: 'Done' };
  if (state.currentLeader === teamCode) return { ok: false, reason: 'Lead ✓' };
  if (ts.squad.length >= MAX_SQUAD) return { ok: false, reason: 'Full' };
  if (player.isOverseas && getOverseasCount(teamCode) >= MAX_OVERSEAS) return { ok: false, reason: '8 OS' };
  if (ts.purseL < amountL) return { ok: false, reason: 'Low ₹' };
  return { ok: true, reason: '' };
}

function placeBid(teamCode, fromAi = false) {
  // If this device is an Online Guest, forward the bid request to the Host!
  if (typeof isOnlineGuest === 'function' && isOnlineGuest() && !fromAi) {
    if (teamCode !== mp.myTeam) { showToast(`Tap your own team (${mp.myTeam || 'none'})!`); return; }
    sendGuestAction({ act: 'BID', teamCode });
    return;
  }
  if (state.auctionMode === 'AI' && !fromAi && !isHumanTeamCode(teamCode)) {
    showToast(`🤖 ${teamCode} is controlled by AI!`);
    return;
  }
  const player = getPlayerById(state.queue[state.queueIdx]);
  const amountL = nextBidAmount(player);
  const check = canBid(teamCode, player, amountL);
  if (!check.ok) { if (!fromAi) showToast(`${teamCode}: ${check.reason}`); return; }
  state.bidHistory.push({ leader: state.currentLeader, amountL: state.currentBidL, byTeam: teamCode, bidL: amountL, at: Date.now() });
  state.currentLeader = teamCode;
  state.currentBidL = amountL;
  timeLeft = TIMER_SECONDS; // Reset strict 10s countdown on every bid!
  timerPaused = false;
  playSound('bid');
  saveState();
  renderAuction();
  if (typeof broadcastMpState === 'function' && isOnlineHost()) broadcastMpState(true);
  scheduleAiBid();
}

function undoBid() {
  if (isAnimatingSold) return;
  if (!state.bidHistory.length) { showToast('No bids to undo'); return; }
  clearAiTimer();
  const prev = state.bidHistory.pop();
  state.currentLeader = prev.leader;
  state.currentBidL = prev.amountL;
  timeLeft = TIMER_SECONDS;
  saveState();
  renderAuction();
  scheduleAiBid();
}

function completeSoldSale(player, winCode, winPrice) {
  const overlay = document.getElementById('stampOverlay');
  const mark = document.getElementById('stampMark');
  const stage = document.getElementById('centerStage');
  const hero = document.getElementById('playerHero');
  const winTeam = teamMap[winCode];

  state.teams[winCode].purseL -= winPrice;
  state.teams[winCode].squad.push({ playerId: player.id, priceL: winPrice });
  state.results[player.id] = { status: 'SOLD', team: winCode, priceL: winPrice };
  if (!Array.isArray(state.recentSales)) state.recentSales = [];
  state.recentSales.unshift({
    playerId: player.id, name: player.name, role: player.role,
    team: winCode, priceL: winPrice, basePriceL: player.basePriceL,
    status: 'SOLD', bids: state.bidHistory.length, at: Date.now(),
  });
  if (state.recentSales.length > 60) state.recentSales.length = 60;
  saveState();

  mark.textContent = 'SOLD!';
  mark.classList.remove('unsold');
  overlay.classList.remove('show');
  void overlay.offsetWidth;
  overlay.classList.add('show');
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
  playSound('stamp');
  showToast(`${player.name} SOLD to ${winCode} (${formatLakhs(winPrice)})`);
  if (typeof broadcastMpEvent === 'function' && isOnlineHost()) {
    broadcastMpEvent('STAMP', { mode: 'SOLD', msg: `${player.name} SOLD to ${winCode} (${formatLakhs(winPrice)})` });
    broadcastMpState(true);
  }

  setTimeout(() => {
    const heroRect = hero.getBoundingClientRect();
    const targetPod = document.getElementById(`pod-${winCode}`);
    const fly = document.createElement('div');
    fly.className = 'flying-player-card';
    fly.style.left = `${heroRect.left + 8}px`;
    fly.style.top = `${heroRect.top}px`;
    fly.style.width = `${Math.max(190, heroRect.width - 16)}px`;
    fly.style.borderColor = winTeam.primary;
    fly.innerHTML = `
      ${getPlayerAvatarHtml(player, winCode, 40)}
      <div style="flex:1;min-width:0;">
        <div style="font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${player.name}</div>
        <div style="font-size:10px;color:var(--gold);font-weight:800;">${winCode} • ${formatLakhs(winPrice)}</div>
      </div>
      <span class="flying-stamp-tag">SOLD</span>
    `;
    document.body.appendChild(fly);
    playSound('drop');

    let dx = 0, dy = 200;
    if (targetPod) {
      const tRect = targetPod.getBoundingClientRect();
      dx = (tRect.left + tRect.width / 2) - (heroRect.left + heroRect.width / 2);
      dy = (tRect.top + tRect.height / 2) - (heroRect.top + heroRect.height / 2);
    }

    requestAnimationFrame(() => {
      fly.style.transform = `translate(${dx}px, ${dy}px) scale(0.24) rotate(8deg)`;
      fly.style.opacity = '0.15';
    });

    setTimeout(() => {
      fly.remove();
      overlay.classList.remove('show');
      renderAuction();
      const refreshedPod = document.getElementById(`pod-${winCode}`);
      if (refreshedPod) {
        refreshedPod.classList.add('winner-pulse');
        setTimeout(() => refreshedPod.classList.remove('winner-pulse'), 600);
      }
      setTimeout(() => nextPlayer(), 420);
    }, 640);
  }, 460);
}

// Find if an active rival team has Right-to-Match (RTM) rights for this player
function findRtmEligibleTeam(player, winningCode, winPrice) {
  for (const code of state.activeTeams) {
    if (code === winningCode) continue;
    const ts = state.teams[code];
    if ((ts.rtmLeft ?? 2) <= 0) continue;
    if (ts.purseL < winPrice || ts.squad.length >= MAX_SQUAD) continue;
    if (player.isOverseas && getOverseasCount(code) >= MAX_OVERSEAS) continue;
    const playedPreviously = Object.values(player.seasonTeams || {}).some(v => String(v).startsWith(code));
    if (playedPreviously) return code;
  }
  return null;
}

// ---------- RUBBER STAMP + RTM CHECK + DROP-INTO-TEAM ANIMATION ----------
function finalizePlayer(mode, bypassRtm = false) {
  if (isAnimatingSold && !bypassRtm) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;
  isAnimatingSold = true;
  stopTimer();
  clearAiTimer();

  const overlay = document.getElementById('stampOverlay');
  const mark = document.getElementById('stampMark');
  const stage = document.getElementById('centerStage');
  const rtmBox = document.getElementById('rtmOverlay');

  if (mode === 'SOLD' && state.currentLeader) {
    const winCode = state.currentLeader;
    const winPrice = state.currentBidL;

    // Right to Match (RTM): strictly manual prompt for HUMAN teams ONLY — AI NEVER silently steals a leading bid!
    if (!bypassRtm) {
      const rtmTeam = findRtmEligibleTeam(player, winCode, winPrice);
      if (rtmTeam && (state.auctionMode !== 'AI' || isHumanTeamCode(rtmTeam)) && rtmBox) {
        const rt = teamMap[rtmTeam];
        if (rtmBox) {
          rtmBox.innerHTML = `
            <div class="team-logo-circle" style="width:46px;height:46px;background:linear-gradient(145deg,${rt.primary},${rt.dark});">${getTeamLogoSvg(rtmTeam, 26)}</div>
            <div style="font-size:10px;font-weight:900;color:#e9d5ff;letter-spacing:0.12em;">RIGHT TO MATCH (RTM)</div>
            <h3 style="font-size:16px;font-weight:900;">${rtmTeam} can match ${formatLakhs(winPrice)}!</h3>
            <p class="helper-note" style="color:#fff;">Use 1 RTM card (${state.teams[rtmTeam].rtmLeft ?? 2} left) to retain <strong>${player.name}</strong> from ${winCode}?</p>
            <div style="display:flex;gap:8px;width:100%;margin-top:6px;">
              <button class="primary-cta" style="padding:10px;font-size:12px;" id="useRtmYes">🔁 Use RTM</button>
              <button class="secondary-cta" style="padding:10px;font-size:12px;" id="useRtmNo">Decline</button>
            </div>
          `;
          rtmBox.classList.add('show');
          document.getElementById('useRtmYes').onclick = () => {
            rtmBox.classList.remove('show');
            state.teams[rtmTeam].rtmLeft = Math.max(0, (state.teams[rtmTeam].rtmLeft ?? 2) - 1);
            showToast(`🔁 ${rtmTeam} USED RTM! (${state.teams[rtmTeam].rtmLeft} left)`);
            completeSoldSale(player, rtmTeam, winPrice);
          };
          document.getElementById('useRtmNo').onclick = () => {
            rtmBox.classList.remove('show');
            completeSoldSale(player, winCode, winPrice);
          };
          return;
        }
      }
    }

    completeSoldSale(player, winCode, winPrice);
  } else {
    state.results[player.id] = { status: 'UNSOLD' };
    if (!Array.isArray(state.recentSales)) state.recentSales = [];
    state.recentSales.unshift({
      playerId: player.id, name: player.name, role: player.role,
      team: '', priceL: player.basePriceL, basePriceL: player.basePriceL,
      status: 'UNSOLD', bids: 0, at: Date.now(),
    });
    if (state.recentSales.length > 60) state.recentSales.length = 60;
    if (!state.acceleratedRound) {
      if (!Array.isArray(state.unsoldIds)) state.unsoldIds = [];
      if (!state.unsoldIds.includes(player.id)) state.unsoldIds.push(player.id);
    }
    saveState();
    mark.textContent = 'UNSOLD';
    mark.classList.add('unsold');
    overlay.classList.remove('show');
    void overlay.offsetWidth;
    overlay.classList.add('show');
    stage.classList.add('shake');
    playSound('unsold');
    showToast(`${player.name} goes UNSOLD`);
    setTimeout(() => {
      overlay.classList.remove('show');
      nextPlayer();
    }, 950);
  }
}

function nextPlayer() {
  if (!state.queue.length) return;
  // Advance strictly sequentially to next pending player (no repeating SOLD/UNSOLD!)
  let nextIdx = state.queueIdx + 1;
  while (nextIdx < state.queue.length) {
    const st = state.results[state.queue[nextIdx]]?.status;
    if (st !== 'SOLD' && st !== 'UNSOLD' && st !== 'SKIPPED') break;
    nextIdx++;
  }
  if (nextIdx >= state.queue.length) {
    if (Array.isArray(state.skippedIds) && state.skippedIds.length) {
      rerunSkippedPlayers();
      return;
    }
    if (!state.acceleratedRound && Array.isArray(state.unsoldIds) && state.unsoldIds.length) {
      rerunUnsoldPlayers();
      return;
    }
    stopTimer();
    showToast('🎉 All players & Accelerated Round completed! Opening Squads...');
    setTimeout(() => switchTab('squads'), 700);
    return;
  }
  state.queueIdx = nextIdx;
  loadCurrentPlayer();
  saveState();
  renderAuction();
  startTimer();
  if (typeof broadcastMpState === 'function' && isOnlineHost()) broadcastMpState(true);
  scheduleAiBid();
}

// ---------- Render Dynamic Bid Zones (2 to 10 teams) ----------
function zoneColsClass(n) {
  if (n <= 1) return 'cols-1';
  if (n === 2) return 'cols-2';
  if (n === 3) return 'cols-3';
  if (n === 4) return 'cols-4';
  return 'cols-5';
}

function renderBidZone(containerId, teamCodes, player, flipZone) {
  const zone = document.getElementById(containerId);
  zone.className = `bid-zone ${zoneColsClass(teamCodes.length)} ${flipZone ? 'flipped' : ''}`;
  zone.innerHTML = '';

  const compact = teamCodes.length >= 4;
  const amountL = player ? nextBidAmount(player) : 0;
  const incL = player && state.currentLeader !== null ? getIncrement(state.currentBidL) : 0;

  for (const code of teamCodes) {
    const t = teamMap[code];
    const ts = state.teams[code];
    const check = canBid(code, player, amountL);

    const isAiMode = state.auctionMode === 'AI';
    const isAiTeam = isAiMode && !isHumanTeamCode(code);
    const isHumanTeam = isAiMode && isHumanTeamCode(code);

    const pod = document.createElement('div');
    pod.className = `bid-pod ${state.currentLeader === code ? 'leading' : ''} ${aiThinkingTeam === code ? 'ai-thinking' : ''}`;
    pod.id = `pod-${code}`;

    const roleTag = isHumanTeam
      ? `<span class="role-pill-you">YOU</span>`
      : isAiTeam
        ? `<span class="role-pill-ai">AI</span>`
        : '';

    const hasPassed = passedTeams.has(code);
    const aiReason = aiReasons[code] || '';
    const btnText = isAiTeam
      ? (state.currentLeader === code
          ? `Lead • ${aiReason || 'Bid'}`
          : ((aiValuations[code] || 0) >= amountL && check.ok ? `${aiReason || 'AI Bid'}` : (aiReason || 'Out')))
      : hasPassed
        ? 'Skip ✓'
        : check.ok
          ? (teamCodes.length >= 2
              ? `${formatLakhs(amountL)}`
              : (incL > 0 ? `BID ${formatLakhs(amountL)} (+${formatLakhs(incL)})` : `OPEN ${formatLakhs(amountL)}`))
          : check.reason;

    const showCornerSkip = !isAiTeam && !(state.auctionMode === 'AI' && teamCodes.length >= 2);
    const showRtmBadge = teamCodes.length === 1;

    const maxPurseL = Math.max(1, state.purseCr * 100);
    const pursePct = Math.max(0, Math.min(100, Math.round((ts.purseL / maxPurseL) * 100)));
    const purseBarColor = pursePct > 45 ? t.primary : pursePct > 20 ? '#e2b96f' : '#fb7185';
    pod.innerHTML = `
      <div class="pod-top-row">
        <div class="pod-id">
          <div class="team-logo-circle" style="width:${compact ? 22 : 26}px;height:${compact ? 22 : 26}px;background:linear-gradient(145deg,${t.primary},${t.dark});">
            ${getTeamLogoSvg(code, compact ? 14 : 17)}
          </div>
          <span class="pod-code">${code}</span>
          ${roleTag}
          ${showRtmBadge ? `<span class="rtm-pill" title="Right-to-Match cards remaining">RTM:${ts.rtmLeft ?? 2}</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <span class="pod-purse">${formatLakhs(ts.purseL)}</span>
          <button type="button" class="pod-squad-btn" data-sq="${code}" title="View ${code} squad">⤢ ${ts.squad.length}</button>
        </div>
      </div>
      <div class="bid-btn-row">
        <button type="button" class="pod-bid-btn" ${(isAiTeam || !check.ok) ? 'disabled' : ''} style="background:linear-gradient(115deg,${t.primary},${t.dark});color:${t.text};">
          ${teamCodes.length === 1 ? `<span>${getTeamLogoSvg(code, 18)}</span>` : ''}
          <span>${btnText}</span>
          ${teamCodes.length === 1 ? `<span style="font-size:10px;opacity:0.85;">${code}</span>` : ''}
        </button>
        ${showCornerSkip ? `<button type="button" class="pod-skip-corner" ${hasPassed ? 'style="background:rgba(244,63,94,0.28);border-color:#f43f5e;color:#fda4af;"' : ''} title="${code} Skip / Pass">⏭</button>` : ''}
      </div>
      <div class="pod-purse-track"><div class="pod-purse-fill" style="width:${pursePct}%;background:${purseBarColor};"></div></div>
    `;

    pod.querySelector('.pod-bid-btn').onclick = () => { passedTeams.delete(code); placeBid(code, false); };
    const cornerSkip = pod.querySelector('.pod-skip-corner');
    if (cornerSkip) cornerSkip.onclick = e => { e.stopPropagation(); teamSkipPlayer(code); };
    const sqBtn = pod.querySelector('.pod-squad-btn');
    if (sqBtn) sqBtn.onclick = e => { e.stopPropagation(); openSquadDrawer(code); };
    zone.appendChild(pod);
  }
}

function renderAuction() {
  applyTeamGradientTheme();
  const player = getPlayerById(state.queue[state.queueIdx]);
  if (!player) return;

  const { top, bottom } = splitActiveTeams();
  const pTeam = state.currentLeader || playerPrimaryTeam(player);
  const flag = COUNTRY_FLAGS[player.country] || (player.isOverseas ? '✈️' : '🇮🇳');

  document.getElementById('stageQueuePos').textContent = `${state.queueIdx + 1}/${state.queue.length}`;
  const setBanner = document.getElementById('setCategoryBanner');
  if (setBanner) {
    if (state.acceleratedRound) {
      setBanner.textContent = `↺ ACCELERATED ROUND • ${getPlayerSetInfo(player).label}`;
      setBanner.classList.add('accelerated');
    } else {
      const si = getPlayerSetInfo(player);
      setBanner.textContent = `SET ${si.num} • ${si.label}`;
      setBanner.classList.remove('accelerated');
    }
  }
  const skipBtn = document.getElementById('rerunSkippedBtn');
  if (skipBtn) {
    const sc = Array.isArray(state.skippedIds) ? state.skippedIds.length : 0;
    skipBtn.style.display = sc > 0 ? 'inline-flex' : 'none';
    skipBtn.textContent = `⏭ ${sc}`;
    skipBtn.title = `Tap to bring back ${sc} skipped players`;
  }
  const unsBtn = document.getElementById('rerunUnsoldBtn');
  if (unsBtn) {
    const uc = Array.isArray(state.unsoldIds) ? state.unsoldIds.length : 0;
    unsBtn.style.display = uc > 0 ? 'inline-flex' : 'none';
    unsBtn.textContent = `↺ ${uc}`;
    unsBtn.title = `Accelerated Round: bring back ${uc} unsold players`;
  }
  document.getElementById('slabPill').textContent = `Next +${formatLakhs(getIncrement(state.currentBidL || player.basePriceL))}`;
  document.getElementById('playerPhotoSlot').innerHTML = getPlayerAvatarHtml(player, pTeam, 58);
  document.getElementById('playerName').textContent = player.name;
  document.getElementById('playerRole').textContent = player.role;
  const capEl = document.getElementById('playerCapTag');
  if (capEl) {
    const capped = player.isCapped !== false;
    capEl.textContent = capped ? 'CAPPED' : 'UNCAPPED';
    capEl.style.background = capped ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.24)';
    capEl.style.color = capped ? '#6ee7b7' : '#fde68a';
  }
  document.getElementById('playerCountry').textContent = `${flag} ${player.country}`;
  document.getElementById('playerBase').textContent = `Base ${formatLakhs(player.basePriceL)}`;

  document.getElementById('stageSeasons').innerHTML = (() => {
    const uniqTeams = [...new Set(Object.values(player.seasonTeams || {}).map(v => String(v).split(' ')[0]).filter(v => v && v !== 'POOL'))];
    const isLegend = (player.seasons || []).some(y => y <= 2022) && !player.seasons.includes(2025);
    const pills = [isLegend ? `<span class="s-badge" style="color:var(--gold);border-color:rgba(226,185,111,0.45);">👑 LEGEND</span>` : `<span class="s-badge">IPL</span>`];
    uniqTeams.slice(0, 3).forEach(tc => pills.push(`<span class="s-badge">${tc}</span>`));
    return pills.join('');
  })();
  const uniqHist = [...new Set(Object.values(player.seasonTeams || {}).map(v => String(v).trim()).filter(Boolean))].join(' • ');
  document.getElementById('playerHistory').textContent = player.note ? `${uniqHist} ★ ${player.note}` : (uniqHist || 'IPL All-Time Pool');

  const statChips = formatStatChips(player);
  document.getElementById('statsStrip').innerHTML = statChips.map(c =>
    `<div class="stat-box"><strong>${c.value}</strong><span>${c.label}</span></div>`
  ).join('');

  // Dynamic Player Photo Watermark Backdrop + Shot Highlights Strip (no dull black box!)
  const bd = document.getElementById('stageBackdrop');
  if (bd) {
    const cachedUrl = (typeof getResolvedPhotoUrl === 'function' ? getResolvedPhotoUrl(player) : '') || '';
    bd.style.backgroundImage = cachedUrl ? `url("${cachedUrl}")` : 'none';
    if (!cachedUrl && typeof fetchRealPlayerPhoto === 'function') {
      fetchRealPlayerPhoto(player, url => {
        const cur = getPlayerById(state.queue[state.queueIdx]);
        if (cur && cur.id === player.id) bd.style.backgroundImage = `url("${url}")`;
      }, true);
    }
  }
  if (typeof preloadUpcomingPhotos === 'function') {
    preloadUpcomingPhotos(state.queue, state.queueIdx + 1, 8);
  }
  if (isAnalysisExpanded) renderAnalysisPanel(player);
  const hlText = document.getElementById('hlTickerText');
  const hlLink = document.getElementById('hlWatchLink');
  if (hlText) {
    const st = player.stats || {};
    const rating = typeof computePlayerRating === 'function' ? computePlayerRating(player) : 60;
    const roleLine = player.role === 'BOWL'
      ? `🎯 ${st.wickets || 0} WKTS • ECO ${st.eco || 8.0} • DEATH & POWERPLAY THREAT`
      : player.role === 'AR'
        ? `⚡ ${st.runs || 0} RUNS + ${st.wickets || 0} WKTS • SR ${st.sr || 135} • MATCH-WINNER`
        : `🏏 ${st.runs || 0} RUNS • SR ${st.sr || 135} • AVG ${st.avg || 30} • POWER HITTER`;
    hlText.textContent = `⭐ RTG ${rating}/99 • ${player.name.toUpperCase()} • ${roleLine} • IPL ALL-TIME HIGHLIGHTS   •   `;
  }
  if (hlLink) {
    hlLink.onclick = () => openHighlightsModal(player);
  }

  document.getElementById('currentBidText').textContent = formatLakhs(state.currentBidL);
  const leaderBadge = document.getElementById('currentLeaderBadge');
  const bidBarEl = document.getElementById('currentBidBar');
  const cbLabel = bidBarEl ? bidBarEl.querySelector('.cb-left span') : null;
  const cbAmount = document.getElementById('currentBidText');
  if (state.currentLeader) {
    const lt = teamMap[state.currentLeader];
    leaderBadge.innerHTML = `${getTeamLogoSvg(lt.code, 18)} <span>${lt.code}</span>`;
    leaderBadge.style.background = lt.text === '#111827' ? 'rgba(17,24,39,0.16)' : 'rgba(7,9,13,0.42)';
    leaderBadge.style.borderColor = lt.text === '#111827' ? 'rgba(17,24,39,0.35)' : 'rgba(255,255,255,0.38)';
    leaderBadge.style.color = lt.text;
    if (bidBarEl) {
      bidBarEl.style.background = `linear-gradient(115deg, ${lt.primary} 0%, ${lt.dark} 100%)`;
      bidBarEl.style.borderColor = lt.secondary || lt.primary;
      bidBarEl.style.boxShadow = `0 0 26px ${lt.primary}55, inset 0 1px 0 rgba(255,255,255,0.35)`;
      bidBarEl.classList.remove('bid-flash');
      void bidBarEl.offsetWidth;
      bidBarEl.classList.add('bid-flash');
    }
    if (cbLabel) {
      cbLabel.textContent = `HIGHEST BID • ${lt.name.toUpperCase()}`;
      cbLabel.style.color = lt.text;
      cbLabel.style.opacity = '0.92';
    }
    if (cbAmount) cbAmount.style.color = lt.text;
  } else {
    leaderBadge.textContent = 'Opening Bid';
    leaderBadge.style.background = '';
    leaderBadge.style.borderColor = '';
    leaderBadge.style.color = '';
    if (bidBarEl) {
      bidBarEl.style.background = '';
      bidBarEl.style.borderColor = '';
      bidBarEl.style.boxShadow = '';
      bidBarEl.classList.remove('bid-flash');
    }
    if (cbLabel) {
      cbLabel.textContent = 'Current Bid';
      cbLabel.style.color = '';
      cbLabel.style.opacity = '';
    }
    if (cbAmount) cbAmount.style.color = '';
  }
  renderBidHistoryTrail();
  if (document.getElementById('historyModal')?.classList.contains('open')) renderHistoryModal();

  renderBidZone('topBidZone', top, player, state.flipTop);
  renderBidZone('bottomBidZone', bottom, player, false);

  // Big convenient BID + SKIP button right above Wait/Undo/Skip when playing against AI!
  const heroRow = document.getElementById('aiHeroBidRow');
  const heroBtn = document.getElementById('aiHeroBidBtn');
  const heroSkip = document.getElementById('aiHeroSkipBtn');
  if (heroRow && heroBtn) {
    const onlineGuestSeat = (typeof isOnlineGuest === 'function' && isOnlineGuest() && mp.myTeam) ? mp.myTeam : null;
    const onlineHostSeat = (typeof isOnlineHost === 'function' && isOnlineHost() && mp.myTeam) ? mp.myTeam : null;
    const humans = getHumanTeamsActive();
    const myCode = onlineGuestSeat || onlineHostSeat || ((state.auctionMode === 'AI' && humans.length >= 1) ? humans[0] : null);
    if (myCode && teamMap[myCode]) {
      const mt = teamMap[myCode];
      const amountL = nextBidAmount(player);
      const incL = state.currentLeader !== null ? getIncrement(state.currentBidL) : 0;
      const chk = canBid(myCode, player, amountL);
      const passed = passedTeams.has(myCode);
      heroRow.style.display = 'flex';
      heroBtn.style.background = `linear-gradient(115deg, ${mt.primary}, ${mt.dark})`;
      heroBtn.style.color = mt.text;
      heroBtn.disabled = !chk.ok;
      heroBtn.innerHTML = chk.ok
        ? `<span>${getTeamLogoSvg(myCode, 18)}</span><span>${incL > 0 ? `BID ${formatLakhs(amountL)} (+${formatLakhs(incL)})` : `OPEN ${formatLakhs(amountL)}`}</span><span style="font-size:10px;font-weight:900;">YOU</span>`
        : `<span>${getTeamLogoSvg(myCode, 18)}</span><span>${passed ? 'Skipped ⏭' : chk.reason}</span><span style="font-size:10px;font-weight:900;">${myCode}</span>`;
      heroBtn.onclick = () => { passedTeams.delete(myCode); placeBid(myCode, false); };
      if (heroSkip) {
        heroSkip.onclick = () => teamSkipPlayer(myCode);
        heroSkip.style.background = passed ? 'rgba(244,63,94,0.28)' : '';
      }
    } else {
      heroRow.style.display = 'none';
    }
  }

  updateTimerUI();

  if (document.getElementById('arenaSquadDrawer').classList.contains('open')) {
    renderSquadDrawer();
  }
}

// ---------- Expandable / Maximizable In-Arena Squad Drawer ----------
function openSquadDrawer(teamCode) {
  if (teamCode) drawerTeam = teamCode;
  else if (!state.activeTeams.includes(drawerTeam)) drawerTeam = state.activeTeams[0];
  document.getElementById('arenaSquadDrawer').classList.add('open');
  renderSquadDrawer();
}

function closeSquadDrawer() {
  document.getElementById('arenaSquadDrawer').classList.remove('open');
}

function releasePlayer(teamCode, playerId) {
  const ts = state.teams[teamCode];
  if (!ts) return;
  const idx = ts.squad.findIndex(it => it.playerId === playerId);
  if (idx < 0) return;
  const [removed] = ts.squad.splice(idx, 1);
  const p = getPlayerById(playerId);
  ts.purseL += removed.priceL;
  delete state.results[playerId];
  // Put released player back into auction pool queue so they can be re-auctioned!
  if (!state.queue.includes(playerId)) {
    state.queue.push(playerId);
  }
  saveState();
  renderSquads();
  if (document.getElementById('arenaSquadDrawer')?.classList.contains('open')) renderSquadDrawer();
  showToast(`Released ${p ? p.name : 'player'} • +${formatLakhs(removed.priceL)} refunded to ${teamCode}`);
}

function renderSquadDrawer() {
  const tabs = document.getElementById('drawerTeamTabs');
  tabs.innerHTML = state.activeTeams.map(code => {
    const t = teamMap[code];
    const cnt = state.teams[code].squad.length;
    return `<button class="pill-btn ${code === drawerTeam ? 'active' : ''}" data-dt="${code}" style="display:inline-flex;align-items:center;gap:4px;">
      <span style="width:8px;height:8px;border-radius:50%;background:${t.primary};display:inline-block;"></span>
      ${code} (${cnt})
    </button>`;
  }).join('');
  tabs.querySelectorAll('[data-dt]').forEach(b => {
    b.onclick = () => { drawerTeam = b.dataset.dt; renderSquadDrawer(); };
  });

  const t = teamMap[drawerTeam];
  const ts = state.teams[drawerTeam];
  const os = getOverseasCount(drawerTeam);
  document.getElementById('drawerSubTitle').textContent = `${t.name} • Purse Left: ${formatLakhs(ts.purseL)} • ${ts.squad.length}/${MAX_SQUAD} players • ${os}/${MAX_OVERSEAS} OS`;
  const drBtn = document.getElementById('drawerImportBtn');
  if (drBtn) drBtn.textContent = state.activeTeams.length === 2 ? '🏏 Match' : '🏆 Tourn.';

  const body = document.getElementById('drawerBody');
  if (!ts.squad.length) {
    body.innerHTML = `<div class="card" style="text-align:center;">
      <div class="team-logo-circle" style="margin:0 auto 8px;width:44px;height:44px;background:linear-gradient(145deg,${t.primary},${t.dark});">${getTeamLogoSvg(t.code, 26)}</div>
      <div style="font-size:13px;font-weight:800;">${t.name} hasn't bought any player yet.</div>
      <div class="helper-note" style="margin-top:4px;">Bid & hit SOLD to drop stamped players right into ${t.code}!</div>
    </div>`;
    return;
  }

  body.innerHTML = ts.squad.map(it => {
    const p = getPlayerById(it.playerId);
    if (!p) return '';
    const st = p.stats || computeStats(p.name, p.role);
    const statLine = p.role === 'BOWL' ? `${st.matches}M • ${st.wickets}W • Eco ${st.eco}` : `${st.matches}M • ${st.runs}R • SR ${st.sr}`;
    return `<div class="player-row" style="border-color:${t.primary}66;">
      ${getPlayerAvatarHtml(p, t.code, 46)}
      <div class="player-row-left">
        <div class="player-row-name">${p.name} ${p.isOverseas ? '✈️' : ''}</div>
        <div class="player-row-sub">${p.role} • ${p.country}</div>
        <div class="player-row-stats">${statLine}</div>
      </div>
      <strong style="color:var(--gold);font-size:12px;">${formatLakhs(it.priceL)}</strong>
      <button type="button" class="icon-btn" style="padding:3px 6px;font-size:9px;color:#fda4af;" onclick="releasePlayer('${drawerTeam}','${p.id}')">Release</button>
    </div>`;
  }).join('');
}

// ---------- Expandable Full-Screen Player Analysis Panel (Side Arrow) ----------
let isAnalysisExpanded = false;

function toggleAnalysisPanel(forceState) {
  isAnalysisExpanded = typeof forceState === 'boolean' ? forceState : !isAnalysisExpanded;
  const arena = document.getElementById('auctionArena');
  const btn = document.getElementById('toggleAnalysisBtn');
  if (arena) arena.classList.toggle('analysis-mode', isAnalysisExpanded);
  if (btn) {
    btn.classList.toggle('expanded', isAnalysisExpanded);
    btn.textContent = isAnalysisExpanded ? '⌃' : '⌄';
    btn.title = isAnalysisExpanded ? 'Minimize Analysis' : 'Expand Full Player Stats & Analysis';
  }
  if (isAnalysisExpanded) {
    const p = getPlayerById(state.queue[state.queueIdx]);
    if (p) renderAnalysisPanel(p);
  }
}

function setCustomPlayerPhotoPrompt(playerId) {
  const p = getPlayerById(playerId);
  if (!p) return;
  const cur = (typeof getResolvedPhotoUrl === 'function' ? getResolvedPhotoUrl(p) : '') || '';
  const url = prompt(`Paste studio photoshoot / photo URL for ${p.name}:`, cur);
  if (url === null) return;
  const clean = url.trim();
  if (clean && !/^https?:\/\//i.test(clean)) {
    showToast('Please enter a valid http/https image URL');
    return;
  }
  if (typeof customPhotoOverrides !== 'undefined') {
    if (clean) customPhotoOverrides[p.id] = clean;
    else delete customPhotoOverrides[p.id];
    saveCustomPhotos();
  }
  p.photoUrl = clean;
  if (clean && typeof applyLivePhotoUrl === 'function') applyLivePhotoUrl(p.name, clean);
  if (document.getElementById('view-auction')?.classList.contains('active')) renderAuction();
  if (document.getElementById('playerDetailModal')?.classList.contains('open')) openPlayerDetail(p);
  showToast(clean ? `📸 Updated photo for ${p.name}!` : `Cleared custom photo`);
}

function computeCatchesAndSeasons(player) {
  const st = player.stats || computeStats(player.name, player.role);
  const matches = Math.max(1, st.matches || 10);
  const totalCatches = player.role === 'WK'
    ? Math.round(matches * 0.78)
    : player.role === 'BAT'
      ? Math.round(matches * 0.44)
      : player.role === 'AR'
        ? Math.round(matches * 0.38)
        : Math.round(matches * 0.24);

  // Build deterministic year-by-year table spanning their active IPL career (capped neatly to latest 6 shown seasons or all listed)
  const listed = (player.seasons || []).slice().sort((a, b) => a - b);
  let years = listed;
  if (listed.length === 2 && listed[1] - listed[0] > 2) {
    // Expand legend range (e.g. 2008..2019 -> up to 6 key seasons cleanly)
    const start = listed[0], end = listed[1];
    const span = Math.min(6, end - start + 1);
    years = [];
    for (let i = 0; i < span; i++) {
      years.push(Math.round(start + (i * (end - start)) / Math.max(1, span - 1)));
    }
  } else if (listed.length > 6) {
    years = listed.slice(-6);
  }
  if (!years.length) years = [2025];

  const rows = [];
  let remM = matches, remR = st.runs || 0, remW = st.wickets || 0, remC = totalCatches;
  const baseTeam = playerPrimaryTeam(player);
  const weights = years.map((y, i) => 0.75 + (((hashNum(player.name + y) + i * 17) % 60) / 100));
  const wSum = weights.reduce((a, b) => a + b, 0) || 1;

  for (let i = 0; i < years.length; i++) {
    const isLast = i === years.length - 1;
    const share = weights[i] / wSum;
    const y = years[i];
    const m = isLast ? Math.max(0, remM) : Math.min(remM, Math.max(1, Math.round(matches * share)));
    const r = isLast ? Math.max(0, remR) : Math.min(remR, Math.round((st.runs || 0) * share));
    const w = isLast ? Math.max(0, remW) : Math.min(remW, Math.round((st.wickets || 0) * share));
    const c = isLast ? Math.max(0, remC) : Math.min(remC, Math.round(totalCatches * share));
    remM -= m; remR -= r; remW -= w; remC -= c;
    const tm = String(player.seasonTeams?.[y] || baseTeam).split(' ')[0];
    rows.push({ year: y, team: tm, m, r, w, c });
  }
  return { totalCatches, rows: rows.reverse() };
}

function renderSeasonBreakdownHtml(player) {
  const { totalCatches, rows } = computeCatchesAndSeasons(player);
  return {
    totalCatches,
    html: `
      <div class="card" style="padding:10px;">
        <div class="section-label" style="margin-bottom:6px;">
          <span>Season-by-Season Stats</span>
          <span style="color:var(--gold);font-size:8.5px;">Est. Career Split</span>
        </div>
        <div class="sb-table">
          <div class="sb-row sb-head"><span>Year</span><span>Team</span><span>M</span><span>Runs</span><span>Wkts</span><span>Ct</span></div>
          ${rows.map(rw => `
            <div class="sb-row">
              <strong>${rw.year}</strong>
              <span style="color:var(--gold);">${rw.team}</span>
              <span>${rw.m}</span>
              <span>${rw.r}</span>
              <span>${rw.w}</span>
              <span>${rw.c}</span>
            </div>`).join('')}
        </div>
        <div class="helper-note" style="font-size:9px;margin-top:5px;">Yearly split is modeled proportionally from career totals (exact box-score logs require a live sports API).</div>
      </div>`,
  };
}

function renderAnalysisPanel(player) {
  const panel = document.getElementById('playerAnalysisPanel');
  if (!panel || !player) return;
  const st = player.stats || computeStats(player.name, player.role);
  const rating = computePlayerRating(player);
  const { totalCatches, html: seasonTableHtml } = renderSeasonBreakdownHtml(player);
  const batPct = Math.min(99, Math.max(20, Math.round(((st.sr || 120) * 0.45) + Math.min(45, (st.runs || 0) / 140))));
  const bowlPct = Math.min(99, Math.max(12, Math.round((st.wickets || 0) > 0 ? Math.min(55, (st.wickets || 0) / 3) + Math.max(15, (11 - (st.eco || 9)) * 9) : 14)));
  const expPct = Math.min(99, Math.max(18, Math.round(((st.matches || 10) / 220) * 100)));
  const demandPct = Math.min(99, Math.max(28, Math.round(rating * 0.88 + (player.role === 'AR' || player.role === 'WK' ? 8 : 0))));
  const teamsList = [...new Set(Object.values(player.seasonTeams || {}).map(v => String(v).split(' ')[0]).filter(v => v && v !== 'POOL'))];
  const roleTarget = { WK: 2, BAT: 5, AR: 4, BOWL: 5 };

  panel.innerHTML = `
    <div class="pa-scroll">
      <div class="pa-head-row">
        <span class="s-badge" style="color:var(--gold);border-color:rgba(226,185,111,0.5);">⭐ RATING ${rating}/99</span>
        <span class="s-badge">${player.role} • ${player.isCapped !== false ? 'CAPPED' : 'UNCAPPED'}${player.isOverseas ? ' • OS' : ''}</span>
        <button type="button" class="icon-btn" style="padding:3px 8px;font-size:9.5px;" onclick="setCustomPlayerPhotoPrompt('${player.id}')">📷 Photo</button>
      </div>

      <div class="pa-stats-grid" style="grid-template-columns:repeat(4,1fr);">
        <div class="stat-box"><strong>${st.matches || 0}</strong><span>MATCHES</span></div>
        <div class="stat-box"><strong>${st.runs || 0}</strong><span>RUNS</span></div>
        <div class="stat-box"><strong>${st.wickets || 0}</strong><span>WICKETS</span></div>
        <div class="stat-box"><strong>${totalCatches}</strong><span>CATCHES</span></div>
        <div class="stat-box"><strong>${st.sr ? Number(st.sr).toFixed(1) : '—'}</strong><span>SR</span></div>
        <div class="stat-box"><strong>${st.avg ? Number(st.avg).toFixed(1) : '—'}</strong><span>AVG</span></div>
        <div class="stat-box"><strong>${st.eco ? Number(st.eco).toFixed(1) : '—'}</strong><span>ECO</span></div>
        <div class="stat-box"><strong>${rating}</strong><span>RTG</span></div>
      </div>

      ${seasonTableHtml}

      <div class="card" style="padding:10px;display:flex;flex-direction:column;gap:6px;">
        <div class="section-label" style="margin-bottom:2px;"><span>Performance Breakdown</span><span>${player.note || 'IPL Career'}</span></div>
        <div><div class="pa-bar-lbl"><span>Overall Impact</span><strong>${rating}/99</strong></div><div class="hl-bar"><div class="hl-bar-fill" style="width:${rating}%;"></div></div></div>
        <div><div class="pa-bar-lbl"><span>Batting Power</span><strong>${batPct}%</strong></div><div class="hl-bar"><div class="hl-bar-fill" style="width:${batPct}%;background:linear-gradient(90deg,#f59e0b,#fde68a);"></div></div></div>
        <div><div class="pa-bar-lbl"><span>Bowling Control</span><strong>${bowlPct}%</strong></div><div class="hl-bar"><div class="hl-bar-fill" style="width:${bowlPct}%;background:linear-gradient(90deg,#38bdf8,#818cf8);"></div></div></div>
        <div><div class="pa-bar-lbl"><span>IPL Experience</span><strong>${st.matches || 0}M</strong></div><div class="hl-bar"><div class="hl-bar-fill" style="width:${expPct}%;background:linear-gradient(90deg,#34d399,#6ee7b7);"></div></div></div>
        <div><div class="pa-bar-lbl"><span>Auction Demand</span><strong>${demandPct}%</strong></div><div class="hl-bar"><div class="hl-bar-fill" style="width:${demandPct}%;background:linear-gradient(90deg,#fb7185,#e2b96f);"></div></div></div>
      </div>

      <div class="card" style="padding:10px;">
        <div class="section-label" style="margin-bottom:6px;"><span>Franchise Fit Analysis</span><span>Base ${formatLakhs(player.basePriceL)}</span></div>
        <div class="pa-fit-list">
          ${state.activeTeams.map(c => {
            const t = teamMap[c];
            const ts = state.teams[c];
            const cnt = getTeamRoleCounts(c)[player.role] || 0;
            const tgt = roleTarget[player.role] || 4;
            const os = getOverseasCount(c);
            const fit = (player.isOverseas && os >= MAX_OVERSEAS) ? { txt: 'OS Full', col: '#fda4af' }
              : (cnt < tgt - 1) ? { txt: '🔥 Strong Fit', col: '#6ee7b7' }
              : (cnt < tgt) ? { txt: '⚖ Good Depth', col: '#e2b96f' }
              : { txt: '✓ Covered', col: '#939db0' };
            return `<div class="pa-fit-row">
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="bh-dot" style="background:${t.primary};"></span>
                <strong>${c}</strong>
                <span style="font-size:9.5px;color:var(--text-dim);">${player.role}: ${cnt}/${tgt} • ${formatLakhs(ts.purseL)}</span>
              </div>
              <span style="font-size:9.5px;font-weight:800;color:${fit.col};">${fit.txt}</span>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="helper-note" style="text-align:center;">IPL Franchises: <strong>${teamsList.join(' • ') || 'Auction Pool'}</strong></div>
      <button type="button" class="secondary-cta" style="padding:8px;font-size:11px;color:var(--gold);" onclick="toggleAnalysisPanel(false)">⌃ Minimize Analysis &amp; Return to Auction</button>
    </div>
  `;
}

// ---------- Player Detail Modal ----------
function openPlayerDetail(player) {
  const res = state.results[player.id];
  const displayTeam = res?.team || playerPrimaryTeam(player);
  const tInfo = teamMap[displayTeam] || IPL_TEAMS[0];
  const st = player.stats || computeStats(player.name, player.role);
  const { totalCatches, html: seasonTableHtml } = renderSeasonBreakdownHtml(player);
  const uniqTeams = [...new Set(Object.values(player.seasonTeams || {}).map(v => String(v).trim()).filter(Boolean))];
  const teamsHtml = uniqTeams.map(tm => `<span class="s-badge">${tm}</span>`).join('');
  document.getElementById('playerDetailBody').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div style="display:flex;align-items:center;gap:10px;">
        ${getPlayerAvatarHtml(player, displayTeam, 74)}
        <div>
          <h3 style="font-size:18px;font-weight:900;">${player.name}</h3>
          <div class="helper-note">${COUNTRY_FLAGS[player.country] || '🌍'} ${player.country} • ${player.role} • ${player.isCapped !== false ? 'Capped' : 'Uncapped'}</div>
          <div style="font-size:11px;color:var(--gold);font-weight:800;margin-top:2px;">
            ${res?.status === 'SOLD' ? `SOLD to ${res.team} for ${formatLakhs(res.priceL)}` : res?.status === 'UNSOLD' ? 'UNSOLD' : `Base Price: ${formatLakhs(player.basePriceL)}`}
          </div>
        </div>
      </div>
      <button class="icon-btn" onclick="document.getElementById('playerDetailModal').classList.remove('open')">✕</button>
    </div>
    <div class="pa-stats-grid" style="grid-template-columns:repeat(4,1fr);">
      <div class="stat-box"><strong>${st.matches || 0}</strong><span>MAT</span></div>
      <div class="stat-box"><strong>${st.runs || 0}</strong><span>RUNS</span></div>
      <div class="stat-box"><strong>${st.wickets || 0}</strong><span>WKTS</span></div>
      <div class="stat-box"><strong>${totalCatches}</strong><span>CT</span></div>
    </div>
    ${seasonTableHtml}
    <div class="chip-row">${teamsHtml}</div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px;border-radius:12px;background:linear-gradient(120deg,${tInfo.primary}55,rgba(255,255,255,0.05));border:1px solid var(--border);">
      <div style="display:flex;align-items:center;gap:8px;">
        <div class="team-logo-circle" style="background:linear-gradient(145deg,${tInfo.primary},${tInfo.dark});">${getTeamLogoSvg(tInfo.code, 20)}</div>
        <div style="font-size:12px;font-weight:800;">${tInfo.name}${player.note ? ` • ${player.note}` : ''}</div>
      </div>
      <button type="button" class="icon-btn" style="flex-shrink:0;" onclick="setCustomPlayerPhotoPrompt('${player.id}')">📷 Photo</button>
    </div>
  `;
  document.getElementById('playerDetailModal').classList.add('open');
}

// ---------- Live Bidding History Trail & Pro Graphics Modal ----------
function renderBidHistoryTrail() {
  const el = document.getElementById('bidHistoryTrail');
  if (!el) return;
  const hist = Array.isArray(state.bidHistory) ? state.bidHistory : [];
  if (!hist.length || !state.currentLeader) {
    el.innerHTML = `<span class="bh-empty">No bids yet — tap a team button to open bidding</span>`;
    return;
  }
  // Build readable trail of last 5 bids including current leader
  const items = [];
  for (let i = 0; i < hist.length; i++) {
    const h = hist[i];
    if (h.byTeam && h.bidL != null) items.push({ code: h.byTeam, bidL: h.bidL });
    else if (i + 1 < hist.length && hist[i + 1].leader) items.push({ code: hist[i + 1].leader, bidL: hist[i + 1].amountL });
  }
  const last = items[items.length - 1];
  if (!last || last.code !== state.currentLeader || last.bidL !== state.currentBidL) {
    items.push({ code: state.currentLeader, bidL: state.currentBidL });
  }
  const visible = items.slice(-5);
  el.innerHTML = visible.map((it, idx) => {
    const t = teamMap[it.code] || { primary: '#e2b96f', dark: '#1f1b0c' };
    const isLatest = idx === visible.length - 1;
    return `${idx > 0 ? '<span class="bh-arrow">›</span>' : ''}<span class="bh-pill ${isLatest ? 'latest' : ''}" style="border-color:${t.primary}${isLatest ? 'cc' : '55'};background:${isLatest ? `${t.primary}2b` : 'rgba(255,255,255,0.04)'};"><span class="bh-dot" style="background:${t.primary};"></span>${it.code} ${formatLakhs(it.bidL)}</span>`;
  }).join('');
}

let historyTab = 'LADDER'; // 'LADDER' | 'SALES' | 'CHARTS'

function openHistoryModal(tab = '') {
  if (tab) historyTab = tab;
  const modal = document.getElementById('historyModal');
  if (!modal) return;
  modal.classList.add('open');
  renderHistoryModal();
}

function renderHistoryModal() {
  const body = document.getElementById('historyModalBody');
  if (!body) return;
  const player = getPlayerById(state.queue[state.queueIdx]);
  const hist = Array.isArray(state.bidHistory) ? state.bidHistory : [];
  const sales = Array.isArray(state.recentSales) ? state.recentSales : [];
  const soldSales = sales.filter(s => s.status === 'SOLD');
  const topBuys = [...soldSales].sort((a, b) => b.priceL - a.priceL).slice(0, 5);
  const maxBuyL = Math.max(100, topBuys[0]?.priceL || 100);
  const totalPurseL = Math.max(100, state.purseCr * 100);

  // Build full ladder for current player (newest first)
  const ladder = [];
  for (let i = 0; i < hist.length; i++) {
    const h = hist[i];
    const code = h.byTeam || (i + 1 < hist.length ? hist[i + 1].leader : state.currentLeader);
    const bidL = h.bidL != null ? h.bidL : (i + 1 < hist.length ? hist[i + 1].amountL : state.currentBidL);
    const prevL = h.amountL != null ? h.amountL : (player?.basePriceL || 0);
    if (code) ladder.push({ step: i + 1, code, bidL, incL: i === 0 ? 0 : Math.max(0, bidL - prevL) });
  }
  ladder.reverse();

  let contentHtml = '';
  if (historyTab === 'LADDER') {
    contentHtml = ladder.length ? `
      <div class="bh-ladder">
        ${ladder.map((row, idx) => {
          const t = teamMap[row.code] || IPL_TEAMS[0];
          const isTop = idx === 0;
          return `<div class="bh-ladder-row ${isTop ? 'is-top' : ''}" style="border-left-color:${t.primary};">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="bh-step">#${row.step}</span>
              <div class="team-logo-circle" style="width:24px;height:24px;background:linear-gradient(145deg,${t.primary},${t.dark});">${getTeamLogoSvg(row.code, 14)}</div>
              <div>
                <div style="font-size:12px;font-weight:800;">${t.code} <span style="font-weight:500;color:var(--text-muted);font-size:10px;">${isTop ? '• Leading' : ''}</span></div>
                <div class="helper-note" style="font-size:9.5px;">${row.incL > 0 ? `+${formatLakhs(row.incL)} raise` : 'Opening bid'}</div>
              </div>
            </div>
            <strong style="color:${isTop ? 'var(--gold)' : 'var(--text)'};font-family:'Space Grotesk',sans-serif;">${formatLakhs(row.bidL)}</strong>
          </div>`;
        }).join('')}
      </div>` : `<div class="card" style="text-align:center;"><div class="helper-note">No bids placed on ${player ? `<strong>${player.name}</strong>` : 'this player'} yet.</div></div>`;
  } else if (historyTab === 'SALES') {
    contentHtml = sales.length ? `
      <div class="bh-ladder">
        ${sales.slice(0, 25).map(s => {
          const mult = s.basePriceL > 0 ? (s.priceL / s.basePriceL).toFixed(1) : '1.0';
          const t = s.team ? teamMap[s.team] : null;
          return `<div class="bh-ladder-row" style="border-left-color:${t ? t.primary : '#fb7185'};">
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.name} <span style="font-size:9.5px;color:var(--text-dim);">(${s.role})</span></div>
              <div class="helper-note" style="font-size:9.5px;">${s.status === 'SOLD' ? `${s.team} • ${s.bids || 1} bids • ${mult}× base` : 'No bidder — Unsold'}</div>
            </div>
            <span class="status-tag ${s.status === 'SOLD' ? 'sold' : 'unsold'}">${s.status === 'SOLD' ? formatLakhs(s.priceL) : 'UNSOLD'}</span>
          </div>`;
        }).join('')}
      </div>` : `<div class="card" style="text-align:center;"><div class="helper-note">No hammer results yet. Once the 10s timer ends, all SOLD and UNSOLD records will appear here.</div></div>`;
  } else {
    contentHtml = `
      <div class="card" style="padding:11px;">
        <div class="section-label" style="margin-bottom:7px;"><span>🏆 Top Buys</span><span>${soldSales.length} sold</span></div>
        ${topBuys.length ? topBuys.map((s, i) => {
          const t = teamMap[s.team] || IPL_TEAMS[0];
          const pct = Math.max(12, Math.round((s.priceL / maxBuyL) * 100));
          return `<div style="margin-bottom:7px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:3px;">
              <span>${i + 1}. ${s.name} <span style="color:var(--text-muted);font-weight:600;">(${s.team})</span></span>
              <span style="color:var(--gold);font-family:'Space Grotesk',sans-serif;">${formatLakhs(s.priceL)}</span>
            </div>
            <div class="hl-bar"><div class="hl-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,${t.primary},var(--gold));"></div></div>
          </div>`;
        }).join('') : `<div class="helper-note">Sell players to unlock Top Buys chart!</div>`}
      </div>
      <div class="card" style="padding:11px;">
        <div class="section-label" style="margin-bottom:7px;"><span>💰 Purse Used vs Remaining</span><span>₹${state.purseCr} Cr Cap</span></div>
        ${state.activeTeams.map(c => {
          const t = teamMap[c];
          const ts = state.teams[c];
          const spentL = Math.max(0, totalPurseL - ts.purseL);
          const spentPct = Math.min(100, Math.round((spentL / totalPurseL) * 100));
          return `<div style="margin-bottom:7px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:3px;">
              <span style="display:inline-flex;align-items:center;gap:5px;"><span class="bh-dot" style="background:${t.primary};"></span>${c} <span style="color:var(--text-dim);font-weight:500;">(${ts.squad.length} pl)</span></span>
              <span style="font-size:10.5px;color:var(--gold);font-family:'Space Grotesk',sans-serif;">${formatLakhs(spentL)} spent • ${formatLakhs(ts.purseL)} left</span>
            </div>
            <div class="hl-bar"><div class="hl-bar-fill" style="width:${Math.max(2, spentPct)}%;background:${t.primary};"></div></div>
          </div>`;
        }).join('')}
      </div>`;
  }

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <div>
        <h3 style="font-size:16px;font-weight:900;">📊 Bidding History &amp; Graphics</h3>
        <div class="helper-note">${player ? `Live: <strong>${player.name}</strong> • ` : ''}${soldSales.length} sold • ${sales.length - soldSales.length} unsold</div>
      </div>
      <button class="icon-btn" onclick="document.getElementById('historyModal').classList.remove('open')">✕</button>
    </div>
    <div class="mp-seg-tabs" style="grid-template-columns:repeat(3,1fr);">
      <button type="button" class="mp-seg-btn ${historyTab === 'LADDER' ? 'active' : ''}" onclick="historyTab='LADDER';renderHistoryModal();">📈 Bid Ladder</button>
      <button type="button" class="mp-seg-btn ${historyTab === 'SALES' ? 'active' : ''}" onclick="historyTab='SALES';renderHistoryModal();">🔨 Hammer Feed</button>
      <button type="button" class="mp-seg-btn ${historyTab === 'CHARTS' ? 'active' : ''}" onclick="historyTab='CHARTS';renderHistoryModal();">📊 Graphics</button>
    </div>
    ${contentHtml}
  `;
}

// ---------- Directory ----------
let hlSlideTimer = null;
let hlActiveSlide = 0;

function extractYouTubeId(raw) {
  const s = (raw || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : '';
}

function openHighlightsModal(player) {
  const modal = document.getElementById('highlightsModal');
  const body = document.getElementById('highlightsModalBody');
  if (!modal || !body || !player) return;
  if (hlSlideTimer) { clearInterval(hlSlideTimer); hlSlideTimer = null; }
  hlActiveSlide = 0;

  const st = player.stats || {};
  const rating = typeof computePlayerRating === 'function' ? computePlayerRating(player) : 60;
  const pTeam = playerPrimaryTeam(player);
  const tInfo = teamMap[pTeam] || IPL_TEAMS[0];
  const photo = player.photoUrl || (typeof playerPhotoCache !== 'undefined' ? playerPhotoCache[player.name] : '') || '';
  const signature = player.role === 'BOWL'
    ? 'Yorker & Death-Overs Control'
    : player.role === 'AR'
      ? 'Power Hitting + Match-Breaking Spells'
      : player.role === 'WK'
        ? 'Aggressive Finishing & Sharp Gloves'
        : 'Trademark Drives, Pulls & Six-Hitting';
  const slides = [
    { tag: '🔥 SIGNATURE STYLE', title: signature, sub: `${player.role} • ${player.isCapped !== false ? 'Capped Star' : 'Emerging Talent'}` },
    { tag: '📊 IPL CAREER IMPACT', title: player.role === 'BOWL' ? `${st.wickets || 0} Wickets • Eco ${st.eco || 8.0}` : `${st.runs || 0} Runs • SR ${st.sr || 135}`, sub: `${st.matches || 0} Matches across IPL` },
    { tag: '🎯 AUCTION PROFILE', title: `Rating ${rating}/99 • Base ${formatLakhs(player.basePriceL)}`, sub: player.seasons.map(y => `${y}:${player.seasonTeams[y] || 'POOL'}`).join(' • ') },
  ];
  const powerPct = Math.min(98, Math.max(38, Math.round((st.sr || 130) / 1.85)));
  const expPct = Math.min(98, Math.max(25, Math.round(((st.matches || 20) / 220) * 100)));
  const impactPct = Math.min(99, rating);
  const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${player.name} IPL best shots highlights`)}`;

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h3 style="font-size:15px;font-weight:900;">🎬 ${player.name} — Highlight Reel</h3>
      <button class="icon-btn" onclick="if(hlSlideTimer){clearInterval(hlSlideTimer);hlSlideTimer=null;}document.getElementById('highlightsModal').classList.remove('open')">✕</button>
    </div>
    <div id="hlReelMediaWrap">
      <div class="hl-reel-card" style="border-color:${tInfo.primary};cursor:pointer;" id="hlCarouselCard" title="Tap to switch highlight slide">
        ${photo ? `<div class="hl-reel-bg" style="background-image:url('${photo}');"></div>` : `<div class="hl-reel-bg" style="background:linear-gradient(135deg,${tInfo.primary},${tInfo.dark});"></div>`}
        <div class="hl-reel-shade"></div>
        <div class="hl-reel-caption">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <div class="team-logo-circle" style="width:26px;height:26px;background:linear-gradient(145deg,${tInfo.primary},${tInfo.dark});">${getTeamLogoSvg(tInfo.code, 16)}</div>
            <span class="s-badge" id="hlSlideTag" style="color:var(--gold);border-color:rgba(226,185,111,0.45);">${slides[0].tag}</span>
            <span class="s-badge">RTG ${rating}/99</span>
          </div>
          <div id="hlSlideTitle" style="font-size:16px;font-weight:900;margin-top:6px;">${slides[0].title}</div>
          <div id="hlSlideSub" style="font-size:11px;color:#fde68a;font-weight:600;margin-top:2px;">${slides[0].sub}</div>
          <div class="hl-dots" id="hlDots">
            ${slides.map((_, i) => `<span class="hl-dot ${i === 0 ? 'active' : ''}"></span>`).join('')}
          </div>
        </div>
      </div>
    </div>
    <div class="card" style="padding:10px;display:flex;flex-direction:column;gap:7px;">
      <div>
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;"><span>OVERALL IMPACT</span><span>${impactPct}/99</span></div>
        <div class="hl-bar"><div class="hl-bar-fill" style="width:${impactPct}%;"></div></div>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;"><span>T20 STRIKE / POWER</span><span>${powerPct}%</span></div>
        <div class="hl-bar"><div class="hl-bar-fill" style="width:${powerPct}%;"></div></div>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;"><span>IPL EXPERIENCE</span><span>${st.matches || 0} Matches</span></div>
        <div class="hl-bar"><div class="hl-bar-fill" style="width:${expPct}%;"></div></div>
      </div>
    </div>
    <div class="card" style="padding:10px;display:flex;flex-direction:column;gap:7px;">
      <div style="font-size:10.5px;font-weight:800;color:var(--gold);">▶ Play Real YouTube Clip Inside App (Optional)</div>
      <div style="display:flex;gap:6px;">
        <input id="hlYtInput" class="search-input" style="padding:7px 9px;font-size:11px;" type="text" placeholder="Paste YouTube video URL / ID to play here..." />
        <button type="button" class="icon-btn active" id="hlYtLoadBtn" style="flex-shrink:0;">Play</button>
      </div>
      <a href="${ytSearchUrl}" target="_blank" rel="noopener" class="secondary-cta" style="text-align:center;text-decoration:none;padding:8px;font-size:11px;color:var(--sky);border-color:rgba(96,165,250,0.4);">↗ Find ${player.name} IPL Shots on YouTube</a>
      <div class="helper-note" style="font-size:10px;text-align:center;">Official IPL broadcast footage cannot be auto-embedded due to copyright. Paste any YouTube link above to watch inside this player!</div>
    </div>
  `;

  const applySlide = idx => {
    hlActiveSlide = idx % slides.length;
    const s = slides[hlActiveSlide];
    const tg = document.getElementById('hlSlideTag');
    const tt = document.getElementById('hlSlideTitle');
    const sb = document.getElementById('hlSlideSub');
    if (tg) tg.textContent = s.tag;
    if (tt) tt.textContent = s.title;
    if (sb) sb.textContent = s.sub;
    document.querySelectorAll('#hlDots .hl-dot').forEach((d, i) => d.classList.toggle('active', i === hlActiveSlide));
  };

  const card = document.getElementById('hlCarouselCard');
  if (card) card.onclick = () => applySlide(hlActiveSlide + 1);
  hlSlideTimer = setInterval(() => {
    if (!modal.classList.contains('open')) { clearInterval(hlSlideTimer); hlSlideTimer = null; return; }
    applySlide(hlActiveSlide + 1);
  }, 3400);

  document.getElementById('hlYtLoadBtn').onclick = () => {
    const vid = extractYouTubeId(document.getElementById('hlYtInput').value);
    if (!vid) { showToast('Paste a valid YouTube video URL or 11-char ID!'); return; }
    if (hlSlideTimer) { clearInterval(hlSlideTimer); hlSlideTimer = null; }
    const wrap = document.getElementById('hlReelMediaWrap');
    if (wrap) {
      wrap.innerHTML = `<div class="hl-reel-card" style="padding:0;height:210px;border-color:var(--gold);"><iframe width="100%" height="100%" src="https://www.youtube-nocookie.com/embed/${vid}?autoplay=1&rel=0" title="${player.name} Highlight" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="border:0;"></iframe></div>`;
    }
  };

  modal.classList.add('open');
}

function renderDirTeamFilters() {
  const box = document.getElementById('dirTeamFilters');
  box.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.className = `pill-btn ${dirFilters.team === 'ALL' ? 'active' : ''}`;
  allBtn.textContent = 'All Teams';
  allBtn.onclick = () => { dirFilters.team = 'ALL'; renderDirectory(); };
  box.appendChild(allBtn);
  for (const t of IPL_TEAMS) {
    const b = document.createElement('button');
    b.className = `pill-btn ${dirFilters.team === t.code ? 'active' : ''}`;
    b.textContent = t.code;
    b.onclick = () => { dirFilters.team = t.code; renderDirectory(); };
    box.appendChild(b);
  }
}

function renderDirectory() {
  renderDirTeamFilters();
  const q = dirFilters.query.trim().toLowerCase();
  const list = allPlayers().filter(p => {
    const capped = p.isCapped !== false;
    if (dirFilters.cap === 'CAPPED' && !capped) return false;
    if (dirFilters.cap === 'UNCAPPED' && capped) return false;
    if (dirFilters.role === 'OS' && !p.isOverseas) return false;
    if (dirFilters.role !== 'ALL' && dirFilters.role !== 'OS' && p.role !== dirFilters.role) return false;
    if (dirFilters.team !== 'ALL' && !Object.values(p.seasonTeams).some(val => String(val).startsWith(dirFilters.team))) return false;
    if (q && !`${p.name} ${p.country} ${p.role} ${Object.values(p.seasonTeams).join(' ')} ${p.note || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  // Interleave directory list across teams when viewing "All Teams" so no team clusters together!
  const displayList = (dirFilters.team === 'ALL' && !q) ? interleaveByTeam(list) : list;
  document.getElementById('dirSummary').textContent = `Showing ${displayList.length} / ${allPlayers().length} IPL players (mixed across all teams) • Tap for photo & stats.`;
  const box = document.getElementById('playerDirectoryList');
  box.innerHTML = '';
  for (const p of displayList) {
    const res = state.results[p.id];
    const teamCode = res?.team || playerPrimaryTeam(p);
    let tagClass = 'pool', tagText = `Base ${formatLakhs(p.basePriceL)}`;
    if (res?.status === 'SOLD') { tagClass = 'sold'; tagText = `${res.team} ${formatLakhs(res.priceL)}`; }
    if (res?.status === 'UNSOLD') { tagClass = 'unsold'; tagText = 'UNSOLD'; }
    if (res?.status === 'SKIPPED') { tagClass = 'pool'; tagText = 'SKIPPED'; }
    const st = p.stats || computeStats(p.name, p.role);
    const statLine = p.role === 'BOWL' ? `${st.matches}M • ${st.wickets}W • Eco ${st.eco}` : p.role === 'AR' ? `${st.matches}M • ${st.runs}R • ${st.wickets}W` : `${st.matches}M • ${st.runs}R • SR ${st.sr}`;
    const teamTxt = [...new Set(Object.values(p.seasonTeams).map(v => String(v).split(' ')[0]).filter(v => v && v !== 'POOL'))].slice(0, 3).join(' • ') || 'IPL';
    const row = document.createElement('div');
    row.className = 'player-row';
    row.innerHTML = `
      ${getPlayerAvatarHtml(p, teamCode, 46)}
      <div class="player-row-left">
        <div class="player-row-name">${p.name} ${p.isOverseas ? '✈️' : ''}</div>
        <div class="player-row-sub">${p.role} • ${p.isCapped !== false ? 'Capped' : 'Uncapped'} • ${teamTxt}</div>
        <div class="player-row-stats">${statLine}</div>
      </div>
      <span class="status-tag ${tagClass}">${tagText}</span>
    `;
    row.onclick = () => openPlayerDetail(p);
    box.appendChild(row);
  }
}

// ---------- Squads Screen ----------
function renderSquads() {
  document.getElementById('squadSummaryNote').textContent = `Starting purse: ₹${state.purseCr} Cr per team (custom unlimited)`;
  const impBtn = document.getElementById('importCompetitionBtn');
  if (impBtn) {
    impBtn.textContent = state.activeTeams.length === 2
      ? '🏏 Import for Match'
      : `🏆 Import for Tournament (${state.activeTeams.length})`;
  }
  const box = document.getElementById('squadsContainer');
  box.innerHTML = '';
  for (const code of state.activeTeams) {
    const t = teamMap[code];
    const ts = state.teams[code];
    const os = getOverseasCount(code);
    const card = document.createElement('div');
    card.className = 'squad-card';
    const items = ts.squad.map(it => {
      const p = getPlayerById(it.playerId);
      if (!p) return '';
      const st = p.stats || computeStats(p.name, p.role);
      const miniStat = p.role === 'BOWL' ? `${st.wickets}W • Eco ${st.eco}` : `${st.runs}R • SR ${st.sr}`;
      return `<div class="squad-item">
        <div class="squad-item-left">
          ${getPlayerAvatarHtml(p, t.code, 36)}
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name}</div>
            <div style="font-size:10px;color:var(--text-muted);">${p.role}${p.isOverseas ? ' OS' : ''} • ${miniStat}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <strong style="color:var(--gold);">${formatLakhs(it.priceL)}</strong>
          <button type="button" class="icon-btn" style="padding:3px 6px;font-size:9px;color:#fda4af;" onclick="releasePlayer('${t.code}','${p.id}')">Release</button>
        </div>
      </div>`;
    }).join('');
    card.innerHTML = `
      <div class="squad-head" style="background:linear-gradient(115deg,${t.primary}88,${t.dark}aa);">
        <div style="display:flex;align-items:center;gap:9px;">
          <div class="team-logo-circle" style="background:linear-gradient(145deg,${t.primary},${t.dark});">${getTeamLogoSvg(t.code, 20)}</div>
          <div>
            <div style="font-size:13px;font-weight:900;">${t.name}</div>
            <div style="font-size:10px;opacity:0.85;">${ts.squad.length} players • ${os}/${MAX_OVERSEAS} overseas</div>
          </div>
        </div>
        <strong style="color:var(--gold);font-size:14px;">${formatLakhs(ts.purseL)}</strong>
      </div>
      <div class="squad-list">${items || '<span class="helper-note">No players bought yet.</span>'}</div>
    `;
    box.appendChild(card);
  }
}

// ---------- Modals & CSV ----------
function populateTeamSelect() {
  document.getElementById('newPlayerTeam').innerHTML = IPL_TEAMS.map(t => `<option value="${t.code}">${t.code} — ${t.name}</option>`).join('');
}

function saveNewPlayer() {
  const name = document.getElementById('newPlayerName').value.trim();
  const photoUrl = document.getElementById('newPlayerPhoto').value.trim();
  const country = document.getElementById('newPlayerCountry').value.trim() || 'India';
  const role = document.getElementById('newPlayerRole').value;
  const isCapped = (document.getElementById('newPlayerCap')?.value || 'CAPPED') === 'CAPPED';
  const basePriceL = Math.max(20, Number(document.getElementById('newPlayerBase').value) || 30);
  const teamCode = document.getElementById('newPlayerTeam').value;
  const seasons = document.getElementById('newPlayerSeasons').value.split(/[\s,|]+/).map(Number).filter(y => [2025, 2026, 2027].includes(y));
  if (!name) return showToast('Enter a player name');
  const finalSeasons = seasons.length ? [...new Set(seasons)].sort() : [2026, 2027];
  const seasonTeams = {};
  finalSeasons.forEach(y => { seasonTeams[y] = teamCode; });
  state.customPlayers.push({
    id: `c_${Date.now()}`, name, country, isOverseas: country.toLowerCase() !== 'india', isCapped, role,
    basePriceL, seasonTeams, seasons: finalSeasons, photoUrl, stats: computeStats(name, role), note: 'Custom', isCustom: true,
  });
  state.queue = getFilteredQueue();
  saveState();
  document.getElementById('addPlayerModal').classList.remove('open');
  document.getElementById('newPlayerName').value = '';
  document.getElementById('newPlayerPhoto').value = '';
  renderDirectory();
  showToast(`Added ${name}`);
}

function importCsv() {
  const raw = document.getElementById('csvInput').value.trim();
  if (!raw) return showToast('Paste CSV rows first');
  let added = 0;
  for (const line of raw.split(/\r?\n/)) {
    const parts = line.split(',').map(s => s.trim());
    if (parts.length < 4 || !parts[0]) continue;
    const [name, country, roleRaw, baseRaw, teamRaw, seasonRaw, photoUrl] = parts;
    const role = ['BAT', 'BOWL', 'AR', 'WK'].includes((roleRaw || '').toUpperCase()) ? roleRaw.toUpperCase() : 'BAT';
    const basePriceL = Math.max(20, Number(baseRaw) || 30);
    const teamCode = teamMap[(teamRaw || '').toUpperCase()] ? teamRaw.toUpperCase() : 'CSK';
    const seasons = (seasonRaw || '2025|2026|2027').split('|').map(Number).filter(y => [2025, 2026, 2027].includes(y));
    const finalSeasons = seasons.length ? [...new Set(seasons)].sort() : [2025, 2026, 2027];
    const seasonTeams = {};
    finalSeasons.forEach(y => { seasonTeams[y] = teamCode; });
    state.customPlayers.push({
      id: `csv_${Date.now()}_${added}`, name, country: country || 'India',
      isOverseas: (country || 'India').toLowerCase() !== 'india', role, basePriceL, seasonTeams,
      seasons: finalSeasons, photoUrl: photoUrl || '', stats: computeStats(name, role), note: 'Imported', isCustom: true,
    });
    added++;
  }
  state.queue = getFilteredQueue();
  saveState();
  document.getElementById('importModal').classList.remove('open');
  document.getElementById('csvInput').value = '';
  renderDirectory();
  showToast(`Imported ${added} players`);
}

function exportSquads() {
  const data = JSON.stringify({ purseCr: state.purseCr, activeTeams: state.activeTeams, teams: state.teams }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ipl-auction-squads-${state.purseCr}cr.json`;
  a.click();
  showToast('Exported squads JSON');
}

// ---------- Next Season Retention Modal ----------
let retainDraft = {}; // teamCode -> Set(playerId)
let retainActiveTeam = null;

function openRetainModal() {
  retainDraft = {};
  for (const code of state.activeTeams) retainDraft[code] = new Set();
  retainActiveTeam = state.activeTeams[0];
  document.getElementById('retainModal').classList.add('open');
  renderRetainModal();
}

function toggleRetainPlayer(code, playerId) {
  const set = retainDraft[code];
  if (set.has(playerId)) set.delete(playerId);
  else {
    if (set.size >= 6) { showToast('Max 6 players can be retained per team!'); return; }
    set.add(playerId);
  }
  renderRetainModal();
}

function startNextSeasonWithRetentions() {
  const retainedIds = new Set();
  const nextPurseL = state.purseCr * 100;
  for (const code of state.activeTeams) {
    const oldSquad = state.teams[code].squad;
    const keepSet = retainDraft[code] || new Set();
    const keptItems = oldSquad.filter(it => keepSet.has(it.playerId));
    const costL = keptItems.reduce((s, it) => s + it.priceL, 0);
    if (costL > nextPurseL) {
      showToast(`${code} retained cost (${formatLakhs(costL)}) exceeds ₹${state.purseCr} Cr purse!`);
      return;
    }
  }

  const prevSquads = {};
  for (const code of state.activeTeams) {
    prevSquads[code] = [...(state.teams[code]?.squad || [])];
  }

  state.results = {};
  state.skippedIds = [];
  state.teams = defaultTeamState(state.purseCr);
  for (const code of state.activeTeams) {
    const oldSquad = prevSquads[code] || [];
    const keepSet = retainDraft[code] || new Set();
    const keptItems = oldSquad.filter(it => keepSet.has(it.playerId));
    let costL = 0;
    for (const it of keptItems) {
      state.teams[code].squad.push(it);
      costL += it.priceL;
      retainedIds.add(it.playerId);
      state.results[it.playerId] = { status: 'SOLD', team: code, priceL: it.priceL };
    }
    state.teams[code].purseL = nextPurseL - costL;
    state.teams[code].rtmLeft = Math.max(0, 2 - Math.min(2, keptItems.length > 4 ? 1 : 0));
  }

  state.queue = getFilteredQueue().filter(id => !retainedIds.has(id));
  state.queueIdx = 0;
  state.auctionStarted = true;
  saveState();
  document.getElementById('retainModal').classList.remove('open');
  loadCurrentPlayer();
  switchTab('auction');
  showToast(`📌 Next Season Live! ${retainedIds.size} players retained.`);
}

function renderRetainModal() {
  const body = document.getElementById('retainModalBody');
  if (!body) return;
  const code = retainActiveTeam;
  const t = teamMap[code];
  const squad = state.teams[code].squad;
  const keepSet = retainDraft[code];
  const costL = squad.filter(it => keepSet.has(it.playerId)).reduce((s, it) => s + it.priceL, 0);
  const totalRetained = Object.values(retainDraft).reduce((s, st) => s + st.size, 0);

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <h3 style="font-size:16px;font-weight:900;">📌 Next Season Retentions</h3>
        <div class="helper-note">Max 6 retained/team • Starting purse: ₹${state.purseCr} Cr</div>
      </div>
      <button class="icon-btn" onclick="document.getElementById('retainModal').classList.remove('open')">✕</button>
    </div>
    <div class="filter-scroll">
      ${state.activeTeams.map(c => `<button class="pill-btn ${c === code ? 'active' : ''}" onclick="retainActiveTeam='${c}';renderRetainModal();">${c} (${retainDraft[c].size}/6)</button>`).join('')}
    </div>
    <div class="helper-note">
      <strong style="color:${t.primary};">${t.name}:</strong> Retained cost <strong style="color:var(--gold);">${formatLakhs(costL)}</strong> • Purse left next season: <strong style="color:var(--emerald);">${formatLakhs(state.purseCr * 100 - costL)}</strong>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:230px;overflow-y:auto;">
      ${squad.length ? squad.map(it => {
        const p = getPlayerById(it.playerId);
        if (!p) return '';
        const kept = keepSet.has(p.id);
        return `<div class="player-row" style="padding:7px 9px;border-color:${kept ? 'var(--emerald)' : 'var(--border)'};" onclick="toggleRetainPlayer('${code}','${p.id}')">
          ${getPlayerAvatarHtml(p, code, 36)}
          <div class="player-row-left">
            <div style="font-size:12px;font-weight:800;">${p.name}</div>
            <div class="helper-note">${p.role} • Bought ${formatLakhs(it.priceL)}</div>
          </div>
          <span class="status-tag ${kept ? 'sold' : 'pool'}">${kept ? 'RETAINED ✓' : '+ Retain'}</span>
        </div>`;
      }).join('') : '<div class="helper-note" style="text-align:center;padding:12px;">No players bought for this team yet.</div>'}
    </div>
    <button class="primary-cta" style="padding:12px;" onclick="startNextSeasonWithRetentions()">🚀 Start Next Season (${totalRetained} Retained)</button>
  `;
}

// ---------- WOW Broadcast Theme & Custom Gradient Switcher ----------
const THEME_LIST = ['CHAMPION', 'EMERALD', 'CRIMSON', 'CUSTOM'];
const THEME_KEY = 'ipl_auction_theme_v1';
const CUSTOM_THEME_KEY = 'ipl_auction_custom_theme_v1';
const DEFAULT_CUSTOM_THEME = { accent: '#f4c95d', g1: '#1e3a8a', g2: '#050914', angle: 135 };

function loadCustomTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_THEME_KEY));
    if (saved && saved.accent && saved.g1 && saved.g2) return saved;
  } catch (_) {}
  return { ...DEFAULT_CUSTOM_THEME };
}

function applyCustomThemeVars(cfg) {
  const root = document.documentElement;
  root.style.setProperty('--gold', cfg.accent);
  root.style.setProperty('--gold-strong', cfg.accent);
  root.style.setProperty('--gold-soft', `${cfg.accent}28`);
  root.style.setProperty('--border-strong', `${cfg.accent}55`);
  root.style.setProperty('--bg', cfg.g2);
  root.style.setProperty('--custom-grad', `linear-gradient(${cfg.angle}deg, ${cfg.g1} 0%, ${cfg.g2} 100%)`);
  document.body.style.background = `linear-gradient(${cfg.angle}deg, ${cfg.g1} 0%, ${cfg.g2} 72%)`;
  const shell = document.querySelector('.app-shell');
  if (shell) shell.style.background = `linear-gradient(${cfg.angle}deg, ${cfg.g1}44 0%, ${cfg.g2} 55%)`;
}

function clearCustomThemeVars() {
  const root = document.documentElement;
  ['--gold','--gold-strong','--gold-soft','--border-strong','--bg','--custom-grad'].forEach(k => root.style.removeProperty(k));
  document.body.style.background = '';
  const shell = document.querySelector('.app-shell');
  if (shell) shell.style.background = '';
}

function applyTheme(name) {
  const pick = THEME_LIST.includes(name) ? name : 'CHAMPION';
  document.documentElement.setAttribute('data-theme', pick);
  try { localStorage.setItem(THEME_KEY, pick); } catch (_) {}
  document.querySelectorAll('[data-theme-pick]').forEach(b => {
    b.classList.toggle('active', b.dataset.themePick === pick);
  });
  const panel = document.getElementById('customThemePanel');
  if (pick === 'CUSTOM') {
    const cfg = loadCustomTheme();
    applyCustomThemeVars(cfg);
    if (panel) panel.style.display = 'block';
    const ac = document.getElementById('customAccentPick');
    const g1 = document.getElementById('customGrad1Pick');
    const g2 = document.getElementById('customGrad2Pick');
    const ang = document.getElementById('customAngleSlider');
    const av = document.getElementById('customAngleVal');
    if (ac) ac.value = cfg.accent;
    if (g1) g1.value = cfg.g1;
    if (g2) g2.value = cfg.g2;
    if (ang) ang.value = cfg.angle;
    if (av) av.textContent = `${cfg.angle}°`;
  } else {
    clearCustomThemeVars();
    if (panel) panel.style.display = 'none';
  }
}

function cycleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'CHAMPION';
  const next = THEME_LIST[(THEME_LIST.indexOf(cur) + 1) % THEME_LIST.length];
  applyTheme(next);
  showToast(`🎨 Theme: ${next}`);
}

function scanMissingPhotos() {
  if (typeof playerPhotoCache === 'undefined' || typeof fetchRealPlayerPhoto !== 'function') return;
  let queued = 0;
  Object.keys(playerPhotoCache).forEach(k => { if (!playerPhotoCache[k]) delete playerPhotoCache[k]; });
  savePhotoCache();
  for (const p of allPlayers()) {
    if (!getResolvedPhotoUrl(p)) {
      fetchRealPlayerPhoto(p, null, false);
      queued++;
    }
  }
  showToast(queued ? `📷 Scanning ${queued} missing photos in background...` : '✅ All available photos already loaded!');
}

// ---------- Init ----------
function init() {
  try { applyTheme(localStorage.getItem(THEME_KEY) || 'CHAMPION'); } catch (_) { applyTheme('CHAMPION'); }
  // Migrate legacy saved orderMode away from TEAM clustering so players always arrive mixed in IPL role order!
  if (state.orderMode === 'TEAM' || !state.orderMode) {
    state.orderMode = 'IPL_MIX';
    saveState();
  }
  populateTeamSelect();
  renderSetup();

  const themeBtn = document.getElementById('themeCycleBtn');
  if (themeBtn) themeBtn.onclick = cycleTheme;
  document.querySelectorAll('[data-theme-pick]').forEach(b => {
    b.onclick = () => { applyTheme(b.dataset.themePick); showToast(`🎨 Theme: ${b.dataset.themePick}`); };
  });
  const bindCustomColor = () => {
    const cfg = {
      accent: document.getElementById('customAccentPick')?.value || '#f4c95d',
      g1: document.getElementById('customGrad1Pick')?.value || '#1e3a8a',
      g2: document.getElementById('customGrad2Pick')?.value || '#050914',
      angle: Number(document.getElementById('customAngleSlider')?.value ?? 135),
    };
    const av = document.getElementById('customAngleVal');
    if (av) av.textContent = `${cfg.angle}°`;
    try { localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify(cfg)); } catch (_) {}
    document.documentElement.setAttribute('data-theme', 'CUSTOM');
    try { localStorage.setItem(THEME_KEY, 'CUSTOM'); } catch (_) {}
    applyCustomThemeVars(cfg);
  };
  ['customAccentPick','customGrad1Pick','customGrad2Pick','customAngleSlider'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', bindCustomColor);
  });
  const resetCt = document.getElementById('resetCustomThemeBtn');
  if (resetCt) resetCt.onclick = () => {
    try { localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify(DEFAULT_CUSTOM_THEME)); } catch (_) {}
    applyTheme('CUSTOM');
    showToast('Reset custom gradient');
  };
  const scanBtn = document.getElementById('scanPhotosBtn');
  if (scanBtn) scanBtn.onclick = scanMissingPhotos;

  document.querySelectorAll('.nav-btn').forEach(btn => { btn.onclick = () => switchTab(btn.dataset.tab); });
  document.getElementById('purseSlider').addEventListener('input', e => setPurse(e.target.value));
  document.getElementById('purseInput').addEventListener('change', e => setPurse(e.target.value));
  document.querySelectorAll('[data-purse]').forEach(btn => { btn.onclick = () => setPurse(btn.dataset.purse); });

  document.getElementById('addTeamBtn').onclick = addNextTeam;
  document.getElementById('removeTeamBtn').onclick = removeLastTeam;

  document.getElementById('modeFriendsBtn').onclick = () => {
    state.auctionMode = 'FRIENDS';
    saveState();
    renderSetup();
  };
  document.getElementById('modeAiBtn').onclick = () => {
    state.auctionMode = 'AI';
    if (!Array.isArray(state.humanTeams) || !state.humanTeams.some(c => state.activeTeams.includes(c))) {
      state.humanTeams = [state.activeTeams[state.activeTeams.length - 1]];
    }
    state.humanTeam = state.humanTeams[0];
    saveState();
    renderSetup();
    showToast(`🤖 Players + AI active! Tap chips to set YOU vs AI.`);
  };
  document.querySelectorAll('#aiDiffChips .pill-btn').forEach(b => {
    b.onclick = () => { state.aiDifficulty = b.dataset.diff; saveState(); renderSetup(); };
  });

  document.querySelectorAll('#capFilterChips .pill-btn').forEach(btn => {
    btn.onclick = () => { state.capFilter = btn.dataset.cap; saveState(); renderSetup(); };
  });
  document.querySelectorAll('#roleFilterChips .pill-btn').forEach(btn => {
    btn.onclick = () => { state.roleFilter = btn.dataset.role; saveState(); renderSetup(); };
  });
  document.querySelectorAll('#orderModeChips .pill-btn').forEach(btn => {
    btn.onclick = () => { state.orderMode = btn.dataset.order; saveState(); renderSetup(); };
  });
  document.querySelectorAll('#slabModeChips .pill-btn').forEach(btn => {
    btn.onclick = () => { state.slabMode = btn.dataset.slab; saveState(); renderSetup(); };
  });

  const syncFlip = val => {
    state.flipTop = val;
    saveState();
    document.getElementById('flipSetupCheck').checked = val;
    document.getElementById('flipToggleBtn').classList.toggle('active', val);
    renderAuction();
  };
  document.getElementById('flipSetupCheck').onchange = e => syncFlip(e.target.checked);
  document.getElementById('shufflePoolBtn').onclick = shuffleAndRefreshPool;
  document.getElementById('mpStatusBtn').onclick = () => openMpModal('', mp.role === 'GUEST' ? 'JOIN' : 'CREATE');
  document.getElementById('setupCreateRoomBtn').onclick = () => openMpModal('', 'CREATE');
  document.getElementById('setupJoinRoomBtn').onclick = () => openMpModal('', 'JOIN');
  const histBtn = document.getElementById('openHistoryBtn');
  if (histBtn) histBtn.onclick = () => openHistoryModal('LADDER');
  const analysisBtn = document.getElementById('toggleAnalysisBtn');
  if (analysisBtn) analysisBtn.onclick = () => toggleAnalysisPanel();
  document.getElementById('flipToggleBtn').onclick = () => syncFlip(!state.flipTop);

  document.getElementById('soundToggleBtn').onclick = () => {
    state.soundOn = !state.soundOn;
    saveState();
    document.getElementById('soundToggleBtn').classList.toggle('active', state.soundOn);
    document.getElementById('soundToggleBtn').textContent = state.soundOn ? '🔊' : '🔇';
  };

  document.getElementById('startAuctionBtn').onclick = () => {
    const q = getFilteredQueue();
    if (!q.length) { showToast('No players match selected filters!'); return; }
    startAuction(true);
    switchTab('auction');
    const modeMsg = state.auctionMode === 'AI' ? `🤖 Solo vs AI (${state.humanTeam})` : `👥 ${state.activeTeams.length} teams`;
    showToast(`${modeMsg} • 10s timer • ₹${state.purseCr} Cr`);
  };
  document.getElementById('openPlayersFromSetup').onclick = () => switchTab('players');

  document.getElementById('pauseBtn').onclick = toggleTimerPause;
  document.getElementById('undoBtn').onclick = undoBid;
  document.getElementById('nextBtn').onclick = fastForwardToFinalBid;
  document.getElementById('rerunSkippedBtn').onclick = rerunSkippedPlayers;
  document.getElementById('rerunUnsoldBtn').onclick = rerunUnsoldPlayers;

  document.getElementById('openDrawerBar').onclick = () => openSquadDrawer();
  document.getElementById('closeDrawerBtn').onclick = closeSquadDrawer;
  document.getElementById('drawerTradeBtn').onclick = () => { closeSquadDrawer(); openTradeWindow(); };
  document.getElementById('openTradeBtn').onclick = () => openTradeWindow();
  document.getElementById('openRetainBtn').onclick = () => openRetainModal();
  document.getElementById('drawerImportBtn').onclick = () => { closeSquadDrawer(); importForCompetition(); };
  document.getElementById('importCompetitionBtn').onclick = () => importForCompetition();
  document.getElementById('importJsonFileBtn').onclick = () => document.getElementById('importSquadsFile').click();
  document.getElementById('importSquadsFile').addEventListener('change', e => importSquadsJsonFile(e));

  document.getElementById('playerSearch').addEventListener('input', e => { dirFilters.query = e.target.value; renderDirectory(); });
  document.querySelectorAll('#dirCapFilters .pill-btn').forEach(b => {
    b.onclick = () => {
      dirFilters.cap = b.dataset.dc;
      document.querySelectorAll('#dirCapFilters .pill-btn').forEach(x => x.classList.toggle('active', x === b));
      renderDirectory();
    };
  });
  document.querySelectorAll('#dirRoleFilters .pill-btn').forEach(b => {
    b.onclick = () => {
      dirFilters.role = b.dataset.dr;
      document.querySelectorAll('#dirRoleFilters .pill-btn').forEach(x => x.classList.toggle('active', x === b));
      renderDirectory();
    };
  });

  document.getElementById('openAddPlayerBtn').onclick = () => document.getElementById('addPlayerModal').classList.add('open');
  document.getElementById('openImportBtn').onclick = () => document.getElementById('importModal').classList.add('open');
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => document.getElementById(btn.dataset.close).classList.remove('open');
  });
  document.getElementById('saveNewPlayerBtn').onclick = saveNewPlayer;
  document.getElementById('importCsvBtn').onclick = importCsv;

  document.getElementById('exportSquadsBtn').onclick = exportSquads;
  document.getElementById('resetAuctionBtn').onclick = () => {
    startAuction(true);
    renderSquads();
    showToast(`Reset with ₹${state.purseCr} Cr purse`);
  };
}

init();
