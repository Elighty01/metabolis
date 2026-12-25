# Writing lessons

A lesson is one Markdown file: `content/<module>/<number>.md`. Titles, summaries and the order of lessons are in `content/index.json`. After any change run `npm run check`.

```
---
stage: enzyme
---
An opening paragraph that says why this matters.

%% cue cleft

## A heading

Text with **bold**, lists, tables and [[glucose]] or [[atp|the ATP molecule]].

%% key
- What to take away.
%% end
```

- `stage:` names the 3D scene the lesson lives in. An argument follows a colon: `stage: path:glycolysis`, `stage: mols:glucose,galactose`, `stage: organ:liver`.
- `[[glucose]]` makes a tappable molecule. The names are the `id` values in `assets/data/molecules.json`.
- Formulas are set by themselves: write `CO2`, `HCO3-`, `NAD+`, `Ca2+`.

## Moving the 3D stage

`%% cue <name>` moves the stage when that line scrolls into view.

| Cue | What happens |
|---|---|
| a view of the current scene, such as `cleft` | the camera, colours and labels change (all views are listed below) |
| `scene:hb` | switches to another scene for the paragraphs that follow |
| `mol:glucose,galactose` | shows molecules side by side |
| `organ:liver` | shows one organ in detail: brain, heart, kidneys, liver, lungs, pancreas |
| `flow:fed` | sends fuels through the body: bicarb, cori, alanine, ketones, fed, fast, starve, dka, iron, insulin |
| `focus:liver,brain` | lights up organs: brain, lungs, heart, liver, pancreas, spleen, kidneys, smallbowel, colon, vessels, muscle, fat, bone, skin |
| `step:3` | in a `path:` scene, walks to that step. `step:0` is the map |

### Scenes and their views

| Scene | Shows | Views |
|---|---|---|
| `artery` | An artery | `healthy`, `streak`, `plaque`, `rupture` |
| `atps` | ATP synthase | `whole`, `rotor`, `head`, `spin`, `stop` |
| `beta` | Beta-oxidation | `chain`, `clip`, `odd` |
| `blood` | Red cells | `flow`, `polymer`, `sickle`, `block` |
| `bone` | Femur and knee | `whole`, `joint`, `marrow` |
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
| `hb` | Haemoglobin | `overview`, `haem`, `t`, `r`, `bpg`, `co` |
| `igg` | Antibody | `whole`, `sugar` |
| `insulin` | Insulin | `chains` |
| `kinase` | A protein kinase | `whole`, `pocket`, `inhibitor` |
| `ldl` | LDL | `layers`, `apob`, `sizes` |
| `membrane` | Membrane | `bilayer`, `chol`, `glut`, `nak`, `ir`, `channel` |
| `mito` | Mitochondrion | `whole`, `cristae`, `matrix`, `shuttle` |
| `pdc` | Pyruvate dehydrogenase core | `whole` |
| `rhodopsin` | Rhodopsin | `flip` |
| `ribosome` | Ribosome | `whole`, `small`, `large`, `translate`, `antibiotic` |
| `water` | Water, acids, buffers | `overview`, `hbond`, `acid`, `buffer` |

`path:<id>` works with every pathway: `glycolysis`, `tca`, `gluconeogenesis`, `glycogenesis`, `glycogenolysis`, `ppp`, `fructose`, `galactose`, `betaox`, `ketogenesis`, `fasynth`, `cholesterol`, `urea`, `phe`, `catechol`, `methionine`, `purine`, `haem`, `bilirubin`.

## Boxes

`%% clinic | Title`, `%% trap`, `%% memory` and `%% key` open a box, and `%% end` closes it. The boxes `key`, `memory` and `trap` also build the one-page summary of the module.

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

`irr` marks a one-way step and `key: 2` the pace-setting one. Substrates and products are molecule ids, or plain names for molecules without a model. The same table feeds the 3D track, the review cards, Enzyme Run, the summaries and part of Grand Rounds. For a pathway with `"shape": "ring"`, `ring` lists the members in order, `out` places the molecules beside it, and `join` names the member that enters a step as its second substrate (ornithine in the urea cycle).

## Patients

`content/cases.json` holds the patients of Ward Round. Each test is `[name, cost, result, 1 if it is a key test]`. The first diagnosis is the right one. The key tests together may cost at most 6.

## Writing style

Short sentences and plain words. British spelling. Say what happens, then why it matters at the bedside. Explain a term the first time it appears.
