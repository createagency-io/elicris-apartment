"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import type { GalleryItem } from "@/data/site";
import { textureSrc } from "@/lib/format";
import { withBase } from "@/lib/paths";

/** Written by the section (scroll + drag); the ring eases toward `target` every frame. */
export type RingMotion = { target: number };
/** The ring's own smoothed state, shared read-only with its planes. */
type Live = { angle: number; velocity: number };

const PLANE_W = 2.4;
const PLANE_H = 1.6;
const SEGMENTS = 32;

const vertex = /* glsl */ `
  uniform float uVelocity;
  uniform float uCurve;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float x = p.x / ${PLANE_W.toFixed(2)};          // -0.5 .. 0.5
    p.z -= x * x * uCurve;                           // curve along the ring
    p.y += sin(uv.x * 3.14159) * uVelocity * 1.6;    // bend with speed
    p.z += sin(uv.y * 3.14159) * abs(uVelocity) * 1.2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uImageSize;
  uniform float uDim;
  uniform float uVelocity;
  varying vec2 vUv;
  void main() {
    // "object-fit: cover" inside the plane
    float planeAspect = ${(PLANE_W / PLANE_H).toFixed(4)};
    float imageAspect = uImageSize.x / uImageSize.y;
    vec2 scale = imageAspect > planeAspect
      ? vec2(planeAspect / imageAspect, 1.0)
      : vec2(1.0, imageAspect / planeAspect);
    vec2 uv = (vUv - 0.5) * scale + 0.5;

    // a whisper of chromatic shift while moving fast
    float shift = uVelocity * 0.04;
    vec4 color = vec4(
      texture2D(uMap, uv + vec2(shift, 0.0)).r,
      texture2D(uMap, uv).g,
      texture2D(uMap, uv - vec2(shift, 0.0)).b,
      1.0
    );

    // soft vignette + dim the planes that face away
    float v = smoothstep(0.85, 0.25, length(vUv - 0.5));
    color.rgb *= mix(0.75, 1.0, v) * uDim;
    gl_FragColor = color;
    #include <colorspace_fragment>
  }
`;

/** Loads an image (or video) texture; falls back to a warm gradient if it fails. */
function useItemTexture(item: GalleryItem) {
  const [tex, setTex] = useState<{ texture: THREE.Texture; w: number; h: number; video?: HTMLVideoElement } | null>(null);

  useEffect(() => {
    let disposed = false;
    let texture: THREE.Texture | null = null;
    let video: HTMLVideoElement | null = null;

    const fallback = () => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 40;
      const g = c.getContext("2d")!;
      const grad = g.createLinearGradient(0, 0, 64, 40);
      grad.addColorStop(0, "#3b1e0b");
      grad.addColorStop(1, "#1a0d05");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 40);
      texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      if (!disposed) setTex({ texture, w: 64, h: 40 });
    };

    if (item.type === "video") {
      video = document.createElement("video");
      Object.assign(video, { src: withBase(item.src), muted: true, loop: true, playsInline: true, crossOrigin: "anonymous" });
      video.setAttribute("playsinline", "");
      video.addEventListener(
        "loadeddata",
        () => {
          if (disposed || !video) return;
          texture = new THREE.VideoTexture(video);
          texture.colorSpace = THREE.SRGBColorSpace;
          // Playback is started/paused by RingPlane depending on whether it faces the viewer.
          setTex({ texture, w: video.videoWidth, h: video.videoHeight, video });
        },
        { once: true },
      );
      video.addEventListener("error", fallback, { once: true });
      video.load();
    } else {
      const width = window.innerWidth < 768 ? 828 : 1200;
      new THREE.TextureLoader().load(
        textureSrc(item.src, width, 75),
        (t) => {
          if (disposed) return t.dispose();
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          texture = t;
          const img = t.image as HTMLImageElement;
          setTex({ texture: t, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
        },
        undefined,
        fallback,
      );
    }

    return () => {
      disposed = true;
      texture?.dispose();
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [item]);

  return tex;
}

function RingPlane({
  item,
  angle,
  radius,
  live,
}: {
  item: GalleryItem;
  angle: number;
  radius: number;
  live: React.RefObject<Live>;
}) {
  const tex = useItemTexture(item);
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uMap: { value: null as THREE.Texture | null },
      uImageSize: { value: new THREE.Vector2(16, 10) },
      uVelocity: { value: 0 },
      uCurve: { value: 0.18 },
      uDim: { value: 1 },
    }),
    [],
  );

  useFrame(() => {
    const m = material.current;
    if (!m) return;
    if (tex) {
      m.uniforms.uMap.value = tex.texture;
      m.uniforms.uImageSize.value.set(tex.w, tex.h);
    }
    m.uniforms.uVelocity.value = live.current.velocity;
    // Brightest when facing the camera.
    const facing = Math.cos(angle - live.current.angle);
    m.uniforms.uDim.value = THREE.MathUtils.lerp(0.25, 1, THREE.MathUtils.smoothstep(facing, 0.2, 1));
    // Only decode videos that are near the front (keeps phones cool).
    const video = tex?.video;
    if (video) {
      if (facing > 0.55 && video.paused) video.play().catch(() => {});
      else if (facing <= 0.55 && !video.paused) video.pause();
    }
  });

  return (
    <mesh position={[Math.sin(angle) * radius, 0, Math.cos(angle) * radius]} rotation={[0, angle, 0]} visible={Boolean(tex)}>
      <planeGeometry args={[PLANE_W, PLANE_H, SEGMENTS, 8]} />
      <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} />
    </mesh>
  );
}

