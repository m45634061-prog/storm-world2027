
import * as THREE from "three";

export function createStormCityExpansion(scene) {
  const world = new THREE.Group();
  scene.add(world);

  const roads = [];
  const cars = [];
  const pedestrians = [];

  const roadMaterial = new THREE.MeshStandardMaterial({
    color: 0x30383b,
    roughness: 0.9
  });

  const sidewalkMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8b9ad
  });

  const buildingMaterials = [
    0x78969a, 0x9caaa6, 0x526e70,
    0xc3bca8, 0x7e898c, 0x4b7770
  ].map(color => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.65,
    metalness: 0.15
  }));

  function box(w, h, d, material, x, y, z) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      material
    );

    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);

    return mesh;
  }

  // شبكة المدينة: 9 شوارع أفقية و9 عمودية
  for (let i = -4; i <= 4; i++) {
    const p = i * 30;

    box(260, 0.12, 10, roadMaterial, 0, 0.06, p);
    box(10, 0.12, 260, roadMaterial, p, 0.06, 0);

    roads.push({ axis: "x", position: p });
    roads.push({ axis: "z", position: p });

    for (const side of [-1, 1]) {
      box(260, 0.2, 2.5, sidewalkMaterial,
        0, 0.1, p + side * 6.3);

      box(2.5, 0.2, 260, sidewalkMaterial,
        p + side * 6.3, 0.1, 0);
    }
  }

  // المباني
  for (let x = -3; x <= 3; x++) {
    for (let z = -3; z <= 3; z++) {
      const cx = x * 30;
      const cz = z * 30;

      if (Math.abs(x) < 1 && Math.abs(z) < 1) continue;

      const height = 9 + Math.random() * 23;
      const width = 8 + Math.random() * 7;
      const depth = 8 + Math.random() * 7;

      const material = buildingMaterials[
        Math.floor(Math.random() * buildingMaterials.length)
      ];

      box(
        width, height, depth, material,
        cx + 14, height / 2, cz + 14
      );

      const windowMaterial = new THREE.MeshStandardMaterial({
        color: 0x8ed8dc,
        emissive: 0x183c42,
        metalness: 0.5,
        roughness: 0.25
      });

      for (let floor = 1; floor < height / 3; floor++) {
        for (let col = -1; col <= 1; col++) {
          box(
            1.4, 1.5, 0.12, windowMaterial,
            cx + 14 + col * 2.5,
            floor * 3,
            cz + 14 - depth / 2 - 0.08
          );
        }
      }
    }
  }

  // إشارات المرور
  const poleMaterial = new THREE.MeshStandardMaterial({
    color: 0x303638
  });

  const signalMaterial = new THREE.MeshStandardMaterial({
    color: 0x15191a
  });

  const red = new THREE.MeshStandardMaterial({
    color: 0xff3030,
    emissive: 0x660000
  });

  const yellow = new THREE.MeshStandardMaterial({
    color: 0xffc52e,
    emissive: 0x664400
  });

  const green = new THREE.MeshStandardMaterial({
    color: 0x28dc75,
    emissive: 0x006622
  });

  for (let x = -3; x <= 3; x += 2) {
    for (let z = -3; z <= 3; z += 2) {
      const px = x * 30 + 7;
      const pz = z * 30 + 7;

      box(0.18, 5, 0.18, poleMaterial, px, 2.5, pz);
      box(0.8, 2.1, 0.6, signalMaterial, px, 5.8, pz);

      box(0.35, 0.35, 0.12, red, px, 6.4, pz);
      box(0.35, 0.35, 0.12, yellow, px, 5.8, pz);
      box(0.35, 0.35, 0.12, green, px, 5.2, pz);
    }
  }

  // السيارات
  const carColors = [
    0x00bf62, 0xeeeeee, 0x263b65,
    0xd6a52e, 0x9c4242
  ];

  for (let i = 0; i < 16; i++) {
    const car = new THREE.Group();
    const color = carColors[i % carColors.length];

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.8, 4),
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.35
      })
    );

    body.position.y = 0.8;
    car.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.75, 2),
      new THREE.MeshStandardMaterial({
        color: 0x9ecbd0,
        roughness: 0.2,
        metalness: 0.3
      })
    );

    roof.position.set(0, 1.5, -0.2);
    car.add(roof);

    car.position.set(
      -110 + Math.random() * 220,
      0,
      (i % 7) * 30 + 2
    );

    world.add(car);

    cars.push({
      object: car,
      speed: 5 + Math.random() * 5,
      direction: i % 2 ? 1 : -1
    });
  }

  // المشاة
  const skinColors = [
    0xd9a17c, 0x9a6247, 0xf0c6a0
  ];

  const clothes = [
    0x00bf62, 0x263b65, 0x9a4b5b, 0xd5a52b
  ];

  for (let i = 0; i < 35; i++) {
    const person = new THREE.Group();

    const skin = new THREE.MeshStandardMaterial({
      color: skinColors[i % skinColors.length]
    });

    const outfit = new THREE.MeshStandardMaterial({
      color: clothes[i % clothes.length]
    });

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 0.8, 4, 8),
      outfit
    );

    torso.position.y = 1.25;
    person.add(torso);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 16),
      skin
    );

    head.position.y = 2;
    person.add(head);

    person.position.set(
      -115 + Math.random() * 230,
      0,
      -115 + Math.random() * 230
    );

    world.add(person);

    pedestrians.push({
      object: person,
      angle: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 0.7,
      phase: Math.random() * 10
    });
  }

  // تحديث الحركة
  function update(delta) {
    for (const car of cars) {
      car.object.position.x +=
        car.speed * car.direction * delta;

      if (car.object.position.x > 125) {
        car.object.position.x = -125;
      }

      if (car.object.position.x < -125) {
        car.object.position.x = 125;
      }
    }

    for (const person of pedestrians) {
      const p = person.object;

      person.phase += delta;

      p.position.x +=
        Math.cos(person.angle) * person.speed * delta;

      p.position.z +=
        Math.sin(person.angle) * person.speed * delta;

      p.rotation.y = -person.angle;

      if (
        Math.abs(p.position.x) > 120 ||
        Math.abs(p.position.z) > 120
      ) {
        person.angle += Math.PI;
      }

      p.position.y =
        Math.abs(Math.sin(person.phase * 5)) * 0.04;
    }
  }

  return {
    world,
    roads,
    cars,
    pedestrians,
    update
  };
}
