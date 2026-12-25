// Change the name, the links and the numbers here.
export const SITE = {
  name: 'Metabolis',
  tagline: 'Medical biochemistry you can walk around in',
  repo: 'https://github.com/Elighty01/metabolis', // used for the "ask a question" links and the credits. Leave empty for none
};
export const XP = { lesson: 40, question: 5, quizPass: 60, quizPerfect: 40, card: 2, game: 25, win: 25, lab: 5 };
export const RANKS = [
  [0, 'Atom'], [150, 'Molecule'], [450, 'Enzyme'], [1000, 'Pathway'], [1900, 'Organelle'], [3200, 'Cell'], [5000, 'Tissue'], [7500, 'Organ'], [11000, 'Whole human'],
];
// Public matchmaking relays used only when the site runs outside Claude (for example on GitHub Pages).
// Leave empty to use the library's own list.
export const RELAYS = [];
export const APP_ID = 'metabolis-biochem-v1';
