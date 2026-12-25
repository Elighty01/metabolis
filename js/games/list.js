// The games, in the order they are shown. `line` is the tile text, `how` the rules, `load` the code.
export const GAMES = [
  { id: 'glucose', title: 'Glucose Keeper', img: 'g_home', players: '1 to 6', line: 'Run a body for 24 hours, one organ each', load: () => import('./glucose.js'),
    how: ['Each player runs an organ: pancreas, liver, muscle or fat.', 'Meals, football, an exam and a night without food push glucose around.', 'Keep it in the green band. The liver only listens if the pancreas sends the right hormone, so talk to each other.'] },
  { id: 'run', title: 'Enzyme Run', img: 'g_run', players: '1 to 8', line: 'Race a molecule down an artery, gate by gate', load: () => import('./run.js'),
    how: ['You are a molecule in a pathway. Three enzymes stand across the vessel.', 'Swipe or tap into the lane of the enzyme that comes next.', 'The right enzyme changes you and throws you forward. The wrong one slows you down.'] },
  { id: 'rounds', title: 'Grand Rounds', img: 'g_quiz', players: '1 to 40', line: 'A live quiz the tutor can lead', load: () => import('./rounds.js'),
    how: ['Everyone sees the same question at the same time.', 'Right and fast scores most. A run of right answers scores more.', 'After each question the answer is explained before the next one starts.'] },
  { id: 'ward', title: 'Ward Round', img: 'g_ward', players: '1 to 6', line: 'Solve a patient with as few tests as you can', load: () => import('./ward.js'),
    how: ['A patient arrives. Each test costs credits, and the team shares one purse.', 'Order only what would change your mind.', 'When you are ready, vote on the diagnosis. Credits left over are points.'] },
  { id: 'acid', title: 'Acid-Base Duel', img: 'g_acid', players: '1 to 8', line: 'Two teams pull on one blood gas', load: () => import('./acid.js'),
    how: ['Read the blood gas and name the disorder.', 'Each right answer pulls the pH to your side. Each wrong one lets the other side pull.', 'Drag it past the line, or lead when the time is up.'] },
  { id: 'hunt', title: 'Find It First', img: 'cholesterol', players: '1 to 8', line: 'Everyone gets the same 3D model. Tap the right part', load: () => import('./hunt.js'),
    how: ['A clue appears beside a 3D model.', 'Turn the model and tap the part the clue describes.', 'Three points for the first right tap, two for the second, one for everyone after.'] },
];
export const game = (id) => GAMES.find((g) => g.id === id);
