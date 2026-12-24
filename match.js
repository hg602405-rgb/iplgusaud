// IPL Match & Tournament Engine (v2)
// - Default 20 Overs (IPL T20), optional 5/10 Overs
// - Playing XI (11 players) + 1 Impact Player (12th player) builder per team!
// - Only Playing XI + Impact Player participate; realistic SR/Avg/Eco ball simulation.
// - Works seamlessly for 2-team Match and 3–10 team Round-Robin Tournament + Final.

let matchState = {
  mode: 'NONE', // 'MATCH' | 'TOURNAMENT'
  oversLimit: 20, // Default IPL 20 overs!
  // Per-team lineups: { [teamCode]: { xi: [playerId,...], impact: playerId|null, captain: id|null, wk: id|null, bowlOrder: [playerId,...] } }
  lineups: {},
  editingLineupTeam: null,
  lineupSubTab: 'BAT', // 'BAT' | 'BOWL'
  playMode: 'SIM',     // 'SIM' | 'PLAY' (Interactive 2D Cricket Timing Mini-Game!)
  shotDir: 'STRAIGHT', // 'PULL' | 'STRAIGHT' | 'COVER'
  lastLiveResult: '',
  // Tournament data
  fixtures: [],
  points: {},
  orangeCap: {},
  purpleCap: {},
  champion: null,
  // Active Match data
  activeFixtureId: null,
  match: null,
  showScorecard: false,
};

function getSquadPlayersForMatch(teamCode) {
  const ts = state.teams[teamCode];
  if (!ts || !ts.squad.length) return [];
  return ts.squad.map(it => getPlayerById(it.playerId)).filter(Boolean);
}

// Auto-pick best balanced Playing XI (up to 11) + 1 Impact Player (12th)
function autoPickLineup(teamCode) {
  const squad = getSquadPlayersForMatch(teamCode);
  const scored = [...squad].sort((a, b) => {
    const score = p => {
      const st = p.stats || {};
      let s = (p.isCapped !== false ? 20 : 0) + (p.basePriceL / 20);
      if (p.role === 'AR') s += 15;
      s += (st.runs || 0) / 350 + (st.wickets || 0) / 14;
      return s;
    };
    return score(b) - score(a);
  });

  // Respect overseas cap up to 4 in Playing XI when possible
  const xi = [];
  const extras = [];
  let osCount = 0;
  for (const p of scored) {
    if (xi.length < 11) {
      if (p.isOverseas && osCount >= 4 && scored.length > 11) {
        extras.push(p);
      } else {
        xi.push(p.id);
        if (p.isOverseas) osCount++;
      }
    } else {
      extras.push(p);
    }
  }
  while (xi.length < 11 && extras.length) {
    xi.push(extras.shift().id);
  }
  const impact = extras[0]?.id || null;
  const wkPick = xi.find(id => getPlayerById(id)?.role === 'WK') || xi[0] || null;
  const captPick = xi[0] || null;
  const bowlOrder = xi
    .map(id => getPlayerById(id))
    .filter(p => p && (p.role === 'BOWL' || p.role === 'AR'))
    .map(p => p.id);
  matchState.lineups[teamCode] = { xi, impact, captain: captPick, wk: wkPick, bowlOrder: bowlOrder.length ? bowlOrder : xi.slice(0, 5) };
  return matchState.lineups[teamCode];
}

function ensureLineup(teamCode) {
  const squadIds = new Set(getSquadPlayersForMatch(teamCode).map(p => p.id));
  const cur = matchState.lineups[teamCode];
  if (!cur) return autoPickLineup(teamCode);
  // Filter out any traded/removed players
  cur.xi = cur.xi.filter(id => squadIds.has(id)).slice(0, 11);
  if (cur.impact && (!squadIds.has(cur.impact) || cur.xi.includes(cur.impact))) {
    cur.impact = null;
  }
  if (!cur.xi.length && squadIds.size) return autoPickLineup(teamCode);
  if (!cur.captain || !cur.xi.includes(cur.captain)) cur.captain = cur.xi[0] || null;
  if (!cur.wk || !cur.xi.includes(cur.wk)) cur.wk = cur.xi.find(id => getPlayerById(id)?.role === 'WK') || cur.xi[0] || null;
  if (!Array.isArray(cur.bowlOrder)) cur.bowlOrder = [];
  cur.bowlOrder = cur.bowlOrder.filter(id => cur.xi.includes(id));
  if (!cur.bowlOrder.length) {
    const autoBw = cur.xi.map(id => getPlayerById(id)).filter(p => p && (p.role === 'BOWL' || p.role === 'AR')).map(p => p.id);
    cur.bowlOrder = autoBw.length ? autoBw : cur.xi.slice(0, Math.min(5, cur.xi.length));
  }
  return cur;
}

function moveBatOrder(teamCode, playerId, dir) {
  const ln = ensureLineup(teamCode);
  const idx = ln.xi.indexOf(playerId);
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= ln.xi.length) return;
  [ln.xi[idx], ln.xi[next]] = [ln.xi[next], ln.xi[idx]];
  renderMatchTab();
}

function moveBowlOrder(teamCode, playerId, dir) {
  const ln = ensureLineup(teamCode);
  const idx = ln.bowlOrder.indexOf(playerId);
  const next = idx + dir;
  if (idx < 0 || next < 0 || next >= ln.bowlOrder.length) return;
  [ln.bowlOrder[idx], ln.bowlOrder[next]] = [ln.bowlOrder[next], ln.bowlOrder[idx]];
  renderMatchTab();
}

function toggleBowlCandidate(teamCode, playerId) {
  const ln = ensureLineup(teamCode);
  const idx = ln.bowlOrder.indexOf(playerId);
  if (idx >= 0) {
    if (ln.bowlOrder.length <= 1) { showToast('Need at least 1 bowler!'); return; }
    ln.bowlOrder.splice(idx, 1);
  } else {
    ln.bowlOrder.push(playerId);
  }
  renderMatchTab();
}

function setLineupRole(teamCode, roleType, playerId) {
  const ln = ensureLineup(teamCode);
  if (!ln.xi.includes(playerId)) return;
  if (roleType === 'C') { ln.captain = playerId; showToast(`© Captain updated for ${teamCode}`); }
  else if (roleType === 'WK') { ln.wk = playerId; showToast(`🧤 Wicket-Keeper updated for ${teamCode}`); }
  renderMatchTab();
}

function getLineupPlayers(teamCode, includeImpact = false) {
  const ln = ensureLineup(teamCode);
  const ids = includeImpact && ln.impact ? [...ln.xi, ln.impact] : [...ln.xi];
  return ids.map(id => getPlayerById(id)).filter(Boolean);
}

function toggleXiPlayer(teamCode, playerId) {
  const ln = ensureLineup(teamCode);
  const idx = ln.xi.indexOf(playerId);
  if (idx >= 0) {
    if (ln.xi.length <= 1) { showToast('Minimum 1 player needed in XI'); return; }
    ln.xi.splice(idx, 1);
  } else {
    if (ln.xi.length >= 11) { showToast('Playing XI already has 11 players! Remove one first.'); return; }
    if (ln.impact === playerId) ln.impact = null;
    ln.xi.push(playerId);
  }
  renderMatchTab();
}

function setImpactPlayer(teamCode, playerId) {
  const ln = ensureLineup(teamCode);
  if (ln.impact === playerId) {
    ln.impact = null;
  } else {
    ln.xi = ln.xi.filter(id => id !== playerId);
    ln.impact = playerId;
    showToast(`⚡ Impact Player set for ${teamCode}`);
  }
  renderMatchTab();
}

