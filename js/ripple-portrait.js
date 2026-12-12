(function () {
  'use strict';

  const container = document.getElementById('ripple-portrait-container');
  const THREE = window.THREE;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!container || !THREE || reducedMotion) return;

  const MAX_WAVES = 90;
  const portraitSource = container.dataset.portraitSrc;
  const loader = new THREE.TextureLoader();

  function loadPortraitTexture() {
    return new Promise(function (resolve, reject) {
      loader.load(portraitSource, resolve, undefined, function (error) {
        reject(error || new Error('Could not load the About portrait texture.'));
      });
    });
  }

  function createBrushTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1.0)');
    gradient.addColorStop(.58, 'rgba(255,255,255,0.85)');
    gradient.addColorStop(.82, 'rgba(255,255,255,0.30)');
    gradient.addColorStop(1, 'rgba(255,255,255,0.0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  function getCoverUvShader() {
    return [
      'vec2 getCoverUv(vec2 uv, vec2 resolution, vec2 texResolution) {',
      '  vec2 s = resolution;',
      '  vec2 i = texResolution;',
      '  float rs = s.x / s.y;',
      '  float ri = i.x / i.y;',
      '  vec2 newUv = rs < ri',
      '    ? vec2(i.x * s.y / i.y, s.y)',
      '    : vec2(s.x, i.y * s.x / i.x);',
      '  vec2 offset = (rs < ri',
      '    ? vec2((newUv.x - s.x) / 2.0, 0.0)',
      '    : vec2(0.0, (newUv.y - s.y) / 2.0)) / newUv;',
      '  return uv * s / newUv + offset;',
      '}'
    ].join('\n');
  }

  function createFragmentShader() {
    return [
      'uniform sampler2D uDisplacement;',
      'uniform sampler2D uTexture;',
      'uniform vec2 uResolution;',
      'uniform vec2 uImageRes;',
      'uniform float uTime;',
      'varying vec2 vUv;',
      getCoverUvShader(),
      'void main() {',
      '  vec2 baseUv = getCoverUv(vUv, uResolution, uImageRes);',
      '  vec4 colorSample = texture2D(uTexture, clamp(baseUv, 0.001, 0.999));',
      '  float luma = dot(colorSample.rgb, vec3(0.299, 0.587, 0.114));',
      '  float balancedMono = mix(luma, smoothstep(0.04, 0.96, luma), 0.35);',
      '  vec4 bwSample = vec4(vec3(balancedMono), 1.0);',
      '  float trail = clamp(texture2D(uDisplacement, vUv).r, 0.0, 1.0);',
      '  float organicEdge = sin(vUv.x * 22.0 + uTime * 2.0) * cos(vUv.y * 22.0 - uTime * 1.6) * 0.028;',
      '  float liquidField = trail + organicEdge * smoothstep(0.04, 0.30, trail);',
      '  // Calibrated against the brush opacity for a 78 CSS-pixel visible rim.',
      '  float revealMask = smoothstep(0.13, 0.23, liquidField);',
      '  vec3 richColor = mix(vec3(luma), colorSample.rgb, 1.15);',
      '  float chroma = max(colorSample.r, max(colorSample.g, colorSample.b)) - min(colorSample.r, min(colorSample.g, colorSample.b));',
      '  float neutralWeight = 1.0 - smoothstep(0.05, 0.22, chroma);',
      '  richColor += vec3(0.03, 0.09, 0.22) * neutralWeight * 0.65;',
      '  float edgeRing = smoothstep(0.18, 0.25, liquidField) * (1.0 - smoothstep(0.25, 0.34, liquidField));',
      '  richColor += vec3(0.23, 0.51, 0.96) * edgeRing * 0.28;',
      '  gl_FragColor = mix(bwSample, vec4(clamp(richColor, 0.0, 1.0), 1.0), revealMask);',
      '}'
    ].join('\n');
  }

  function initialize(texture) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (error) {
      throw new Error('WebGL is unavailable for the interactive portrait: ' + error.message);
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), pixelRatio);
    if (THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
    texture.needsUpdate = true;

    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const image = texture.image;
    const scene = new THREE.Scene();
    const fboScene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1000);
    camera.position.z = 10;

    const fboTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    });
    fboTarget.texture.generateMipmaps = false;
    const brushTexture = createBrushTexture();
    const waveGeometry = new THREE.PlaneGeometry(96, 96);
    const waves = [];
    for (let index = 0; index < MAX_WAVES; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        map: brushTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        opacity: 0
      });
      const mesh = new THREE.Mesh(waveGeometry, material);
      mesh.visible = false;
      fboScene.add(mesh);
      waves.push({ mesh: mesh, material: material });
    }

    const shaderMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uDisplacement: { value: fboTarget.texture },
        uTexture: { value: texture },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uImageRes: { value: new THREE.Vector2(image.naturalWidth || image.width, image.naturalHeight || image.height) },
        uTime: { value: 0 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'void main() {',
        '  vUv = uv;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: createFragmentShader(),
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaderMaterial);
    scene.add(screenMesh);

    let width = 0;
    let height = 0;
    let visible = true;
    let disposed = false;
    let animationFrame = 0;
    let waveIndex = 0;
    let previousPointer = null;
    let resizeObserver = null;
    let visibilityObserver = null;
    const clock = new THREE.Clock();

    function resize() {
      const rect = container.getBoundingClientRect();
      const nextWidth = rect.width;
      const nextHeight = rect.height;
      if (nextWidth < 1 || nextHeight < 1 || (nextWidth === width && nextHeight === height)) return;
      width = nextWidth;
      height = nextHeight;
      renderer.setSize(width, height);
      fboTarget.setSize(Math.max(1, Math.round(width * pixelRatio)), Math.max(1, Math.round(height * pixelRatio)));
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.updateProjectionMatrix();
      screenMesh.geometry.dispose();
      screenMesh.geometry = new THREE.PlaneGeometry(width, height);
      shaderMaterial.uniforms.uResolution.value.set(width, height);
    }

    function spawnWave(x, y) {
      const wave = waves[waveIndex];
      waveIndex = (waveIndex + 1) % MAX_WAVES;
      wave.mesh.position.set(x, y, 0);
      wave.mesh.rotation.z = Math.random() * Math.PI * 2;
      wave.mesh.scale.set(1.0, 1.0, 1);
      wave.material.opacity = 0.55;
      wave.mesh.visible = true;
    }

    function handlePointerMove(event) {
      resize();
      const rect = container.getBoundingClientRect();
      const x = (event.clientX - rect.left) - rect.width / 2;
      const y = -((event.clientY - rect.top) - rect.height / 2);
      if (Math.abs(x) > width * 0.55 || Math.abs(y) > height * 0.55) {
        previousPointer = null;
        return;
      }

      const mouse = new THREE.Vector2(x, y);
      if (!previousPointer) {
        spawnWave(mouse.x, mouse.y);
      } else {
        const distance = mouse.distanceTo(previousPointer);
        if (distance > 3.5) {
          const steps = Math.ceil(distance / 4);
          for (let step = 1; step <= steps; step += 1) {
            const progress = step / steps;
            spawnWave(
              previousPointer.x + (mouse.x - previousPointer.x) * progress,
              previousPointer.y + (mouse.y - previousPointer.y) * progress
            );
          }
        }
      }
      previousPointer = mouse;
    }

    function handlePointerLeave() {
      previousPointer = null;
    }

    function renderFrame() {
      resize();
      waves.forEach(function (wave) {
        if (!wave.mesh.visible) return;
        wave.mesh.rotation.z += 0.015;
        wave.material.opacity *= 0.955;
        wave.mesh.scale.x *= 0.996;
        wave.mesh.scale.y *= 0.996;
        if (wave.material.opacity < 0.005) {
          wave.material.opacity = 0;
          wave.mesh.visible = false;
        }
      });
      shaderMaterial.uniforms.uTime.value = clock.getElapsedTime();
      renderer.setRenderTarget(fboTarget);
      renderer.clear();
      renderer.render(fboScene, camera);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
    }

    function animate() {
      if (disposed) return;
      animationFrame = window.requestAnimationFrame(animate);
      if (visible && !document.hidden) renderFrame();
    }

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    container.addEventListener('pointercancel', handlePointerLeave, { passive: true });
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }
    if ('IntersectionObserver' in window) {
      visibilityObserver = new IntersectionObserver(function (entries) {
        visible = Boolean(entries[0] && entries[0].isIntersecting);
        if (visible) renderFrame();
      }, { threshold: 0.01 });
      visibilityObserver.observe(container);
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && visible) renderFrame();
    });
    canvas.addEventListener('webglcontextlost', function (event) {
      event.preventDefault();
      visible = false;
      container.classList.remove('webgl-ready');
      console.warn('The portrait WebGL context was lost; showing the static portrait.');
    });

    renderFrame();
    container.classList.add('webgl-ready');
    animate();
    window.addEventListener('pagehide', function () {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
      renderer.dispose();
      fboTarget.dispose();
      shaderMaterial.dispose();
      waveGeometry.dispose();
      waves.forEach(function (wave) { wave.material.dispose(); });
      screenMesh.geometry.dispose();
      texture.dispose();
      brushTexture.dispose();
    }, { once: true });
  }

  loadPortraitTexture().then(function (texture) {
    initialize(texture);
  }).catch(function (error) {
    console.warn('The interactive portrait could not initialize; showing the static portrait.', error);
  });
})();
