"""Build web/public/brain.glb from the Brain for Blender meshes.

Source: Brain for Blender by Anderson Winkler, https://brainder.org/brain-for-blender
License of the source and of the output model: CC BY-SA 3.0 Unported.

Download and extract these bundles into one folder (see web/public/brain.LICENSE.md):
  pial_Full_obj.tar.bz2, pial_DK_obj.tar.bz2, subcortical_obj.tar.bz2

Run:
  blender --background --python scripts/build_brain.py -- <source folder> <output.glb>

What it does: takes the watertight pial surface of each hemisphere, labels every
vertex with its Desikan-Killiany region, groups regions into lobes, reduces the
face count, adds the hippocampus, cerebellum and brain stem, and exports glTF.
"""

import os
import sys
from collections import Counter

import bmesh
import bpy
from mathutils import Matrix, Vector, kdtree

LOBES = {
    "frontal": [
        "caudalmiddlefrontal", "frontalpole", "lateralorbitofrontal", "medialorbitofrontal",
        "paracentral", "parsopercularis", "parsorbitalis", "parstriangularis", "precentral",
        "rostralmiddlefrontal", "superiorfrontal",
    ],
    "parietal": ["inferiorparietal", "postcentral", "precuneus", "superiorparietal", "supramarginal"],
    "temporal": [
        "bankssts", "entorhinal", "fusiform", "inferiortemporal", "middletemporal",
        "parahippocampal", "superiortemporal", "temporalpole", "transversetemporal",
    ],
    "occipital": ["cuneus", "lateraloccipital", "lingual", "pericalcarine"],
    "cingulate": ["caudalanteriorcingulate", "isthmuscingulate", "posteriorcingulate", "rostralanteriorcingulate"],
    "insula": ["insula"],
    "medial": ["unknown"],  # the medial wall, which is not cortex
}
LOBE_NAMES = list(LOBES)
REGION_TO_LOBE = {region: lobe for lobe, regions in LOBES.items() for region in regions}

# name -> (source file, target face count)
INNER_PARTS = {
    "hippocampus_L": ("Left-Hippocampus", 1600),
    "hippocampus_R": ("Right-Hippocampus", 1600),
    "cerebellum_L": ("Left-Cerebellum-Cortex", 7000),
    "cerebellum_R": ("Right-Cerebellum-Cortex", 7000),
    "brainstem": ("Brain-Stem", 3000),
}

COLORS = {
    "frontal": (0.85, 0.35, 0.35), "parietal": (0.9, 0.75, 0.3), "temporal": (0.35, 0.7, 0.45),
    "occipital": (0.35, 0.5, 0.9), "cingulate": (0.7, 0.45, 0.85), "insula": (0.9, 0.55, 0.75),
    "medial": (0.6, 0.6, 0.6), "hippocampus": (1.0, 0.85, 0.2), "cerebellum": (0.75, 0.6, 0.5),
    "brainstem": (0.8, 0.75, 0.65),
}

CORTEX_RATIO = 0.2   # keep 20% of the faces of each hemisphere
SCALE = 0.01         # millimetres -> scene units (the brain is about 1.7 units long)
ATTRIBUTION = "Brain for Blender by Anderson Winkler, CC BY-SA 3.0"


def find_dir(root, name):
    for path, dirs, _files in os.walk(root):
        if name in dirs:
            return os.path.join(path, name)
    raise SystemExit(f"build_brain: folder {name} not found under {root}")


def read_obj(path):
    verts, faces = [], []
    with open(path) as handle:
        for line in handle:
            if line.startswith("v "):
                _, x, y, z = line.split()[:4]
                verts.append((float(x), float(y), float(z)))
            elif line.startswith("f "):
                faces.append([int(item.split("/")[0]) - 1 for item in line.split()[1:]])
    return verts, faces


def material(name):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    color = (*COLORS[name], 1.0)
    shader = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = color
    mat.diffuse_color = color
    return mat


