# Writing lessons

A lesson is one Markdown file: `content/<module>/<number>.md`. Titles, summaries and the order of lessons are in `content/index.json`. After any change run `npm run check`.

```
---
stage: enzyme
---
An opening that shows a person or a puzzle, in two or three sentences.

%% plain
The whole idea in everyday words, with one comparison.
%% end

%% cue cleft

## A heading

Text with **bold**, lists, tables, {{allosteric}} words and [[glucose]] or [[atp|the ATP molecule]].

%% key
- What to take away.
%% end
```

- `stage:` names the 3D scene the lesson lives in. An argument follows a colon: `stage: path:glycolysis`, `stage: mols:glucose,galactose`, `stage: organ:liver`.
- `[[glucose]]` makes a tappable molecule. The names are the `id` values in `assets/data/molecules.json`.
- `{{allosteric}}` or `{{the shown words|allosteric}}` makes a word that explains itself when tapped. The meanings are in `content/words.json`. Mark a word once, where it first appears.
- Formulas are set by themselves: write `CO2`, `HCO3-`, `NAD+`, `Ca2+`, `10^23`.

Every lesson has these six parts, and `npm run check` asks for them: plain words, at least one figure, a worked example, a true story with its source, key points, and a question.

## Figures

`%% figure <kind> | Caption` draws an illustration from a few lines of text. A word that starts with `@` is a picture: `@liver`, `@glucose`, or two together `@pill+bacterium`. It opens the 3D model when tapped.

```
%% figure flow | From blood to brain.
@glucose Glucose | free to leave
-> Hexokinase | ATP in, ADP out
@g6p Glucose 6-phosphate | locked in
%% end
```

| Kind | What it draws | Lines |
|---|---|---|
| `flow` | things and arrows from top to bottom | `@pic Name \| remark`; arrows `->` plain, `=>` one-way step, `<->` both ways, `-x` blocked, each with `Label \| remark`; `# Place` for what follows; `\|\| Wall \| remark` |
| `cycle` | the same in a ring, two to six things | as in `flow`, with an arrow after each thing, and `center: text` |
| `compare` | two to four columns | `@pic Title \| remark`, then `- fact` lines |
| `strip` | a story in numbered pictures | `@pic Title \| sentence` |
| `scale` | a ruler | `0 14 pH` (from, to, unit), `7.4 Blood \| remark`, `zone 7.35 7.45 Normal`, `log` |
| `bars` | bars to compare amounts | `unit: g`, `Label = 12 \| remark` |
| `plot` | a graph | `x: Label 0 14`, `y: Label 0 100`, `line blue Name: 0,0 5,40`, `dash red Name: ...`, `mark 3.6,50 P50`, `band x 4 5 Tissues` |
| `balance` | a pair of scales | `left: @pic Name \| remark`, `right: ...`, `tilt: left`, `right` or `level` |
| `tree` | a decision tree | a question, and its answers indented by two spaces: `Yes: next question` |

(In a real lesson write `|`, not `\|`.)

The pictures are photographs of the course's own 3D models. Any molecule id works. The other names are in `studio/sprites.txt`, from `brain` and `glomerulus` to `battery` and `cassava`. After using a molecule for the first time, run `python3 studio/sprites.py` to take its picture (see `studio/README.md`), then `npm run check`.

## Worked examples

```
%% example | How much alcohol is left at eight in the morning?
The problem, in two or three sentences.
> The first step. It appears when the learner taps.
> The second step.
> The answer, and what it means.
%% end
```

## True stories

```
%% case | The generator in the next room
What happened, with the place and the year.
> A heading | What came next. It opens on a tap.
> Another heading | What it teaches.
source: Niger J Med 2011 | https://pubmed.ncbi.nlm.nih.gov/21970214/
%% end
```

Only write what the source says. Do not name a patient unless the source does. Leave out doses that could hurt somebody.

## Boxes

`%% clinic | Title`, `%% trap`, `%% memory` and `%% key` open a box, and `%% end` closes it. The boxes `key`, `memory` and `trap` also build the one-page summary of the module.

## Moving the 3D stage

`%% cue <name>` moves the stage when that line scrolls into view.

