import { useEffect, useRef } from "react";
export default function Orb({
  level,
  state,
}: {
  level: React.RefObject<number>;
  state: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0,
      last = -100,
      seed = 93;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const stars = Array.from({ length: 1800 }, () => [
      rand() * 1000,
      rand() * 1000,
      rand(),
      rand(),
    ]);
    function draw(now: number) {
      if (!reduced) frame = requestAnimationFrame(draw);
      if (now - last < 50 || document.hidden) return;
      last = now;
      const t = now * 0.00025 * (state === "Thinking" ? 3 : 1),
        amp = level.current;
      ctx.clearRect(0, 0, 1000, 1000);
      ctx.save();
      ctx.translate(500, 500);
      ctx.globalCompositeOperation = "lighter";
      for (const [x, y, z, w] of stars) {
        ctx.fillStyle = x < 500 ? "#39dcee" : "#ab83ff";
        ctx.globalAlpha = z * z * 0.75;
        ctx.fillRect(x - 500, y - 500, w * 2.8, w * 2.8);
      }
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          489 - k * 33,
          185 + k * 66,
          -0.33 + k * 0.3,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = "#829efb";
        ctx.globalAlpha = 0.18;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.rotate(-0.29);
      let g = ctx.createLinearGradient(-270, -180, 280, 170);
      ["#20fff7", "#20dfff", "#4862ff", "#9b55ff", "#e894ff"].forEach((c, i) =>
        g.addColorStop(i / 4, state === "Error" ? "#ffb553" : c),
      );
      ctx.fillStyle = ctx.strokeStyle = g;
      const r = 302 + Math.sin(t * 2) * 5 + amp * 45;
      for (let i = 0; i < 148; i++) {
        let f = i / 147,
          a = f * Math.PI * 2;
        ctx.beginPath();
        for (let j = 0; j <= 300; j++) {
          const theta = (j / 300) * Math.PI * 2;
          const radius =
            r *
            (0.952 +
              0.065 * Math.sin(3 * theta + a + t) +
              0.035 * Math.sin(5 * theta - a - t) +
              0.046 * Math.cos(2 * theta + a * 2 + t));
          let x = radius * Math.cos(theta),
            y =
              radius * Math.sin(theta) * Math.cos(a) +
              Math.sin(a) *
                (0.33 * r * Math.sin(2 * theta + t + 0.8 * Math.cos(a)) +
                  0.13 * r * Math.cos(3 * theta - t));
          const depth = Math.sin(theta) * Math.sin(a);
          y += amp * 18 * Math.sin(12 * theta + a);
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          if (j % 2 === 0 && i % 2 === 0) {
            ctx.globalAlpha = 0.25 + 0.22 * depth;
            ctx.fillRect(x, y, 2.2, 2.2);
          }
        }
        ctx.globalAlpha = 0.07 + 0.06 * Math.sin(5 * a + t);
        ctx.lineWidth = i % 7 === 0 ? 2 : 0.95;
        ctx.stroke();
      }
      ctx.restore();
    }
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, [level, state]);
  return (
    <canvas
      className="orb"
      width="1000"
      height="1000"
      ref={canvas}
      aria-hidden
    />
  );
}
