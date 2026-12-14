# Image prompts for the README

Illustrations that explain the ideas, generated with ChatGPT. Everything that must be exact (screens,
architecture, graph model) is not generated: the screens are recorded from the running app by
`scripts/demo/record.mjs`, and the two diagrams are Mermaid blocks in the README.

- One prompt makes one image. Paste one block at a time.
- Save the originals in `docs/media/ai/` and the files the README uses in `docs/media/` under the names below.
- Check every image against the list at the end before using it.

Colours carry meaning and stay the same across images:

| Colour | Meaning |
|---|---|
| Teal `#1D9E75` | remembered, solid, recalled |
| Coral `#D85A30` | fading, forgotten |
| Purple `#7F77DD` | Engram, the graph, the server |
| Amber `#BA7517` | a misconception, a warning |
| Blue `#378ADD` | the agent |

## 00 · cover.png (repository social preview, also the top of a portfolio card)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 00-cover.png

Flat vector cover illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to purple (#7F77DD), teal (#1D9E75) and coral (#D85A30), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: on the right two thirds, a large simple side-view outline of a human brain drawn as a rounded shape divided into four soft lobes. Inside the brain there is a small network of round nodes joined by thin lines. Most nodes are solid teal. A few nodes near the back are pale coral and partly faded, as if dissolving into small dots. Two teal nodes in the middle are joined by one thick bright line and touch each other, like two beads fused together. To the left of the brain, a small rounded chat bubble in purple with three dots inside floats, and a thin curved purple arrow goes from the chat bubble into the brain, ending at one new small pale node. A tiny open notebook lies under the chat bubble.

No text, no letters, no logos, no brand marks. Wide composition, generous empty space on the left third for a title overlay. Aspect ratio 1200x630.
```

## 01 · 01-loop.png (how a concept lives: record, recall, connect, fade)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 01-loop.png

Flat vector process illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to purple (#7F77DD), teal (#1D9E75) and coral (#D85A30), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: four stations in a single horizontal row, left to right, joined by thin gray arrows pointing right. Each station is a rounded card with one object above a short label.
Station 1: a purple speech bubble dropping a small pale gray circle into an open notebook. Label "Record".
Station 2: the same circle, now solid teal and glowing softly, above a small quiz card with a question mark and a check mark. Label "Recall".
Station 3: two teal circles joined by a thick line, touching each other. Label "Connect".
Station 4: one circle in coral, half dissolved into small dots, next to a small calendar with several pages torn off. Label "Fade".
Under the row, one long thin dashed gray arrow goes from station 4 back to station 2, with the small caption "review brings it back".

Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## 02 · 02-exposure-vs-recall.png (reading is not remembering)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 02-exposure-vs-recall.png

Flat vector comparison illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to teal (#1D9E75), coral (#D85A30) and blue (#378ADD), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: two panels side by side, separated by a thin vertical dashed gray line.
Left panel, title "Explained": a blue speech bubble filled with several horizontal text lines points at an open book. Below it, a single small circle drawn only as a pale gray outline, almost empty. Caption under the circle: "faint: no memory strength".
Right panel, title "Recalled": a small quiz card with a question mark, and next to it a pencil writing an answer on a sheet with three check boxes, two checked and one empty. Below it, the same circle but filled solid teal with a soft halo. Caption under the circle: "strong: stable for days".
At the bottom, centered across both panels, one line: "Only recall strengthens memory".

Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## 03 · 03-credit-flow.png (a correct answer waters what is underneath)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 03-credit-flow.png

Flat vector structure illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to teal (#1D9E75), purple (#7F77DD) and coral (#D85A30), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: a small tree of three levels of rounded boxes, drawn top down like a building with floors.
Top level, one box: "B-tree", with a purple check badge on its corner and the small note "answered correctly".
Middle level, one box directly under it: "Index".
Bottom level, one box directly under that: "Relational model".
A thin gray line joins each box to the one below it, labelled "requires".
From the top box, teal water drops fall down the left side: a larger group of drops reaches the middle box with the label "credit 1/2", and a smaller group reaches the bottom box with the label "credit 1/4". Each lower box has a small teal bar beside it that is partly filled, the middle bar filled more than the bottom bar.
On the right side, separate from the tree, one faded coral box labelled "never learned" with no drops reaching it and the small note "no credit".

Keep the amounts proportional: the middle box gets twice as many drops as the bottom box.
Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## 04 · 04-whose-memory.png (the agent's memory versus the person's)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 04-whose-memory.png

Flat vector comparison illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to blue (#378ADD), teal (#1D9E75) and coral (#D85A30), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: two columns with a thin vertical dashed gray line between them.
Left column, title "Agent memory": a blue filing cabinet with three drawers, each drawer holding neat index cards. All cards look the same and complete. Caption: "facts the agent keeps about you".
Right column, title "Your memory": a simple side-view outline of a brain containing a small network of circles. Some circles are solid teal, some are pale coral and half dissolved into dots, and one teal pair is joined by a thick line. A small hourglass stands next to the brain. Caption: "what you still know: it fades, it is tested".
At the bottom, centered: "Engram models the right side".

Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## 05 · 05-rubric.png (the agent marks points, the server computes the grade)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 05-rubric.png

Flat vector process illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to blue (#378ADD), purple (#7F77DD) and amber (#BA7517), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: three objects in a row from left to right, joined by thin gray arrows pointing right.
Left: a sheet of paper titled "Answer" with a few lines of handwriting.
Middle: a blue clipboard titled "Key points" with exactly three rows. Row 1 has an empty box with a small cross. Rows 2 and 3 have checked boxes. Under the clipboard the small note "the agent only marks each point".
Right: a purple machine shaped like a small scale or gauge, titled "Server", with a dial whose needle points at the number 2 on a scale marked 1, 2, 3, 4. Under it the small note "2 of 3 met = grade 2".
Above the middle clipboard, a small blue speech bubble with the text "I think it is a 4" is crossed out with a thin line.
Below the left sheet, a small amber sticky note labelled "Misconception" with a warning triangle.

The numbers must be exact: three rows, two checked, needle on 2.
Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## 06 · 06-hub.png (many brains, one graph)

```
Use the image generation tool to create ONE image (do not write code, SVG, HTML or a text description, and do not make a grid or collage). After the image, write only its file name: 06-hub.png

Flat vector structure illustration, modern tech product blog style (like the Chrome developers blog): clean, airy, soft rounded shapes, warm off-white background (#F4F3EF), palette limited to purple (#7F77DD), teal (#1D9E75) and blue (#378ADD), thin gray connectors, no gradients, no 3D, no photorealism, no people.

Scene: along the top, a row of four small identical brain outlines, each inside a rounded card, labelled "Ada", "Ben", "Cy" and "Dee". Each brain contains a few small circles.
In the center below them, one row of three larger purple circles, the shared concepts, labelled "Embedding", "Vector search" and "RAG". Thin gray lines labelled "knows" go from the cards down to these circles: Ada to all three, Ben to "Embedding" and "Vector search", Cy to "Embedding" only, Dee to "RAG" only. Thin arrows between the purple circles point left, from "RAG" to "Vector search" and from "Vector search" to "Embedding", labelled "requires".
At the bottom left, a magnifying glass over a search box containing the text "Who knows RAG?". At the bottom right, the answer drawn as two small cards: "Ada" and "Dee".
A small padlock with the caption "notes and answers stay on your machine" sits in the top right corner.

Count exactly: four cards, three purple circles, seven "knows" lines.
Labels in English, short, clean sans-serif, perfectly legible. No logos. Landscape 3:2 (1536x1024).
```

## Checking a generated image

| Look at | Typical mistake |
|---|---|
| Numbers and counts | Three rows become four; the needle points between numbers |
| Proportions | Drops or bars not in the stated ratio |
| Arrows | An arrow that states a relation the text never asked for |
| Label spelling | Broken letters in longer labels |
| Logos and people | A product logo or a face appears |
| Colour meaning | Teal used for fading, coral for remembered |

Where each image goes in the README once it passes:

| File | Place |
|---|---|
| `00-cover.png` | GitHub repository settings, Social preview (1280x640 is the size GitHub asks for; crop from the generated image) |
| `01-loop.png` | Under "The problem", before the comparison table |
| `04-whose-memory.png` | Beside or instead of the comparison table |
| `05-rubric.png` | Under "A question, graded by a rubric" |
| `03-credit-flow.png` | Under "Recall strengthens what is underneath" |
| `02-exposure-vs-recall.png` | In "The memory model" |
| `06-hub.png` | Under "A hub of shared brains" |
