"use strict";

const ageBands = [
  ["0–14", "#4ac7ed"],
  ["15–24", "#f4a43b"],
  ["25–34", "#4bb789"],
  ["35–44", "#e583c5"],
  ["45–54", "#427de0"],
  ["55–64", "#f0d85d"],
  ["65–74", "#a78cec"],
  ["75+", "#ed715b"]
];
const ages = ageBands.map(([label]) => label);
const health = ["Good health", "Not good health", "Does not apply"];
const disability = ["Limited a lot", "Limited a little", "Not disabled", "Does not apply"];
const regions = {
  "North East": "North East and North Cumbria",
  "North West": "Greater Manchester",
  "Yorkshire and The Humber": "West Yorkshire",
  "East Midlands": "Nottingham and Nottinghamshire",
  "West Midlands": "Birmingham and Solihull",
  "East of England": "Cambridgeshire and Peterborough",
  London: "North Central London",
  "South East": "Surrey Heartlands",
  "South West": "Somerset"
};
const panels = [
  {name: "English ICBs + Wales", kind: "English ICB", x: -3.4, z: 0.2, scale: 1},
  {name: "English regions", kind: "English region", x: 5.8, z: -3.45, scale: 0.43},
  {name: "Countries", kind: "Country", x: 5.8, z: 3.5, scale: 0.43}
];
const bounds = {x: 65, z: -665, width: 610, depth: 680};
const lookup = id => document.getElementById(id);
const select = lookup("area");
const status = lookup("status");
const arButton = lookup("ar-toggle");
const details = lookup("details");
const number = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", {style: "percent", maximumFractionDigits: 1});
const cellCount = (area, a, h, d) => area.counts[(a * health.length + h) * disability.length + d];
let areas = [];
let atlas, desktop, arAtlas, arScene, loadingAR;
let selection;
let startedAR = false;
let markerVisible = false;

function* observations(area) {
  for (const [a, age] of ages.entries()) {
    for (const [h, healthLabel] of health.entries()) {
      const total = disability.reduce((sum, _, d) => sum + cellCount(area, a, h, d), 0);
      for (const [d, label] of disability.entries()) {
        const count = cellCount(area, a, h, d);
        yield {age, healthLabel, label, count, total, share: total ? count / total : null};
      }
    }
  }
}

function renderTable(area) {
  const body = lookup("rows");
  body.replaceChildren();
  lookup("detail-title").textContent = "Exact counts and percentages · " + area.name;
  lookup("table-caption").textContent = area.name + " · Census 2021";
  for (const row of observations(area)) {
    const tr = body.insertRow();
    for (const value of [
      row.age, row.healthLabel, row.label, number.format(row.count),
      number.format(row.total), row.share === null ? "—" : percent.format(row.share)
    ]) {
      tr.insertCell().textContent = value;
    }
  }
}

function exportCSV() {
  const lines = [["Area level", "Area code", "Area", "Age band", "General health",
    "Disability category", "People", "Group total", "Percentage"]];
  for (const area of areas) {
    for (const row of observations(area)) {
      lines.push([area.level, area.code, area.name, row.age, row.healthLabel, row.label, row.count,
        row.total, row.share === null ? "" : (100 * row.share).toFixed(4)]);
    }
  }
  const csv = lines.map(line => line.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  const link = Object.assign(document.createElement("a"), {href: url, download: "RM069-all-areas.csv"});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mapPosition(shape, panel) {
  const [x, z] = shape.centre;
  return new AFRAME.THREE.Vector3(
    panel.x + (x - bounds.x - bounds.width / 2) / 52 * panel.scale, 0,
    panel.z + (z - bounds.z - bounds.depth / 2) / 52 * panel.scale
  );
}

function mapTexture(shapes, showBoundaries) {
  const canvas = Object.assign(document.createElement("canvas"), {width: 976, height: 1088});
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#142f32";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const scale = canvas.width / bounds.width;
  ctx.setTransform(scale, 0, 0, scale, -bounds.x * scale, -bounds.z * scale);
  ctx.fillStyle = "#225255";
  ctx.strokeStyle = showBoundaries ? "#4c8986" : "#285c5d";
  ctx.lineWidth = showBoundaries ? 0.9 : 0.35;
  for (const shape of Object.values(shapes)) {
    const outline = new Path2D(shape.path);
    ctx.fill(outline, "evenodd");
    ctx.stroke(outline);
  }
  const texture = new AFRAME.THREE.CanvasTexture(canvas);
  texture.colorSpace = AFRAME.THREE.SRGBColorSpace;
  return texture;
}

function labelTexture(label) {
  const THREE = AFRAME.THREE;
  const canvas = Object.assign(document.createElement("canvas"), {width: 680, height: 76});
  const ctx = canvas.getContext("2d");
  ctx.font = "600 48px system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e2fcf3";
  ctx.fillText(label, canvas.width / 2, canvas.height / 2, canvas.width - 12);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: texture, depthWrite: false}));
  sprite.scale.set(5.1, 0.57, 1);
  return sprite;
}

