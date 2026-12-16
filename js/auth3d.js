
(function initAuth3D() {
  "use strict";

  const canvas = document.getElementById("auth3dCanvas");
  const backdrop = canvas && canvas.parentElement;

  if (!canvas || !backdrop || typeof THREE === "undefined") return;

  const reduceMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
  } catch (error) {
    console.warn("CHARDHO GO+ 3D background unavailable:", error);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  camera.position.set(0, 0, 11);
  camera.lookAt(0, 0, 0);

  // -----------------------------------------
  // LIGHTING
  // -----------------------------------------

  scene.add(
    new THREE.AmbientLight(0x91baff, 0.9)
  );

  const goldLight = new THREE.PointLight(0xffb30f, 2.2, 25);
  goldLight.position.set(-4, 3, 3);
  scene.add(goldLight);

  const greenLight = new THREE.PointLight(0x1f9d6b, 2, 25);
  greenLight.position.set(4, -2, 2);
  scene.add(greenLight);

  const blueLight = new THREE.PointLight(0x427bff, 2.5, 30);
  blueLight.position.set(0, 4, -3);
  scene.add(blueLight);

  // -----------------------------------------
  // ORIGINAL CHARDHO GO+ VEHICLE IMAGES
  // -----------------------------------------

  const vehicleGroup = new THREE.Group();
  scene.add(vehicleGroup);

  const textureLoader = new THREE.TextureLoader();

  const vehicles = [
    {
      name: "bike",
      path: "assets/bike.png",
      x: -4.1,
      y: 0.2,
      z: -1.8,
      width: 3.1,
      height: 2.2,
      rotation: -0.08,
      speed: 0.55
    },
    {
      name: "car",
      path: "assets/car.png",
      x: 0,
      y: -0.7,
      z: -2.5,
      width: 4.1,
      height: 2.5,
      rotation: 0.025,
      speed: 0.38
    },
    {
      name: "auto",
      path: "assets/auto (1).png",
      x: 4.1,
      y: 0.3,
      z: -1.8,
      width: 3.2,
      height: 2.3,
      rotation: 0.08,
      speed: 0.48
    }
  ];

  const vehicleMeshes = [];

  vehicles.forEach((vehicle, index) => {
    textureLoader.load(
      vehicle.path,
      function (texture) {
        texture.encoding = THREE.sRGBEncoding;
        texture.anisotropy = Math.min(
          renderer.capabilities.getMaxAnisotropy(),
          4
        );

        const geometry = new THREE.PlaneGeometry(
          vehicle.width,
          vehicle.height
        );

        const material = new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          side: THREE.DoubleSide,
          color: 0xffffff
        });

        const mesh = new THREE.Mesh(geometry, material);

        mesh.position.set(
          vehicle.x,
          vehicle.y,
          vehicle.z
        );

        mesh.rotation.z = vehicle.rotation;

        mesh.userData = {
          originalX: vehicle.x,
          originalY: vehicle.y,
          speed: vehicle.speed,
          phase: index * 2.1
        };

        vehicleGroup.add(mesh);
        vehicleMeshes.push(mesh);
      },
      undefined,
      function (error) {
        console.warn(
          "Unable to load vehicle image:",
          vehicle.path,
          error
        );
      }
    );
  });

  // -----------------------------------------
  // 3D GOLD AND GREEN ORBIT RINGS
  // -----------------------------------------

  const orbitGroup = new THREE.Group();
  scene.add(orbitGroup);

  const orbitSettings = [
    {
      radius: 3.3,
      color: 0xffb30f,
      opacity: 0.30,
      rotation: 0.35
    },
    {
      radius: 4.6,
      color: 0x3e8cff,
      opacity: 0.19,
      rotation: -0.45
    },
    {
      radius: 5.8,
      color: 0x1fce91,
      opacity: 0.14,
      rotation: 0.65
    }
  ];

  const orbitMeshes = [];

  orbitSettings.forEach((item, index) => {
    const geometry = new THREE.TorusGeometry(
      item.radius,
      0.012,
      8,
      160
    );

    const material = new THREE.MeshBasicMaterial({
      color: item.color,
      transparent: true,
      opacity: item.opacity
    });

    const ring = new THREE.Mesh(geometry, material);

    ring.rotation.x = 0.75 + index * 0.25;
    ring.rotation.y = item.rotation;
    ring.position.z = -4 - index * 0.5;

    orbitGroup.add(ring);
    orbitMeshes.push(ring);
  });

  // -----------------------------------------
  // STAR PARTICLES
  // -----------------------------------------

  const starCount = 180;

  const starGeometry = new THREE.BufferGeometry();

  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);

  const gold = new THREE.Color(0xffc84b);
  const blue = new THREE.Color(0x83b5ff);
  const green = new THREE.Color(0x4de0a3);

  for (let i = 0; i < starCount; i++) {
    const i3 = i * 3;

    starPositions[i3] = (Math.random() - 0.5) * 23;
    starPositions[i3 + 1] = (Math.random() - 0.5) * 15;
    starPositions[i3 + 2] = (Math.random() - 0.5) * 12 - 4;

    const choice = Math.random();

    const selectedColor =
      choice < 0.55 ? gold :
      choice < 0.8 ? blue :
      green;

    starColors[i3] = selectedColor.r;
    starColors[i3 + 1] = selectedColor.g;
    starColors[i3 + 2] = selectedColor.b;

    starSizes[i] = Math.random() * 0.055 + 0.018;
  }

  starGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(starPositions, 3)
  );

  starGeometry.setAttribute(
    "color",
    new THREE.BufferAttribute(starColors, 3)
  );

  const starMaterial = new THREE.PointsMaterial({
    size: 0.075,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false
  });

  const stars = new THREE.Points(
    starGeometry,
    starMaterial
  );

  scene.add(stars);

  // -----------------------------------------
  // SOFT GLOW PARTICLES
  // -----------------------------------------

  const glowCount = 45;
  const glowGeometry = new THREE.BufferGeometry();
  const glowPositions = new Float32Array(glowCount * 3);

  for (let i = 0; i < glowCount; i++) {
    glowPositions[i * 3] = (Math.random() - 0.5) * 18;
    glowPositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
    glowPositions[i * 3 + 2] = Math.random() * 4 - 5;
  }

  glowGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(glowPositions, 3)
  );

  const glowMaterial = new THREE.PointsMaterial({
    color: 0x8bbcff,
    size: 0.12,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });

  const glowParticles = new THREE.Points(
    glowGeometry,
    glowMaterial
  );

  scene.add(glowParticles);

  // -----------------------------------------
  // RESPONSIVE RESIZE
  // -----------------------------------------

  function resize() {
    const width = backdrop.clientWidth;
    const height = backdrop.clientHeight;

    if (!width || !height) return;

    renderer.setSize(width, height, false);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const isMobile = width <= 600;

    vehicleMeshes.forEach((mesh, index) => {
      if (isMobile) {
        mesh.material.opacity = 0.15;

        if (index === 0) {
          mesh.position.x = -2.5;
          mesh.position.y = 1.8;
          mesh.scale.setScalar(0.72);
        }

        if (index === 1) {
          mesh.position.x = 0;
          mesh.position.y = -0.2;
          mesh.scale.setScalar(0.78);
        }

        if (index === 2) {
          mesh.position.x = 2.5;
          mesh.position.y = 1.7;
          mesh.scale.setScalar(0.72);
        }
      } else {
        mesh.material.opacity = 0.22;
        mesh.scale.setScalar(1);

        mesh.position.x = mesh.userData.originalX;
        mesh.position.y = mesh.userData.originalY;
      }
    });

    camera.position.z = isMobile ? 13 : 11;
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(backdrop);

  resize();

  // -----------------------------------------
  // VISIBILITY CONTROL
  // -----------------------------------------

  let visible = true;

  const visibilityObserver = new IntersectionObserver(
    function (entries) {
      visible = entries[0].isIntersecting;
    }
  );

  visibilityObserver.observe(backdrop);

  // -----------------------------------------
  // ANIMATION
  // -----------------------------------------

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    if (!visible || document.hidden) return;

    const time = clock.getElapsedTime();

    if (!reduceMotion) {
      // Floating original vehicle images
      vehicleMeshes.forEach((mesh) => {
        const data = mesh.userData;

        mesh.position.y =
          data.originalY +
          Math.sin(time * data.speed + data.phase) * 0.20;

        mesh.position.x =
          mesh.position.x +
          Math.sin(time * 0.25 + data.phase) * 0.0015;

        mesh.rotation.z =
          Math.sin(time * 0.3 + data.phase) * 0.035;
      });

      // Orbit movement
      orbitMeshes.forEach((ring, index) => {
        ring.rotation.z =
          time * (0.025 + index * 0.012);

        ring.rotation.x =
          0.7 + Math.sin(time * 0.2 + index) * 0.08;
      });

      // Star movement
      const positions = starGeometry.attributes.position.array;

      for (let i = 0; i < starCount; i++) {
        const yIndex = i * 3 + 1;

        positions[yIndex] +=
          Math.sin(time * 0.5 + i) * 0.0015;

        if (positions[yIndex] > 8) {
          positions[yIndex] = -8;
        }
      }

      starGeometry.attributes.position.needsUpdate = true;

      stars.rotation.y = Math.sin(time * 0.08) * 0.08;
      glowParticles.rotation.z = time * 0.008;

      // Gentle camera movement
      camera.position.x = Math.sin(time * 0.12) * 0.18;
      camera.position.y = Math.cos(time * 0.15) * 0.10;
      camera.lookAt(0, 0, 0);
    }

    renderer.render(scene, camera);
  }

  animate();

  // -----------------------------------------
  // CLEANUP
  // -----------------------------------------

  window.addEventListener("beforeunload", function () {
    resizeObserver.disconnect();
    visibilityObserver.disconnect();

    scene.traverse(function (object) {
      if (object.geometry) object.geometry.dispose();

      if (object.material) {
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        materials.forEach(function (material) {
          if (material.map) material.map.dispose();
          material.dispose();
        });
      }
    });

    renderer.dispose();
  });

})();
