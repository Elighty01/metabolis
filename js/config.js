// Change the name, the links and the numbers here.
export const SITE = {
  name: 'Metabolis',
  tagline: 'Medical biochemistry you can walk around in',
  repo: 'https://github.com/Elighty01/metabolis', // used for the "ask a question" links and the credits. Leave empty for none
  home: 'https://elighty01.github.io/metabolis/', // where the public site lives. A challenge sent from inside Claude leads there
  rooms: 'bodybase-rooms.onrender.com', // the class server for calls, the one that Bodybase uses too. Empty: calls go straight from phone to phone only
};
export const XP = { lesson: 40, question: 5, quizPass: 60, quizPerfect: 40, card: 2, game: 25, win: 25, lab: 5 };
export const RANKS = [
  [0, 'Atom'], [150, 'Molecule'], [450, 'Enzyme'], [1000, 'Pathway'], [1900, 'Organelle'], [3200, 'Cell'], [5000, 'Tissue'], [7500, 'Organ'], [11000, 'Whole human'],
];
// Public Nostr relays that carry the rooms when the site runs outside Claude, for example on GitHub Pages. Volunteers run them, so
// they come and go: `node tools/relays.mjs` shows which ones answer. Everyone needs the same list, in the same order.
export const RELAYS = [
  'wss://relay.primal.net', 'wss://nos.lol', 'wss://relay.snort.social', 'wss://nostr.mom', 'wss://offchain.pub', 'wss://nostr.data.haus',
  'wss://relay.ditto.pub', 'wss://nostr.sathoarder.com', 'wss://relay.mostro.network', 'wss://bucket.coracle.social', 'wss://nostr.bitcoiner.social', 'wss://yabu.me',
];
// The relays that also keep notes. They hold the leaderboards. Those that still had a note after a day and answered quickly come first.
export const KEEPERS = [
  'wss://relay.ditto.pub', 'wss://relay.primal.net', 'wss://relay.mostro.network', 'wss://nostr.bitcoiner.social', 'wss://soloco.nl',
  'wss://relay.nostr.net', 'wss://nostr.data.haus', 'wss://nos.lol', 'wss://nostr.mom',
];
export const APP_ID = 'metabolis-biochem-v1';