function makeAtlas(shapes) {
  const THREE = AFRAME.THREE;
  const root = new THREE.Group();
  const mainTexture = mapTexture(shapes, true);
  const insetTexture = mapTexture(shapes, false);
  const positions = new Map();
  const segments = [];
  for (const panel of panels) {
    const width = bounds.width / 52 * panel.scale;
    const depth = bounds.depth / 52 * panel.scale;
    const base = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({map: panel.scale === 1 ? mainTexture : insetTexture}));
    base.rotation.x = -Math.PI / 2;
    base.position.set(panel.x, 0, panel.z);
    root.add(base);
    const title = labelTexture(panel.name);
    title.position.set(panel.x, 0.32, panel.z + depth / 2 + 0.33);
    root.add(title);

    for (const area of areas.filter(item => item.level === panel.kind || (panel.scale === 1 && item.name === "Wales"))) {
      const anchor = regions[area.name] || (area.name === "England" ? "Leicester, Leicestershire and Rutland" : area.name);
      const position = mapPosition(shapes[anchor], panel);
      if (panel.scale !== 1 || area.name !== "Wales") positions.set(area.code, position);
      const total = area.counts.reduce((sum, value) => sum + value, 0);
      const pitch = panel.scale === 1 ? 0.064 : 0.071;
      for (let a = 0; a < ages.length; a++) {
        for (let h = 0; h < health.length; h++) {
          let baseHeight = 0.015;
          for (let d = 0; d < disability.length; d++) {
            const count = cellCount(area, a, h, d);
            if (!count) continue;
            const height = 10 * count / total;
            const x = position.x + (a - 3.5) * pitch;
            const z = position.z + (h - 1) * pitch * 1.35;
            segments.push({area, a, h, d, count, total, x, z, y: baseHeight + height / 2, pitch, height});
            baseHeight += height;
          }
        }
      }
    }
  }
  const bars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({roughness: 0.75}), segments.length);
  const transform = new THREE.Object3D();
  // Use the same age hue across a stack, with a separate shade for each disability category.
  const dark = new THREE.Color("#122532");
  const light = new THREE.Color("#ffffff");
  const ageColours = ageBands.map(([, hex]) => {
    const colour = new THREE.Color(hex);
    return [colour.clone().lerp(dark, 0.58), colour.clone().lerp(dark, 0.29), colour, colour.clone().lerp(light, 0.52)];
  });
  segments.forEach(({a, d, x, y, z, pitch, height}, index) => {
    transform.position.set(x, y, z);
    transform.scale.set(pitch * 0.84, height, pitch * 0.93);
    transform.updateMatrix();
    bars.setMatrixAt(index, transform.matrix);
    bars.setColorAt(index, ageColours[a][d]);
  });
  root.add(bars);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.365, 36),
    new THREE.MeshBasicMaterial({color: "#f8eb93", side: THREE.DoubleSide}));
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.012;
  halo.visible = false;
  root.add(halo);
  return {root, bars, segments, positions, halo};
}

function markArea(model, code) {
  const point = model.positions.get(code);
  model.halo.visible = Boolean(point);
  if (point) {
    model.halo.position.x = point.x;
    model.halo.position.z = point.z;
  }
  return point;
}

