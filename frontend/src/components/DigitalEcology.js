import React, { useEffect, useRef } from 'react';

// DigitalEcology: lightweight canvas-based particle system with connecting lines
// and a slowly shifting gradient background. Designed to be subtle and performant.

const DigitalEcology = ({ particleCount = 60 }) => {
  const ref = useRef(null);
  const animRef = useRef(null);
  const particlesRef = useRef([]);
  const gradientOffset = useRef(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Image support: try to load a custom leaf image from sessionStorage
    const img = new Image();
    let imgLoaded = false;
    try {
      const dataUrl = sessionStorage.getItem('digital_ecology_image');
      if (dataUrl) {
        img.src = dataUrl;
      } else {
        // try default public SVG asset
        img.src = '/assets/leaf.svg';
      }
    } catch (e) {
      // ignore
    }
    img.onload = () => { imgLoaded = true; };
    img.onerror = () => { imgLoaded = false; };

    // Expose a helper to set the image at runtime from DevTools
    try {
      window.setDigitalEcologyImage = (dataUrl) => {
        try { sessionStorage.setItem('digital_ecology_image', dataUrl); } catch (e) {}
        imgLoaded = false;
        img.src = dataUrl;
      };
    } catch (e) {}

    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;

    const devicePixelRatio = window.devicePixelRatio || 1;
    canvas.width = width * devicePixelRatio;
    canvas.height = height * devicePixelRatio;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(devicePixelRatio, devicePixelRatio);

    // Adjust particle count for small screens
    let count = particleCount;
    if (width < 800) count = Math.max(20, Math.floor(particleCount * 0.5));
    if (width < 480) count = Math.max(12, Math.floor(particleCount * 0.3));

    const particles = [];
    particlesRef.current = particles;

    function rand(min, max) { return Math.random() * (max - min) + min; }

    for (let i = 0; i < count; i++) {
      particles.push({
        x: rand(0, width),
        y: rand(0, height),
        vx: rand(-0.2, 0.2),
        vy: rand(-0.2, 0.2),
        r: rand(0.6, 1.6)
      });
    }

    let lastTime = performance.now();
    let frameCounter = 0;
    let leafDark = false; // whether to render dark leaves (when uploaded PDF has carbon > 0)
    let singleLeafMode = false; // when true, render a single centered light-green leaf

    function extractCarbonValue(raw) {
      if (!raw) return 0;
      let data = raw;
      if (typeof raw === 'string') {
        try { data = JSON.parse(raw); } catch (e) { return 0; }
      }
      if (!data || typeof data !== 'object') return 0;

      // Common keys
      const keys = ['footprint', 'carbon', 'total', 'carbon_footprint', 'co2', 'emissions', 'total_footprint'];
      for (const k of keys) {
        if (k in data) {
          const v = data[k];
          if (typeof v === 'number') return v;
          if (typeof v === 'string' && !isNaN(parseFloat(v))) return parseFloat(v);
          if (typeof v === 'object') {
            // sum numeric child values
            const nums = Object.values(v).filter(n => typeof n === 'number');
            if (nums.length) return nums.reduce((a, b) => a + b, 0);
          }
        }
      }

      // Try nested footprint.total
      if (data.footprint && typeof data.footprint === 'object') {
        if ('total' in data.footprint && typeof data.footprint.total === 'number') return data.footprint.total;
      }

      // Fallback: scan for any numeric value > 0
      const queue = [data];
      while (queue.length) {
        const obj = queue.pop();
        for (const v of Object.values(obj)) {
          if (typeof v === 'number' && v > 0) return v;
          if (typeof v === 'object' && v) queue.push(v);
          if (typeof v === 'string' && !isNaN(parseFloat(v)) && parseFloat(v) > 0) return parseFloat(v);
        }
      }

      return 0;
    }
    function step(now) {
      const dt = Math.min(40, now - lastTime) / 16.6667; // relative to 60fps
      lastTime = now;

      // Slow gradient offset
      gradientOffset.current += 0.0006 * dt;

      // Draw subtle moving gradient background
      const g = ctx.createLinearGradient(0, 0, width, height);
      // offsets slightly shift over time to create motion
      const t = Math.sin(gradientOffset.current) * 0.5 + 0.5;
      g.addColorStop(0, `rgba(${240 - t * 20}, ${255 - t * 10}, ${255 - t * 30}, 0.08)`);
      g.addColorStop(0.5, `rgba(${230 - t * 10}, ${250 - t * 20}, ${240 - t * 10}, 0.04)`);
      g.addColorStop(1, `rgba(${240 - t * 30}, ${255 - t * 20}, ${250 - t * 10}, 0.06)`);

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Update particles
      for (let p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Slight wandering
        p.vx += (Math.random() - 0.5) * 0.02 * dt;
        p.vy += (Math.random() - 0.5) * 0.02 * dt;

        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
        if (p.y < -20) p.y = height + 20;
        if (p.y > height + 20) p.y = -20;
      }

      // Connector lines removed — keeping only leaf particles for a cleaner look

      // Draw particles as tiny points
      // Draw particles as small leaf shapes or a single centered leaf
      frameCounter++;
      // update modes periodically (every ~30 frames) to avoid heavy JSON parsing each frame
      if (frameCounter % 30 === 0) {
        try {
          const raw = sessionStorage.getItem('pdf_carbon_data');
          const carbonVal = extractCarbonValue(raw);
          leafDark = !!(carbonVal && carbonVal > 0);
        } catch (e) {
          leafDark = false;
        }

        // single leaf mode can be toggled via sessionStorage key 'digital_ecology_mode' === 'single_leaf'
        // or the legacy 'single_leaf' === '1'
        try {
          const m = sessionStorage.getItem('digital_ecology_mode');
          const s = sessionStorage.getItem('single_leaf');
          singleLeafMode = (m === 'single_leaf') || (s === '1');
        } catch (e) {
          singleLeafMode = false;
        }
      }

      if (singleLeafMode) {
        // draw a single non-rotating light green leaf image (if provided) or fallback to vector leaf
        const cx = width / 2;
        const cy = height / 2;
        const size = Math.max(48, Math.min(width, height) * 0.14);
        if (img && img.complete && img.naturalWidth && img.naturalHeight) {
          // preserve aspect ratio
          const aspect = img.naturalWidth / img.naturalHeight;
          let w = size * 1.6;
          let h = w / aspect;
          if (h > size * 1.6) { h = size * 1.6; w = h * aspect; }
          ctx.save();
          ctx.globalAlpha = 0.98;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
          ctx.restore();
        } else {
          // fallback vector leaf
          drawLeaf(ctx, cx, cy, 0, size, { x: cx, y: cy }, false, '#c6efd9');
        }
      } else {
        for (let p of particles) {
          // rotation based on small angular velocity (slower)
          p.angle = (p.angle || 0) + (p.vx + p.vy) * 0.006 * dt;
          // gentler flutter scale variation (smaller amplitude)
          const scale = 0.85 + Math.sin((now + (p.x + p.y) * 0.01) * 0.002) * 0.06;
          // increase base size multiplier so leaves are visually larger
          drawLeaf(ctx, p.x, p.y, p.angle, p.r * 3.6 * scale, p, leafDark);
        }
      }

      // schedule next frame
      animRef.current = requestAnimationFrame(step);
    }

    // Pause when tab hidden
    function onVisibility() {
      if (document.hidden) {
        if (animRef.current) cancelAnimationFrame(animRef.current);
        animRef.current = null;
      } else {
        lastTime = performance.now();
        animRef.current = requestAnimationFrame(step);
      }
    }

    function onResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    animRef.current = requestAnimationFrame(step);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [particleCount]);

  return (
    <div className="digital-ecology" aria-hidden>
      <canvas ref={ref} style={{width: '100%', height: '100%', display: 'block'}} />
    </div>
  );
};

