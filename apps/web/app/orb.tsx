import { Sphere } from "./sphere";
import { useEffect, useRef } from "react";

export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M24 0v48M0 24h48M7 7l34 34M41 7 7 41"
        stroke="currentColor"
        strokeWidth="8"
      />
    </svg>
  );
}
export default function Orb({
  state,
  level,
  error = false,
}: {
  state: string;
  error?: boolean;
  level: React.RefObject<number>;
}) {
  const bars = useRef<SVGGElement>(null);
  useEffect(() => {
    if (
      !bars.current ||
      !["Listening", "Speaking"].includes(state) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const nodes = Array.from(bars.current.children) as SVGRectElement[];
    let id = 0,
      last = 0;
    const trail = Array(10).fill(0);
    const run = (now: number) => {
      if (now - last >= 45) {
        last = now;
        trail.unshift(Math.min(1, level.current));
        trail.pop();
        nodes.forEach((node, i) => {
          const h = 6 + trail[i % 10] * 94;
          node.setAttribute("height", String(h));
          node.setAttribute("y", String(-h / 2));
        });
      }
      id = requestAnimationFrame(run);
    };
    id = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(id);
      nodes.forEach((node) => {
        const h = node.dataset.base!;
        node.setAttribute("height", h);
        node.setAttribute("y", String(-Number(h) / 2));
      });
    };
  }, [state, level]);
  return (
    <svg
      className="va-mic"
      viewBox="0 0 400 290"
      aria-hidden="true"
      fill="none"
      stroke="#000"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="206" cy="153" r="112" fill="#000" />
      <circle cx="200" cy="145" r="112" fill={error ? "#ffbc2e" : "#ffe17c"} />
      <Sphere state={state} level={level} />
      <circle
        cx="200"
        cy="145"
        r="101"
        strokeWidth="1.5"
        strokeDasharray="3 6"
      />
      <g fill="#000" stroke="none" transform="translate(200 145)" ref={bars}>
        {[-1, 1].flatMap((d) =>
          Array(10)
            .fill(6)
            .map((h, i) => (
              <rect
                key={d + ":" + i}
                x={d * (88 + i * 10) - 3}
                width="6"
                data-base={h}
                y={-h / 2}
                height={h}
                rx="3"
              />
            )),
        )}
      </g>
      <g className="va-capsule" transform="rotate(12 200 146)">
        <path d="M195 177h14v45h-14z" fill="#fff" />
        <path d="M167 229q0-12 12-12h46q12 0 12 12v3h-70z" fill="#000" />
        <path d="M166 225q0-12 12-12h44q12 0 12 12z" fill="#fff" />
        <path d="M139 133v11a61 61 0 0 0 122 0v-11" strokeWidth="18" />
        <path
          d="M139 133v11a61 61 0 0 0 122 0v-11"
          stroke="#b7c6c2"
          strokeWidth="10"
        />
        <rect x="160" y="62" width="86" height="122" rx="43" fill="#000" />
        <rect x="155" y="57" width="86" height="122" rx="43" fill="#fff" />
        <path
          d="M224 69q17 13 17 32v35a43 43 0 0 1-71 32q56 8 56-38v-34q0-19-12-33"
          fill="#b7c6c2"
          stroke="none"
        />
        <path
          d="M156 101h23m-23 14h23m-23 14h23m61-28h-21m21 14h-21m21 14h-21"
          strokeWidth="6"
        />
        <path
          d="m203 90-18 28h12l-5 21 20-29h-13z"
          fill="#000"
          strokeWidth="2"
        />
        <path d="M135 56l-12-15m29 5-3-16m-24 42-17-6" strokeWidth="5" />
      </g>
      <path
        d="M313 25q0 27 23 27-23 0-23 27 0-27-23-27 23 0 23-27ZM83 203q0 24 20 24-20 0-20 24 0-24-20-24 20 0 20-24Z"
        fill="#fff"
        strokeWidth="3"
      />
      <path d="m325 198 12 11m-25 2 7 16m20-41 15 4" strokeWidth="5" />
    </svg>
  );
}
