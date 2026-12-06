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
      [255, 255, 255], // blanco puro
      [226, 230, 238], // gris frio muy tenue
      [244, 240, 232], // blanco calido apenas perceptible
      [232, 222, 208]  // gris arena tenue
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

    // 3. Via Lactea en escala de grises: banda diagonal con nucleo luminoso, nubes de
    //    polvo oscuro que la cortan y miles de estrellas minusculas concentradas en ella.
    const DW = 1024, DH = 640;
    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = DW;
    dustCanvas.height = DH;
    const dctx = dustCanvas.getContext('2d');
    const rnd = (n, k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    if (dctx) {
      dctx.clearRect(0, 0, DW, DH);
      // eje de la banda: de abajo-izquierda a arriba-derecha
      const bx = (u) => DW * (-0.05 + 1.1 * u);
      const by = (u) => DH * (0.86 - 0.70 * u) + Math.sin(u * 7.3) * DH * 0.035;
      // 3a. resplandor difuso (muchas manchas grises grandes y suaves)
      for (let i = 0; i < 70; i++) {
        const u = rnd(i, 1);
        const off = (rnd(i, 2) - 0.5) * 0.5 * (rnd(i, 3) + 0.4) * DH * 0.42;
        const x = bx(u) - off * 0.55, y = by(u) + off;
        const r = DH * (0.12 + rnd(i, 4) * 0.20);
        const nucleo = Math.exp(-Math.pow((u - 0.52) / 0.24, 2)); // mas brillo hacia el centro
        const a = (0.012 + rnd(i, 5) * 0.020) * (0.45 + nucleo * 1.25);
        const g = dctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(214,214,212,' + a.toFixed(4) + ')');
        g.addColorStop(0.55, 'rgba(160,160,158,' + (a * 0.38).toFixed(4) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // 3b. nubes de polvo oscuro que abren grietas en la banda
      dctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 46; i++) {
        const u = 0.08 + rnd(i, 11) * 0.84;
        const off = (rnd(i, 12) - 0.5) * DH * 0.16;
        const x = bx(u) - off * 0.55, y = by(u) + off;
        const rx = DH * (0.018 + rnd(i, 13) * 0.045), ry = rx * (0.3 + rnd(i, 14) * 0.45);
        const ang = -0.66 + (rnd(i, 15) - 0.5) * 0.7;
        dctx.save();
        dctx.translate(x, y); dctx.rotate(ang); dctx.scale(1, ry / rx);
        const g = dctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, 'rgba(0,0,0,' + (0.16 + rnd(i, 16) * 0.26).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.fillRect(-rx, -rx, rx * 2, rx * 2);
        dctx.restore();
      }
      dctx.globalCompositeOperation = 'source-over';
      // 3c. polvo de estrellas diminutas dentro de la banda
      for (let i = 0; i < 2600; i++) {
        const u = rnd(i, 21);
        const gauss = (rnd(i, 22) + rnd(i, 23) + rnd(i, 24) - 1.5) * 0.9; // campana
        const off = gauss * DH * 0.2;
        const x = bx(u) - off * 0.55, y = by(u) + off;
        const nucleo = Math.exp(-Math.pow((u - 0.52) / 0.3, 2));
        const a = (0.10 + rnd(i, 25) * 0.46) * (0.45 + nucleo * 0.75);
        const tono = 190 + Math.floor(rnd(i, 26) * 65);
        dctx.fillStyle = 'rgba(' + tono + ',' + tono + ',' + (tono - 4) + ',' + a.toFixed(3) + ')';
        const sz = rnd(i, 27) > 0.93 ? 1.6 : 0.9;
        dctx.fillRect(x, y, sz, sz);
      }
    }

    let w = 2, h = 2, dpr = 1;
    let movil = false; // pantallas angostas: estrellas mas pequenas y sin cruces grandes
    function tam() {
      dpr = Math.min(devicePixelRatio || 1, 1.35);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const nw = Math.max(2, Math.round(cw * dpr));
      const nh = Math.max(2, Math.round(ch * dpr));
      movil = cw < 700;
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = w = nw;
        canvas.height = h = nh;
      }
    }

    // Tinte segun filtro: apenas perceptible. La base siempre es gris neutro.
    const FILTROS_RGB = {
      todos:        [150, 150, 150],
      arquitectura: [168, 156, 140], // gris con un rastro calido
      estructural:  [140, 150, 162]  // gris con un rastro frio
    };
    let filtroActual = (document.documentElement.dataset && document.documentElement.dataset.filtro) || 'todos';
    const targetInit = FILTROS_RGB[filtroActual] || FILTROS_RGB.todos;
    let nebR = targetInit[0], nebG = targetInit[1], nebB = targetInit[2];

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
      cielo.addColorStop(0, '#000000');
      cielo.addColorStop(0.6, '#030303');
      cielo.addColorStop(1, `rgb(${Math.round(nr*0.035)},${Math.round(ng*0.035)},${Math.round(nb*0.035)})`);
      ctx.fillStyle = cielo;
      ctx.fillRect(0, 0, w, h);

      const yaw = (curMX - 0.5) * 0.34 + Math.sin(t * 0.065) * 0.032;
      const pitch = (curMY - 0.5) * 0.24 + Math.cos(t * 0.055) * 0.024;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      // Banda de la Via Lactea con ligero paralaje profundo
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.95 * inten);
      const dOffX = -yaw * w * 0.14;
      const dOffY = -pitch * h * 0.14 - (curScroll * 0.018 % (h * 0.2));
      ctx.drawImage(dustCanvas, dOffX - w * 0.08, dOffY - h * 0.08, w * 1.16, h * 1.16);
      ctx.restore();

      // Atmosfera nebular reactiva al filtro activo (beige arquitectonico o azul estructural)
      const ax = cx - sinY * w * 0.26;
      const ay = cy - sinP * h * 0.24;
      const neb = ctx.createRadialGradient(ax, ay, 0, ax, ay, Math.max(w, h) * 0.76);
      neb.addColorStop(0.0, `rgba(${nr},${ng},${nb},${(0.05 * inten).toFixed(3)})`);
      neb.addColorStop(0.42, `rgba(${nr},${ng},${nb},${(0.02 * inten).toFixed(3)})`);
      neb.addColorStop(1.0, 'rgba(2,3,6,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      // Halo sutil interactivo del puntero en el tono del filtro
      const mxPx = curMX * w, myPx = curMY * h;
      if (punteroActivo) {
        const halo = ctx.createRadialGradient(mxPx, myPx, 0, mxPx, myPx, 220 * dpr);
        halo.addColorStop(0, `rgba(${nr},${ng},${nb},${(0.03 * inten).toFixed(3)})`);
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

      const NN = movil ? 300 : N;
      for (let i = 0; i < NN; i++) {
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

        const sprSize = (2.6 + Math.pow(cercaNorm, 1.45) * 14.5) * mag[i] * dpr * (bajoCursor ? 1.18 : 1) * (movil ? 0.6 : 1);

        // Micro-estela sutil solo cuando el usuario desplaza la pagina rapido
        if (Math.abs(dScroll) > 6 && cercaNorm > 0.45) {
          const lag = Math.min(0.14, Math.abs(dScroll) * 0.0018);
          const ox = cx + rx * (fov / (rz + lag));
          const oy = cy + ry * (fov / (rz + lag));
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = 'rgb(210,210,210)';
          ctx.lineWidth = Math.max(0.6, sprSize * 0.09);
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(px, py);
          ctx.stroke();
        }

        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[tinte[i]], px - sprSize * 0.5, py - sprSize * 0.5, sprSize, sprSize);

        // Picos de difraccion delicados SOLO en estrellas de primera magnitud
        if (!movil && ((mag[i] > 1.95 && cercaNorm > 0.58) || (bajoCursor && mag[i] > 1.3))) {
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
        lg.addColorStop(0.4, `rgba(200,200,200,${(0.30 * fade * inten).toFixed(3)})`);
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
