import { useEffect, useRef, useState } from "react";
import { ref, onValue } from "firebase/database";
import { db } from "./firebase";
import "./App.css";

const MESSAGE_MS = 10000;

/* ---------- Stage 1: Logo (5s) ---------- */
function LogoScreen() {
  return (
    <div className="screen black">
      <img src="/logo.png" alt="BARC" className="logo-img" />
    </div>
  );
}

/* ---------- Stage 2: SPECT/CT forming (4s) ---------- */
function TitleScreen() {
  const letters = "SPECT/CT".split("");
  return (
    <div className="screen black">
      <div className="title-wrap">
        <div className="title">
          {letters.map((ch, i) => (
            <span
              key={i}
              className="letter"
              style={{ animationDelay: `${i * 0.22}s` }}
            >
              {ch}
            </span>
          ))}
        </div>
        <div className="title-line" />
      </div>
    </div>
  );
}

/* ---------- Stage 3: Loading 0 -> 100 (5s) ---------- */
function LoadingScreen() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(100, ((now - start) / 5000) * 100);
      const v = Math.floor(p);
      // Bail out of re-renders when the whole-number % hasn't changed.
      setPct((prev) => (prev === v ? prev : v));
      if (p < 100) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const R = 190;
  const C = 2 * Math.PI * R;
  const ticks = Array.from({ length: 72 });

  return (
    <div className="screen navy">
      <div className="loader">
        <svg viewBox="0 0 500 500" className="loader-svg">
          <circle cx="250" cy="250" r="235" className="ring-thin" />
          <circle cx="250" cy="250" r="225" className="ring-thin2 spin-slow" />
          <circle
            cx="250"
            cy="250"
            r="212"
            className="ring-dash spin-rev"
          />
          <g>
            {ticks.map((_, i) => {
              const a = (i / ticks.length) * 2 * Math.PI - Math.PI / 2;
              const on = i / ticks.length <= pct / 100;
              return (
                <line
                  key={i}
                  x1={250 + 160 * Math.cos(a)}
                  y1={250 + 160 * Math.sin(a)}
                  x2={250 + 178 * Math.cos(a)}
                  y2={250 + 178 * Math.sin(a)}
                  className={on ? "tick on" : "tick"}
                />
              );
            })}
          </g>
          <circle
            cx="250"
            cy="250"
            r={R}
            className="ring-progress"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct / 100)}
            transform="rotate(-90 250 250)"
          />
        </svg>
        <div className="loader-center">
          <div className="loader-pct">{pct}%</div>
          <div className="loader-text">Loading</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Wave panel (canvas animation) ---------- */
function Wave({ label, freq, amp, speed, harm = 0.12, className }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let raf;

    const resize = () => {
      // Cap DPR so the canvases don't get needlessly large on hi-dpi screens.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Layered strokes fake a neon glow cheaply (no expensive shadow blur).
    const GLOW = [
      [14, "rgba(70, 150, 255, 0.10)"],
      [8, "rgba(95, 180, 255, 0.18)"],
      [4, "rgba(150, 210, 255, 0.5)"],
      [2, "rgba(222, 243, 255, 0.98)"],
    ];

    const draw = (ms) => {
      raf = requestAnimationFrame(draw);

      const t = ms / 1000;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const cy = h * 0.5;
      const ampY = amp * h * 0.36;
      const phase = t * speed;

      // Single EEG-style trace: base sine + a small 3rd harmonic for the
      // notched peaks seen on real signals.
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const u = (x / w) * Math.PI * 2 * freq;
        const y =
          cy -
          (Math.sin(u + phase) + harm * Math.sin(3 * (u + phase))) * ampY;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      for (let i = 0; i < GLOW.length; i++) {
        ctx.strokeStyle = GLOW[i][1];
        ctx.lineWidth = GLOW[i][0];
        ctx.stroke();
      }
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [freq, amp, speed, harm]);

  return (
    <div className={`wave-card ${className}`}>
      <canvas ref={canvasRef} className="wave-canvas" />
      <div className="wave-label">{label}</div>
    </div>
  );
}

/* ---------- Stage 4: Reading screen ---------- */
function ReadingScreen() {
  const [messages, setMessages] = useState([]);
  const [index, setIndex] = useState(0);

  // Live messages from Firebase, oldest first
  useEffect(() => {
    const unsub = onValue(ref(db, "messages"), (snap) => {
      const data = snap.val() || {};
      const list = Object.entries(data)
        .map(([id, m]) => ({ id, ...m }))
        .sort((a, b) => a.timestamp - b.timestamp);
      setMessages(list);
    });
    return () => unsub();
  }, []);

  // 10 sec per message, then move on. Stops on the last message.
  useEffect(() => {
    if (index >= messages.length - 1) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [index, messages.length]);

  const safeIndex = Math.min(index, Math.max(messages.length - 1, 0));
  const current = messages[safeIndex];

  return (
    <div className="screen navy reading">
      <Wave label="Alpha" freq={3.5} amp={1} speed={12.0} harm={0.16} className="pos-alpha" />
      <Wave label="Theta" freq={2} amp={1} speed={9.0} harm={0.13} className="pos-theta" />
      <Wave label="Beta" freq={7} amp={0.95} speed={18.0} harm={0.16} className="pos-beta" />
      <Wave label="Delta" freq={0.5} amp={1} speed={3.2} harm={0} className="pos-delta" />
      <Wave label="Gamma" freq={14} amp={0.85} speed={24.0} harm={0.12} className="pos-gamma" />

      <div className="center">
        {current ? (
          <div key={current.id} className="big-message">
            {current.text}
          </div>
        ) : (
          <div className="big-message dim">Waiting for data...</div>
        )}
      </div>
    </div>
  );
}

/* ---------- Main app: runs the stages in order ---------- */
const DURATIONS = [10000, 4000, 5000]; // logo (10s), title, loading

export default function App() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (stage >= DURATIONS.length) return;
    const t = setTimeout(() => setStage((s) => s + 1), DURATIONS[stage]);
    return () => clearTimeout(t);
  }, [stage]);

  if (stage === 0) return <LogoScreen />;
  if (stage === 1) return <TitleScreen />;
  if (stage === 2) return <LoadingScreen />;
  return <ReadingScreen />;
}
