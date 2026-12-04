
import * as THREE from "three";

export function createStormCityExpansion(scene, options = {}) {
  const offsetX = options.offsetX ?? 300;
  const world = new THREE.Group();
  world.position.x = offsetX;
  scene.add(world);

  const roads = [];
  const cars = [];
  const pedestrians = [];
  const signals = [];
  const buildingColliders = [];

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x30383b, roughness: 0.92
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xb9c1b9, roughness: 0.95
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xe0e5dc, roughness: 0.9
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1df, roughness: 0.85
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x83c9ca, emissive: 0x173d40,
    metalness: 0.35, roughness: 0.2
  });
  const darkGlassMat = new THREE.MeshStandardMaterial({
    color: 0x183b40, metalness: 0.35, roughness: 0.24
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: 0x00a957, metalness: 0.2, roughness: 0.5
  });
  const buildingMats = [
    0x78969a, 0x9caaa6, 0x526e70, 0xc3bca8,
    0x7e898c, 0x4b7770, 0x9caaa0, 0x657d88
  ].map(color => new THREE.MeshStandardMaterial({
    color, roughness: 0.66, metalness: 0.14
  }));

  function addBox(parent, w, h, d, material, x, y, z) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d), material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addGround(width, depth, x, z) {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({
        color: 0x477d58, roughness: 1
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(x, -0.09, z);
    ground.receiveShadow = true;
    world.add(ground);
  }

  // أرضية المنطقة الجديدة والطريق الذي يصلها بالمدينة الحالية.
  addGround(290, 290, 0, 0);
  addGround(140, 34, -185, 17.5);

  const connector = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 10),
    roadMat
  );
  connector.rotation.x = -Math.PI / 2;
  connector.position.set(-185, 0.025, 17.5);
  connector.receiveShadow = true;
  world.add(connector);

  for (const side of [-1, 1]) {
    const pavement = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 3),
      sidewalkMat
    );
    pavement.rotation.x = -Math.PI / 2;
    pavement.position.set(-185, 0.035, 17.5 + side * 7);
    world.add(pavement);
  }

  // شبكة المدينة: 9 شوارع أفقية و9 عمودية.
  for (let i = -4; i <= 4; i++) {
    const p = i * 30;

    const horizontal = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 10), roadMat
    );
    horizontal.rotation.x = -Math.PI / 2;
    horizontal.position.set(0, 0.025, p);
    horizontal.receiveShadow = true;
    world.add(horizontal);

    const vertical = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 260), roadMat
    );
    vertical.rotation.x = -Math.PI / 2;
    vertical.position.set(p, 0.026, 0);
    vertical.receiveShadow = true;
    world.add(vertical);

    roads.push({ axis: "x", position: p });
    roads.push({ axis: "z", position: p });

    for (const side of [-1, 1]) {
      const hSidewalk = new THREE.Mesh(
        new THREE.PlaneGeometry(260, 2.7), sidewalkMat
      );
      hSidewalk.rotation.x = -Math.PI / 2;
      hSidewalk.position.set(0, 0.04, p + side * 6.4);
      world.add(hSidewalk);

      const vSidewalk = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 260), sidewalkMat
      );
      vSidewalk.rotation.x = -Math.PI / 2;
      vSidewalk.position.set(p + side * 6.4, 0.041, 0);
      world.add(vSidewalk);

      const hCurb = new THREE.Mesh(
        new THREE.BoxGeometry(260, 0.16, 0.16), curbMat
      );
      hCurb.position.set(0, 0.1, p + side * 5.1);
      world.add(hCurb);

      const vCurb = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 260), curbMat
      );
      vCurb.position.set(p + side * 5.1, 0.1, 0);
      world.add(vCurb);
    }

    // خطوط الطريق المتقطعة.
    for (let q = -120; q <= 120; q += 12) {
      addBox(world, 4.2, 0.025, 0.13, lineMat, q, 0.075, p);
      addBox(world, 0.13, 0.025, 4.2, lineMat, p, 0.076, q);
    }
  }

  // مبانٍ متعددة الارتفاعات والواجهات.
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (gx === 0 && gz === 0) continue;

      const cx = gx * 30 + 14;
      const cz = gz * 30 + 14;
      const width = 9 + Math.random() * 6;
      const depth = 9 + Math.random() * 6;
      const height = 10 + Math.random() * 27;
      const material = buildingMats[
        Math.floor(Math.random() * buildingMats.length)
      ];

      // جسم المبنى هو الجزء الذي يصطدم به اللاعب.
      addBox(
        world, width, height, depth, material,
        cx, height / 2, cz
      );

      buildingColliders.push({
        x: cx + offsetX,
        z: cz,
        halfW: width / 2,
        halfD: depth / 2
      });

      // قاعدة واجهة زجاجية ومدخل زخرفي.
      addBox(
        world, width * 0.56, 2.5, 0.12,
        darkGlassMat, cx, 1.45, cz - depth / 2 - 0.07
      );
      addBox(
        world, 2.1, 3.15, 0.2,
        curbMat, cx, 1.58, cz - depth / 2 - 0.17
      );
      addBox(
        world, 1.55, 2.75, 0.08,
        glassMat, cx, 1.48, cz - depth / 2 - 0.29
      );

      // نوافذ الطوابق.
      for (let floor = 1; floor * 3 < height - 1; floor++) {
        for (let col = -1; col <= 1; col++) {
          addBox(
            world, 1.25, 1.45, 0.08, glassMat,
            cx + col * 2.35,
            floor * 3,
            cz - depth / 2 - 0.09
          );
        }
      }

      // شريط علوي وسطح المبنى.
      addBox(
        world, width + 0.3, 0.22, depth + 0.3,
        emeraldMat, cx, height + 0.11, cz
      );

      // وحدات سطح صغيرة.
      addBox(
        world, width * 0.28, 0.85, depth * 0.25,
        darkGlassMat, cx, height + 0.55, cz
      );

      // شرفات أمامية في بعض المباني.
      if ((gx + gz) % 2 === 0) {
        for (let y = 5; y < height - 2; y += 5) {
          addBox(
            world, width * 0.72, 0.12, 0.8,
            curbMat, cx, y, cz - depth / 2 - 0.45
          );
          addBox(
            world, width * 0.72, 0.42, 0.07,
            darkGlassMat, cx, y + 0.25,
            cz - depth / 2 - 0.82
          );
        }
      }
    }
  }

  // إشارات مرور تتبدل ألوانها بالتوقيت.
  const signalPositions = [];
  for (let x = -3; x <= 3; x += 2) {
    for (let z = -3; z <= 3; z += 2) {
      signalPositions.push([x * 30 + 6.8, z * 30 + 6.8]);
    }
  }

  for (const [x, z] of signalPositions) {
    const signal = new THREE.Group();
    addBox(signal, 0.16, 5.2, 0.16, darkGlassMat, 0, 2.6, 0);
    addBox(signal, 0.82, 2.2, 0.55, darkGlassMat, 0, 5.9, 0);

    const lamps = [];
    for (let i = 0; i < 3; i++) {
      const colors = [0xff3030, 0xffc52e, 0x28dc75];
      const material = new THREE.MeshStandardMaterial({
        color: colors[i],
        emissive: colors[i],
        emissiveIntensity: 0.08
      });
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 12, 10), material
      );
      lamp.position.set(0, 6.55 - i * 0.65, -0.3);
      signal.add(lamp);
      lamps.push(material);
    }

    signal.position.set(x, 0, z);
    world.add(signal);
    signals.push({ lamps, offset: Math.random() * 12 });
  }

  // سيارات بأشكال أوضح، مع عجلات ومصابيح.
  const carColors = [
    0x00a957, 0xe7e8e4, 0x263b65,
    0xd6a52e, 0x9c4242, 0x71858a
  ];

  function createCar(index) {
    const car = new THREE.Group();
    const color = carColors[index % carColors.length];
    const bodyMat = new THREE.MeshStandardMaterial({
      color, metalness: 0.32, roughness: 0.34
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x202426, roughness: 0.95
    });

    addBox(car, 2.1, 0.72, 4, bodyMat, 0, 0.72, 0);
    addBox(car, 1.65, 0.78, 2.15, glassMat, 0, 1.42, -0.1);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.34, 0.18, 12),
          wheelMat
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * 1.06, 0.38, sz * 1.25);
        car.add(wheel);
      }
    }

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff4cf,
      emissive: 0xffd98a,
      emissiveIntensity: 0.45
    });
    for (const sx of [-0.68, 0.68]) {
      addBox(car, 0.34, 0.15, 0.06, lampMat, sx, 0.83, -2.02);
    }

    return car;
  }

  // سيارات على مسارات أفقية وعمودية، لا تتجول خارج الشوارع.
  for (let i = 0; i < 24; i++) {
    const axis = i % 2 === 0 ? "x" : "z";
    const laneIndex = Math.floor(i / 2) % 7;
    const roadPosition = (laneIndex - 3) * 30;
    const direction = i % 4 < 2 ? 1 : -1;
    const car = createCar(i);

    if (axis === "x") {
      car.position.set(
        -118 + Math.random() * 236,
        0,
        roadPosition + (direction > 0 ? -2.2 : 2.2)
      );
      car.rotation.y = direction > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      car.position.set(
        roadPosition + (direction > 0 ? 2.2 : -2.2),
        0,
        -118 + Math.random() * 236
      );
      car.rotation.y = direction > 0 ? 0 : Math.PI;
    }

    world.add(car);
    cars.push({
      object: car,
      axis,
      direction,
      speed: 5 + Math.random() * 3,
      lane: roadPosition
    });
  }

  // أشخاص بأجسام وأطراف واضحة، يمشون على الأرصفة.
  const skinColors = [0xd9a17c, 0x9a6247, 0xf0c6a0, 0x704936];
  const clothes = [
    0x00a957, 0x263b65, 0x9a4b5b,
    0xd5a52b, 0x657b86, 0xddddda
  ];

  for (let i = 0; i < 52; i++) {
    const person = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({
      color: skinColors[i % skinColors.length], roughness: 0.9
    });
    const outfit = new THREE.MeshStandardMaterial({
      color: clothes[i % clothes.length], roughness: 0.85
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x303638, roughness: 0.9
    });

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.27, 0.62, 5, 9), outfit
    );
    torso.position.y = 1.18;
    person.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 12), skin
    );
    head.scale.set(0.9, 1.08, 0.92);
    head.position.y = 1.93;
    person.add(head);

    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.34, 1.48, 0);
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.085, 0.42, 4, 7), outfit
      );
      upper.position.y = -0.25;
      arm.add(upper);
      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 7), skin
      );
      hand.position.y = -0.52;
      arm.add(hand);
      person.add(arm);
      arms.push(arm);
    }

    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.83, 0);
      const lower = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.095, 0.48, 4, 7), dark
      );
      lower.position.y = -0.27;
      leg.add(lower);
      person.add(leg);
      legs.push(leg);
    }

    const axis = i % 2 === 0 ? "x" : "z";
    const roadIndex = Math.floor(Math.random() * 9) - 4;
    const roadPosition = roadIndex * 30;
    const side = Math.random() < 0.5 ? -1 : 1;

    if (axis === "x") {
      person.position.set(
        -115 + Math.random() * 230,
        0,
        roadPosition + side * 6.8
      );
    } else {
      person.position.set(
        roadPosition + side * 6.8,
        0,
        -115 + Math.random() * 230
      );
    }

    world.add(person);
    pedestrians.push({
      object: person,
      axis,
      direction: Math.random() < 0.5 ? -1 : 1,
      speed: 0.65 + Math.random() * 0.55,
      arms,
      legs,
      phase: Math.random() * 6
    });
  }

  // أشجار متنوعة على أطراف الأرصفة.
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x684a32, roughness: 1
  });
  const leafMats = [0x287b49, 0x328a4f, 0x1f7040].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.96 })
  );

  for (let i = -4; i <= 4; i++) {
    for (const side of [-1, 1]) {
      for (let n = -3; n <= 3; n++) {
        const x = i * 30 + side * 9.2;
        const z = n * 30 + (side > 0 ? 10 : -10);
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.2, 2.2, 7), trunkMat
        );
        trunk.position.set(x, 1.1, z);
        world.add(trunk);

        const crown = new THREE.Group();
        for (let k = 0; k < 4; k++) {
          const leaf = new THREE.Mesh(
            new THREE.SphereGeometry(0.85, 10, 8),
            leafMats[(i + n + k + 30) % leafMats.length]
          );
          leaf.position.set(
            (k % 2) * 0.55 - 0.25,
            0.1 + Math.floor(k / 2) * 0.45,
            (k % 3) * 0.2
          );
          leaf.scale.set(1, 0.85, 0.95);
          crown.add(leaf);
        }
        crown.position.set(x, 2.55, z);
        world.add(crown);
      }
    }
  }

  function update(delta, elapsed = 0) {
    // حركة السيارات ضمن حدود الشوارع.
    for (const car of cars) {
      const p = car.object.position;
      const distance = car.speed * car.direction * delta;

      if (car.axis === "x") {
        p.x += distance;
        if (p.x > 125) p.x = -125;
        if (p.x < -125) p.x = 125;
      } else {
        p.z += distance;
        if (p.z > 125) p.z = -125;
        if (p.z < -125) p.z = 125;
      }
    }

    // دورة إشارات المرور: أحمر، ثم أخضر، ثم أصفر.
    for (const signal of signals) {
      const phase = (elapsed + signal.offset) % 12;
      const active = phase < 5 ? 0 : phase < 10 ? 2 : 1;
      signal.lamps.forEach((material, index) => {
        material.emissiveIntensity = index === active ? 1.5 : 0.06;
      });
    }

    // المشاة يلتزمون بالأرصفة ويتحركون ذهاباً وإياباً.
    for (const person of pedestrians) {
      const p = person.object.position;
      person.phase += delta * 5;
      const step = Math.sin(person.phase) * 0.55;

      if (person.axis === "x") {
        p.x += person.direction * person.speed * delta;
        if (p.x > 118 || p.x < -118) person.direction *= -1;
      } else {
        p.z += person.direction * person.speed * delta;
        if (p.z > 118 || p.z < -118) person.direction *= -1;
      }

      person.object.rotation.y =
        person.axis === "x"
          ? (person.direction > 0 ? -Math.PI / 2 : Math.PI / 2)
          : (person.direction > 0 ? 0 : Math.PI);

      person.arms[0].rotation.x = step;
      person.arms[1].rotation.x = -step;
      person.legs[0].rotation.x = -step * 0.8;
      person.legs[1].rotation.x = step * 0.8;
      person.object.position.y = Math.abs(Math.sin(person.phase * 2)) * 0.025;
    }
  }

  return {
    world,
    roads,
    cars,
    pedestrians,
    signals,
    buildingColliders,
    update
  };
}
