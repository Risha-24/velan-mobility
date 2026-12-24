import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function BikeIntro3D({ onFinish }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b1413, 0.032);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 200);
    camera.position.set(-5.5, 2.6, 8.2);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xfef3c7, 0.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfb923c, 2.2);
    keyLight.position.set(8, 12, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x14b8a6, 1.8);
    rimLight.position.set(-10, 5, -6);
    scene.add(rimLight);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x111817, roughness: 0.78, metalness: 0.2 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 180), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = -0.02;
    scene.add(road);

    const sideGlowMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    const leftEdge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 180), sideGlowMat);
    leftEdge.position.set(-7.2, 0.02, 0);
    scene.add(leftEdge);
    const rightEdge = leftEdge.clone();
    rightEdge.position.x = 7.2;
    scene.add(rightEdge);

    const laneGroup = new THREE.Group();
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xfed7aa });
    for (let i = -18; i < 18; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 2.6), stripMat);
      strip.position.set(0, 0.01, i * 6);
      laneGroup.add(strip);
    }
    scene.add(laneGroup);

    const bike = new THREE.Group();
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.72, roughness: 0.24 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.55, roughness: 0.42 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, metalness: 0.85, roughness: 0.2 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f0f0f, roughness: 0.9 });

    const makeWheel = (zPos) => {
      const wGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.22, 16, 36), tireMat);
      tire.rotation.y = Math.PI / 2;
      wGroup.add(tire);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 10, 28), rimMat);
      rim.rotation.y = Math.PI / 2;
      wGroup.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.28, 16), darkMat);
      hub.rotation.z = Math.PI / 2;
      wGroup.add(hub);
      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.05), rimMat);
        spoke.rotation.x = (i * Math.PI) / 3;
        wGroup.add(spoke);
      }
      wGroup.position.set(0, 0.88, zPos);
      return wGroup;
    };

    const rearWheel = makeWheel(-1.45);
    const frontWheel = makeWheel(1.52);
    bike.add(rearWheel, frontWheel);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 1.35), darkMat);
    engine.position.set(0, 1.02, 0);
    bike.add(engine);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 1.25), copperMat);
    tank.position.set(0, 1.56, 0.18);
    tank.rotation.x = -0.18;
    bike.add(tank);

    const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.15, 6), copperMat);
    fairing.position.set(0, 1.52, 1.25);
    fairing.rotation.x = Math.PI / 2.25;
    bike.add(fairing);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 1.25), copperMat);
    tail.position.set(0, 1.58, -1.08);
    tail.rotation.x = 0.22;
    bike.add(tail);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.1, 14), rimMat);
    exhaust.position.set(0.38, 0.88, -1.25);
    exhaust.rotation.x = Math.PI / 2.2;
    bike.add(exhaust);

    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 10), rimMat);
    forkL.position.set(0.24, 1.38, 1.25);
    forkL.rotation.x = -0.45;
    const forkR = forkL.clone();
    forkR.position.x = -0.24;
    bike.add(forkL, forkR);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 10), darkMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.88, 0.92);
    bike.add(handlebar);

    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x162422, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.45), jacketMat);
    torso.position.set(0, 2.08, -0.05);
    torso.rotation.x = 0.68;
    bike.add(torso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xfafaf9, metalness: 0.35, roughness: 0.18 })
    );
    helmet.position.set(0, 2.52, 0.32);
    bike.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.6 })
    );
    visor.position.set(0, 2.52, 0.56);
    bike.add(visor);

    const headlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    headlight.position.set(0, 1.54, 1.72);
    bike.add(headlight);

    const beamGeo = new THREE.ConeGeometry(1.4, 6.2, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfed7aa,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 1.52, 4.75);
    bike.add(beam);

    const starGeo = new THREE.BufferGeometry();
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 34;
      starPos[i * 3 + 1] = Math.random() * 14 + 0.5;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfed7aa, size: 0.14, transparent: true, opacity: 0.75 })
    );
    scene.add(stars);

    bike.position.set(0, 0.2, -16);
    scene.add(bike);

    const clock = new THREE.Clock();
    let frameId;
    const duration = 3.6;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      rearWheel.rotation.x += 0.48;
      frontWheel.rotation.x += 0.48;

      laneGroup.position.z = (t * 28) % 6;
      const positions = starGeo.attributes.position.array;
      for (let i = 0; i < starCount; i++) {
        positions[i * 3 + 2] -= 1.15;
        if (positions[i * 3 + 2] < -45) positions[i * 3 + 2] = 45;
      }
      starGeo.attributes.position.needsUpdate = true;

      const progress = Math.min(t / duration, 1);
      if (progress < 0.7) {
        const p = progress / 0.7;
        bike.position.z = -18 + p * 20;
        bike.position.y = 0.25 + Math.sin(p * Math.PI) * 1.1;
        bike.position.x = Math.sin(p * Math.PI * 1.5) * 0.8;
        bike.rotation.z = -Math.cos(p * Math.PI * 1.5) * 0.18;
        bike.rotation.x = -0.1 * Math.sin(p * Math.PI);
      } else {
        const p = (progress - 0.7) / 0.3;
        bike.position.z = 2 + p * 24;
        bike.position.y = 0.25 + p * 2.2;
        bike.rotation.x = -0.18;
      }

      camera.position.x = -5.2 + Math.sin(t * 0.9) * 3.8;
      camera.position.y = 2.4 + Math.cos(t * 0.7) * 0.65;
      camera.lookAt(bike.position.x * 0.4, bike.position.y + 1.1, bike.position.z * 0.25);

      renderer.render(scene, camera);

      if (t >= duration) {
        cancelAnimationFrame(frameId);
        onFinish?.();
      }
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onFinish]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background:
          "radial-gradient(circle at 50% 35%, rgba(251, 146, 60, 0.22), transparent 50%)," +
          "linear-gradient(160deg, #070d0c 0%, #101f1d 55%, #181412 100%)",
        overflow: "hidden",
      }}
    >
      <div ref={mountRef} style={{ width: "100%", height: "100%" }} />

      <div style={{ position: "absolute", top: "10%", width: "100%", textAlign: "center", pointerEvents: "none", color: "#fafaf9" }}>
        <div style={{ fontSize: "12px", fontWeight: 700, letterSpacing: "0.26em", color: "#fb923c" }}>
          TAMIL NADU • 38 DISTRICTS
        </div>
        <div className="hero-font" style={{ fontSize: "clamp(40px, 7vw, 68px)", fontWeight: 700, lineHeight: 1.02, textShadow: "0 10px 30px rgba(0,0,0,0.65)" }}>
          VÉLAN <span style={{ color: "#fb923c", fontStyle: "italic" }}>MOBILITY</span>
        </div>
      </div>

      <button
        onClick={onFinish}
        style={{
          position: "absolute",
          bottom: "28px",
          right: "32px",
          background: "rgba(255,255,255,0.08)",
          color: "#fed7aa",
          border: "1px solid rgba(251,146,60,0.5)",
          backdropFilter: "blur(6px)",
          padding: "8px 18px",
          borderRadius: "999px",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "13px",
        }}
      >
        Skip 3D Intro →
      </button>
    </div>
  );
}