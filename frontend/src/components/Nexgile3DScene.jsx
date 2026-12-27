import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

function makeLabelTexture(title, subtitle, bg = '#0f172a', accent = '#3b82f6') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Background
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle accent border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Left stripe accent
  ctx.fillStyle = accent;
  ctx.fillRect(36, 56, 18, canvas.height - 112);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 138px Inter, Segoe UI, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 86, 162);

  // Subtitle
  if (subtitle) {
    ctx.fillStyle = '#60a5fa';
    ctx.font = '600 44px Inter, Segoe UI, Arial, sans-serif';
    ctx.fillText(subtitle, 90, 272);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLogoBoardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Translucent dark plate
  const grad = ctx.createLinearGradient(0, 0, 1024, 320);
  grad.addColorStop(0, 'rgba(11, 18, 32, 0.88)');
  grad.addColorStop(1, 'rgba(23, 37, 84, 0.85)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(16, 16, 992, 288, 32);
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Glow text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 132px Inter, Segoe UI, Arial, sans-serif';
  ctx.fillText('NEXGILE', 512, 134);

  ctx.shadowBlur = 12;
  ctx.fillStyle = '#60a5fa';
  ctx.font = '700 36px Inter, Segoe UI, Arial, sans-serif';
  ctx.fillText('FACTORYIQ  ·  MANUFACTURING EXCELLENCE', 512, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWheel(radius = 0.34, width = 0.24) {
  const group = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8, metalness: 0.2 });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  group.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.4,
    metalness: 0.8,
    roughness: 0.25,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  group.add(rim);

  return group;
}

function createSemiTruck() {
  const truck = new THREE.Group();
  const wheels = [];

  // Chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.28, 6.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 })
  );
  chassis.position.set(0, 0.48, 0);
  truck.add(chassis);

  // Cargo Trailer with NEXGILE signage
  const sideTex = makeLabelTexture('NEXGILE', 'FACTORYIQ LOGISTICS', '#0b1220', '#38bdf8');
  const trailerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.35 });
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, metalness: 0.25, roughness: 0.35 });
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.85, 4.35), [
    sideMat, sideMat, trailerMat, trailerMat, trailerMat, trailerMat,
  ]);
  trailer.position.set(0, 1.54, -0.95);
  truck.add(trailer);

  // Cab (sleek EV semi front)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.65, roughness: 0.22 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.5, 1.65), cabMat);
  cab.position.set(0, 1.32, 2.25);
  truck.add(cab);

  // Sloped windshield visor
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.62, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.1,
    })
  );
  glass.position.set(0, 1.56, 3.04);
  glass.rotation.x = -0.18;
  truck.add(glass);

  // Headlights
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (const x of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headMat);
    hl.position.set(x, 0.85, 3.1);
    truck.add(hl);
  }
  // Taillights
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  for (const x of [-0.68, 0.68]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), tailMat);
    tl.position.set(x, 0.78, -3.14);
    truck.add(tl);
  }

  // Soft headlight beam cones
  const beamGeo = new THREE.ConeGeometry(0.9, 3.4, 16, 1, true);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.65, 4.7);
  truck.add(beam);

  // Wheels
  const wheelZ = [2.2, 0.5, -1.9, -2.7];
  for (const z of wheelZ) {
    for (const x of [-0.92, 0.92]) {
      const w = createWheel(0.36, 0.26);
      w.position.set(x, 0.36, z);
      truck.add(w);
      wheels.push(w);
    }
  }

  truck.userData = { wheels };
  return truck;
}

