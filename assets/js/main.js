/* ===================================================
   PORTFOLIO — Andrea Speziari
   File: main.js
   Design "Strati a cassetti": quattro lastre impilate che
   scorrono fuori e diventano la pagina.
=================================================== */

(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  const home = document.getElementById('home');
  const stack = document.getElementById('stack');
  const tilt = document.getElementById('tilt');
  const slabs = [...stack.querySelectorAll('.slab')];
  const links = [...document.querySelectorAll('.legend a')];
  const panels = [...document.querySelectorAll('.panel')];
  const dock = document.querySelector('.dock');
  const dockItems = [...dock.querySelectorAll('button, a')];
  const dockButtons = [...dock.querySelectorAll('button')];

  // Posizione della pila a riposo (deve coincidere con .stack nel CSS)
  const ISO = 'translate(0px,0px) scale(1) rotateX(56deg) rotateZ(-36deg)';
  const EASE = 'cubic-bezier(.7,0,.2,1)';
  const EASE_OUT = 'cubic-bezier(.2,.85,.25,1)';

  // Altezza di ogni cassetto nella pila: il primo è in cima
  const depth = (i) => (3 - i) * (window.innerWidth <= 760 ? 50 : 96);
  const setDepth = () => slabs.forEach((s, i) => s.style.setProperty('--z', depth(i) + 'px'));

  let open = -1;     // sezione mostrata (-1 = home)
  let wanted = -1;   // sezione richiesta dall'utente
  let busy = false;  // true mentre un'animazione è in corso
  let targets = {};  // misure di arrivo già calcolate

  panels.forEach((p) => { p.hidden = true; });
  setDepth();
  window.addEventListener('resize', () => { setDepth(); targets = {}; });


  /* ===== NAVIGAZIONE =====
     Ogni clic aggiorna solo "wanted"; sync() porta la pagina fin lì,
     un passaggio alla volta. Così nessun clic va perso. */

  const indexFromHash = () => panels.findIndex((p) => p.id === location.hash.slice(1));

  async function sync() {
    if (busy) return;
    busy = true;
    try {
      while (wanted !== open) {
        if (open < 0) await openPanel(wanted);
        else if (wanted < 0) await closePanel();
        else await swapPanel(wanted);
      }
    } finally {
      busy = false;
    }
  }

  function goTo(i) {
    if (i === wanted) return;
    const url = '#' + panels[i].id;
    // Dalla home si aggiunge un passo alla cronologia, così "Indietro" richiude
    if (wanted < 0) history.pushState({ fromHome: true }, '', url);
    else history.replaceState(history.state, '', url);
    wanted = i;
    sync();
  }

  function goHome() {
    if (wanted < 0) return;
    if (history.state && history.state.fromHome) {
      history.back(); // ci pensa "popstate"
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      wanted = -1;
      sync();
    }
  }

  window.addEventListener('popstate', () => { wanted = indexFromHash(); sync(); });


  /* ===== APERTURA, CHIUSURA, CAMBIO PAGINA ===== */

  function markDock(i) {
    dockButtons.forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
  }

  function highlight(i) {
    slabs.forEach((s, j) => {
      s.classList.toggle('hot', j === i);
      // I cassetti sopra quello estratto si alzano, per scoprirne l'anteprima
      s.classList.toggle('up', i > 0 && j < i);
    });
    links.forEach((a, j) => a.classList.toggle('hot', j === i));
    stack.classList.toggle('dim', i >= 0);
  }

  // Dove deve arrivare la pila per diventare la pagina i
  function measure(i) {
    if (targets[i]) return targets[i];
    const p = panels[i];
    const wasHidden = p.hidden;
    p.hidden = false;
    p.style.visibility = 'hidden';
    const title = p.querySelector('.ph h2').getBoundingClientRect();
    const box = p.querySelector('.pin').getBoundingClientRect();
    p.hidden = wasHidden;
    p.style.visibility = '';

    const w = stack.offsetWidth;
    const h = stack.offsetHeight;
    const k = Math.min(box.width / w, (window.innerHeight * 0.62) / h);
    const before = stack.style.transform;
    stack.style.transform = ISO;
    const now = stack.getBoundingClientRect();
    stack.style.transform = before;

    const x = box.left + (w * k) / 2 - (now.left + now.width / 2);
    const y = title.top + (h * k) / 2 - (now.top + now.height / 2);
    targets[i] = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(4)}) rotateX(0deg) rotateZ(0deg)`;
    return targets[i];
  }

  function showPanel(i) {
    const p = panels[i];
    p.hidden = false;
    p.scrollTop = 0;
    requestAnimationFrame(() => p.classList.add('in'));
    p.querySelector('h2').focus({ preventScroll: true });
  }

  function hidePanel(i) {
    const p = panels[i];
    p.getAnimations().forEach((a) => a.cancel());
    p.hidden = true;
    p.classList.remove('in');
  }

  async function openPanel(i) {
    const to = reduceMotion ? null : measure(i);
    highlight(-1);
    open = i;
    markDock(i);

    if (!reduceMotion) {
      const slab = slabs[i];
      tilt.style.transition = 'transform .5s ' + EASE_OUT;
      tilt.style.transform = 'none';

      // 1. il cassetto scorre fuori del tutto
      await slab.animate([
        { transform: getComputedStyle(slab).transform },
        { transform: `translateZ(${depth(i) + 30}px) translateY(${slab.offsetHeight * 0.95}px)` }
      ], { duration: 420, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).finished;

      // 2. la pila si raddrizza e gli altri cassetti spariscono
      const from = getComputedStyle(slab).transform;
      slabs.forEach((s, j) => {
        if (j === i) {
          s.animate([{ transform: from }, { transform: 'translateZ(0px)' }],
            { duration: 900, easing: EASE, fill: 'forwards' });
        } else {
          s.animate([
            { transform: getComputedStyle(s).transform, opacity: 1 },
            { transform: `translateZ(${depth(j) - 200}px)`, opacity: 0 }
          ], { duration: 600, delay: Math.abs(j - i) * 40, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
        }
      });
      await stack.animate([{ transform: ISO }, { transform: to }],
        { duration: 900, easing: EASE, fill: 'forwards' }).finished;
      slab.querySelector('.face').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });
      panels[i].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    }

    showPanel(i);
    home.style.visibility = 'hidden';
  }

  async function closePanel() {
    const i = open;
    open = -1;
    markDock(-1);
    home.style.visibility = '';

    if (!reduceMotion) {
      await panels[i].animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished;
    }
    hidePanel(i);

    if (!reduceMotion) {
      // Si azzerano TUTTE le animazioni: dopo un cambio pagina la faccia
      // trasparente può essere quella di un altro cassetto
      stack.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      const running = [stack.animate([{ transform: measure(i) }, { transform: ISO }], { duration: 850, easing: EASE })];
      slabs.forEach((s, j) => {
        const rest = `translateZ(${depth(j)}px)`;
        if (j === i) {
          s.animate([{ transform: 'translateZ(0px)' }, { transform: rest }], { duration: 850, easing: EASE });
        } else {
          s.animate([{ transform: `translateZ(${depth(j) - 200}px)`, opacity: 0 }, { transform: rest, opacity: 1 }],
            { duration: 700, delay: 200 + Math.abs(j - i) * 50, easing: EASE_OUT, fill: 'backwards' });
        }
      });
      await running[0].finished;
    }

    links[i].focus({ preventScroll: true });
  }

  async function swapPanel(i) {
    const from = open;
    const dir = i > from ? 1 : -1;
    open = i;
    markDock(i);

    if (!reduceMotion) {
      await panels[from].animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-dir * 24}px) scale(.98)` }],
        { duration: 220, easing: 'cubic-bezier(.5,0,.75,0)' }).finished;
    }
    hidePanel(from);
    showPanel(i);
    if (!reduceMotion) {
      panels[i].animate(
        [{ opacity: 0, transform: `translateY(${dir * 28}px)` }, { opacity: 1, transform: 'none' }],
        { duration: 420, easing: EASE_OUT });
    }
  }


  /* ===== COMANDI ===== */

  [...slabs, ...links].forEach((el) => {
    const i = Number(el.dataset.i);
    el.addEventListener('pointerenter', () => { highlight(i); if (!reduceMotion && !busy) measure(i); });
    el.addEventListener('pointerleave', () => highlight(-1));
    el.addEventListener('focus', () => highlight(i));
    el.addEventListener('blur', () => highlight(-1));
    el.addEventListener('click', (e) => { e.preventDefault(); goTo(i); });
  });

  dockButtons.forEach((b) => b.addEventListener('click', () => goTo(Number(b.dataset.i))));

  panels.forEach((p) => {
    p.querySelector('.back').addEventListener('click', goHome);
    p.querySelectorAll('.ms').forEach((m) => m.addEventListener('click', () => {
      const j = Number(m.dataset.j);
      if (j === wanted) goHome();
      else goTo(j);
    }));
  });

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') goHome(); });


  /* ===== MOVIMENTI LEGATI AL MOUSE ===== */

  if (finePointer && !reduceMotion) {
    // La pila si inclina leggermente seguendo il cursore
    let px = 0, py = 0, frame = 0;
    window.addEventListener('pointermove', (e) => {
      px = e.clientX / window.innerWidth - 0.5;
      py = e.clientY / window.innerHeight - 0.5;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (open < 0) tilt.style.transform = `rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg)`;
      });
    }, { passive: true });

    // Barra in basso: le icone vicine al cursore si ingrandiscono
    const colors = 'background-color .25s,color .25s';
    let centers = [], mouseX = null, dockFrame = 0;
    const paint = () => {
      dockFrame = 0;
      dockItems.forEach((b, i) => {
        const s = mouseX === null ? 1 : 1 + Math.max(0, 1 - Math.abs(mouseX - centers[i]) / 110) * 0.32;
        b.style.transform = s === 1 ? '' : `scale(${s.toFixed(3)})`;
      });
    };
    const schedule = () => { if (!dockFrame) dockFrame = requestAnimationFrame(paint); };
    dock.addEventListener('pointerenter', () => {
      dockItems.forEach((b) => { b.style.transition = colors; });
      centers = dockItems.map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; });
    });
    dock.addEventListener('pointermove', (e) => { mouseX = e.clientX; schedule(); }, { passive: true });
    dock.addEventListener('pointerleave', () => {
      mouseX = null;
      dockItems.forEach((b) => { b.style.transition = 'transform .3s cubic-bezier(.3,1.3,.5,1),' + colors; });
      schedule();
    });
  }


  /* ===== ANTEPRIME DEI PROGETTI ===== */

  document.querySelectorAll('.pv').forEach((button) => {
    const label = button.textContent.trim();
    button.addEventListener('click', () => {
      const expand = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(expand));
      button.textContent = expand ? label.replace('Mostra', 'Nascondi') : label;
      document.getElementById(button.getAttribute('aria-controls')).classList.toggle('open', expand);
    });
  });


  /* ===== ENTRATA E LINK DIRETTI ===== */

  function intro() {
    if (reduceMotion) return;
    document.querySelectorAll('.intro h1 i').forEach((el, k) => el.animate(
      [{ transform: 'translateY(105%)' }, { transform: 'none' }],
      { duration: 900, delay: 120 + k * 110, easing: EASE_OUT, fill: 'backwards' }));
    document.querySelectorAll('.intro .lead, .intro .badge, .legend li').forEach((el, k) => el.animate(
      [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 600, delay: 450 + k * 70, easing: 'ease-out', fill: 'backwards' }));
    stack.animate(
      [{ transform: ISO.replace('translate(0px,0px) scale(1)', 'translate(0px,40px) scale(.9)'), opacity: 0 },
       { transform: ISO, opacity: 1 }],
      { duration: 900, easing: EASE_OUT });
    slabs.forEach((s, j) => s.animate(
      [{ transform: 'translateZ(0px)' }, { transform: `translateZ(${depth(j)}px)` }],
      { duration: 1000, delay: 300 + (3 - j) * 120, easing: 'cubic-bezier(.2,.9,.25,1.12)', fill: 'backwards' }));
  }

  // Aspetta i font (al massimo 1,2 secondi) prima di animare il nome
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1200))]).then(() => {
    intro();
    const first = indexFromHash();
    if (first >= 0) {
      setTimeout(() => { wanted = first; sync(); }, reduceMotion ? 0 : 900);
    }
  });
})();
