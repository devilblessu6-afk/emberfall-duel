// Emberfall Duel — table rendering, input, synthesised sound,
// the Warden's animated turn, and staged states for screenshots.

import { SUITS, CARD_POOL } from './cards.js';
import {
  MAX_HP, newGame, playCard, startPlayerTurn,
  beginFoeTurn, finishFoeTurn, chooseFoePlays, comboBonus,
} from './engine.js';

const $ = (id) => document.getElementById(id);
let state = newGame(20261218);
let busy = false;
let muted = false;
let audio = null;

function tone(freq, dur = 0.14, type = 'triangle', gain = 0.12, when = 0) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + when;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(audio.destination);
    osc.start(t); osc.stop(t + dur);
  } catch { /* sound is decoration; never break the game for it */ }
}
const sfx = {
  play: (chain) => { tone(420 + chain * 90, 0.16); tone(840 + chain * 120, 0.12, 'sine', 0.08, 0.05); },
  hit: () => tone(130, 0.22, 'sawtooth', 0.1),
  guard: () => tone(300, 0.18, 'sine', 0.11),
  heal: () => { tone(660, 0.16, 'sine'); tone(990, 0.2, 'sine', 0.09, 0.09); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, i * 0.15)),
};

function cardEl(card, index) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card';
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-deep', suit.deep);
  el.innerHTML =
    `<div class="cost">${card.cost}</div>` +
    `<div class="suit-band">${suit.glyph} ${suit.name.toUpperCase()}</div>` +
    `<div class="glyph">${suit.glyph}</div>` +
    `<div class="card-name">${card.name}</div>` +
    `<div class="card-text">${card.text}</div>` +
    (index !== undefined ? `<div class="key-hint">${index + 1}</div>` : '');
  return el;
}

function floatNum(text, color, anchorId) {
  const anchor = $(anchorId).getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${anchor.left + anchor.width / 2 - 24}px`;
  el.style.top = `${anchor.top - 6}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function describe(event) {
  const who = event.side === 'player' ? 'You play' : 'Warden plays';
  let line = `${who} ${event.card.name}`;
  if (event.chain > 1 && event.card.dmg) line += ` — combo ×${event.chain}, +${event.bonus} damage`;
  if (event.dealt) line += `, ${event.dealt} damage lands`;
  if (event.blocked) line += ` (${event.blocked} blocked by shield)`;
  if (event.card.shield) line += `, +${event.card.shield} shield`;
  if (event.card.heal) line += `, heals ${event.card.heal}`;
  if (event.card.draw) line += `, draws ${event.card.draw}`;
  return line + '.';
}

function render() {
  const p = state.player, f = state.foe;
  $('round-label').textContent = `Round ${state.round}`;
  $('score-label').textContent = `Score ${state.score}`;
  const combo = $('combo-label');
  combo.textContent = state.chainLength > 1
    ? `Combo ×${state.chainLength} (+${comboBonus(state.chainLength)} dmg)`
    : 'Combo ×1';
  combo.classList.toggle('hot', state.chainLength > 1);
  $('player-hp').textContent = `${p.hp} / ${MAX_HP}`;
  $('opponent-hp').textContent = `${f.hp} / ${MAX_HP}`;
  $('player-shield').textContent = `⛨ ${p.shield}`;
  $('opponent-shield').textContent = `⛨ ${f.shield}`;
  $('player-hp-fill').style.width = `${(p.hp / MAX_HP) * 100}%`;
  $('opponent-hp-fill').style.width = `${(f.hp / MAX_HP) * 100}%`;
  $('intent').textContent = state.intent ? state.intent.text : '';
  $('player-deck').textContent = p.deck.length;
  $('opponent-deck').textContent = f.deck.length;
  $('energy-label').textContent = `${p.energy} / ${p.maxEnergy}`;
  $('energy-pips').innerHTML = Array.from({ length: p.maxEnergy },
    (_, i) => `<span class="pip${i < p.energy ? ' full' : ''}"></span>`).join('');

  const foeHand = $('opponent-hand');
  foeHand.innerHTML = '';
  f.hand.forEach(() => {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.textContent = '▲';
    foeHand.appendChild(back);
  });

  const hand = $('player-hand');
  hand.innerHTML = '';
  p.hand.forEach((card, i) => {
    const el = cardEl(card, i);
    const playable = state.phase === 'player' && !busy && card.cost <= p.energy;
    el.classList.add(playable ? 'playable' : 'unplayable');
    el.tabIndex = playable ? 0 : -1;
    el.title = `${card.name} — ${card.text}`;
    el.addEventListener('click', () => tryPlay(i));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryPlay(i); });
    hand.appendChild(el);
  });

  const played = $('played-row');
  played.innerHTML = '';
  for (const { side, card } of state.lastPlayed) {
    const el = cardEl(card);
    el.classList.add('played-card');
    if (side === 'foe') el.classList.add('foe-play');
    played.appendChild(el);
  }
  $('end-turn').disabled = state.phase !== 'player' || busy;
  $('log').textContent = state.log[state.log.length - 1] || '';
}

function banner(text) { $('banner').textContent = text; }