function createAGV() {
  const agv = new THREE.Group();
  const wheels = [];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.42, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 })
  );
  body.position.set(0, 0.36, 0);
  agv.add(body);

  // Glowing side cyan LED strips
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  for (const x of [-0.76, 0.76]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 1.9), ledMat);
    strip.position.set(x, 0.36, 0);
    agv.add(strip);
  }

  // Cargo crate on top
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.85, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.3, roughness: 0.45 })
  );
  crate.position.set(0, 0.98, -0.15);
  agv.add(crate);

  const strap = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.14, 1.38),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  strap.position.set(0, 1.0, -0.15);
  agv.add(strap);

  // LiDAR dome sensor
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9 })
  );
  dome.position.set(0, 0.66, 0.82);
  agv.add(dome);

  for (const z of [0.68, -0.68]) {
    for (const x of [-0.72, 0.72]) {
      const w = createWheel(0.24, 0.18);
      w.position.set(x, 0.24, z);
      agv.add(w);
      wheels.push(w);
    }
  }

  agv.userData = { wheels, dome };
  return agv;
}

function createForklift() {
  const fl = new THREE.Group();
  const wheels = [];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.7, 1.75),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.35 })
  );
  body.position.set(0, 0.56, -0.2);
  fl.add(body);

  // Safety cage pillars
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
  for (const [x, z] of [[-0.5, -0.85], [0.5, -0.85], [-0.5, 0.35], [0.5, 0.35]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), frameMat);
    post.position.set(x, 1.4, z);
    fl.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.32), frameMat);
  roof.position.set(0, 1.94, -0.25);
  fl.add(roof);

  // Beacon
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
  );
  beacon.position.set(0, 2.06, -0.25);
  fl.add(beacon);

  // Mast & forks
  for (const x of [-0.36, 0.36]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.1), frameMat);
    mast.position.set(x, 1.15, 0.78);
    fl.add(mast);

    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.05), frameMat);
    fork.position.set(x, 0.35, 1.3);
    fl.add(fork);
  }

  // Pallet box carried
  const pallet = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.72, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.3, roughness: 0.6 })
  );
  pallet.position.set(0, 0.74, 1.32);
  fl.add(pallet);

  for (const z of [0.35, -0.78]) {
    for (const x of [-0.62, 0.62]) {
      const w = createWheel(0.28, 0.2);
      w.position.set(x, 0.28, z);
      fl.add(w);
      wheels.push(w);
    }
  }

  fl.userData = { wheels, beacon };
  return fl;
}

function createShuttlePod() {
  const pod = new THREE.Group();
  const wheels = [];

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.15, 3.0),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.4, roughness: 0.25 })
  );
  body.position.set(0, 0.88, 0);
  pod.add(body);

  const windowBand = new THREE.Mesh(
    new THREE.BoxGeometry(1.59, 0.42, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0369a1, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.1 })
  );
  windowBand.position.set(0, 1.06, 0);
  pod.add(windowBand);

  const accent = new THREE.Mesh(
    new THREE.BoxGeometry(1.58, 0.16, 3.02),
    new THREE.MeshBasicMaterial({ color: 0x2563eb })
  );
  accent.position.set(0, 0.48, 0);
  pod.add(accent);

  for (const z of [0.95, -0.95]) {
    for (const x of [-0.74, 0.74]) {
      const w = createWheel(0.28, 0.2);
      w.position.set(x, 0.28, z);
      pod.add(w);
      wheels.push(w);
    }
  }

  pod.userData = { wheels };
  return pod;
}

function createDrone() {
  const drone = new THREE.Group();
  const rotors = [];

  const core = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.22, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
  );
  drone.add(core);

  const armMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 });
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });

  for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), armMat);
    arm.position.set(x * 0.7, 0.04, z * 0.7);
    drone.add(arm);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.08), rotorMat);
    blade.position.set(x, 0.14, z);
    drone.add(blade);
    rotors.push(blade);
  }

  // Scan cone
  const coneGeo = new THREE.ConeGeometry(1.4, 3.8, 18, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(0, -1.95, 0);
  drone.add(cone);

  drone.userData = { rotors };
  return drone;
}

