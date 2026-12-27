// The games, in the order they are shown. line: the tile. goal: what the player has to do, in one sentence. levels: name and one remark each;
// they give up to 600, 800 and 1000 points. more: other settings, loaded with the game.
export const GAMES = [
  { id: 'glucose', title: 'Glucose Keeper', img: 'g_home', line: 'Keep the blood sugar in the green all day', goal: 'Keep the blood sugar in the green, from breakfast until the next morning.', load: () => import('./glucose.js'), lesson: ['#l-fedfast-1', 'The lesson: fed and fasting'],
    levels: [['Healthy student', 'Insulin and glucagon both work'], ['Type 2 diabetes', 'Insulin works slowly and only half as well'], ['Type 1 diabetes', 'No insulin of your own. You inject and plan ahead']] },
  { id: 'gene', title: 'Copy the Gene', img: 'g_gene', line: 'Pair the letters, and see what your mistakes do', goal: 'Copy a real gene into RNA, letter by letter, fast and without a mistake.', load: () => import('./gene.js'), lesson: ['#l-expression-1', 'The lesson: transcription'],
    levels: [['With help', 'Each button says what it pairs with'], ['From memory', 'No help'], ['It does not wait', 'Miss a letter and the reading frame shifts']] },
  { id: 'run', title: 'Pathway Builder', img: 'g_path', line: 'Put the right enzyme at every step', goal: 'One molecule must become the next. Pick the enzyme that can do it.', load: () => import('./run.js'), lesson: ['#path', 'Walk the pathways in 3D'],
    levels: [['With clues', 'You are told what has to happen'], ['Names only', 'Work it out from the names'], ['Expert', 'Four names and little time']] },
  { id: 'hunt', title: 'Find It First', img: 'g_hunt', line: 'Read the riddle, tap the part in 3D', goal: 'Each riddle describes one part of the 3D model. Turn the model and tap it.', load: () => import('./hunt.js'), lesson: ['#body', 'Explore the body'],
    levels: [['The body', 'Organs only, with hints'], ['Body and cell', 'Organs, cells and tissues'], ['Everything', 'Down to proteins and molecules']] },
  { id: 'acid', title: 'Acid or Base?', img: 'g_acid', line: 'Two taps to name what is wrong with the blood', goal: 'Ten patients. Is the blood too acid or too alkaline, and who is to blame: the lungs or the metabolism?', load: () => import('./acid.js'), lesson: ['#l-water-3', 'The lesson: blood gases'],
    levels: [['Clear cases', 'Only one side of the balance is wrong'], ['The body fights back', 'Both sides are wrong, but only one is to blame'], ['Emergency room', 'Numbers only, and some patients are healthy']] },
  { id: 'ward', title: 'Ward Round', img: 'g_ward', line: 'Find the disease with as few tests as you can', goal: 'Three sick people. Order only the tests you need, then name the disease.', load: () => import('./ward.js'), lesson: ['#play', 'All games'],
    levels: [['Student', 'Three diseases, and a book that describes them'], ['Doctor', 'Five diseases, with the book'], ['Specialist', 'Five names, no book, and tests cost more']] },
  { id: 'rounds', title: 'Live Quiz', img: 'g_quiz', line: 'The same question for everyone, right and fast wins', goal: 'Ten questions. A right answer gives points, and a quick one gives more.', load: () => import('./rounds.js'), lesson: ['#review', 'Review your cards'],
    levels: [['Calm', '40 seconds for each question'], ['Normal', '25 seconds'], ['Fast', '15 seconds']] },
];
export const game = (id) => GAMES.find((g) => g.id === id);
