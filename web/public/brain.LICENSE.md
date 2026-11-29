# License of brain.glb

`brain.glb` is adapted from **Brain for Blender** by Anderson Winkler.

- Original work: https://brainder.org/brain-for-blender
- License: [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) (CC BY-SA 3.0)

`brain.glb` is distributed under the same license, CC BY-SA 3.0. The MIT license of this repository covers the code, not this model.

## Changes made

- Took the pial surface of each hemisphere and labelled it with the Desikan-Killiany regions from the same release.
- Merged the regions into lobes: frontal, parietal, temporal, occipital, cingulate, insula, and the medial wall.
- Added the hippocampus, cerebellar cortex and brain stem from the subcortical set, smoothed.
- Reduced the face count to about 136,000 triangles, recentred, scaled from millimetres to 0.01 units.
- Exported as glTF binary and compressed with meshopt.

## Rebuild

1. Download and extract into one folder, from `https://s3.us-east-2.amazonaws.com/brainder/software/brain4blender/smallfiles/`:
   `pial_Full_obj.tar.bz2`, `pial_DK_obj.tar.bz2`, `subcortical_obj.tar.bz2`
2. Build with Blender 5.3:
   `blender --background --python scripts/build_brain.py -- <source folder> brain_raw.glb`
3. Compress:
   `npx @gltf-transform/cli@4 meshopt brain_raw.glb web/public/brain.glb --level medium`

## Mesh names

`frontal_L`, `frontal_R`, `parietal_L`, `parietal_R`, `temporal_L`, `temporal_R`, `occipital_L`, `occipital_R`,
`cingulate_L`, `cingulate_R`, `insula_L`, `insula_R`, `medial_L`, `medial_R`,
`hippocampus_L`, `hippocampus_R`, `cerebellum_L`, `cerebellum_R`, `brainstem`.

Axes in the file: +Y is up, -Z is the front of the brain, +X is the right hemisphere. One unit is 100 mm.
