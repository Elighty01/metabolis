# Metabolis

Medical biochemistry you can walk around in. A free, static website for medical and health students, with real 3D models, simulators, and rooms where students and tutors study and play together.

- **Real in 3D.** The organs come from scans of a human body. Fourteen proteins come from their measured structures. 157 molecules stand at their natural shape. The mitochondrion, the cell, the artery and the membranes were sculpted in Blender. Everything can be turned, zoomed and tapped, and it moves along with the lesson as you scroll.
- **A full course.** Six courses, 23 modules, 66 lessons, 351 questions, 19 pathways, 12 simulators and 14 patients. Every module ends with a quiz and has a one-page summary.
- **Together.** Open a room, share the code, and look at one model together, point at it, vote and chat. Six games work alone or with others: Glucose Keeper, Enzyme Run, Grand Rounds, Ward Round, Acid-Base Duel and Find It First.
- **It sticks.** Missed questions, enzymes and molecules come back as review cards just before they would be forgotten. There are points, ranks, streaks, badges, a daily five and a certificate for each course.
- **For every phone.** Mobile first, light and dark, larger text, read aloud, a lighter 3D setting, and a mode with pictures instead of 3D. It can be installed, and the Me page can keep the whole course on the device (about 17 MB).
- **No server, no sign-up.** Progress stays in the learner's browser.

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

The first visit loads about 3.5 MB. Other models load when a lesson needs them.

## How rooms work

| Where the site runs | How people are connected |
|---|---|
| Your own web address, such as GitHub Pages | Directly between browsers (WebRTC). Public Nostr relays introduce them to each other and see only scrambled messages. Nothing is stored. |
| Inside Claude, as a shared page | Through Claude's own live rooms, for signed-in people the page was shared with. The AI tutor and the class question board work here too. |
| Neither is possible | Between tabs of the same browser |

Some school and mobile networks block direct connections between browsers. Then a room stays empty, and another network, such as a phone hotspot, usually helps. To use your own relays, list them in `RELAYS` in `js/config.js`.

Whoever opens the room leads it. If they leave, the next person takes over with nothing lost. A leader can hand the room to someone else from the list of people.

## Change the course

Lessons are plain Markdown in `content/<module>/<number>.md`, with a few lines that start with `%%` for the 3D stage, questions and boxes. `docs/WRITING.md` explains all of them, with every model and every view that a lesson can call.

```
node tools/index.mjs       after editing lessons or questions
node tools/files.mjs       after adding files, for offline use
node tools/validate.mjs    checks everything (the workflow runs it too)
```

The name, the points and the ranks are in `js/config.js`.

## What is where

| Folder | What it holds |
|---|---|
| `content/` | lessons, quizzes, pathways, patients |
| `js/three/` | the 3D stage and its scenes |
| `js/views/` | the pages |
| `js/games/` | the games. `body-model.js` is the body behind Glucose Keeper |
| `js/net/room.js` | rooms |
| `assets/` | models, pictures, molecule coordinates |
| `studio/` | the Blender and Python scripts that made the models and pictures |
| `tools/` | server and checks |

## Credits

See `THIRD_PARTY.md`. If you reuse the organ models, keep the credit to HuBMAP that it asks for. Add a `LICENSE` file with your own choice of licence for the lessons and the code.