function Ring({
  items,
  motion,
  onActiveChange,
}: {
  items: GalleryItem[];
  motion: React.RefObject<RingMotion>;
  onActiveChange: (i: number) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const step = (Math.PI * 2) / items.length;
  const radius = (items.length * PLANE_W * 1.12) / (Math.PI * 2);
  const lastActive = useRef(-1);
  const live = useRef<Live>({ angle: 0, velocity: 0 });

  // Pull the camera back on narrow (phone) screens so the front image fits nicely.
  // Done in the frame loop (only when the size changes) so nothing can undo it.
  const fittedFor = useRef("");
  const fitCamera = () => {
    const key = `${size.width}x${size.height}`;
    if (fittedFor.current === key) return;
    fittedFor.current = key;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const fitWidth = PLANE_W / (aspect < 1 ? 0.8 : 0.5); // front image ≈ 80% (phone) / 50% (desktop) of the width
    const distance = fitWidth / aspect / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    cam.position.set(0, aspect < 1 ? 0.1 : 0.6, radius + Math.max(3.8, distance));
    cam.lookAt(0, 0, radius - 2);
    cam.updateProjectionMatrix();
  };

  useFrame((_, delta) => {
    fitCamera();
    if (!group.current) return;
    const l = live.current;
    const prev = l.angle;
    l.angle = THREE.MathUtils.damp(l.angle, motion.current.target, 5, delta);
    const v = (l.angle - prev) / Math.max(delta, 1 / 120) / 20;
    l.velocity = THREE.MathUtils.damp(l.velocity, THREE.MathUtils.clamp(v, -0.35, 0.35), 8, delta);
    group.current.rotation.y = -l.angle;

    const active = ((Math.round(l.angle / step) % items.length) + items.length) % items.length;
    if (active !== lastActive.current) {
      lastActive.current = active;
      onActiveChange(active);
    }
  });

  return (
    <group ref={group} rotation={[0.06, 0, 0]}>
      {items.map((item, i) => (
        <RingPlane key={i} item={item} angle={i * step} radius={radius} live={live} />
      ))}
    </group>
  );
}

/**
 * The WebGL canvas for the gallery. Loaded lazily (see Gallery.tsx), so
 * three.js only downloads when the visitor gets near this section.
 */
const CAMERA = { fov: 35, near: 0.1, far: 100, position: [0, 0, 12] as [number, number, number] };
const GL = { antialias: true, alpha: true, powerPreference: "high-performance" as const };

export default function GalleryRing({
  items,
  motion,
  active,
  onActiveChange,
}: {
  items: GalleryItem[];
  motion: React.RefObject<RingMotion>;
  active: boolean;
  onActiveChange: (i: number) => void;
}) {
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      flat
      dpr={[1, dpr]}
      frameloop={active ? "always" : "never"}
      camera={CAMERA}
      gl={GL}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))} />
      <Ring items={items} motion={motion} onActiveChange={onActiveChange} />
    </Canvas>
  );
}