function desktopScene(host, model) {
  const THREE = AFRAME.THREE;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#102724");
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 110);
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.domElement.setAttribute("aria-label", "Interactive 3D map. Use the Find an area menu for keyboard access.");
  host.append(renderer.domElement);
  scene.add(model.root, new THREE.HemisphereLight("#defbf5", "#425a62", 2.2));
  const light = new THREE.DirectionalLight("#ffffff", 1.1);
  light.position.set(-3, 12, 8);
  scene.add(light);
  const target = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let azimuth = 0.05;
  let elevation = 0.95;
  let zoom = 1;
  let gesture;

  function render() {
    if (!host.clientWidth || !host.clientHeight) return;
    const aspect = host.clientWidth / host.clientHeight;
    const halfHeight = Math.max(7.4, 10 / aspect) / zoom;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.position.set(
      target.x + 22 * Math.cos(elevation) * Math.sin(azimuth),
      target.y + 22 * Math.sin(elevation),
      target.z + 22 * Math.cos(elevation) * Math.cos(azimuth)
    );
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.render(scene, camera);
  }

  const canvas = renderer.domElement;
  const tip = lookup("segment");
  function findSegment(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(model.bars)[0];
    return hit ? model.segments[hit.instanceId] : null;
  }
  canvas.addEventListener("pointerdown", event => {
    gesture = {x: event.clientX, y: event.clientY, azimuth, elevation};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", event => {
    if (!gesture) {
      const segment = event.pointerType === "mouse" ? findSegment(event) : null;
      tip.hidden = !segment;
      if (segment) {
        const {area, a, h, d, count, total} = segment;
        tip.textContent = [area.name, ages[a], health[h], disability[d], number.format(count) + " people",
          percent.format(count / total) + " of area residents"].join(" · ");
      }
      return;
    }
    tip.hidden = true;
    azimuth = gesture.azimuth - (event.clientX - gesture.x) / 170;
    elevation = THREE.MathUtils.clamp(gesture.elevation + (event.clientY - gesture.y) / 185, 0.24, 1.5);
    render();
  });
  canvas.addEventListener("pointerleave", () => { tip.hidden = true; });
  canvas.addEventListener("pointercancel", () => { gesture = null; });
  canvas.addEventListener("pointerup", event => {
    if (!gesture) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 5) {
      const segment = findSegment(event);
      if (segment) choose(segment.area.code);
    }
    gesture = null;
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom * Math.exp(-event.deltaY * 0.0012), 0.65, 11);
    render();
  }, {passive: false});
  new ResizeObserver(render).observe(host);
  render();
  return {
    focus(code) {
      const point = markArea(model, code);
      tip.hidden = true;
      target.set(point?.x ?? 0, point ? 0.65 : 0, point?.z ?? 0);
      zoom = point ? 6 : 1;
      azimuth = 0.05;
      elevation = point ? 0.83 : 0.95;
      render();
    }
  };
}

function focusAR(code) {
  if (!arAtlas) return;
  const point = markArea(arAtlas, code);
  const scale = point ? 0.4 : 0.075;
  arAtlas.root.scale.setScalar(scale);
  arAtlas.root.position.set(-(point?.x ?? 0) * scale, 0, -(point?.z ?? 0) * scale);
}

function choose(code, openDetails = true) {
  selection = areas.find(area => area.code === code);
  select.value = selection?.code || "";
  desktop?.focus(select.value);
  focusAR(select.value);
  renderTable(selection || areas[0]);
  if (selection && openDetails && !startedAR) details.open = true;
  if (startedAR && !markerVisible) {
    status.textContent = "Point your camera at the AR marker. Use Find an area to move closer.";
  } else {
    status.textContent = selection ? selection.name + " · " + selection.level
      : (startedAR ? "Marker found · " : "") + "All 53 areas · 8 age bands · 3 health groups · 4 disability categories";
  }
}

function loadAR() {
  if (!loadingAR) {
    loadingAR = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.7/aframe/build/aframe-ar.js";
      script.onload = resolve;
      script.onerror = () => {
        loadingAR = null;
        script.remove();
        reject(new Error("The AR library could not load."));
      };
      document.head.append(script);
    });
  }
  return loadingAR;
}

