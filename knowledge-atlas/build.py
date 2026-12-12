"""Build the Lobe Atlas page and a matching Obsidian vault from data.json.

Run from any directory:  python knowledge-atlas/build.py
Outputs:
  knowledge-atlas/index.html   self-contained interactive 3D node map
  knowledge-atlas/vault/       Obsidian vault (one note per node, [[wikilinks]])
"""
import json
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
data = json.loads((HERE / "data.json").read_text(encoding="utf-8"))
nodes = {n["id"]: n for n in data["nodes"]}

# 1. Interactive page
template = (HERE / "template.html").read_text(encoding="utf-8")
payload = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
(HERE / "index.html").write_text(template.replace("/*DATA*/", payload), encoding="utf-8")

# 2. Obsidian vault
vault = HERE / "vault"
if vault.exists():
    shutil.rmtree(vault)
FOLDERS = {"hub": "", "output": "Outputs", "ref": "References", "concept": "Concepts"}


def filename(n):
    name = re.sub(r'[\\/:*?"<>|#^\[\]]', "", n["label"])
    return re.sub(r"\s+", " ", name).strip()


backlinks = {i: set() for i in nodes}
for n in data["nodes"]:
    for t in n["links"]:
        backlinks[t].add(n["id"])

for n in data["nodes"]:
    lobe = data["lobes"][n["lobe"]]
    links = sorted(set(n["links"]) | backlinks[n["id"]], key=lambda i: nodes[i]["label"].lower())
    lines = [
        "---",
        f"tags: [lobe/{n['lobe']}, kind/{n['kind']}]",
        f"lobe: {lobe['name'].title()} ({lobe['role'].lower()})",
        "---",
        f"# {n['label']}",
        "",
    ]
    if n.get("note"):
        lines += [n["note"], ""]
    if n.get("cite"):
        lines += ["> [!quote] Reference", f"> {n['cite']}", ""]
    if n.get("url"):
        lines += [f"Link: {n['url']}", ""]
    lines += ["## Linked notes", ""] + [f"- [[{filename(nodes[i])}]]" for i in links] + [""]
    folder = vault / FOLDERS[n["kind"]]
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{filename(n)}.md").write_text("\n".join(lines), encoding="utf-8")


def rgb(t):
    return t[0] * 65536 + t[1] * 256 + t[2]


graph = {
    "showTags": False,
    "showOrphans": True,
    "colorGroups": [
        {"query": f"tag:#lobe/{k}", "color": {"a": 1, "rgb": rgb(v["tint"])}}
        for k, v in data["lobes"].items()
    ],
    "nodeSizeMultiplier": 1.2,
    "lineSizeMultiplier": 0.6,
}
(vault / ".obsidian").mkdir(parents=True, exist_ok=True)
(vault / ".obsidian" / "graph.json").write_text(json.dumps(graph, indent=2), encoding="utf-8")

print(f"{len(nodes)} notes, page and vault written to {HERE}")
