// Emberfall Duel — the card pool: four suits, each with its own job.
// Ember deals damage, Tide draws and heals, Thorn raises shield,
// Star is wild: it keeps any combo chain alive and pays bonus damage.

export const SUITS = {
  ember: { glyph: '▲', name: 'Ember', color: '#ff7a3c', deep: '#7a2408' },
  tide:  { glyph: '●', name: 'Tide',  color: '#3cc8e8', deep: '#0a4a63' },
  thorn: { glyph: '◆', name: 'Thorn', color: '#7ee06a', deep: '#235c14' },
  star:  { glyph: '★', name: 'Star',  color: '#ffd94d', deep: '#7a5a08' },
};

// cost: energy · dmg: damage to the foe · shield: block gained
// draw: cards drawn · heal: life restored · text: printed rules
export const CARD_POOL = [
  { id: 'spark',      name: 'Spark Jab',      suit: 'ember', cost: 1, dmg: 4,  text: 'Deal 4 damage.' },
  { id: 'cinder',     name: 'Cinder Arc',     suit: 'ember', cost: 1, dmg: 3,  draw: 1, text: 'Deal 3. Draw 1.' },
  { id: 'flame-lash', name: 'Flame Lash',     suit: 'ember', cost: 2, dmg: 7,  text: 'Deal 7 damage.' },
  { id: 'pyre',       name: 'Pyre Herald',    suit: 'ember', cost: 3, dmg: 11, text: 'Deal 11 damage.' },
  { id: 'ember-ward', name: 'Ember Ward',     suit: 'ember', cost: 1, dmg: 2,  shield: 4, text: 'Deal 2. Gain 4 shield.' },
  { id: 'riptide',    name: 'Riptide',        suit: 'tide',  cost: 1, dmg: 3,  draw: 1, text: 'Deal 3. Draw 1.' },
  { id: 'deep-breath',name: 'Deep Breath',    suit: 'tide',  cost: 1, heal: 5, draw: 1, text: 'Heal 5. Draw 1.' },
  { id: 'undertow',   name: 'Undertow',       suit: 'tide',  cost: 2, dmg: 5,  draw: 2, text: 'Deal 5. Draw 2.' },
  { id: 'moonwell',   name: 'Moonwell',       suit: 'tide',  cost: 2, heal: 9, text: 'Heal 9.' },
  { id: 'briar',      name: 'Briar Screen',   suit: 'thorn', cost: 1, shield: 7, text: 'Gain 7 shield.' },
  { id: 'thorn-lash', name: 'Thorn Lash',     suit: 'thorn', cost: 1, dmg: 3,  shield: 3, text: 'Deal 3. Gain 3 shield.' },
  { id: 'ironbark',   name: 'Ironbark',       suit: 'thorn', cost: 2, shield: 12, draw: 1, text: 'Gain 12 shield. Draw 1.' },
  { id: 'wildbloom',  name: 'Wildbloom',      suit: 'thorn', cost: 2, shield: 6, heal: 4, text: 'Gain 6 shield. Heal 4.' },
  { id: 'falling-star', name: 'Falling Star', suit: 'star',  cost: 2, dmg: 6,  text: 'Wild. Deal 6, +combo.' },
  { id: 'nova',       name: 'Nova Sigil',     suit: 'star',  cost: 3, dmg: 8,  draw: 1, text: 'Wild. Deal 8, +combo. Draw 1.' },
  { id: 'wish',       name: 'Small Wish',     suit: 'star',  cost: 0, draw: 1, heal: 2, text: 'Wild. Draw 1. Heal 2.' },
];

// The deck both duelists draw from: 24 cards, weighted toward cheap plays.
const RECIPE = [
  ['spark', 3], ['cinder', 2], ['flame-lash', 2], ['pyre', 1], ['ember-ward', 2],
  ['riptide', 2], ['deep-breath', 2], ['undertow', 1], ['moonwell', 1],
  ['briar', 2], ['thorn-lash', 2], ['ironbark', 1], ['wildbloom', 1],
  ['falling-star', 1], ['nova', 1], ['wish', 1],
];

let uid = 0;
export function buildDeck(rng) {
  const byId = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));
  const deck = [];
  for (const [id, n] of RECIPE) {
    for (let i = 0; i < n; i++) deck.push({ ...byId[id], uid: ++uid });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardFaceValue(card) {
  return (card.dmg || 0) + (card.shield || 0) * 0.7 + (card.heal || 0) * 0.8 + (card.draw || 0) * 2;
}
