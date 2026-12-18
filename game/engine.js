// Emberfall Duel — rules engine: turns, energy, combo chains,
// shield arithmetic and the Ash Warden's readable intent AI.

import { buildDeck, cardFaceValue } from './cards.js';

export const MAX_HP = 30;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fighter(rng) {
  return {
    hp: MAX_HP, shield: 0, energy: 3, maxEnergy: 3,
    deck: buildDeck(rng), hand: [], discard: [],
  };
}

export function newGame(seed = (Math.random() * 1e9) | 0) {
  const rng = mulberry32(seed);
  const state = {
    rng, seed, round: 1, score: 0, phase: 'title',
    player: fighter(rng), foe: fighter(rng),
    chainSuit: null, chainLength: 0, foeChainSuit: null, foeChainLength: 0,
    intent: null, log: [], lastPlayed: [],
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.foe, 5);
  planIntent(state);
  return state;
}

export function drawCards(state, who, n) {
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) {
      who.deck = who.discard.splice(0);
      for (let k = who.deck.length - 1; k > 0; k--) {
        const j = Math.floor(state.rng() * (k + 1));
        [who.deck[k], who.deck[j]] = [who.deck[j], who.deck[k]];
      }
    }
    if (who.deck.length && who.hand.length < 7) who.hand.push(who.deck.pop());
  }
}

// Combo: playing the same suit as your last card (Star is wild)
// grows the chain; every chain step past the first adds +2 damage.
export function comboBonus(chainLength) {
  return Math.max(0, chainLength - 1) * 2;
}

function advanceChain(state, side, card) {
  const suitKey = side === 'player' ? 'chainSuit' : 'foeChainSuit';
  const lenKey = side === 'player' ? 'chainLength' : 'foeChainLength';
  if (card.suit === 'star' || state[suitKey] === null || state[suitKey] === card.suit) {
    state[lenKey] += 1;
    if (card.suit !== 'star') state[suitKey] = card.suit;
  } else {
    state[suitKey] = card.suit;
    state[lenKey] = 1;
  }
  return state[lenKey];
}

export function applyDamage(target, amount) {
  const blocked = Math.min(target.shield, amount);
  target.shield -= blocked;
  const dealt = amount - blocked;
  target.hp = Math.max(0, target.hp - dealt);
  return { blocked, dealt };
}

// Plays hand[index] for `side`; returns an event describing what happened.
export function playCard(state, side, index) {
  const me = side === 'player' ? state.player : state.foe;
  const them = side === 'player' ? state.foe : state.player;
  const card = me.hand[index];
  if (!card || card.cost > me.energy) return null;
  me.hand.splice(index, 1);
  me.energy -= card.cost;
  me.discard.push(card);
  const chain = advanceChain(state, side, card);
  const bonus = card.dmg ? comboBonus(chain) : 0;
  const event = { side, card, chain, bonus, blocked: 0, dealt: 0 };
  if (card.dmg) {
    const hit = applyDamage(them, card.dmg + bonus);
    event.blocked = hit.blocked; event.dealt = hit.dealt;
    if (side === 'player') state.score += hit.dealt * 10 + bonus * 5;
  }
  if (card.shield) me.shield += card.shield;
  if (card.heal) me.hp = Math.min(MAX_HP, me.hp + card.heal);
  if (card.draw) drawCards(state, me, card.draw);
  state.lastPlayed = [{ side, card }];
  if (them.hp <= 0) state.phase = side === 'player' ? 'won' : 'lost';
  return event;
}

export function startPlayerTurn(state) {
  state.round += 1;
  state.player.maxEnergy = Math.min(6, 3 + Math.floor((state.round - 1) / 2));
  state.player.energy = state.player.maxEnergy;
  state.player.shield = 0;
  state.chainSuit = null; state.chainLength = 0;
  drawCards(state, state.player, 2);
  state.phase = 'player';
}

// The Warden telegraphs its plan: the intent line is computed from the
// cards it will actually play, so the player can guard or race it.
export function planIntent(state) {
  const plan = chooseFoePlays(state);
  const dmg = plan.reduce((s, c) => s + (c.dmg || 0), 0);
  const shield = plan.reduce((s, c) => s + (c.shield || 0), 0);
  const heal = plan.reduce((s, c) => s + (c.heal || 0), 0);
  let text;
  if (dmg >= 10) text = `Intent: HEAVY strike for ${dmg} — guard!`;
  else if (dmg > 0) text = `Intent: strikes for ${dmg}`;
  else if (shield > 0) text = `Intent: raises ${shield} shield`;
  else if (heal > 0) text = `Intent: mends ${heal} life`;
  else text = 'Intent: … gathers strength';
  state.intent = { plan: plan.map((c) => c.uid), dmg, shield, heal, text };
  return state.intent;
}

// Greedy but legible AI: lethal first, then best value per energy,
// healing when hurt, shielding when the player is chaining hard.
export function chooseFoePlays(state) {
  const foe = state.foe;
  let energy = foe.maxEnergy;
  const pool = [...foe.hand];
  const picks = [];
  const hurt = foe.hp <= 12;
  const scared = state.chainLength >= 3;
  while (true) {
    let best = null, bestScore = 0;
    for (const card of pool) {
      if (card.cost > energy) continue;
      let score = cardFaceValue(card) / (card.cost + 0.5);
      if (card.dmg && card.dmg >= state.player.hp + state.player.shield) score += 100;
      if (hurt && card.heal) score += 6;
      if (scared && card.shield) score += 4;
      if (!hurt && card.heal && foe.hp > 24) score -= 4;
      if (score > bestScore) { bestScore = score; best = card; }
    }
    if (!best) break;
    picks.push(best);
    energy -= best.cost;
    pool.splice(pool.indexOf(best), 1);
  }
  return picks;
}

export function beginFoeTurn(state) {
  state.foe.maxEnergy = Math.min(6, 3 + Math.floor((state.round - 1) / 2));
  state.foe.energy = state.foe.maxEnergy;
  state.foe.shield = 0;
  state.foeChainSuit = null; state.foeChainLength = 0;
  state.phase = 'foe';
}

export function finishFoeTurn(state) {
  drawCards(state, state.foe, 2);
  planIntent(state);
}