| Cue | What happens |
|---|---|
| a view of the current scene, such as `cleft` | the camera, colours and labels change (all views are listed below) |
| `scene:hb` | switches to another scene for the paragraphs that follow. To start at one of its views, write a second line, `%% cue t`. Go back to the lesson's own scene in the same way |
| `mol:glucose,galactose` | shows molecules side by side |
| `organ:liver` | shows one organ in detail |
| `flow:fed` | sends molecules through the body: fed, fast, starve, dka, insulin, cori, alanine, ketones, glycogen, chylo, ldl, hdl, bile, urea, ammonia, urate, bilirubin, iron, calcium, bicarb, oxygen, co2, ors, stress, epo |
| `focus:liver,brain` | lights up parts of the body: brain, lungs, heart, liver, gallbladder, stomach, pancreas, spleen, kidneys, adrenals, bladder, smallbowel, colon, vessels, muscle, fat, bone, skin, thyroid, parathyroid, thymus, oesophagus, nerves, diaphragm |
| `step:3` | in a `path:` scene, walks to that step. `step:0` is the map |

### Scenes and their views

| Scene | Shows | Views |
|---|---|---|
| `alveolus` | An air sac of the lung | `whole`, `gas`, `surfactant` |
| `artery` | An artery | `healthy`, `streak`, `plaque`, `rupture` |
| `atps` | ATP synthase | `whole`, `rotor`, `head`, `spin`, `stop` |
| `beta` | Beta-oxidation | `chain`, `clip`, `odd` |
| `blood` | Red cells | `flow`, `polymer`, `sickle`, `block` |
| `body` | The body with its organs | `flow:...` and `focus:...` |
| `bone` | Bones of the leg | `whole`, `joint`, `marrow`, `inside`, `femur`, `rickets` |
| `cell` | Liver cell | `whole`, `nucleus`, `rer`, `golgi`, `mitochondria`, `lysosomes`, `glycogen`, `lipid`, `ser`, `peroxisomes` |
| `chain` | Electron chain | `overview`, `c1`, `c2`, `c3`, `c4`, `gradient`, `cyanide`, `uncoupler`, `oligomycin` |
| `collagen` | Collagen | `triple`, `glycine`, `fibre`, `amyloid` |
| `dhfr` | Dihydrofolate reductase | `whole` |
| `dna` | DNA | `helix`, `pairs`, `nucleosome`, `fork`, `lagging`, `transcribe`, `damage`, `repair`, `cas9`, `unwind`, `cut`, `telomere`, `pcr` |
| `enzyme` | An enzyme | `surface`, `cleft`, `fit`, `competitive`, `allosteric` |
| `fatdrop` | Digesting fat | `droplet`, `bile`, `lipase`, `micelle` |
| `fold` | Protein folding | `string`, `helix`, `fold`, `groel` |
| `glycogen` | Glycogen | `grow`, `branch`, `break`, `debranch` |
| `gpcr` | Hormone receptor | `whole`, `receptor`, `gprotein`, `camp` |
| `gutcell` | A cell of the gut lining | `whole`, `door`, `exit` |
| `hb` | Haemoglobin | `overview`, `haem`, `t`, `r`, `bpg`, `co` |
| `igg` | Antibody | `whole`, `sugar` |
| `insulin` | Insulin | `chains` |
| `islet` | An islet in the pancreas | `whole`, `insulin`, `glucagon`, `gone`, `acini` |
| `kinase` | A protein kinase | `whole`, `pocket`, `inhibitor` |
| `ldl` | LDL | `layers`, `apob`, `sizes` |
| `lobule` | A liver lobule | `whole`, `blood`, `bile`, `zones`, `inside` |
| `membrane` | Membrane | `bilayer`, `chol`, `glut`, `nak`, `ir`, `channel` |
| `mito` | Mitochondrion | `whole`, `cristae`, `matrix`, `shuttle` |
| `nephron` | A filter unit of the kidney | `whole`, `filter`, `proximal`, `loop`, `distal`, `collect` |
| `nerve` | A nerve fibre | `whole`, `jump`, `bare` |
| `organ:<name>` | One organ | `heart`: `inside`, `vessels`. `liver`: `inside`, `portal`, `bile`. `lungs`: `airway`. `brain`: `inside`. `kidneys`: `near`. `pancreas`: `duct`. `smallbowel`: `vessels`. Without views: `stomach`, `spleen`, `colon`, `gallbladder`, `adrenals`, `thyroid`, `parathyroid`, `skin` |
| `pdc` | Pyruvate dehydrogenase core | `whole` |
| `rhodopsin` | Rhodopsin | `flip` |
| `ribosome` | Ribosome | `whole`, `small`, `large`, `translate`, `antibiotic` |
| `sarcomere` | The motor of a muscle | `whole`, `rest`, `contract`, `rigor` |
| `synapse` | Where two nerves meet | `whole`, `release`, `reuptake`, `blocked` |
| `villus` | A finger of the gut wall | `whole`, `inside`, `sugar`, `fat` |
| `water` | Water, acids, buffers | `overview`, `hbond`, `acid`, `buffer` |

