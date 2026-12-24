// Versus IPL — Online Multiplayer Room Engine (PeerJS / WebRTC P2P)
// Zero backend required! Works on GitHub Pages, Cloudflare Pages, Netlify, and Localhost.
// Host is the single source of truth for bids, 10s timer, AI opponents, Skip, Wait, RTM, and Squads.

const MP_PREFIX = 'vipl26-';
const MP_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// Multi-STUN WebRTC config + keepalive settings for reliable Mobile (Jio/Airtel 4G/5G), Hotspot & Wi-Fi!
const MP_PEER_CONFIG = {
  debug: 0,
  pingInterval: 5000,
  config: {
    iceCandidatePoolSize: 4,
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

let mpKeepAliveTimer = null;
let mpJoinWatchdog = null;
let mpRetryCount = 0;

function clearMpTimers() {
  if (mpKeepAliveTimer) { clearInterval(mpKeepAliveTimer); mpKeepAliveTimer = null; }
  if (mpJoinWatchdog) { clearTimeout(mpJoinWatchdog); mpJoinWatchdog = null; }
}

let mp = {
  role: 'LOCAL',        // 'LOCAL' | 'HOST' | 'GUEST'
  roomCode: '',
  myName: '',
  myTeam: '',           // Assigned team code for this device
  peer: null,
  conns: {},            // HOST: { peerId: DataConnection }
  hostConn: null,       // GUEST: DataConnection to Host
  players: [],          // [{ peerId, name, team, isHost }]
  status: 'DISCONNECTED', // 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR'
  statusMsg: '',
  lastBroadcastAt: 0,
  modalTab: 'CREATE',     // 'CREATE' | 'JOIN'
};

function genRoomCode() {
  let out = '';
  for (let i = 0; i < 6; i++) out += MP_CHARS[Math.floor(Math.random() * MP_CHARS.length)];
  return out;
}

function isOnlineHost() { return mp.role === 'HOST' && mp.status === 'CONNECTED'; }
function isOnlineGuest() { return mp.role === 'GUEST' && mp.status === 'CONNECTED'; }
function isOnlineActive() { return isOnlineHost() || isOnlineGuest(); }

function isMySeat(code) {
  if (!isOnlineActive()) return true;
  if (isOnlineHost()) {
    // Host controls its own chosen team, plus any unclaimed human slot if nobody took it
    if (code === mp.myTeam) return true;
    const claimedByGuest = mp.players.some(p => !p.isHost && p.team === code);
    return !claimedByGuest && isHumanTeamCode(code);
  }
  // Guest controls ONLY their picked team!
  return code === mp.myTeam;
}

function updateMpBadge() {
  const btn = document.getElementById('mpStatusBtn');
  if (!btn) return;
  if (mp.role === 'LOCAL') {
    btn.textContent = '🌐 Play';
    btn.classList.remove('active');
    btn.title = 'Create or Join Online Room';
  } else if (mp.status === 'CONNECTING') {
    btn.textContent = '⏳ ...';
    btn.classList.remove('active');
  } else if (mp.status === 'CONNECTED') {
    btn.textContent = `🟢 ${mp.roomCode}`;
    btn.classList.add('active');
    btn.title = `Online Room ${mp.roomCode} (${mp.role})`;
  } else {
    btn.textContent = '🌐 Err';
    btn.classList.remove('active');
  }
}

function leaveOnlineRoom(silent = false) {
  clearMpTimers();
  mpRetryCount = 0;
  try {
    if (mp.hostConn) mp.hostConn.close();
    Object.values(mp.conns).forEach(c => { try { c.close(); } catch (_) {} });
    if (mp.peer) mp.peer.destroy();
  } catch (_) {}
  mp = {
    role: 'LOCAL', roomCode: '', myName: '', myTeam: '',
    peer: null, conns: {}, hostConn: null, players: [],
    status: 'DISCONNECTED', statusMsg: '', lastBroadcastAt: 0,
    modalTab: mp.modalTab || 'CREATE',
  };
  updateMpBadge();
  if (!silent) {
    showToast('Left online room');
    renderMpModal();
  }
}

function buildSyncSnapshot() {
  return {
    purseCr: state.purseCr,
    activeTeams: state.activeTeams,
    auctionMode: state.auctionMode,
    humanTeams: state.humanTeams,
    aiDifficulty: state.aiDifficulty,
    seasonFilter: state.seasonFilter,
    capFilter: state.capFilter,
    roleFilter: state.roleFilter,
    orderMode: state.orderMode,
    slabMode: state.slabMode,
    teams: state.teams,
    results: state.results,
    queue: state.queue,
    queueIdx: state.queueIdx,
    skippedIds: state.skippedIds,
    unsoldIds: state.unsoldIds,
    acceleratedRound: state.acceleratedRound,
    currentBidL: state.currentBidL,
    currentLeader: state.currentLeader,
    auctionStarted: state.auctionStarted,
    customPlayers: state.customPlayers,
    recentSales: state.recentSales || [],
    bidHistory: state.bidHistory || [],
    tradeLog: state.tradeLog || [],
    timeLeft,
    timerPaused,
    passedTeams: Array.from(passedTeams || []),
    aiReasons,
    aiThinkingTeam,
    mpPlayers: mp.players,
    roomCode: mp.roomCode,
  };
}

function broadcastMp(msg) {
  if (!isOnlineHost()) return;
  Object.values(mp.conns).forEach(conn => {
    try { if (conn.open) conn.send(msg); } catch (_) {}
  });
}

function broadcastMpState(force = false) {
  if (!isOnlineHost()) return;
  const now = Date.now();
  if (!force && now - mp.lastBroadcastAt < 120) return;
  mp.lastBroadcastAt = now;
  broadcastMp({ type: 'STATE', payload: buildSyncSnapshot() });
}

function broadcastMpEvent(evtName, data = {}) {
  if (!isOnlineHost()) return;
  broadcastMp({ type: 'EVENT', evt: evtName, data });
}

function applyRemoteSnapshot(p) {
  if (!p) return;
  state.purseCr = p.purseCr;
  state.activeTeams = p.activeTeams || state.activeTeams;
  state.auctionMode = p.auctionMode || state.auctionMode;
  state.humanTeams = p.humanTeams || state.humanTeams;
  state.aiDifficulty = p.aiDifficulty || state.aiDifficulty;
  state.seasonFilter = p.seasonFilter || 'ALL';
  state.capFilter = p.capFilter || 'ALL';
  state.roleFilter = p.roleFilter || 'ALL';
  state.orderMode = p.orderMode || 'IPL_MIX';
  state.slabMode = p.slabMode || 'OFFICIAL';
  state.teams = p.teams || state.teams;
  state.results = p.results || {};
  state.queue = p.queue || [];
  state.queueIdx = p.queueIdx || 0;
  state.skippedIds = p.skippedIds || [];
  state.unsoldIds = p.unsoldIds || [];
  state.acceleratedRound = Boolean(p.acceleratedRound);
  state.currentBidL = p.currentBidL;
  state.currentLeader = p.currentLeader;
  state.auctionStarted = Boolean(p.auctionStarted);
  if (Array.isArray(p.customPlayers)) state.customPlayers = p.customPlayers;
  if (Array.isArray(p.recentSales)) state.recentSales = p.recentSales;
  if (Array.isArray(p.bidHistory)) state.bidHistory = p.bidHistory;
  if (Array.isArray(p.tradeLog)) state.tradeLog = p.tradeLog;

  timeLeft = p.timeLeft ?? TIMER_SECONDS;
  timerPaused = Boolean(p.timerPaused);
  passedTeams = new Set(p.passedTeams || []);
  aiReasons = p.aiReasons || {};
  aiThinkingTeam = p.aiThinkingTeam || null;
  if (Array.isArray(p.mpPlayers)) mp.players = p.mpPlayers;

  const auctionActive = document.getElementById('view-auction')?.classList.contains('active');
  if (auctionActive) renderAuction();
  if (document.getElementById('mpModal')?.classList.contains('open')) renderMpModal();
  if (document.getElementById('view-squads')?.classList.contains('active')) renderSquads();
  if (document.getElementById('view-players')?.classList.contains('active')) renderDirectory();
}

function sendGuestAction(action) {
  if (!isOnlineGuest() || !mp.hostConn || !mp.hostConn.open) {
    showToast('Not connected to room host');
    return;
  }
  try { mp.hostConn.send({ type: 'ACTION', ...action }); } catch (_) {}
}

function handleHostIncomingAction(peerId, data) {
  if (!isOnlineHost() || !data) return;
  const sender = mp.players.find(p => p.peerId === peerId);

  if (data.type === 'PING') {
    try { mp.conns[peerId]?.send({ type: 'PONG', t: Date.now() }); } catch (_) {}
    return;
  }

  if (data.type === 'HELLO') {
    const existing = mp.players.find(p => p.peerId === peerId);
    if (!existing) {
      mp.players.push({ peerId, name: (data.name || 'Friend').slice(0, 16), team: '', isHost: false });
      showToast(`🟢 ${data.name || 'Friend'} joined the room!`);
    } else if (data.name) {
      existing.name = data.name.slice(0, 16);
    }
    mp.conns[peerId]?.send({ type: 'WELCOME', roomCode: mp.roomCode });
    broadcastMpState(true);
    renderMpModal();
    return;
  }

  if (data.type === 'PICK_TEAM') {
    const code = data.teamCode;
    if (!state.activeTeams.includes(code)) return;
    const taken = mp.players.some(p => p.peerId !== peerId && p.team === code);
    if (taken) {
      mp.conns[peerId]?.send({ type: 'TOAST', msg: `${code} already taken!` });
      return;
    }
    if (sender) sender.team = code;
    // Automatically mark picked team as human!
    if (!Array.isArray(state.humanTeams)) state.humanTeams = [];
    if (!state.humanTeams.includes(code)) state.humanTeams.push(code);
    saveState();
    broadcastMpState(true);
    renderMpModal();
    renderSetup();
    showToast(`${sender?.name || 'Friend'} picked ${code}!`);
    return;
  }

  if (data.type === 'ACTION') {
    if (data.act === 'BID') {
      if (!sender || sender.team !== data.teamCode) return;
      passedTeams.delete(data.teamCode);
      placeBid(data.teamCode, true); // executes on host & broadcasts!
    } else if (data.act === 'SKIP') {
      if (!sender || sender.team !== data.teamCode) return;
      teamSkipPlayer(data.teamCode);
    } else if (data.act === 'WAIT') {
      toggleTimerPause();
    } else if (data.act === 'FAST_FINAL') {
      if (typeof fastForwardToFinalBid === 'function') fastForwardToFinalBid();
    }
  }
}

// ---------- CREATE ROOM (HOST) ----------
function hostOnlineRoom(hostName) {
  if (typeof Peer === 'undefined') {
    showToast('Online mode needs internet (PeerJS failed to load)');
    return;
  }
  leaveOnlineRoom(true);
  const code = genRoomCode();
  mp.role = 'HOST';
  mp.roomCode = code;
  mp.myName = (hostName || 'Host').trim().slice(0, 16) || 'Host';
  mp.myTeam = state.activeTeams[state.activeTeams.length - 1] || 'CSK';
  mp.status = 'CONNECTING';
  mp.statusMsg = 'Creating room...';
  mp.players = [{ peerId: 'HOST', name: mp.myName, team: mp.myTeam, isHost: true }];

  // Ensure AI+Players mode is enabled cleanly so Host can configure Human slots vs AI
  if (state.auctionMode !== 'AI') {
    state.auctionMode = 'AI';
    state.humanTeams = [mp.myTeam];
    saveState();
  }
  updateMpBadge();
  renderMpModal();

  const peer = new Peer(MP_PREFIX + code, MP_PEER_CONFIG);
  mp.peer = peer;

  peer.on('open', () => {
    mp.status = 'CONNECTED';
    mp.statusMsg = `Room live! Share code ${code}`;
    updateMpBadge();
    renderMpModal();
    showToast(`🟢 Room ${code} created!`);
    // Keepalive heartbeat so mobile browsers don't drop the room while waiting!
    if (mpKeepAliveTimer) clearInterval(mpKeepAliveTimer);
    mpKeepAliveTimer = setInterval(() => {
      if (mp.peer && mp.peer.disconnected && !mp.peer.destroyed) {
        try { mp.peer.reconnect(); } catch (_) {}
      }
      broadcastMp({ type: 'PING', t: Date.now() });
    }, 4500);
  });

  peer.on('disconnected', () => {
    if (mp.peer && !mp.peer.destroyed) {
      mp.statusMsg = 'Reconnecting signaling...';
      updateMpBadge();
      setTimeout(() => { try { if (mp.peer && mp.peer.disconnected) mp.peer.reconnect(); } catch (_) {} }, 900);
    }
  });

  peer.on('connection', conn => {
    mp.conns[conn.peer] = conn;
    const sendInit = () => {
      try {
        if (conn.open) conn.send({ type: 'STATE', payload: buildSyncSnapshot() });
      } catch (_) {}
    };
    conn.on('open', () => {
      sendInit();
      setTimeout(sendInit, 350); // Second nudge ensures guest gets state even on slow 4G!
    });
    conn.on('data', msg => handleHostIncomingAction(conn.peer, msg));
    conn.on('error', () => {
      delete mp.conns[conn.peer];
    });
    conn.on('close', () => {
      delete mp.conns[conn.peer];
      const left = mp.players.find(p => p.peerId === conn.peer);
      mp.players = mp.players.filter(p => p.peerId !== conn.peer);
      if (left) showToast(`${left.name} left room`);
      broadcastMpState(true);
      renderMpModal();
    });
  });

  peer.on('error', err => {
    if (err?.type === 'unavailable-id') {
      // Auto-retry once with a fresh code if collision occurs!
      hostOnlineRoom(mp.myName);
      return;
    }
    mp.status = 'ERROR';
    mp.statusMsg = `Connection issue (${err?.type || 'network'}). Check internet & Retry!`;
    updateMpBadge();
    renderMpModal();
  });
}

// ---------- JOIN ROOM (GUEST — Auto-Retry + Multi-STUN + JSON Serialization) ----------
function joinOnlineRoom(rawCode, guestName, isAutoRetry = false) {
  const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { showToast('Enter valid 6-letter Room Code!'); return; }
  if (typeof Peer === 'undefined') {
    showToast('Online mode needs internet (PeerJS failed to load)');
    return;
  }
  if (!isAutoRetry) mpRetryCount = 0;
  clearMpTimers();
  try {
    if (mp.hostConn) mp.hostConn.close();
    if (mp.peer) mp.peer.destroy();
  } catch (_) {}

  mp.role = 'GUEST';
  mp.roomCode = code;
  mp.myName = (guestName || 'Player').trim().slice(0, 16) || 'Player';
  mp.myTeam = '';
  mp.status = 'CONNECTING';
  mp.statusMsg = isAutoRetry ? `Retrying connection to ${code}...` : `Connecting to ${code}...`;
  updateMpBadge();
  renderMpModal();

  const peer = new Peer(MP_PEER_CONFIG);
  mp.peer = peer;

  // Watchdog: if WebRTC handshake hangs > 9s on mobile data, auto-retry once before showing Retry button!
  mpJoinWatchdog = setTimeout(() => {
    if (mp.role === 'GUEST' && mp.status === 'CONNECTING') {
      if (mpRetryCount < 1) {
        mpRetryCount++;
        joinOnlineRoom(code, mp.myName, true);
      } else {
        mp.status = 'ERROR';
        mp.statusMsg = `Could not reach Room "${code}". Make sure Host kept the page open & both phones have internet!`;
        updateMpBadge();
        renderMpModal(code);
      }
    }
  }, 9500);

  peer.on('open', () => {
    const conn = peer.connect(MP_PREFIX + code, { reliable: true, serialization: 'json' });
    mp.hostConn = conn;
    conn.on('open', () => {
      clearMpTimers();
      mpRetryCount = 0;
      mp.status = 'CONNECTED';
      mp.statusMsg = `Connected to ${code}! Pick your team below.`;
      const sayHi = () => { try { if (conn.open) conn.send({ type: 'HELLO', name: mp.myName }); } catch (_) {} };
      sayHi();
      setTimeout(sayHi, 450); // Guarantee HELLO arrives on slow mobile networks!
      updateMpBadge();
      renderMpModal();
      showToast(`🟢 Joined room ${code}!`);
      // Heartbeat keepalive
      mpKeepAliveTimer = setInterval(() => {
        if (mp.hostConn && mp.hostConn.open) {
          try { mp.hostConn.send({ type: 'PING', t: Date.now() }); } catch (_) {}
        } else if (mp.peer && mp.peer.disconnected && !mp.peer.destroyed) {
          try { mp.peer.reconnect(); } catch (_) {}
        }
      }, 4000);
    });
    conn.on('data', msg => {
      if (!msg) return;
      if (msg.type === 'PING') {
        try { if (conn.open) conn.send({ type: 'PONG', t: Date.now() }); } catch (_) {}
      } else if (msg.type === 'WELCOME') {
        mp.status = 'CONNECTED';
        mp.statusMsg = `Live in ${code}! Pick your team below.`;
        updateMpBadge();
        renderMpModal();
      } else if (msg.type === 'STATE') {
        applyRemoteSnapshot(msg.payload);
      } else if (msg.type === 'TOAST') {
        showToast(msg.msg);
      } else if (msg.type === 'START_AUCTION') {
        closeMpModal();
        switchTab('auction');
        showToast('🔨 Host started the Live Auction!');
      } else if (msg.type === 'EVENT') {
        if (msg.evt === 'STAMP') {
          playSound(msg.data?.mode === 'SOLD' ? 'stamp' : 'unsold');
          showToast(msg.data?.msg || '');
        }
      }
    });
    conn.on('error', () => {
      if (mp.status === 'CONNECTING' && mpRetryCount < 1) {
        mpRetryCount++;
        joinOnlineRoom(code, mp.myName, true);
      }
    });
    conn.on('close', () => {
      clearMpTimers();
      mp.status = 'DISCONNECTED';
      mp.statusMsg = 'Disconnected from host. Tap Rejoin if host is still live!';
      updateMpBadge();
      showToast('Room disconnected');
      renderMpModal(code);
    });
  });

  peer.on('disconnected', () => {
    if (mp.peer && !mp.peer.destroyed) {
      setTimeout(() => { try { if (mp.peer && mp.peer.disconnected) mp.peer.reconnect(); } catch (_) {} }, 900);
    }
  });

  peer.on('error', err => {
    clearMpTimers();
    if (err?.type === 'network' && mpRetryCount < 1) {
      mpRetryCount++;
      joinOnlineRoom(code, mp.myName, true);
      return;
    }
    mp.status = 'ERROR';
    mp.statusMsg = err?.type === 'peer-unavailable'
      ? `Room "${code}" not found! Check the 6-letter code & keep Host screen open.`
      : `Connection failed (${err?.type || 'timeout'}). Check internet & Retry!`;
    updateMpBadge();
    renderMpModal(code);
  });
}

function hostStartOnlineAuction() {
  if (!isOnlineHost()) return;
  const q = getFilteredQueue();
  if (!q.length) { showToast('No players match selected filters!'); return; }
  // Make sure every joined guest's team is marked as human & rest are AI (if mixed mode)
  startAuction(true);
  closeMpModal();
  switchTab('auction');
  broadcastMpState(true);
  broadcastMp({ type: 'START_AUCTION' });
  showToast(`🚀 Online Room ${mp.roomCode} LIVE!`);
}

function copyRoomText(txt, label) {
  navigator.clipboard?.writeText(txt)
    .then(() => showToast(`${label} copied!`))
    .catch(() => showToast(txt));
}

function openMpModal(prefillCode = '', mode = '') {
  if (prefillCode) mp.modalTab = 'JOIN';
  else if (mode === 'CREATE' || mode === 'JOIN') mp.modalTab = mode;
  document.getElementById('mpModal').classList.add('open');
  renderMpModal(prefillCode);
}

function switchMpModalTab(tab) {
  mp.modalTab = tab === 'JOIN' ? 'JOIN' : 'CREATE';
  if (mp.status === 'ERROR') {
    mp.status = 'DISCONNECTED';
    mp.statusMsg = '';
  }
  renderMpModal('');
}

function closeMpModal() {
  document.getElementById('mpModal').classList.remove('open');
}

function renderMpModal(prefillCode = '') {
  const body = document.getElementById('mpModalBody');
  if (!body) return;

  // Disconnected — clean, SEPARATED Create Room vs Join Room views!
  if (mp.role === 'LOCAL' || mp.status === 'ERROR') {
    const savedName = (mp.myName || '').replace(/"/g, '&quot;');
    const activeTab = mp.modalTab === 'JOIN' ? 'JOIN' : 'CREATE';
    const errHtml = mp.status === 'ERROR'
      ? `<div class="mp-error-banner">⚠️ ${mp.statusMsg}</div>`
      : '';
    const humanCnt = state.auctionMode === 'AI' ? getHumanTeamsActive().length : state.activeTeams.length;
    const aiCnt = Math.max(0, state.activeTeams.length - humanCnt);

    const joinViewHtml = `
      <div class="mp-join-hero">
        <div class="mp-join-label">ENTER 6-LETTER ROOM CODE</div>
        <input id="mpJoinCodeInput" class="mp-code-input" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="XXXXXX" value="${prefillCode}" maxlength="6" />
        <div class="helper-note" style="margin-top:8px;">Type or paste the 6-letter code shared by the room host</div>
      </div>
      <div class="field-group">
        <label>Your Display Name</label>
        <input id="mpPlayerName" type="text" placeholder="e.g. Harsh" value="${savedName}" maxlength="16" />
      </div>
      <button class="primary-cta mp-join-cta" id="mpJoinBtn">🔗 Join Room →</button>
    `;

    const createViewHtml = `
      <div class="field-group">
        <label>Your Host Name</label>
        <input id="mpPlayerName" type="text" placeholder="e.g. Harsh" value="${savedName}" maxlength="16" />
      </div>
      <div class="mp-create-summary">
        <div class="mp-summary-stat">
          <strong>${state.activeTeams.length}</strong>
          <span>TEAMS</span>
        </div>
        <div class="mp-summary-stat">
          <strong>${humanCnt} / ${aiCnt}</strong>
          <span>YOU / AI</span>
        </div>
        <div class="mp-summary-stat">
          <strong>₹${state.purseCr}Cr</strong>
          <span>PURSE</span>
        </div>
      </div>
      <div class="helper-note" style="text-align:center;">Next step gives you a <strong>6-letter Joining Code</strong> and invite link. You can adjust teams and purse anytime from the Setup tab.</div>
      <button class="primary-cta" style="padding:13px;font-size:13.5px;" id="mpCreateBtn">🏠 Create Room &amp; Get Code</button>
    `;

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div>
          <h3 style="font-size:16px;font-weight:900;">${activeTab === 'JOIN' ? '🔗 Join Online Room' : '👑 Create Online Room'}</h3>
          <div class="helper-note">${activeTab === 'JOIN' ? 'Enter the room code to jump straight into the auction' : 'Generate a live room code to invite your friends'}</div>
        </div>
        <button class="icon-btn" onclick="closeMpModal()">✕</button>
      </div>
      <div class="mp-seg-tabs">
        <button type="button" class="mp-seg-btn ${activeTab === 'CREATE' ? 'active' : ''}" onclick="switchMpModalTab('CREATE')">👑 Create Room</button>
        <button type="button" class="mp-seg-btn ${activeTab === 'JOIN' ? 'active' : ''}" onclick="switchMpModalTab('JOIN')">🔗 Join Room</button>
      </div>
      ${errHtml}
      ${activeTab === 'JOIN' ? joinViewHtml : createViewHtml}
    `;

    const createBtn = document.getElementById('mpCreateBtn');
    if (createBtn) {
      createBtn.onclick = () => hostOnlineRoom(document.getElementById('mpPlayerName').value);
    }
    const joinBtn = document.getElementById('mpJoinBtn');
    const codeInput = document.getElementById('mpJoinCodeInput');
    if (codeInput) {
      codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      });
      codeInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') joinOnlineRoom(codeInput.value, document.getElementById('mpPlayerName').value);
      });
      setTimeout(() => { try { codeInput.focus(); } catch (_) {} }, 120);
    }
    if (joinBtn) {
      joinBtn.onclick = () => joinOnlineRoom(document.getElementById('mpJoinCodeInput').value, document.getElementById('mpPlayerName').value);
    }
    return;
  }

  // Host or Guest Lobby
  const inviteUrl = `${location.origin}${location.pathname}?room=${mp.roomCode}`;
  const isHost = mp.role === 'HOST';
  const mySeat = mp.myTeam || 'None';
  const humanCount = mp.players.length;
  const aiCount = Math.max(0, state.activeTeams.length - humanCount);

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <h3 style="font-size:16px;font-weight:900;">${isHost ? '👑 Host Lobby' : '🔗 Joined Room'} • ${mp.roomCode}</h3>
        <div class="helper-note" style="color:${mp.status === 'CONNECTED' ? '#6ee7b7' : 'var(--gold)'};">${mp.statusMsg}</div>
      </div>
      <button class="icon-btn" onclick="closeMpModal()">✕</button>
    </div>

    ${isHost ? `
    <div class="room-code-card">
      <div style="font-size:10px;font-weight:800;color:var(--text-muted);letter-spacing:0.12em;">SHARE THIS JOINING CODE</div>
      <div class="room-code-big">${mp.roomCode}</div>
      <div style="display:flex;gap:6px;justify-content:center;margin-top:6px;">
        <button class="icon-btn active" onclick="copyRoomText('${mp.roomCode}','Room Code')">📋 Copy Code</button>
        <button class="icon-btn" onclick="copyRoomText('${inviteUrl}','Invite Link')">🔗 Copy Link</button>
      </div>
    </div>` : `
    <div class="mp-guest-banner">
      <span class="mp-live-dot"></span>
      <span>Connected to room <strong>${mp.roomCode}</strong></span>
    </div>`}

    ${isHost ? `
      <div class="card" style="padding:10px;">
        <div class="section-label" style="margin-bottom:6px;">
          <span>Room Teams &amp; AI Mix</span>
          <span style="color:var(--gold);">${state.activeTeams.length} Teams (${humanCount} 👤 • ${aiCount} 🤖)</span>
        </div>
        <div class="helper-note" style="margin-bottom:6px;">Playing teams: <strong>${state.activeTeams.length}</strong> • Purse: <strong>₹${state.purseCr} Cr</strong> • Adjust team count, AI difficulty &amp; purse anytime in Setup.</div>
        <div class="chip-row">
          ${state.activeTeams.map(c => {
            const p = mp.players.find(x => x.team === c);
            return `<button class="pill-btn ${c === mp.myTeam ? 'active' : ''}" onclick="mp.myTeam='${c}';mp.players[0].team='${c}';if(!state.humanTeams.includes('${c}'))state.humanTeams.push('${c}');broadcastMpState(true);renderMpModal();">${p ? (p.isHost ? '👑' : '👤') : '🤖'} ${c}</button>`;
          }).join('')}
        </div>
        <div class="helper-note" style="margin-top:5px;">Tap your own Host team above; unclaimed teams play as smart 🤖 AI!</div>
      </div>` : `
      <div class="card" style="padding:10px;">
        <div class="section-label" style="margin-bottom:6px;"><span>Pick Your IPL Team</span><span style="color:var(--emerald);">Seat: ${mySeat}</span></div>
        <div class="chip-row">
          ${state.activeTeams.map(c => {
            const takenByOther = mp.players.some(p => !p.isHost && p.team === c && p.name !== mp.myName) || mp.players.some(p => p.isHost && p.team === c);
            const isMine = mp.myTeam === c;
            return `<button class="pill-btn ${isMine ? 'active' : ''}" ${takenByOther ? 'disabled style="opacity:0.4;"' : ''} onclick="mp.myTeam='${c}';if(mp.hostConn?.open)mp.hostConn.send({type:'PICK_TEAM',teamCode:'${c}'});renderMpModal();">${isMine ? '✅' : takenByOther ? '🔒' : '○'} ${c}</button>`;
          }).join('')}
        </div>
      </div>`}

    <div class="card" style="padding:10px;">
      <div class="section-label" style="margin-bottom:6px;"><span>Connected Players</span><span>${mp.players.length}</span></div>
      ${mp.players.map(p => `<div class="helper-note" style="color:#fff;padding:3px 0;">${p.isHost ? '👑' : '👤'} <strong>${p.name}</strong> ${p.team ? `— <span style="color:var(--gold);font-weight:900;">${p.team}</span>` : '— picking team...'}</div>`).join('')}
    </div>

    <div style="display:flex;gap:8px;">
      ${isHost
        ? `<button class="primary-cta" style="padding:12px;flex:1;" onclick="hostStartOnlineAuction()">🚀 Start Online Auction</button>`
        : `<div class="helper-note" style="flex:1;text-align:center;padding:10px;">Waiting for Host to start auction...</div>`}
      <button class="secondary-cta" style="width:auto;padding:12px 14px;color:#fda4af;" onclick="leaveOnlineRoom(false)">Leave</button>
    </div>
  `;
}

// Auto-open Join Room modal if opened with ?room=CODE invite link!
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (room) {
    setTimeout(() => openMpModal(room.toUpperCase(), 'JOIN'), 350);
  }
});
