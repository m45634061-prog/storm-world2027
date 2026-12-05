import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createStormCityExpansion } from "../stormCityExpansion.js";
import { createRoot } from "react-dom/client";
import { supabase } from "./supabase";
import "./style.css";

const categories = [
  "الكل",
  "الفيزياء",
  "الفلك",
  "الأحياء",
  "الكيمياء",
  "التقنية",
  "الروبوتات",
  "الهندسة",
  "الرياضيات",
];

function normalizeStormCloudUrl(value = "") {
  let input = String(value).trim().replace(/\s+/g, "");
  if (!input) throw new Error("empty-url");

  // Remove duplicated protocol prefixes such as https://https://example.com.
  input = input.replace(/^(https?:\/\/)+(https?:\/\/)/i, "$2");

  // Repair a missing slash in the scheme and add HTTPS when it is omitted.
  if (/^https?:\/[^/]/i.test(input)) {
    input = input.replace(/^https?:\//i, (match) => `${match.slice(0, -1)}//`);
  } else if (/^https?:[^/]/i.test(input)) {
    input = input.replace(/^https?:/i, (match) => `${match}//`);
  }
  if (!/^https?:\/\//i.test(input)) input = `https://${input}`;

  let parsed = new URL(input);

  // Repair legacy entries where the duplicated scheme was interpreted as a hostname.
  if (/^https?$/i.test(parsed.hostname) && parsed.pathname.startsWith("//")) {
    const repaired = `${parsed.protocol}//${parsed.pathname.slice(2)}${parsed.search}${parsed.hash}`;
    parsed = new URL(repaired);
  }

  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || /^https?$/i.test(parsed.hostname)) {
    throw new Error("invalid-url");
  }
  return parsed.href;
}

function getPostLinkPreview(content = "") {
  const match = content.match(/https?:\/\/[^\s<>()]+/i);
  if (!match) return null;
  try {
    const url = new URL(match[0].replace(/[.,!?؛،]+$/, ""));
    return { href: url.href, host: url.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

function StormCityWorld() {
  const mountRef = useRef(null);
  const joystickRef = useRef({ x: 0, y: 0 });
  const jumpRef = useRef(false);
  const runRef = useRef(false);
  const cameraResetRef = useRef(false);
  const interactRef = useRef(false);
  const joystickPointerRef = useRef(null);
  const [stickVisual, setStickVisual] = useState({ x: 0, y: 0 });
  const [hint, setHint] = useState("حرّك العصا للمشي · اسحب المشهد لتدوير الكاميرا");

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#9bc9d0");
    scene.fog = new THREE.Fog("#9bc9d0", 48, 145);
    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 220);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe7f8ff, 0x45604a, 2.0));
    const sun = new THREE.DirectionalLight(0xfff2d7, 2.2);
    sun.position.set(-24, 38, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), new THREE.MeshStandardMaterial({ color: 0x477d58, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x303d42, roughness: 0.92 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(13, 150), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.025, -12); road.receiveShadow = true; scene.add(road);
    const laneMat = new THREE.MeshStandardMaterial({ color: 0xd9e4d2 });
    for (let z=-78; z<58; z+=9) { const dash=new THREE.Mesh(new THREE.BoxGeometry(.18,.035,4),laneMat); dash.position.set(0,.06,z); scene.add(dash); }

    const buildingColliders = [];
    const cityEntrances = [];
    let insideRoom = -1;
    let nearbyEntrance = -1;
    let returnPosition = new THREE.Vector3(0, 0, 17);
    const makeBuilding = (x,z,w,h,d,color,label) => {
      buildingColliders.push({ x, z, halfW: w / 2, halfD: d / 2 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({ color, roughness:.58, metalness:.12 }));
      mesh.position.set(x,h/2,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w+.25,.22,d+.25), new THREE.MeshStandardMaterial({color:0x00bf62, metalness:.25, roughness:.4}));
      roof.position.set(x,h+.1,z); scene.add(roof);
      for(let yy=1.6; yy<h-0.5; yy+=2.2) for(let xx=-w/2+1; xx<w/2-.4; xx+=1.8) {
        const win=new THREE.Mesh(new THREE.BoxGeometry(.85,.95,.07),new THREE.MeshStandardMaterial({color:0x9de6e4,emissive:0x244b48,metalness:.25,roughness:.2}));
        win.position.set(x+xx,yy,z-d/2-.045); scene.add(win);
      }
      return mesh;
    };
    makeBuilding(-13,-24,12,17,10,0x526c70);
    makeBuilding(14,-34,11,12,10,0xb6c6c1);
    makeBuilding(-16,4,9,9,9,0xc7b99b);
    makeBuilding(16,12,10,13,9,0x718b91);
    const hq=makeBuilding(0,-58,23,25,15,0x263f45);

    // Textured storefront and district signs.
    const makeSign = (text, x, y, z, width=5, color="#062b20") => {
      const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 128;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = color; ctx.fillRect(0,0,512,128);
      ctx.strokeStyle = "#20d887"; ctx.lineWidth = 8; ctx.strokeRect(5,5,502,118);
      ctx.fillStyle = "#f4fff9"; ctx.font = "bold 46px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text,256,66,470);
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.BoxGeometry(width,1.55,.18), new THREE.MeshStandardMaterial({map:texture, roughness:.5, metalness:.12, emissive:0x06251b, emissiveIntensity:.18}));
      board.position.set(x,y,z); board.castShadow=true; scene.add(board); return board;
    };
    makeSign("STORM HQ",0,20.5,-50.35,12);
    makeSign("STORM MARKET",-13,7.2, -19,7,"#173a32");
    makeSign("CAFE • COFFEE",14,6.2,-28,6,"#3b2a20");
    makeSign("TECH LAB",-16,5.8,8,5,"#12364a");
    makeSign("CITY GARDEN",25,4.5,-1,6,"#17452c");

    // More varied mid-rise buildings create a denser skyline around the main avenue.
    const facadeColors=[0x82999a,0xb9c4bd,0x647f83,0xd1c6ae,0x6d8580,0x9eafb0,0x7b8996,0xc4bba8];
    for(let i=0;i<18;i++){
      const side=i%2===0?-1:1, row=Math.floor(i/2), z=42-row*13.5;
      const x=side*(17.5+(row%3)*2.4);
      const w=7+(i%3)*1.7, h=8+(i%5)*3.2, d=7+(i%2)*2;
      makeBuilding(x,z,w,h,d,facadeColors[i%facadeColors.length]);
      if(i%3===0) makeSign(["STORM SHOP","GREEN CAFE","NEXUS","MARKET","TECH HUB","FLOWER HOUSE"][i%6],x,h*.72,z-d/2-.16,Math.min(w,6));
      // Ground-floor glass entrance and a small canopy.
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.12, .2), new THREE.MeshStandardMaterial({ color: 0xe0e8df, roughness: .7 }));
      doorFrame.position.set(x, 1.56, z-d/2-.12); scene.add(doorFrame);
      const door=new THREE.Mesh(new THREE.BoxGeometry(1.72,2.82,.11),new THREE.MeshStandardMaterial({color:0x173b3d,metalness:.3,roughness:.2, transparent:true, opacity:.9}));
      door.position.set(x,1.48,z-d/2-.235); scene.add(door);
      const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd6b66a, metalness: .8, roughness: .25 }));
      doorHandle.position.set(x + .58, 1.42, z-d/2-.31); scene.add(doorHandle);
      const canopy=new THREE.Mesh(new THREE.BoxGeometry(w*.72,.22,1.15),new THREE.MeshStandardMaterial({color:i%2?0x00a957:0x3c6870,roughness:.55}));
      canopy.position.set(x,3.1,z-d/2-.5); scene.add(canopy);
    }

    const treeMat=new THREE.MeshStandardMaterial({color:0x684a32});
    const leafMat=new THREE.MeshStandardMaterial({color:0x23864e,roughness:.9});
    for(let i=0;i<44;i++) {
      const side=i%2===0?-1:1, z=48-Math.floor(i/2)*5.4, x=side*(10+((i*7)%8));
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.32,2.1,7),treeMat); trunk.position.set(x,1.05,z); trunk.castShadow=true; scene.add(trunk);
      const crownGroup = new THREE.Group();
      const crownShapes = [[0,0,0,1.0,1.12,1.0],[-.72,.12,.08,.72,.86,.78],[.68,.18,-.12,.78,.92,.82],[.08,.52,.12,.76,.78,.76]];
      for (const [cx,cy,cz,sx,sy,sz] of crownShapes) {
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.02, 12, 9), new THREE.MeshStandardMaterial({ color: [0x287b49,0x328a4f,0x1f7040,0x3b9656][Math.floor(Math.random()*4)], roughness:.94 }));
        crown.position.set(cx,cy,cz); crown.scale.set(sx,sy,sz); crown.castShadow=true; crownGroup.add(crown);
      }
      crownGroup.position.set(x,2.85,z); scene.add(crownGroup);
    }
    const water=new THREE.Mesh(new THREE.CircleGeometry(5.5,32),new THREE.MeshStandardMaterial({color:0x48b8c4,metalness:.25,roughness:.22}));
    water.rotation.x=-Math.PI/2; water.position.set(25,.07,-5); scene.add(water);
    const fountain=new THREE.Mesh(new THREE.CylinderGeometry(.65,.9,.7,16),new THREE.MeshStandardMaterial({color:0xc8d8d5,metalness:.5})); fountain.position.set(25,.38,-5); scene.add(fountain);

    // Street lamps, flower beds and benches make the first district feel lived-in.
    const lampMetal = new THREE.MeshStandardMaterial({ color: 0x263d39, metalness: .72, roughness: .32 });
    const lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff2bd, emissive: 0xffd36a, emissiveIntensity: 1.25 });
    for (let i = 0; i < 10; i++) {
      const z = 38 - i * 12;
      for (const side of [-1, 1]) {
        const x = side * 8.2;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 5.2, 8), lampMetal);
        pole.position.set(x, 2.6, z); pole.castShadow = true; scene.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(.9, .1, .12), lampMetal);
        arm.position.set(x - side * .38, 5.05, z); scene.add(arm);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.23, 10, 8), lampGlow);
        bulb.position.set(x - side * .75, 4.92, z); scene.add(bulb);
      }
    }
    const flowerColors = [0xffd166, 0xff7b9c, 0xf4f1de, 0xb7a2ff];
    for (let i = 0; i < 34; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (6.8 + (i % 4) * .42);
      const z = 34 - Math.floor(i / 2) * 4.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, .42, 5), treeMat);
      stem.position.set(x, .21, z); scene.add(stem);
      const petalMat = new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: .72, side: THREE.DoubleSide });
      const flower = new THREE.Group();
      for (let petal = 0; petal < 5; petal++) {
        const angle = petal * Math.PI * 2 / 5;
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(.105, 10, 7), petalMat);
        bloom.scale.set(.78, .48, 1.45);
        bloom.position.set(Math.cos(angle) * .115, .02, Math.sin(angle) * .115);
        bloom.rotation.y = -angle;
        flower.add(bloom);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(.055, 9, 7), new THREE.MeshStandardMaterial({ color: 0xf4c542, roughness: .65 }));
      center.position.y = .045; flower.add(center); flower.position.set(x, .47, z); scene.add(flower);
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0x277746, roughness: .95 }));
        leaf.scale.set(1.7, .28, .65); leaf.position.set(x + side * .09, .22, z + .04); leaf.rotation.z = side * -.35; scene.add(leaf);
      }
    }
    for (const x of [-22, 22]) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, .18, .8), new THREE.MeshStandardMaterial({ color: 0x79583d, roughness: .85 }));
      seat.position.y = .72; bench.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, .9, .16), seat.material);
      back.position.set(0, 1.15, -.32); bench.add(back);
      for (const lx of [-1.25, 1.25]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, .7, .16), lampMetal); leg.position.set(lx, .35, 0); bench.add(leg); }
      bench.position.set(x, 0, -3); scene.add(bench);
    }

    // --- STORM CITY: richer urban environment, streets, landmarks and life ---
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb8c4bd, roughness: .94 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xe1e6df, roughness: .9 });
    const tileMats = [0xc2cec6, 0xaebdb5, 0xd4d8cf].map(color => new THREE.MeshStandardMaterial({ color, roughness: .95 }));
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x75c5c8, metalness: .28, roughness: .18, transparent: true, opacity: .78 });
    const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x183c42, metalness: .35, roughness: .22 });
    const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xf2f4e9, roughness: .8 });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x00a957, roughness: .48, metalness: .18 });

    // Continuous sidewalks, curbs and pedestrian crossings make the avenue readable.
    for (const side of [-1, 1]) {
      const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 154), concreteMat);
      sidewalk.rotation.x = -Math.PI / 2; sidewalk.position.set(side * 7.55, .045, -12); sidewalk.receiveShadow = true; scene.add(sidewalk);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, 154), curbMat);
      curb.position.set(side * 6.48, .13, -12); curb.receiveShadow = true; scene.add(curb);
      const cycle = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 154), new THREE.MeshStandardMaterial({ color: 0x789f91, roughness: .95 }));
      cycle.rotation.x = -Math.PI / 2; cycle.position.set(side * 8.9, .052, -12); scene.add(cycle);
      for (let z = 48; z > -78; z -= 12) {
        const treeBed = new THREE.Mesh(new THREE.BoxGeometry(1.35, .12, 1.55), tileMats[1]);
        treeBed.position.set(side * 10.8, .12, z); scene.add(treeBed);
      }
    }
    for (const z of [10, -20, -50]) {
      for (let i = 0; i < 9; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(.78, .035, 2.5), whiteLineMat);
        stripe.position.set(-5.1 + i * 1.28, .075, z); scene.add(stripe);
      }
      const stopLine = new THREE.Mesh(new THREE.BoxGeometry(12.8, .035, .22), whiteLineMat);
      stopLine.position.set(0, .078, z - 2.2); scene.add(stopLine);
    }
    // Side streets connect the districts to the central avenue.
    for (const z of [31, -8, -43, -69]) {
      const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(112, 8.5), roadMat);
      sideRoad.rotation.x = -Math.PI / 2; sideRoad.position.set(0, .032, z); sideRoad.receiveShadow = true; scene.add(sideRoad);
      for (let x = -52; x < 52; x += 8) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(3.5, .028, .14), laneMat);
        dash.position.set(x, .07, z); scene.add(dash);
      }
    }

    // A broad paved civic plaza and planted beds in front of STORM HQ.
    for (const side of [-1, 1]) {
      const plaza = new THREE.Mesh(new THREE.PlaneGeometry(14, 25), concreteMat);
      plaza.rotation.x = -Math.PI / 2; plaza.position.set(side * 15.5, .055, -47); plaza.receiveShadow = true; scene.add(plaza);
      for (let x = -6; x <= 6; x += 3) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(.035, .012, 24), curbMat);
        seam.position.set(side * 15.5 + x, .07, -47); scene.add(seam);
      }
    }
    for (const side of [-1, 1]) {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(5.5, .55, 2.2), new THREE.MeshStandardMaterial({ color: 0x60786c, roughness: .9 }));
      planter.position.set(side * 17, .3, -39); scene.add(planter);
      for (let i = 0; i < 4; i++) {
        const shrub = new THREE.Mesh(new THREE.SphereGeometry(.72, 9, 7), leafMat);
        shrub.position.set(side * 17 - 1.8 + i * 1.2, .95, -39); shrub.scale.y = .72; scene.add(shrub);
      }
    }
    // Landmark tower with layered glass, crown and illuminated emerald ribs.
    const landmark = new THREE.Group();
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(13, 42, 12), darkGlassMat);
    towerBody.position.y = 21; towerBody.castShadow = true; landmark.add(towerBody);
    for (let y = 3; y < 40; y += 3.2) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(13.18, .13, 12.18), glassMat);
      band.position.y = y; landmark.add(band);
    }
    for (const x of [-6.45, 6.45]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(.22, 42, .24), emeraldMat);
      rib.position.set(x, 21, -6.08); landmark.add(rib);
    }
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 5.8, 4.5, 4), emeraldMat);
    crown.position.y = 44; crown.rotation.y = Math.PI / 4; landmark.add(crown);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(.08, .22, 9, 8), curbMat);
    spire.position.y = 50; landmark.add(spire);
    landmark.position.set(-39, 0, -54); scene.add(landmark);
    makeSign("STORM DISTRICT", -39, 8, -46.8, 11, "#092d22");

    // More varied buildings with glass shopfronts, balconies, roof equipment and vertical accents.
    const extraFacade = [0x748f91, 0xc1c9c1, 0x6d858b, 0xd0c4ad, 0x829a91, 0x9eafb0, 0x657b86, 0xb9c6c0];
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z = 55 - row * 12.2;
      const x = side * (28 + (row % 3) * 5.5);
      const w = 8 + (i % 4) * 2.1;
      const h = 12 + (i % 6) * 4.4;
      const d = 8 + (i % 3) * 2.2;
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: extraFacade[i % extraFacade.length], roughness: .48, metalness: .18 }));
      building.position.set(x, h / 2, z); building.castShadow = true; building.receiveShadow = true; scene.add(building);
      const frontZ = z - d / 2 - .07;
      const shop = new THREE.Mesh(new THREE.BoxGeometry(w * .78, 2.5, .12), glassMat);
      shop.position.set(x, 1.55, frontZ); scene.add(shop);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * .9, .22, 1.05), i % 2 ? emeraldMat : darkGlassMat);
      awning.position.set(x, 3, frontZ - .42); scene.add(awning);
      for (let floor = 4.4; floor < h - 1.2; floor += 3.1) {
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(w * .82, .13, .75), curbMat);
        balcony.position.set(x, floor, frontZ - .35); scene.add(balcony);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w * .82, .42, .07), lampMetal);
        rail.position.set(x, floor + .27, frontZ - .7); scene.add(rail);
        for (let wx = -w * .32; wx <= w * .32; wx += 1.65) {
          const window = new THREE.Mesh(new THREE.BoxGeometry(.95, 1.35, .07), i % 3 === 0 ? glassMat : darkGlassMat);
          window.position.set(x + wx, floor + 1.25, frontZ); scene.add(window);
        }
      }
      const roofUnit = new THREE.Mesh(new THREE.BoxGeometry(w * .28, .9, d * .28), darkGlassMat);
      roofUnit.position.set(x, h + .45, z); scene.add(roofUnit);
      if (i % 3 === 0) makeSign(["STORM RESIDENCE", "NEXUS CENTER", "GREEN MARKET", "FUTURE LAB", "CITY HOTEL", "STORM MALL"][i % 6], x, 4.2, frontZ - .08, Math.min(w, 7.5));
    }

    // Parked electric cars and a small autonomous shuttle add scale and life.
    const makeCar = (x, z, color, angle = 0) => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: .38, roughness: .3 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.05, .72, 3.9), bodyMat); body.position.y = .72; body.castShadow = true; car.add(body);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, .72, 1.95), glassMat); cabin.position.set(0, 1.34, -.12); car.add(cabin);
      const bumperMat = new THREE.MeshStandardMaterial({ color: 0x263638, metalness: .4, roughness: .45 });
      for (const zSide of [-1, 1]) for (const xSide of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .18, 12), bumperMat);
        wheel.rotation.z = Math.PI / 2; wheel.position.set(xSide * 1.02, .42, zSide * 1.18); car.add(wheel);
      }
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff5d8, emissive: 0xffd98a, emissiveIntensity: .5 });
      for (const xSide of [-.68, .68]) { const headlamp = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .05), lampMat); headlamp.position.set(xSide, .82, -1.98); car.add(headlamp); }
      car.position.set(x, 0, z); car.rotation.y = angle; scene.add(car);
    };
    makeCar(-5.1, 23, 0x168d68); makeCar(5.1, -1, 0x3c6478, Math.PI); makeCar(-5.1, -36, 0xc4a45e); makeCar(5.1, -62, 0x7d8b91, Math.PI);
    const shuttle = new THREE.Group();
    const shuttleBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.5, 6.5), new THREE.MeshStandardMaterial({ color: 0xd8e6dc, metalness: .25, roughness: .35 })); shuttleBody.position.y = 1.35; shuttle.add(shuttleBody);
    const shuttleGlass = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.1, 5.4), glassMat); shuttleGlass.position.set(0, 1.8, -.08); shuttle.add(shuttleGlass);
    const shuttleStripe = new THREE.Mesh(new THREE.BoxGeometry(2.84, .22, 6.52), emeraldMat); shuttleStripe.position.y = .85; shuttle.add(shuttleStripe);
    shuttle.position.set(23, 0, -26); shuttle.rotation.y = -Math.PI / 2; scene.add(shuttle);
    makeSign("SMART TRANSIT", 23, 4.1, -22.2, 7, "#123b32");

    // Bus shelter with a roof, glass panels and a route display.
    const shelter = new THREE.Group();
    const shelterFrameMat = new THREE.MeshStandardMaterial({ color: 0x344d4b, metalness: .55, roughness: .35 });
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(5.8, .2, 2.1), shelterFrameMat); shelterRoof.position.y = 3; shelter.add(shelterRoof);
    for (const x of [-2.7, 2.7]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 3, .12), shelterFrameMat); post.position.set(x, 1.5, 0); shelter.add(post); }
    const shelterGlass = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.35, .06), glassMat); shelterGlass.position.set(0, 1.65, .8); shelter.add(shelterGlass);
    const shelterSeat = new THREE.Mesh(new THREE.BoxGeometry(3.8, .16, .55), new THREE.MeshStandardMaterial({ color: 0x79583d })); shelterSeat.position.set(0, .72, -.1); shelter.add(shelterSeat);
    shelter.position.set(12, 0, -26); scene.add(shelter);

    // A greener park pocket with a curved-looking pond, rocks and layered planting.
    const parkBase = new THREE.Mesh(new THREE.CircleGeometry(10, 40), new THREE.MeshStandardMaterial({ color: 0x397c50, roughness: 1 }));
    parkBase.rotation.x = -Math.PI / 2; parkBase.position.set(38, .06, 8); scene.add(parkBase);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4.2, 36), new THREE.MeshPhysicalMaterial({ color: 0x36aebb, metalness: .2, roughness: .12, clearcoat: .8, clearcoatRoughness: .12 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(38, .09, 8); scene.add(pond);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      const x = 38 + Math.cos(a) * (6.4 + (i % 3) * .4), z = 8 + Math.sin(a) * (6.4 + (i % 3) * .4);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(.42 + (i % 3) * .12, 0), new THREE.MeshStandardMaterial({ color: 0x899b8e, roughness: 1 }));
      rock.position.set(x, .28, z); rock.rotation.set(i, i * .7, i * .3); scene.add(rock);
      if (i % 2 === 0) { const bush = new THREE.Mesh(new THREE.SphereGeometry(.65, 8, 6), leafMat); bush.position.set(x + .7, .7, z + .3); bush.scale.y = .72; scene.add(bush); }
    }
    makeSign("STORM CENTRAL PARK", 38, 4.2, -2.4, 10, "#17452c");

    // Skyline silhouettes in the far distance make the city feel much larger.
    const skylineMat = new THREE.MeshStandardMaterial({ color: 0x607a7d, roughness: .7, metalness: .12 });
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (57 + (i % 5) * 7);
      const z = 58 - Math.floor(i / 2) * 10.5;
      const h = 18 + (i * 7 % 29);
      const w = 7 + (i % 4) * 2;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8 + (i % 3) * 2), skylineMat);
      tower.position.set(x, h / 2, z); tower.castShadow = true; scene.add(tower);
      const crownLine = new THREE.Mesh(new THREE.BoxGeometry(w + .25, .22, 8.25), emeraldMat);
      crownLine.position.set(x, h + .08, z); scene.add(crownLine);
    }

    // Soft stylized clouds and a distant sun complete the skyline backdrop.
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf1f7f2, roughness: 1, transparent: true, opacity: .82 });
    for (let i = 0; i < 9; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (j % 2) * .45, 10, 8), cloudMat);
        puff.position.set((j - 2) * 1.8, (j % 2) * .65, (j % 3) * .35); cloud.add(puff);
      }
      cloud.position.set(-70 + i * 18, 34 + (i % 3) * 5, -78 - (i % 4) * 13); cloud.scale.setScalar(.8 + (i % 3) * .18); scene.add(cloud);
    }
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffe6ad }));
    sunDisc.position.set(-72, 48, -105); scene.add(sunDisc);

    // Small illuminated district pylons and wayfinding signs.
    for (const [x, z, label] of [[-24, 25, "RESIDENTIAL"], [25, 25, "SHOPPING"], [-25, -32, "TECH ZONE"], [28, -52, "PARK & LEISURE"]]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(.55, 5.5, .55), darkGlassMat); pylon.position.set(x, 2.75, z); scene.add(pylon);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(.68, 3.9, .12), emeraldMat); glow.position.set(x, 2.9, z - .32); scene.add(glow);
      makeSign(label, x, 5.4, z - .48, 5.5, "#082c22");
    }

    // --- End of expanded STORM CITY environment ---

    // Eastern district: a separate, animated neighbourhood connected to the main city.
    const cityExpansion = createStormCityExpansion(scene);
    cityExpansion.world.position.x = 300;
    const connectorRoadMat = new THREE.MeshStandardMaterial({ color: 0x30383b, roughness: .92 });
    const connectorSidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb8b9ad, roughness: 1 });
    const connectorRoad = new THREE.Mesh(new THREE.BoxGeometry(126, .12, 10), connectorRoadMat);
    connectorRoad.position.set(113, .06, 0); connectorRoad.receiveShadow = true; scene.add(connectorRoad);
    for (const side of [-1, 1]) {
      const pavement = new THREE.Mesh(new THREE.BoxGeometry(126, .18, 2.2), connectorSidewalkMat);
      pavement.position.set(113, .09, side * 6.1); pavement.receiveShadow = true; scene.add(pavement);
    }
    const connectorLineMat = new THREE.MeshStandardMaterial({ color: 0xe8dfaa, roughness: .8 });
    for (let x = 58; x < 171; x += 9) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(4.2, .025, .13), connectorLineMat);
      dash.position.set(x, .135, 0); scene.add(dash);
    }

    // A polished, human-proportioned STORM resident in a tailored suit.
    const avatar = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a27f, roughness: .78 });
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x17263e, roughness: .72 });
    const suitLightMat = new THREE.MeshStandardMaterial({ color: 0x263b59, roughness: .7 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf5f4ec, roughness: .82 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xb51f32, roughness: .55 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x15191e, roughness: .72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x34231f, roughness: .95 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x202a35, roughness: .4 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.39, .72, 6, 14), suitMat);
    torso.position.y = 1.43; torso.castShadow = true; avatar.add(torso);
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(.31, .83, .075), shirtMat);
    shirt.position.set(0, 1.43, -.365); avatar.add(shirt);
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(.12, .13, .06), tieMat); tieKnot.position.set(0, 1.78, -.414); avatar.add(tieKnot);
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(.035, .085, .55, 5), tieMat); tie.position.set(0, 1.43, -.42); avatar.add(tie);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.115, .14, .2, 12), skinMat); neck.position.y = 2.03; avatar.add(neck);
    const head = new THREE.Group(); head.position.y = 2.29; avatar.add(head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(.295, 20, 16), skinMat);
    face.scale.set(.91, 1.13, .91); face.castShadow = true; head.add(face);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(.305, 18, 12, 0, Math.PI * 2, 0, Math.PI * .57), hairMat);
    hairCap.position.set(0, .115, .015); hairCap.rotation.x = -.08; head.add(hairCap);
    const hairSweep = new THREE.Mesh(new THREE.SphereGeometry(.19, 14, 9), hairMat);
    hairSweep.scale.set(1.05, .48, .8); hairSweep.position.set(-.12, .27, -.11); hairSweep.rotation.z = -.22; head.add(hairSweep);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(.065, 10, 8), skinMat); ear.position.set(side * .285, -.015, 0); head.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.027, 10, 8), eyeMat); eye.position.set(side * .105, .015, -.264); head.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(.09, .022, .025), hairMat); brow.position.set(side * .105, .075, -.263); head.add(brow);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), skinMat); nose.scale.set(.72, 1.25, .8); nose.position.set(0, -.055, -.29); head.add(nose);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(.085, .012, .018), new THREE.MeshStandardMaterial({ color: 0x874f49 })); mouth.position.set(0, -.145, -.27); head.add(mouth);
    const armPivots = [];
    for (const side of [-1, 1]) {
      const armPivot = new THREE.Group(); armPivot.position.set(side * .43, 1.77, 0); avatar.add(armPivot); armPivots.push(armPivot);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(.125, .39, 5, 10), suitLightMat); upper.position.y = -.29; upper.castShadow = true; armPivot.add(upper);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.12, .125, .12, 10), shirtMat); cuff.position.y = -.55; armPivot.add(cuff);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.105, 11, 9), skinMat); hand.position.y = -.67; armPivot.add(hand);
    }
    const legPivots = [];
    for (const side of [-1, 1]) {
      const legPivot = new THREE.Group(); legPivot.position.set(side * .205, .96, 0); avatar.add(legPivot); legPivots.push(legPivot);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.155, .48, 5, 10), suitMat); leg.position.y = -.34; leg.castShadow = true; legPivot.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(.29, .16, .48), shoeMat); shoe.position.set(0, -.66, -.09); shoe.castShadow = true; legPivot.add(shoe);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(.3, .035, .49), new THREE.MeshStandardMaterial({ color: 0x777b7a, roughness: .9 })); sole.position.set(0, -.745, -.09); legPivot.add(sole);
    }
    // Suit lapels and a subtle pocket square add readable tailoring at game distance.
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(.12, .43, .045), suitLightMat);
      lapel.position.set(side * .13, 1.66, -.372); lapel.rotation.z = side * -.22; avatar.add(lapel);
    }
    const pocketSquare = new THREE.Mesh(new THREE.BoxGeometry(.09, .07, .025), shirtMat); pocketSquare.position.set(-.245, 1.66, -.34); avatar.add(pocketSquare);
    avatar.position.set(0, 0, 17); scene.add(avatar);

    // Three furnished interiors. Press E (or tap the door prompt) to enter nearby buildings.
    const interiorRooms = [];
    const roomSpecs = [
      { name: "GREEN CAFE", x: 112, color: 0x9b7654, type: "cafe" },
      { name: "STORM MARKET", x: 138, color: 0x738d80, type: "market" },
      { name: "TECH LAB", x: 164, color: 0x637f91, type: "tech" },
    ];
    const roomWallMat = new THREE.MeshStandardMaterial({ color: 0xe6e5d9, roughness: .92 });
    const roomFloorMat = new THREE.MeshStandardMaterial({ color: 0xb4aa96, roughness: .94 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x76533a, roughness: .82 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x315c50, roughness: .95 });
    const furnitureMetal = new THREE.MeshStandardMaterial({ color: 0x52615e, metalness: .48, roughness: .42 });
    const addFurnitureBox = (parent, w, h, d, material, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material); m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    roomSpecs.forEach((spec, index) => {
      const room = new THREE.Group(); room.position.set(spec.x, 0, 0); scene.add(room);
      addFurnitureBox(room, 14, .22, 13, roomFloorMat, 0, -.12, 0);
      addFurnitureBox(room, 14, 4.4, .22, roomWallMat, 0, 2.1, -6.5);
      addFurnitureBox(room, .22, 4.4, 13, roomWallMat, -7, 2.1, 0);
      addFurnitureBox(room, .22, 4.4, 13, roomWallMat, 7, 2.1, 0);
      addFurnitureBox(room, 14, 4.4, .22, roomWallMat, 0, 2.1, 6.5);
      // Wide, human-sized entry and green framed glass doors.
      addFurnitureBox(room, 2.2, 3.1, .12, furnitureMetal, 0, 1.55, -6.36);
      addFurnitureBox(room, 1.75, 2.75, .08, glassMat, 0, 1.45, -6.27);
      // Main counter, display shelves and a small waiting area.
      addFurnitureBox(room, 4.6, 1.05, 1.0, woodMat, -3.8, .55, -3.8);
      addFurnitureBox(room, 4.8, .14, 1.15, furnitureMetal, -3.8, 1.12, -3.8);
      for (let shelf = 0; shelf < 3; shelf++) {
        addFurnitureBox(room, .16, 2.4, 2.4, woodMat, 5.7, 1.2, -3.8 + shelf * 2.4);
        for (let item = 0; item < 3; item++) addFurnitureBox(room, .34, .34, .34, [emeraldMat, tieMat, glassMat][(item+shelf)%3], 5.38, .65 + item*.62, -3.8+shelf*2.4);
      }
      // Sofa / chairs and a central coffee table.
      addFurnitureBox(room, 3.5, .48, 1.0, fabricMat, 1.8, .55, 2.8);
      addFurnitureBox(room, 3.5, .9, .24, fabricMat, 1.8, 1.0, 3.2);
      addFurnitureBox(room, 1.8, .22, 1.1, woodMat, 1.8, .48, .9);
      for (const chairX of [-.6, 4.2]) {
        addFurnitureBox(room, .9, .18, .9, fabricMat, chairX, .52, 1.0);
        addFurnitureBox(room, .9, .8, .16, fabricMat, chairX, .9, 1.35);
        for (const legX of [-.32,.32]) for (const legZ of [-.3,.3]) addFurnitureBox(room,.08,.48,.08,furnitureMetal,chairX+legX,.24,1+legZ);
      }
      // Ceiling lights and a soft interior glow.
      const ceilingLamp = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffd88a, emissiveIntensity: .8 }));
      ceilingLamp.position.set(0, 3.9, 0); room.add(ceilingLamp);
      const interiorLight = new THREE.PointLight(0xffe8c2, 8, 18); interiorLight.position.set(0, 3.5, 0); room.add(interiorLight);
      const roomSign = makeSign(spec.name, spec.x, 3.3, 7.1, 6, "#082c22");
      roomSign.rotation.y = Math.PI;
      interiorRooms.push({ group: room, x: spec.x, name: spec.name, spawn: new THREE.Vector3(spec.x, 0, -3.8), exit: new THREE.Vector3(spec.x, 0, -5.25) });
    });
    cityEntrances.push(
      { x: -13, z: -29.4, room: 0, name: "GREEN CAFE" },
      { x: 14, z: -39.4, room: 1, name: "STORM MARKET" },
      { x: -16, z: -0.6, room: 2, name: "TECH LAB" }
    );

    let yaw=0, cameraYaw=0, cameraPitch=0.22, cameraDistance=7, dragging=false, lastX=0, lastY=0;
    camera.position.set(0,4.7,24);
    let verticalVelocity=0, grounded=true;
    const moveVelocity = new THREE.Vector3();
    const cameraPosition = new THREE.Vector3();
    const cameraLook = new THREE.Vector3();
    const keys=new Set();
    let eWasDown = false;
    const onKeyDown=e=>{
      if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d","W","A","S","D","Shift"," ","e","E"].includes(e.key)) e.preventDefault();
      if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","w","a","s","d","W","A","S","D","Shift"," ","e","E"].includes(e.key)) keys.add(e.key.toLowerCase());
    };
    const onKeyUp=e=>keys.delete(e.key.toLowerCase());
    // Mouse camera: hold LEFT button and drag. No pointer lock; cursor remains available.
    const onPointerDown=e=>{
      if(e.pointerType !== "mouse" || e.button !== 0) return;
      dragging=true; lastX=e.clientX; lastY=e.clientY;
      renderer.domElement.style.cursor="grabbing";
      e.preventDefault();
    };
    const onPointerMove=e=>{
      if(!dragging) return;
      const dx=e.clientX-lastX, dy=e.clientY-lastY;
      cameraYaw += dx*.009;
      cameraPitch=THREE.MathUtils.clamp(cameraPitch+dy*.005,-.12,.82);
      lastX=e.clientX; lastY=e.clientY;
    };
    const onPointerUp=()=>{dragging=false;renderer.domElement.style.cursor="grab";};
    const onWheel=e=>{cameraDistance=THREE.MathUtils.clamp(cameraDistance+Math.sign(e.deltaY)*.7,4.2,15);};
    window.addEventListener("keydown",onKeyDown); window.addEventListener("keyup",onKeyUp);
    renderer.domElement.addEventListener("pointerdown",onPointerDown);
    window.addEventListener("pointermove",onPointerMove);
    window.addEventListener("pointerup",onPointerUp);
    window.addEventListener("pointercancel",onPointerUp);
    renderer.domElement.addEventListener("wheel",onWheel,{passive:true});

    const resize=()=>{const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);};
    const observer=new ResizeObserver(resize); observer.observe(host); resize();
    let frame=0, previous=0;
    const animate=now=>{
      frame=requestAnimationFrame(animate); const dt=Math.min((now-previous)/1000||0,.04); previous=now;
      if (cameraResetRef.current) { cameraYaw = 0; cameraPitch = 0.22; cameraDistance = 7; cameraResetRef.current = false; }
      let forward=(keys.has("w")||keys.has("arrowup")?1:0)-(keys.has("s")||keys.has("arrowdown")?1:0)-joystickRef.current.y;
      let sideways=(keys.has("d")||keys.has("arrowright")?1:0)-(keys.has("a")||keys.has("arrowleft")?1:0)+joystickRef.current.x;
      const moveLength=Math.hypot(forward,sideways);
      if(moveLength>1){forward/=moveLength;sideways/=moveLength;}
      const moving=moveLength>.08;
      const sprinting=runRef.current||keys.has("shift");
      const speed=sprinting?10.5:5.8;
      const angle=cameraYaw;
      const desiredX=moving?((sideways*Math.cos(angle))+(forward*Math.sin(angle)))*speed:0;
      const desiredZ=moving?((sideways*Math.sin(angle))-(forward*Math.cos(angle)))*speed:0;
      const smoothing=1-Math.exp(-(moving?20:18)*dt);
      moveVelocity.x=THREE.MathUtils.lerp(moveVelocity.x,desiredX,smoothing);
      moveVelocity.z=THREE.MathUtils.lerp(moveVelocity.z,desiredZ,smoothing);
      let nextX = avatar.position.x + moveVelocity.x * dt;
      let nextZ = avatar.position.z + moveVelocity.z * dt;
      const eDown = keys.has("e");
      const interactPressed = interactRef.current || (eDown && !eWasDown);
      eWasDown = eDown;
      if (insideRoom >= 0) {
        const room = interiorRooms[insideRoom];
        nextX = THREE.MathUtils.clamp(nextX, room.x - 5.9, room.x + 5.9);
        nextZ = THREE.MathUtils.clamp(nextZ, -5.65, 5.5);
        if (interactPressed && avatar.position.distanceTo(room.exit) < 1.25) {
          insideRoom = -1; avatar.position.copy(returnPosition); nextX = returnPosition.x; nextZ = returnPosition.z; moveVelocity.set(0, 0, 0); cameraYaw = 0;
          setHint("عدت إلى شوارع STORM CITY");
        }
      } else {
        nextX = THREE.MathUtils.clamp(nextX, -62, 435);
        nextZ = THREE.MathUtils.clamp(nextZ, -145, 145);
        nearbyEntrance = -1;
        for (let i = 0; i < cityEntrances.length; i++) {
          const entrance = cityEntrances[i];
          if (Math.hypot(avatar.position.x - entrance.x, avatar.position.z - entrance.z) < 3.25) { nearbyEntrance = i; break; }
        }
        if (interactPressed && nearbyEntrance >= 0) {
          const chosenEntrance = cityEntrances[nearbyEntrance];
          returnPosition.set(chosenEntrance.x, 0, chosenEntrance.z - 2.1);
          insideRoom = chosenEntrance.room;
          const room = interiorRooms[insideRoom];
          avatar.position.copy(room.spawn); nextX = room.spawn.x; nextZ = room.spawn.z; moveVelocity.set(0, 0, 0); cameraYaw = 0;
          setHint(`أنت داخل ${room.name} · اقترب من الباب واضغط E للخروج`);
        }
        // Solid building collision: the resident cannot walk through walls.
        for (const block of buildingColliders) {
          const penetrationX = block.halfW + .62 - Math.abs(nextX - block.x);
          const penetrationZ = block.halfD + .62 - Math.abs(nextZ - block.z);
          if (penetrationX > 0 && penetrationZ > 0) {
            if (penetrationX < penetrationZ) nextX = avatar.position.x;
            else nextZ = avatar.position.z;
            moveVelocity.multiplyScalar(.12);
          }
        }
      }
      cityExpansion.update(dt);
      interactRef.current = false;
      avatar.position.x = nextX;
      avatar.position.z = nextZ;
      if (insideRoom < 0 && nearbyEntrance >= 0) setHint(`اضغط E أو زر دخول المبنى للدخول إلى ${cityEntrances[nearbyEntrance].name}`);
      else if (insideRoom >= 0 && avatar.position.distanceTo(interiorRooms[insideRoom].exit) < 1.6) setHint(`اضغط E أو زر الخروج لمغادرة ${interiorRooms[insideRoom].name}`);
      const actuallyMoving=Math.hypot(moveVelocity.x,moveVelocity.z)>.22;
      if(actuallyMoving){const targetYaw=Math.atan2(-moveVelocity.x,-moveVelocity.z);let delta=((targetYaw-avatar.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;avatar.rotation.y+=delta*(1-Math.exp(-13*dt));}
      const walkCycle=now*.0085*(sprinting?1.55:1);
      const stride=actuallyMoving?Math.sin(walkCycle)*(sprinting ? .72 : .48):0;
      legPivots[0].rotation.x=stride; legPivots[1].rotation.x=-stride;
      armPivots[0].rotation.x=-stride*.72; armPivots[1].rotation.x=stride*.72;
      torso.position.y=1.38+(actuallyMoving?Math.abs(Math.sin(walkCycle*2))*(sprinting ? .075 : .045):0);
      if((jumpRef.current||keys.has(" "))&&grounded){verticalVelocity=7.2;grounded=false;jumpRef.current=false;}
      verticalVelocity-=19*dt;avatar.position.y+=verticalVelocity*dt;if(avatar.position.y<=0){avatar.position.y=0;verticalVelocity=0;grounded=true;}
      const target=new THREE.Vector3(avatar.position.x,1.85+avatar.position.y,avatar.position.z);
      const horizontalDistance=cameraDistance*Math.cos(cameraPitch);
      cameraPosition.set(target.x+Math.sin(cameraYaw)*horizontalDistance, target.y+cameraDistance*Math.sin(cameraPitch)+.65, target.z+Math.cos(cameraYaw)*horizontalDistance);
      cameraLook.copy(target);
      camera.position.lerp(cameraPosition,1-Math.exp(-16*dt));
      camera.lookAt(cameraLook);
      renderer.render(scene,camera);
    };
    frame=requestAnimationFrame(animate);
    return ()=>{document.body.style.overflow=previousBodyOverflow;document.documentElement.style.overflow=previousHtmlOverflow;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener("keydown",onKeyDown);window.removeEventListener("keyup",onKeyUp);window.removeEventListener("pointermove",onPointerMove);window.removeEventListener("pointerup",onPointerUp);window.removeEventListener("pointercancel",onPointerUp);renderer.domElement.removeEventListener("pointerdown",onPointerDown);renderer.domElement.removeEventListener("wheel",onWheel);renderer.dispose();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});if(renderer.domElement.parentNode===host)host.removeChild(renderer.domElement);};
  }, []);

  return <div className="storm-city-world-wrap" style={{position:"relative",width:"100%",height:"100%",minHeight:0,flex:"1 1 auto",overflow:"hidden",borderRadius:0,border:0,background:"#9bc9d0",boxShadow:"none"}}>
    <div ref={mountRef} className="storm-city-canvas" aria-label="مشهد ثلاثي الأبعاد لمدينة ستورم" style={{width:"100%",height:"100%",touchAction:"none",cursor:"grab"}} />
    <div className="storm-city-hud" style={{position:"absolute",top:"14px",right:"14px",display:"grid",gap:"7px",padding:"12px 15px",borderRadius:"14px",color:"white",background:"rgba(4,20,15,.78)",backdropFilter:"blur(10px)",pointerEvents:"auto",border:"1px solid rgba(0,191,98,.35)"}}><strong>🏙️ STORM CITY</strong><span>المنطقة المركزية · نسخة تجريبية</span><small>{hint}</small><button type="button" onClick={()=>{cameraResetRef.current=true;}} style={{border:"1px solid rgba(255,255,255,.25)",borderRadius:9,padding:"6px 9px",background:"rgba(0,191,98,.2)",color:"white",fontWeight:700,cursor:"pointer"}}>⟳ إعادة ضبط الكاميرا</button></div>
    <div className="storm-city-mobile-controls" style={{position:"absolute",inset:0,pointerEvents:"none",display:"flex",alignItems:"flex-end",justifyContent:"space-between",padding:"18px",direction:"ltr"}}>
      <div
        aria-label="عصا الحركة الافتراضية"
        onPointerDown={e=>{e.preventDefault();e.stopPropagation();joystickPointerRef.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();let x=(e.clientX-(r.left+r.width/2))/(r.width*.39);let y=(e.clientY-(r.top+r.height/2))/(r.height*.39);const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}if(Math.hypot(x,y)<.12){x=0;y=0;}joystickRef.current={x,y};setStickVisual({x,y});}}
        onPointerMove={e=>{if(joystickPointerRef.current!==e.pointerId)return;const r=e.currentTarget.getBoundingClientRect();let x=(e.clientX-(r.left+r.width/2))/(r.width*.39);let y=(e.clientY-(r.top+r.height/2))/(r.height*.39);const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}if(Math.hypot(x,y)<.12){x=0;y=0;}joystickRef.current={x,y};setStickVisual({x,y});}}
        onPointerUp={e=>{if(joystickPointerRef.current===e.pointerId){joystickPointerRef.current=null;joystickRef.current={x:0,y:0};setStickVisual({x:0,y:0});}}}
        onPointerCancel={e=>{if(joystickPointerRef.current===e.pointerId){joystickPointerRef.current=null;joystickRef.current={x:0,y:0};setStickVisual({x:0,y:0});}}}
        onLostPointerCapture={()=>{joystickPointerRef.current=null;joystickRef.current={x:0,y:0};setStickVisual({x:0,y:0});}}
        style={{pointerEvents:"auto",width:132,height:132,borderRadius:"50%",border:"2px solid rgba(255,255,255,.5)",background:"rgba(4,24,18,.38)",backdropFilter:"blur(5px)",position:"relative",touchAction:"none",boxShadow:"0 5px 22px rgba(0,0,0,.22)"}}
      ><span style={{position:"absolute",width:50,height:50,borderRadius:"50%",left:"50%",top:"50%",transform:`translate(calc(-50% + ${stickVisual.x*42}px),calc(-50% + ${stickVisual.y*42}px))`,background:"linear-gradient(145deg,#19d879,#087a46)",border:"2px solid rgba(255,255,255,.75)",boxShadow:"0 3px 12px rgba(0,0,0,.35)"}} /></div>
      <div style={{pointerEvents:"auto",display:"flex",alignItems:"flex-end",gap:10}}>
        <button type="button" onPointerDown={e=>{e.preventDefault();interactRef.current=true;}} style={{width:62,height:62,border:0,borderRadius:"50%",background:"rgba(16,54,68,.92)",color:"white",fontWeight:800,touchAction:"none",boxShadow:"0 4px 15px rgba(0,0,0,.25)"}}>🚪<small style={{display:"block",fontSize:10}}>{hint.includes("أنت داخل") ? "خروج" : "دخول"}</small></button>
        <button type="button" onPointerDown={e=>{e.preventDefault();runRef.current=true;}} onPointerUp={()=>runRef.current=false} onPointerLeave={()=>runRef.current=false} onPointerCancel={()=>runRef.current=false} style={{width:62,height:62,border:0,borderRadius:"50%",background:"rgba(4,61,41,.9)",color:"white",fontWeight:800,touchAction:"none",boxShadow:"0 4px 15px rgba(0,0,0,.25)"}}>🏃</button>
        <button type="button" onPointerDown={e=>{e.preventDefault();jumpRef.current=true;}} style={{width:68,height:68,border:0,borderRadius:"50%",background:"linear-gradient(145deg,#18c978,#087a46)",color:"white",fontWeight:800,touchAction:"none",boxShadow:"0 4px 15px rgba(0,0,0,.3)"}}>⬆️<small style={{display:"block",fontSize:10}}>قفز</small></button>
      </div>
    </div>
    <div style={{position:"absolute",bottom:12,left:"50%",transform:"translateX(-50%)",padding:"6px 10px",borderRadius:10,background:"rgba(4,20,15,.72)",color:"white",fontSize:11,pointerEvents:"none",whiteSpace:"nowrap"}}>العصا للحركة · اسحب لتدوير الكاميرا · E للدخول والخروج · WASD و Shift للجري</div>
  </div>;
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [stormAiAccess, setStormAiAccess] = useState(false);
const [stormAiRole, setStormAiRole] = useState("");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isSignupOpen, setIsSignupOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [isContentTypeOpen, setIsContentTypeOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState("appearance");

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("storm-theme") === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });

  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [postFile, setPostFile] = useState(null);
  const [postCategory, setPostCategory] = useState("عام");
  const [activeCategory, setActiveCategory] = useState("الكل");
  const [publishing, setPublishing] = useState(false);
  const [activeTab, setActiveTab] = useState("home");
  const [reelsMuted, setReelsMuted] = useState(true);
  const [busyPosts, setBusyPosts] = useState([]);
  const [tubeMode, setTubeMode] = useState("videos");
  const [storyItems, setStoryItems] = useState([]);
  const [isStoryCreateOpen, setIsStoryCreateOpen] = useState(false);
  const [storyFile, setStoryFile] = useState(null);
  const [storyCaption, setStoryCaption] = useState("");
  const [storyPublishing, setStoryPublishing] = useState(false);
  const [activeStory, setActiveStory] = useState(null);
  const [postVideoKind, setPostVideoKind] = useState("long");
  const [selectedContentType, setSelectedContentType] = useState("video");
  const [selectedTubePost, setSelectedTubePost] = useState(null);
  const [libraryItems, setLibraryItems] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryTitle, setLibraryTitle] = useState("");
  const [libraryDescription, setLibraryDescription] = useState("");
  const [libraryCategory, setLibraryCategory] = useState("كتب ومراجع");
  const [libraryFile, setLibraryFile] = useState(null);
  const [libraryUploading, setLibraryUploading] = useState(false);
  const [showLibraryUpload, setShowLibraryUpload] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [selectedLibraryItem, setSelectedLibraryItem] = useState(null);
  const [stormCloudItems, setStormCloudItems] = useState(() => {
    try {
      const saved = localStorage.getItem("storm-cloud-items");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [stormCloudFilter, setStormCloudFilter] = useState("all");
  const [isStormCloudFormOpen, setIsStormCloudFormOpen] = useState(false);
  const [editingStormCloudId, setEditingStormCloudId] = useState(null);
  const [stormCloudName, setStormCloudName] = useState("");
  const [stormCloudUrl, setStormCloudUrl] = useState("");
  const [stormCloudType, setStormCloudType] = useState("game");
  const [activeStormCloudItem, setActiveStormCloudItem] = useState(null);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatConnected, setChatConnected] = useState(false);
  const [chatError, setChatError] = useState("");

  const [directPeople, setDirectPeople] = useState([]);
  const [directPeopleLoading, setDirectPeopleLoading] = useState(false);
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [directMessages, setDirectMessages] = useState([]);
  const [directDraft, setDirectDraft] = useState("");
  const [directLoading, setDirectLoading] = useState(false);
  const [directSending, setDirectSending] = useState(false);
  const [directError, setDirectError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem("storm-cloud-items", JSON.stringify(stormCloudItems));
    } catch {
      showToast("تعذّر حفظ روابط Storm Cloud على هذا المتصفح.", "error");
    }
  }, [stormCloudItems]);

  function openStormCloudForm(item = null) {
    setEditingStormCloudId(item?.id || null);
    setStormCloudName(item?.name || "");
    let editableUrl = item?.url || "https://";
    if (item?.url) {
      try { editableUrl = normalizeStormCloudUrl(item.url); } catch { /* keep the saved value editable */ }
    }
    setStormCloudUrl(editableUrl);
    setStormCloudType(item?.type || "game");
    setIsStormCloudFormOpen(true);
  }

  function saveStormCloudItem(event) {
    event.preventDefault();
    const cleanName = stormCloudName.trim();
    const cleanUrl = stormCloudUrl.trim();
    if (!cleanName) {
      showToast("اكتب اسم اللعبة أو الموقع أولاً.", "error");
      return;
    }
    let normalizedUrl;
    try {
      normalizedUrl = normalizeStormCloudUrl(cleanUrl);
    } catch {
      showToast("الرابط غير صالح. استخدم رابطاً يبدأ بـ https:// أو http://", "error");
      return;
    }
    const item = {
      id: editingStormCloudId || `cloud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: cleanName,
      url: normalizedUrl,
      type: stormCloudType,
    };
    setStormCloudItems((current) => editingStormCloudId
      ? current.map((entry) => entry.id === editingStormCloudId ? item : entry)
      : [item, ...current]);
    setIsStormCloudFormOpen(false);
    setEditingStormCloudId(null);
    showToast(editingStormCloudId ? "تم تعديل العنصر." : "تمت إضافة العنصر إلى Storm Cloud.");
  }

  function deleteStormCloudItem(item) {
    if (!window.confirm(`هل تريد حذف «${item.name}» من Storm Cloud؟`)) return;
    setStormCloudItems((current) => current.filter((entry) => entry.id !== item.id));
    if (activeStormCloudItem?.id === item.id) setActiveStormCloudItem(null);
    showToast("تم حذف العنصر.");
  }

  function showToast(text, type = "success") {
    if (!text) return;
    setToast({ text, type, id: Date.now() });
  }

  useEffect(() => {
    if (!message) return;
    showToast(message, /تعذّر|خطأ|غير صالح|يجب|لا يمكن/i.test(message) ? "error" : "success");
  }, [message]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!user) {
      setOnlineUserIds([]);
      return;
    }

    const presenceChannel = supabase.channel("storm-world-presence", {
      config: { presence: { key: user.id } },
    });

    const syncOnlineMembers = () => {
      const state = presenceChannel.presenceState();
      const ids = Object.values(state)
        .flat()
        .map((entry) => entry?.user_id)
        .filter(Boolean);
      setOnlineUserIds([...new Set(ids)]);
    };

    presenceChannel
      .on("presence", { event: "sync" }, syncOnlineMembers)
      .on("presence", { event: "join" }, syncOnlineMembers)
      .on("presence", { event: "leave" }, syncOnlineMembers)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await presenceChannel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
          });
          syncOnlineMembers();
        }
      });

    return () => {
      supabase.removeChannel(presenceChannel);
    };
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem("storm-theme", theme);
    } catch (error) {
      console.error("Theme saving error:", error);
    }

    document.documentElement.setAttribute("data-theme", theme);
    document.body.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("theme-light", theme === "light");
    document.body.classList.toggle("theme-light", theme === "light");
  }, [theme]);

  useEffect(() => {
    const hasOpenModal =
      isLoginOpen || isSignupOpen || isPublishOpen || isContentTypeOpen || isSettingsOpen;

    document.body.classList.toggle("modal-open", hasOpenModal);
    document.body.style.overflow = hasOpenModal ? "hidden" : "";

    return () => {
      document.body.classList.remove("modal-open");
      document.body.style.overflow = "";
    };
  }, [isLoginOpen, isSignupOpen, isPublishOpen, isContentTypeOpen, isSettingsOpen]);

  useEffect(() => {
    function handleEscape(event) {
      if (event.key !== "Escape") return;

      if (isSettingsOpen) {
        closeSettings();
      } else if (isLoginOpen || isSignupOpen || isPublishOpen || isContentTypeOpen) {
        closeModals();
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isLoginOpen, isSignupOpen, isPublishOpen, isContentTypeOpen, isSettingsOpen]);

  useEffect(() => {
    let active = true;

    async function loadProfile(currentUser) {
      if (!currentUser) {
        if (active) setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", currentUser.id)
        .single();

      if (!active) return;

      if (error) {
        console.error("Profile loading error:", error.message);
        setProfile(null);
      } else {
        setProfile(data);
      }
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error(error.message);
        return;
      }

      if (!active) return;

      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) setActiveTab("home");
      loadProfile(currentUser);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;

      if (!active) return;

      setUser(currentUser);
      loadProfile(currentUser);

      if (currentUser) {
        setActiveTab("home");
        setIsLoginOpen(false);
        setIsSignupOpen(false);
      } else {
        setIsSettingsOpen(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let active = true;

    async function checkStormAiAccess() {
      setStormAiAccess(false);
      setStormAiRole("");

      if (!user) return;

      const { data, error } = await supabase
        .from("storm_ai_employees")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.error("STORM AI access error:", error.message);
        return;
      }

      if (data) {
        setStormAiAccess(true);
        setStormAiRole(data.role);
      }
    }

    checkStormAiAccess();

    return () => {
      active = false;
    };
  }, [user]);

  // STORM CITY is available to every signed-in user.
  // stormAiAccess remains reserved for the protected STORM HQ area.
  useEffect(() => {
    if (user) {
      loadPosts();
      loadStories();
    } else {
      setPosts([]);
      setChatMessages([]);
      setStoryItems([]);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setNotificationsOpen(false);
      return undefined;
    }

    loadNotifications();
    const channel = supabase
      .channel(`storm-notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          loadNotifications();
          const text = payload.new?.content || "لديك إشعار جديد";
          showToast(`🔔 ${text}`, "success");
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  useEffect(() => {
    if (!user || activeTab !== "reels") return;
    loadStories();
  }, [user, activeTab]);

  useEffect(() => {
    if (user && activeTab === "stormbooks") loadLibraryItems();
  }, [user, activeTab]);

  useEffect(() => {
    if (activeTab !== "reels") return;

    const videos = document.querySelectorAll(".storm-reel-video");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = entry.target;

          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        });
      },
      {
        threshold: [0, 0.65, 1],
      }
    );

    videos.forEach((video) => observer.observe(video));

    return () => {
      observer.disconnect();
      videos.forEach((video) => video.pause());
    };
  }, [activeTab, posts]);

  useEffect(() => {
    if (!user || activeTab !== "community") {
      setChatConnected(false);
      return undefined;
    }

    let active = true;
    loadCommunityMessages();

    const channel = supabase
      .channel("storm-community-chat")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_messages",
        },
        async (payload) => {
          const newMessage = payload.new;
          const { data: author } = await supabase
            .from("profiles")
            .select("id, username, display_name")
            .eq("id", newMessage.user_id)
            .maybeSingle();

          if (!active) return;

          const messageWithAuthor = { ...newMessage, author: author || null };
          setChatMessages((previous) => {
            if (previous.some((item) => item.id === messageWithAuthor.id)) {
              return previous;
            }
            return [...previous, messageWithAuthor].sort(
              (a, b) => new Date(a.created_at) - new Date(b.created_at)
            );
          });
        }
      )
      .subscribe((status) => {
        if (!active) return;
        setChatConnected(status === "SUBSCRIBED");
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setChatError("تعذّر الاتصال الفوري. يمكنك المحاولة بعد قليل.");
        }
      });

    return () => {
      active = false;
      setChatConnected(false);
      supabase.removeChannel(channel);
    };
  }, [user, activeTab]);

  useEffect(() => {
    if (activeTab !== "community") return;
    const messageList = document.getElementById("community-chat-scroll");
    if (messageList) messageList.scrollTop = messageList.scrollHeight;
  }, [chatMessages, activeTab]);

  useEffect(() => {
    if (!user || activeTab !== "messages") return undefined;

    let active = true;
    loadDirectPeople();
    if (selectedChatUser?.id) loadDirectMessages(selectedChatUser.id);

    const channel = supabase
      .channel(`storm-direct-messages-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "direct_messages",
        },
        (payload) => {
          const incoming = payload.new;
          const belongsToUser =
            incoming.sender_id === user.id || incoming.receiver_id === user.id;
          const belongsToOpenChat =
            selectedChatUser &&
            (incoming.sender_id === selectedChatUser.id ||
              incoming.receiver_id === selectedChatUser.id);

          if (active && belongsToUser && belongsToOpenChat) {
            loadDirectMessages(selectedChatUser.id);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user, activeTab, selectedChatUser?.id]);

  useEffect(() => {
    if (activeTab !== "messages") return;
    const messageList = document.getElementById("direct-chat-scroll");
    if (messageList) messageList.scrollTop = messageList.scrollHeight;
  }, [directMessages, activeTab, selectedChatUser?.id]);

  async function loadNotifications() {
    if (!user) return;
    setNotificationsLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, recipient_id, actor_id, type, entity_id, content, is_read, created_at")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;

      const actorIds = [...new Set((data || []).map((item) => item.actor_id).filter(Boolean))];
      let actorsById = {};
      if (actorIds.length) {
        const { data: actors, error: actorsError } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", actorIds);
        if (!actorsError) {
          actorsById = Object.fromEntries((actors || []).map((actor) => [actor.id, actor]));
        }
      }

      setNotifications((data || []).map((item) => ({
        ...item,
        actor: actorsById[item.actor_id] || null,
      })));
    } catch (error) {
      console.error("Notifications loading error:", error.message);
    } finally {
      setNotificationsLoading(false);
    }
  }

  async function markNotificationRead(notificationId) {
    if (!user || !notificationId) return;
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId)
      .eq("recipient_id", user.id);
    if (error) {
      showToast("تعذّر تحديث الإشعار.", "error");
      return;
    }
    setNotifications((previous) => previous.map((item) =>
      item.id === notificationId ? { ...item, is_read: true } : item
    ));
  }

  async function markAllNotificationsRead() {
    if (!user || unreadNotificationCount === 0) return;
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("recipient_id", user.id)
      .eq("is_read", false);
    if (error) {
      showToast("تعذّر تحديث الإشعارات.", "error");
      return;
    }
    setNotifications((previous) => previous.map((item) => ({ ...item, is_read: true })));
  }

  function openNotification(item) {
    markNotificationRead(item.id);
    setNotificationsOpen(false);
    if (item.type === "message") {
      setActiveTab("messages");
    } else {
      setActiveTab("home");
    }
  }

  const unreadNotificationCount = notifications.filter((item) => !item.is_read).length;

  async function loadDirectPeople() {
    if (!user) return;
    setDirectPeopleLoading(true);
    setDirectError("");

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .neq("id", user.id)
        .order("username", { ascending: true })
        .limit(100);

      if (error) throw error;
      setDirectPeople(data || []);
    } catch (error) {
      console.error("Direct message people loading error:", error.message);
      setDirectError("تعذّر تحميل قائمة الأعضاء: " + error.message);
    } finally {
      setDirectPeopleLoading(false);
    }
  }

  async function loadDirectMessages(otherUserId) {
    if (!user || !otherUserId) return;
    setDirectLoading(true);
    setDirectError("");

    try {
      const filter =
        `and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),` +
        `and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`;

      const { data, error } = await supabase
        .from("direct_messages")
        .select("id, sender_id, receiver_id, content, created_at")
        .or(filter)
        .order("created_at", { ascending: true })
        .limit(200);

      if (error) throw error;
      setDirectMessages(data || []);
    } catch (error) {
      console.error("Direct messages loading error:", error.message);
      setDirectError("تعذّر تحميل المحادثة: " + error.message);
    } finally {
      setDirectLoading(false);
    }
  }

  function openDirectConversation(person) {
    setSelectedChatUser(person);
    setDirectMessages([]);
    setDirectDraft("");
    setDirectError("");
  }

  async function sendDirectMessage(event) {
    event.preventDefault();
    const content = directDraft.trim();
    if (!content || !user || !selectedChatUser || directSending) return;

    if (content.length > 2000) {
      setDirectError("الرسالة طويلة جداً. الحد الأقصى 2000 حرف.");
      return;
    }

    setDirectSending(true);
    setDirectError("");

    try {
      const { data, error } = await supabase
        .from("direct_messages")
        .insert({
          sender_id: user.id,
          receiver_id: selectedChatUser.id,
          content,
        })
        .select("id, sender_id, receiver_id, content, created_at")
        .single();

      if (error) throw error;
      setDirectMessages((previous) => {
        if (previous.some((item) => item.id === data.id)) return previous;
        return [...previous, data];
      });
      setDirectDraft("");
    } catch (error) {
      console.error("Direct message sending error:", error.message);
      setDirectError("تعذّر إرسال الرسالة: " + error.message);
    } finally {
      setDirectSending(false);
    }
  }

  async function loadCommunityMessages() {
    setChatLoading(true);
    setChatError("");

    try {
      const { data: messagesData, error: messagesError } = await supabase
        .from("community_messages")
        .select("id, user_id, content, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (messagesError) throw messagesError;

      const userIds = [...new Set((messagesData || []).map((item) => item.user_id))];
      let profileMap = {};

      if (userIds.length) {
        const { data: profilesData, error: profilesError } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", userIds);

        if (profilesError) throw profilesError;
        (profilesData || []).forEach((item) => {
          profileMap[item.id] = item;
        });
      }

      setChatMessages(
        (messagesData || [])
          .map((item) => ({ ...item, author: profileMap[item.user_id] || null }))
          .reverse()
      );
    } catch (error) {
      console.error("Community chat loading error:", error.message);
      setChatError(
        error.message.includes("community_messages")
          ? "جدول الدردشة لم يُجهّز بعد. نفّذ ملف SQL المرفق أولاً."
          : "تعذّر تحميل رسائل الدردشة: " + error.message
      );
    } finally {
      setChatLoading(false);
    }
  }

  async function sendCommunityMessage(event) {
    event.preventDefault();
    const content = chatDraft.trim();
    if (!content || !user || chatSending) return;

    if (content.length > 2000) {
      setChatError("الرسالة طويلة جداً. الحد الأقصى 2000 حرف.");
      return;
    }

    setChatSending(true);
    setChatError("");

    try {
      const { data: insertedMessage, error } = await supabase
        .from("community_messages")
        .insert({ user_id: user.id, content })
        .select("id, user_id, content, created_at")
        .single();

      if (error) throw error;

      const { data: author } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .eq("id", user.id)
        .maybeSingle();

      const messageWithAuthor = { ...insertedMessage, author: author || profile };
      setChatMessages((previous) => {
        if (previous.some((item) => item.id === messageWithAuthor.id)) {
          return previous;
        }
        return [...previous, messageWithAuthor].sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        );
      });
      setChatDraft("");
    } catch (error) {
      console.error("Community chat send error:", error.message);
      setChatError("تعذّر إرسال الرسالة: " + error.message);
    } finally {
      setChatSending(false);
    }
  }

  async function loadPosts() {
    setPostsLoading(true);

    try {
      const { data: postData, error: postError } = await supabase
        .from("posts")
        .select("*")
        .order("created_at", { ascending: false });

      if (postError) throw postError;

      if (!postData?.length) {
        setPosts([]);
        return;
      }

      const postIds = postData.map((post) => post.id);
      const userIds = [...new Set(postData.map((post) => post.user_id))];

      const [profilesResult, likesResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", userIds),

        supabase
          .from("post_likes")
          .select("post_id, user_id")
          .in("post_id", postIds),
      ]);

      if (profilesResult.error) throw profilesResult.error;
      if (likesResult.error) throw likesResult.error;

      const profileMap = {};
      const likesMap = {};

      (profilesResult.data || []).forEach((item) => {
        profileMap[item.id] = item;
      });

      (likesResult.data || []).forEach((like) => {
        if (!likesMap[like.post_id]) likesMap[like.post_id] = [];
        likesMap[like.post_id].push(like);
      });

      setPosts(
        postData.map((post) => ({
          ...post,
          author: profileMap[post.user_id],
          likes: likesMap[post.id] || [],
        }))
      );
    } catch (error) {
      console.error("Posts loading error:", error.message);
      setMessage("تعذّر تحميل المنشورات: " + error.message);
    } finally {
      setPostsLoading(false);
    }
  }

  async function loadStories() {
    const { data, error } = await supabase
      .from("stories")
      .select("id, user_id, media_url, media_type, caption, created_at, expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Stories loading error:", error.message);
      return;
    }

    const storyUserIds = [...new Set((data || []).map((story) => story.user_id))];
    let authors = {};
    if (storyUserIds.length) {
      const { data: people, error: peopleError } = await supabase
        .from("profiles")
        .select("id, username, display_name")
        .in("id", storyUserIds);

      if (!peopleError) {
        (people || []).forEach((person) => {
          authors[person.id] = person;
        });
      }
    }

    setStoryItems((data || []).map((story) => ({
      ...story,
      author: authors[story.user_id] || null,
    })));
  }

  async function publishStory(event) {
    event.preventDefault();
    if (!storyFile || !user || storyPublishing) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
    if (!allowedTypes.includes(storyFile.type)) {
      setMessage("نوع ملف القصة غير مدعوم.");
      return;
    }
    if (storyFile.size > 50 * 1024 * 1024) {
      setMessage("حجم القصة يجب ألا يتجاوز 50 ميغابايت.");
      return;
    }

    setStoryPublishing(true);
    setMessage("");
    try {
      const mediaType = storyFile.type.startsWith("image/") ? "image" : "video";
      const extension = storyFile.name.split(".").pop();
      const filePath = `${user.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("storm-stories")
        .upload(filePath, storyFile, { contentType: storyFile.type });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from("storm-stories")
        .getPublicUrl(filePath);

      const { error: insertError } = await supabase.from("stories").insert({
        user_id: user.id,
        media_url: publicData.publicUrl,
        media_type: mediaType,
        caption: storyCaption.trim(),
      });

      if (insertError) throw insertError;

      setStoryFile(null);
      setStoryCaption("");
      setIsStoryCreateOpen(false);
      const input = document.getElementById("storm-story-file");
      if (input) input.value = "";
      await loadStories();
      setMessage("تم نشر قصتك. ستختفي بعد 24 ساعة.");
    } catch (error) {
      setMessage("تعذّر نشر القصة: " + error.message);
    } finally {
      setStoryPublishing(false);
    }
  }

  function openStory(story) {
    setActiveStory(story);
  }

  function closeStory() {
    setActiveStory(null);
  }

  function usernameEmail(value) {
    return `${value.trim().toLowerCase()}@users.stormworld.invalid`;
  }

  function validateUsername(value) {
    return /^[a-zA-Z0-9_]{3,20}$/.test(value);
  }

  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    if (!validateUsername(cleanUsername)) {
      setMessage("اسم المستخدم يجب أن يكون من 3 إلى 20 حرفاً أو رقماً أو _");
      return;
    }

    if (password.length < 8) {
      setMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameEmail(cleanUsername),
        password,
      });

      if (error) throw error;

      setUsername("");
      setPassword("");
      setIsLoginOpen(false);
      setMessage("");
      showToast("مرحباً بعودتك إلى عالم العاصفة");
    } catch (error) {
      setMessage(
        error.message === "Invalid login credentials"
          ? "اسم المستخدم أو كلمة المرور غير صحيحة."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(event) {
    event.preventDefault();
    setMessage("");

    const cleanUsername = username.trim().toLowerCase();

    if (!validateUsername(cleanUsername)) {
      setMessage("اسم المستخدم يجب أن يكون من 3 إلى 20 حرفاً أو رقماً أو _");
      return;
    }

    if (password.length < 8) {
      setMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("كلمتا المرور غير متطابقتين.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: usernameEmail(cleanUsername),
        password,
        options: {
          data: { username: cleanUsername },
        },
      });

      if (error) throw error;

      if (data.session) {
        setIsSignupOpen(false);
        setUsername("");
        setPassword("");
        setConfirmPassword("");
        setMessage("");
      } else {
        setMessage("تم إنشاء الحساب. لم يتم تسجيل الدخول تلقائياً.");
      }
    } catch (error) {
      setMessage(
        error.message.toLowerCase().includes("already")
          ? "اسم المستخدم مستخدم بالفعل."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
    } else {
      setUser(null);
      setProfile(null);
      setPosts([]);
      setNotifications([]);
      setNotificationsOpen(false);
      setIsSettingsOpen(false);
      setMessage("");
      setActiveTab("home");
    }
  }

  async function loadLibraryItems() {
    setLibraryLoading(true);
    try {
      const { data, error } = await supabase
        .from("storm_books")
        .select("id, user_id, title, description, category, file_name, file_url, file_type, file_size, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const ids = [...new Set((data || []).map((item) => item.user_id))];
      let profileMap = {};
      if (ids.length) {
        const { data: profiles, error: profileError } = await supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", ids);
        if (profileError) throw profileError;
        (profiles || []).forEach((profile) => { profileMap[profile.id] = profile; });
      }
      setLibraryItems((data || []).map((item) => ({ ...item, author: profileMap[item.user_id] || null })));
    } catch (error) {
      setMessage("تعذّر تحميل StormBooks: " + error.message);
    } finally {
      setLibraryLoading(false);
    }
  }

  async function handleLibraryUpload(event) {
    event.preventDefault();
    if (!libraryTitle.trim() || !libraryFile) {
      setMessage("أضف عنواناً واختر ملفاً للمكتبة.");
      return;
    }
    if (libraryFile.size > 50 * 1024 * 1024) {
      setMessage("حجم الملف يجب ألا يتجاوز 50 ميغابايت حسب حد التخزين الحالي.");
      return;
    }
    setLibraryUploading(true);
    setMessage("");
    try {
      const safeName = libraryFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${user.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("storm-books")
        .upload(filePath, libraryFile, { contentType: libraryFile.type || "application/octet-stream", upsert: false });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("storm-books").getPublicUrl(filePath);
      const { error: insertError } = await supabase.from("storm_books").insert({
        user_id: user.id,
        title: libraryTitle.trim(),
        description: libraryDescription.trim(),
        category: libraryCategory,
        file_name: libraryFile.name,
        file_url: publicData.publicUrl,
        file_type: libraryFile.type || "application/octet-stream",
        file_size: libraryFile.size,
        storage_path: filePath,
      });
      if (insertError) throw insertError;
      setLibraryTitle("");
      setLibraryDescription("");
      setLibraryCategory("كتب ومراجع");
      setLibraryFile(null);
      setShowLibraryUpload(false);
      const input = document.getElementById("stormbooks-file");
      if (input) input.value = "";
      await loadLibraryItems();
      setMessage("تمت إضافة الملف إلى StormBooks بنجاح.");
    } catch (error) {
      setMessage("تعذّرت إضافة الملف: " + error.message);
    } finally {
      setLibraryUploading(false);
    }
  }

  async function toggleStormBooksFullscreen() {
    const reader = document.querySelector(".stormbooks-reader");
    if (!reader) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (reader.requestFullscreen) {
        await reader.requestFullscreen();
      } else {
        setMessage("ملء الشاشة غير مدعوم في هذا المتصفح.");
      }
    } catch (error) {
      setMessage("تعذّر تفعيل ملء الشاشة. جرّب السماح للمتصفح بذلك.");
    }
  }

  function formatFileSize(bytes) {
    if (!bytes) return "حجم غير معروف";
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function libraryFileIcon(type = "") {
    if (type.startsWith("audio/")) return "🎧";
    if (type.startsWith("video/")) return "🎬";
    if (type.startsWith("image/")) return "🖼️";
    if (type.includes("pdf")) return "📕";
    if (type.includes("word") || type.includes("document")) return "📝";
    if (type.includes("zip") || type.includes("compressed")) return "🗜️";
    return "📁";
  }

  async function handlePublish(event) {
    event.preventDefault();

    const title = postContent.trim();
    if (!title) {
      setMessage("اكتب عنوان المنشور أولاً.");
      return;
    }

    const isText = selectedContentType === "text";
    const isImage = selectedContentType === "image";
    const isVideo = selectedContentType === "long" || selectedContentType === "short";

    if (!isText && !postFile) {
      setMessage(isImage ? "اختر صورة قبل النشر." : "اختر ملف الفيديو قبل النشر.");
      return;
    }
    if (isImage && !postFile.type.startsWith("image/")) {
      setMessage("اختر ملف صورة صالحاً.");
      return;
    }
    if (isVideo && !postFile.type.startsWith("video/")) {
      setMessage("اختر ملف فيديو صالحاً.");
      return;
    }

    setPublishing(true);
    setMessage("");

    try {
      let mediaUrl = null;
      let mediaType = null;

      if (postFile) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"];
        if (!allowedTypes.includes(postFile.type)) throw new Error("نوع الملف غير مدعوم.");
        if (postFile.size > 50 * 1024 * 1024) throw new Error("حجم الملف يجب ألا يتجاوز 50 ميغابايت.");

        mediaType = isImage ? "image" : "video";
        const extension = postFile.name.split(".").pop();
        const filePath = `${user.id}/${Date.now()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("post-media").upload(filePath, postFile, { contentType: postFile.type });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("post-media").getPublicUrl(filePath);
        mediaUrl = data.publicUrl;
      }

      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        content: title,
        media_url: mediaUrl,
        media_type: mediaType,
        video_kind: isVideo ? postVideoKind : null,
        category: postCategory,
      });
      if (error) throw error;

      setPostContent("");
      setPostFile(null);
      setPostCategory("عام");
      setPostVideoKind("long");
      setSelectedContentType("long");
      const fileInput = document.getElementById("post-file");
      if (fileInput) fileInput.value = "";
      setIsPublishOpen(false);
      await loadPosts();
      setMessage("تم نشر منشورك بنجاح.");
    } catch (error) {
      setMessage("تعذّر نشر المنشور: " + error.message);
    } finally {
      setPublishing(false);
    }
  }

  async function toggleLike(post) {
    if (busyPosts.includes(post.id)) return;

    setBusyPosts((previous) => [...previous, post.id]);

    const alreadyLiked = post.likes.some(
      (like) => like.user_id === user.id
    );

    try {
      if (alreadyLiked) {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("post_likes").insert({
          post_id: post.id,
          user_id: user.id,
        });

        if (error) throw error;
      }

      await loadPosts();
    } catch (error) {
      setMessage("تعذّر تحديث الإعجاب: " + error.message);
    } finally {
      setBusyPosts((previous) =>
        previous.filter((id) => id !== post.id)
      );
    }
  }

  async function sharePost(post) {
    const shareData = {
      title: "منشور من Storm World",
      text: post.content,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          `${post.content}\n${window.location.href}`
        );
        setMessage("تم نسخ نص المنشور والرابط.");
      } else {
        setMessage("المشاركة غير مدعومة في هذا المتصفح.");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setMessage("تعذّرت مشاركة المنشور.");
      }
    }
  }

  function closeModals() {
    setIsLoginOpen(false);
    setIsSignupOpen(false);
    setIsPublishOpen(false);
    setIsContentTypeOpen(false);
    setMessage("");
    setPassword("");
    setConfirmPassword("");
  }

  function closeSettings() {
    setIsSettingsOpen(false);
    setSettingsSection("appearance");
  }

  function openLogin() {
    closeModals();
    setIsLoginOpen(true);
  }

  function openSignup() {
    closeModals();
    setIsSignupOpen(true);
  }

  function openContentTypeChooser() {
    setMessage("");
    setPostContent("");
    setPostFile(null);
    setIsContentTypeOpen(true);
  }

  function chooseContentType(type) {
    setIsContentTypeOpen(false);
    setMessage("");
    if (type === "story") {
      setStoryFile(null);
      setStoryCaption("");
      setIsStoryCreateOpen(true);
      return;
    }
    setSelectedContentType(type);
    setPostVideoKind(type === "short" ? "short" : "long");
    setPostContent("");
    setPostFile(null);
    setIsPublishOpen(true);
  }

  function openSettings(section = "appearance") {
    setSettingsSection(section);
    setIsSettingsOpen(true);
  }

  function toggleTheme() {
    setTheme((previous) =>
      previous === "dark" ? "light" : "dark"
    );
  }

  const displayedUsername =
    profile?.username ||
    user?.user_metadata?.username ||
    "عضو العاصفة";

  function formatDate(date) {
    return new Date(date).toLocaleString("ar-DZ", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  const filteredPosts =
    activeCategory === "الكل"
      ? posts
      : posts.filter((post) => post.category === activeCategory);

  return (
    <main>
      {!user ? (
        <>
          <nav className="navbar">
            <h2 className="brand">
              <img src="/storm-logo.jpg" alt="Storm World" className="logo" />
              STORM WORLD
            </h2>

            <div className="nav-links">
              <a href="/">الرئيسية</a>
              <a href="#community">المجتمع</a>
              <a href="#storm-cloud">Storm Cloud ☁️</a>
            </div>

            <div className="nav-actions">
              <button type="button" className="login-link" onClick={openLogin}>
                تسجيل الدخول
              </button>
              <button type="button" className="signup-link" onClick={openSignup}>
                إنشاء حساب
              </button>
            </div>
          </nav>

          <section className="hero">
            <img
              src="/storm-logo.jpg"
              alt="شعار شبكة عالم العاصفة"
              className="hero-logo"
            />
            <p className="tag">مرحباً بك في عالم العاصفة</p>

            <h1 className="storm-slogan" dir="ltr">
              We don’t follow the future,
              <br />
              We create the storm.
            </h1>

            <p className="description">
              منصة اجتماعية وعلمية تفاعلية تجمع محبي العلوم
              والتكنولوجيا والإبداع في عالم رقمي واحد.
            </p>
            <button className="start" onClick={openSignup}>
              انضم إلى عالمنا
            </button>
          </section>

          <section id="vision" className="vision">
            <h2>رؤيتنا</h2>
            <p>
              بناء مجتمع رقمي يتشارك فيه الأعضاء المعرفة،
              ويكتشفون العلوم، ويتعاونون لصناعة أفكار المستقبل.
            </p>
          </section>

          <section className="features">
            <article>
              <span>🔬</span>
              <h3>العالم العلمي</h3>
              <p>اكتشف الفيزياء والعلوم والتكنولوجيا.</p>
            </article>
            <article>
              <span>🌐</span>
              <h3>المجتمع</h3>
              <p>تواصل وتبادل الأفكار مع محبي المعرفة.</p>
            </article>
            <article>
              <span>🚀</span>
              <h3>الابتكار</h3>
              <p>نحوّل الأفكار إلى مشاريع وإبداعات.</p>
            </article>
          </section>

          <footer>© 2027 Storm World — شبكة عالم العاصفة</footer>
        </>
      ) : (
        <div className={`social-app ${theme === "light" ? "theme-light" : ""} ${["community", "messages"].includes(activeTab) ? "is-fullscreen-messaging" : ""} ${activeTab === "stormcity" ? "is-storm-city" : ""}`} style={activeTab === "stormcity" ? {position:"fixed",inset:0,zIndex:9999,height:"100dvh",minHeight:"100dvh",width:"100vw",maxWidth:"none",overflow:"hidden",display:"flex",flexDirection:"column",padding:0,margin:0,borderRadius:0} : undefined}>
          <header className="social-header" style={activeTab === "stormcity" ? {display:"none"} : undefined}>
            <div className="header-brand-box">
              <img src="/storm-logo.jpg" alt="Storm World" className="logo" />
              <div>
                <strong>STORM WORLD</strong>
                <small>شبكة عالم العاصفة</small>
              </div>
            </div>

            <nav className="social-nav">
              {[
                ["home", "🏠 الرئيسية"],
                ["community", "🌐 المجتمع"],
                ["messages", "✉️ الرسائل"],
                ["stormbooks", "📚 StormBooks"],
                ["stormcloud", "☁️ Storm Cloud"],
          ["stormcity", "🏙️ STORM CITY"],
              ].map(([tab, label]) => (
                <button
                  type="button"
                  key={tab}
                  className={activeTab === tab ? "active" : ""}
                  onClick={() => setActiveTab(tab)}
                >
                  {label}
                </button>
              ))}
            </nav>

            <nav className="mobile-bottom-nav" aria-label="التنقل الرئيسي">
  <button type="button" className={activeTab === "home" ? "active" : ""} onClick={() => setActiveTab("home")}>
    <span>⌂</span><small>الرئيسية</small>
  </button>

  <button type="button" className={activeTab === "community" ? "active" : ""} onClick={() => setActiveTab("community")}>
    <span>◎</span><small>المجتمع</small>
  </button>

  <button type="button" className="mobile-nav-add" onClick={openContentTypeChooser} aria-label="إضافة منشور">
    <span>＋</span><small>إضافة</small>
  </button>

  <button type="button" className={activeTab === "messages" ? "active" : ""} onClick={() => setActiveTab("messages")}>
    <span>✉</span><small>الرسائل</small>
  </button>

  <button type="button" className={activeTab === "stormbooks" ? "active" : ""} onClick={() => setActiveTab("stormbooks")}>
    <span>▤</span><small>المكتبة</small>
  </button>

  <button type="button" className={activeTab === "stormcloud" ? "active" : ""} onClick={() => setActiveTab("stormcloud")}>
    <span>☁️</span><small>Storm Cloud</small>
  </button>

  <button
    type="button"
    className={activeTab === "stormcity" ? "active" : ""}
    onClick={() => setActiveTab("stormcity")}
  >
    <span>🏙️</span>
    <small>STORM CITY</small>
  </button>
</nav>


            <div className="header-controls">
              <button
                type="button"
                className="header-icon-button"
                title={theme === "dark" ? "الوضع النهاري" : "الوضع الليلي"}
                aria-label="تغيير المظهر"
                aria-pressed={theme === "light"}
                onClick={toggleTheme}
              >
                {theme === "dark" ? "☀️" : "🌙"}
              </button>

              <div className="storm-notification-wrap">
                <button
                  type="button"
                  className="header-icon-button storm-notification-button"
                  title="الإشعارات"
                  aria-label="الإشعارات"
                  aria-expanded={notificationsOpen}
                  onClick={() => {
                    setNotificationsOpen((open) => !open);
                    if (!notificationsOpen) loadNotifications();
                  }}
                >
                  🔔
                  {unreadNotificationCount > 0 && (
                    <span className="storm-notification-count">
                      {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="storm-notification-panel" dir="rtl">
                    <div className="storm-notification-heading">
                      <strong>الإشعارات</strong>
                      {unreadNotificationCount > 0 && (
                        <button type="button" onClick={markAllNotificationsRead}>تحديد الكل كمقروء</button>
                      )}
                    </div>
                    <div className="storm-notification-list">
                      {notificationsLoading && notifications.length === 0 ? (
                        <p className="storm-notification-empty">جارٍ تحميل الإشعارات...</p>
                      ) : notifications.length === 0 ? (
                        <p className="storm-notification-empty">لا توجد إشعارات حتى الآن.</p>
                      ) : notifications.map((item) => {
                        const actorName = item.actor?.display_name || item.actor?.username || "عضو من مجتمع Storm";
                        const icon = item.type === "like" ? "❤️" : item.type === "message" ? "✉️" : "🔔";
                        return (
                          <button
                            type="button"
                            key={item.id}
                            className={`storm-notification-item ${item.is_read ? "is-read" : "is-unread"}`}
                            onClick={() => openNotification(item)}
                          >
                            <span className="storm-notification-icon">{icon}</span>
                            <span className="storm-notification-copy">
                              <strong>{actorName}</strong>
                              <span>{item.content || (item.type === "like" ? "أعجب بمنشورك" : "لديك إشعار جديد")}</span>
                              <small>{formatDate(item.created_at)}</small>
                            </span>
                            {!item.is_read && <i aria-label="غير مقروء" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="header-icon-button settings-trigger"
                title="الإعدادات العامة"
                aria-label="الإعدادات العامة"
                aria-expanded={isSettingsOpen}
                onClick={() => openSettings()}
              >
                ⚙️
              </button>

              <div className="social-header-user">
                <span>مرحباً، {displayedUsername}</span>
                <button type="button" onClick={handleLogout}>خروج</button>
              </div>
            </div>
          </header>

          <div className={`social-layout social-layout-no-sidebar ${activeTab === "reels" ? "storm-tube-layout" : ""}`} style={activeTab === "stormcity" ? {flex:"1 1 auto",minHeight:0,height:"100%",width:"100%",maxWidth:"none",margin:0,padding:0,overflow:"hidden",display:"flex"} : undefined}>
            <section className="social-main" style={activeTab === "stormcity" ? {flex:"1 1 auto",width:"100%",maxWidth:"none",minWidth:0,minHeight:0,height:"100%",margin:0,padding:0,overflow:"hidden"} : undefined}>
              {activeTab === "home" ? (
                <>
                  <section className="storm-stories-section">
                    <div className="storm-stories-heading">
                      <div>
                        <h2>القصص</h2>
                        <p>تختفي القصص تلقائياً بعد 24 ساعة</p>
                      </div>
                    </div>
                    <div className="storm-stories-row">
                      <button type="button" className="storm-story-add" onClick={() => setIsStoryCreateOpen(true)}>
                        <span className="storm-story-add-icon">＋</span>
                        <small>قصتي</small>
                      </button>
                      {storyItems.map((story) => {
                        const storyName = story.author?.display_name || story.author?.username || "عضو العاصفة";
                        return (
                          <button type="button" className="storm-story-item" key={story.id} onClick={() => openStory(story)}>
                            <span className="storm-story-ring">
                              <span className="storm-story-avatar">{storyName.charAt(0).toUpperCase()}</span>
                            </span>
                            <small>{storyName}</small>
                          </button>
                        );
                      })}
                      {storyItems.length === 0 && <p className="storm-stories-empty">لا توجد قصص حالياً. أضف أول قصة!</p>}
                    </div>
                  </section>

                  <div className="feed-heading">
                    <h1>الصفحة الرئيسية</h1>
                    <p>أهلاً بك في مجتمع Storm World</p>
                  </div>

                  <button
                    className="quick-publish"
                    onClick={() => {
                      setMessage("");
                      setIsPublishOpen(true);
                    }}
                  >
                    <span className="quick-publish-avatar">
                      {displayedUsername.charAt(0).toUpperCase()}
                    </span>
                    <span>ما الذي يدور في عقلك العلمي اليوم؟</span>
                    <strong>✏️</strong>
                  </button>

                  <div className="science-categories">
                    {categories.map((category) => (
                      <button
                        type="button"
                        key={category}
                        className={
                          activeCategory === category ? "selected" : ""
                        }
                        onClick={() => setActiveCategory(category)}
                      >
                        {category}
                      </button>
                    ))}
                  </div>

                  {message && <p className="feed-message">{message}</p>}

                  <div className="posts-list">
                    {postsLoading ? (
                      <p className="empty-posts">جارٍ تحميل المنشورات...</p>
                    ) : filteredPosts.length === 0 ? (
                      <div className="empty-posts">
                        <h3>🌩️ بداية عالم العاصفة</h3>
                        <p>
                          لا توجد منشورات في هذا المجال بعد. كن أول من يشارك
                          فكرة مع المجتمع!
                        </p>
                        <button onClick={() => setIsPublishOpen(true)}>
                          اكتب أول منشور
                        </button>
                      </div>
                    ) : (
                      filteredPosts.map((post) => {
                        const authorName =
                          post.author?.display_name ||
                          post.author?.username ||
                          "عضو العاصفة";

                        const liked = post.likes.some(
                          (like) => like.user_id === user.id
                        );
                        const linkPreview = getPostLinkPreview(post.content || "");

                        return (
                          <article className="post-card" key={post.id}>
                            <div className="post-author">
                              <div className="post-avatar">🌩️</div>
                              <div>
                                <strong>{authorName}</strong>
                                <small>
                                  @{post.author?.username || "member"} ·{" "}
                                  {formatDate(post.created_at)}
                                </small>
                              </div>
                              <span className="post-category-label">
                                {post.category || "عام"}
                              </span>
                            </div>

                            {post.content && (
                              <p className="post-text">{post.content}</p>
                            )}
                            {linkPreview && (
                              <a className="storm-link-preview" href={linkPreview.href} target="_blank" rel="noopener noreferrer">
                                <span className="storm-link-preview-icon">↗</span>
                                <span><strong>رابط خارجي</strong><small>{linkPreview.host}</small><em>اضغط لفتح المقال أو الفيديو</em></span>
                              </a>
                            )}

                            {post.media_url && post.media_type === "image" && (
                              <img
                                className="post-media"
                                src={post.media_url}
                                alt="صورة المنشور"
                              />
                            )}

                            {post.media_url && post.media_type === "video" && (
                              <video
                                className="post-media"
                                src={post.media_url}
                                controls
                              />
                            )}

                            <div className="post-stats">
                              <span>{post.likes.length} إعجاب</span>
                            </div>

                            <div className="post-actions">
                              <button
                                type="button"
                                disabled={busyPosts.includes(post.id)}
                                className={`post-action-btn like-btn ${
                                  liked ? "liked" : ""
                                }`}
                                onClick={() => toggleLike(post)}
                              >
                                <span>👍</span>
                                <span>{liked ? "أعجبني" : "إعجاب"}</span>
                              </button>

                              <button
                                type="button"
                                className="post-action-btn share-btn"
                                onClick={() => sharePost(post)}
                              >
                                <span>↗</span>
                                <span>مشاركة</span>
                              </button>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </>
              ) : activeTab === "reels" ? (
                <section className="storm-tube-page">
                  <div className="storm-tube-top-actions">
                    <h1>STORM TUBE</h1>
                    <button type="button" className="storm-tube-add-video" title="إنشاء محتوى" onClick={openContentTypeChooser}>＋</button>
                  </div>

                  <section className="storm-stories-section">
                    <div className="storm-stories-heading"><div><h2>القصص</h2><p>تختفي القصص تلقائياً بعد 24 ساعة</p></div></div>
                    <div className="storm-stories-row">
                      <button type="button" className="storm-story-add" onClick={() => setIsStoryCreateOpen(true)}><span className="storm-story-add-icon">＋</span><small>قصتي</small></button>
                      {storyItems.map((story) => {
                        const storyName = story.author?.display_name || story.author?.username || "عضو العاصفة";
                        return <button type="button" className="storm-story-item" key={story.id} onClick={() => openStory(story)}><span className="storm-story-ring"><span className="storm-story-avatar">{storyName.charAt(0).toUpperCase()}</span></span><small>{storyName}</small></button>;
                      })}
                      {storyItems.length === 0 && <p className="storm-stories-empty">لا توجد قصص حالياً. أضف أول قصة!</p>}
                    </div>
                  </section>

                  {message && <p className="feed-message">{message}</p>}
                  <section className="storm-instagram-reels" aria-label="ريلز مجتمع العاصفة">
                    {postsLoading && posts.length === 0 ? (
                      <div className="storm-reels-loading"><span /><span /><span /></div>
                    ) : posts.filter((post) => post.media_type === "video" && post.media_url).length === 0 ? (
                      <div className="storm-reels-empty">
                        <span>🎬</span>
                        <h2>السماء صافية هنا!</h2>
                        <p>كن أول من ينشر ريلز ويطلق عاصفة من المعرفة.</p>
                        <button type="button" onClick={() => chooseContentType("short")}>＋ أنشئ أول ريلز</button>
                      </div>
                    ) : (
                      posts.filter((post) => post.media_type === "video" && post.media_url).map((post) => (
                        <article className="storm-instagram-reel" key={post.id}>
                          <video
                            className="storm-reel-video"
                            src={post.media_url}
                            muted={reelsMuted}
                            playsInline
                            loop
                            preload="metadata"
                            onClick={(event) => {
                              const video = event.currentTarget;
                              if (video.paused) video.play().catch(() => {});
                              else video.pause();
                            }}
                          />
                          <div className="storm-instagram-reel-shade" />
                          <div className="storm-instagram-reel-details">
                            <div className="storm-instagram-reel-author">
                              <span className="storm-instagram-reel-avatar">{(post.author?.username || "S").charAt(0).toUpperCase()}</span>
                              <strong>@{post.author?.username || "member"}</strong>
                              <small>{post.category || "عام"}</small>
                            </div>
                            {post.content && <p>{post.content}</p>}
                            <small className="storm-instagram-reel-date">{formatDate(post.created_at)}</small>
                          </div>
                          <div className="storm-instagram-reel-actions">
                            <button type="button" disabled={busyPosts.includes(post.id)} onClick={() => toggleLike(post)} aria-label="إعجاب">
                              <span>{post.likes.some((like) => like.user_id === user.id) ? "❤️" : "🤍"}</span>
                              <small>{post.likes.length}</small>
                            </button>
                            <button type="button" onClick={() => sharePost(post)} aria-label="مشاركة"><span>↗</span><small>مشاركة</small></button>
                            <button type="button" onClick={() => setReelsMuted((value) => !value)} aria-label="الصوت"><span>{reelsMuted ? "🔇" : "🔊"}</span><small>الصوت</small></button>
                          </div>
                        </article>
                      ))
                    )}
                  </section>
                </section>
              ) : activeTab === "stormbooks" ? (
                <section className="stormbooks-page">
                  <div className="stormbooks-hero">
                    <div>
                      <span className="stormbooks-eyebrow">STORM WORLD DIGITAL LIBRARY</span>
                      <h1>📚 StormBooks</h1>
                      <p>مكتبة مجتمع العاصفة — شارك الكتب والوثائق والصوتيات والوسائط والملفات التعليمية.</p>
                    </div>
                    <button type="button" className="stormbooks-add-button" onClick={() => setShowLibraryUpload((value) => !value)}>
                      ＋ إضافة إلى المكتبة
                    </button>
                  </div>

                  {message && <p className="feed-message">{message}</p>}

                  {showLibraryUpload && (
                    <form className="stormbooks-upload-form" onSubmit={handleLibraryUpload}>
                      <h2>إضافة مادة جديدة</h2>
                      <label>عنوان الكتاب أو الملف</label>
                      <input value={libraryTitle} onChange={(event) => setLibraryTitle(event.target.value)} maxLength={140} placeholder="مثلاً: مقدمة في الفيزياء" required />
                      <label>وصف مختصر</label>
                      <textarea value={libraryDescription} onChange={(event) => setLibraryDescription(event.target.value)} rows={3} maxLength={1200} placeholder="اكتب نبذة عن المحتوى..." />
                      <label>التصنيف</label>
                      <select value={libraryCategory} onChange={(event) => setLibraryCategory(event.target.value)}>
                        {["كتب ومراجع", "دراسة وملخصات", "علوم", "صوتيات", "محاضرات", "صور وتصاميم", "فيديو تعليمي", "برامج وملفات", "أخرى"].map((category) => <option key={category} value={category}>{category}</option>)}
                      </select>
                      <label>اختر الملف (أي نوع ملف، حتى الصوتيات)</label>
                      <input id="stormbooks-file" type="file" onChange={(event) => setLibraryFile(event.target.files?.[0] || null)} required />
                      {libraryFile && <small className="stormbooks-selected-file">{libraryFile.name} · {formatFileSize(libraryFile.size)}</small>}
                      <small>الحد الحالي لحجم الملف: 50 MB لكل ملف.</small>
                      <div className="stormbooks-form-actions">
                        <button type="submit" disabled={libraryUploading}>{libraryUploading ? "جارٍ الرفع..." : "نشر في StormBooks"}</button>
                        <button type="button" onClick={() => setShowLibraryUpload(false)}>إلغاء</button>
                      </div>
                    </form>
                  )}

                  <div className="stormbooks-toolbar">
                    <input value={librarySearch} onChange={(event) => setLibrarySearch(event.target.value)} placeholder="ابحث في المكتبة..." />
                    <span>{libraryItems.length} مادة</span>
                  </div>

                  {libraryLoading ? <p className="stormbooks-empty">جارٍ تحميل المكتبة...</p> : (
                    <div className="stormbooks-grid">
                      {libraryItems.filter((item) => `${item.title} ${item.description || ""} ${item.category || ""} ${item.file_name || ""}`.toLowerCase().includes(librarySearch.toLowerCase())).map((item) => (
                        <article className="stormbooks-card" key={item.id}>
                          <div className="stormbooks-card-icon">{libraryFileIcon(item.file_type)}</div>
                          <div className="stormbooks-card-content">
                            <span className="stormbooks-category">{item.category || "أخرى"}</span>
                            <h3>{item.title}</h3>
                            {item.description && <p>{item.description}</p>}
                            <small>@{item.author?.username || "member"} · {formatFileSize(item.file_size)}</small>
                            <div className="stormbooks-card-actions">
                              <button type="button" className="stormbooks-read-button" onClick={() => setSelectedLibraryItem(item)}>📖 اقرأ / افتح الآن</button>
                              <a className="stormbooks-download" href={item.file_url} download={item.file_name} target="_blank" rel="noreferrer">⬇️ احفظ / حمّل الآن</a>
                            </div>
                          </div>
                        </article>
                      ))}
                      {!libraryLoading && libraryItems.length === 0 && <p className="stormbooks-empty">المكتبة فارغة حالياً. أضف أول كتاب أو ملف!</p>}
                    </div>
                  )}
                </section>
              ) : activeTab === "community" ? (
                <section className="community-chat-page">
                  <button
  type="button"
  className="messaging-back-button"
  onClick={() => setActiveTab("home")}
>
  <span>←</span>
  العودة إلى الصفحة الرئيسية
</button>
                  <div className="community-chat-heading">
                    <div className="community-chat-title-wrap">
                      <div className="community-chat-heading-icon">💬</div>
                      <div>
                        <span className="community-chat-eyebrow">STORM WORLD COMMUNITY</span>
                        <h1>دردشة المجتمع</h1>
                        <p>مساحة تجمع أعضاء العاصفة في محادثة واحدة.</p>
                      </div>
                    </div>
                    <div className={`chat-connection ${chatConnected ? "is-connected" : ""}`}>
                      <span className="chat-connection-dot" />
                      {chatConnected ? "متصل" : "جارٍ الاتصال"}
                    </div>
                  </div>

                  <div className="community-chat-card">
                    <div className="community-chat-roombar">
                      <div className="community-room-avatar">🌩️</div>
                      <div>
                        <strong>غرفة Storm العامة</strong>
                        <span>تحدث، اسأل، وشارك أفكارك باحترام.</span>
                      </div>
                      <span className="community-room-lock">مجتمع الأعضاء</span>
                    </div>

                    <div
                      id="community-chat-scroll"
                      className="community-chat-messages"
                      aria-live="polite"
                      aria-label="رسائل دردشة المجتمع"
                    >
                      {chatLoading ? (
                        <div className="chat-empty-state">
                          <span>⌛</span>
                          <strong>جارٍ تحميل المحادثة...</strong>
                        </div>
                      ) : chatMessages.length === 0 ? (
                        <div className="chat-empty-state">
                          <span>🌱</span>
                          <strong>ابدأ أول محادثة في Storm World</strong>
                          <p>اكتب تحية أو شارك سؤالاً علمياً لبدء الحوار.</p>
                        </div>
                      ) : (
                        chatMessages.map((chatMessage) => {
                          const ownMessage = chatMessage.user_id === user.id;
                          const authorName =
                            chatMessage.author?.display_name ||
                            chatMessage.author?.username ||
                            "عضو العاصفة";

                          return (
                            <article
                              className={`chat-message-row ${ownMessage ? "own-message" : ""}`}
                              key={chatMessage.id}
                            >
                              <div className={`chat-message-avatar ${onlineUserIds.includes(chatMessage.user_id) ? "is-online" : ""}`}>
                                {authorName.charAt(0).toUpperCase()}
                              </div>
                              <div className="chat-message-content">
                                <div className="chat-message-meta">
                                  <strong>{ownMessage ? "أنت" : authorName}</strong>
                                  <time dateTime={chatMessage.created_at}>
                                    {new Date(chatMessage.created_at).toLocaleTimeString("ar-DZ", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </time>
                                </div>
                                <p>{chatMessage.content}</p>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>

                    {chatError && <p className="chat-error-message">{chatError}</p>}

                    <form className="community-chat-form" onSubmit={sendCommunityMessage}>
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={(event) => setChatDraft(event.target.value)}
                        placeholder="اكتب رسالتك إلى أعضاء المجتمع..."
                        maxLength={2000}
                        aria-label="رسالتك"
                        disabled={chatSending}
                      />
                      <button type="submit" disabled={!chatDraft.trim() || chatSending}>
                        {chatSending ? "جارٍ الإرسال..." : "إرسال"}
                        <span>➤</span>
                      </button>
                    </form>
                    <p className="community-chat-guideline">
                      تذكّر: الاحترام أساس مجتمع Storm World. الحد الأقصى للرسالة 2000 حرف.
                    </p>
                  </div>
                </section>
              ) : activeTab === "messages" ? (
                <section className="direct-messages-page">
                  <button
  type="button"
  className="messaging-back-button"
  onClick={() => setActiveTab("home")}
>
  <span>←</span>
  العودة إلى الصفحة الرئيسية
</button>
                  <div className="direct-messages-heading">
                    <div className="direct-messages-heading-icon">✉️</div>
                    <div>
                      <span>STORM WORLD • PRIVATE</span>
                      <h1>الرسائل الخاصة</h1>
                      <p>محادثات خاصة بينك وبين أعضاء المجتمع فقط.</p>
                    </div>
                  </div>

                  <div className="direct-messages-layout">
                    <aside className="direct-people-panel">
                      <div className="direct-panel-heading">
                        <strong>الأعضاء</strong>
                        <button type="button" onClick={loadDirectPeople} title="تحديث القائمة">↻</button>
                      </div>
                      {directPeopleLoading ? (
                        <div className="direct-list-empty">جارٍ تحميل الأعضاء...</div>
                      ) : directPeople.length === 0 ? (
                        <div className="direct-list-empty">
                          <span>🌱</span>
                          <strong>لا يوجد أعضاء آخرون بعد</strong>
                          <p>عندما ينضم أعضاء جدد سيظهرون هنا.</p>
                        </div>
                      ) : (
                        <div className="direct-people-list">
                          {directPeople.map((person) => {
                            const personName = person.display_name || person.username || "عضو العاصفة";
                            return (
                              <button
                                type="button"
                                key={person.id}
                                className={`direct-person ${selectedChatUser?.id === person.id ? "selected" : ""}`}
                                onClick={() => openDirectConversation(person)}
                              >
                                <span className={`direct-person-avatar ${onlineUserIds.includes(person.id) ? "is-online" : ""}`}>{personName.charAt(0).toUpperCase()}</span>
                                <span className="direct-person-details">
                                  <strong>{personName}</strong>
                                  <small>@{person.username || "member"}</small>
                                </span>
                                <span className="direct-person-arrow">‹</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </aside>

                    <div className="direct-conversation-panel">
                      {!selectedChatUser ? (
                        <div className="direct-welcome-state">
                          <span>💬</span>
                          <h2>اختر عضواً لبدء محادثة</h2>
                          <p>اختر اسماً من قائمة الأعضاء لفتح محادثة خاصة.</p>
                        </div>
                      ) : (
                        <>
                          <div className="direct-conversation-header">
                            <span className={`direct-person-avatar ${onlineUserIds.includes(selectedChatUser.id) ? "is-online" : ""}`}>
                              {(selectedChatUser.display_name || selectedChatUser.username || "ع").charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <strong>{selectedChatUser.display_name || selectedChatUser.username || "عضو العاصفة"}</strong>
                              <small>@{selectedChatUser.username || "member"}</small>
                            </div>
                            <span className="direct-private-label">🔒 محادثة خاصة</span>
                          </div>

                          <div id="direct-chat-scroll" className="direct-chat-messages" aria-live="polite">
                            {directLoading ? (
                              <div className="direct-welcome-state compact">جارٍ تحميل الرسائل...</div>
                            ) : directMessages.length === 0 ? (
                              <div className="direct-welcome-state compact">
                                <span>🌱</span>
                                <strong>ابدأ المحادثة</strong>
                                <p>أرسل أول رسالة إلى {selectedChatUser.display_name || selectedChatUser.username}.</p>
                              </div>
                            ) : (
                              directMessages.map((directMessage) => {
                                const ownMessage = directMessage.sender_id === user.id;
                                return (
                                  <article className={`direct-message-row ${ownMessage ? "own" : ""}`} key={directMessage.id}>
                                    <div className="direct-message-bubble">
                                      <p>{directMessage.content}</p>
                                      <time dateTime={directMessage.created_at}>
                                        {new Date(directMessage.created_at).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" })}
                                      </time>
                                    </div>
                                  </article>
                                );
                              })
                            )}
                          </div>

                          {directError && <p className="direct-error">{directError}</p>}
                          <form className="direct-message-form" onSubmit={sendDirectMessage}>
                            <input
                              type="text"
                              value={directDraft}
                              onChange={(event) => setDirectDraft(event.target.value)}
                              placeholder="اكتب رسالة خاصة..."
                              maxLength={2000}
                              aria-label="رسالة خاصة"
                              disabled={directSending}
                            />
                            <button type="submit" disabled={!directDraft.trim() || directSending}>
                              {directSending ? "جارٍ الإرسال..." : "إرسال"} <span>➤</span>
                            </button>
                          </form>
                          <p className="direct-privacy-note">🔒 هذه المحادثة لا تظهر إلا لطرفيها.</p>
                        </>
                      )}
                    </div>
                  </div>
                  {directError && !selectedChatUser && <p className="direct-error">{directError}</p>}
                </section>
              ) : activeTab === "stormcloud" ? (
                <section className="storm-cloud-page" dir="rtl">
                  <div className="storm-cloud-heading">
                    <div className="storm-cloud-title-group">
                      <span className="storm-cloud-cloud-icon">☁️</span>
                      <div>
                        <span className="storm-cloud-eyebrow">YOUR DIGITAL SPACE</span>
                        <h1>Storm Cloud</h1>
                        <p>كل ألعابك ومواقعك وأدواتك في مكان واحد داخل Storm World.</p>
                      </div>
                    </div>
                    <button type="button" className="storm-cloud-add-button" onClick={() => openStormCloudForm()}>
                      <span>＋</span> إضافة رابط
                    </button>
                  </div>

                  <div className="storm-cloud-toolbar">
                    <div className="storm-cloud-filters" role="tablist" aria-label="تصنيف العناصر">
                      <button type="button" className={stormCloudFilter === "all" ? "active" : ""} onClick={() => setStormCloudFilter("all")}>الكل <span>{stormCloudItems.length}</span></button>
                      <button type="button" className={stormCloudFilter === "game" ? "active" : ""} onClick={() => setStormCloudFilter("game")}>🎮 الألعاب</button>
                      <button type="button" className={stormCloudFilter === "site" ? "active" : ""} onClick={() => setStormCloudFilter("site")}>🌐 المواقع والأدوات</button>
                    </div>
                    <span className="storm-cloud-count">{stormCloudItems.length} عنصر</span>
                  </div>

                  {stormCloudItems.filter((item) => stormCloudFilter === "all" || item.type === stormCloudFilter).length === 0 ? (
                    <div className="storm-cloud-empty">
                      <div className="storm-cloud-empty-icon">☁️</div>
                      <h2>{stormCloudItems.length === 0 ? "مساحتك جاهزة!" : "لا توجد عناصر في هذا التصنيف"}</h2>
                      <p>{stormCloudItems.length === 0 ? "أضف أول لعبة أو موقع، وسيظهر هنا مثل تطبيقات هاتفك." : "جرّب تصنيفاً آخر أو أضف عنصراً جديداً."}</p>
                      <button type="button" onClick={() => openStormCloudForm()}>＋ أضف أول رابط</button>
                    </div>
                  ) : (
                    <div className="storm-cloud-grid">
                      {stormCloudItems.filter((item) => stormCloudFilter === "all" || item.type === stormCloudFilter).map((item) => (
                        <article className="storm-cloud-card" key={item.id}>
                          <button type="button" className="storm-cloud-open" onClick={() => setActiveStormCloudItem(item)} aria-label={`فتح ${item.name} داخل Storm Cloud`}>
                            <span className="storm-cloud-app-icon">
                              <span>{item.type === "game" ? "🎮" : "🌐"}</span>
                              <img src={`https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(item.url)}&sz=128`} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} />
                            </span>
                            <strong title={item.name}>{item.name}</strong>
                            <small>{item.type === "game" ? "لعبة" : "موقع / أداة"}</small>
                          </button>
                          <div className="storm-cloud-card-actions">
                            <button type="button" onClick={() => openStormCloudForm(item)} aria-label={`تعديل ${item.name}`} title="تعديل">✎</button>
                            <button type="button" onClick={() => deleteStormCloudItem(item)} aria-label={`حذف ${item.name}`} title="حذف">⌫</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  <p className="storm-cloud-storage-note">🔒 تُحفظ روابطك في هذا المتصفح على هذا الجهاز.</p>
                </section>
                           ) : activeTab === "stormcity" ? (
                <section className="storm-ai-page storm-city-page" dir="rtl" style={{position:"relative",width:"100%",height:"100%",minHeight:0,maxWidth:"none",margin:0,padding:0,overflow:"hidden",display:"flex",flexDirection:"column",background:"#071411"}}>
                  <button type="button" onClick={() => setActiveTab("home")} aria-label="العودة إلى Storm World" style={{position:"absolute",zIndex:20,top:14,left:14,padding:"11px 16px",border:"1px solid rgba(255,255,255,.3)",borderRadius:12,background:"rgba(4,20,15,.82)",color:"white",fontWeight:800,backdropFilter:"blur(10px)"}}>← العودة إلى Storm World</button>
                  <div style={{flex:"1 1 auto",minHeight:0,width:"100%",height:"100%"}}><StormCityWorld /></div>
                </section>
              ) : activeTab === "profile" ? (
                <section className="profile-card">
                  <div className="post-avatar large">🌩️</div>
                  <h2>{profile?.display_name || displayedUsername}</h2>
                  <p>@{displayedUsername}</p>
                  <p>{profile?.bio || "لم تضف نبذة تعريفية بعد."}</p>
                  <button onClick={() => openSettings("profile")}>
                    ⚙️ إعدادات الملف الشخصي
                  </button>
                </section>
              ) : (
                <section className="coming-soon">
                  <h2>
                    {activeTab === "community" ? "🌐 المجتمع" : "☁️ Storm Cloud"}
                  </h2>
                  <p>
مساحتك الخاصة لتجميع ألعابك ومواقعك وأدواتك المفضلة داخل Storm World.
                  </p>
                  <button onClick={() => setActiveTab("home")}>
                    العودة إلى الرئيسية
                  </button>
                </section>
              )}
            </section>
          </div>

          {isSettingsOpen && (
            <div
              className="settings-backdrop"
              onClick={closeSettings}
            >
              <section
                className="settings-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="settings-title"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="settings-close"
                  onClick={closeSettings}
                  aria-label="إغلاق"
                >
                  ×
                </button>

                <div className="settings-heading">
                  <span>⚙️</span>
                  <div>
                    <h2 id="settings-title">إعدادات Storm World</h2>
                    <p>تحكم في تجربتك داخل عالم العاصفة</p>
                  </div>
                </div>

                <div className="settings-body">
                  <nav className="settings-menu">
                    {[
                      ["appearance", "🎨 المظهر"],
                      ["profile", "👤 الملف الشخصي"],
                      ["account", "🔐 الحساب"],
                      ["privacy", "🛡️ الخصوصية"],
                      ["notifications", "🔔 الإشعارات"],
                      ["about", "🌩️ حول Storm World"],
                    ].map(([section, label]) => (
                      <button
                        type="button"
                        key={section}
                        className={
                          settingsSection === section ? "selected" : ""
                        }
                        onClick={() => setSettingsSection(section)}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>

                  <div className="settings-content">
                    {settingsSection === "appearance" && (
                      <div>
                        <h3>🎨 المظهر</h3>
                        <p>اختر المظهر الذي يناسبك.</p>

                        <div className="theme-options">
                          <button
                            type="button"
                            className={
                              theme === "dark" ? "theme-selected" : ""
                            }
                            onClick={() => setTheme("dark")}
                          >
                            🌙
                            <strong>الوضع الليلي</strong>
                            <small>مظهر داكن ومريح</small>
                          </button>

                          <button
                            type="button"
                            className={
                              theme === "light" ? "theme-selected" : ""
                            }
                            onClick={() => setTheme("light")}
                          >
                            ☀️
                            <strong>الوضع النهاري</strong>
                            <small>مظهر فاتح ومشرق</small>
                          </button>
                        </div>
                      </div>
                    )}

                    {settingsSection === "profile" && (
                      <div>
                        <h3>👤 الملف الشخصي</h3>
                        <p>معلومات حسابك الحالية.</p>

                        <div className="settings-info">
                          <span>اسم المستخدم</span>
                          <strong>@{displayedUsername}</strong>
                        </div>

                        <div className="settings-info">
                          <span>الاسم الظاهر</span>
                          <strong>
                            {profile?.display_name || displayedUsername}
                          </strong>
                        </div>

                        <div className="settings-info">
                          <span>النبذة التعريفية</span>
                          <strong>
                            {profile?.bio || "لم تضف نبذة بعد."}
                          </strong>
                        </div>

                        <p className="settings-note">
                          تعديل الاسم والصورة والنبذة يحتاج تجهيز حقول
                          وصلاحيات قاعدة البيانات أولاً.
                        </p>
                      </div>
                    )}

                    {settingsSection === "account" && (
                      <div>
                        <h3>🔐 الحساب</h3>
                        <p>إدارة حسابك في Storm World.</p>

                        <div className="settings-info">
                          <span>الحساب الحالي</span>
                          <strong>@{displayedUsername}</strong>
                        </div>

                        <button
                          type="button"
                          className="settings-danger-button"
                          onClick={handleLogout}
                        >
                          تسجيل الخروج
                        </button>

                        <p className="settings-note">
                          تغيير كلمة المرور سنضيفه بعد تجهيز واجهة آمنة له.
                        </p>
                      </div>
                    )}

                    {settingsSection === "privacy" && (
                      <div>
                        <h3>🛡️ الخصوصية</h3>
                        <p>إعدادات التحكم في خصوصية حسابك.</p>
                        <div className="settings-placeholder">
                          إعدادات الخصوصية قيد التطوير. لن نعرض خيارات غير
                          مفعّلة أو نغيّر خصوصية حسابك دون حفظها فعلياً.
                        </div>
                      </div>
                    )}

                    {settingsSection === "notifications" && (
                      <div>
                        <h3>🔔 الإشعارات</h3>
                        <p>تحكم في التنبيهات التي تصلك.</p>
                        <div className="settings-placeholder">
                          تصلك هنا إشعارات الإعجابات والرسائل الخاصة، ويمكنك متابعة الجديد من زر الجرس أعلى الصفحة.
                        </div>
                      </div>
                    )}

                    {settingsSection === "about" && (
                      <div>
                        <h3>🌩️ حول Storm World</h3>

                        <div className="about-settings-brand">
                          <img
                            src="/storm-logo.jpg"
                            alt="Storm World"
                          />
                          <strong>STORM WORLD</strong>
                          <span>شبكة عالم العاصفة</span>
                        </div>

                        <p>
                          مجتمع رقمي يجمع محبي العلوم والتكنولوجيا والإبداع.
                        </p>

                        <div className="settings-info">
                          <span>الإصدار</span>
                          <strong>نسخة قيد التطوير</strong>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {isContentTypeOpen && (
            <div
              className="storm-content-type-backdrop"
              onClick={() => setIsContentTypeOpen(false)}
            >
              <section
                className="storm-content-type-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="storm-content-type-title"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="storm-content-type-close"
                  onClick={() => setIsContentTypeOpen(false)}
                  aria-label="إغلاق"
                >
                  ×
                </button>
                <h2 id="storm-content-type-title">ماذا تريد أن تنشر؟</h2>
                <p>اختر نوع المحتوى الذي تريد مشاركته في STORM TUBE.</p>

                <div className="storm-content-type-options storm-instagram-create-options">
                  <button type="button" onClick={() => chooseContentType("short")}>
                    <span>🎬</span>
                    <strong>ريلز جديد</strong>
                    <small>انشر فيديو قصيراً عمودياً</small>
                  </button>
                  <button type="button" onClick={() => chooseContentType("story")}>
                    <span>⭕</span>
                    <strong>ستوري جديدة</strong>
                    <small>شارك صورة أو فيديو يختفي بعد 24 ساعة</small>
                  </button>
                </div>
              </section>
            </div>
          )}

          {isPublishOpen && (
            <div
              className="publish-modal-backdrop"
              onClick={() => setIsPublishOpen(false)}
            >
              <section
                className="publish-modal"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="publish-modal-close"
                  onClick={() => setIsPublishOpen(false)}
                  aria-label="إغلاق"
                >
                  ×
                </button>

                <h2>{selectedContentType === "text" ? "منشور نصي جديد" : selectedContentType === "image" ? "نشر صور" : postVideoKind === "short" ? "إنشاء ريلز جديد" : "إضافة فيديو جديد"}</h2>
                <p>{selectedContentType === "text" ? "شارك فكرة أو معلومة مع مجتمع العاصفة." : selectedContentType === "image" ? "أضف صورة إلى الصفحة الرئيسية." : postVideoKind === "short" ? "أضف ريلز عمودياً إلى STORM TUBE." : "شارك فيديوك مع مجتمع العاصفة."}</p>

                <form onSubmit={handlePublish}>
                  <label htmlFor="post-content">{selectedContentType === "text" ? "اكتب منشورك" : selectedContentType === "image" ? "اكتب عنوان الصورة" : "اكتب عنوان فيديوك"}</label>
                  <textarea
                    id="post-content"
                    value={postContent}
                    onChange={(event) => setPostContent(event.target.value)}
                    placeholder={selectedContentType === "text" ? "اكتب فكرتك أو معلومتك هنا..." : selectedContentType === "image" ? "اكتب وصفاً للصورة..." : "اكتب عنواناً واضحاً لفيديوك..."}
                    rows={2}
                    maxLength={120}
                    required
                  />

                  <label htmlFor="post-category">اختر المجال</label>
                  <select
                    id="post-category"
                    value={postCategory}
                    onChange={(event) => setPostCategory(event.target.value)}
                  >
                    <option value="عام">عام</option>
                    {categories
                      .filter((category) => category !== "الكل")
                      .map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                  </select>

                  {selectedContentType !== "text" && (
                    <>
                      <label htmlFor="post-file" className="file-label">
                        {selectedContentType === "image" ? "📸 اختر صورة" : "🎥 اختر ملف الفيديو"}
                      </label>
                      <input
                        id="post-file"
                        type="file"
                        accept={selectedContentType === "image" ? "image/jpeg,image/png,image/webp,image/gif" : "video/mp4,video/webm"}
                        onChange={(event) => setPostFile(event.target.files?.[0] || null)}
                        required
                      />
                    </>
                  )}

                  {postFile && (
                    <p className="selected-file">
                      الملف المختار: {postFile.name}
                    </p>
                  )}

                  {message && <p className="feed-message">{message}</p>}

                  <button type="submit" disabled={publishing}>
                    {publishing
                      ? "جارٍ النشر..."
                      : selectedContentType === "text"
                      ? "نشر المنشور"
                      : selectedContentType === "image"
                      ? "نشر الصورة"
                      : postVideoKind === "short"
                      ? "نشر الريلز"
                      : "نشر الفيديو"}
                  </button>
                </form>
              </section>
            </div>
          )}
        </div>
      )}

      {isStoryCreateOpen && user && (
        <div className="storm-story-modal-backdrop" onClick={() => setIsStoryCreateOpen(false)}>
          <section className="storm-story-modal" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="storm-story-modal-close"
              onClick={() => setIsStoryCreateOpen(false)}
              aria-label="إغلاق"
            >
              ×
            </button>
            <h2>إضافة قصة جديدة</h2>
            <p>ستبقى قصتك ظاهرة لمدة 24 ساعة فقط.</p>
            <form onSubmit={publishStory}>
              <label htmlFor="storm-story-file">اختر صورة أو فيديو</label>
              <input
                id="storm-story-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                required
                onChange={(event) => setStoryFile(event.target.files?.[0] || null)}
              />
              <textarea
                value={storyCaption}
                onChange={(event) => setStoryCaption(event.target.value)}
                placeholder="أضف وصفاً قصيراً (اختياري)"
                maxLength={300}
                rows={3}
              />
              <button type="submit" disabled={!storyFile || storyPublishing}>
                {storyPublishing ? "جارٍ نشر القصة..." : "نشر القصة"}
              </button>
            </form>
          </section>
        </div>
      )}

      {activeStory && (
        <div className="storm-story-viewer" onClick={closeStory}>
          <section className="storm-story-viewer-card" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="storm-story-viewer-close" onClick={closeStory} aria-label="إغلاق">×</button>
            <div className="storm-story-progress"><span /></div>
            <div className="storm-story-viewer-author">
              <span>{(activeStory.author?.username || "S").charAt(0).toUpperCase()}</span>
              <strong>{activeStory.author?.display_name || activeStory.author?.username || "عضو العاصفة"}</strong>
              <small>{formatDate(activeStory.created_at)}</small>
            </div>
            {activeStory.media_type === "video" ? (
              <video src={activeStory.media_url} controls autoPlay playsInline className="storm-story-viewer-media" />
            ) : (
              <img src={activeStory.media_url} alt="قصة من Storm World" className="storm-story-viewer-media" />
            )}
            {activeStory.caption && <p className="storm-story-viewer-caption">{activeStory.caption}</p>}
          </section>
        </div>
      )}

      {(isLoginOpen || isSignupOpen) && !user && (
        <div className="auth-modal-backdrop" onClick={closeModals}>
          <section
            className="auth-card"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModals}
              aria-label="إغلاق"
              className="auth-close"
            >
              ×
            </button>

            <h2>
              {isLoginOpen
                ? "تسجيل الدخول إلى Storm World"
                : "إنشاء حساب جديد في Storm World"}
            </h2>

            <form onSubmit={isLoginOpen ? handleLogin : handleSignup}>
              <label htmlFor="auth-username">اسم المستخدم</label>
              <input
                id="auth-username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="أدخل اسم المستخدم"
                minLength={3}
                maxLength={20}
                autoComplete="username"
                required
              />

              <label htmlFor="auth-password">كلمة المرور</label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="أدخل كلمة المرور"
                minLength={8}
                autoComplete={isLoginOpen ? "current-password" : "new-password"}
                required
              />

              {isSignupOpen && (
                <>
                  <label htmlFor="confirm-password">
                    تأكيد كلمة المرور
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="أعد كتابة كلمة المرور"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />
                </>
              )}

              <button type="submit" disabled={loading}>
                {loading
                  ? "يرجى الانتظار..."
                  : isLoginOpen
                  ? "تسجيل الدخول"
                  : "إنشاء حساب"}
              </button>
            </form>

            {message && <p className="auth-message">{message}</p>}

            <button
              type="button"
              className="auth-switch"
              onClick={() => {
                setMessage("");
                setPassword("");
                setConfirmPassword("");
                setIsLoginOpen(!isLoginOpen);
                setIsSignupOpen(!isSignupOpen);
              }}
            >
              {isLoginOpen
                ? "ليس لديك حساب؟ أنشئ حساباً"
                : "لديك حساب؟ سجّل الدخول"}
            </button>
          </section>
        </div>
      )}

      {toast && (
        <div className={`storm-toast ${toast.type === "error" ? "is-error" : "is-success"}`} role="status" aria-live="polite">
          <span>{toast.type === "error" ? "!" : "✓"}</span><p>{toast.text}</p>
          <button type="button" onClick={() => setToast(null)} aria-label="إغلاق الإشعار">×</button>
        </div>
      )}

      {isStormCloudFormOpen && (
        <div className="storm-cloud-modal-backdrop" onClick={() => setIsStormCloudFormOpen(false)}>
          <section className="storm-cloud-form-modal" role="dialog" aria-modal="true" aria-labelledby="storm-cloud-form-title" onClick={(event) => event.stopPropagation()}>
            <header>
              <div><span>STORM CLOUD</span><h2 id="storm-cloud-form-title">{editingStormCloudId ? "تعديل العنصر" : "إضافة رابط جديد"}</h2></div>
              <button type="button" onClick={() => setIsStormCloudFormOpen(false)} aria-label="إغلاق">×</button>
            </header>
            <form onSubmit={saveStormCloudItem}>
              <label htmlFor="storm-cloud-name">اسم اللعبة أو الموقع</label>
              <input id="storm-cloud-name" value={stormCloudName} onChange={(event) => setStormCloudName(event.target.value)} placeholder="مثلاً: لعبة الشطرنج" maxLength={50} required />
              <label htmlFor="storm-cloud-url">الرابط</label>
              <input id="storm-cloud-url" type="url" value={stormCloudUrl} onChange={(event) => setStormCloudUrl(event.target.value)} placeholder="https://example.com" required dir="ltr" />
              <label htmlFor="storm-cloud-type">التصنيف</label>
              <select id="storm-cloud-type" value={stormCloudType} onChange={(event) => setStormCloudType(event.target.value)}>
                <option value="game">🎮 لعبة</option>
                <option value="site">🌐 موقع أو أداة</option>
              </select>
              <div className="storm-cloud-form-actions">
                <button type="button" className="secondary" onClick={() => setIsStormCloudFormOpen(false)}>إلغاء</button>
                <button type="submit">{editingStormCloudId ? "حفظ التعديلات" : "＋ إضافة إلى Storm Cloud"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {activeStormCloudItem && (
        <div className="storm-cloud-player-overlay">
          <section className="storm-cloud-player" role="dialog" aria-modal="true" aria-label={`مشغل ${activeStormCloudItem.name}`}>
            <header className="storm-cloud-player-header">
              <button type="button" onClick={() => setActiveStormCloudItem(null)}>‹ <span>العودة إلى Storm Cloud</span></button>
              <strong>{activeStormCloudItem.name}</strong>
              <button type="button" className="storm-cloud-player-close" onClick={() => setActiveStormCloudItem(null)} aria-label="إغلاق">×</button>
            </header>
            <div className="storm-cloud-player-frame-wrap">
              <iframe key={activeStormCloudItem.id} src={(() => { try { return normalizeStormCloudUrl(activeStormCloudItem.url); } catch { return "about:blank"; } })()} title={activeStormCloudItem.name} allow="fullscreen; autoplay; gamepad; clipboard-read; clipboard-write" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
            </div>
            <footer className="storm-cloud-embed-help">
              <span>إذا ظهرت رسالة مثل «الموقع لا يسمح بالاتصال»، فهذا يعني أن الموقع يمنع عرضه داخل Storm Cloud.</span>
              <a
                href={(() => { try { return normalizeStormCloudUrl(activeStormCloudItem.url); } catch { return "#"; } })()}
                target="_blank"
                rel="noopener noreferrer"
              >
                فتح الموقع في نافذة جديدة ↗
              </a>
            </footer>
          </section>
        </div>
      )}

      {selectedLibraryItem && (
        <div className="stormbooks-reader-overlay" onClick={() => setSelectedLibraryItem(null)}>
          <section className="stormbooks-reader" role="dialog" aria-modal="true" aria-label="عارض StormBooks" onClick={(event) => event.stopPropagation()}>
            <header className="stormbooks-reader-header">
              <div><span>STORMBOOKS READER</span><h2>{selectedLibraryItem.title}</h2></div>
              <div className="stormbooks-reader-header-actions">
                <button type="button" className="stormbooks-fullscreen-button" onClick={toggleStormBooksFullscreen} aria-label="ملء الشاشة" title="ملء الشاشة">⛶ <span>ملء الشاشة</span></button>
                <button type="button" onClick={() => setSelectedLibraryItem(null)} aria-label="إغلاق">✕</button>
              </div>
            </header>
            <div className="stormbooks-reader-content">
              {selectedLibraryItem.file_type?.startsWith("application/pdf") || selectedLibraryItem.file_name?.toLowerCase().endsWith(".pdf") ? (
                <iframe title={selectedLibraryItem.title} src={`${selectedLibraryItem.file_url}#toolbar=1&navpanes=0`} />
              ) : selectedLibraryItem.file_type?.startsWith("image/") ? (
                <img src={selectedLibraryItem.file_url} alt={selectedLibraryItem.title} />
              ) : selectedLibraryItem.file_type?.startsWith("video/") ? (
                <video src={selectedLibraryItem.file_url} controls playsInline />
              ) : selectedLibraryItem.file_type?.startsWith("audio/") ? (
                <div className="stormbooks-audio-reader"><span>🎧</span><h3>{selectedLibraryItem.title}</h3><audio src={selectedLibraryItem.file_url} controls autoPlay /></div>
              ) : selectedLibraryItem.file_type?.startsWith("text/") ? (
                <iframe title={selectedLibraryItem.title} src={selectedLibraryItem.file_url} />
              ) : (
                <div className="stormbooks-reader-unsupported"><span>📄</span><h3>هذا النوع لا يدعم المعاينة المباشرة في المتصفح</h3><p>يمكنك حفظ الملف وفتحه بالتطبيق المناسب على جهازك.</p><a href={selectedLibraryItem.file_url} download={selectedLibraryItem.file_name} target="_blank" rel="noreferrer">⬇️ تحميل الملف</a></div>
              )}
            </div>
            <footer className="stormbooks-reader-footer">
              <a href={selectedLibraryItem.file_url} download={selectedLibraryItem.file_name} target="_blank" rel="noreferrer">⬇️ احفظ / حمّل الملف</a>
              <button type="button" onClick={() => setSelectedLibraryItem(null)}>إغلاق القراءة</button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