`path:<id>` works with every pathway: `glycolysis`, `tca`, `gluconeogenesis`, `glycogenesis`, `glycogenolysis`, `ppp`, `fructose`, `galactose`, `betaox`, `ketogenesis`, `fasynth`, `cholesterol`, `urea`, `phe`, `catechol`, `methionine`, `purine`, `haem`, `bilirubin`.

## Simulators and pathway strips

`%% widget oxygen` puts a simulator into the text: `abg`, `atpcount`, `bicarb`, `buffer`, `etc`, `gel`, `kinetics`, `liver`, `meal`, `ogtt`, `oxygen`, `titration`. `%% pathway glycolysis` puts in a list of the steps that moves the 3D track.

## Questions

```
%% question gly2-pfk | choice
Which enzyme sets the pace of glycolysis?
- Hexokinase
+ Phosphofructokinase-1
- Pyruvate kinase
? AMP switches it on, and ATP and citrate switch it off.
%% end
```

Each question needs its own id. The explanation starts with `? ` and comes last.

| Type | How the answers are written |
|---|---|
| `choice` | `- wrong`, `+ right`, exactly one right |
| `multi` | `- wrong`, `+ right`, one or more right |
| `number` | `= 7.4`, and on the next line `~ 0.05` for how far off is still right |
| `order` | `1 first`, `2 second`, and so on |
| `match` | `left side = right side` |
| `spot` | `@ liver` or `@ c4,cytc`: the learner taps that part of the 3D model |

Questions for the module quiz go into `content/<module>/quiz.md` in the same form. The quiz takes five from there and five from the lessons.

## Pathways

`content/pathways.json` holds one line per step:

```
["substrate", "Enzyme", "product", {"in": "ATP", "out": "ADP", "irr": 1, "key": 2, "up": "...", "down": "...", "dis": "...", "note": "..."}]
```

`irr` marks a one-way step and `key: 2` the pace-setting one. Substrates and products are molecule ids, or plain names for molecules without a model. The same table feeds the 3D track, the review cards, Pathway Builder, the summaries and part of the Live Quiz. After a change here, `content/enzymes.json` needs the same steps: `does` says what each enzyme does, as the end of a sentence that begins with its name, `clue` says what has to happen at each step without naming the enzyme, and `tracks` puts the pathways together into rounds of 7 to 12 steps. For a pathway with `"shape": "ring"`, `ring` lists the members in order, `out` places the molecules beside it, and `join` names the member that enters a step as its second substrate (ornithine in the urea cycle).

## Patients

`content/cases.json` holds the patients of Ward Round. Each test is `[name, cost, result, 1 if it is a key test]`. The first diagnosis is the right one. `book` holds one line for each diagnosis, in the same order: how the disease shows itself, so that a beginner can compare it with the results. `lesson` is the lesson to read afterwards. `"nogame": 1` keeps a patient out of the game.

## The body explorer

`content/body.json` holds what the learner reads after tapping a part of the body. `assets/data/body-parts.json` lists the parts.

## Writing style

Short sentences and plain words. British spelling. Start with a person or a puzzle. Say what happens, then why it matters at the bedside. Explain a term the first time it appears. One comparison is enough for one idea. Count things out: a number the learner can check stays in the head.
