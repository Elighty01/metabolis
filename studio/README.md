# Studio

The scripts that made the 3D models, the molecules and the pictures. You do not need them to run or edit the course.

They need Python 3.13 with Blender as a module (`pip install bpy`), and `rdkit scikit-image scipy biopython mmtf-python trimesh fast-simplification`. For packing, run `npm install` in this folder. Run the Python scripts from the folder above this one, for example `python studio/build.py`.

Put the sources here first:

- `studio/raw/hra/` the organ files named `VH_M_*.glb` (version 1.2) from the HuBMAP Human Reference Atlas 3D library
- `studio/raw/pdb/` the structures listed in `THIRD_PARTY.md`, as gzipped PDB or mmCIF files

| Script | Makes |
|---|---|
| `mols.py`, `build.py` | 157 molecules with 3D and flat coordinates, functional groups and descriptions |
| `organs.py`, `body.py` | clean, coloured organs and the whole body |
| `proteins.py`, `proteins_build.py` | ribbons and surfaces from measured structures, and the haemoglobin and folding motions |
| `cells.py`, `cells2.py` | the sculpted models: cell, mitochondrion, artery, LDL, blood cells, membrane proteins |
| `pack.mjs`, `all.sh` | simplifies and compresses the models |
| `stage.py`, `covers.py` | lights, camera and the cover pictures, rendered with Cycles |

`node tools/models.mjs` turns packed `.glb` files into the `.json` files in `assets/models/`, and back.
