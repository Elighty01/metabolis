# Metabolis

Medical biochemistry you can walk around in. A free, static website for medical and health students, with real 3D models, simulators, and rooms where students and tutors study and play together.

- **Real in 3D.** The body comes from the scans of one real man, with what was missing added by hand: skin, muscles, bones, organs, vessels and nerves, about a thousand parts that can be peeled off, sliced and tapped. Nine tissues show the scale between an organ and a molecule, among them a kidney filter, a gut villus, a liver lobule and a synapse. Fourteen proteins come from their measured structures. 186 molecules stand at their natural shape. Everything can be turned and zoomed, and it moves along with the lesson as you scroll.
- **A full course.** Six courses, 23 modules, 66 lessons, 351 questions, 19 pathways, 12 simulators and 14 patients. Every module ends with a quiz and has a one-page summary.
- **Easy to follow.** Every lesson opens with the idea in plain words, and has illustrations, a worked example that is solved step by step, and a true story with a link to its source. 73 hard words explain themselves when tapped.
- **Together.** Open a room, share the code, and look at one model together, point at it, vote and chat. 
- **Seven games that teach.** Glucose Keeper, Copy the Gene, Pathway Builder, Find It First, Acid or Base?, Ward Round and Live Quiz. The first round of each shows how it works, every answer is explained, and each gives up to 1000 points. They work alone or in a room, which keeps the score. One round a day is the same for everybody.
- **Leaderboards.** This week, all time, today, and one for each game. A class or a group of friends can have its own board, seen only by people with its code. Nobody is on a board before they agree.
- **It sticks.** Missed questions, enzymes and molecules come back as review cards just before they would be forgotten. There are points, ranks, streaks, badges, a daily five and a certificate for each course.
- **For every phone.** Mobile first, light and dark, larger text, read aloud, a lighter 3D setting, and a mode with pictures instead of 3D. It can be installed, and the Me page can keep the whole course on the device (21 MB, or 14 MB of mobile data).
- **No server, no sign-up.** Progress stays in the learner's browser. Only the name, the cell and the points of people who join a leaderboard leave it.

It is for learning. It does not diagnose or treat anyone.

## Run it on your computer

```
node tools/serve.mjs 8080          open http://localhost:8080
```

There is nothing to build or install. Open it through a server, not as a file, because browsers do not load modules from `file://`.

## Publish it on GitHub Pages

1. Once only: in the repository open **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
2. Open the **Actions** tab. The workflow *Check and publish* runs on every push to `main`. If its first run failed because Pages was not switched on yet, open it and choose **Re-run all jobs**.
3. When it turns green, the site is at `https://elighty01.github.io/metabolis/`.

There is no build step, so the plain option also works: **Settings > Pages > Deploy from a branch > main, folder / (root)**. The workflow adds one thing: it checks every lesson, question and pathway first, and publishes nothing if it finds a mistake.

The front page loads about 2 MB of data, a lesson often less than one. Models load when a lesson needs them.

## How rooms work

| Where the site runs | How people are connected |
|---|---|
| Your own web address, such as GitHub Pages | Straight from browser to browser (WebRTC) where the network allows it. Where it does not, which is common on mobile data, through public Nostr relays. The relays see only scrambled messages, of a kind they do not keep. |
| Inside Claude, as a shared page | Through Claude's own live rooms, for signed-in people the page was shared with. The AI tutor and the class question board work here too. |
| Neither is possible | Between tabs of the same browser |

The relays are listed in `RELAYS` in `js/config.js`. Volunteers run them, and they come and go. The list has twelve, and a room needs only one. Playing this way uses less than half a megabyte a minute. If rooms stop connecting one day, run `node tools/relays.mjs` to see which ones still answer, and replace the others.

Whoever opens the room leads it. If they leave, the next person takes over with nothing lost. If their phone sleeps or loses its signal, someone stands in after about ten seconds and hands the lead back when they return. A leader can also hand the room to someone else from the list of people.

## How the leaderboards work

There is no server that could keep them, so each player's own browser keeps one small signed note on several public Nostr relays: name, cell, best points in each game, points for studying. A new note replaces the old one, and it expires a hundred days after the last visit. Inside Claude the notes are kept in the shared database of the page instead, where people can only write their own.

- **Everyone** has a fixed name, so its notes are public. Names that are abusive, or that look like a phone number or an address, are shown as "Player".
- **The board of a class** is scrambled with a key made from its code. Only people with the code can read it.
- **It is for fun, not for marks.** Games run on the player's own device, and a determined cheat can send any number up to the highest possible.
- The board shows the 300 newest players. The relays are listed in `KEEPERS` in `js/config.js`. `node tools/relays.mjs` shows which of them still keep notes.

To change how points are counted, see `js/lib/scores.js`. The week starts on Monday, by world time.

## Change the course

Lessons are plain Markdown in `content/<module>/<number>.md`, with a few lines that start with `%%` for the 3D stage, questions and boxes. `docs/WRITING.md` explains all of them, with every model and every view that a lesson can call.

```
npm run check              after any change: runs the next three. The workflow does it too
node tools/index.mjs       reads titles and questions from the lessons
node tools/files.mjs       lists all files, so that returning visitors get what is new
node tools/validate.mjs    looks for mistakes
node tools/relays.mjs      shows which relays for rooms and leaderboards still answer
```

The name, the points and the ranks are in `js/config.js`.

## What is where

| Folder | What it holds |
|---|---|
| `content/` | lessons, quizzes, pathways, patients, the meanings of hard words |
| `js/three/` | the 3D stage and its scenes |
| `js/views/` | the pages |
| `js/games/` | the games. `shell.js` is the frame around all of them, `list.js` their names and levels, `sugar.js` the blood behind Glucose Keeper |
| `js/net/` | rooms and leaderboards. `room.js` is what a room does, `board.js` is how people are connected outside Claude, `scores.js` keeps the leaderboards |
| `assets/` | models, pictures, molecule coordinates |
| `studio/` | the scripts that made the models and pictures |
| `tools/` | server and checks |

## Credits

See `THIRD_PARTY.md`. The body is made from BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution-Share Alike 2.1 Japan. If you reuse the body models or pictures of them, keep that credit and the same licence. Add a `LICENSE` file with your own choice of licence for the lessons and the code.
