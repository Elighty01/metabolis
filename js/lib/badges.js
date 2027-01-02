// Badges are worked out from progress, so there is nothing to keep in step.
import { index } from './content.js';
import { store } from './store.js';
const passed = (s) => Object.values(s.quiz).filter((q) => q.best >= 70).length, won = (s) => Object.values(s.games).filter((g) => g.w).length;
export const BADGES = [
  ['first', 'First step', 'Finish a lesson', 'learn', (s) => Object.keys(s.lessons).length >= 1], ['ten', 'Settling in', 'Finish 10 lessons', 'learn', (s) => Object.keys(s.lessons).length >= 10], ['half', 'Halfway', 'Finish 33 lessons', 'map', (s) => Object.keys(s.lessons).length >= 33], ['all', 'Whole course', 'Finish all 66 lessons', 'crown', (s) => Object.keys(s.lessons).length >= index.lessons.length],
  ['quiz', 'Passed', 'Pass a module quiz', 'check', (s) => passed(s) >= 1], ['perfect', 'Clean sheet', 'Score 100% in a quiz', 'star', (s) => Object.values(s.quiz).some((q) => q.best === 100)], ['boards', 'Board certified', 'Pass all 23 quizzes', 'trophy', (s) => passed(s) >= index.modules.length],
  ['s3', 'Warm', 'Study 3 days running', 'flame', (s) => s.streak.best >= 3], ['s7', 'Hot', 'Study 7 days running', 'flame', (s) => s.streak.best >= 7], ['s30', 'Fever', 'Study 30 days running', 'flame', (s) => s.streak.best >= 30],
  ['cards', 'Long-term memory', 'Bring 25 cards past a week', 'review', (s) => Object.values(s.srs).filter((c) => c.iv >= 7).length >= 25], ['sharp', 'Sharp', 'Get 100 questions right', 'bolt', (s) => Object.values(s.q).filter((q) => q.ok).length >= 100],
  ['win', 'First win', 'Win a round in a room, or get two stars alone', 'game', (s) => won(s) >= 1], ['games', 'All-rounder', 'Do that in five different games', 'dice', (s) => won(s) >= 5], ['duel', 'Challenger', 'Beat a friend’s challenge', 'duel', (s) => s.duels >= 1], ['notes', 'In your words', 'Write notes in 5 lessons', 'pen', (s) => Object.keys(s.notes).length >= 5], ['room', 'Not alone', 'Study or play in a room with someone', 'people', (s) => !!s.badges.room], ['host', 'Tutor', 'Lead a room of three or more', 'hand', (s) => !!s.badges.host],
];
/** Marks newly earned badges and returns their names. */
export function newBadges() { const out = []; for (const [id, title, , , test] of BADGES) if ((!store.s.badges[id] || store.s.badges[id] === 'new') && test(store.s)) { store.s.badges[id] = Date.now(); out.push(title); } return out; }