function getBattingOrder(players) {
  const order = [...players];
  const rank = { BAT: 1, WK: 2, AR: 3, BOWL: 4 };
  order.sort((a, b) => (rank[a.role] || 3) - (rank[b.role] || 3));
  return order;
}

function getBowlingOrder(players) {
  const order = [...players];
  const rank = { BOWL: 1, AR: 2, BAT: 3, WK: 4 };
  order.sort((a, b) => (rank[a.role] || 3) - (rank[b.role] || 3));
  const pool = order.filter(p => p.role === 'BOWL' || p.role === 'AR');
  return pool.length ? pool : order;
}

// Entry point called by "Import for Match" / "Import for Tournament"
function importForCompetition() {
  const playing = state.activeTeams.filter(code => getSquadPlayersForMatch(code).length >= 1);
  if (playing.length < 2) {
    showToast('At least 2 teams need 1+ player bought in Auction first!');
    return;
  }

  matchState.orangeCap = {};
  matchState.purpleCap = {};
  matchState.champion = null;
  playing.forEach(c => ensureLineup(c));
  matchState.editingLineupTeam = playing[0];

  if (playing.length === 2) {
    matchState.mode = 'MATCH_SETUP'; // Pick Playing XI (11) + Impact (12th) first!
    matchState.fixtures = [{
      id: 'fx_single', teamA: playing[0], teamB: playing[1], phase: 'MATCH', played: false, winner: null, summary: '',
    }];
    matchState.points = {};
    matchState.match = null;
    switchTab('match');
    showToast(`🏏 Select Playing XI + Impact for ${playing[0]} vs ${playing[1]}`);
  } else {
    matchState.mode = 'TOURNAMENT';
    matchState.points = {};
    playing.forEach(c => {
      matchState.points[c] = { p: 0, w: 0, l: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0 };
    });
    matchState.fixtures = [];
    let idx = 1;
    for (let i = 0; i < playing.length; i++) {
      for (let j = i + 1; j < playing.length; j++) {
        matchState.fixtures.push({
          id: `fx_${idx++}`, teamA: playing[i], teamB: playing[j], phase: 'LEAGUE', played: false, winner: null, summary: '',
        });
      }
    }
    matchState.match = null;
    matchState.activeFixtureId = null;
    switchTab('match');
    renderMatchTab();
    showToast(`🏆 Imported ${playing.length} teams (${matchState.fixtures.length} fixtures, ${matchState.oversLimit} ov)!`);
  }
}

function importSquadsJsonFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed.teams) throw new Error('Invalid format');
      state.teams = parsed.teams;
      if (Array.isArray(parsed.activeTeams) && parsed.activeTeams.length >= 2) {
        state.activeTeams = parsed.activeTeams;
      }
      if (parsed.purseCr) state.purseCr = clampPurse(parsed.purseCr);
      saveState();
      importForCompetition();
    } catch (_) {
      showToast('Invalid squads JSON file');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function createInnings(batTeam, bowlTeam, target) {
  const batLn = ensureLineup(batTeam);
  const bowlLn = ensureLineup(bowlTeam);
  // Respect user's exact custom Batting Order (#1/#2 Openers -> #11) & Bowling Rotation (Ov 1, Ov 2...)!
  const batPlayers = batLn.xi.map(id => getPlayerById(id)).filter(Boolean);
  const orderedBowlers = bowlLn.bowlOrder.map(id => getPlayerById(id)).filter(Boolean);
  const bowlPlayers = orderedBowlers.length ? orderedBowlers : getBowlingOrder(bowlLn.xi.map(id => getPlayerById(id)).filter(Boolean));
  const maxWkts = Math.max(1, batPlayers.length - 1);
  return {
    batTeam,
    bowlTeam,
    batPlayers,
    bowlPlayers,
    batImpactId: batLn.impact,
    bowlImpactId: bowlLn.impact,
    batImpactUsed: false,
    bowlImpactUsed: false,
    runs: 0,
    wickets: 0,
    maxWkts: batPlayers.length <= 2 ? batPlayers.length : maxWkts,
    balls: 0,
    maxBalls: matchState.oversLimit * 6,
    target,
    strikerIdx: 0,
    nonStrikerIdx: batPlayers.length > 1 ? 1 : 0,
    nextBatIdx: batPlayers.length > 1 ? 2 : 1,
    bowlerIdx: 0,
    recentBalls: [],
    batCard: {},
    bowlCard: {},
    done: false,
  };
}

function useImpactSub(side) {
  const inn = currentInnings();
  if (!inn || inn.done) return;
  if (side === 'BAT') {
    if (inn.batImpactUsed || !inn.batImpactId) return;
    const imp = getPlayerById(inn.batImpactId);
    if (!imp) return;
    inn.batPlayers.push(imp);
    inn.maxWkts = Math.min(11, inn.maxWkts + 1);
    inn.batImpactUsed = true;
    playSound('bid');
    showToast(`⚡ ${inn.batTeam} brings Impact Player: ${imp.name}!`);
  } else {
    if (inn.bowlImpactUsed || !inn.bowlImpactId) return;
    const imp = getPlayerById(inn.bowlImpactId);
    if (!imp) return;
    inn.bowlPlayers.unshift(imp);
    inn.bowlerIdx = 0;
    inn.bowlImpactUsed = true;
    playSound('bid');
    showToast(`⚡ ${inn.bowlTeam} brings Impact Bowler: ${imp.name}!`);
  }
  renderMatchTab();
}

function startMatchFromFixture(fixtureId) {
  const fx = matchState.fixtures.find(f => f.id === fixtureId);
  if (!fx) return;
  ensureLineup(fx.teamA);
  ensureLineup(fx.teamB);
  matchState.activeFixtureId = fx.id;
  if (matchState.mode === 'MATCH_SETUP') matchState.mode = 'MATCH';

  const tossWinner = Math.random() < 0.5 ? fx.teamA : fx.teamB;
  const batFirst = Math.random() < 0.5 ? tossWinner : (tossWinner === fx.teamA ? fx.teamB : fx.teamA);
  const bowlFirst = batFirst === fx.teamA ? fx.teamB : fx.teamA;

  matchState.match = {
    teamA: fx.teamA,
    teamB: fx.teamB,
    phase: fx.phase,
    tossWinner,
    tossChoice: tossWinner === batFirst ? 'BAT' : 'BOWL',
    inningsNum: 1,
    innings1: createInnings(batFirst, bowlFirst, null),
    innings2: null,
    finished: false,
    winner: null,
    resultText: '',
    potm: null,
  };
  matchState.showScorecard = false;
  renderMatchTab();
}

function currentInnings() {
  const m = matchState.match;
  if (!m) return null;
  return m.inningsNum === 1 ? m.innings1 : m.innings2;
}

function ensureBatEntry(inn, p) {
  if (!inn.batCard[p.id]) inn.batCard[p.id] = { name: p.name, r: 0, b: 0, f4: 0, f6: 0, out: false, isImp: p.id === inn.batImpactId };
  return inn.batCard[p.id];
}

function ensureBowlEntry(inn, p) {
  if (!inn.bowlCard[p.id]) inn.bowlCard[p.id] = { name: p.name, oBalls: 0, r: 0, w: 0, isImp: p.id === inn.bowlImpactId };
  return inn.bowlCard[p.id];
}

function applyBallOutcome(inn, m, outcome, runs, isWkt, silent = false) {
  const striker = inn.batPlayers[inn.strikerIdx] || inn.batPlayers[0];
  const bowler = inn.bowlPlayers[inn.bowlerIdx % inn.bowlPlayers.length];
  const bEntry = ensureBatEntry(inn, striker);
  const bwEntry = ensureBowlEntry(inn, bowler);

  if (outcome === '6') bEntry.f6++;
  else if (outcome === '4') bEntry.f4++;

  inn.balls++;
  bEntry.b++;
  bwEntry.oBalls++;

  if (isWkt) {
    inn.wickets++;
    bEntry.out = true;
    bwEntry.w++;
    if (inn.wickets < inn.maxWkts && inn.nextBatIdx < inn.batPlayers.length) {
      inn.strikerIdx = inn.nextBatIdx++;
    }
  } else {
    inn.runs += runs;
    bEntry.r += runs;
    bwEntry.r += runs;
    if (runs === 1 && inn.batPlayers.length > 1) {
      [inn.strikerIdx, inn.nonStrikerIdx] = [inn.nonStrikerIdx, inn.strikerIdx];
    }
  }

  inn.recentBalls.push(outcome);
  if (inn.recentBalls.length > 8) inn.recentBalls.shift();

  if (inn.balls % 6 === 0 && inn.balls < inn.maxBalls) {
    inn.bowlerIdx = (inn.bowlerIdx + 1) % inn.bowlPlayers.length;
    if (inn.batPlayers.length > 1) {
      [inn.strikerIdx, inn.nonStrikerIdx] = [inn.nonStrikerIdx, inn.strikerIdx];
    }
  }

  const chased = inn.target != null && inn.runs >= inn.target;
  const allOut = inn.wickets >= inn.maxWkts;
  const oversDone = inn.balls >= inn.maxBalls;

  if (chased || allOut || oversDone) {
    inn.done = true;
    if (m.inningsNum === 1) {
      m.inningsNum = 2;
      m.innings2 = createInnings(inn.bowlTeam, inn.batTeam, inn.runs + 1);
      if (!silent) showToast(`Innings break! ${inn.bowlTeam} need ${inn.runs + 1} runs`);
    } else {
      finishActiveMatch(silent);
    }
  }
}

// Weighted realistic T20 ball simulator driven by player SR/Avg/Eco
function simulateOneBall(silent = false) {
  const m = matchState.match;
  if (!m || m.finished) return;
  const inn = currentInnings();
  if (!inn || inn.done) return;

  // Smart auto-Impact deployment during simulation (e.g. batting collapse or halfway mark)
  if (!inn.batImpactUsed && inn.batImpactId && inn.wickets >= Math.max(2, Math.floor(inn.maxWkts / 2))) {
    const imp = getPlayerById(inn.batImpactId);
    if (imp) {
      inn.batPlayers.push(imp);
      inn.maxWkts = Math.min(11, inn.maxWkts + 1);
      inn.batImpactUsed = true;
      if (!silent) showToast(`⚡ Auto Impact Sub (${inn.batTeam}): ${imp.name}`);
    }
  }
  if (!inn.bowlImpactUsed && inn.bowlImpactId && inn.balls >= Math.floor(inn.maxBalls * 0.5)) {
    const imp = getPlayerById(inn.bowlImpactId);
    if (imp && (imp.role === 'BOWL' || imp.role === 'AR')) {
      inn.bowlPlayers.unshift(imp);
      inn.bowlerIdx = 0;
      inn.bowlImpactUsed = true;
      if (!silent) showToast(`⚡ Auto Impact Bowler (${inn.bowlTeam}): ${imp.name}`);
    }
  }

  const striker = inn.batPlayers[inn.strikerIdx] || inn.batPlayers[0];
  const bowler = inn.bowlPlayers[inn.bowlerIdx % inn.bowlPlayers.length];
  const batSR = (striker.stats?.sr || 130);
  const batFactor = Math.max(0.75, Math.min(1.4, batSR / 138));
  const bowlEco = (bowler.stats?.eco || 8.2);
  const bowlFactor = Math.max(0.75, Math.min(1.35, 8.2 / bowlEco));
  const edge = batFactor / bowlFactor;

  const r = Math.random();
  let outcome = '1';
  let runs = 0;
  let isWkt = false;

  const wktProb = Math.max(0.035, Math.min(0.11, 0.056 / edge));
  const sixProb = Math.max(0.04, Math.min(0.17, 0.075 * edge));
  const fourProb = Math.max(0.08, Math.min(0.24, 0.135 * edge));
  const dotProb = Math.max(0.18, Math.min(0.38, 0.29 / edge));

  if (r < wktProb) {
    isWkt = true; outcome = 'W';
  } else if (r < wktProb + sixProb) {
    runs = 6; outcome = '6';
  } else if (r < wktProb + sixProb + fourProb) {
    runs = 4; outcome = '4';
  } else if (r < wktProb + sixProb + fourProb + dotProb) {
    runs = 0; outcome = '0';
  } else if (r < 0.88) {
    runs = 1; outcome = '1';
  } else {
    runs = 2; outcome = '2';
  }

  applyBallOutcome(inn, m, outcome, runs, isWkt, silent);
  if (!silent) renderMatchTab();
}

// ---------- Interactive Playable 2D Stadium Cricket Mini-Game ----------
let liveRafId = null;
let liveTimingPos = 0.08;
let liveTimingDir = 1;
let liveSpeed = 0.019;
let liveBallArc = null; // { t, targetX, targetY, label, color }
let liveLocked = false;

function stopLiveGameLoop() {
  if (liveRafId) { cancelAnimationFrame(liveRafId); liveRafId = null; }
}

function startLiveGameLoop() {
  stopLiveGameLoop();
  const canvas = document.getElementById('livePitchCanvas');
  if (!canvas || matchState.playMode !== 'PLAY' || !matchState.match || matchState.match.finished) return;
  const ctx = canvas.getContext('2d');
  const tick = () => {
    if (!document.getElementById('livePitchCanvas') || matchState.playMode !== 'PLAY') { stopLiveGameLoop(); return; }
    if (!liveLocked) {
      liveTimingPos += liveTimingDir * liveSpeed;
      if (liveTimingPos >= 0.96) { liveTimingPos = 0.96; liveTimingDir = -1; }
      if (liveTimingPos <= 0.04) { liveTimingPos = 0.04; liveTimingDir = 1; }
    }
    const barFill = document.getElementById('liveTimingNeedle');
    if (barFill) barFill.style.left = `${(liveTimingPos * 100).toFixed(1)}%`;

    // Draw floodlit stadium outfield & pitch
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const grass = ctx.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w * 0.65);
    grass.addColorStop(0, '#1e6e3e');
    grass.addColorStop(0.7, '#114426');
    grass.addColorStop(1, '#072213');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, h);

    // Boundary rope oval
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.44, h * 0.43, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 30-yard circle
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.24, h * 0.27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cricket Pitch strip
    ctx.fillStyle = '#c8a97e';
    ctx.fillRect(w / 2 - 14, h * 0.27, 28, h * 0.46);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 18, h * 0.31); ctx.lineTo(w / 2 + 18, h * 0.31);
    ctx.moveTo(w / 2 - 18, h * 0.69); ctx.lineTo(w / 2 + 18, h * 0.69);
    ctx.stroke();

    // Stumps
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(w / 2 - 5, h * 0.28, 10, 3);
    ctx.fillRect(w / 2 - 5, h * 0.70, 10, 3);

    // Fielders dots
    const fielders = [[0.25,0.35],[0.75,0.35],[0.2,0.62],[0.8,0.62],[0.38,0.18],[0.62,0.18],[0.34,0.82],[0.66,0.82],[0.15,0.48]];
    ctx.fillStyle = '#60a5fa';
    fielders.forEach(([fx, fy]) => {
      ctx.beginPath(); ctx.arc(w * fx, h * fy, 3.8, 0, Math.PI * 2); ctx.fill();
    });

    // Batter marker
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(w / 2, h * 0.67, 5, 0, Math.PI * 2); ctx.fill();

    // Incoming ball or hit trajectory arc
    if (liveBallArc) {
      liveBallArc.t += 0.045;
      const p = Math.min(1, liveBallArc.t);
      const bx = (w / 2) + (liveBallArc.targetX - w / 2) * p;
      const by = (h * 0.67) + (liveBallArc.targetY - h * 0.67) * p - Math.sin(p * Math.PI) * 34;
      // Trail
      ctx.strokeStyle = liveBallArc.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.67);
      ctx.quadraticCurveTo((w / 2 + liveBallArc.targetX) / 2, Math.min(h * 0.67, liveBallArc.targetY) - 42, bx, by);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bx, by, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = liveBallArc.color;
      ctx.font = 'bold 20px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(liveBallArc.label, w / 2, h * 0.22);
      if (p >= 1.15) liveBallArc = null;
    } else {
      // Live incoming bowling ball synced to timing position
      const ballY = h * 0.30 + (h * 0.37) * liveTimingPos;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(w / 2, ballY, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    liveRafId = requestAnimationFrame(tick);
  };
  liveRafId = requestAnimationFrame(tick);
}

