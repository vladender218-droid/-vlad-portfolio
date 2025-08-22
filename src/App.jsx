import { Analytics } from '@vercel/analytics/react';
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, MonitorSmartphone, Rocket, Atom, Palette } from "lucide-react";

/**
 * VLAD ULTRA PORTFOLIO — full version (mobile/perf optimized)
 * Структура: index.html -> /src/main.jsx -> App.jsx (этот файл)
 * Tailwind уже подключен в /src/index.css (он импортируется в main.jsx)
 */

/* ========== helpers: mobile / motion / visibility ========== */
const isMobile =
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 640px)").matches;

const prefersReducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useOnScreen(ref, rootMargin = "0px") {
  const [isIntersecting, setIntersecting] = useState(true);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => setIntersecting(e.isIntersecting),
      { rootMargin }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ref, rootMargin]);
  return isIntersecting;
}

/* ========== capability: WebGL check ========== */
function useIsWebGLAvailable() {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setOk(!!gl);
    } catch {
      setOk(false);
    }
  }, []);
  return ok;
}

/*** THREE: Procedural surface (segments made configurable) ***/
function NoiseSurface({ segments = 200 }) {
  const start = useRef(performance.now());
  const matRef = useRef();

  useFrame(() => {
    const t = (performance.now() - start.current) / 1000;
    if (matRef.current) matRef.current.uniforms.uTime.value = t;
  });

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color("#00d1ff") },
      uColorB: { value: new THREE.Color("#7c3aed") },
      uBrightness: { value: 1.2 },
    }),
    []
  );

  const vertex = `
    varying vec2 vUv;
    uniform float uTime;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
    float noise(vec3 x){
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f*f*(3.0-2.0*f);
      float n = mix(
        mix(mix(hash(i+vec3(0,0,0)), hash(i+vec3(1,0,0)), f.x),
            mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
        mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
            mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z);
      return n;
    }
    void main(){
      vUv = uv;
      vec3 pos = position;
      float n = noise(vec3(pos.xz*0.8, uTime*0.25))*1.5;
      pos.z += (n - 0.5) * 1.6;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const fragment = `
    varying vec2 vUv;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uBrightness;
    void main(){
      float vignette = smoothstep(0.9, 0.2, distance(vUv, vec2(0.5)));
      vec3 color = mix(uColorA, uColorB, vUv.y);
      color *= (0.7 + vignette * 0.9) * uBrightness;
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2.5, 0, 0]} position={[0, -0.6, -1.6]}>
        <planeGeometry args={[6, 6, segments, segments]} />
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </mesh>
    </group>
  );
}

/*** THREE: Particle halo (reactive) ***/
function ReactiveHalo({ count = 5000 }) {
  const points = useRef();
  const mouse = useRef([0, 0]);

  useEffect(() => {
    const handleMove = (e) => {
      mouse.current = [
        (e.clientX / window.innerWidth) * 2 - 1,
        -(e.clientY / window.innerHeight) * 2 + 1,
      ];
    };
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  useFrame(() => {
    if (!points.current) return;
    points.current.rotation.y += 0.001;
    points.current.material.uniforms.uMouse.value = mouse.current;
  });

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 0.5 + Math.random() * 0.3;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    return arr;
  }, [count]);

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <shaderMaterial
        uniforms={{ uMouse: { value: [0, 0] } }}
        vertexShader={`
          uniform vec2 uMouse;
          void main() {
            vec3 pos = position;
            pos.x += uMouse.x * 0.2;
            pos.y += uMouse.y * 0.2;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = 1.8;
          }
        `}
        fragmentShader={`
          void main() {
            gl_FragColor = vec4(0.3, 0.6, 1.0, 0.9);
          }
        `}
        transparent
      />
    </points>
  );
}

/*** Magnetic button (оставил как было визуально) ***/
function MagneticButton({ children, className = "", onClick }) {
  const ref = useRef(null);
  // упрощённая версия без framer-motion для мобильного? — оставляем как есть, визуально не меняем
  return (
    <button
      ref={ref}
      className={`group relative inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-base font-semibold shadow-lg ring-1 ring-white/20 hover:ring-white/40 transition ${className}`}
      onClick={onClick}
    >
      {children}
      <ArrowRight className="size-4 transition -me-1 group-hover:translate-x-0.5" />
    </button>
  );
}

