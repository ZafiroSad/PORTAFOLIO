/* ESTRELLAS 3D ASTRONOMICAS — cielo profundo fotorrealista con polvo galactico
   volumetrico, sprites opticos con halo Airy y temperaturas espectrales reales
   (O/B, A, G, K), proyeccion 3D real (x/z, y/z) al cursor y tinte atmosferico
   sincronizado con el filtro activo (Todos / Arquitectura Beige / Estructuras Azul).
   Disenado con sprites pre-renderizados en offscreen (< 1.5 ms/cuadro). */
(function (g) {
  g.crearFondoEstrellas = function (canvas, op) {
    op = op || {};
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    // 1. Pre-renderizar 4 sprites opticos de estrellas segun temperatura espectral
    const TEMPERATURAS = [
      [255, 255, 255], // A: blanco estelar puro
      [196, 222, 255], // O/B: blanco azulado brillante
      [255, 238, 206], // G: blanco calido solar
      [255, 214, 168]  // K: ambar suave
    ];

    const SPRITE_SZ = 48;
    const sprites = TEMPERATURAS.map(([r, gr, b]) => {
      const c = document.createElement('canvas');
      c.width = c.height = SPRITE_SZ;
      const sctx = c.getContext('2d');
      const mid = SPRITE_SZ / 2;
      const grad = sctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
      grad.addColorStop(0.00, 'rgba(255,255,255,1)');
      grad.addColorStop(0.08, `rgba(${r},${gr},${b},0.94)`);
      grad.addColorStop(0.22, `rgba(${r},${gr},${b},0.34)`);
      grad.addColorStop(0.48, `rgba(${r},${gr},${b},0.075)`);
      grad.addColorStop(1.00, `rgba(${r},${gr},${b},0)`);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, SPRITE_SZ, SPRITE_SZ);
      return c;
    });

    // 2. Campo estelar dual: boveda lejana profusa (360) + volumen 3D cercano (480)
    const N_FONDO = 360;
    const fx = new Float32Array(N_FONDO);
    const fy = new Float32Array(N_FONDO);
    const fr = new Float32Array(N_FONDO);
    const fa = new Float32Array(N_FONDO);
    const ff = new Float32Array(N_FONDO);
    const ft = new Uint8Array(N_FONDO);

    for (let i = 0; i < N_FONDO; i++) {
      const h1 = Math.sin((i + 1) * 12.9898) * 43758.5453;
      const h2 = Math.sin((i + 1) * 78.233 + 1.3) * 43758.5453;
      const h3 = Math.sin((i + 1) * 45.164 + 3.1) * 43758.5453;
      fx[i] = ((h1 - Math.floor(h1)) - 0.5) * 1.36;
      fy[i] = ((h2 - Math.floor(h2)) - 0.5) * 1.36;
      const d = h3 - Math.floor(h3);
      fr[i] = 0.55 + Math.pow(d, 2.2) * 1.35;
      fa[i] = 0.16 + Math.pow(d, 1.4) * 0.42;
      ff[i] = d * Math.PI * 2;
      ft[i] = d < 0.58 ? 0 : (d < 0.78 ? 1 : (d < 0.92 ? 2 : 3));
    }

    const N = 480;
    const sx = new Float32Array(N);
    const sy = new Float32Array(N);
    const sz = new Float32Array(N);
    const mag = new Float32Array(N); // magnitud luminosa natural (muchas tenues, pocas brillantes)
    const fase = new Float32Array(N);
    const freq = new Float32Array(N);
    const tinte = new Uint8Array(N);

    function sembrar(i, zInicial) {
      const h1 = Math.sin((i + 7) * 19.137 + zInicial * 7.13) * 43758.5453;
      const h2 = Math.sin((i + 7) * 91.713 + zInicial * 3.71) * 43758.5453;
      sx[i] = ((h1 - Math.floor(h1)) - 0.5) * 3.35;
      sy[i] = ((h2 - Math.floor(h2)) - 0.5) * 2.55;
      sz[i] = zInicial;
    }

    for (let i = 0; i < N; i++) {
      const h3 = Math.sin((i + 11) * 47.291 + 5.1) * 43758.5453;
      const h4 = Math.sin((i + 11) * 63.841 + 1.9) * 43758.5453;
      const fz = h3 - Math.floor(h3);
      const ft = h4 - Math.floor(h4);
      sembrar(i, 0.16 + Math.pow(fz, 1.08) * 1.68);
      // Distribucion logaritmica realista: solo un porcentaje pequeno tiene halo Airy amplio
      mag[i] = 0.52 + Math.pow(ft, 2.7) * 2.35;
      fase[i] = ft * Math.PI * 2;
      freq[i] = 0.35 + fz * 1.15; // centelleo sutil atmosferico, sin parpadeo robotico
      tinte[i] = ft < 0.55 ? 0 : (ft < 0.78 ? 1 : (ft < 0.92 ? 2 : 3));
    }

    // 3. Textura de polvo galactico / Via Lactea organica en canvas offscreen (sin cuadros pixelados)
    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 720;
    dustCanvas.height = 450;
    const dctx = dustCanvas.getContext('2d');
    if (dctx) {
      dctx.clearRect(0, 0, 720, 450);
      for (let i = 0; i < 42; i++) {
        const s1 = Math.sin(i * 14.37 + 0.4) * 43758.5453;
        const s2 = Math.sin(i * 39.81 + 2.1) * 43758.5453;
        const p = s1 - Math.floor(s1);
        const q = s2 - Math.floor(s2);
        const gx = 50 + p * 620;
        const gy = 380 - p * 300 + (q - 0.5) * 115;
        const rad = 75 + q * 125;
        const gr = dctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
        const a = 0.016 + q * 0.020;
        gr.addColorStop(0, `rgba(216, 228, 248, ${a.toFixed(3)})`);
        gr.addColorStop(0.55, `rgba(145, 170, 212, ${(a * 0.42).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = gr;
        dctx.fillRect(0, 0, 720, 450);
      }
    }

    let w = 2, h = 2, dpr = 1;
    function tam() {
      dpr = Math.min(devicePixelRatio || 1, 1.35);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const nw = Math.max(2, Math.round(cw * dpr));
      const nh = Math.max(2, Math.round(ch * dpr));
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = w = nw;
        canvas.height = h = nh;
      }
    }

    // Color atmosferico segun filtro activo (interpolado suavemente en tiempo real)
    const FILTROS_RGB = {
      todos:        [108, 138, 198],
      arquitectura: [220, 195, 161], // Beige calido arquitectonico
      estructural:  [56,  189, 248]  // Azul estructural NSR-10
    };
    let filtroActual = (document.documentElement.dataset && document.documentElement.dataset.filtro) || 'todos';
    let nebR = 108, nebG = 138, nebB = 198;
    const targetInit = FILTROS_RGB[filtroActual] || FILTROS_RGB.todos;
    nebR = targetInit[0]; nebG = targetInit[1]; nebB = targetInit[2];

    const onFiltro = (e) => {
      filtroActual = (e && e.detail && e.detail.filtro) || (document.documentElement.dataset.filtro) || 'todos';
    };
    window.addEventListener('filtroCambiado', onFiltro);

    let targetMX = 0.5, targetMY = 0.5, curMX = 0.5, curMY = 0.5;
    let punteroActivo = false;
    let targetScroll = window.scrollY || 0, curScroll = targetScroll;
    let ultimoT = -1;

    const onMove = (e) => {
      targetMX = e.clientX / (window.innerWidth || 1);
      targetMY = e.clientY / (window.innerHeight || 1);
      punteroActivo = true;
    };
    const onScroll = () => { targetScroll = window.scrollY || 0; };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    function pintar(t, intensidad) {
      const inten = intensidad == null ? 1 : intensidad;
      const dt = ultimoT < 0 ? 0.024 : Math.min(0.06, Math.max(0.004, t - ultimoT));
      ultimoT = t;

      // Suavizado inercial de camara, scroll y color ambiental
      curMX += (targetMX - curMX) * 0.055;
      curMY += (targetMY - curMY) * 0.055;
      const prevScroll = curScroll;
      curScroll += (targetScroll - curScroll) * 0.09;
      const dScroll = curScroll - prevScroll;

      const tgtCol = FILTROS_RGB[filtroActual] || FILTROS_RGB.todos;
      nebR += (tgtCol[0] - nebR) * 0.06;
      nebG += (tgtCol[1] - nebG) * 0.06;
      nebB += (tgtCol[2] - nebB) * 0.06;
      const nr = Math.round(nebR), ng = Math.round(nebG), nb = Math.round(nebB);

      const cx = w * 0.5;
      const cy = h * 0.48;

      // Cielo profundo fotografico (negro calido/frio muy sutil hacia el horizonte)
      const cielo = ctx.createLinearGradient(0, 0, 0, h);
      cielo.addColorStop(0, '#020306');
      cielo.addColorStop(0.65, '#04050a');
      cielo.addColorStop(1, `rgba(${Math.round(nr*0.09)},${Math.round(ng*0.09)},${Math.round(nb*0.12)},1)`);
      ctx.fillStyle = cielo;
      ctx.fillRect(0, 0, w, h);

      const yaw = (curMX - 0.5) * 0.34 + Math.sin(t * 0.065) * 0.032;
      const pitch = (curMY - 0.5) * 0.24 + Math.cos(t * 0.055) * 0.024;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      // Banda de la Via Lactea con ligero paralaje profundo
      ctx.save();
      ctx.globalAlpha = Math.min(0.9, 0.72 * inten);
      const dOffX = -yaw * w * 0.14;
      const dOffY = -pitch * h * 0.14 - (curScroll * 0.018 % (h * 0.2));
      ctx.drawImage(dustCanvas, dOffX - w * 0.08, dOffY - h * 0.08, w * 1.16, h * 1.16);
      ctx.restore();

      // Atmosfera nebular reactiva al filtro activo (beige arquitectonico o azul estructural)
      const ax = cx - sinY * w * 0.26;
      const ay = cy - sinP * h * 0.24;
      const neb = ctx.createRadialGradient(ax, ay, 0, ax, ay, Math.max(w, h) * 0.76);
      neb.addColorStop(0.0, `rgba(${nr},${ng},${nb},${(0.145 * inten).toFixed(3)})`);
      neb.addColorStop(0.42, `rgba(${nr},${ng},${nb},${(0.055 * inten).toFixed(3)})`);
      neb.addColorStop(1.0, 'rgba(2,3,6,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      // Halo sutil interactivo del puntero en el tono del filtro
      const mxPx = curMX * w, myPx = curMY * h;
      if (punteroActivo) {
        const halo = ctx.createRadialGradient(mxPx, myPx, 0, mxPx, myPx, 220 * dpr);
        halo.addColorStop(0, `rgba(${nr},${ng},${nb},${(0.075 * inten).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);
      }

      // 4. Boveda celeste profunda (estrellas muy distantes, casi fijas, dan profundidad infinita)
      const rotBgX = -yaw * w * 0.12;
      const rotBgY = -pitch * h * 0.12;
      for (let i = 0; i < N_FONDO; i++) {
        const px = cx + fx[i] * w + rotBgX;
        const py = cy + fy[i] * h + rotBgY - (curScroll * 0.025 % h);
        const wrapY = ((py % h) + h) % h;
        const scint = 0.78 + 0.22 * Math.sin(t * 0.9 + ff[i]);
        const alpha = fa[i] * scint * Math.min(1.15, inten);
        if (alpha < 0.04) continue;
        ctx.globalAlpha = Math.min(1, alpha);
        const sSz = fr[i] * dpr * 4.5;
        ctx.drawImage(sprites[ft[i]], px - sSz * 0.5, wrapY - sSz * 0.5, sSz, sSz);
      }

      // 5. Campo 3D con perspectiva real y deriva en profundidad Z
      const fov = Math.min(w, h) * 0.85;
      const radioInteraccion2 = (145 * dpr) * (145 * dpr);
      const dzBase = dt * 0.036 + dScroll * 0.00048;

      for (let i = 0; i < N; i++) {
        sz[i] -= dzBase;
        if (sz[i] < 0.16) sembrar(i, 1.83);
        else if (sz[i] > 1.85) sembrar(i, 0.18);

        const x0 = sx[i];
        const y0 = sy[i];
        const z0 = sz[i] - 0.92;

        const rx = x0 * cosY - z0 * sinY;
        const rz1 = x0 * sinY + z0 * cosY;
        const ry = y0 * cosP - rz1 * sinP;
        const rz = y0 * sinP + rz1 * cosP + 0.92;
        if (rz <= 0.1) continue;

        const scale = fov / rz;
        const px = cx + rx * scale;
        const py = cy + ry * scale;
        if (px < -32 || px > w + 32 || py < -32 || py > h + 32) continue;

        const cercaNorm = Math.max(0, Math.min(1, 1 - (rz - 0.16) / 1.68));
        // Centelleo atmosferico sutil (74%..100%) para apariencia astronomica real
        const centelleo = 0.74 + 0.26 * (0.5 + 0.5 * Math.sin(t * freq[i] + fase[i]));

        let boost = 1;
        let bajoCursor = false;
        if (punteroActivo && cercaNorm > 0.2) {
          const dx = px - mxPx;
          const dy = py - myPx;
          const d2 = dx * dx + dy * dy;
          if (d2 < radioInteraccion2) {
            const k = 1 - d2 / radioInteraccion2;
            boost = 1 + k * 0.55;
            bajoCursor = k > 0.45;
          }
        }

        const fadeLejos = Math.min(1, (1.84 - rz) * 2.4);
        const alpha = Math.min(1, (0.28 + Math.pow(cercaNorm, 1.1) * 0.72) * fadeLejos * centelleo * boost * Math.min(1.18, inten));
        if (alpha < 0.03) continue;

        const sprSize = (2.6 + Math.pow(cercaNorm, 1.45) * 14.5) * mag[i] * dpr * (bajoCursor ? 1.18 : 1);

        // Micro-estela sutil solo cuando el usuario desplaza la pagina rapido
        if (Math.abs(dScroll) > 6 && cercaNorm > 0.45) {
          const lag = Math.min(0.14, Math.abs(dScroll) * 0.0018);
          const ox = cx + rx * (fov / (rz + lag));
          const oy = cy + ry * (fov / (rz + lag));
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = `rgb(${nr},${ng},${nb})`;
          ctx.lineWidth = Math.max(0.6, sprSize * 0.09);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(px, py);
          ctx.stroke();
        }

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[tinte[i]], px - sprSize * 0.5, py - sprSize * 0.5, sprSize, sprSize);

        // Picos de difraccion delicados SOLO en estrellas de primera magnitud
        if ((mag[i] > 1.95 && cercaNorm > 0.58) || (bajoCursor && mag[i] > 1.3)) {
          const cruz = sprSize * 0.92;
          ctx.globalAlpha = alpha * 0.34;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.75 * dpr;
          ctx.beginPath();
          ctx.moveTo(px - cruz, py); ctx.lineTo(px + cruz, py);
          ctx.moveTo(px, py - cruz); ctx.lineTo(px, py + cruz);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;

      // 6. Meteoro aislado natural cada ~7.4 segundos (suave, fino y fugaz)
      const ciclo = t % 7.4;
      if (ciclo < 0.72) {
        const p = ciclo / 0.72;
        const idxCiclo = Math.floor(t / 7.4);
        const startX = (idxCiclo % 2 === 0 ? 0.18 : 0.78) + p * (idxCiclo % 2 === 0 ? 0.32 : -0.30);
        const startY = 0.12 + (idxCiclo % 3) * 0.10 + p * 0.18;
        const sxp = startX * w, syp = startY * h;
        const tailX = (idxCiclo % 2 === 0 ? -90 : 90) * dpr;
        const tailY = -50 * dpr;
        const fade = Math.sin(p * Math.PI);
        const lg = ctx.createLinearGradient(sxp, syp, sxp + tailX, syp + tailY);
        lg.addColorStop(0, `rgba(244,248,255,${(0.72 * fade * inten).toFixed(3)})`);
        lg.addColorStop(0.4, `rgba(${nr},${ng},${nb},${(0.32 * fade * inten).toFixed(3)})`);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.25 * dpr;
        ctx.beginPath();
        ctx.moveTo(sxp, syp);
        ctx.lineTo(sxp + tailX, syp + tailY);
        ctx.stroke();
      }
    }

    function borrar() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('filtroCambiado', onFiltro);
      ctx.clearRect(0, 0, w, h);
    }

    tam();
    return {
      pintar,
      tam,
      borrar,
      set claro(_) {},
      set filtro(v) { filtroActual = v || 'todos'; }
    };
  };
})(window);
