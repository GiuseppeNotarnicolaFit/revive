import * as THREE from '../vendor/three.module.min.js';

// Acqua calma: cinque forme, una geometria, trasformazioni sulla GPU.
export function avvia(canvas, opzioni = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
  renderer.setClearColor(0x0c1c24, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 60);
  camera.position.z = 10;
  const count = 9000;
  // Cinque bersagli e un solo insieme di particelle, come nel pilota.
  const shapes = Array.from({ length: 5 }, () => new Float32Array(count * 3));
  const seeds = new Float32Array(count), ringIds = new Float32Array(count);
  const routeIds = new Float32Array(count), sunIds = new Float32Array(count);
  let randomState = 71;
  const random = () => {
    randomState = (1663904223 + 1664525 * randomState) >>> 0;
    return randomState / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const offset = i * 3, angle = random() * Math.PI * 2;
    const isSun = i >= 7400;
    const diskRadius = Math.sqrt(random()) * .6;
    // Il mare: undici file di particelle, più fitte verso l'orizzonte.
    const row = Math.floor(random() * 11);
    const sea = isSun
      ? [Math.cos(angle) * diskRadius, .78 + Math.sin(angle) * diskRadius, -.65]
      : [(random() - .5) * 5.5, -.2 - row * row * .014 - row * .03 + (random() - .5) * .016, -1.4 + row * .3];
    shapes[0].set(sea, offset);
    shapes[4].set(sea, offset);
    sunIds[i] = isSun ? 1 : 0;
    const t = i / (count - 1), width = (random() - .5) * .48;
    shapes[1].set([
      1.65 - 3.3 * t + Math.sin(t * Math.PI * 2) * .75 + width,
      1.85 - 3.7 * t + width * .15,
      -1.6 + 3.2 * t + (random() - .5) * .12
    ], offset);
    routeIds[i] = t;
    const z = random() * 2 - 1, radius = Math.cbrt(random()) * .91;
    const plane = Math.sqrt(1 - z * z), side = i % 2 ? 1 : -1;
    shapes[2].set([
      side * 1.13 + Math.cos(angle) * plane * radius,
      side * .2 + z * radius,
      Math.sin(angle) * plane * radius
    ], offset);
    const ring = i % 4, r = 2.5 - ring * .56 + (random() - .5) * .035;
    shapes[3].set([Math.cos(angle) * r, Math.sin(angle) * r * .38, Math.sin(angle) * r * .7], offset);
    seeds[i] = random();
    ringIds[i] = ring;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(shapes[0], 3));
  ['aRoute', 'aPair', 'aRing', 'aClose'].forEach((key, index) => {
    geometry.setAttribute(key, new THREE.BufferAttribute(shapes[index + 1], 3));
  });
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aRingId', new THREE.BufferAttribute(ringIds, 1));
  geometry.setAttribute('aRouteT', new THREE.BufferAttribute(routeIds, 1));
  geometry.setAttribute('aSun', new THREE.BufferAttribute(sunIds, 1));
  const uniforms = { uTime: { value: 0 }, uProgress: { value: 0 }, uActive: { value: 0 }, uPixel: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aRoute;
      attribute vec3 aPair;
      attribute vec3 aRing;
      attribute vec3 aClose;
      attribute float aSeed;
      attribute float aRingId;
      attribute float aRouteT;
      attribute float aSun;
      uniform float uTime;
      uniform float uProgress;
      uniform float uActive;
      uniform float uPixel;
      varying vec3 vColor;
      varying float vAlpha;
      mat2 spin(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
      void main() {
        float p = clamp(uProgress, 0., 4.);
        // Campane adiacenti: la somma resta sempre uno.
        float s0 = smoothstep(0., 1., p);
        float s1 = smoothstep(1., 2., p);
        float s2 = smoothstep(2., 3., p);
        float s3 = smoothstep(3., 4., p);
        float w0 = 1. - s0;
        float w1 = s0 - s1;
        float w2 = s1 - s2;
        float w3 = s2 - s3;
        float w4 = s3;
        vec3 sea = position;
        vec3 closeSea = aClose;
        float wave = sin(position.x * 2. + uTime * .35 + position.z) * .045
          + cos(position.z * 2.5 + uTime * .23) * .025;
        sea.y += wave * (1. - aSun);
        closeSea.y += wave * (1. - aSun);
        vec3 pair = aPair;
        float side = sign(pair.x);
        vec3 center = vec3(side * 1.13, side * .2, 0.);
        pair -= center;
        pair.xz = spin(uTime * .045 * side) * pair.xz;
        pair *= 1. + sin(uTime * .5 + side) * .03;
        pair += center;
        vec3 ring = aRing * (1. + sin(uTime * .42 + aRingId * .5) * .025);
        vec3 point = sea * w0 + aRoute * w1 + pair * w2 + ring * w3 + closeSea * w4;
        float selectedRing = 1. - smoothstep(.15, .85, abs(aRingId - uActive));
        float routePart = min(3., floor(aRouteT * 4.));
        float selectedRoute = 1. - smoothstep(.15, .85, abs(routePart - uActive));
        float lightWave = pow(.5 + .5 * sin(aRouteT * 18. - uTime * .65), 5.);
        vec3 gold = mix(vec3(.78, .635, .153), vec3(.957, .937, .902), aSeed * .75);
        vColor = mix(gold, vec3(.95, .73, .26), w4 * .3);
        vAlpha = .43 + (w0 + w4) * aSun * .45
          + w1 * (selectedRoute * .3 + lightWave * .23)
          + w3 * (selectedRing * .46 - .17);
        vec4 view = modelViewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp((1.5 + aSeed * 1.8) * uPixel * 9. / (-view.z), 1., 8. * uPixel);
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float glow=pow(1.-r*r,2.);gl_FragColor=vec4(vColor,glow*vAlpha);}
    `
  });
  const points = new THREE.Points(geometry, material); points.frustumCulled = false; scene.add(points);
  let stopped = false, raf = 0, last = 0, targetProgress = 0, targetStep = 0;
  const pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  function resize() {
    const width = innerWidth, height = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix(); uniforms.uPixel.value = renderer.getPixelRatio();
    const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(21)) * camera.position.z;
    points.position.x = visibleHeight * camera.aspect * .255;
    points.scale.setScalar(Math.min(1, visibleHeight * camera.aspect * .215 / 2.85));
  }
  function move(event) { pointer.x = event.clientX / innerWidth - .5; pointer.y = event.clientY / innerHeight - .5; }
  function resetPointer() { pointer.x = 0; pointer.y = 0; }
  function render(now) {
    if (stopped || document.hidden) { raf = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, .06) : 0; last = now;
    uniforms.uTime.value += dt;
    const damping = 1 - Math.exp(-dt * 7);
    uniforms.uProgress.value += (targetProgress - uniforms.uProgress.value) * damping;
    uniforms.uActive.value += (targetStep - uniforms.uActive.value) * damping;
    eased.x += (pointer.x - eased.x) * damping; eased.y += (pointer.y - eased.y) * damping;
    points.rotation.y = eased.x * .12; points.rotation.x = eased.y * .09;
    renderer.render(scene, camera); raf = requestAnimationFrame(render);
  }
  function visibility() { cancelAnimationFrame(raf); raf = 0; last = 0; if (!document.hidden && !stopped) raf = requestAnimationFrame(render); }
  function contextLost(event) { event.preventDefault(); opzioni.onError?.(); }
  window.addEventListener('resize', resize); window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', resetPointer); document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', contextLost);
  resize(); renderer.render(scene, camera); visibility();
  return {
    imposta(progresso, passoAttivo) { targetProgress = THREE.MathUtils.clamp(progresso, 0, 4); targetStep = THREE.MathUtils.clamp(passoAttivo, 0, 3); },
    ferma() {
      if (stopped) return; stopped = true; cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', resetPointer); document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', contextLost); geometry.dispose(); material.dispose(); renderer.dispose();
    }
  };
}