// Helper to draw a simple leaf shape with a center vein
function drawLeaf(ctx, x, y, angle, size, particle, dark, forceColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const w = Math.max(8, size); // length of leaf
  const h = Math.max(4, size * 0.45); // half-width

  // choose palette depending on dark flag (driven by uploaded PDF carbon data)
  const lightGreens = ['#0ea55b', '#059669', '#10b981', '#047857'];
  const darkGreens = ['#044d2c', '#0b4f2c', '#063a2a', '#053b2b'];
  let base;
  if (forceColor) {
    base = forceColor;
  } else {
    const greens = dark ? darkGreens : lightGreens;
    base = greens[Math.floor(Math.abs((particle.x + particle.y) % greens.length)) % greens.length] || (dark ? '#044d2c' : '#10b981');
  }
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, 0);
  ctx.bezierCurveTo(-w * 0.1, -h * 0.8, w * 0.3, -h * 0.9, w, 0);
  ctx.bezierCurveTo(w * 0.3, h * 0.9, -w * 0.1, h * 0.8, -w * 0.2, 0);
  ctx.closePath();
  ctx.globalAlpha = 1.0;
  ctx.fill();

  // center vein (slightly darker)
  ctx.strokeStyle = 'rgba(4,120,87,0.55)';
  ctx.lineWidth = Math.max(0.8, size * 0.035);
  ctx.beginPath();
  ctx.moveTo(-w * 0.15, 0);
  ctx.quadraticCurveTo(w * 0.2, 0, w * 0.9, 0);
  ctx.stroke();

  ctx.restore();
}

export default DigitalEcology;
