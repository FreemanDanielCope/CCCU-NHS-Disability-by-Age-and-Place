"""Build the RM069 snapshot from the ONS Census 2021 observations API."""
import itertools
import json
import re
import sys
from pathlib import Path

GEOGRAPHIES = {"ctry": "Country", "rgn": "English region", "icb": "English ICB"}
DIMENSIONS = {
    "disability_4a": ["1", "2", "3", "-8"],
    "health_in_general_3a": ["1", "2", "-8"],
    "resident_age_8c": [str(age) for age in range(1, 9)],
}


def convert(source):
    dimensions = source["dimensions"]
    options = [[item["id"] for item in dim["options"]] for dim in dimensions]
    counts = source["observations"]
    keys = list(itertools.product(*options))
    if source["blocked_areas"] or len(keys) != len(counts) or any(
        not isinstance(count, int) or count < 0 for count in counts
    ):
        raise ValueError("The ONS response has incomplete or invalid observations.")
    cells = dict(zip(keys, counts))
    level = dimensions[0]["dimension_name"]
    if [dim["dimension_name"] for dim in dimensions[1:]] != list(DIMENSIONS):
        raise ValueError("Unexpected observation dimensions in the ONS response.")

    areas = []
    for item in dimensions[0]["options"]:
        code, name = item["id"], item["label"]
        if level == "rgn" and not code.startswith("E12"):
            continue
        if level == "icb":
            if not code.startswith("E54") or code == "E54999999":
                continue
            name = name.removeprefix("NHS ").removesuffix(" Integrated Care Board")
        order = (DIMENSIONS[key] for key in ("resident_age_8c", "health_in_general_3a", "disability_4a"))
        values = [cells[code, disability, health, age] for age, health, disability in itertools.product(*order)]
        areas.append(dict(code=code, name=name, level=GEOGRAPHIES[level], counts=values))
    return areas



def map_shapes(page):
    """Reuse the repository's projected and generalised ICB boundary paths."""
    outlines = re.findall(r'<path id="p[0-9]+" d="([^"]+)"[^>]*><title>([^<]+)</title></path>', page)
    shapes = {}
    for path, name in outlines:
        rings = []
        for ring in re.findall(r"M([^Z]+)Z", path):
            coordinates = [float(value) for value in re.findall(r"-?\d+(?:\.\d+)?", ring)]
            points = list(zip(coordinates[::2], coordinates[1::2]))
            if len(points) < 3:
                continue
            edges = list(zip(points, points[1:] + points[:1]))
            weights = [x * v - u * y for (x, y), (u, v) in edges]
            area = sum(weights)
            if abs(area) < 0.1:
                continue
            centre = [
                round(sum((a[axis] + b[axis]) * w for (a, b), w in zip(edges, weights)) / (3 * area), 2)
                for axis in (0, 1)
            ]
            rings.append((abs(area), centre))
        shapes[name] = {"path": path, "centre": max(rings)[1]}
    if len(shapes) != 43:
        raise ValueError(f"Expected 43 boundary outlines, got {len(shapes)}.")
    return shapes


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("Usage: prepare_data.py country.json region.json icb.json")
    areas = []
    for filename, expected in zip(sys.argv[1:], (2, 9, 42)):
        group = convert(json.loads(Path(filename).read_text()))
        if len(group) != expected:
            raise ValueError(f"Expected {expected} areas in {filename}, got {len(group)}.")
        areas.extend(sorted(group, key=lambda area: area["name"]))
    if len({area["code"] for area in areas}) != len(areas):
        raise ValueError("Duplicate geography codes.")
    project = Path(__file__).resolve().parents[2]
    shapes = map_shapes((project / "Disability_by_Age_and_Place.html").read_text())
    if set(shapes) != {area["name"] for area in areas if area["level"] == "English ICB"} | {"Wales"}:
        raise ValueError("The existing map boundaries do not match the Census geography names.")
    Path(__file__).with_name("boundaries.json").write_text(json.dumps(shapes, separators=(",", ":")) + "\n")
    output = Path(__file__).with_name("rm069.json")
    output.write_text(json.dumps(areas, separators=(",", ":"), ensure_ascii=False) + "\n")