function playLiveShot() {
  if (liveLocked || !matchState.match || matchState.match.finished) return;
  const inn = currentInnings();
  if (!inn || inn.done) return;
  liveLocked = true;
  const dist = Math.abs(liveTimingPos - 0.5);
  const canvas = document.getElementById('livePitchCanvas');
  const w = canvas ? canvas.width : 360, h = canvas ? canvas.height : 190;
  const dirX = matchState.shotDir === 'PULL' ? w * 0.08 : matchState.shotDir === 'COVER' ? w * 0.92 : w * 0.5;
  const dirY = matchState.shotDir === 'STRAIGHT' ? h * 0.05 : h * 0.16;

  let outcome = '1', runs = 1, isWkt = false, label = '1 RUN', color = '#93c5fd';
  if (dist <= 0.065) { outcome = '6'; runs = 6; label = '💥 SIX! +6'; color = '#e2b96f'; }
  else if (dist <= 0.14) { outcome = '4'; runs = 4; label = '⚡ FOUR! +4'; color = '#60a5fa'; }
  else if (dist <= 0.24) { runs = Math.random() < 0.45 ? 2 : 1; outcome = String(runs); label = `${runs} RUN${runs > 1 ? 'S' : ''}`; color = '#6ee7b7'; }
  else if (dist <= 0.36) { outcome = '0'; runs = 0; label = 'DOT BALL'; color = '#cbd5e1'; }
  else { outcome = 'W'; runs = 0; isWkt = true; label = '🔴 OUT!'; color = '#fb7185'; }

  matchState.lastLiveResult = label;
  liveBallArc = { t: 0, targetX: isWkt ? w / 2 : dirX, targetY: isWkt ? h * 0.70 : dirY, label, color };
  playSound(isWkt ? 'unsold' : runs >= 4 ? 'stamp' : 'bid');

  setTimeout(() => {
    applyBallOutcome(inn, matchState.match, outcome, runs, isWkt, false);
    liveSpeed = 0.015 + Math.random() * 0.012; // Next delivery varies pace!
    liveTimingPos = 0.06;
    liveTimingDir = 1;
    liveLocked = false;
    renderMatchTab();
  }, 560);
}

function finishActiveMatch(silent = false) {
  const m = matchState.match;
  const i1 = m.innings1;
  const i2 = m.innings2;
  m.finished = true;

  let winner = i1.batTeam;
  let resultText = '';
  if (i2.runs >= i2.target) {
    winner = i2.batTeam;
    const wLeft = Math.max(1, i2.maxWkts - i2.wickets);
    resultText = `${winner} won by ${wLeft} wicket${wLeft > 1 ? 's' : ''}`;
  } else if (i1.runs > i2.runs) {
    winner = i1.batTeam;
    resultText = `${winner} won by ${i1.runs - i2.runs} run${i1.runs - i2.runs > 1 ? 's' : ''}`;
  } else {
    winner = i2.batTeam;
    resultText = `Match Tied! ${winner} wins Super Over`;
  }

  m.winner = winner;
  m.resultText = resultText;

  let bestScore = -1, bestPlayer = null, bestSummary = '', bestTeam = winner;
  for (const inn of [i1, i2]) {
    for (const [pid, bc] of Object.entries(inn.batCard)) {
      if (bc.r > bestScore) {
        bestScore = bc.r; bestPlayer = getPlayerById(pid); bestTeam = inn.batTeam; bestSummary = `${bc.r} (${bc.b})`;
      }
      if (!matchState.orangeCap[pid]) matchState.orangeCap[pid] = { name: bc.name, team: inn.batTeam, runs: 0, balls: 0 };
      matchState.orangeCap[pid].runs += bc.r;
      matchState.orangeCap[pid].balls += bc.b;
    }
    for (const [pid, bw] of Object.entries(inn.bowlCard)) {
      const score = bw.w * 24 - bw.r * 0.2;
      if (score > bestScore) {
        bestScore = score; bestPlayer = getPlayerById(pid); bestTeam = inn.bowlTeam; bestSummary = `${bw.w}/${bw.r} (${fmtOvers(bw.oBalls)})`;
      }
      if (!matchState.purpleCap[pid]) matchState.purpleCap[pid] = { name: bw.name, team: inn.bowlTeam, wkts: 0, runs: 0 };
      matchState.purpleCap[pid].wkts += bw.w;
      matchState.purpleCap[pid].runs += bw.r;
    }
  }
  m.potm = bestPlayer ? { player: bestPlayer, team: bestTeam, summary: bestSummary } : null;

  const fx = matchState.fixtures.find(f => f.id === matchState.activeFixtureId);
  if (fx) {
    fx.played = true;
    fx.winner = winner;
    fx.summary = `${i1.batTeam} ${i1.runs}/${i1.wickets} vs ${i2.batTeam} ${i2.runs}/${i2.wickets} • ${resultText}`;
    if (matchState.mode === 'TOURNAMENT') {
      if (fx.phase === 'FINAL') {
        matchState.champion = winner;
      } else {
        const loser = winner === fx.teamA ? fx.teamB : fx.teamA;
        matchState.points[winner].p++; matchState.points[winner].w++; matchState.points[winner].pts += 2;
        matchState.points[loser].p++; matchState.points[loser].l++;
        matchState.points[i1.batTeam].rf += i1.runs; matchState.points[i1.batTeam].bf += i1.balls;
        matchState.points[i1.batTeam].ra += i2.runs; matchState.points[i1.batTeam].ba += i2.balls;
        matchState.points[i2.batTeam].rf += i2.runs; matchState.points[i2.batTeam].bf += i2.balls;
        matchState.points[i2.batTeam].ra += i1.runs; matchState.points[i2.batTeam].ba += i1.balls;

        const allLeagueDone = matchState.fixtures.filter(f => f.phase === 'LEAGUE').every(f => f.played);
        const hasFinal = matchState.fixtures.some(f => f.phase === 'FINAL');
        if (allLeagueDone && !hasFinal) {
          const sorted = getSortedStandings();
          matchState.fixtures.push({
            id: 'fx_final', teamA: sorted[0].code, teamB: sorted[1].code,
            phase: 'FINAL', played: false, winner: null, summary: '',
          });
          if (!silent) showToast(`🏆 Grand Final Unlocked: ${sorted[0].code} vs ${sorted[1].code}!`);
        }
      }
    }
  }

  if (!silent) {
    playSound('stamp');
    showToast(`🏆 ${resultText}`);
    renderMatchTab();
  }
}

