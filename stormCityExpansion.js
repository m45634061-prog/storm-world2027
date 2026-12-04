
import * as THREE from "three";

export function createStormCityExpansion(scene, options = {}) {
  const offsetX = options.offsetX ?? 300;

  const world = new THREE.Group();
  scene.add(world);

  const roads = [];
  const cars = [];
  const pedestrians = [];
  const buildingColliders = [];
  const signals = [];

  const roadPositions = [-112, -80, -48, -16, 16, 48, 80, 112];
  const roadLength = 260;
  const roadWidth = 9;
  const sidewalkWidth = 2.5;
  const sidewalkOffset = 6.1;
  const minX = offsetX - 130;
  const maxX = offsetX + 130;
  const minZ = -130;
  const maxZ = 130;

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x30383b,
    roughness: 0.92
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xb9bdb3,
    roughness: 0.9
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x777f7c
  });

  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xe8e3c8,
    roughness: 0.8
  });

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x315d3b,
    roughness: 1
  });

  const buildingMats = [
    0x788d91, 0x9baba5, 0x526c70,
    0xc3bba8, 0x737f83, 0x416e65,
    0x9c8978, 0x536779
  ].map(color => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.68,
    metalness: 0.12
  }));

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x9bd9d8,
    emissive: 0x183b3b,
    metalness: 0.3,
    roughness: 0.25
  });

  function box(w, h, d, material, x, y, z, parent = world) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    return mesh;
  }

  function makeRoad(axis, position) {
    if (axis === "x") {
      box(roadLength, 0.14, roadWidth, roadMat, offsetX, 0.05, position);
      roads.push({ axis, position });

      for (const side of [-1, 1]) {
        const z = position + side * sidewalkOffset;

        for (let i = 0; i < roadPositions.length - 1; i++) {
          const a = offsetX + roadPositions[i] + 5;
          const b = offsetX + roadPositions[i + 1] - 5;
          const length = b - a;

          if (length > 0) {
            box(length, 0.22, sidewalkWidth,
              sidewalkMat, (a + b) / 2, 0.11, z);

            box(length, 0.25, 0.18,
              curbMat, (a + b) / 2, 0.12, z + side * 1.3);
          }
        }
      }

      for (let x = minX + 5; x < maxX - 3; x += 10) {
        box(4, 0.025, 0.12, lineMat, x, 0.14, position);
      }
    } else {
      box(roadWidth, 0.14, roadLength, roadMat, position + offsetX, 0.05, 0);
      roads.push({ axis, position: position + offsetX });

      for (const side of [-1, 1]) {
        const x = position + offsetX + side * sidewalkOffset;

        for (let i = 0; i < roadPositions.length - 1; i++) {
          const a = roadPositions[i] + 5;
          const b = roadPositions[i + 1] - 5;
          const length = b - a;

          if (length > 0) {
            box(sidewalkWidth, 0.22, length,
              sidewalkMat, x, 0.11, (a + b) / 2);

            box(0.18, 0.25, length,
              curbMat, x + side * 1.3, 0.12, (a + b) / 2);
          }
        }
      }

      for (let z = minZ + 5; z < maxZ - 3; z += 10) {
        box(0.12, 0.025, 4, lineMat, position + offsetX, 0.14, z);
      }
    }
  }

  // أرض المدينة
  box(
    290, 0.2, 290,
    grassMat,
    offsetX, -0.12, 0
  );

  // شبكة الشوارع المنظمة: 16 شارعاً رئيسياً وفرعياً
  for (const p of roadPositions) {
    makeRoad("x", p);
    makeRoad("z", p);
  }

  // مبانٍ داخل الأحياء، بعيداً عن الطرق
  for (let xi = 0; xi < roadPositions.length - 1; xi++) {
    for (let zi = 0; zi < roadPositions.length - 1; zi++) {
      const cx = offsetX +
        (roadPositions[xi] + roadPositions[xi + 1]) / 2;

      const cz =
        (roadPositions[zi] + roadPositions[zi + 1]) / 2;

      const width = 11 + Math.random() * 5;
      const depth = 11 + Math.random() * 5;
      const height = 10 + Math.random() * 25;

      const material =
        buildingMats[Math.floor(Math.random() * buildingMats.length)];

      const building = box(
        width, height, depth,
        material, cx, height / 2, cz
      );

      buildingColliders.push({
        x: cx,
        z: cz,
        halfW: width / 2 + 0.5,
        halfD: depth / 2 + 0.5
      });

      // نوافذ الواجهة الأمامية
      for (let y = 3; y < height - 1; y += 3.5) {
        for (let x = -width / 2 + 2; x < width / 2 - 1; x += 3) {
          box(
            1.25, 1.4, 0.1,
            windowMat,
            cx + x, y, cz - depth / 2 - 0.06
          );
        }
      }

      // سقف المبنى
      box(
        width + 0.3, 0.35, depth + 0.3,
        curbMat, cx, height + 0.12, cz
      );
    }
  }

  // ممرات المشاة عند التقاطعات
  const crosswalkMat = new THREE.MeshStandardMaterial({
    color: 0xf0eee3
  });

  for (const x of roadPositions) {
    for (const z of roadPositions) {
      const worldX = offsetX + x;

      for (let i = -3; i <= 3; i++) {
        box(
          0.8, 0.035, 5.5,
          crosswalkMat,
          worldX + i * 1.15,
          0.16,
          z - 6.5
        );
      }

      // عمود إشارة المرور
      const poleX = worldX + 6.1;
      const poleZ = z - 6.1;

      box(0.16, 4.8, 0.16, curbMat, poleX, 2.4, poleZ);
      box(0.85, 2.1, 0.65, roadMat, poleX, 5.5, poleZ);

      const lampMaterials = [
        new THREE.MeshStandardMaterial({
          color: 0xff3030,
          emissive: 0xff0000,
          emissiveIntensity: 0.9
        }),
        new THREE.MeshStandardMaterial({
          color: 0xffc52e,
          emissive: 0xffaa00,
          emissiveIntensity: 0.9
        }),
        new THREE.MeshStandardMaterial({
          color: 0x28dc75,
          emissive: 0x00ff55,
          emissiveIntensity: 0.9
        })
      ];

      const lamps = lampMaterials.map((mat, index) =>
        box(
          0.35, 0.35, 0.12,
          mat,
          poleX, 6.15 - index * 0.55, poleZ - 0.36
        )
      );

      signals.push({
        x: worldX,
        z,
        lamps
      });
    }
  }

  // سيارات متنوعة
  const carColors = [
    0x00bf62, 0xe8e8e8, 0x263b65,
    0xd6a52e, 0x9c4242, 0x333333,
    0x527e9c
  ];

  function makeCar(axis, lane, direction, index) {
    const car = new THREE.Group();
    const color = carColors[index % carColors.length];

    const bodyMat = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.35,
      roughness: 0.4
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x9ecbd0,
      metalness: 0.35,
      roughness: 0.2
    });

    box(1.9, 0.8, 3.8, bodyMat, 0, 0.8, 0, car);
    box(1.55, 0.7, 1.9, glassMat, 0, 1.45, -0.2, car);

    // المصابيح الأمامية
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffd5,
      emissive: 0x665522
    });

    box(0.35, 0.2, 0.08, lampMat, -0.55, 0.85, -1.94, car);
    box(0.35, 0.2, 0.08, lampMat, 0.55, 0.85, -1.94, car);

    const wheelsMat = new THREE.MeshStandardMaterial({
      color: 0x17191b,
      roughness: 1
    });

    for (const x of [-1, 1]) {
      for (const z of [-1.2, 1.2]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12),
          wheelsMat
        );

        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.4, z);
        car.add(wheel);
      }
    }

    const fixed = lane;
    const start = -120 + Math.random() * 240;

    if (axis === "x") {
      car.position.set(
        offsetX + start,
        0,
        fixed
      );

      car.rotation.y = direction > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      car.position.set(
        fixed,
        0,
        start
      );

      car.rotation.y = direction > 0 ? Math.PI : 0;
    }

    world.add(car);

    cars.push({
      object: car,
      axis,
      fixed,
      direction,
      speed: 8 + Math.random() * 5
    });
  }

  let carIndex = 0;

  for (const p of roadPositions) {
    const x = offsetX + p;

    makeCar("x", p - 2, 1, carIndex++);
    makeCar("x", p + 2, -1, carIndex++);
    makeCar("z", x - 2, -1, carIndex++);
    makeCar("z", x + 2, 1, carIndex++);
  }

  // أشجار على الأرصفة
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x60442c
  });

  const leavesMat = new THREE.MeshStandardMaterial({
    color: 0x287a43,
    roughness: 1
  });

  function makeTree(x, z) {
    box(0.45, 2.2, 0.45, trunkMat, x, 1.1, z);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 10, 8),
      leavesMat
    );

    leaves.position.set(x, 3.1, z);
    leaves.castShadow = true;
    world.add(leaves);
  }

  for (const p of roadPositions) {
    for (const side of [-1, 1]) {
      for (let z = -105; z <= 105; z += 22) {
        makeTree(offsetX + p + side * 8.5, z);
      }

      for (let x = -105; x <= 105; x += 22) {
        makeTree(offsetX + x, p + side * 8.5);
      }
    }
  }

  // أشخاص يمشون على الأرصفة فقط
  const skinColors = [0xd9a17c, 0x9a6247, 0xf0c6a0];
  const clothes = [
    0x00bf62, 0x263b65, 0x9a4b5b,
    0xd5a52b, 0xeeeeee, 0x333333
  ];

  function makePerson(index) {
    const person = new THREE.Group();

    const skin = new THREE.MeshStandardMaterial({
      color: skinColors[index % skinColors.length]
    });

    const outfit = new THREE.MeshStandardMaterial({
      color: clothes[index % clothes.length]
    });

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 0.65, 4, 8),
      outfit
    );

    torso.position.y = 1.15;
    person.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 12, 12),
      skin
    );

    head.position.y = 1.85;
    person.add(head);

    const legMat = new THREE.MeshStandardMaterial({
      color: 0x242a30
    });

    const legs = [];

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.11, 0.55, 3, 6),
        legMat
      );

      leg.position.set(side * 0.13, 0.45, 0);
      person.add(leg);
      legs.push(leg);
    }

    const alongX = index % 2 === 0;
    const road = roadPositions[index % roadPositions.length];
    const side = index % 4 < 2 ? -1 : 1;

    if (alongX) {
      person.position.set(
        offsetX - 115 + Math.random() * 230,
        0,
        road + side * sidewalkOffset
      );
    } else {
      person.position.set(
        offsetX + road + side * sidewalkOffset,
        0,
        -115 + Math.random() * 230
      );
    }

    world.add(person);

    pedestrians.push({
      object: person,
      legs,
      axis: alongX ? "x" : "z",
      direction: index % 2 === 0 ? 1 : -1,
      phase: Math.random() * 6,
      speed: 0.8 + Math.random() * 0.5
    });
  }

  for (let i = 0; i < 48; i++) {
    makePerson(i);
  }

  // توقيت الإشارات وحركة المرور
  function update(delta, elapsed = 0) {
    const cycle = elapsed % 20;

    const xGreen = cycle >= 10 && cycle < 18;
    const zGreen = cycle < 8;

    for (const signal of signals) {
      const xMat = signal.lamps[0].material;
      const yMat = signal.lamps[1].material;
      const zMat = signal.lamps[2].material;

      const yellowPhase = (cycle >= 8 && cycle < 10) ||
        (cycle >= 18);

      xMat.emissiveIntensity = xGreen ? 1.8 : 0.12;
      yMat.emissiveIntensity = yellowPhase ? 1.8 : 0.12;
      zMat.emissiveIntensity = zGreen ? 1.8 : 0.12;
    }

    for (const car of cars) {
      const position = car.object.position;
      const isGreen = car.axis === "x" ? xGreen : zGreen;

      let current = car.axis === "x"
        ? position.x - offsetX
        : position.z;

      let nextIntersection = null;

      for (const p of roadPositions) {
        const distance = (p - current) * car.direction;

        if (distance > 0 && distance < 18) {
          if (nextIntersection === null || distance < nextIntersection.distance) {
            nextIntersection = { distance, position: p };
          }
        }
      }

      let speed = car.speed;

      if (nextIntersection && !isGreen &&
          nextIntersection.distance < 8) {
        speed = 0;
      }

      if (car.axis === "x") {
        position.x += speed * car.direction * delta;

        if (position.x > maxX) position.x = minX;
        if (position.x < minX) position.x = maxX;
      } else {
        position.z += speed * car.direction * delta;

        if (position.z > maxZ) position.z = minZ;
        if (position.z < minZ) position.z = maxZ;
      }
    }

    for (const person of pedestrians) {
      const p = person.object;
      person.phase += delta * 7;

      const movement = person.speed * person.direction * delta;

      if (person.axis === "x") {
        p.position.x += movement;
        p.rotation.y = person.direction > 0 ? -Math.PI / 2 : Math.PI / 2;

        if (p.position.x > maxX - 4) person.direction = -1;
        if (p.position.x < minX + 4) person.direction = 1;
      } else {
        p.position.z += movement;
        p.rotation.y = person.direction > 0 ? Math.PI : 0;

        if (p.position.z > maxZ - 4) person.direction = -1;
        if (p.position.z < minZ + 4) person.direction = 1;
      }

      p.position.y = Math.abs(Math.sin(person.phase)) * 0.035;

      person.legs[0].rotation.x = Math.sin(person.phase) * 0.45;
      person.legs[1].rotation.x = -Math.sin(person.phase) * 0.45;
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
