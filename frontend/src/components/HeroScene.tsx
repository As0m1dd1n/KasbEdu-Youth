import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`

// Fully procedural — no imagery, no textures. A flowing fbm noise field
// mixed across the "Lucky Point" brand stops, nudged by pointer position.
const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  varying vec2 vUv;

  vec3 palette(float t) {
    vec3 c0 = vec3(0.114, 0.106, 0.416); // brand-950
    vec3 c1 = vec3(0.212, 0.184, 0.659); // brand-900
    vec3 c2 = vec3(0.314, 0.290, 0.788); // brand-700
    vec3 c3 = vec3(0.416, 0.427, 0.910); // brand-500
    t = clamp(t, 0.0, 1.0);
    if (t < 0.33) return mix(c0, c1, t / 0.33);
    if (t < 0.66) return mix(c1, c2, (t - 0.33) / 0.33);
    return mix(c2, c3, (t - 0.66) / 0.34);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      v += amp * noise(p);
      p *= 2.0;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 aspectUv = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
    vec2 mouseOffset = (uMouse - 0.5) * 0.2;
    float t = uTime * 0.05;

    float n = fbm(aspectUv * 1.6 + vec2(t, -t * 0.7) + mouseOffset);
    n += 0.15 * fbm(aspectUv * 3.0 - t * 0.4);

    vec3 color = palette(n + 0.2);
    float vignette = smoothstep(1.15, 0.2, length(aspectUv));
    color *= mix(0.5, 1.0, vignette);

    gl_FragColor = vec4(color, 1.0);
  }
`

/**
 * Procedural WebGL background for the landing hero. Caller is responsible
 * for only mounting this behind `prefersHeavyVisuals()` — it always assumes
 * it's allowed to run once mounted.
 */
export function HeroScene({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = canvas?.parentElement
    if (!canvas || !container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false })
    } catch {
      return // no WebGL support — the caller's static gradient stays visible behind the canvas
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(1, 1) },
    }
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    scene.add(mesh)

    const targetMouse = new THREE.Vector2(0.5, 0.5)

    function resize() {
      if (!container) return
      const { clientWidth, clientHeight } = container
      renderer.setSize(clientWidth, clientHeight)
      uniforms.uResolution.value.set(clientWidth, clientHeight)
    }
    function handlePointerMove(e: PointerEvent) {
      const rect = container!.getBoundingClientRect()
      targetMouse.set((e.clientX - rect.left) / rect.width, 1 - (e.clientY - rect.top) / rect.height)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    resize()
    window.addEventListener('pointermove', handlePointerMove)

    let frameId: number
    const startTime = performance.now()
    function tick() {
      uniforms.uTime.value = (performance.now() - startTime) / 1000
      uniforms.uMouse.value.lerp(targetMouse, 0.04)
      renderer.render(scene, camera)
      frameId = requestAnimationFrame(tick)
    }
    tick()

    return () => {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      material.dispose()
      mesh.geometry.dispose()
      renderer.dispose()
    }
  }, [])

  return <canvas ref={canvasRef} className={className} />
}