function playFullOver() {
  if (!matchState.match || matchState.match.finished) return;
  const startInn = matchState.match.inningsNum;
  for (let i = 0; i < 6; i++) {
    if (!matchState.match || matchState.match.finished || matchState.match.inningsNum !== startInn) break;
    simulateOneBall(true);
  }
  playSound('bid');
  renderMatchTab();
}

function simWholeMatch() {
  if (!matchState.match || matchState.match.finished) return;
  let guard = 0;
  while (!matchState.match.finished && guard < 400) {
    simulateOneBall(true);
    guard++;
  }
  playSound('stamp');
  showToast(`🏆 ${matchState.match.resultText}`);
  renderMatchTab();
}

function importAndInstantResult() {
  importForCompetition();
  if (matchState.mode === 'MATCH_SETUP') {
    startMatchFromFixture('fx_single');
    simWholeMatch();
  } else if (matchState.mode === 'TOURNAMENT') {
    simAllLeague();
  }
}

function simAllLeague() {
  for (const fx of matchState.fixtures) {
    if (fx.played) continue;
    startMatchFromFixture(fx.id);
    let guard = 0;
    while (matchState.match && !matchState.match.finished && guard < 400) {
      simulateOneBall(true);
      guard++;
    }
  }
  matchState.match = null;
  matchState.activeFixtureId = null;
  playSound('stamp');
  renderMatchTab();
  showToast(matchState.champion ? `🏆 Champion: ${matchState.champion}!` : 'League simulated! Final ready.');
}

function fmtOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

// Spacebar hits the ball inside the Play Live Shot mini-game!
window.addEventListener('keydown', e => {
  if (e.code === 'Space' && matchState.playMode === 'PLAY' && matchState.match && !matchState.match.finished) {
    const viewMatch = document.getElementById('view-match');
    if (viewMatch && viewMatch.classList.contains('active')) {
      e.preventDefault();
      playLiveShot();
    }
  }
});

function getSortedStandings() {
  return Object.entries(matchState.points).map(([code, st]) => {
    const rrf = st.bf > 0 ? (st.rf / (st.bf / 6)) : 0;
    const rra = st.ba > 0 ? (st.ra / (st.ba / 6)) : 0;
    return { code, ...st, nrr: Number((rrf - rra).toFixed(2)) };
  }).sort((a, b) => (b.pts - a.pts) || (b.nrr - a.nrr));
}

function renderLineupBuilderCard(teamsList) {
  const activeCode = teamsList.includes(matchState.editingLineupTeam) ? matchState.editingLineupTeam : teamsList[0];
  matchState.editingLineupTeam = activeCode;
  const ln = ensureLineup(activeCode);
  const t = teamMap[activeCode];
  const squad = getSquadPlayersForMatch(activeCode);
  const impPlayer = ln.impact ? getPlayerById(ln.impact) : null;
  const captP = ln.captain ? getPlayerById(ln.captain) : null;
  const wkP = ln.wk ? getPlayerById(ln.wk) : null;
  const xiPlayers = ln.xi.map(id => getPlayerById(id)).filter(Boolean);
  const roleCnt = { BAT: 0, AR: 0, WK: 0, BOWL: 0 };
  let xiOs = 0;
  xiPlayers.forEach(p => { roleCnt[p.role] = (roleCnt[p.role] || 0) + 1; if (p.isOverseas) xiOs++; });
  const sub = matchState.lineupSubTab || 'BAT';
  const bench = squad.filter(p => !ln.xi.includes(p.id));

  let listHtml = '';
  if (sub === 'BAT') {
    const labelFor = i => i < 2 ? 'OPN' : i < 5 ? 'TOP' : i < 8 ? 'FIN' : 'TAIL';
    listHtml = `
      <div class="helper-note" style="margin-bottom:6px;">Exact batting order: <strong>#1–#2 Openers</strong> • Tap <strong>C</strong> (Captain) / <strong>WK</strong> (Keeper) / ▲▼ to reorder.</div>
      <div style="display:flex;flex-direction:column;gap:5px;max-height:260px;overflow-y:auto;">
        ${ln.xi.map((pid, idx) => {
          const p = getPlayerById(pid);
          if (!p) return '';
          const isC = ln.captain === pid;
          const isWk = ln.wk === pid;
          return `<div class="player-row" style="padding:5px 7px;cursor:default;border-color:${idx < 2 ? 'rgba(226,185,111,0.55)' : 'var(--emerald)'};">
            <span class="xi-pos-badge ${idx < 2 ? 'opener' : ''}">#${idx + 1}<br/><small>${labelFor(idx)}</small></span>
            ${getPlayerAvatarHtml(p, activeCode, 32)}
            <div class="player-row-left">
              <div style="font-size:11.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.name} ${isC ? '©' : ''} ${isWk ? '🧤' : ''}</div>
              <div style="font-size:9px;color:var(--text-muted);">${p.role}${p.isOverseas ? ' OS' : ''} • SR ${(p.stats?.sr || 130).toFixed(0)}</div>
            </div>
            <button class="icon-btn ${isC ? 'active' : ''}" style="padding:3px 5px;font-size:9px;" onclick="setLineupRole('${activeCode}','C','${pid}')" title="Set Captain">C</button>
            <button class="icon-btn ${isWk ? 'active' : ''}" style="padding:3px 5px;font-size:9px;" onclick="setLineupRole('${activeCode}','WK','${pid}')" title="Set Wicket-Keeper">WK</button>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <button class="xi-mv-btn" ${idx === 0 ? 'disabled' : ''} onclick="moveBatOrder('${activeCode}','${pid}',-1)">▲</button>
              <button class="xi-mv-btn" ${idx === ln.xi.length - 1 ? 'disabled' : ''} onclick="moveBatOrder('${activeCode}','${pid}',1)">▼</button>
            </div>
            <button class="xi-mv-btn" style="color:#fda4af;" onclick="toggleXiPlayer('${activeCode}','${pid}')" title="Move to bench">✕</button>
          </div>`;
        }).join('')}
        ${bench.length ? `<div class="section-label" style="margin:6px 0 2px;"><span>Bench / Impact Pool (${bench.length})</span></div>` : ''}
        ${bench.map(p => {
          const isImp = ln.impact === p.id;
          return `<div class="player-row" style="padding:5px 7px;cursor:default;opacity:0.86;border-color:${isImp ? 'var(--gold)' : 'var(--border)'};">
            ${getPlayerAvatarHtml(p, activeCode, 30)}
            <div class="player-row-left">
              <div style="font-size:11px;font-weight:700;">${p.name} ${p.isOverseas ? '✈️' : ''}</div>
              <div style="font-size:9px;color:var(--text-muted);">${p.role}</div>
            </div>
            <button class="icon-btn" style="padding:3px 7px;font-size:9.5px;" onclick="toggleXiPlayer('${activeCode}','${p.id}')">+ XI</button>
            <button class="icon-btn" style="padding:3px 6px;font-size:9.5px;${isImp ? 'background:var(--gold);color:#111318;border-color:transparent;' : ''}" onclick="setImpactPlayer('${activeCode}','${p.id}')">${isImp ? '⚡IMP' : 'IMP'}</button>
          </div>`;
        }).join('')}
      </div>`;
  } else {
    const bowlSet = new Set(ln.bowlOrder);
    listHtml = `
      <div class="helper-note" style="margin-bottom:6px;">Set bowling rotation: <strong>Ov 1 (Opening Over)</strong>, <strong>Ov 2</strong>, then cycle order!</div>
      <div style="display:flex;flex-direction:column;gap:5px;max-height:260px;overflow-y:auto;">
        ${ln.bowlOrder.map((pid, idx) => {
          const p = getPlayerById(pid);
          if (!p) return '';
          return `<div class="player-row" style="padding:5px 7px;cursor:default;border-color:${idx < 2 ? 'var(--sky)' : 'var(--border-strong)'};">
            <span class="xi-pos-badge bowl">OV ${idx + 1}</span>
            ${getPlayerAvatarHtml(p, activeCode, 32)}
            <div class="player-row-left">
              <div style="font-size:11.5px;font-weight:800;">${p.name}</div>
              <div style="font-size:9px;color:var(--text-muted);">${p.role} • Eco ${(p.stats?.eco || 8.2).toFixed(1)} • ${p.stats?.wickets || 0}W</div>
            </div>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <button class="xi-mv-btn" ${idx === 0 ? 'disabled' : ''} onclick="moveBowlOrder('${activeCode}','${pid}',-1)">▲</button>
              <button class="xi-mv-btn" ${idx === ln.bowlOrder.length - 1 ? 'disabled' : ''} onclick="moveBowlOrder('${activeCode}','${pid}',1)">▼</button>
            </div>
            <button class="xi-mv-btn" style="color:#fda4af;" onclick="toggleBowlCandidate('${activeCode}','${pid}')">✕</button>
          </div>`;
        }).join('')}
        <div class="section-label" style="margin:6px 0 2px;"><span>Add Bowler from Playing XI</span></div>
        <div class="chip-row">
          ${ln.xi.filter(id => !bowlSet.has(id)).map(id => {
            const p = getPlayerById(id);
            return p ? `<button class="pill-btn" onclick="toggleBowlCandidate('${activeCode}','${id}')">+ ${p.name.split(' ')[0]} (${p.role})</button>` : '';
          }).join('') || '<span class="helper-note">All XI selected</span>'}
        </div>
      </div>`;
  }

  return `
    <div class="card">
      <div class="section-label">
        <span>Tactical Playing XI &amp; Overs Manager</span>
        <button class="icon-btn" onclick="autoPickLineup('${activeCode}');renderMatchTab();">⚡ Auto XI</button>
      </div>
      <div class="filter-scroll" style="margin-bottom:7px;">
        ${teamsList.map(c => {
          const l = ensureLineup(c);
          return `<button class="pill-btn ${c === activeCode ? 'active' : ''}" onclick="matchState.editingLineupTeam='${c}';renderMatchTab();">${c} (${l.xi.length}/11${l.impact ? '+IMP' : ''})</button>`;
        }).join('')}
      </div>
      <div class="helper-note" style="margin-bottom:6px;">
        <strong style="color:${t.primary};">${t.code}:</strong> © ${captP ? captP.name.split(' ')[0] : '—'} • 🧤 ${wkP ? wkP.name.split(' ')[0] : '—'}${impPlayer ? ` • ⚡ ${impPlayer.name.split(' ')[0]}` : ''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:8px;">
        <div class="stat-box"><strong>${roleCnt.BAT}</strong><span>BAT</span></div>
        <div class="stat-box"><strong>${roleCnt.AR}</strong><span>AR</span></div>
        <div class="stat-box"><strong>${roleCnt.WK}</strong><span>WK</span></div>
        <div class="stat-box"><strong>${roleCnt.BOWL}</strong><span>BOWL</span></div>
        <div class="stat-box" style="${xiOs > 4 ? 'border-color:var(--rose);' : ''}"><strong>${xiOs}/4</strong><span>OS</span></div>
      </div>
      <div class="mp-seg-tabs" style="margin-bottom:8px;">
        <button type="button" class="mp-seg-btn ${sub === 'BAT' ? 'active' : ''}" onclick="matchState.lineupSubTab='BAT';renderMatchTab();">🏏 Batting Order / C / WK</button>
        <button type="button" class="mp-seg-btn ${sub === 'BOWL' ? 'active' : ''}" onclick="matchState.lineupSubTab='BOWL';renderMatchTab();">🎯 Bowling Overs Plan</button>
      </div>
      ${listHtml}
    </div>
  `;
}

