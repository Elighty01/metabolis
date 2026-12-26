# Studio

The scripts that made the 3D models, the molecules and the pictures. You do not need them to run or edit the course.

They need Python 3.13 with `rdkit scikit-image scipy biopython mmtf-python trimesh fast-simplification embreex imageio opencv-python playwright`, and Blender as a module (`pip install bpy`) for the sculpted models and the older covers. For packing, run `npm install` in this folder.

Put the sources here first:

- `studio/raw/BodyParts3D_data/` the folder of that name from [the BodyParts3D repository](https://github.com/Kevin-Mattheus-Moerman/BodyParts3D), with its `stl` folder and `parts_list_e.txt`
- `studio/raw/pdb/` the structures listed in `THIRD_PARTY.md`, as gzipped PDB or mmCIF files

## The body and the tissues

Run these inside `studio/body`, in this order. `layers.py` takes the longest.

| Script | Makes |
|---|---|
| `load.py` | welds and lightens the thousand parts, into `parts.npz` |
| `groups.py` | sorts the parts into layers and groups (used by the others) |
| `vox.py`, `skin.py` | solid voxels, and one clean outer skin |
| `extra.py` | what the atlas lacks: limb vessels, nerves, spinal cord, portal vein, bile and lymph ducts, thyroid, fat |
| `layers.py` | the seven layers, with soft shadows and muscle fibres, into `out/` |
| `tissues.py` | nephron, villus, gut cell, liver lobule, islet, alveolus, synapse, nerve and sarcomere, sculpted with `tk.py` |

Then, inside `studio`: `node layers.mjs` and `node tissues.mjs` write the compressed models into `assets/`.

## Molecules, proteins and cells

Run these from the main folder, for example `python studio/build.py`.

| Script | Makes |
|---|---|
| `mols.py`, `build.py` | 186 molecules with 3D and flat coordinates, functional groups and descriptions |
| `proteins.py`, `proteins_build.py` | ribbons and surfaces from measured structures, and the haemoglobin and folding motions |
| `cells.py`, `cells2.py` | the sculpted models: cell, mitochondrion, artery, LDL, blood cells, membrane proteins |
| `pack.mjs`, `all.sh` | simplifies and compresses them |

`node tools/models.mjs` turns packed `.glb` files into the `.json` files in `assets/models/`, and back.

## Pictures

These two photograph the finished 3D scenes in Chrome. Start `node tools/serve.mjs 8090` first and run them from the main folder.

| Script | Makes |
|---|---|
| `sprites.py`, `sprites.txt` | the small round pictures in the illustrations. It draws only those that are missing, also for molecules that a lesson uses for the first time |
| `pictures.py` | covers for modules and games |
| `stage.py`, `covers.py` | the older covers, rendered with Cycles in Blender |
