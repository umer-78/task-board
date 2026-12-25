import * as THREE from 'three';

/**
 * The page's 3D backdrop: a tilted board with the same three columns and the
 * same number of cards in each as the board you are editing. Move a task and a
 * card lifts out of one column and lands in the other; add or clear tasks and
 * cards drop in or fade away. It stands beside the title in its own space,
 * turns with the pointer, pauses when it is out of sight or the tab is hidden,
 * and holds still for reduced motion.
 */
export type Counts = [number, number, number];

export interface BoardScene {
  setCounts(counts: Counts): void;
  dispose(): void;
}

// The painted lanes of the page (index.css), and white cards on them.
const TINT = {
  light: ['#f3bf2f', '#ef6b4a', '#4fae86'],
  dark: ['#c79418', '#c64c2d', '#2f8462'],
};
const PAPER = { light: '#ffffff', dark: '#f1eee4' };
const COLUMN_X = [-2.55, 0, 2.55];
const TRAY_W = 2.3;
const TRAY_H = 4.6;
const CARD_W = 1.95;
const CARD_H = 0.46;
const REST = { x: -0.92, y: 0, z: 0.42 }; // how the model stands when nothing is turning it
const SLOTS = 7; // cards shown per column before they start to pack closer

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

interface Card {
  mesh: THREE.Mesh<THREE.ExtrudeGeometry, THREE.MeshStandardMaterial>;
  col: number;
  slot: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hop: number; // 1 while flying between columns, easing to 0
  life: number; // grows to 1 on arrival, shrinks to 0 when leaving
  leaving: boolean;
  seed: number;
}