function renderMatchTab() {
  const root = document.getElementById('matchViewBody');
  if (!root) return;

  // Empty state
  if (matchState.mode === 'NONE') {
    const readyTeams = state.activeTeams.filter(c => getSquadPlayersForMatch(c).length >= 1);
    const btnLabel = state.activeTeams.length === 2 ? '🏏 Import for Match (Pick XI)' : '🏆 Import for Tournament';
    root.innerHTML = `
      <div class="card" style="text-align:center;padding:20px 14px;">
        <div style="font-size:36px;margin-bottom:6px;">${state.activeTeams.length === 2 ? '🏏' : '🏆'}</div>
        <h3 style="font-size:17px;font-weight:900;margin-bottom:6px;">IPL Match &amp; Tournament</h3>
        <p class="helper-note" style="margin-bottom:12px;">
          ${readyTeams.length} / ${state.activeTeams.length} teams have bought players. Pick <strong>Playing XI (11) + Impact Player (12th)</strong>!
        </p>
        <div class="chip-row" style="justify-content:center;margin-bottom:12px;">
          ${[5, 10, 20].map(ov => `<button class="pill-btn ${matchState.oversLimit === ov ? 'active' : ''}" onclick="matchState.oversLimit=${ov};renderMatchTab();">${ov} Overs${ov === 20 ? ' (IPL)' : ''}</button>`).join('')}
        </div>
        <button class="primary-cta" onclick="importForCompetition()">${btnLabel}</button>
        <button class="secondary-cta" style="margin-top:8px;color:var(--gold);border-color:rgba(251,191,36,0.45);" onclick="importAndInstantResult()">⚡ Direct Result (Instant Winner)</button>
        <button class="secondary-cta" style="margin-top:8px;" onclick="document.getElementById('importSquadsFile').click()">📂 Import Squads JSON File</button>
      </div>
    `;
    return;
  }

  // Playing XI + Impact Builder Screen (2-Team Match Setup)
  if (matchState.mode === 'MATCH_SETUP') {
    const fx = matchState.fixtures[0];
    root.innerHTML = `
      <div class="card" style="text-align:center;padding:12px;">
        <div style="font-size:11px;color:var(--gold);font-weight:900;letter-spacing:0.08em;">TEAM SHEET • ${matchState.oversLimit} OVERS</div>
        <h3 style="font-size:18px;font-weight:900;margin:4px 0;">${fx.teamA} vs ${fx.teamB}</h3>
        <div class="chip-row" style="justify-content:center;margin-top:6px;">
          ${[5, 10, 20].map(ov => `<button class="pill-btn ${matchState.oversLimit === ov ? 'active' : ''}" onclick="matchState.oversLimit=${ov};renderMatchTab();">${ov} Ov</button>`).join('')}
        </div>
      </div>
      ${renderLineupBuilderCard([fx.teamA, fx.teamB])}
      <button class="primary-cta" onclick="startMatchFromFixture('fx_single')">🏏 Start ${matchState.oversLimit}-Over Match</button>
      <button class="secondary-cta" onclick="startMatchFromFixture('fx_single');simWholeMatch();">⚡ Direct Result (AI Sim)</button>
    `;
    return;
  }

  // Active Match Screen
  if (matchState.match) {
    const m = matchState.match;
    const tA = teamMap[m.teamA];
    const tB = teamMap[m.teamB];
    const inn = currentInnings();
    const batT = teamMap[inn.batTeam];
    const bowlT = teamMap[inn.bowlTeam];
    const striker = inn.batPlayers[inn.strikerIdx] || inn.batPlayers[0];
    const bowler = inn.bowlPlayers[inn.bowlerIdx % inn.bowlPlayers.length];
    const sStat = ensureBatEntry(inn, striker);
    const bwStat = ensureBowlEntry(inn, bowler);
    const ballsLeft = Math.max(0, inn.maxBalls - inn.balls);
    const needRuns = inn.target != null ? Math.max(0, inn.target - inn.runs) : null;
    const rrr = (needRuns != null && ballsLeft > 0) ? ((needRuns / (ballsLeft / 6)).toFixed(2)) : null;

    const batImp = (!inn.batImpactUsed && inn.batImpactId) ? getPlayerById(inn.batImpactId) : null;
    const bowlImp = (!inn.bowlImpactUsed && inn.bowlImpactId) ? getPlayerById(inn.bowlImpactId) : null;

    const backBtn = matchState.mode === 'TOURNAMENT'
      ? `<button class="icon-btn" onclick="matchState.match=null;renderMatchTab();">← Table</button>`
      : `<button class="icon-btn" onclick="matchState.mode='MATCH_SETUP';matchState.match=null;renderMatchTab();">✎ XI</button>`;

    const ballChips = inn.recentBalls.map(b => {
      const cls = b === 'W' ? 'ball-w' : b === '6' ? 'ball-6' : b === '4' ? 'ball-4' : b === '0' ? 'ball-0' : '';
      return `<span class="ball-pill ${cls}">${b}</span>`;
    }).join('');

    let resultHtml = '';
    if (m.finished) {
      const wt = teamMap[m.winner];
      resultHtml = `
        <div class="card" style="background:linear-gradient(140deg,${wt.primary}cc,#070b14 90%);border-color:var(--gold);text-align:center;">
          <div style="font-size:11px;font-weight:900;letter-spacing:0.1em;color:var(--gold);">MATCH RESULT</div>
          <h3 style="font-size:20px;font-weight:900;margin:4px 0;">🏆 ${m.resultText}</h3>
          <div class="helper-note" style="color:#fff;">${m.innings1.batTeam} ${m.innings1.runs}/${m.innings1.wickets} (${fmtOvers(m.innings1.balls)}) • ${m.innings2.batTeam} ${m.innings2.runs}/${m.innings2.wickets} (${fmtOvers(m.innings2.balls)})</div>
          ${m.potm ? `<div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:10px;padding:8px;border-radius:12px;background:rgba(0,0,0,0.38);">
            ${getPlayerAvatarHtml(m.potm.player, m.potm.team, 44)}
            <div style="text-align:left;">
              <div style="font-size:9px;color:var(--gold);font-weight:900;">PLAYER OF THE MATCH</div>
              <div style="font-size:13px;font-weight:900;">${m.potm.player.name} (${m.potm.team})</div>
              <div style="font-size:11px;color:#e2e8f0;">${m.potm.summary}</div>
            </div>
          </div>` : ''}
          <div style="display:flex;gap:6px;margin-top:10px;">
            ${matchState.mode === 'TOURNAMENT'
              ? `<button class="primary-cta" style="padding:10px;" onclick="matchState.match=null;renderMatchTab();">Back to Tournament Table</button>`
              : `<button class="primary-cta" style="padding:10px;" onclick="matchState.mode='MATCH_SETUP';matchState.match=null;renderMatchTab();">↻ Rematch / Edit XI</button>`}
          </div>
        </div>`;
    }

    const scorecardHtml = matchState.showScorecard ? `
      <div class="card">
        <div class="section-label"><span>${inn.batTeam} Batting</span><span>${inn.runs}/${inn.wickets}</span></div>
        ${Object.values(inn.batCard).map(bc => `
          <div class="squad-item" style="font-size:11px;padding:2px 0;">
            <span>${bc.name}${bc.isImp ? ' ⚡' : ''}${bc.out ? ' (out)' : '*'}</span>
            <strong>${bc.r} (${bc.b}) <span style="color:var(--text-muted);font-size:10px;">${bc.f4}x4 ${bc.f6}x6</span></strong>
          </div>`).join('')}
        <div class="section-label" style="margin-top:10px;"><span>${inn.bowlTeam} Bowling</span></div>
        ${Object.values(inn.bowlCard).map(bw => `
          <div class="squad-item" style="font-size:11px;padding:2px 0;">
            <span>${bw.name}${bw.isImp ? ' ⚡' : ''}</span>
            <strong>${bw.w}/${bw.r} (${fmtOvers(bw.oBalls)})</strong>
          </div>`).join('')}
      </div>` : '';

    root.innerHTML = `
      <div class="card" style="background:linear-gradient(125deg,${tA.primary}aa,rgba(7,11,20,0.92) 50%,${tB.primary}aa);padding:10px 12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="s-badge">${m.phase} • ${matchState.oversLimit} OV • XI+IMP</span>
          <div style="display:flex;gap:5px;">
            <button class="icon-btn" onclick="matchState.showScorecard=!matchState.showScorecard;renderMatchTab();">Card</button>
            ${backBtn}
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="team-logo-circle" style="background:linear-gradient(145deg,${batT.primary},${batT.dark});">${getTeamLogoSvg(batT.code, 22)}</div>
            <div>
              <div style="font-size:12px;font-weight:900;">${batT.code} ${m.inningsNum === 2 ? 'Chasing' : 'Batting'}</div>
              <div style="font-size:22px;font-weight:900;color:var(--gold);line-height:1.1;">${inn.runs}/${inn.wickets}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;font-weight:800;">${fmtOvers(inn.balls)} / ${matchState.oversLimit}.0 ov</div>
            <div class="helper-note" style="color:#fff;">
              ${m.finished ? 'Match Complete' : (needRuns != null ? `Need <strong>${needRuns}</strong> in ${ballsLeft}b${rrr != null ? ` (RRR ${rrr})` : ''}` : `Toss: ${m.tossWinner} (${m.tossChoice})`)}
            </div>
          </div>
        </div>
        <div class="balls-row">${ballChips || '<span class="helper-note">Tap ▶ Ball to start!</span>'}</div>
      </div>

      ${resultHtml || `
        <div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;">
            ${getPlayerAvatarHtml(striker, batT.code, 42)}
            <div style="min-width:0;">
              <div style="font-size:8.5px;color:var(--gold);font-weight:900;">STRIKER${striker.id === inn.batImpactId ? ' ⚡' : ''}</div>
              <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${striker.name}</div>
              <div style="font-size:10px;color:var(--text-muted);">${sStat.r} (${sStat.b})</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:7px;min-width:0;">
            ${getPlayerAvatarHtml(bowler, bowlT.code, 42)}
            <div style="min-width:0;">
              <div style="font-size:8.5px;color:var(--sky);font-weight:900;">BOWLER${bowler.id === inn.bowlImpactId ? ' ⚡' : ''}</div>
              <div style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${bowler.name}</div>
              <div style="font-size:10px;color:var(--text-muted);">${bwStat.w}/${bwStat.r} (${fmtOvers(bwStat.oBalls)})</div>
            </div>
          </div>
        </div>

        ${(batImp || bowlImp) ? `
          <div style="display:flex;gap:6px;">
            ${batImp ? `<button class="icon-btn" style="flex:1;justify-content:center;border-color:var(--gold);color:var(--gold);" onclick="useImpactSub('BAT')">⚡ Impact Bat: ${batImp.name}</button>` : ''}
            ${bowlImp ? `<button class="icon-btn" style="flex:1;justify-content:center;border-color:var(--sky);color:var(--sky);" onclick="useImpactSub('BOWL')">⚡ Impact Bowl: ${bowlImp.name}</button>` : ''}
          </div>` : ''}

        <div class="mp-seg-tabs">
          <button type="button" class="mp-seg-btn ${matchState.playMode !== 'PLAY' ? 'active' : ''}" onclick="matchState.playMode='SIM';stopLiveGameLoop();renderMatchTab();">⚡ Quick Sim</button>
          <button type="button" class="mp-seg-btn ${matchState.playMode === 'PLAY' ? 'active' : ''}" onclick="matchState.playMode='PLAY';renderMatchTab();">🎮 Play Live Shot</button>
        </div>

        ${matchState.playMode === 'PLAY' ? `
          <div class="live-pitch-card">
            <canvas id="livePitchCanvas" width="380" height="175" class="live-pitch-canvas"></canvas>
            <div class="live-timing-wrap">
              <div class="live-timing-sweet"></div>
              <div class="live-timing-good"></div>
              <div id="liveTimingNeedle" class="live-timing-needle" style="left:10%;"></div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:7px;">
              ${[['PULL','⬅ Pull'],['STRAIGHT','⬆ Straight'],['COVER','➡ Cover']].map(([k,lbl]) =>
                `<button type="button" class="pill-btn ${matchState.shotDir === k ? 'active' : ''}" onclick="matchState.shotDir='${k}';renderMatchTab();">${lbl}</button>`
              ).join('')}
            </div>
            <button type="button" class="primary-cta" style="margin-top:7px;padding:12px;font-size:14px;" onclick="playLiveShot()">🏏 SWING / HIT! (Space)</button>
            <div class="helper-note" style="text-align:center;margin-top:4px;">Golden center = <strong>SIX!</strong> • Blue zone = <strong>FOUR!</strong> ${matchState.lastLiveResult ? `• Last: <strong style="color:var(--gold);">${matchState.lastLiveResult}</strong>` : ''}</div>
          </div>
        ` : `
          <div class="match-controls">
            <button class="primary-cta" style="padding:11px;font-size:13px;" onclick="simulateOneBall(false)">▶ Ball</button>
            <button class="secondary-cta" style="padding:11px;" onclick="playFullOver()">+ Over</button>
            <button class="secondary-cta" style="padding:11px;color:var(--gold);" onclick="simWholeMatch()">⚡ Sim</button>
          </div>
        `}
      `}
      ${scorecardHtml}
    `;
    if (matchState.playMode === 'PLAY' && !m.finished) {
      setTimeout(() => startLiveGameLoop(), 20);
    } else {
      stopLiveGameLoop();
    }
    return;
  }

  // Tournament Hub (Playing XI + Impact Builder + Points Table + Fixtures)
  const standings = getSortedStandings();
  const topBat = Object.values(matchState.orangeCap).sort((a, b) => b.runs - a.runs)[0];
  const topBowl = Object.values(matchState.purpleCap).sort((a, b) => (b.wkts - a.wkts) || (a.runs - b.runs))[0];

  root.innerHTML = `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <div>
        <div style="font-size:15px;font-weight:900;">🏆 IPL Tournament Hub</div>
        <div class="helper-note">${standings.length} teams • ${matchState.oversLimit} overs • XI + Impact</div>
      </div>
      <div style="display:flex;gap:5px;">
        <button class="icon-btn" onclick="simAllLeague()">⚡ Sim All</button>
        <button class="icon-btn" onclick="importForCompetition()">↻</button>
      </div>
    </div>

    ${renderLineupBuilderCard(standings.map(s => s.code))}

    ${matchState.champion ? `
      <div class="card" style="text-align:center;background:linear-gradient(135deg,${teamMap[matchState.champion].primary}cc,#070b14 90%);border-color:var(--gold);">
        <div class="team-logo-circle" style="width:52px;height:52px;margin:0 auto 6px;background:linear-gradient(145deg,${teamMap[matchState.champion].primary},${teamMap[matchState.champion].dark});">${getTeamLogoSvg(matchState.champion, 32)}</div>
        <div style="font-size:10px;font-weight:900;color:var(--gold);letter-spacing:0.12em;">TOURNAMENT CHAMPION</div>
        <h2 style="font-size:20px;font-weight:900;">${teamMap[matchState.champion].name}</h2>
      </div>` : ''}

    ${(topBat || topBowl) ? `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
        <div class="card" style="padding:9px;border-color:#f97316;">
          <div style="font-size:9px;font-weight:900;color:#fb923c;">🧡 ORANGE CAP</div>
          <div style="font-size:12px;font-weight:900;margin-top:2px;">${topBat ? topBat.name : '—'}</div>
          <div class="helper-note">${topBat ? `${topBat.runs} runs (${topBat.team})` : ''}</div>
        </div>
        <div class="card" style="padding:9px;border-color:#a855f7;">
          <div style="font-size:9px;font-weight:900;color:#c084fc;">💜 PURPLE CAP</div>
          <div style="font-size:12px;font-weight:900;margin-top:2px;">${topBowl ? topBowl.name : '—'}</div>
          <div class="helper-note">${topBowl ? `${topBowl.wkts} wkts (${topBowl.team})` : ''}</div>
        </div>
      </div>` : ''}

    <div class="card">
      <div class="section-label"><span>Points Table</span><span>P / W / L / NRR / PTS</span></div>
      <div class="points-table">
        ${standings.map((s, i) => `
          <div class="pt-row ${i < 2 ? 'pt-top' : ''}">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:10px;color:var(--text-muted);width:12px;">${i + 1}</span>
              <span class="team-logo-circle" style="width:20px;height:20px;background:linear-gradient(145deg,${teamMap[s.code].primary},${teamMap[s.code].dark});">${getTeamLogoSvg(s.code, 12)}</span>
              <strong>${s.code}</strong>
            </div>
            <div class="pt-nums"><span>${s.p}</span><span>${s.w}</span><span>${s.l}</span><span>${s.nrr >= 0 ? '+' : ''}${s.nrr}</span><strong style="color:var(--gold);">${s.pts}</strong></div>
          </div>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="section-label"><span>Fixtures</span><span>${matchState.fixtures.filter(f => f.played).length} / ${matchState.fixtures.length} Done</span></div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${matchState.fixtures.map(fx => `
          <div class="player-row" style="padding:8px 10px;cursor:default;">
            <div class="player-row-left">
              <div style="font-size:12px;font-weight:900;">${fx.phase === 'FINAL' ? '🏆 FINAL: ' : ''}${fx.teamA} vs ${fx.teamB}</div>
              <div class="helper-note">${fx.played ? fx.summary : `${matchState.oversLimit} overs • XI + IMP`}</div>
            </div>
            ${fx.played
              ? `<span class="status-tag sold">${fx.winner}</span>`
              : `<button class="icon-btn" style="background:var(--gold);color:#111827;border-color:transparent;" onclick="startMatchFromFixture('${fx.id}')">Play ▶</button>`}
          </div>`).join('')}
      </div>
    </div>
  `;
}