/*** Card ***/
function TiltCard({ title, tag, children }) {
  const ref = useRef(null);
  const [style, setStyle] = useState({
    transform: "perspective(900px) rotateX(0deg) rotateY(0deg)",
  });
  return (
    <div
      ref={ref}
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * 8;
        const ry = (px - 0.5) * 10;
        setStyle({
          transform: `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(0)`,
        });
      }}
      onMouseLeave={() =>
        setStyle({
          transform: "perspective(900px) rotateX(0deg) rotateY(0deg)",
        })
      }
      className="relative rounded-3xl bg-white/5 p-6 ring-1 ring-white/10 shadow-xl overflow-hidden"
      style={style}
    >
      <div className="absolute inset-0 pointer-events-none [mask-image:radial-gradient(200px_circle_at_var(--x,50%)_var(--y,50%),white,transparent)]">
        <div className="absolute inset-0 bg-gradient-to-tr from-fuchsia-500/20 via-cyan-400/20 to-purple-500/20" />
      </div>
      <div className="text-xs uppercase tracking-widest opacity-70 mb-2">
        {tag}
      </div>
      <div className="text-2xl font-semibold mb-3">{title}</div>
      <div className="text-sm opacity-90 leading-relaxed">{children}</div>
    </div>
  );
}

/*** Section ***/
function Section({ id, kicker, title, children }) {
  return (
    <section id={id} className="relative mx-auto max-w-6xl px-6 py-24 md:py-32">
      <div className="mb-8">
        <div className="text-xs uppercase tracking-widest text-white/70">
          {kicker}
        </div>
        <h2 className="mt-2 text-3xl md:text-5xl font-semibold leading-tight">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

/*** Hero Background (mobile/perf aware) ***/
function HeroBackground() {
  return (
    <Canvas
      camera={{ position: [0, 0, 2.8], fov: 60 }}
      dpr={[1, isMobile ? 1.25 : 2]}
      gl={{
        powerPreference: isMobile ? "low-power" : "high-performance",
        antialias: !isMobile,
      }}
    >
      <ambientLight intensity={0.5} />
      <pointLight position={[2, 2, 2]} intensity={1.5} />
      <NoiseSurface segments={isMobile ? 120 : 200} />
      {!prefersReducedMotion && <ReactiveHalo count={isMobile ? 3000 : 9000} />}
      <Html position={[0, 0, 0]} prepend>{/* pointer passthrough */}</Html>
    </Canvas>
  );
}

/*** Canvas host — монтируем только когда секция видна ***/
function HeroCanvasHost({ webgl }) {
  const hostRef = useRef(null);
  const visible = useOnScreen(hostRef, "200px");
  return (
    <div ref={hostRef} className="absolute inset-0">
      {webgl ? (
        visible && <HeroBackground />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(1200px_circle_at_30%_30%,#7c3aed33,transparent),radial-gradient(900px_circle_at_70%_60%,#06b6d433,transparent)]" />
      )}
    </div>
  );
}

/*** Contact: lightweight particles background ***/

// ContactWaves: animated, soft gradient waves for contact background
function ContactWaves() {
  const matRef = React.useRef();
  const glowRef = React.useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (matRef.current) matRef.current.uniforms.uTime.value = t;
    if (glowRef.current) glowRef.current.uniforms.uTime.value = t;
  });

  const uniforms = React.useMemo(
    () => ({
      uTime: { value: 0 },
      uColor1: { value: new THREE.Color('#22d3ee') }, // cyan
      uColor2: { value: new THREE.Color('#a78bfa') }, // violet
    }),
    []
  );

  const vertex = `
    varying vec2 vUv;
    uniform float uTime;
    void main(){
      vUv = uv;
      vec3 p = position;
      // two layered waves; stronger near the bottom (uv.y small)
      float fall = smoothstep(1.2, 0.0, vUv.y);
      float w1 = sin(p.x * 2.4 + uTime * 0.8) * 0.10;
      float w2 = sin(p.x * 1.15 + uTime * 1.35 + 1.57) * 0.06;
      float w = (w1 + w2) * fall;
      p.z += w;          // depth ripple
      p.y += w * 0.25;   // gentle vertical sway
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `;

  const fragment = `
    varying vec2 vUv;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    void main(){
      // base gradient with top fade so it does not clash with cards
      float fade = smoothstep(0.0, 0.82, vUv.y) * 0.95; // stronger at bottom
      vec3 col = mix(uColor1, uColor2, vUv.x * 0.6 + 0.2);

      // very soft highlight band along the crest region
      float crest = smoothstep(0.58, 0.5, vUv.y) * 0.18;
      col += crest;

      gl_FragColor = vec4(col, fade);
    }
  `;

  const glowFragment = `
    varying vec2 vUv;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    void main(){
      float fade = smoothstep(0.0, 0.9, vUv.y) * 0.45;
      vec3 col = mix(uColor1, uColor2, vUv.x * 0.6 + 0.2);
      gl_FragColor = vec4(col, fade);
    }
  `;

  return (
    // push lower and slightly farther so it sits at the page bottom
    <group position={[0, -0.85, -0.7]}>
      {/* Main surface */}
      <mesh rotation={[-Math.PI / 2.15, 0, 0]}>
        {/* Wider & deeper so it spans the full page width */}
        <planeGeometry args={[14, 6.5, 300, 120]} />
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Additive glow layer for more "wow" */}
      <mesh rotation={[-Math.PI / 2.15, 0, 0]} position={[0, -0.02, -0.05]}>
        <planeGeometry args={[14, 6.5, 120, 60]} />
        <shaderMaterial
          ref={glowRef}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={glowFragment}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

function ContactBackground() {
  return (
    <Canvas
      camera={{ position: [0, 0, 2.2], fov: 55 }}
      dpr={[1, isMobile ? 1.25 : 2]}
      gl={{
        powerPreference: isMobile ? "low-power" : "high-performance",
        antialias: !isMobile,
      }}
    >
      <ambientLight intensity={0.35} />
      <pointLight position={[2, 2, 2]} intensity={0.8} />
      {!prefersReducedMotion && <ContactWaves />}
    </Canvas>
  );
}

function ContactCanvasHost({ webgl }) {
  const ref = React.useRef(null);
  const visible = useOnScreen(ref, "150px");
  return (
    <div ref={ref} className="absolute inset-0">
      {webgl ? (
        visible && <ContactBackground />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(700px_400px_at_20%_90%,#22d3ee1a,transparent),radial-gradient(900px_600px_at_80%_100%,#a78bfa1a,transparent)]" />
      )}
    </div>
  );
}

/*** ABOUT: lightweight real‑FPS card with tiny sparkline (no WebGL) ***/
function PerfCard({ accent = "#60a5fa" }) {
  const wrapRef = React.useRef(null);
  const visible = useOnScreen(wrapRef, "0px");
  const [fps, setFps] = React.useState(0);
  const histRef = React.useRef([]);
  const rafRef = React.useRef(0);
  const lastRef = React.useRef(performance.now());
  const accRef = React.useRef({ frames: 0, elapsed: 0 });

  // 2D canvas sparkline (very cheap)
  const canvasRef = React.useRef(null);

  // draw the sparkline (last 8s)
  const draw = React.useCallback(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d", { alpha: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2); // clamp DPR to keep perf
    const w = 240, h = 80;
    if (cvs.width !== w * dpr) {
      cvs.width = w * dpr; cvs.height = h * dpr;
      cvs.style.width = w + "px"; cvs.style.height = h + "px";
      ctx.scale(dpr, dpr);
    }
    ctx.clearRect(0, 0, w, h);

    // background radial highlight
    const grad = ctx.createRadialGradient(w*0.7, h*0.3, 10, w*0.7, h*0.3, 140);
    grad.addColorStop(0, accent + "33");
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // axes baseline
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, h-20);
    ctx.lineTo(w, h-20);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const data = histRef.current;
    if (!data.length) return;

    // map FPS to y (0..120 -> high is up)
    const maxFps = 120;
    const step = w / Math.max(1, data.length - 1);
    ctx.lineWidth = 1.5;
    // glow line
    ctx.shadowColor = accent + "66";
    ctx.shadowBlur = 12;
    ctx.strokeStyle = accent;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = i * step;
      const y = h - (v / maxFps) * (h - 24) - 8;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;

    // gradient fill under curve
    const fill = ctx.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, accent + "33");
    fill.addColorStop(1, "transparent");
    ctx.fillStyle = fill;
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }, [accent]);

  // rAF loop (paused when not visible / tab hidden / prefers‑reduced‑motion)
  React.useEffect(() => {
    if (prefersReducedMotion) return;
    const loop = (now) => {
      const dt = now - lastRef.current;
      lastRef.current = now;
      accRef.current.frames += 1;
      accRef.current.elapsed += dt;

      // update every ~250ms to reduce renders
      if (accRef.current.elapsed >= 250) {
        const instFps = (accRef.current.frames * 1000) / accRef.current.elapsed;
        accRef.current.frames = 0;
        accRef.current.elapsed = 0;

        // keep 8s of history (≈32 points @ 250ms)
        histRef.current.push(Math.max(0, Math.min(120, instFps)));
        if (histRef.current.length > 32) histRef.current.shift();

        setFps((prev) => Math.round(instFps));
        draw();
      }
      rafRef.current = requestAnimationFrame(loop);
    };

    if (visible && document.visibilityState === "visible") {
      lastRef.current = performance.now();
      rafRef.current = requestAnimationFrame(loop);
    }
    const onVis = () => {
      cancelAnimationFrame(rafRef.current);
      if (document.visibilityState === "visible" && visible) {
        lastRef.current = performance.now();
        rafRef.current = requestAnimationFrame(loop);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(rafRef.current);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [visible, draw]);

  return (
    <div
      ref={wrapRef}
      className="relative rounded-3xl ring-1 ring-white/10 bg-[radial-gradient(800px_400px_at_70%_30%,#33415566,transparent)] overflow-hidden"
    >
      {/* subtle border glow */}
      <div
        className="pointer-events-none absolute -inset-0.5 rounded-[22px] blur-xl opacity-40"
        style={{ boxShadow: `0 0 80px ${accent}44 inset` }}
      />
      <div className="relative grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 p-6 md:p-8">
        <div className="flex flex-col justify-center">
          <div className="text-xs uppercase tracking-widest text-white/60">Live Stat</div>
          <div className="mt-2 text-5xl md:text-6xl font-semibold leading-none">
            ~{Math.max(1, fps)} <span className="text-2xl align-top">FPS</span>
          </div>
          <div className="mt-3 text-xs text-white/60">
            Lightweight, real FPS sampled every 250ms • auto‑pauses in background.
          </div>
        </div>
        <div className="md:justify-self-end md:self-center">
          <canvas ref={canvasRef} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/* 🔮 Живой градиент для одного слова (добавил touchAction/WebkitTapHighlightColor) */
function GradientWord({ children }) {
  const ref = useRef(null);
  const target = useRef({ angle: 270, h1: 270, h2: 46 });
  const current = useRef({ angle: 270, h1: 270, h2: 46 });
  const [, force] = useState(0);

  const BASE_SPEED = 18;
  const LERP_K = 0.12;
  const lerp = (a, b, t) => a + (b - a) * t;

  const setByXY = (x, y) => {
    const angle = (Math.atan2(y - 0.5, x - 0.5) * 180) / Math.PI + 180;
    const h1 = lerp(255, 285, y);
    const h2 = lerp(40, 60, x);
    target.current.angle = angle;
    target.current.h1 = h1;
    target.current.h2 = h2;
  };

  const onMove = (clientX, clientY) => {
    const r = ref.current.getBoundingClientRect();
    const x = (clientX - r.left) / r.width;
    const y = (clientY - r.top) / r.height;
    setByXY(x, y);
  };

  const handleMouseMove = (e) => onMove(e.clientX, e.clientY);
  const handleTouchMove = (e) => {
    const t = e.touches?.[0];
    if (t) onMove(t.clientX, t.clientY);
  };
  const handleLeave = () => {
    target.current.angle = 270;
    target.current.h1 = 270;
    target.current.h2 = 46;
  };

  useEffect(() => {
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      target.current.angle = (target.current.angle + BASE_SPEED * dt) % 360;
      current.current.angle = lerp(
        current.current.angle,
        target.current.angle,
        LERP_K
      );
      current.current.h1 = lerp(
        current.current.h1,
        target.current.h1,
        LERP_K
      );
      current.current.h2 = lerp(
        current.current.h2,
        target.current.h2,
        LERP_K
      );
      force((n) => n + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const angle = current.current.angle.toFixed(1);
  const c1 = `hsl(${current.current.h1.toFixed(0)} 95% 65%)`;
  const c2 = `hsl(${current.current.h2.toFixed(0)} 90% 60%)`;

  return (
    <span
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleLeave}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleLeave}
      className="text-transparent bg-clip-text cursor-pointer transition-[filter] duration-200 hover:brightness-125"
      style={{
        backgroundImage: `linear-gradient(${angle}deg, ${c1}, ${c2})`,
        backgroundSize: "200% 200%",
        touchAction: "manipulation",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {children}
    </span>
  );
}

export default function UltraPortfolio() {
  const webgl = useIsWebGLAvailable();
  // Neon edge glow controls
  const [glowEnabled, setGlowEnabled] = React.useState(true);
  const [glowColor, setGlowColor] = React.useState("#60a5fa"); // default: blue

  return (
    <div className="min-h-screen text-white bg-gradient-to-br from-[#0a0a0f] via-[#0b0b12] to-[#0e0b14] selection:bg-fuchsia-500/40">
      {/* Global edge glow (toggleable) */}
      {glowEnabled && (
        <div className="pointer-events-none fixed inset-0 z-[60]">
          <div
            className="absolute inset-0 mx-3 my-3 rounded-[28px] ring-1"
            style={{
              borderColor: `${glowColor}66`,
              boxShadow: `0 0 80px 10px ${glowColor}33 inset, 0 0 120px 20px ${glowColor}22`
            }}
          />
        </div>
      )}
      {/* Glow controls (can be hidden later) */}
      <div className="fixed z-[70] right-4 bottom-4 flex items-center gap-2 rounded-2xl bg-white/10 backdrop-blur px-3 py-2 ring-1 ring-white/15">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={glowEnabled}
            onChange={(e) => setGlowEnabled(e.target.checked)}
          />
          <span className="select-none">Edge glow</span>
        </label>
        <input
          aria-label="Glow color"
          type="color"
          value={glowColor}
          onChange={(e) => setGlowColor(e.target.value)}
          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </div>
      {/* HERO */}
      <div className="relative h-[92vh] w-full overflow-hidden">
        <HeroCanvasHost webgl={webgl} />

        <div className="relative z-10 h-full flex items-center">
          <div className="mx-auto max-w-6xl px-6">
            <motion.div
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.25 : 0.9, ease: "easeOut" }}
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/20 backdrop-blur">
                <Sparkles className="size-4" />
                <span className="text-xs uppercase tracking-widest">
                  Vlad — Creative Engineer
                </span>
              </div>
              <h1 className="mt-4 text-4xl sm:text-6xl md:text-7xl font-semibold leading-[1.05]">
                Vlad creates ultra-modern{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-fuchsia-400">
                  <GradientWord>websites</GradientWord>
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-lg md:text-xl text-white/80">
                I craft immersive, performant experiences blending real‑time graphics,
                motion, and narrative. Built with modern stacks, optimized for real users.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <MagneticButton
                  className="bg-white/10 hover:bg-white/20"
                  onClick={() => {
                    const app = 'tg://resolve?domain=vr_8kk';
                    const web = 'https://t.me/vr_8kk';
                    // пробуем открыть приложение
                    window.location.href = app;
                    // если не получилось (например, на ПК без Telegram), через 700мс откроется веб
                    setTimeout(() => {
                      window.open(web, '_blank', 'noopener,noreferrer');
                    }, 700);
                  }}
                >
                  Start a project
                </MagneticButton>
                <a
                  href="#work"
                  className="rounded-2xl px-6 py-3 ring-1 ring-white/20 bg-white/5 hover:bg-white/10 transition"
                >
                  See work
                </a>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0e0b14] to-transparent" />
      </div>

      {/* WORK */}
      <Section id="work" kicker="Selected" title="Work & Experiments">
        <div className="grid md:grid-cols-2 gap-6">
          <TiltCard title="Glacial Lines" tag="WebGL Narrative">
            Procedural, cursor‑reactive landscapes that morph with sound input.
            Built for high FPS on mobile & desktop; inspired by elemental storytelling.
          </TiltCard>
          <TiltCard title="Alphatonic Audio" tag="3D Product">
            A 3D product page with orbit controls, haptic micro‑interactions,
            and real‑time lighting. Seamless checkout handoff.
          </TiltCard>
          <TiltCard title="Anamorphic Billboards" tag="3D OOH">
            Tooling to version anamorphic billboards across placements with
            safe‑zones, preview, and export automation.
          </TiltCard>
          <TiltCard title="Ethical Launch" tag="DTC Growth">
            High‑conversion DTC flow — story‑driven PDP, motion highlights,
            and snackable specs, tuned for Core Web Vitals.
          </TiltCard>
        </div>
      </Section>

      {/* CAPABILITIES */}
      <Section id="capabilities" kicker="What I do" title="Capabilities & Edge">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
            <div className="flex items-center gap-3 mb-3">
              <Rocket className="size-5" />
              <div className="font-semibold">Realtime WebGL</div>
            </div>
            <p className="text-sm text-white/80">
              Custom shaders, R3F scenes, and interactive stories that run smooth on real hardware.
            </p>
          </div>
          <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
            <div className="flex items-center gap-3 mb-3">
              <Atom className="size-5" />
              <div className="font-semibold">Performance First</div>
            </div>
            <p className="text-sm text-white/80">
              Lighthouse 95+, CLS &lt; 0.05, GPU‑friendly effects with graceful fallbacks.
            </p>
          </div>
          <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
            <div className="flex items-center gap-3 mb-3">
              <Palette className="size-5" />
              <div className="font-semibold">Motion & Narrative</div>
            </div>
            <p className="text-sm text-white/80">
              Micro‑interactions, scroll choreographies, and brand worlds that actually convert.
            </p>
          </div>
          <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
            <div className="flex items-center gap-3 mb-3">
              <MonitorSmartphone className="size-5" />
              <div className="font-semibold">DX & Handoff</div>
            </div>
            <p className="text-sm text-white/80">
              Clean repos, Storybook‑ready components, and CMS/Shop integrations.
            </p>
          </div>
        </div>
      </Section>

      {/* ABOUT */}
      <Section id="about" kicker="About" title="Hi, I'm Vlad — I build ambitious web experiences.">
        <div className="grid lg:grid-cols-2 gap-10">
          <div className="space-y-4 text-white/85">
            <p>
              I combine design sensibility with engineering depth to ship sites that can stand with the best.
              My approach blends procedural graphics, crisp type, and intentional motion — always measured
              against performance budgets.
            </p>
            <p>
              Tooling I love: R3F/Three, Framer Motion, GSAP, Next/Vite, Payload/Contentful/Shopify, and Cloudflare.
            </p>
            <div className="flex flex-wrap gap-2">
              {["R3F","Shaders","Framer","Next.js","Storybook","Shopify","CMS"].map((b,i)=> (
                <span key={i} className="rounded-full bg-white/10 px-3 py-1 text-xs ring-1 ring-white/10">{b}</span>
              ))}
            </div>
          </div>
          <div className="relative">
            <PerfCard accent={glowColor} />
          </div>
        </div>
      </Section>

      {/* CONTACT (оставил как ты делал) */}
      <Section id="contact" kicker="Let's build" title="Contact & Availability">
        <div className="relative pb-24 md:pb-32">

          <div className="relative z-10 grid md:grid-cols-2 gap-6">

            {/* Email */}
            <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
              <div className="flex items-center gap-3 mb-2">
                <div className="font-semibold">Email</div>
              </div>
              <a
                className="text-white/85 hover:underline break-all"
                href="mailto:vlad@example.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                vlad@example.com
              </a>
            </div>

            {/* Telegram */}
            <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
              <div className="flex items-center gap-3 mb-2">
                <div className="font-semibold">Phone / Telegram</div>
              </div>
              <a
                className="text-white/85 hover:underline break-all"
                href="https://t.me/vr_8kk"
                target="_blank"
                rel="noopener noreferrer"
              >
                @vr_8kk
              </a>
            </div>

            {/* GitHub */}
            <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
              <div className="flex items-center gap-3 mb-2">
                <div className="font-semibold">GitHub</div>
              </div>
              <a
                className="text-white/85 hover:underline break-all"
                href="https://github.com/vlad"
                target="_blank"
                rel="noopener noreferrer"
              >
                github.com/vlad
              </a>
            </div>

            {/* Instagram */}
            <div className="rounded-3xl p-6 bg-white/5 ring-1 ring-white/10">
              <div className="flex items-center gap-3 mb-2">
                <div className="font-semibold">Instagram</div>
              </div>
              <a
                className="text-white/85 hover:underline break-all"
                href="https://instagram.com/vr_8kk"
                target="_blank"
                rel="noopener noreferrer"
              >
                @vr_8kk
              </a>
            </div>

          </div>
          {/* Footer */}
          <div className="relative z-10 mt-10 flex items-center gap-3 text-white/70 text-sm">
            <span>⚡ Core Web Vitals-ready • A11y-checked • SSR-friendly</span>
          </div>
        </div>
      </Section>
      {/* GLOBAL BOTTOM WAVES — full-width strip at the very end */}
      <div className="relative w-screen left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] h-72 md:h-80 lg:h-[28rem] pointer-events-none">
        <ContactCanvasHost webgl={webgl} />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0b0b12] to-transparent" />
      </div>
      <Analytics />
    </div>
  );
}