def activate(obj):
    for other in bpy.context.selected_objects:
        other.select_set(False)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def decimate(obj, ratio):
    modifier = obj.modifiers.new("decimate", "DECIMATE")
    modifier.ratio = ratio
    activate(obj)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.ops.object.shade_smooth()


def build_hemisphere(full_dir, dk_dir, hemi, tag):
    # Region labels come from the per-region files; their vertices match the full surface exactly.
    points, labels = [], []
    for filename in sorted(os.listdir(dk_dir)):
        if not filename.startswith(hemi + "."):
            continue
        lobe_index = LOBE_NAMES.index(REGION_TO_LOBE[filename.split(".")[3]])
        verts, _ = read_obj(os.path.join(dk_dir, filename))
        points.extend(verts)
        labels.extend([lobe_index] * len(verts))
    tree = kdtree.KDTree(len(points))
    for index, point in enumerate(points):
        tree.insert(point, index)
    tree.balance()

    verts, faces = read_obj(os.path.join(full_dir, f"{hemi}.pial.obj"))
    vertex_lobe = [labels[tree.find(v)[1]] for v in verts]

    mesh = bpy.data.meshes.new("hemi_" + tag)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for lobe in LOBE_NAMES:
        mesh.materials.append(material(lobe))
    for polygon in mesh.polygons:
        polygon.material_index = Counter(vertex_lobe[i] for i in polygon.vertices).most_common(1)[0][0]

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("hemi_" + tag, mesh)
    bpy.context.collection.objects.link(obj)
    # Reduce the whole hemisphere first, so lobe borders stay closed after the split.
    decimate(obj, CORTEX_RATIO)

    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    for part in list(bpy.context.selected_objects):
        used = part.data.materials[next(iter({p.material_index for p in part.data.polygons}))]
        part.name = f"{used.name}_{tag}"
        part.data.name = part.name
        part.data.materials.clear()
        part.data.materials.append(used)


def build_inner_part(sub_dir, name, source, target_faces):
    verts, faces = read_obj(os.path.join(sub_dir, source + ".obj"))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for _ in range(8):  # the source is voxel-shaped; smooth the steps away
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(name.split("_")[0]))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    decimate(obj, min(1.0, target_faces / len(mesh.polygons)))


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if len(args) != 2:
        raise SystemExit("usage: blender --background --python scripts/build_brain.py -- <source folder> <output.glb>")
    source, output = os.path.abspath(args[0]), os.path.abspath(args[1])
    full_dir = find_dir(source, "pial_Full_obj")
    dk_dir = find_dir(source, "pial_DK_obj")
    sub_dir = find_dir(source, "subcortical_obj")

    bpy.ops.wm.read_factory_settings(use_empty=True)

    build_hemisphere(full_dir, dk_dir, "lh", "L")
    build_hemisphere(full_dir, dk_dir, "rh", "R")
    for name, (source_file, target_faces) in INNER_PARTS.items():
        build_inner_part(sub_dir, name, source_file, target_faces)

    objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    corners = [obj.matrix_world @ Vector(corner) for obj in objects for corner in obj.bound_box]
    low = Vector([min(c[i] for c in corners) for i in range(3)])
    high = Vector([max(c[i] for c in corners) for i in range(3)])
    centre = (low + high) / 2
    for obj in objects:
        obj.data.transform(Matrix.Translation(-centre))
        obj.data.transform(Matrix.Scale(SCALE, 4))
        obj.data.update()
        obj["source"] = ATTRIBUTION

    os.makedirs(os.path.dirname(output), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=output,
        export_format="GLB",
        export_apply=True,
        export_extras=True,
        export_yup=True,
        export_copyright=ATTRIBUTION + ". Adapted: regions merged into lobes, decimated.",
    )
    print("build_brain: size mm", [round(v, 1) for v in (high - low)])
    for obj in sorted(objects, key=lambda o: o.name):
        print(f"build_brain: {obj.name} {len(obj.data.polygons)} faces")
    print("build_brain: total", sum(len(obj.data.polygons) for obj in objects), "faces ->", output)


main()
