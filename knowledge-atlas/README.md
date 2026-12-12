# Lobe Atlas: knowledge map

An Obsidian-style 3D node map of the references, concepts and outputs behind *Disability by Age and Place*. Notes are grouped into six "lobes":

| Lobe | Theme |
| --- | --- |
| Frontal | Planning and method: project management, KDD, data screening, prototyping, AI tools |
| Parietal | Visual analytics and perception: Cleveland and McGill, Stevens, Munzner, Tufte, Keim, cartography |
| Occipital | Immersive tech and AR: Milgram and Kishino, Billinghurst, Bach, Batch, Kraus, Saffo, Tilt Map, AR.js |
| Temporal | Health inequality and disability: Marmot, Oliver, ONS Census 2021, DWP, digital exclusion |
| Cerebellum | Law and justice: Equality Act, Health and Care Act, McCann, Bourdieu, Young, Powers and Faden |
| Brain stem | Project outputs: the four visualisations, Figure 13, the screened workbook and the website |

- `index.html`: the interactive map. Drag to rotate, scroll to zoom, click a node to see its citation and links, press **L** to show all labels and **Space** to pause rotation.
- `vault/`: the same graph as an Obsidian vault. Open the folder as a vault in Obsidian and choose **Graph view**. Colour groups for each lobe are already set.
- `data.json`: the single source for both. Edit it, then run `python knowledge-atlas/build.py`.