function endAR() {
  startedAR = false;
  markerVisible = false;
  arScene?.pause();
  arScene?.remove();
  arScene = null;
  arAtlas = null;
  const video = lookup("arjs-video");
  video?.srcObject?.getTracks().forEach(track => track.stop());
  video?.remove();
  document.body.classList.remove("ar-active");
  arButton.textContent = "Open in AR";
  arButton.disabled = false;
  choose(select.value, false);
}

async function toggleAR() {
  if (startedAR) {
    endAR();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = "This browser cannot use camera AR here. The interactive 3D view remains available.";
    return;
  }
  arButton.disabled = true;
  status.textContent = "Loading camera AR…";
  try {
    await loadAR();
    arScene = document.createElement("a-scene");
    arScene.setAttribute("embedded", "");
    arScene.setAttribute("vr-mode-ui", "enabled: false");
    arScene.setAttribute("loading-screen", "enabled: false");
    arScene.setAttribute("renderer", "alpha: true; antialias: true");
    arScene.setAttribute("arjs", "sourceType: webcam; debugUIEnabled: false; detectionMode: mono; cameraParametersUrl: camera_para.dat");
    arScene.innerHTML = '<a-marker type="pattern" preset="custom" url="../extruded-3d-choropleth-map/marker.patt" emitevents="true"><a-entity id="ar-map"></a-entity></a-marker><a-entity camera></a-entity>';
    const marker = arScene.querySelector("a-marker");
    const mount = arScene.querySelector("#ar-map");
    arScene.addEventListener("loaded", () => {
      if (mount.isConnected) mount.setObject3D("mesh", arAtlas.root);
    }, {once: true});
    marker.addEventListener("markerLost", () => {
      markerVisible = false;
      if (startedAR) status.textContent = "Marker out of view. Point your camera at the printed or on-screen marker.";
    });
    marker.addEventListener("markerFound", () => {
      markerVisible = true;
      if (startedAR) status.textContent = selection ? "Viewing " + selection.name : "Marker found · Explore all 53 areas";
    });
    arAtlas = {...atlas, root: atlas.root.clone()};
    arAtlas.halo = arAtlas.root.children.at(-1);
    startedAR = true;
    details.open = false;
    document.body.classList.add("ar-active");
    lookup("ar-root").append(arScene);
    arButton.textContent = "Exit AR";
    arButton.disabled = false;
    choose(select.value, false);
  } catch (error) {
    endAR();
    status.textContent = error.message;
  }
}

window.addEventListener("camera-error", () => {
  if (!startedAR) return;
  endAR();
  status.textContent = "Camera access failed. Check camera permission or use the interactive 3D view.";
});

async function start() {
  const responses = await Promise.all(["rm069.json", "boundaries.json"].map(url => fetch(url)));
  if (responses.some(response => !response.ok)) throw new Error("Census data or map boundaries could not load.");
  const [records, shapes] = await Promise.all(responses.map(response => response.json()));
  areas = records;
  for (const level of ["Country", "English region", "English ICB"]) {
    const group = document.createElement("optgroup");
    group.label = level;
    for (const area of areas.filter(item => item.level === level)) group.append(new Option(area.name, area.code));
    select.append(group);
  }
  select.disabled = false;
  lookup("overview").disabled = false;
  lookup("export").disabled = false;
  choose("", false);
  try {
    atlas = makeAtlas(shapes);
    desktop = desktopScene(lookup("desktop"), atlas);
    arButton.disabled = false;
  } catch (error) {
    lookup("desktop").textContent = "The 3D map requires WebGL. Use Find an area to inspect the Census data below.";
    lookup("desktop").classList.add("fallback");
    status.textContent = "Census data loaded. 3D rendering is unavailable on this device.";
  }
}

select.addEventListener("change", () => choose(select.value));
lookup("overview").addEventListener("click", () => choose(""));
lookup("export").addEventListener("click", exportCSV);
arButton.addEventListener("click", toggleAR);
for (const [label, colour] of ageBands) {
  const item = document.createElement("li");
  const swatch = document.createElement("span");
  swatch.setAttribute("aria-hidden", "true");
  swatch.style.backgroundColor = colour;
  item.append(swatch, label);
  lookup("age-legend").append(item);
}
start().catch(error => {status.textContent = error.message;});
