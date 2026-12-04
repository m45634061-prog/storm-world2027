
import * as THREE from "three";

export function createStormCityExpansion(scene) {
  const world = new THREE.Group();
  scene.add(world);

  const cars = [];
  const people = [];
  const streetLights = [];

  const mat = (color, roughness = 0.8, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const roadMat = mat(0x252d30);
  const pavementMat = mat(0x9a9e98);
  const lineMat = mat(0xe6e3ce);
  const glassMat = mat(0x70bfc7, 0.2, 0.45);
  const greenMat = mat(0x00bf62);
  const darkMat = mat(0x20292b);
  const skinMat = mat(0xc58d68);

  const buildingMats = [
    mat(0x657d82), mat(0x9baba5),
    mat(0x435f61), mat(0xb4a990),
    mat(0x526c70), mat(0x738c80)
  ];

  function addBox(parent, w, h, d, material, x, y, z) {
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

  // الطرق والأرصفة
  for (let i = -5; i <= 5; i++) {
    const p = i * 30;

    addBox(world, 330, 0.12, 11, roadMat, 0, 0.05, p);
    addBox(world, 11, 0.12, 330, roadMat, p, 0.05, 0);

    for (const side of [-1, 1]) {
      addBox(world, 330, 0.2, 2.5, pavementMat,
        0, 0.1, p + side * 7);

      addBox(world, 2.5, 0.2, 330, pavementMat,
        p + side * 7, 0.1, 0);
    }

    // خطوط وسط الطريق
    for (let n = -5; n <= 5; n++) {
      addBox(world, 3, 0.025, 0.13, lineMat,
        n * 27, 0.13, p);

      addBox(world, 0.13, 0.025, 3, lineMat,
        p, 0.13, n * 27);
    }
  }

  // مبانٍ ومحلات ومدارس ومستشفى ومراكز خدمات
  const specialBuildings = [
    { x: 15, z: 15, name: "STORM MALL", color: 0x426c68, h: 19 },
    { x: -45, z: 15, name: "HOSPITAL", color: 0xe5e9e4, h: 16 },
    { x: 75, z: -45, name: "SCHOOL", color: 0xd1b77d, h: 13 },
    { x: -75, z: -75, name: "POLICE", color: 0x344e70, h: 11 },
    { x: 105, z: 75, name: "FIRE STATION", color: 0x9c4a37, h: 11 }
  ];

  function makeBuilding(x, z, special = null) {
    const width = special ? 22 : 10 + Math.random() * 9;
    const depth = special ? 19 : 10 + Math.random() * 9;
    const height = special ? special.h : 9 + Math.random() * 25;

    const material = special
      ? mat(special.color)
      : buildingMats[Math.floor(Math.random() * buildingMats.length)];

    addBox(world, width, height, depth, material,
      x, height / 2, z);

    // واجهة زجاجية
    addBox(world, width * 0.72, height * 0.55, 0.12,
      glassMat, x, height * 0.48, z - depth / 2 - 0.08);

    // نوافذ المبنى
    for (let floor = 1; floor < height / 3; floor++) {
      for (let col = -1; col <= 1; col++) {
        addBox(world, 1.5, 1.35, 0.13, glassMat,
          x + col * 3, floor * 3, z - depth / 2 - 0.16);
      }
    }

    if (special) {
      const signMat = mat(0x00bf62, 0.4, 0.2);
      addBox(world, width * 0.8, 1.1, 0.3,
        signMat, x, height * 0.78, z - depth / 2 - 0.3);
    }
  }

  for (let x = -4; x <= 4; x++) {
    for (let z = -4; z <= 4; z++) {
      const px = x * 30 + 14;
      const pz = z * 30 + 14;

      const special = specialBuildings.find(
        b => b.x === px && b.z === pz
      );

      makeBuilding(px, pz, special || null);
    }
  }

  for (const b of specialBuildings) {
    if (b.x > 120 || b.x < -120) continue;
    if (b.z > 120 || b.z < -120) continue;
  }

  // أشجار وحدائق
  const trunkMat = mat(0x68472e);
  const leafMat = mat(0x267a4b);

  for (let i = 0; i < 65; i++) {
    const x = -145 + Math.random() * 290;
    const z = -145 + Math.random() * 290;

    if (Math.abs(x % 30) < 9 || Math.abs(z % 30) < 9) continue;

    addBox(world, 0.6, 2.5, 0.6, trunkMat, x, 1.25, z);

    const leaves = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 10, 8),
      leafMat
    );
    leaves.position.set(x, 3.5, z);
    leaves.castShadow = true;
    world.add(leaves);
  }

  // إنارة الشوارع
  const poleMat = mat(0x303b3d, 0.4, 0.6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffedb1,
    emissive: 0xffd36b,
    emissiveIntensity: 0.3
  });

  for (let x = -4; x <= 4; x += 2) {
    for (let z = -4; z <= 4; z += 2) {
      const px = x * 30 + 9;
      const pz = z * 30 + 9;

      addBox(world, 0.18, 6, 0.18, poleMat, px, 3, pz);
      addBox(world, 1.8, 0.18, 0.35, poleMat,
        px + 0.7, 5.8, pz);

      const lamp = new THREE.PointLight(0xffdca0, 0, 24, 2);
      lamp.position.set(px + 1.2, 5.5, pz);
      world.add(lamp);
      streetLights.push(lamp);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        lampMat
      );
      bulb.position.copy(lamp.position);
      world.add(bulb);
    }
  }

  // إشارات المرور
  const signalDark = mat(0x171d20);
  const redMat = mat(0xff2222);
  const yellowMat = mat(0xffc52e);
  const greenSignalMat = mat(0x00d66a);

  for (let x = -3; x <= 3; x += 2) {
    for (let z = -3; z <= 3; z += 2) {
      const px = x * 30 + 8;
      const pz = z * 30 + 8;

      addBox(world, 0.18, 5, 0.18, poleMat, px, 2.5, pz);
      addBox(world, 0.8, 2, 0.6, signalDark, px, 5.5, pz);

      addBox(world, 0.35, 0.35, 0.12, redMat, px, 6.1, pz);
      addBox(world, 0.35, 0.35, 0.12, yellowMat, px, 5.5, pz);
      addBox(world, 0.35, 0.35, 0.12, greenSignalMat, px, 4.9, pz);
    }
  }

  // سيارات مدنية وشرطة وإسعاف وإطفاء
  function makeCar(type, x, z, direction = 1) {
    const car = new THREE.Group();

    const colors = {
      normal: 0x00bf62,
      police: 0x203d70,
      ambulance: 0xecece8,
      fire: 0xc52e24
    };

    const bodyMat = mat(colors[type] || colors.normal, 0.35, 0.35);

    addBox(car, 2.2, 0.85, 4.2, bodyMat, 0, 0.8, 0);

    addBox(car, 1.8, 0.85, 2.1, glassMat,
      0, 1.55, -0.2);

    const wheelMat = mat(0x151719);

    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-1.3, 1.3]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12),
          wheelMat
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.45, wz);
        car.add(wheel);
      }
    }

    if (type !== "normal") {
      const beacon = mat(
        type === "police" ? 0x287bff : 0xff2525,
        0.2, 0.2
      );
      addBox(car, 0.8, 0.22, 0.35, beacon, 0, 2.05, 0);
    }

    car.position.set(x, 0, z);
    car.rotation.y = direction > 0 ? 0 : Math.PI;
    world.add(car);

    cars.push({
      object: car,
      speed: type === "normal" ? 5 : 7,
      direction,
      type
    });
  }

  for (let i = 0; i < 20; i++) {
    const z = -120 + i * 12;
    makeCar("normal", -130 + Math.random() * 240, z, i % 2 ? 1 : -1);
  }

  makeCar("police", -100, 8, 1);
  makeCar("ambulance", 35, -8, -1);
  makeCar("fire", 80, 68, 1);

  // شخصيات المشاة
  function makePerson(role, x, z) {
    const person = new THREE.Group();

    const clothes = {
      child: 0xe5ad38,
      police: 0x263f70,
      doctor: 0xe9eeee,
      firefighter: 0xc43a2c,
      citizen: 0x00bf62,
      thief: 0x454545
    };

    const clothesMat = mat(clothes[role] || clothes.citizen);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.34, 0.75, 5, 10),
      clothesMat
    );
    torso.position.y = 1.2;
    person.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 12),
      skinMat
    );
    head.position.y = 1.95;
    person.add(head);

    const legMat = mat(0x303338);

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.12, 0.55, 4, 8),
        legMat
      );
      leg.position.set(side * 0.16, 0.48, 0);
      person.add(leg);
    }

    person.position.set(x, 0, z);
    world.add(person);

    people.push({
      object: person,
      angle: Math.random() * Math.PI * 2,
      speed: role === "child" ? 1.2 : 0.65 + Math.random() * 0.5,
      role
    });
  }

  const roles = [
    "citizen", "citizen", "citizen", "child",
    "police", "doctor", "firefighter", "thief"
  ];

  for (let i = 0; i < 55; i++) {
    const x = -140 + Math.random() * 280;
    const z = -140 + Math.random() * 280;
    const role = roles[Math.floor(Math.random() * roles.length)];

    makePerson(role, x, z);
  }

  // نظام النهار والليل: 10 دقائق نهار و5 دقائق ليل
  const ambient = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xffedcf, 1.5);
  sun.position.set(80, 120, 50);
  sun.castShadow = true;
  scene.add(sun);

  const originalBackground = scene.background;
  let elapsed = 0;

  function update(delta) {
    elapsed += delta;

    // 900 ثانية = 15 دقيقة حقيقية
    const cycle = elapsed % 900;
    const isDay = cycle < 600;

    const nightAmount = isDay
      ? 0
      : Math.min(1, (cycle - 600) / 35);

    const morningAmount = cycle < 35
      ? 1 - cycle / 35
      : 0;

    const darkness = Math.max(nightAmount, morningAmount);

    ambient.intensity = THREE.MathUtils.lerp(0.7, 0.18, darkness);
    sun.intensity = THREE.MathUtils.lerp(1.5, 0.12, darkness);

    sun.color.set(isDay ? 0xffedcf : 0x7895d0);

    for (const lamp of streetLights) {
      lamp.intensity = darkness * 2.2;
    }

    if (scene.background && scene.background.isColor) {
      scene.background.set(
        isDay ? 0x87b7d0 : 0x07111f
      );
    } else if (!scene.background) {
      scene.background = new THREE.Color(
        isDay ? 0x87b7d0 : 0x07111f
      );
    }

    // حركة السيارات
    for (const car of cars) {
      car.object.position.x +=
        car.speed * car.direction * delta;

      if (car.object.position.x > 155) {
        car.object.position.x = -155;
      }

      if (car.object.position.x < -155) {
        car.object.position.x = 155;
      }
    }

    // حركة المشاة
    for (const person of people) {
      const p = person.object;

      p.position.x +=
        Math.cos(person.angle) * person.speed * delta;

      p.position.z +=
        Math.sin(person.angle) * person.speed * delta;

      p.rotation.y = -person.angle;

      if (
        Math.abs(p.position.x) > 150 ||
        Math.abs(p.position.z) > 150
      ) {
        person.angle += Math.PI;
      }
    }
  }

  return {
    world,
    cars,
    people,
    streetLights,
    update
  };
}
