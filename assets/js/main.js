/* ===================================================
   PORTFOLIO — Andrea Speziari
   File: main.js — design "Circuito stampato"
=================================================== */
(() => {
  const board = document.getElementById('home'), svg = board.querySelector('.traces'), mcu = document.getElementById('mcu');
  const chips = [...board.querySelectorAll('.chip')], pages = [...document.querySelectorAll('.page')];
  const links = [...document.querySelectorAll('.dock a[href^="#"]')], dock = document.querySelector('.dock');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let routes = [], current = null, inside = false;

  /* posizione nel layout (ignora le trasformazioni del passaggio del mouse) */
  const box = el => { let x = 0, y = 0, n = el; while (n && n !== board) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { l: x, t: y, w: el.offsetWidth, h: el.offsetHeight, r: x + el.offsetWidth, b: y + el.offsetHeight }; };
  const d = pts => 'M' + pts.map(p => p.join(' ')).join('L');
  /* orizzontale, verticale, orizzontale con angoli a 45 gradi, come in un vero sbroglio */
  const zig = (x0, y0, xv, x1, y1) => {
    const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0), c = Math.min(14, Math.abs(y1 - y0) / 2, Math.abs(xv - x0), Math.abs(x1 - xv));
    return sy === 0 ? [[x0, y0], [x1, y1]] : [[x0, y0], [xv - sx * c, y0], [xv, y0 + sy * c], [xv, y1 - sy * c], [xv + sx * c, y1], [x1, y1]];
  };

  function draw() {
    const u = box(mcu), phone = innerWidth <= 760;
    routes = chips.map((chip, i) => {
      const k = box(chip), left = i % 2 === 0, top = i < 2, lines = [];
      if (!phone) {
        const x0 = left ? k.r + 13 : k.l - 13, x1 = left ? u.l - 14 : u.r + 14;
        const cy = k.t + k.h / 2, ty = u.t + u.h * (top ? .28 : .72);
        const sx = left ? 1 : -1, sy = Math.sign(ty - cy) || 1;
        for (let n = -1; n <= 1; n++) {
          const xv = (x0 + x1) / 2 - n * 11 * sx * sy;
          lines.push(zig(x0, cy + n * 18, xv, x1, ty + n * 14));
        }
      } else if (top) {
        const cx = k.l + k.w / 2;
        for (let n = -1; n <= 1; n++) lines.push([[cx + n * 14, k.t], [cx + n * 14, u.b + 12]]);
      } else {
        const mid = board.clientWidth / 2, x = mid + (left ? -5 : 5), end = left ? k.r + 8 : k.l - 8;
        const y = k.t + k.h / 2, s = left ? -1 : 1;
        lines.push([[x, u.b + 12], [x, y - 9], [x + s * 5, y], [end, y]]);
      }
      return lines;
    });
    let out = routes.flat().map(p => `<path d="${d(p)}"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="3"/>`).join('');
    /* bus di ritorno verso il connettore J1, solo su schermo grande */
    if (!phone) for (let n = -3; n <= 3; n++) {
      const x = u.l + u.w / 2 + n * 14, y = board.clientHeight + 20;
      out += `<path d="M${x} ${u.b + 14}L${x} ${y}"/>`;
    }
    svg.innerHTML = out;
  }

  /* il segnale: parte dal chip centrale e corre una volta fino al chip */
  chips.forEach((chip, i) => {
    let segs = [];
    const off = () => { segs.forEach(s => s.remove()); segs = []; };
    const on = () => {
      off(); if (calm.matches || !routes[i]) return;
      routes[i].forEach(line => {
        const pts = [...line].reverse(); let t = 0;
        for (let j = 1; j < pts.length; j++) {
          const [ax, ay] = pts[j - 1], [bx, by] = pts[j], len = Math.hypot(bx - ax, by - ay);
          if (!len) continue;
          const el = document.createElement('i'), base = `translate(${ax}px,${ay}px) rotate(${Math.atan2(by - ay, bx - ax)}rad)`;
          el.className = 'sig'; el.style.width = len + 'px'; board.append(el); segs.push(el);
          const dur = len * 1.5;
          el.animate([{ transform: base + ' scaleX(0)' }, { transform: base + ' scaleX(1)' }], { duration: dur, delay: t, fill: 'both' });
          t += dur;
        }
      });
    };
    chip.addEventListener('pointerenter', on); chip.addEventListener('focus', on);
    chip.addEventListener('pointerleave', off); chip.addEventListener('blur', off);
  });

  /* navigazione: l'indirizzo decide quale pagina è aperta */
  function show(first) {
    const page = pages.find(p => '#' + p.id === location.hash) || null;
    if (page === current) return;
    const prev = current; current = page;
    pages.forEach(p => p.classList.toggle('on', p === page));
    links.forEach(a => page && a.hash === '#' + page.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    board.inert = !!page;
    scrollTo(0, 0);
    if (!page) { if (prev && !first) restoreFocus(chips[pages.indexOf(prev)]); return; }
    page.querySelector('.inner').scrollTop = 0;
    if (!first) page.querySelector('h2').focus({ preventScroll: true });
    if (first || calm.matches) return;
    const shell = page.querySelector('.shell'), from = chips[pages.indexOf(page)].getBoundingClientRect(), to = shell.getBoundingClientRect();
    shell.animate([
      { transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})` },
      { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.9,.2,1)' });
    page.querySelector('.inner').animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: 520 });
  }
  const close = () => {
    if (inside) { history.back(); return; }
    history.replaceState(null, '', location.pathname + location.search); show();
  };
  addEventListener('hashchange', () => show());
  addEventListener('popstate', () => show());
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    if (a.hash === '#home') { e.preventDefault(); inside = false; history.pushState(null, '', location.pathname + location.search); show(); return; }
    if (!current) inside = true;
    else { e.preventDefault(); history.replaceState(null, '', a.hash); show(); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && current) close(); });

  new ResizeObserver(draw).observe(board);
  document.fonts.ready.then(draw);
  show(true);
})();
/* Barra: ogni tasto si alza in proporzione alla distanza dal cursore,
   e raggiunge il valore con un piccolo ritardo morbido (niente scatti). */
/* Ricorda se si sta usando dito/mouse o tastiera: il riquadro di selezione
   sul chip appena chiuso serve solo a chi naviga da tastiera. */
let usingPointer = false;
addEventListener('pointerdown', () => { usingPointer = true; }, true);
addEventListener('keydown', () => { usingPointer = false; }, true);
function restoreFocus(chip) {
  if (!usingPointer) chip.focus({ preventScroll: true });
  else if (document.activeElement) document.activeElement.blur();
}

(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dock = document.querySelector('.dock');
  const items = [...dock.querySelectorAll('a')];
  const pads = items.map((a) => a.querySelector('.pad'));
  const RADIUS = 170;            // fin dove si sente il cursore, in pixel
  const k = items.map(() => 0);
  let mouseX = null, centers = [], frame = 0, last = 0;

  function target(i) {
    if (mouseX === null) return items[i].matches(':focus-visible') ? 1 : 0;
    const d = Math.min(Math.abs(mouseX - centers[i]) / RADIUS, 1);
    return (1 + Math.cos(Math.PI * d)) / 2;
  }
  function tick(now) {
    const ease = 1 - Math.exp(-Math.min(now - last, 40) / 75);
    last = now;
    let moving = false;
    k.forEach((value, i) => {
      const goal = target(i);
      k[i] = Math.abs(goal - value) < 0.002 ? goal : value + (goal - value) * ease;
      if (k[i] !== goal) moving = true;
      pads[i].style.setProperty('--k', k[i].toFixed(4));
    });
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  dock.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (mouseX === null) centers = items.map((a) => { const r = a.getBoundingClientRect(); return r.left + r.width / 2; });
    mouseX = e.clientX;
    wake();
  }, { passive: true });
  dock.addEventListener('pointerleave', () => { mouseX = null; wake(); });
  dock.addEventListener('focusin', wake);
  dock.addEventListener('focusout', wake);
})();