export default function Nexgile3DScene({ className = '', showOverlayTitle = true }) {
  const containerRef = useRef(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060c1b);
    scene.fog = new THREE.FogExp2(0x060c1b, 0.022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 160);
    camera.position.set(14.5, 9.2, 16.5);
    camera.lookAt(0, 1.5, 0);

    // Lighting
    scene.add(new THREE.AmbientLight(0x93c5fd, 0.75));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.9);
    dirLight.position.set(14, 24, 16);
    scene.add(dirLight);

    const blueRim = new THREE.PointLight(0x3b82f6, 26, 42);
    blueRim.position.set(-10, 6, 4);
    scene.add(blueRim);

    const cyanAccent = new THREE.PointLight(0x22d3ee, 22, 36);
    cyanAccent.position.set(8, 5, -8);
    scene.add(cyanAccent);

    // Floor & Blueprint Grid
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: 0x091124, roughness: 0.75, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    scene.add(floor);

    const grid = new THREE.GridHelper(90, 45, 0x1d4ed8, 0x1e293b);
    grid.material.opacity = 0.55;
    grid.material.transparent = true;
    scene.add(grid);

    // Dual highway / smart-factory lanes
    const laneMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.2 });
    const lanePositions = [-3.6, 0, 3.6];
    lanePositions.forEach((lx) => {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 86), laneMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(lx, 0.01, 0);
      scene.add(road);

      const stripMat = new THREE.MeshBasicMaterial({ color: lx === 0 ? 0x38bdf8 : 0x2563eb, transparent: true, opacity: 0.65 });
      for (const side of [-1.22, 1.22]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 86), stripMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(lx + side, 0.02, 0);
        scene.add(edge);
      }
    });

    // Factory portal arches spanning lanes
    const archMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
    const archGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (const z of [-14, 14]) {
      const arch = new THREE.Group();
      const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), archMat);
      leftCol.position.set(-6.0, 3.1, z);
      const rightCol = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), archMat);
      rightCol.position.set(6.0, 3.1, z);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 0.55), archMat);
      topBar.position.set(0, 6.2, z);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.1, 0.62), archGlowMat);
      glow.position.set(0, 5.92, z);
      arch.add(leftCol, rightCol, topBar, glow);
      scene.add(arch);
    }

    // Distant glowing factory blocks
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0f1d38, metalness: 0.5, roughness: 0.5 });
    const bldgSpecs = [
      [-16, 3.2, -16, 6, 6.4, 8],
      [16, 2.4, -18, 7, 4.8, 7],
      [-18, 2.2, 8, 5, 4.4, 9],
      [17, 3.5, 10, 6, 7.0, 8],
    ];
    for (const [x, y, z, w, h, d] of bldgSpecs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
      m.position.set(x, y, z);
      scene.add(m);
    }

    // Central Floating NEXGILE Brand Sign + Energy Rings
    const logoTex = makeLogoBoardTexture();
    const logoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 2.75),
      new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, side: THREE.DoubleSide })
    );
    logoPlane.position.set(0, 5.1, -2);
    scene.add(logoPlane);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.045, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 })
    );
    ring1.rotation.x = Math.PI / 2;
    ring1.position.set(0, 0.16, 0);
    scene.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.03, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.35 })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.set(0, 0.12, 0);
    scene.add(ring2);

    // Ambient floating particles
    const pCount = 160;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 44;
      pPos[i * 3 + 1] = 0.6 + Math.random() * 12;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x60a5fa, size: 0.13, transparent: true, opacity: 0.65 })
    );
    scene.add(particles);

    // Spawn 3D Vehicles
    const truck = createSemiTruck();
    truck.position.set(0, 0, -4);
    scene.add(truck);

    const agv1 = createAGV();
    agv1.position.set(3.6, 0, 12);
    agv1.rotation.y = Math.PI;
    scene.add(agv1);

    const forklift = createForklift();
    forklift.position.set(3.6, 0, -10);
    forklift.rotation.y = Math.PI;
    scene.add(forklift);

    const shuttle = createShuttlePod();
    shuttle.position.set(-3.6, 0, 4);
    scene.add(shuttle);

    const agv2 = createAGV();
    agv2.position.set(-3.6, 0, -18);
    scene.add(agv2);

    const drone = createDrone();
    drone.position.set(0, 6.8, 4);
    scene.add(drone);

    // Mouse parallax
    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animate loop
    const clock = new THREE.Clock();
    let rafId;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Move truck forward along center lane
      truck.position.z += dt * 5.2;
      if (truck.position.z > 24) truck.position.z = -24;
      truck.userData.wheels.forEach((w) => { w.rotation.x += dt * 9; });

      // Move shuttle & agv2 along left lane
      shuttle.position.z += dt * 4.4;
      if (shuttle.position.z > 24) shuttle.position.z = -24;
      shuttle.userData.wheels.forEach((w) => { w.rotation.x += dt * 8; });

      agv2.position.z += dt * 3.8;
      if (agv2.position.z > 24) agv2.position.z = -24;
      agv2.userData.wheels.forEach((w) => { w.rotation.x += dt * 9; });
      agv2.userData.dome.rotation.y += dt * 6;

      // Move agv1 & forklift opposite direction along right lane
      agv1.position.z -= dt * 4.6;
      if (agv1.position.z < -24) agv1.position.z = 24;
      agv1.userData.wheels.forEach((w) => { w.rotation.x += dt * 9; });
      agv1.userData.dome.rotation.y += dt * 6;

      forklift.position.z -= dt * 3.1;
      if (forklift.position.z < -24) forklift.position.z = 24;
      forklift.userData.wheels.forEach((w) => { w.rotation.x += dt * 7; });
      forklift.userData.beacon.material.emissiveIntensity = 0.7 + Math.abs(Math.sin(t * 7)) * 1.4;

      // Aerial drone figure-8 patrol
      drone.position.x = Math.sin(t * 0.7) * 6.4;
      drone.position.z = Math.sin(t * 1.4) * 5.2;
      drone.position.y = 6.9 + Math.sin(t * 2.2) * 0.35;
      drone.rotation.z = Math.cos(t * 0.7) * -0.14;
      drone.userData.rotors.forEach((r, idx) => { r.rotation.y += dt * (idx % 2 === 0 ? 32 : -32); });

      // Floating NEXGILE logo & rings
      logoPlane.position.y = 5.15 + Math.sin(t * 1.2) * 0.18;
      logoPlane.lookAt(camera.position.x, logoPlane.position.y, camera.position.z);
      ring1.rotation.z = t * 0.4;
      ring1.scale.setScalar(1 + Math.sin(t * 1.6) * 0.04);
      ring2.rotation.z = -t * 0.25;
      particles.rotation.y = t * 0.03;

      // Smooth cinematic orbit + pointer parallax
      const targetX = Math.sin(t * 0.16) * 4.5 + 12.2 + pointer.x * 2.2;
      const targetY = 8.4 + Math.sin(t * 0.25) * 0.5 - pointer.y * 1.2;
      const targetZ = 15.8 + Math.cos(t * 0.14) * 1.8;
      camera.position.x += (targetX - camera.position.x) * 0.03;
      camera.position.y += (targetY - camera.position.y) * 0.03;
      camera.position.z += (targetZ - camera.position.z) * 0.03;
      camera.lookAt(0, 2.0, -0.5);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className={`relative bg-gradient-to-br from-[#060c1b] via-[#0f172a] to-[#1e3a8a] flex items-center justify-center ${className}`}>
        <div className="text-center text-white px-6">
          <p className="text-3xl font-black tracking-widest">NEXGILE</p>
          <p className="text-xs text-blue-300 tracking-[0.25em] mt-1">FACTORYIQ PORTAL</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      {showOverlayTitle && (
        <div className="pointer-events-none absolute top-5 left-5 right-5 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5 bg-slate-950/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-sky-400/30">
            <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            <span className="text-[11px] font-semibold tracking-wider text-sky-200 uppercase">
              Live 3D Fleet · NEXGILE Smart Factory
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
