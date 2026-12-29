import { useEffect, useRef } from "react";

// Perspective projection of a latitude/longitude mesh. The microphone and
// amplitude bars stay in SVG when WebGL or motion is unavailable.
export function Sphere({
  state,
  level,
}: {
  state: string;
  level: React.RefObject<number>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mode = useRef(state);
  useEffect(() => {
    mode.current = state;
  }, [state]);
  useEffect(() => {
    const el = canvas.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (
      !el ||
      !("IntersectionObserver" in window) ||
      reduced.matches ||
      navigator.hardwareConcurrency <= 2
    )
      return;
    const gl = el.getContext("webgl2", {
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return;
    const program = gl.createProgram();
    if (!program) return;
    function shader(type: number, code: string) {
      const part = gl!.createShader(type);
      if (!part) return;
      gl!.shaderSource(part, code);
      gl!.compileShader(part);
      gl!.attachShader(program!, part);
      gl!.deleteShader(part);
    }
    shader(
      gl.VERTEX_SHADER,
      `#version 300 es
 uniform float t,amplitude,busy;
 out float depth;
 void main(){
 float a=float(gl_VertexID%52)*6.283185/52.+t;
 float b=(float(gl_VertexID/52)+.5)*3.141593/28.;
 vec3 p=vec3(cos(a)*sin(b),cos(b),sin(a)*sin(b));
 p.xy=mat2(.94,.342,-.342,.94)*p.xy;
 float radius=.84+.025*sin(t*8.)+.088*amplitude+.04*busy*sin(6.*b+t*5.);
 gl_Position=vec4(radius*p.xy/(1.-.28*p.z),0.,1.);
 depth=p.z;
 gl_PointSize=3.2+p.z+2.*amplitude;
 }`,
    );
    shader(
      gl.FRAGMENT_SHADER,
      `#version 300 es
 precision mediump float;
 in float depth;
 out vec4 color;
 void main(){
 if(distance(gl_PointCoord,vec2(.5))>.5)discard;
 color=depth>0.?vec4(.09,.12,.10,1.):vec4(1.,1.,1.,1.);
 }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const angle = gl.getUniformLocation(program, "t"),
      levelUniform = gl.getUniformLocation(program, "amplitude"),
      processing = gl.getUniformLocation(program, "busy");
    let frame = 0,
      last = 0,
      phase = 0,
      visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(el);
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (!visible || reduced.matches || now - last < 42 || gl!.isContextLost())
        return;
      const active = ["Listening", "Speaking"].includes(mode.current);
      const busy = ["Transcribing", "Thinking", "Preparing speech"].includes(
        mode.current,
      );
      phase += Math.min(now - last, 100) * (busy ? 0.0012 : 0.00023);
      last = now;
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.uniform1f(angle, phase);
      gl!.uniform1f(levelUniform, active ? level.current : 0);
      gl!.uniform1f(processing, busy ? 1 : 0);
      gl!.drawArrays(gl!.POINTS, 0, 1456);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      gl.deleteProgram(program);
    };
  }, [level]);
  return (
    <foreignObject x="88" y="33" width="224" height="224">
      <canvas
        ref={canvas}
        width="448"
        height="448"
        style={{ width: "100%", height: "100%", display: "block" }}
      />
    </foreignObject>
  );
}