function afterEvent(event) {
  state.log.push(describe(event));
  sfx.play(event.chain);
  if (event.dealt) {
    sfx.hit();
    floatNum(`−${event.dealt} ♥`, '#ff8fa0', event.side === 'player' ? 'opponent-card' : 'player-card');
    const panel = $(event.side === 'player' ? 'opponent-card' : 'player-card');
    panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
  }
  if (event.card.shield) sfx.guard();
  if (event.card.heal) sfx.heal();
  render();
  if (state.phase === 'won' || state.phase === 'lost') showEnd();
}

function tryPlay(index) {
  if (busy || state.phase !== 'player') return;
  const event = playCard(state, 'player', index);
  if (!event) { banner('Not enough energy for that card.'); return; }
  banner(event.chain > 1
    ? `Combo ×${event.chain}! Same-suit chain adds +${comboBonus(event.chain)} damage.`
    : 'Chain the same suit next to grow your combo.');
  afterEvent(event);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endTurn() {
  if (busy || state.phase !== 'player') return;
  busy = true;
  beginFoeTurn(state);
  banner('The Ash Warden moves…');
  render();
  await sleep(650);
  for (const planned of chooseFoePlays(state)) {
    if (state.phase === 'lost') break;
    const index = state.foe.hand.findIndex((c) => c.uid === planned.uid);
    if (index < 0) continue;
    const event = playCard(state, 'foe', index);
    if (event) afterEvent(event);
    await sleep(780);
  }
  busy = false;
  if (state.phase === 'lost') { showEnd(); return; }
  finishFoeTurn(state);
  startPlayerTurn(state);
  banner(`Round ${state.round} — your move. ${state.intent.text.replace('Intent: ', 'Warden ')}.`);
  render();
}

function showOverlay(title, text, button) {
  $('overlay-title').textContent = title;
  $('overlay-text').textContent = text;
  $('overlay-btn').textContent = button;
  $('overlay').classList.remove('hidden');
}

function showEnd() {
  if (state.phase === 'won') {
    sfx.win();
    state.score += state.player.hp * 15;
    showOverlay('🏆 VICTORY!',
      `The Ash Warden's lantern gutters out. You win with ${state.player.hp} life ` +
      `to spare in round ${state.round} — final score ${state.score}.`,
      '▶  Duel again');
  } else {
    sfx.lose();
    showOverlay('🌑 DEFEAT',
      `The Warden banks your embers in round ${state.round}. ` +
      `Final score ${state.score} — guard the heavy strike, chain one suit, and try again.`,
      '▶  Duel again');
  }
  render();
}

function startDuel() {
  state = newGame((Math.random() * 1e9) | 0);
  state.phase = 'player';
  busy = false;
  $('overlay').classList.add('hidden');
  banner('Your move — chain one suit to raise your combo');
  state.log = ['The cards are dealt. Read the Warden\'s intent, then strike.'];
  render();
}

// Staged states so screenshots show the real game at its best:
// ?shot=table (mid-duel), ?shot=win, ?shot=loss, default is the title.
function stageShot(kind) {
  const byId = (id) => ({ ...CARD_POOL.find((c) => c.id === id), uid: Math.random() });
  state = newGame(424242);
  state.phase = 'player';
  state.round = 3;
  state.score = 340;
  state.player.hp = 24; state.player.shield = 6;
  state.player.energy = 4; state.player.maxEnergy = 4;
  state.player.hand = ['pyre', 'flame-lash', 'briar', 'undertow', 'falling-star'].map(byId);
  state.foe.hp = 19; state.foe.shield = 4;
  state.chainSuit = 'ember'; state.chainLength = 2;
  state.lastPlayed = [{ side: 'player', card: byId('cinder') }];
  state.intent = { text: 'Intent: HEAVY strike for 11 — guard!', dmg: 11 };
  state.log = ['You play Cinder Arc — combo ×2, +2 damage, 5 damage lands, draws 1.'];
  banner('Combo ×2! Chain Ember again for +4 damage — or guard the heavy strike.');
  $('overlay').classList.add('hidden');
  if (kind === 'win') {
    state.foe.hp = 0; state.phase = 'won';
    state.lastPlayed = [{ side: 'player', card: byId('pyre') }];
    render(); showEnd(); return;
  }
  if (kind === 'loss') {
    state.player.hp = 0; state.phase = 'lost';
    state.lastPlayed = [{ side: 'foe', card: byId('pyre') }];
    render(); showEnd(); return;
  }
  render();
}

function seedEmbers() {
  const box = $('embers');
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('div');
    dot.className = 'ember-dot';
    const size = 3 + Math.random() * 6;
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${Math.random() * 100}%`;
    dot.style.animationDuration = `${7 + Math.random() * 9}s`;
    dot.style.animationDelay = `${-Math.random() * 12}s`;
    box.appendChild(dot);
  }
}

$('end-turn').addEventListener('click', endTurn);
$('overlay-btn').addEventListener('click', startDuel);
$('mute-btn').addEventListener('click', () => {
  muted = !muted;
  $('mute-btn').textContent = muted ? '♪ Muted' : '♪ Sound';
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') $('mute-btn').click();
  if (!$('overlay').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === ' ') startDuel();
    return;
  }
  if (e.key >= '1' && e.key <= '7') tryPlay(Number(e.key) - 1);
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endTurn(); }
});

seedEmbers();
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'table' || shot === 'win' || shot === 'loss') stageShot(shot);
else render();
