(function initAuth3D() {
  "use strict";
  const canvas = document.getElementById("auth3dCanvas");
  const backdrop = canvas && canvas.parentElement;
  if (!backdrop) return;
  if (typeof THREE === "undefined") return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (error) { return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x0b1431, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 2, 8);
  camera.lookAt(0, 0, 0);

  // Lights
  const hemi = new THREE.HemisphereLight(0x88ccff, 0x112244, 0.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.0);
  sun.position.set(5, 10, 5);
  scene.add(sun);
  const accent = new THREE.PointLight(0xffb30f, 2, 20);
  accent.position.set(-4, 2, -4);
  scene.add(accent);
  const leafLight = new THREE.PointLight(0x1f9d6b, 1.5, 15);
  leafLight.position.set(4, 4, -4);
  scene.add(leafLight);

  // Floating auto-rickshaw
  const rickshaw = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.6, 1.0),
    new THREE.MeshStandardMaterial({ color: 0xffb30f, roughness: 0.4, metalness: 0.3 })
  );
  body.castShadow = true;
  rickshaw.add(body);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.09, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x0f1b3d, roughness: 0.6 })
  );
  roof.position.y = 0.58;
  roof.castShadow = true;
  rickshaw.add(roof);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.5, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x1f9d6b, roughness: 0.3, metalness: 0.2 })
  );
  cabin.position.set(0.35, 1.05, 0);
  cabin.castShadow = true;
  rickshaw.add(cabin);

  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.8, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x0f1b3d })
  );
  post.position.set(-0.6, 1.2, 0.5);
  rickshaw.add(post);
  const post2 = post.clone();
  post2.position.set(-0.6, 1.2, -0.5);
  rickshaw.add(post2);

  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 24);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x050a14, roughness: 0.9 });
  [[0.85, 0], [-0.65, 0.6], [-0.65, -0.6]].forEach(([x, z]) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.position.set(x, 0.28, z);
    wheel.rotation.x = Math.PI / 2;
    wheel.castShadow = true;
    rickshaw.add(wheel);
  });

  scene.add(rickshaw);

  // Orbit rings behind the vehicle
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb30f, transparent: true, opacity: 0.15 });
  rickshaw.userData.rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.5 + i * 1.2, 2.7 + i * 1.2, 64),
      ringMat.clone()
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.2;
    scene.add(ring);
    rickshaw.userData.rings.push(ring);
  }

  // Floating particles (city lights)
  const particleCount = 80;
  const particles = new THREE.BufferGeometry();
  const pos = new Float32Array(particleCount * 3);
  const vel = new Float32Array(particleCount);
  const colors = new Float32Array(particleCount * 3);
  const color1 = new THREE.Color(0xffb30f);
  const color2 = new THREE.Color(0x1f9d6b);
  for (let i = 0; i < particleCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 20;
    pos[i * 3 + 1] = Math.random() * 14 - 3;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 20 - 6;
    vel[i] = (Math.random() - 0.5) * 0.015;
    const mix = Math.random();
    colors[i * 3] = color1.r * mix + color2.r * (1 - mix);
    colors[i * 3 + 1] = color1.g * mix + color2.g * (1 - mix);
    colors[i * 3 + 2] = color1.b * mix + color2.b * (1 - mix);
  }
  particles.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  particles.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const particleMat = new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, opacity: 0.8 });
  const particleSystem = new THREE.Points(particles, particleMat);
  scene.add(particleSystem);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = backdrop;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(backdrop);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(backdrop);

  const clock = new THREE.Clock();
  const render = () => {
    requestAnimationFrame(render);
    if (!visible || document.hidden) return;
    const t = clock.getElapsedTime();
    if (!reduceMotion) {
      rickshaw.rotation.y = t * 0.12;
      rickshaw.position.y = 0.1 + Math.sin(t * 1.4) * 0.1;
      rickshaw.position.x = Math.cos(t * 0.6) * 0.1;

      if (rickshaw.userData.rings) {
        rickshaw.userData.rings.forEach((ring, i) => {
          ring.rotation.y = t * (0.2 + i * 0.1);
          ring.material.opacity = 0.1 + Math.sin(t + i) * 0.08;
        });
      }

      const positions = particleSystem.geometry.attributes.position.array;
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3 + 1] += vel[i];
        if (positions[i * 3 + 1] > 14) positions[i * 3 + 1] = -3;
        if (positions[i * 3 + 1] < -3) positions[i * 3 + 1] = 14;
      }
      particleSystem.geometry.attributes.position.needsUpdate = true;
      particleSystem.rotation.y = t * 0.03;

      camera.position.x = Math.sin(t * 0.25) * 0.5;
      camera.lookAt(0, 0, 0);
    }
    renderer.render(scene, camera);
  };
  render();
})();