export function createBoardScene(host: HTMLElement, initial: Counts): BoardScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  camera.position.set(0, 0, 18);
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-5, 7, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -6;
  sun.shadow.camera.right = sun.shadow.camera.top = 6;
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.002;
  scene.add(sun);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const root = new THREE.Group();
  const board = new THREE.Group();
  board.rotation.set(REST.x, REST.y, REST.z);
  root.add(board);
  scene.add(root);

  // ── The three columns ──
  const trayGeo = new THREE.ExtrudeGeometry(roundedRect(TRAY_W, TRAY_H, 0.2), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
  trayGeo.translate(0, 0, -0.28);
  const chipGeo = new THREE.ShapeGeometry(roundedRect(0.9, 0.15, 0.07), 6);
  const trays = COLUMN_X.map((x) => {
    const slab = new THREE.Mesh(trayGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }));
    const chip = new THREE.Mesh(chipGeo, new THREE.MeshBasicMaterial({ color: '#1b1e1f', transparent: true, opacity: 0.75 }));
    slab.receiveShadow = true;
    slab.position.x = x;
    chip.position.set(x - TRAY_W / 2 + 0.66, TRAY_H / 2 - 0.27, 0.01);
    board.add(slab, chip);
    return { slab, chip };
  });

  // ── Cards ──
  const cardGeo = new THREE.ExtrudeGeometry(roundedRect(CARD_W, CARD_H, 0.09), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 });
  const cards: Card[] = [];
  const slotY = (slot: number, n: number) => {
    const step = n > SLOTS ? (TRAY_H - 0.95) / (n - 1) : 0.56;
    return TRAY_H / 2 - 0.66 - slot * step;
  };
  const home = (c: Card, n: number) => new THREE.Vector3(COLUMN_X[c.col]!, slotY(c.slot, n), 0.05 + c.slot * 0.004);
  const makeCard = (col: number, fromAbove: boolean): Card => {
    const mesh = new THREE.Mesh(cardGeo, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.08, transparent: true }));
    mesh.castShadow = true;
    board.add(mesh);
    const card: Card = { mesh, col, slot: 0, pos: new THREE.Vector3(COLUMN_X[col]!, TRAY_H / 2 + (fromAbove ? 1.2 : 0), fromAbove ? 2.4 : 0.05), vel: new THREE.Vector3(), hop: 0, life: fromAbove ? 0 : 1, leaving: false, seed: Math.random() * 6.28 };
    cards.push(card);
    return card;
  };

  const tint = () => (dark.matches ? TINT.dark : TINT.light);
  const paint = () => {
    const t = tint();
    trays.forEach((tray, i) => { tray.slab.material.color.set(t[i]!); });
    for (const c of cards) c.mesh.material.color.set(dark.matches ? PAPER.dark : PAPER.light);
  };

  const columnsOf = () => [0, 1, 2].map((col) => cards.filter((c) => !c.leaving && c.col === col));
  const reslot = () => {
    for (const list of columnsOf()) list.forEach((c, i) => { c.slot = i; });
    paint();
  };

  /** Move the fewest cards needed to match the new counts: across first, then in or out. */
  const setCounts = (next: Counts) => {
    const cols = columnsOf();
    const spare: Card[] = [];
    cols.forEach((list, col) => { while (list.length > Math.max(0, next[col] ?? 0)) spare.push(list.pop()!); });
    cols.forEach((list, col) => {
      while (list.length < (next[col] ?? 0)) {
        const moved = spare.shift();
        if (moved) { moved.col = col; moved.hop = 1; list.push(moved); } else list.push(makeCard(col, true));
      }
    });
    for (const gone of spare) gone.leaving = true;
    reslot();
    wake();
  };

  // ── Layout: fit the whole model into its own box, whatever shape that is ──
  const corners = COLUMN_X.flatMap((x) => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [-0.3, 0.9].map((z) => new THREE.Vector3(x + (sx * TRAY_W) / 2, (sy * TRAY_H) / 2, z)))));
  const v = new THREE.Vector3();
  const outline = () => {
    root.updateMatrixWorld(true);
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    for (const c of corners) {
      v.copy(c).applyMatrix4(board.matrixWorld).project(camera);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  const layout = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    board.rotation.set(REST.x, REST.y, REST.z);
    root.position.set(0, 0, 0);
    root.scale.setScalar(1);
    // perspective makes size depend on position a little, so fit twice
    for (let i = 0; i < 2; i++) {
      const o = outline();
      root.scale.multiplyScalar(Math.min(1.72 / o.w, 1.72 / o.h));
      const p = outline();
      root.position.x -= p.cx * halfH * camera.aspect;
      root.position.y -= p.cy * halfH;
    }
    wake();
  };

  // ── Pointer parallax ──
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e: PointerEvent) => {
    tilt.tx = (e.clientX / window.innerWidth - 0.5) * 0.3;
    tilt.ty = (e.clientY / window.innerHeight - 0.5) * 0.18;
    wake();
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // ── Frame ──
  let raf = 0;
  let last = 0;
  let time = 0;
  let shown = false;
  let visible = true;
  const frame = (now: number) => {
    raf = 0;
    if (document.hidden || !visible) return;
    const calm = still.matches;
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
    last = now;
    if (!calm) time += dt;
    const k = calm ? 1 : 1 - Math.pow(0.002, dt);
    tilt.x += (tilt.tx - tilt.x) * k;
    tilt.y += (tilt.ty - tilt.y) * k;
    board.rotation.set(REST.x + tilt.y, REST.y, REST.z + tilt.x + Math.sin(time * 0.35) * 0.05);
    const counts = columnsOf().map((l) => l.length);
    let moving = false;
    for (const c of [...cards]) {
      const target = home(c, counts[c.col] ?? 0);
      if (c.leaving) {
        c.life = calm ? 0 : Math.max(0, c.life - dt * 3);
        if (c.life <= 0) {
          board.remove(c.mesh);
          c.mesh.material.dispose();
          cards.splice(cards.indexOf(c), 1);
          continue;
        }
      } else c.life = calm ? 1 : Math.min(1, c.life + dt * 2.5);
      if (calm) { c.pos.copy(target); c.vel.set(0, 0, 0); c.hop = 0; } else {
        // a damped spring toward its slot, lifted off the board while it changes column
        c.vel.addScaledVector(target.clone().sub(c.pos), 60 * dt).multiplyScalar(Math.max(0, 1 - 11 * dt));
        c.pos.addScaledVector(c.vel, dt);
        c.hop = Math.max(0, c.hop - dt * 1.4);
      }
      const bob = calm ? 0 : Math.sin(time * 1.3 + c.seed) * 0.015;
      c.mesh.position.set(c.pos.x, c.pos.y, c.pos.z + Math.sin(c.hop * Math.PI) * 1.4 + bob);
      c.mesh.scale.setScalar(0.6 + 0.4 * c.life);
      c.mesh.material.opacity = c.life;
      if (c.vel.lengthSq() > 1e-4 || c.hop > 0 || c.leaving || c.life < 1) moving = true;
    }
    renderer.render(scene, camera);
    if (!shown) { shown = true; host.classList.add('on'); }
    // the gentle sway keeps it running; with reduced motion it draws only when something changes
    if (!calm || moving) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  function wake() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  const onVisibility = () => { last = 0; if (!document.hidden) wake(); };
  const onTheme = () => { paint(); wake(); };
  const sizes = new ResizeObserver(layout);
  sizes.observe(host);
  const sight = new IntersectionObserver(([entry]) => { visible = !!entry?.isIntersecting; last = 0; if (visible) wake(); });
  sight.observe(host);
  document.addEventListener('visibilitychange', onVisibility);
  dark.addEventListener('change', onTheme);
  still.addEventListener('change', wake);

  initial.forEach((n, col) => { for (let i = 0; i < n; i++) makeCard(col, false); });
  reslot();
  layout();

  return {
    setCounts,
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointer);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      dark.removeEventListener('change', onTheme);
      still.removeEventListener('change', wake);
      for (const c of cards) c.mesh.material.dispose();
      trays.forEach((t) => { t.slab.material.dispose(); t.chip.material.dispose(); });
      [trayGeo, chipGeo, cardGeo].forEach((g) => g.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
