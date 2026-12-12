(function initHeroScene() {
  const canvas = document.getElementById("heroCanvas");
  const stage = canvas && canvas.parentElement;
  if (!stage) return;
  if (typeof THREE === "undefined") { stage.classList.add("no-webgl"); return; }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (error) { stage.classList.add("no-webgl"); return; }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x0b1431, 1);
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b1431, 0.18);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 4, 9);
  camera.lookAt(0, 0.5, 0);

  // Lights
  const hemi = new THREE.HemisphereLight(0x88ccff, 0x112244, 0.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(6, 10, 6);
  sun.castShadow = true;
  scene.add(sun);
  const fill = new THREE.PointLight(0xffb30f, 1.5, 20);
  fill.position.set(-5, 2, -5);
  scene.add(fill);
  const accent = new THREE.PointLight(0x1f9d6b, 1, 15);
  accent.position.set(5, 4, -4);
  scene.add(accent);

  // Ground road
  const road = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 4.4, 0.12, 64),
    new THREE.MeshStandardMaterial({ color: 0x121f43, roughness: 0.8, metalness: 0.1 })
  );
  road.rotation.x = Math.PI / 2;
  scene.add(road);

  // Road markings (glowing dashes)
  const dashes = new THREE.Group();
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffb30f });
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.15), dashMat);
    dash.position.set(Math.cos(angle) * 3.3, 0.07, Math.sin(angle) * 3.3);
    dash.rotation.y = -angle + Math.PI / 2;
    dashes.add(dash);
  }
  scene.add(dashes);

  // Floating auto-rickshaw
  const rickshaw = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.65, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xffb30f, roughness: 0.4, metalness: 0.3 })
  );
  body.castShadow = true;
  rickshaw.add(body);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.1, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x0f1b3d, roughness: 0.6 })
  );
  roof.position.y = 0.62;
  roof.castShadow = true;
  rickshaw.add(roof);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.55, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x1f9d6b, roughness: 0.3, metalness: 0.2 })
  );
  cabin.position.set(0.4, 1.12, 0);
  cabin.castShadow = true;
  rickshaw.add(cabin);

  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.9, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f1b3d })
  );
  post.position.set(-0.7, 1.25, 0.55);
  rickshaw.add(post);
  const post2 = post.clone();
  post2.position.set(-0.7, 1.25, -0.55);
  rickshaw.add(post2);

  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  headlight.position.set(0.95, 0.85, 0);
  rickshaw.add(headlight);

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 24);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x050a14, roughness: 0.9 });
  [[0.9, 0], [-0.72, 0.65], [-0.72, -0.65]].forEach(([x, z]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.position.set(x, 0.3, z);
    wheel.rotation.x = Math.PI / 2;
    wheel.castShadow = true;
    rickshaw.add(wheel);
  });

  scene.add(rickshaw);

  // Floating particles (city lights)
  const particleCount = 120;
  const particles = new THREE.BufferGeometry();
  const pos = new Float32Array(particleCount * 3);
  const vel = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 24;
    pos[i * 3 + 1] = Math.random() * 12 - 2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 6;
    vel[i] = (Math.random() - 0.5) * 0.02;
  }
  particles.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const particleMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.8 });
  const particleSystem = new THREE.Points(particles, particleMat);
  scene.add(particleSystem);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = stage;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(stage);

  const clock = new THREE.Clock();
  const render = () => {
    requestAnimationFrame(render);
    if (!visible || document.hidden) return;
    const t = clock.getElapsedTime();
    if (!reduceMotion) {
      // Rickshaw floats and rotates gently
      rickshaw.rotation.y = t * 0.18;
      rickshaw.position.y = 0.15 + Math.sin(t * 1.6) * 0.12;
      rickshaw.position.x = Math.cos(t * 0.7) * 0.15;

      // Road markings rotate
      dashes.rotation.y = -t * 0.4;

      // Particles drift upward
      const positions = particleSystem.geometry.attributes.position.array;
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3 + 1] += vel[i];
        if (positions[i * 3 + 1] > 12) positions[i * 3 + 1] = -2;
        if (positions[i * 3 + 1] < -2) positions[i * 3 + 1] = 12;
      }
      particleSystem.geometry.attributes.position.needsUpdate = true;
      particleSystem.rotation.y = t * 0.05;

      // Subtle camera drift
      camera.position.x = Math.sin(t * 0.3) * 0.6;
      camera.lookAt(0, 0.5, 0);
    }
    renderer.render(scene, camera);
  };
  render();
})();