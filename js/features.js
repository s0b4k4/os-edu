/* ==========================================================================
   OS-EDU v3 — Advanced UI, Learning Analytics, C IDE, Quizzes, Blitz & Tour
   ========================================================================== */
'use strict';

/* ===================== 1. VIEW TRANSITIONS RADIAL THEME REVEAL ===================== */
function runViewTransitionTheme(ev, applyFn) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    applyFn();
    return;
  }
  const x = ev && ev.clientX ? ev.clientX : window.innerWidth - 48;
  const y = ev && ev.clientY ? ev.clientY : 32;
  const endR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const vt = document.startViewTransition(() => applyFn());
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endR}px at ${x}px ${y}px)`] },
      { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(() => {});
}

/* ===================== 2. FLOATING SCROLL-TO-TOP RING & 3D TILT ===================== */
function initScrollTopFab() {
  const btn = $('#scrollTopBtn'), ring = $('#scrollTopRing');
  if (!btn || !ring) return;
  const circ = 113.1;
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const pct = h > 20 ? Math.min(1, window.scrollY / h) : 0;
    btn.classList.toggle('show', window.scrollY > 320);
    ring.style.strokeDashoffset = (circ * (1 - pct)).toFixed(1);
  }, { passive: true });
  btn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
}

function init3DTilt() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.addEventListener('mousemove', e => {
    const el = e.target.closest('.bento-tile');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -5;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 5;
    el.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
  }, { passive: true });
  document.addEventListener('mouseout', e => {
    const el = e.target.closest('.bento-tile');
    if (el && !el.contains(e.relatedTarget)) el.style.transform = '';
  }, { passive: true });
}

/* ===================== 3. VIDEO CHAPTERS CONTROLLER ===================== */
function initVideoChapters() {
  $$('.anim-player').forEach(player => {
    const vid = player.querySelector('video');
    const btns = Array.from(player.querySelectorAll('.vid-chap-btn'));
    if (!vid || !btns.length) return;
    btns.forEach(b => {
      b.onclick = () => {
        const t = parseFloat(b.dataset.t || '0');
        vid.currentTime = t;
        vid.play().catch(() => {});
        btns.forEach(x => x.classList.toggle('on', x === b));
      };
    });
    vid.addEventListener('timeupdate', () => {
      const ct = vid.currentTime;
      let active = btns[0];
      btns.forEach(b => { if (ct >= parseFloat(b.dataset.t || '0')) active = b; });
      btns.forEach(b => b.classList.toggle('on', b === active));
    });
  });
}

/* ===================== 4. INTERACTIVE DIAGRAM HOTSPOTS ===================== */
const DIAGRAM_HOTSPOTS = {
  '1.1': [
    { x: 24, y: 38, n: 1, title: 'User Space (Ring 3)', text: 'Приложения работают в изолированном адресном пространстве и не имеют прямого доступа к оборудованию.' },
    { x: 50, y: 55, n: 2, title: 'Ядро ОС (Ring 0)', text: 'Привилегированный режим: планировщик процессов, управление памятью, драйверы и системные вызовы.' },
    { x: 78, y: 72, n: 3, title: 'Аппаратный уровень', text: 'CPU, MMU, контроллеры прерываний APIC, DMA и накопители NVMe.' }
  ],
  '4.3': [
    { x: 22, y: 50, n: 1, title: 'Виртуальное пространство', text: 'Каждый процесс видит непрерывную память, разбитую на страницы по 4 КБ.' },
    { x: 50, y: 48, n: 2, title: 'Блок MMU + TLB', text: 'Аппаратно преобразует виртуальные адреса в физические кадры через таблицу страниц и кэш TLB.' },
    { x: 78, y: 52, n: 3, title: 'Физическая RAM', text: 'Реальные кадры ОЗУ, куда ядро загружает активные страницы (или подкачивает их из swap).' }
  ]
};

function initDiagramHotspots(chId) {
  const spots = DIAGRAM_HOTSPOTS[chId];
  const fig = $('#lecBody .figure');
  if (!spots || !fig || fig.querySelector('.hs-wrap')) return;
  fig.style.position = 'relative';
  const wrap = document.createElement('div');
  wrap.className = 'hs-wrap';
  wrap.innerHTML = spots.map(s => `
    <button type="button" class="hs-dot" style="left:${s.x}%;top:${s.y}%" data-t="${esc(s.title)}" data-d="${esc(s.text)}">${s.n}</button>
  `).join('') + '<div class="hs-pop" id="hsPop"></div>';
  fig.appendChild(wrap);
  const pop = wrap.querySelector('#hsPop');
  wrap.querySelectorAll('.hs-dot').forEach(dot => {
    dot.onclick = e => {
      e.stopPropagation();
      pop.innerHTML = `<b>${dot.dataset.t}</b><p>${dot.dataset.d}</p>`;
      pop.style.left = Math.min(72, Math.max(12, parseFloat(dot.style.left))) + '%';
      pop.style.top = Math.max(8, parseFloat(dot.style.top) - 18) + '%';
      pop.classList.add('open');
      beep('click');
    };
  });
  document.addEventListener('click', () => pop.classList.remove('open'));
}

/* ===================== 5. CHAPTER MINI-QUIZZES («ПРОВЕРЬ СЕБЯ») ===================== */
const CHAPTER_QUIZZES = {
  '1.1': [
    { q: 'В каком кольце защиты (x86-64) исполняется ядро операционной системы?', o: ['Ring 3', 'Ring 0', 'Ring 2'], a: 1, exp: 'Ядро работает в самом привилегированном кольце Ring 0, пользовательские приложения — в Ring 3.' },
    { q: 'Какое главное преимущество микроядерной архитектуры?', o: ['Максимальная скорость IPC', 'Изоляция драйверов в User Space и высокая отказоустойчивость', 'Отсутствие системных вызовов'], a: 1, exp: 'В микроядре сбой драйвера в User Space не приводит к падению всей ОС.' }
  ],
  '1.2': [
    { q: 'Какая инструкция на x86-64 используется для быстрого перехода в системный вызов?', o: ['SYSCALL', 'JMP', 'PUSH'], a: 0, exp: 'Инструкция SYSCALL аппаратно переключает ЦП в Ring 0 и передаёт управление обработчику ядра.' },
    { q: 'Что возвращает функция fork() в дочернем процессе?', o: ['PID родителя', '0', '-1'], a: 1, exp: 'В родителе fork() возвращает PID потомка, а в самом потомке — 0.' }
  ],
  '2.1': [
    { q: 'Где ядро Linux хранит контекст процесса (регистры, PID, открытые файлы)?', o: ['В структуре task_struct (PCB)', 'В кэше L1', 'В файле /etc/passwd'], a: 0, exp: 'Блок управления процессом (PCB) в Linux реализован структурой task_struct.' },
    { q: 'Что переключает ядро в регистре CR3 при смене процесса?', o: ['Указатель стека', 'Физический адрес таблицы страниц процесса', 'Таймер APIC'], a: 1, exp: 'Регистр CR3 указывает на корневой каталог страниц текущего адресного пространства.' }
  ],
  '4.3': [
    { q: 'Какое прерывание генерирует MMU, если бит Present в записи PTE равен 0?', o: ['IRQ 0 (Таймер)', 'Trap #14 (Page Fault)', 'Divide by Zero'], a: 1, exp: 'Отсутствие страницы в RAM вызывает аппаратное исключение Page Fault (вектор #14).' },
    { q: 'Какой регистр x86-64 хранит виртуальный адрес, вызвавший Page Fault?', o: ['CR2', 'RAX', 'RSP'], a: 0, exp: 'Аппаратура записывает проблемный виртуальный адрес в регистр CR2.' }
  ]
};

function renderChapterQuiz(chId) {
  const body = $('#lecBody');
  if (!body) return;
  const qs = CHAPTER_QUIZZES[chId] || [
    { q: `Вы изучили ключевые механизмы главы ${chId}?`, o: ['Да, готов двигаться дальше', 'Нужно повторить материал'], a: 0, exp: 'Отлично! Отметьте главу изученной внизу и закрепите знания в симуляторах.' }
  ];
  const box = document.createElement('div');
  box.className = 'mini-quiz';
  box.innerHTML = `<div class="mq-head"><span>🎯 Мини-квиз «Проверь себя»</span><small class="muted">Закрепление главы ${chId}</small></div>`
    + qs.map((q, qi) => `
      <div class="mq-item" data-qi="${qi}">
        <b>${qi + 1}. ${esc(q.q)}</b>
        <div class="mq-opts">${q.o.map((opt, oi) => `<button type="button" class="mq-opt" data-oi="${oi}">${esc(opt)}</button>`).join('')}</div>
        <div class="mq-exp"></div>
      </div>
    `).join('');
  body.appendChild(box);
  box.querySelectorAll('.mq-opt').forEach(btn => {
    btn.onclick = () => {
      const item = btn.closest('.mq-item');
      const q = qs[+item.dataset.qi];
      const oi = +btn.dataset.oi;
      item.querySelectorAll('.mq-opt').forEach((b, i) => {
        b.disabled = true;
        if (i === q.a) b.classList.add('ok');
        else if (i === oi) b.classList.add('bad');
      });
      const exp = item.querySelector('.mq-exp');
      exp.textContent = (oi === q.a ? '✓ Верно! ' : '✗ Не совсем. ') + q.exp;
      exp.style.display = 'block';
      beep(oi === q.a ? 'ok' : 'err');
      recordDailyActivity();
    };
  });
}

/* ===================== 6. FLASHCARDS V2 (FILTER, SHUFFLE, BLITZ 60s) ===================== */
function initFlashcardsV2() {
  let known = new Set(store.get('flashKnown', []));
  let deck = [...GLOSSARY];
  let idx = 0, onlyUnknown = false;
  let blitzTimer = null, blitzLeft = 60, blitzScore = 0;
  let blitzBest = store.get('blitzBest', 0);

  function rebuildDeck(shuffle = false) {
    deck = onlyUnknown ? GLOSSARY.filter(g => !known.has(g.t)) : [...GLOSSARY];
    if (!deck.length) { deck = [...GLOSSARY]; onlyUnknown = false; if ($('#fcFilterChk')) $('#fcFilterChk').checked = false; toast('Все карточки выучены! Показана полная колода.'); }
    if (shuffle) deck.sort(() => Math.random() - 0.5);
    idx = 0;
    renderCard();
  }

  function renderCard() {
    if (!deck.length || !$('#fcTerm')) return;
    const item = deck[idx % deck.length];
    $('#flashCard')?.classList.remove('flipped');
    $('#fcCat').textContent = item.c;
    $('#fcCatBack').textContent = item.c + (known.has(item.t) ? ' · ✓ Выучено' : '');
    $('#fcTerm').textContent = item.t;
    $('#fcDef').textContent = item.d;
    $('#fcCode').textContent = item.e;
    $('#fcCounter').textContent = `Карточка ${(idx % deck.length) + 1} из ${deck.length}` + (blitzBest ? ` · Рекорд блица: ${blitzBest}` : '');
    if ($('#flashKnown')) $('#flashKnown').textContent = `${known.size} / ${GLOSSARY.length}`;
  }

  $('#fcFilterChk')?.addEventListener('change', e => { onlyUnknown = e.target.checked; rebuildDeck(false); });
  $('#fcShuffle')?.addEventListener('click', () => { rebuildDeck(true); beep('click'); toast('Колода перемешана'); });

  $('#fcBlitz')?.addEventListener('click', () => {
    const btn = $('#fcBlitz'), status = $('#fcBlitzStatus');
    if (blitzTimer) {
      clearInterval(blitzTimer); blitzTimer = null;
      btn.textContent = '⚡ Блиц 60с';
      if (status) status.style.display = 'none';
      return;
    }
    blitzLeft = 60; blitzScore = 0;
    rebuildDeck(true);
    btn.textContent = '■ Стоп блиц';
    if (status) { status.style.display = 'inline-flex'; status.textContent = `⚡ 60с · Счёт: 0`; }
    beep('ok');
    blitzTimer = setInterval(() => {
      blitzLeft--;
      if (status) status.textContent = `⚡ ${blitzLeft}с · Счёт: ${blitzScore}`;
      if (blitzLeft <= 0) {
        clearInterval(blitzTimer); blitzTimer = null;
        btn.textContent = '⚡ Блиц 60с';
        if (blitzScore > blitzBest) { blitzBest = blitzScore; store.set('blitzBest', blitzBest); }
        beep('done');
        toast(`⚡ Блиц завершён! Выучено за минуту: ${blitzScore} (Рекорд: ${blitzBest})`);
        renderCard();
      }
    }, 1000);
  });

  // Override fcKnow to also count blitz score
  $('#fcKnow')?.addEventListener('click', () => {
    const item = deck[idx % deck.length];
    if (item) { known.add(item.t); store.set('flashKnown', [...known]); }
    if (blitzTimer) { blitzScore++; if ($('#fcBlitzStatus')) $('#fcBlitzStatus').textContent = `⚡ ${blitzLeft}с · Счёт: ${blitzScore}`; }
    recordDailyActivity();
  });
}

/* ===================== 7. PERSONAL STUDY DASHBOARD (RADAR + HEATMAP) ===================== */
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function recordDailyActivity() {
  const map = store.get('activity', {});
  const k = todayKey();
  map[k] = (map[k] || 0) + 1;
  store.set('activity', map);
}

// Track study minutes quietly
setInterval(() => {
  if (!document.hidden) {
    const mins = store.get('studyMins', 0) + 1;
    store.set('studyMins', mins);
  }
}, 60000);

function drawRadarChart() {
  const canvas = $('#radarCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, R = 82;
  ctx.clearRect(0, 0, W, H);
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const cs = getComputedStyle(document.documentElement);
  const accent = cs.getPropertyValue('--accent').trim() || '#10b981';
  const textC = isLight ? '#18181b' : '#e4e4e7';
  const gridC = isLight ? 'rgba(24,24,27,0.14)' : 'rgba(255,255,255,0.12)';

  const labels = ['Архитектура', 'Процессы', 'Синхрон.', 'Память', 'ФС и I/O', 'Практика'];
  const vals = [
    Math.min(1, ([...doneSet].filter(id => id.startsWith('1.')).length) / 2 + 0.2),
    Math.min(1, ([...doneSet].filter(id => id.startsWith('2.')).length) / 3 + 0.15),
    Math.min(1, ([...doneSet].filter(id => id.startsWith('3.')).length) / 2 + 0.15),
    Math.min(1, ([...doneSet].filter(id => id.startsWith('4.')).length) / 3 + 0.15),
    Math.min(1, ([...doneSet].filter(id => id.startsWith('5.')).length) / 2 + 0.15),
    Math.min(1, (typeof labPassed !== 'undefined' ? labPassed.size : 0) / 5 + 0.2)
  ];

  // Concentric hex rings
  for (let lv = 1; lv <= 4; lv++) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * 60 - 90) * Math.PI / 180;
      const x = cx + (R * lv / 4) * Math.cos(a), y = cy + (R * lv / 4) * Math.sin(a);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.strokeStyle = gridC; ctx.lineWidth = 1; ctx.stroke();
  }
  // Axes & labels
  ctx.font = '11px Inter, sans-serif'; ctx.fillStyle = textC; ctx.textAlign = 'center';
  labels.forEach((lbl, i) => {
    const a = (i * 60 - 90) * Math.PI / 180;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
    ctx.strokeStyle = gridC; ctx.stroke();
    ctx.fillText(lbl, cx + (R + 24) * Math.cos(a), cy + (R + 18) * Math.sin(a) + 4);
  });
  // Data polygon
  ctx.beginPath();
  vals.forEach((v, i) => {
    const a = (i * 60 - 90) * Math.PI / 180;
    const x = cx + R * v * Math.cos(a), y = cy + R * v * Math.sin(a);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.save(); ctx.globalAlpha = 0.24; ctx.fillStyle = accent; ctx.fill(); ctx.restore();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.stroke();
}

function renderHeatmap() {
  const wrap = $('#heatmapGrid');
  if (!wrap) return;
  const act = store.get('activity', {});
  const cells = [];
  const now = new Date();
  for (let d = 83; d >= 0; d--) {
    const dt = new Date(now.getTime() - d * 86400000);
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const c = act[k] || 0;
    const lvl = c === 0 ? 0 : (c < 3 ? 1 : (c < 6 ? 2 : (c < 10 ? 3 : 4)));
    cells.push(`<div class="hm-cell l${lvl}" title="${k}: ${c} действий"></div>`);
  }
  wrap.innerHTML = cells.join('');
}

function openStatsModal() {
  const m = $('#statsModal');
  if (!m) return;
  if ($('#stMins')) $('#stMins').textContent = (store.get('studyMins', 0) || 1) + ' мин';
  if ($('#stCh')) $('#stCh').textContent = `${doneSet.size}/${allChapters.length}`;
  if ($('#stLab')) $('#stLab').textContent = `${typeof labPassed !== 'undefined' ? labPassed.size : 0}/${LABS.length}`;
  if ($('#stBestBlitz')) $('#stBestBlitz').textContent = store.get('blitzBest', 0);
  m.classList.add('open');
  m.setAttribute('aria-hidden', 'false');
  drawRadarChart();
  renderHeatmap();
}
function closeStatsModal() {
  $('#statsModal')?.classList.remove('open');
  $('#statsModal')?.setAttribute('aria-hidden', 'true');
}
$('#statsOpenBtn')?.addEventListener('click', openStatsModal);
$('#statsCloseBtn')?.addEventListener('click', closeStatsModal);
$('#statsModal')?.addEventListener('click', e => { if (e.target === $('#statsModal')) closeStatsModal(); });

/* ===================== 8. C IDE ENHANCEMENTS (LINE NUMBERS + SYNTAX + DOWNLOAD) ===================== */
function highlightC(code) {
  let s = esc(code);
  // Comments
  s = s.replace(/(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g, '<span class="syn-com">$1</span>');
  // Strings & includes
  s = s.replace(/(&quot;[^&]*?&quot;|&lt;[a-zA-Z0-9_./]+\.h&gt;)/g, '<span class="syn-str">$1</span>');
  // Preprocessor
  s = s.replace(/(#include|#define)/g, '<span class="syn-pre">$1</span>');
  // Keywords & types
  s = s.replace(/\b(int|void|char|long|return|if|else|while|for|break|continue|pid_t|pthread_t|pthread_mutex_t|NULL|sizeof)\b/g, '<span class="syn-kw">$1</span>');
  // POSIX functions
  s = s.replace(/\b(fork|execvp|wait|waitpid|pipe|read|write|close|printf|perror|exit|getpid|getppid|pthread_create|pthread_join|pthread_mutex_lock|pthread_mutex_unlock|fgets|strtok|strcmp|fflush)\b/g, '<span class="syn-fn">$1</span>');
  return s + '\n';
}

function initCIDE() {
  const ed = $('#labEditor'), gut = $('#labGutter'), hl = $('#labHighlight');
  if (!ed || !gut || !hl) return;
  function syncIDE() {
    const lines = ed.value.split('\n').length;
    gut.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    hl.innerHTML = highlightC(ed.value);
  }
  ed.addEventListener('input', syncIDE);
  ed.addEventListener('scroll', () => {
    gut.scrollTop = ed.scrollTop;
    hl.scrollTop = ed.scrollTop;
    hl.scrollLeft = ed.scrollLeft;
  });
  // Auto-close brackets & quotes
  const pairs = { '(': ')', '{': '}', '[': ']', '"': '"' };
  ed.addEventListener('keydown', e => {
    if (pairs[e.key]) {
      const s = ed.selectionStart, en = ed.selectionEnd;
      if (s === en) {
        e.preventDefault();
        ed.value = ed.value.slice(0, s) + e.key + pairs[e.key] + ed.value.slice(en);
        ed.selectionStart = ed.selectionEnd = s + 1;
        syncIDE();
      }
    }
  });
  // Observe programmatic value updates (when switching labs)
  const labList = $('#labList');
  if (labList) labList.addEventListener('click', () => setTimeout(syncIDE, 20));
  $('#labReset')?.addEventListener('click', () => setTimeout(syncIDE, 20));
  $('#labSolution')?.addEventListener('click', () => setTimeout(syncIDE, 20));
  $('#labDownload')?.addEventListener('click', () => {
    const fname = ($('#labFile')?.textContent || 'lab.c').trim();
    const blob = new Blob([ed.value], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fname; a.click();
    URL.revokeObjectURL(a.href);
    beep('ok'); toast('Файл ' + fname + ' сохранён');
  });
  setTimeout(syncIDE, 50);
}

/* ===================== 9. EXPORT / IMPORT PROFILE (JSON) ===================== */
function initProfileBackup() {
  $('#exportProfileBtn')?.addEventListener('click', () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('osedu_')) data[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'os-edu-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    beep('ok'); toast('Профиль экспортирован в os-edu-backup.json');
  });
  $('#importProfileBtn')?.addEventListener('click', () => $('#importProfileFile')?.click());
  $('#importProfileFile')?.addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const obj = JSON.parse(rd.result);
        Object.entries(obj).forEach(([k, v]) => { if (k.startsWith('osedu_')) localStorage.setItem(k, v); });
        toast('Профиль импортирован! Обновление страницы…');
        setTimeout(() => location.reload(), 700);
      } catch (err) { toast('Ошибка чтения JSON-файла'); }
    };
    rd.readAsText(f);
  });
}

/* ===================== 10. ONBOARDING WALKTHROUGH TOUR ===================== */
const TOUR_STEPS = [
  { sel: '#tabs', title: '1. Навигация по 7 разделам', text: 'Здесь собраны все разделы пособия: учебный курс с видео, bash-песочница, 9 симуляторов, практикум на C, тест и справочник.' },
  { sel: '#cmdTrigger', title: '2. Командная палитра (Ctrl + K)', text: 'Мгновенный поиск по главам, терминам, симуляторам и быстрым командам интерфейса.' },
  { sel: '#statsOpenBtn', title: '3. Аналитика и Pomodoro', text: 'Отслеживайте прогресс на радарной диаграмме, календарь активности и используйте встроенный таймер фокуса.' },
  { sel: '#themeToggle', title: '4. День / Ночь и 3 акцента', text: 'Переключайте темы с плавной круговой анимацией и выбирайте цветовой акцент: Emerald, Violet или Copper.' }
];

function startOnboardingTour() {
  const modal = $('#tourModal');
  if (!modal) return;
  let step = 0;
  function showStep() {
    const s = TOUR_STEPS[step];
    $$('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
    const target = $(s.sel);
    if (target) target.classList.add('tour-highlight');
    $('#tourTitle').textContent = s.title;
    $('#tourText').textContent = s.text;
    $('#tourStepLbl').textContent = `Шаг ${step + 1} из ${TOUR_STEPS.length}`;
    $('#tourNext').textContent = step === TOUR_STEPS.length - 1 ? 'Начать работу ✓' : 'Далее →';
  }
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  showStep();
  $('#tourNext').onclick = () => {
    if (step < TOUR_STEPS.length - 1) { step++; showStep(); beep('click'); }
    else closeTour();
  };
  $('#tourSkip').onclick = closeTour;
  modal.onclick = e => { if (e.target === modal) closeTour(); };
  function closeTour() {
    $$('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    store.set('tourDone', true);
  }
}
$('#replayTourBtn')?.addEventListener('click', startOnboardingTour);

/* ===================== 11. SAFE PWA REGISTRATION ===================== */
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => {});
}

/* ===================== BOOT ALL V3 FEATURES ===================== */
function initV3Features() {
  initScrollTopFab();
  init3DTilt();
  initFlashcardsV2();
  initCIDE();
  initProfileBackup();
  recordDailyActivity();
  if (typeof initExtraSimulators === 'function') initExtraSimulators();
  if (typeof initVideoChapters === 'function') initVideoChapters();
  if (typeof initDiagramHotspots === 'function' && typeof curChapter !== 'undefined') initDiagramHotspots(curChapter);
  if (typeof renderChapterQuiz === 'function' && typeof curChapter !== 'undefined') renderChapterQuiz(curChapter);
}
initV3Features();
