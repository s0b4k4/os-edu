/* OS-EDU — логика мультимедийного пособия «Операционные системы» */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store = {
  get(k, d){ try{ const v = localStorage.getItem('osedu_'+k); return v === null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem('osedu_'+k, JSON.stringify(v)); }catch(e){} }
};
const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
const savedSettings = store.get('settings', null);
const settings = Object.assign({theme: prefersLight ? 'light' : 'dark', accent:'emerald', font:16, rate:1.0, sound:true}, savedSettings || {});
let achSet = new Set(store.get('ach', []));

/* ---------- звук и уведомления ---------- */
let audioCtx = null;
function beep(type='ok'){
  if (!settings.sound) return;
  try{
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    const f = {ok:880, click:520, err:200, done:1040}[type] || 600;
    o.type = type === 'err' ? 'square' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
  }catch(e){}
}
let toastTimer;
function toast(msg){
  const t = $('#toast'), tx = $('#toastText');
  if (tx) tx.textContent = msg; else t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 2600);
}

/* ===================== НАВИГАЦИЯ ===================== */
const SECTIONS = ['course','cli','sim','lab','test','gloss','guide'];
const SECTION_NAMES = {
  course:'Учебный курс', cli:'CLI Песочница', sim:'Визуализаторы & Симуляторы',
  lab:'Лабораторный практикум', test:'Тестирование знаний', gloss:'Справочник & Глоссарий', guide:'Руководство пользователя'
};
let curSection = 'course';
function go(id){
  if (!SECTIONS.includes(id)) id = 'course';
  curSection = id;
  $$('.section').forEach(s => s.classList.toggle('active', s.id === id));
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.go === id));
  const cs = $('#crumbSection'), cd = $('#crumbDetail');
  if (cs) cs.textContent = SECTION_NAMES[id] || id;
  if (cd) {
    if (id === 'course') cd.textContent = 'Глава ' + curChapter;
    else if (id === 'cli') cd.textContent = 'bash · POSIX';
    else if (id === 'sim') cd.textContent = ($('.sim-tabs .chip.on')?.textContent) || 'Планировщик CPU';
    else if (id === 'lab') cd.textContent = ($('#labFile')?.textContent) || 'Практикум C';
    else if (id === 'test') cd.textContent = '20 вопросов';
    else if (id === 'gloss') cd.textContent = GLOSSARY.length + ' терминов';
    else cd.textContent = 'Настройки и справка';
  }
  document.body.classList.remove('mobile-nav-open');
  $('#sidebarBackdrop')?.classList.remove('show');
  if (location.hash !== '#'+id) history.replaceState(null, '', '#'+id);
  if (id === 'cli') setTimeout(()=>$('#termIn')?.focus(), 50);
  if (id === 'sim' && typeof unlockAch === 'function') unlockAch('sim');
  window.scrollTo({top:0, behavior:'smooth'});
}
$$('[data-go]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); beep('click'); go(b.dataset.go); }));
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
$('#crumbRoot')?.addEventListener('click', () => { beep('click'); go('course'); openChapter(allChapters[0].id); });
$('#crumbSection')?.addEventListener('click', () => { beep('click'); go(curSection); });
$('#crumbDetail')?.addEventListener('click', () => {
  beep('click');
  const target = curSection === 'course' ? $('#lecture')
    : curSection === 'sim' ? document.querySelector('.sim.active')
    : curSection === 'lab' ? $('#labTitle')
    : curSection === 'cli' ? $('#termOut')
    : document.querySelector('.section.active');
  if (target) target.scrollIntoView({behavior:'smooth', block:'start'});
});

/* ===================== 1. УЧЕБНЫЙ КУРС ===================== */
const allChapters = COURSE.flatMap(m => m.chapters.map(c => ({...c, mod:m})));
let doneSet = new Set(store.get('done', []));
let curChapter = store.get('cur', allChapters[0].id);

function renderTOC(){
  const toc = $('#toc'); toc.innerHTML = '';
  COURSE.forEach(m => {
    const done = m.chapters.filter(c => doneSet.has(c.id)).length;
    const open = m.chapters.some(c => c.id === curChapter);
    const div = document.createElement('div');
    div.className = 'mod' + (open ? ' open' : '');
    div.innerHTML = `<div class="mod-title"><span>${done === m.chapters.length ? '✓ ' : ''}${esc(m.title)}</span><small>${done}/${m.chapters.length}</small></div>
      <div class="chapters">${m.chapters.map(c => `<div class="ch ${c.id === curChapter ? 'cur' : ''}" data-ch="${c.id}"><span class="dot">${doneSet.has(c.id) ? '✓' : (c.id === curChapter ? '▶' : '○')}</span>${c.id} ${esc(c.title)}</div>`).join('')}</div>`;
    div.querySelector('.mod-title').onclick = () => div.classList.toggle('open');
    toc.appendChild(div);
  });
  toc.querySelectorAll('.ch').forEach(el => el.onclick = () => openChapter(el.dataset.ch));
  updateProgress();
}
function updateProgress(){
  const pct = Math.round(doneSet.size / allChapters.length * 100);
  ['#topBar','#sideBar'].forEach(s => { const el = $(s); if (el) el.style.width = pct + '%'; });
  if ($('#topPct')) $('#topPct').textContent = pct + '%';
  if ($('#sidePct')) $('#sidePct').textContent = pct + '%';
  const ring = $('#ringProg');
  if (ring) {
    const circ = 113.1;
    ring.style.strokeDashoffset = (circ - (circ * pct / 100)).toFixed(1);
  }
  if ($('#statChapters')) $('#statChapters').textContent = `${doneSet.size} / ${allChapters.length}`;
  if ($('#statLabs') && typeof labPassed !== 'undefined') $('#statLabs').textContent = `${labPassed.size} / ${LABS.length}`;
}
let notesMap = store.get('notes', {});
let bmkSet = new Set(store.get('bmk', []));

function openChapter(id){
  stopTTS();
  const i = allChapters.findIndex(c => c.id === id);
  if (i < 0) return;
  const c = allChapters[i]; curChapter = id; store.set('cur', id);
  const prev = allChapters[i-1], next = allChapters[i+1];
  const isBmk = bmkSet.has(id);
  const curNote = notesMap[id] || '';
  $('#lecture').innerHTML = `
    <div class="row" style="justify-content:space-between;align-items:flex-start">
      <div><h1>Глава ${c.id}. ${esc(c.title)}</h1><div class="meta">Модуль ${esc(c.mod.title)} · ≈ ${Math.max(3, Math.round(c.html.replace(/<[^>]+>/g,'').length/900))} мин чтения</div></div>
      <div class="lec-tools">
        <button class="btn gray bmk-btn ${isBmk ? 'saved' : ''}" id="bmkBtn">${isBmk ? '★ В закладках' : '☆ В закладки'}</button>
        <button class="btn gray" id="notesToggle">📝 Заметки ${curNote ? '•' : ''}</button>
        <button class="btn" id="ttsBtn">▶ Озвучить</button>
      </div>
    </div>
    <div class="notes-panel ${curNote ? '' : ''}" id="notesPanel">
      <div class="row" style="justify-content:space-between">
        <b class="small">Личные заметки к главе ${c.id}</b>
        <button class="btn ghost small" id="exportNotesBtn">⬇ Экспорт конспекта (.md)</button>
      </div>
      <textarea class="notes-area" id="chapterNoteInput" placeholder="Запишите ключевые тезисы, команды или вопросы по главе ${c.id}…">${esc(curNote)}</textarea>
      <div class="small muted">Сохраняется автоматически в браузере (localStorage)</div>
    </div>
    <div id="lecBody">${c.html}</div>
    <div class="lec-actions">
      <label class="check"><input type="checkbox" id="doneChk" ${doneSet.has(id) ? 'checked' : ''}> Отметить тему как изученную</label>
      <div class="row">
        <button class="btn gray" id="prevCh" ${prev ? '' : 'disabled'}>← ${prev ? prev.id : ''} Назад</button>
        <button class="btn ghost" id="nextCh" ${next ? '' : 'disabled'}>Далее ${next ? next.id : ''} →</button>
      </div>
    </div>`;
  $('#bmkBtn').onclick = () => {
    bmkSet.has(id) ? bmkSet.delete(id) : bmkSet.add(id);
    store.set('bmk', [...bmkSet]);
    const saved = bmkSet.has(id);
    $('#bmkBtn').classList.toggle('saved', saved);
    $('#bmkBtn').textContent = saved ? '★ В закладках' : '☆ В закладки';
    beep('click');
    toast(saved ? `Глава ${id} добавлена в закладки` : `Глава ${id} удалена из закладок`);
  };
  $('#notesToggle').onclick = () => $('#notesPanel').classList.toggle('open');
  $('#chapterNoteInput').oninput = e => {
    notesMap[id] = e.target.value;
    store.set('notes', notesMap);
    $('#notesToggle').textContent = e.target.value.trim() ? '📝 Заметки •' : '📝 Заметки';
  };
  $('#exportNotesBtn').onclick = exportAllNotes;
  $('#doneChk').onchange = e => {
    e.target.checked ? doneSet.add(id) : doneSet.delete(id);
    store.set('done', [...doneSet]); renderTOC();
    if (e.target.checked){
      beep('done'); toast('Глава ' + id + ' отмечена как изученная');
      if (typeof unlockAch === 'function') {
        unlockAch('first_ch');
        if (doneSet.size === allChapters.length) unlockAch('all_ch');
      }
    }
    if (doneSet.size === allChapters.length) toast('🎉 Курс изучен полностью! Переходите к тестированию.');
  };
  $('#prevCh').onclick = () => prev && openChapter(prev.id);
  $('#nextCh').onclick = () => next && openChapter(next.id);
  $('#ttsBtn').onclick = toggleTTS;
  if ($('#crumbDetail') && $('#course').classList.contains('active')) $('#crumbDetail').textContent = `Глава ${c.id}`;
  enhanceCodeBlocks();
  attachLightboxHandlers();
  if (typeof initVideoChapters === 'function') initVideoChapters();
  if (typeof initDiagramHotspots === 'function') initDiagramHotspots(id);
  if (typeof renderChapterQuiz === 'function') renderChapterQuiz(id);
  initLectureAnimations();
  renderTOC();
}
function exportAllNotes(){
  const entries = allChapters.filter(c => (notesMap[c.id] || '').trim());
  if (!entries.length) { toast('Пока нет заметок для экспорта'); return; }
  const md = `# Конспект курса «Операционные системы» (OS-EDU)\nАвтор: Ильин М.А. (БВТ231)\nДата: ${new Date().toLocaleDateString('ru-RU')}\n\n`
    + entries.map(c => `## Глава ${c.id}. ${c.title}\n\n${notesMap[c.id].trim()}\n`).join('\n---\n\n');
  const blob = new Blob([md], {type:'text/markdown;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'OS_EDU_Notes.md';
  a.click();
  URL.revokeObjectURL(a.href);
  beep('ok');
  toast('Конспект сохранён в OS_EDU_Notes.md');
}
/* Text-to-Speech с подсветкой активного абзаца */
let speaking = false;
function toggleTTS(){
  if (!('speechSynthesis' in window)) { toast('Синтез речи не поддерживается браузером'); return; }
  if (speaking){ stopTTS(); return; }
  const paras = $$('#lecBody p, #lecBody li').filter(el => el.innerText.trim().length > 10);
  if (!paras.length) return;
  speechSynthesis.cancel();
  paras.forEach((el, i) => {
    const u = new SpeechSynthesisUtterance(el.innerText.replace(/\s+/g, ' '));
    u.lang = 'ru-RU'; u.rate = settings.rate;
    const ru = speechSynthesis.getVoices().find(v => v.lang.startsWith('ru')); if (ru) u.voice = ru;
    u.onstart = () => { $$('.tts-speaking').forEach(x => x.classList.remove('tts-speaking')); el.classList.add('tts-speaking'); el.scrollIntoView({behavior:'smooth', block:'center'}); };
    if (i === paras.length - 1) u.onend = stopTTS;
    speechSynthesis.speak(u);
  });
  speaking = true; const b = $('#ttsBtn'); if (b) b.textContent = '■ Стоп';
}
function stopTTS(){
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  $$('.tts-speaking').forEach(x => x.classList.remove('tts-speaking'));
  speaking = false; const b = $('#ttsBtn'); if (b) b.textContent = '▶ Озвучить';
}

/* ===================== COMMAND PALETTE (Ctrl+K) ===================== */
const quickActions = [
  {title:'Переключить тему День / Ночь', sub:'Команда · Внешний вид', text:'theme dark light день ночь тема', act:()=>toggleTheme()},
  {title:'Включить / выключить Zen Mode', sub:'Команда · Режим фокуса', text:'zen focus чтение фокус', act:()=>toggleZen()},
  {title:'Свернуть / развернуть боковую панель', sub:'Команда · Интерфейс', text:'sidebar панель меню', act:()=>toggleSidebar()},
  {title:'Открыть панель достижений', sub:'Команда · Прогресс', text:'achievements бейджи достижения награды', act:()=>openAchModal()},
  {title:'Открыть статистику и аналитику обучения', sub:'Команда · Аналитика', text:'stats radar heatmap статистика прогресс график', act:()=>{ if (typeof openStatsModal === 'function') openStatsModal(); }},
  {title:'Начать итоговое тестирование', sub:'Команда · Тест', text:'test экзамен сертификат', act:()=>{go('test');}}
];
const searchIndex = [
  ...quickActions,
  ...allChapters.map(c => ({title:`Глава ${c.id}. ${c.title}`, sub:'Учебный курс', text:c.html.replace(/<[^>]+>/g,' '), act:()=>{go('course'); openChapter(c.id);} })),
  ...GLOSSARY.map(g => ({title:g.t, sub:'Справочник · ' + g.c, text:g.d, act:()=>{go('gloss'); $('#glModeGrid')?.click(); $('#glSearch').value = g.t; renderGloss();} })),
  ...LABS.map(l => ({title:l.title, sub:'Практикум', text:l.task.replace(/<[^>]+>/g,' '), act:()=>{go('lab'); openLab(l.id);} })),
  {title:'Планировщик CPU', sub:'Симуляторы', text:'fcfs sjf round robin priority гант', act:()=>{go('sim'); openSim('cpu');}},
  {title:'Замещение страниц', sub:'Симуляторы', text:'fifo lru opt clock page fault', act:()=>{go('sim'); openSim('page');}},
  {title:'Производитель–Потребитель', sub:'Симуляторы', text:'семафор мьютекс буфер', act:()=>{go('sim'); openSim('pc');}},
  {title:'Алгоритм банкира', sub:'Симуляторы', text:'deadlock тупик безопасное состояние', act:()=>{go('sim'); openSim('bank');}},
  {title:'Трансляция адресов MMU', sub:'Симуляторы', text:'tlb таблица страниц адрес', act:()=>{go('sim'); openSim('mmu');}},
  {title:'Планирование диска (Disk Scheduling)', sub:'Симуляторы', text:'fcfs sstf scan c-scan look цилиндры головка диск', act:()=>{go('sim'); openSim('disk');}},
  {title:'Аллокатор кучи (malloc / free)', sub:'Симуляторы', text:'heap first fit best fit worst fit buddy фрагментация', act:()=>{go('sim'); openSim('heap');}},
  {title:'Файловая система (Inode & FAT)', sub:'Симуляторы', text:'inode блоки hardlink symlink ln файловая система', act:()=>{go('sim'); openSim('fs');}},
  {title:'Обедающие философы (Deadlock)', sub:'Симуляторы', text:'philosophers вилки тупик синхронизация', act:()=>{go('sim'); openSim('phil');}}
];
const gs = $('#globalSearch'), sr = $('#searchResults'), cmdModal = $('#cmdModal');
let cmdResults = [], cmdSel = 0;

function openCmdPalette(){
  if (!cmdModal) return;
  cmdModal.classList.add('open');
  cmdModal.setAttribute('aria-hidden', 'false');
  gs.value = '';
  renderCmdResults('');
  setTimeout(()=>gs.focus(), 30);
}
function closeCmdPalette(){
  if (!cmdModal) return;
  cmdModal.classList.remove('open');
  cmdModal.setAttribute('aria-hidden', 'true');
  gs.blur();
}
function renderCmdResults(q){
  const ql = q.trim().toLowerCase();
  cmdResults = ql ? searchIndex.filter(x => (x.title + ' ' + x.sub + ' ' + x.text).toLowerCase().includes(ql)).slice(0, 14) : searchIndex.slice(0, 10);
  cmdSel = 0;
  sr.innerHTML = cmdResults.length
    ? cmdResults.map((r, idx) => `<div class="cmd-item ${idx===0?'sel':''}" data-idx="${idx}"><div><div>${esc(r.title)}</div><div class="cmd-sub">${esc(r.sub)}</div></div><span class="cmd-badge">Enter ↵</span></div>`).join('')
    : '<div class="cmd-item muted">Ничего не найдено</div>';
  sr.querySelectorAll('[data-idx]').forEach(el => el.onclick = () => runCmdItem(+el.dataset.idx));
}
function runCmdItem(idx){
  const item = cmdResults[idx];
  if (!item) return;
  closeCmdPalette();
  beep('click');
  item.act();
}
function updateCmdSel(){
  const items = sr.querySelectorAll('.cmd-item[data-idx]');
  items.forEach((el, i) => el.classList.toggle('sel', i === cmdSel));
  if (items[cmdSel]) items[cmdSel].scrollIntoView({block:'nearest'});
}
if (gs){
  gs.addEventListener('input', () => renderCmdResults(gs.value));
  gs.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown'){ e.preventDefault(); if (cmdResults.length){ cmdSel = (cmdSel + 1) % cmdResults.length; updateCmdSel(); } }
    else if (e.key === 'ArrowUp'){ e.preventDefault(); if (cmdResults.length){ cmdSel = (cmdSel - 1 + cmdResults.length) % cmdResults.length; updateCmdSel(); } }
    else if (e.key === 'Enter'){ e.preventDefault(); runCmdItem(cmdSel); }
  });
}
$('#cmdTrigger')?.addEventListener('click', openCmdPalette);
cmdModal?.addEventListener('click', e => { if (e.target === cmdModal) closeCmdPalette(); });

/* ===================== 2. CLI ТЕРМИНАЛ ===================== */
const VFS = {type:'dir', ch:{
  home:{type:'dir', ch:{student:{type:'dir', ch:{
    'process_spawn.c':{type:'file', c:'#include <stdio.h>\n#include <unistd.h>\nint main() {\n    pid_t pid = fork();\n    if (pid == 0) printf("Child process PID: %d\\n", getpid());\n    else printf("Parent process PID: %d, Child: %d\\n", getpid(), pid);\n    return 0;\n}'},
    'notes.txt':{type:'file', c:'Конспект: процессы, потоки, планирование.\nCFS выбирает задачу с минимальным vruntime.\nTLB кэширует трансляции адресов.'},
    'labs':{type:'dir', ch:{'lab1_fork.c':{type:'file', c:'/* см. раздел «Практикум» */'}, 'Makefile':{type:'file', c:'all:\n\tgcc -Wall -o lab1 lab1_fork.c'}}}
  }}}},
  etc:{type:'dir', ch:{'os-release':{type:'file', c:'NAME="OS-EDU Linux"\nVERSION="6.1-edu"\nID=osedu\nPRETTY_NAME="OS-EDU Linux 6.1 (TSTU)"'}, 'hostname':{type:'file', c:'tstu-os'}, 'passwd':{type:'file', c:'root:x:0:0:root:/root:/bin/bash\nstudent:x:1000:1000:Ilyin M.A.:/home/student:/bin/bash'}}},
  proc:{type:'dir', ch:{
    cpuinfo:{type:'file', c:'processor\t: 0\nvendor_id\t: GenuineIntel\nmodel name\t: Intel(R) Core(TM) i7-12700H\ncpu MHz\t\t: 2700.000\ncache size\t: 24576 KB\ncpu cores\t: 4\nflags\t\t: fpu vme pae mmx sse sse2 ht syscall nx lm vmx aes avx2'},
    meminfo:{type:'file', c:'MemTotal:        8146932 kB\nMemFree:         3021448 kB\nMemAvailable:    5480112 kB\nBuffers:          182340 kB\nCached:          2154016 kB\nSwapTotal:       2097148 kB\nSwapFree:        2097148 kB'},
    version:{type:'file', c:'Linux version 6.1.0-edu (gcc 12.2.0) #1 SMP PREEMPT_DYNAMIC'},
    uptime:{type:'file', c:'15432.17 60214.88'}
  }},
  bin:{type:'dir', ch:{bash:{type:'file', c:'ELF'}, ls:{type:'file', c:'ELF'}, ps:{type:'file', c:'ELF'}}},
  dev:{type:'dir', ch:{sda:{type:'file', c:'[block device 8,0]'}, null:{type:'file', c:''}, tty1:{type:'file', c:'[char device 4,1]'}}},
  tmp:{type:'dir', ch:{}}
}};
let cwd = ['home','student'];
let nextPid = 1420;
const procs = [
  {pid:1, ppid:0, user:'root', st:'S', prio:120, nice:0, cmd:'/sbin/init', mem:12, thr:1, pol:'SCHED_NORMAL'},
  {pid:212, ppid:1, user:'root', st:'S', prio:120, nice:0, cmd:'systemd-journald', mem:18, thr:1, pol:'SCHED_NORMAL'},
  {pid:487, ppid:1, user:'root', st:'S', prio:120, nice:0, cmd:'sshd', mem:7, thr:1, pol:'SCHED_NORMAL'},
  {pid:733, ppid:1, user:'root', st:'S', prio:139, nice:19, cmd:'kworker/u8:2', mem:0, thr:1, pol:'SCHED_IDLE'},
  {pid:910, ppid:1, user:'www', st:'S', prio:120, nice:0, cmd:'nginx: worker', mem:24, thr:4, pol:'SCHED_NORMAL'},
  {pid:1002, ppid:487, user:'student', st:'S', prio:120, nice:0, cmd:'-bash', mem:5, thr:1, pol:'SCHED_NORMAL'},
  {pid:1188, ppid:1, user:'root', st:'S', prio:98, nice:0, cmd:'irq/34-nvme0q1', mem:0, thr:1, pol:'SCHED_FIFO'},
  {pid:1305, ppid:1002, user:'student', st:'R', prio:120, nice:0, cmd:'python3 server.py', mem:46, thr:3, pol:'SCHED_NORMAL'}
];
let selPid = 1002;
const hist = store.get('hist', []); let histI = hist.length;
let lastCmd = 'ls';
const out = $('#termOut');
function tprint(html, cls){ const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; out.appendChild(d); out.scrollTop = out.scrollHeight; }
function pathStr(p = cwd){ return '/' + p.join('/'); }
function promptStr(){ const p = pathStr(); return 'student@tstu-os:' + (p.startsWith('/home/student') ? '~' + p.slice(13) : p) + '$'; }
function resolve(path){
  if (!path) return [...cwd];
  let parts = path.startsWith('/') ? [] : [...cwd];
  if (path.startsWith('~')) { parts = ['home','student']; path = path.slice(1); }
  path.split('/').filter(Boolean).forEach(seg => { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); });
  return parts;
}
function nodeAt(parts){ let n = VFS; for (const p of parts){ if (!n || n.type !== 'dir' || !n.ch[p]) return null; n = n.ch[p]; } return n; }
function fmtPerm(n){
  if (n.perm) {
    const bits = d => ((d&4)?'r':'-') + ((d&2)?'w':'-') + ((d&1)?'x':'-');
    const p = String(n.perm).padStart(3,'0');
    return (n.type === 'dir' ? 'd' : '-') + bits(+p[0]) + bits(+p[1]) + bits(+p[2]);
  }
  return n.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--';
}
let topLiveTimer = null;
function stopLiveTop(){ if (topLiveTimer){ clearInterval(topLiveTimer); topLiveTimer = null; } }

const HELP = [
 ['help','список команд'],['ls [-l] [путь]','содержимое каталога'],['cd, pwd','навигация'],['cat <файл>','вывод файла (попробуйте /proc/cpuinfo)'],
 ['mkdir, touch, rm','работа с файлами'],['echo текст [> файл]','вывод/запись'],['stat <файл>','inode и атрибуты'],['ps [-ef]','таблица процессов'],
 ['pstree','дерево процессов'],['top','загрузка системы'],['fork [имя]','создать дочерний процесс (sys_clone)'],['kill [-9] <pid>','отправить сигнал'],
 ['nice -n N <pid>','изменить приоритет'],['wait <pid>','забрать зомби-процесс'],['free, df, uptime, uname -a','сведения о системе'],
 ['gcc file.c -o out','компиляция'],['./spawn','запуск демо-программы с fork()'],['strace <cmd>','трассировка системных вызовов'],['history, clear, whoami, date','прочее']
];
const STRACE = {
  ls:['execve("/bin/ls", ["ls"], 0x7ffd...) = 0','brk(NULL) = 0x55d2a000','openat(AT_FDCWD, ".", O_RDONLY|O_DIRECTORY) = 3','getdents64(3, /* 5 entries */, 32768) = 168','getdents64(3, /* 0 entries */, 32768) = 0','close(3) = 0','write(1, "labs  notes.txt  process_spawn.c\\n", 33) = 33','exit_group(0) = ?'],
  cat:['execve("/bin/cat", ["cat", "notes.txt"], ...) = 0','openat(AT_FDCWD, "notes.txt", O_RDONLY) = 3','fstat(3, {st_mode=S_IFREG|0644, st_size=142}) = 0','read(3, "Конспект: процессы..."..., 131072) = 142','write(1, "Конспект: процессы..."..., 142) = 142','read(3, "", 131072) = 0','close(3) = 0','exit_group(0) = ?'],
  fork:['clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD) = 1421','--- SIGCHLD {si_signo=SIGCHLD, si_code=CLD_EXITED, si_pid=1421} ---','wait4(1421, [{WIFEXITED(s) && WEXITSTATUS(s) == 0}], 0, NULL) = 1421'],
  ps:['execve("/bin/ps", ["ps"], ...) = 0','openat(AT_FDCWD, "/proc", O_RDONLY|O_DIRECTORY) = 3','getdents64(3, ...) = 1024','openat(AT_FDCWD, "/proc/1/stat", O_RDONLY) = 4','read(4, "1 (init) S 0 1 1 0 -1 ..."..., 1024) = 172','close(4) = 0','write(1, "  PID TTY  TIME CMD\\n"..., 120) = 120'],
  kill:['kill(1421, SIGTERM) = 0'],
  echo:['write(1, "...\\n", N) = N','exit_group(0) = ?'],
  default:['execve(...) = 0','brk(NULL) = 0x55d2a000','mmap(NULL, 8192, PROT_READ|PROT_WRITE, MAP_PRIVATE|MAP_ANONYMOUS, -1, 0) = 0x7f4a2100','write(1, ...) = N','exit_group(0) = ?']
};

function runCmd(line){
  stopLiveTop();
  tprint(`<span class="p">${esc(promptStr())}</span> ${esc(line)}`);
  line = line.trim(); if (!line) return;
  hist.push(line); if (hist.length > 100) hist.shift(); store.set('hist', hist); histI = hist.length;
  if (typeof recordDailyActivity === 'function') recordDailyActivity();

  // Background process &
  if (line.endsWith('&') && line.length > 1) {
    const bgCmd = line.slice(0, -1).trim();
    const pid = nextPid++;
    procs.push({pid, ppid:1002, user:'student', st:'R', prio:120, nice:0, cmd:bgCmd, mem:8, thr:1, pol:'SCHED_NORMAL'});
    tprint(`<span class="ok">[1] ${pid}</span>  запущен в фоне: ${esc(bgCmd)}`);
    renderPCB();
    return;
  }

  // Redirection > or >>
  let redirect = null, appendMode = false;
  const mApp = line.match(/^(.*?)\s*>>\s*(\S+)$/);
  const mRed = !mApp && line.match(/^(.*?)\s*>\s*(\S+)$/);
  if (mApp && !line.startsWith('gcc')) { line = mApp[1]; redirect = mApp[2]; appendMode = true; }
  else if (mRed && !line.startsWith('gcc')) { line = mRed[1]; redirect = mRed[2]; }

  // Pipeline support: cmd1 | grep / wc / sort / head
  let pipeRight = null;
  if (line.includes('|')) {
    const parts = line.split('|').map(s => s.trim());
    line = parts[0];
    pipeRight = parts.slice(1);
  }

  const [cmd, ...args] = line.split(/\s+/);
  lastCmd = cmd;
  const captured = [];
  const emit = (t, c) => {
    if (pipeRight || redirect) { captured.push(String(t)); }
    else tprint(esc(t), c);
  };
  const O = emit;

  switch (cmd){
    case 'help': tprint('<span class="ok">Доступные команды OS-EDU shell (поддерживаются |, >, >>, &, chmod, live top):</span>'); HELP.forEach(([a,b]) => tprint(`  <span class="p">${esc(a.padEnd(26))}</span>${esc(b)}`)); break;
    case 'clear': out.innerHTML = ''; break;
    case 'pwd': O(pathStr()); break;
    case 'whoami': O('student'); break;
    case 'hostname': O('tstu-os'); break;
    case 'date': O(new Date().toString()); break;
    case 'uname': O(args.includes('-a') ? 'Linux tstu-os 6.1.0-edu #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux' : 'Linux'); break;
    case 'uptime': O(' ' + new Date().toTimeString().slice(0,8) + ' up 4:17,  1 user,  load average: 0.42, 0.37, 0.31'); break;
    case 'history': hist.forEach((h,i) => O(`${String(i+1).padStart(4)}  ${h}`)); break;
    case 'echo': O(args.join(' ').replace(/^["']|["']$/g,'').replace('$USER','student').replace('$HOME','/home/student').replace('$$', String(1002))); break;
    case 'chmod': {
      if (args.length < 2){ tprint('chmod: использование: chmod 755 <файл>', 'err'); break; }
      const mode = args[0], n = nodeAt(resolve(args[1]));
      if (!n){ tprint(`chmod: нет доступа к '${esc(args[1])}'`, 'err'); break; }
      if (!/^[0-7]{3}$/.test(mode)){ tprint(`chmod: неверный режим '${esc(mode)}' (пример: 755, 644)`, 'err'); break; }
      n.perm = mode;
      tprint(`<span class="ok">Права ${esc(args[1])} изменены на ${mode} (${fmtPerm(n)})</span>`);
      break; }
    case 'ls': {
      const long = args.includes('-l') || args.includes('-la'), target = args.find(a => !a.startsWith('-'));
      const n = nodeAt(resolve(target));
      if (!n){ tprint(`ls: невозможно получить доступ к '${esc(target)}': Нет такого файла или каталога`, 'err'); break; }
      if (n.type === 'file'){ O(target); break; }
      const names = Object.keys(n.ch).sort();
      if (pipeRight || redirect) { names.forEach(k => O(long ? `${fmtPerm(n.ch[k])} 1 student student ${String(n.ch[k].type==='dir'?4096:(n.ch[k].c||'').length).padStart(5)} ${k}` : k)); }
      else if (long){ tprint('итого ' + names.length * 4); names.forEach(k => { const c = n.ch[k]; const size = c.type === 'dir' ? 4096 : (c.c || '').length; tprint(`${fmtPerm(c)} 1 student student ${String(size).padStart(5)} ноя 18 16:20 <span class="${c.type === 'dir' ? 'p' : ''}">${esc(k)}</span>`); }); }
      else tprint(names.map(k => n.ch[k].type === 'dir' ? `<span class="p">${esc(k)}/</span>` : esc(k)).join('   '));
      break; }
    case 'cd': {
      const p = resolve(args[0] || '~'), n = nodeAt(p);
      if (!n) tprint(`bash: cd: ${esc(args[0])}: Нет такого файла или каталога`, 'err');
      else if (n.type !== 'dir') tprint(`bash: cd: ${esc(args[0])}: Это не каталог`, 'err');
      else cwd = p;
      break; }
    case 'cat': {
      if (!args[0]){ tprint('cat: не указан файл', 'err'); break; }
      const n = nodeAt(resolve(args[0]));
      if (!n) tprint(`cat: ${esc(args[0])}: Нет такого файла или каталога`, 'err');
      else if (n.type === 'dir') tprint(`cat: ${esc(args[0])}: Это каталог`, 'err');
      else O(n.c);
      break; }
    case 'mkdir': case 'touch': {
      if (!args[0]){ tprint(cmd + ': пропущен операнд', 'err'); break; }
      const p = resolve(args[0]), name = p.pop(), dir = nodeAt(p);
      if (!dir || dir.type !== 'dir'){ tprint(cmd + ': Нет такого каталога', 'err'); break; }
      if (cmd === 'mkdir'){ if (dir.ch[name]) tprint(`mkdir: невозможно создать каталог «${esc(name)}»: Файл существует`, 'err'); else dir.ch[name] = {type:'dir', ch:{}}; }
      else if (!dir.ch[name]) dir.ch[name] = {type:'file', c:''};
      break; }
    case 'rm': {
      const target = args.find(a => !a.startsWith('-'));
      if (!target){ tprint('rm: пропущен операнд', 'err'); break; }
      const p = resolve(target), name = p.pop(), dir = nodeAt(p);
      if (!dir || !dir.ch[name]) tprint(`rm: невозможно удалить '${esc(target)}': Нет такого файла или каталога`, 'err');
      else if (dir.ch[name].type === 'dir' && !args.includes('-r') && !args.includes('-rf')) tprint(`rm: невозможно удалить '${esc(target)}': Это каталог`, 'err');
      else delete dir.ch[name];
      break; }
    case 'stat': {
      const n = nodeAt(resolve(args[0]));
      if (!n){ tprint('stat: не удалось выполнить stat', 'err'); break; }
      const ino = 1835000 + (args[0] || '').length * 37;
      tprint(`  Файл: ${esc(args[0])}\n Размер: ${n.type === 'dir' ? 4096 : (n.c || '').length}\tБлоков: 8\tБлок В/В: 4096\t${n.type === 'dir' ? 'каталог' : 'обычный файл'}\nInode: <span class="ok">${ino}</span>\tСсылки: 1\nДоступ: (${n.perm || (n.type === 'dir' ? '0755' : '0644')}/${fmtPerm(n)})  Uid: (1000/student)  Gid: (1000/student)\nМодифицирован: 2026-12-01 13:20:11.000000000 +0300`);
      break; }
    case 'ps': {
      const full = args.some(a => /e|aux/.test(a));
      if (pipeRight || redirect) {
        procs.filter(p => full || p.user === 'student').forEach(p => O(`${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${p.st} ${p.cmd}`));
      } else {
        tprint(full ? 'UID        PID  PPID STAT PRI  NI  RSS(MB) CMD' : '  PID TTY          TIME CMD', 'dim');
        procs.filter(p => full || p.user === 'student').forEach(p => tprint(full
          ? `${p.user.padEnd(8)} ${String(p.pid).padStart(5)} ${String(p.ppid).padStart(5)} <span class="${p.st === 'Z' ? 'warn' : p.st === 'R' ? 'ok' : ''}">${p.st.padEnd(4)}</span> ${String(p.prio).padStart(3)} ${String(p.nice).padStart(3)} ${String(p.mem).padStart(8)} ${esc(p.cmd)}${p.st === 'Z' ? ' &lt;defunct&gt;' : ''}`
          : `${String(p.pid).padStart(5)} pts/0    00:00:0${p.pid % 10} ${esc(p.cmd)}${p.st === 'Z' ? ' &lt;defunct&gt;' : ''}`));
      }
      break; }
    case 'pstree': {
      const draw = (pid, pre) => { const ch = procs.filter(p => p.ppid === pid); ch.forEach((p, i) => { const last = i === ch.length - 1; tprint(esc(pre + (last ? '└─' : '├─') + p.cmd.split(' ')[0] + `(${p.pid})`), p.st === 'Z' ? 'warn' : ''); draw(p.pid, pre + (last ? '  ' : '│ ')); }); };
      tprint('init(1)', 'ok'); draw(1, ''); break; }
    case 'top': {
      const box = document.createElement('div');
      box.className = 'live-top-box';
      out.appendChild(box);
      const drawTop = () => {
        const cpuUs = (9 + Math.random() * 14).toFixed(1);
        const rows = [...procs].sort((a,b) => b.mem - a.mem).map(p => `${String(p.pid).padStart(5)} ${p.user.padEnd(8)} ${String(p.prio - 100).padStart(3)} ${String(p.nice).padStart(3)} ${String(p.mem).padStart(4)}M ${p.st} ${(p.st === 'R' ? (6 + Math.random()*8) : (p.mem / 30)).toFixed(1).padStart(5)} ${esc(p.cmd)}`).join('\n');
        box.innerHTML = `<span class="ok">top - ${new Date().toTimeString().slice(0,8)} up 4:17, 1 user, load average: 0.42, 0.37, 0.31  [Live · Esc/новая команда для стоп]</span>\nЗадачи: ${procs.length} всего, ${procs.filter(p=>p.st==='R').length} выполняется, ${procs.filter(p=>p.st==='S').length} спит, ${procs.filter(p=>p.st==='Z').length} зомби · %Cpu(s): ${cpuUs} us\n<span class="dim">  PID USER      PR  NI   RES S  %CPU COMMAND</span>\n${rows}`;
        out.scrollTop = out.scrollHeight;
      };
      drawTop();
      topLiveTimer = setInterval(drawTop, 1200);
      break; }
    case 'free': tprint('              всего     занято   свободно   общая  буф/врем   доступно\nПамять:     8146932    2945340    3021448     8124   2336356    5480112\nПодкачка:   2097148          0    2097148'); break;
    case 'df': tprint('Файл.система   Размер Использовано  Дост Использовано% Cмонтировано в\n/dev/sda1         98G          41G   52G           44% /\ntmpfs            3,9G         1,2M  3,9G            1% /tmp\n/dev/sda2        200G         118G   72G           63% /home'); break;
    case 'fork': case './spawn': {
      const parent = cmd === 'fork' ? 1002 : (nextPid++);
      if (cmd === './spawn'){
        if (!nodeAt(resolve('spawn'))){ tprint('bash: ./spawn: Нет такого файла. Скомпилируйте: gcc process_spawn.c -o spawn', 'err'); break; }
        procs.push({pid:parent, ppid:1002, user:'student', st:'S', prio:120, nice:0, cmd:'./spawn', mem:1, thr:1, pol:'SCHED_NORMAL'});
      }
      const pid = nextPid++;
      procs.push({pid, ppid:parent, user:'student', st:cmd === 'fork' ? 'S' : 'Z', prio:120, nice:0, cmd:args[0] || (cmd === 'fork' ? 'child_task' : 'spawn'), mem:1, thr:1, pol:'SCHED_NORMAL'});
      tprint(`[SYSCALL] sys_clone(SIGCHLD) → создан task_struct PID ${pid} (родитель ${parent}), страницы разделены COW`, 'ok');
      if (cmd === './spawn'){ tprint(`Parent process PID: ${parent}, Child: ${pid}\nChild process PID: ${pid}`); tprint(`Потомок ${pid} завершился, но родитель не вызвал wait() → состояние Z (зомби). Выполните: wait ${pid}`, 'warn'); }
      selPid = pid; renderPCB(); beep('ok');
      break; }
    case 'wait': {
      const pid = +args[0], p = procs.find(x => x.pid === pid);
      if (!p) tprint('wait: pid ' + esc(args[0]) + ' не является потомком', 'err');
      else { procs.splice(procs.indexOf(p), 1); tprint(`waitpid(${pid}) → код завершения 0, запись в таблице процессов освобождена`, 'ok'); renderPCB(); }
      break; }
    case 'kill': {
      const sig9 = args.includes('-9') || args.includes('-KILL');
      const pid = +args.find(a => /^\d+$/.test(a));
      const p = procs.find(x => x.pid === pid);
      if (!pid){ tprint('kill: использование: kill [-9] pid', 'err'); break; }
      if (!p){ tprint(`bash: kill: (${pid}) - Нет такого процесса`, 'err'); break; }
      if (p.user === 'root' && p.pid !== 1002){ tprint(`bash: kill: (${pid}) - Операция не позволена (нужны права root)`, 'err'); beep('err'); break; }
      procs.filter(x => x.ppid === pid).forEach(x => x.ppid = 1);
      procs.splice(procs.indexOf(p), 1);
      tprint(`Процессу ${pid} отправлен сигнал ${sig9 ? 'SIGKILL (9)' : 'SIGTERM (15)'}; потомки переданы init(1)`, 'ok');
      if (selPid === pid) selPid = 1002; renderPCB();
      break; }
    case 'nice': case 'renice': {
      const n = +args[args.indexOf('-n') + 1], pid = +args[args.length - 1], p = procs.find(x => x.pid === pid);
      if (!p || isNaN(n)){ tprint('nice: использование: nice -n N pid', 'err'); break; }
      p.nice = Math.max(-20, Math.min(19, n)); p.prio = 120 + p.nice;
      tprint(`${pid}: старый приоритет 0, новый приоритет ${p.nice} (PRI=${p.prio})`, 'ok'); selPid = pid; renderPCB();
      break; }
    case 'gcc': {
      const src = args.find(a => a.endsWith('.c')), oi = args.indexOf('-o'), outName = oi >= 0 ? args[oi+1] : 'a.out';
      if (!src || !nodeAt(resolve(src))){ tprint(`gcc: error: ${esc(src || '')}: Нет такого файла или каталога\ncompilation terminated.`, 'err'); break; }
      const p = resolve(outName), name = p.pop(); nodeAt(p).ch[name] = {type:'file', c:'ELF 64-bit LSB executable, x86-64'};
      tprint(`[gcc] ${esc(src)} → ${esc(outName)} (ELF 64-bit, 16 КБ)`, 'ok');
      break; }
    case 'strace': {
      const sub = args[0]; if (!sub){ tprint('strace: необходимо указать команду', 'err'); break; }
      (STRACE[sub] || STRACE.default).forEach(l => tprint(esc(l), 'vio'));
      tprint(`+++ exited with 0 +++`, 'dim');
      break; }
    case 'sudo': tprint('student не входит в sudoers. Об этом инциденте будет сообщено.', 'err'); break;
    case 'exit': tprint('logout — сессия не может быть закрыта в учебном режиме', 'warn'); break;
    default: tprint(`${esc(cmd)}: команда не найдена. Введите help`, 'err'); beep('err');
  }
  // Process pipeline stages (grep, wc, sort, head) and redirection (> / >>)
  if (captured.length || pipeRight || redirect) {
    let lines = captured.join('\n').split('\n');
    if (pipeRight) {
      for (const stage of pipeRight) {
        const [pcmd, ...pargs] = stage.split(/\s+/);
        if (pcmd === 'grep') {
          const pat = (pargs[0] || '').replace(/^["']|["']$/g, '').toLowerCase();
          lines = lines.filter(l => l.toLowerCase().includes(pat));
        } else if (pcmd === 'wc') {
          const txt = lines.join('\n');
          const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
          lines = [pargs.includes('-l') ? String(lines.length) : `  ${lines.length}  ${words}  ${txt.length}`];
        } else if (pcmd === 'sort') {
          lines = [...lines].sort();
          if (pargs.includes('-r')) lines.reverse();
        } else if (pcmd === 'head') {
          const n = +(pargs.find(a => /^\d+$/.test(a)) || 5);
          lines = lines.slice(0, n);
        }
      }
    }
    const finalOut = lines.join('\n');
    if (redirect) {
      const p = resolve(redirect), name = p.pop(), dir = nodeAt(p);
      if (dir && dir.type === 'dir') {
        const prev = (appendMode && dir.ch[name] && dir.ch[name].type === 'file') ? (dir.ch[name].c + '\n') : '';
        dir.ch[name] = {type:'file', c: prev + finalOut};
      } else tprint('bash: '+esc(redirect)+': Нет такого каталога','err');
    } else if (pipeRight) {
      lines.forEach(l => tprint(esc(l), 'ok'));
    }
  }
  $('#termPrompt').textContent = promptStr();
}
function renderPCB(){
  $('#procList').innerHTML = procs.map(p => `<div class="proc-item ${p.pid === selPid ? 'sel' : ''}" data-pid="${p.pid}"><span>${p.pid} ${esc(p.cmd.slice(0,20))}</span><span class="${p.st === 'Z' ? 'warn' : ''}" style="color:${p.st === 'R' ? 'var(--green)' : p.st === 'Z' ? 'var(--amber)' : 'var(--muted)'}">${p.st}</span></div>`).join('');
  $$('.proc-item').forEach(el => el.onclick = () => { selPid = +el.dataset.pid; renderPCB(); });
  const p = procs.find(x => x.pid === selPid) || procs[0]; if (!p) return;
  const stName = {R:'TASK_RUNNING (R)', S:'TASK_INTERRUPTIBLE (S)', Z:'EXIT_ZOMBIE (Z)'}[p.st];
  const f = [
    ['PID / PPID', `${p.pid} / ${p.ppid}`], ['Пользователь', p.user], ['Состояние (State)', stName],
    ['Приоритет / nice', `${p.prio} / ${p.nice}`], ['Политика планирования', p.pol],
    ['Виртуальная память', `0x7ffd${(p.pid * 4099).toString(16).slice(0,4)}0000 (${p.mem || 0} MB RSS)`],
    ['Файловые дескрипторы', p.st === 'Z' ? '— (освобождены)' : '0:stdin 1:stdout 2:stderr'],
    ['Потоки', `${p.thr} (LWP ${p.pid})`], ['Регистры', `RIP: 0x7f4a${(p.pid*13).toString(16)} RSP: 0x7ffd${(p.pid*7).toString(16)}`],
    ['Сигналы', 'pending: 0x00000000']
  ];
  $('#pcbFields').innerHTML = f.map(([k,v]) => `<div class="field"><small>${k}</small><b style="color:${/RUNNING|SCHED_FIFO/.test(v) ? 'var(--green)' : /ZOMBIE/.test(v) ? 'var(--amber)' : 'inherit'}">${esc(v)}</b></div>`).join('');
}
const termIn = $('#termIn');
const CMDS = ['help','ls','cd','pwd','cat','echo','mkdir','touch','rm','stat','ps','pstree','top','fork','kill','nice','wait','free','df','uptime','uname','gcc','strace','history','clear','whoami','date'];
termIn.addEventListener('keydown', e => {
  if (e.key === 'Enter'){ runCmd(termIn.value); termIn.value = ''; }
  else if (e.key === 'ArrowUp'){ if (histI > 0) termIn.value = hist[--histI]; e.preventDefault(); }
  else if (e.key === 'ArrowDown'){ termIn.value = histI < hist.length - 1 ? hist[++histI] : (histI = hist.length, ''); e.preventDefault(); }
  else if (e.key === 'Tab'){ e.preventDefault(); const v = termIn.value, parts = v.split(' ');
    if (parts.length === 1){ const m = CMDS.filter(c => c.startsWith(v)); if (m.length === 1) termIn.value = m[0] + ' '; else if (m.length) tprint(m.join('  '), 'dim'); }
    else { const last = parts.pop(), dir = nodeAt(resolve(last.includes('/') ? last.slice(0, last.lastIndexOf('/')) : '')), pre = last.slice(last.lastIndexOf('/') + 1);
      if (dir && dir.type === 'dir'){ const m = Object.keys(dir.ch).filter(k => k.startsWith(pre)); if (m.length === 1){ parts.push(last.slice(0, last.lastIndexOf('/') + 1) + m[0]); termIn.value = parts.join(' '); } else if (m.length) tprint(m.join('  '), 'dim'); } } }
  else if (e.key === 'l' && e.ctrlKey){ e.preventDefault(); out.innerHTML = ''; }
});
$('#termOut').addEventListener('click', () => termIn.focus());
['help','ls -l','cat process_spawn.c','gcc process_spawn.c -o spawn','./spawn','ps -ef','pstree','fork worker','top','cat /proc/meminfo','strace ls','free'].forEach(c => {
  const b = document.createElement('button'); b.textContent = c; b.onclick = () => { runCmd(c); termIn.focus(); }; $('#quickCmds').appendChild(b);
});
$('#straceBtn').onclick = () => { runCmd('strace ' + (lastCmd === 'strace' ? 'ls' : lastCmd)); };

/* ===================== 3. СИМУЛЯТОРЫ ===================== */
function openSim(id){
  $$('[data-sim]').forEach(c => c.classList.toggle('on', c.dataset.sim === id));
  $$('.sim').forEach(s => s.classList.toggle('active', s.id === 'sim-' + id));
  if (curSection === 'sim' && $('#crumbDetail')) $('#crumbDetail').textContent = ($('.sim-tabs .chip.on')?.textContent) || 'Планировщик CPU';
}
$$('[data-sim]').forEach(c => c.onclick = () => { beep('click'); openSim(c.dataset.sim); });
$$('[data-goto-ch]').forEach(b => b.onclick = () => { beep('click'); go('course'); openChapter(b.dataset.gotoCh); window.scrollTo({top:0, behavior:'smooth'}); });

/* ---- CPU ---- */
const PCOL = ['#38bdf8','#10b981','#8b5cf6','#f59e0b','#ec4899','#06b6d4','#f97316','#a3e635'];
let cpuProcs = [{n:'P1',a:0,b:8,p:2},{n:'P2',a:1,b:4,p:1},{n:'P3',a:2,b:9,p:3},{n:'P4',a:3,b:5,p:2},{n:'P5',a:6,b:2,p:1}];
function renderCpuTable(res){
  $('#cpuTable tbody').innerHTML = cpuProcs.map((p,i) => `<tr>
    <td><span class="badge" style="background:${PCOL[i % 8]};color:#0a0e17">${p.n}</span></td>
    <td><input type="number" min="0" value="${p.a}" data-i="${i}" data-k="a" style="width:70px"></td>
    <td><input type="number" min="1" value="${p.b}" data-i="${i}" data-k="b" style="width:70px"></td>
    <td><input type="number" min="1" value="${p.p}" data-i="${i}" data-k="p" style="width:70px"></td>
    <td class="mono val-static" style="color:var(--green)">${res ? res.stat[i].wt : '—'}</td><td class="mono val-static" style="color:var(--amber)">${res ? res.stat[i].tat : '—'}</td><td class="mono val-static">${res ? res.stat[i].rt : '—'}</td>
    <td><button class="btn gray" data-del="${i}" style="padding:2px 9px">✕</button></td></tr>`).join('');
  $$('#cpuTable input').forEach(inp => inp.onchange = () => { cpuProcs[inp.dataset.i][inp.dataset.k] = Math.max(inp.dataset.k === 'a' ? 0 : 1, +inp.value || 0); runCpu(); });
  $$('[data-del]').forEach(b => b.onclick = () => { if (cpuProcs.length > 1){ cpuProcs.splice(+b.dataset.del, 1); runCpu(); } });
}
function schedule(ps, algo, q){
  const n = ps.length, rem = ps.map(p => p.b), fin = Array(n).fill(0), first = Array(n).fill(-1), seg = [];
  const push = (i, s, e) => { const L = seg[seg.length - 1]; if (L && L.i === i && L.e === s) L.e = e; else seg.push({i, s, e}); };
  let t = 0, done = 0, cur = -1;
  if (algo === 'rr'){
    const order = ps.map((p,i) => i).sort((x,y) => ps[x].a - ps[y].a || x - y); let k = 0; const Q = [];
    const admit = () => { while (k < n && ps[order[k]].a <= t) Q.push(order[k++]); };
    admit();
    while (done < n){
      if (!Q.length){ const nt = ps[order[k]].a; push(-1, t, nt); t = nt; admit(); continue; }
      const i = Q.shift(); if (first[i] < 0) first[i] = t;
      const run = Math.min(q, rem[i]); push(i, t, t + run); t += run; rem[i] -= run; admit();
      if (rem[i] > 0) Q.push(i); else { fin[i] = t; done++; }
    }
  } else {
    while (done < n){
      const ready = ps.map((p,i) => i).filter(i => ps[i].a <= t && rem[i] > 0);
      if (!ready.length){ push(-1, t, t + 1); t++; continue; }
      let i;
      if ((algo === 'fcfs' || algo === 'sjf') && cur >= 0 && rem[cur] > 0) i = cur;
      else if (algo === 'fcfs') i = ready.sort((x,y) => ps[x].a - ps[y].a || x - y)[0];
      else if (algo === 'sjf') i = ready.sort((x,y) => ps[x].b - ps[y].b || ps[x].a - ps[y].a)[0];
      else if (algo === 'srtf') i = ready.sort((x,y) => rem[x] - rem[y] || ps[x].a - ps[y].a)[0];
      else i = ready.sort((x,y) => ps[x].p - ps[y].p || ps[x].a - ps[y].a)[0];
      cur = i; if (first[i] < 0) first[i] = t;
      push(i, t, t + 1); t++; rem[i]--; if (!rem[i]){ fin[i] = t; done++; }
    }
  }
  const stat = ps.map((p,i) => ({tat: fin[i] - p.a, wt: fin[i] - p.a - p.b, rt: first[i] - p.a}));
  const busy = ps.reduce((s,p) => s + p.b, 0), start = Math.min(...ps.map(p => p.a));
  return {seg, stat, total:t, util: busy / (t - start) * 100, thr: n / (t - start)};
}
let lastCpu = null;
function runCpu(anim = false){
  const algo = $('#cpuAlgo').value, q = Math.max(1, +$('#cpuQ').value || 1);
  const res = lastCpu = schedule(cpuProcs, algo, q);
  renderCpuTable(res);
  const g = $('#gantt'); g.innerHTML = '';
  res.seg.forEach((s, k) => {
    const d = document.createElement('div');
    d.style.flex = (s.e - s.s); d.title = `${s.i < 0 ? 'Простой' : cpuProcs[s.i].n}: ${s.s}–${s.e} мс`;
    if (s.i < 0){ d.className = 'idle'; d.textContent = 'idle'; } else { d.style.background = PCOL[s.i % 8]; d.textContent = cpuProcs[s.i].n; }
    if (anim){ d.style.opacity = 0; setTimeout(() => { d.style.opacity = 1; beep('click'); }, k * 350); }
    g.appendChild(d);
  });
  const marks = [...new Set(res.seg.flatMap(s => [s.s, s.e]))];
  $('#ganttScale').innerHTML = marks.map(m => `<span style="left:${m / res.total * 100}%">${m}</span>`).join('');
  const avg = k => (res.stat.reduce((s,x) => s + x[k], 0) / res.stat.length).toFixed(2);
  $('#mWT').textContent = avg('wt') + ' мс'; $('#mTAT').textContent = avg('tat') + ' мс';
  $('#mUtil').textContent = res.util.toFixed(1) + '%'; $('#mThr').textContent = res.thr.toFixed(3) + ' пр/мс';
  const expl = {fcfs:'FCFS: процессы обслуживаются строго в порядке поступления, без вытеснения. Длинный процесс в начале задерживает короткие (эффект конвоя).',
    sjf:'SJF: из готовых выбирается процесс с наименьшей длительностью; выполняется до конца. Минимизирует среднее время ожидания.',
    srtf:'SRTF: при поступлении процесса с меньшим оставшимся временем текущий вытесняется.',
    prio:'Priority: всегда выполняется готовый процесс с наивысшим приоритетом (1 — высший), с вытеснением. Возможно голодание низкоприоритетных процессов.',
    rr:`Round Robin: каждый процесс получает квант q = ${q} мс, затем перемещается в конец очереди. Малый квант улучшает отклик, но увеличивает число переключений контекста (здесь: ${res.seg.filter(s => s.i >= 0).length - 1}).`};
  $('#cpuExplain').textContent = expl[algo];
}
$('#cpuRun').onclick = () => { runCpu(); beep('ok'); toast(`✓ CPU (${$('#cpuAlgo').value.toUpperCase()}): WT ${$('#mWT').textContent} · TAT ${$('#mTAT').textContent}`); };
$('#cpuAnim').onclick = () => runCpu(true);
$('#cpuAlgo').onchange = () => runCpu(); $('#cpuQ').onchange = () => runCpu();
$('#cpuAdd').onclick = () => { if (cpuProcs.length >= 8) return toast('Максимум 8 процессов'); cpuProcs.push({n:'P' + (cpuProcs.length + 1), a:cpuProcs.length * 2, b:4, p:2}); runCpu(); };
$('#cpuRand').onclick = () => { const n = 4 + Math.floor(Math.random() * 3); cpuProcs = Array.from({length:n}, (_, i) => ({n:'P' + (i+1), a:Math.floor(Math.random() * 8), b:1 + Math.floor(Math.random() * 9), p:1 + Math.floor(Math.random() * 4)})); runCpu(); };

/* ---- Page replacement ---- */
const PG_ALGO_DESC = {
  fifo: '<b>FIFO (First-In, First-Out):</b> при нехватке кадров вытесняется страница, которая была загружена в ОЗУ раньше всех (принцип очереди).',
  lru: '<b>LRU (Least Recently Used):</b> вытесняется страница, к которой дольше всего не было обращений — хорошее приближение к оптимальному алгоритму.',
  opt: '<b>OPT (алгоритм Белади):</b> теоретический эталон — вытесняется страница, которая не понадобится дольше всех в будущем (или не встретится больше никогда).',
  clock: '<b>Clock («второй шанс»):</b> кадры просматриваются по кругу; страница с R-битом = 1 получает второй шанс (бит сбрасывается в 0), вытесняется первая страница с R = 0.'
};
let pgLastSteps = [], pgSelStep = -1, pgLimit = Infinity, pgAnimTimer = null;

function stopPgAnim(){
  if (pgAnimTimer){ clearInterval(pgAnimTimer); pgAnimTimer = null; }
  if ($('#pgRun')) $('#pgRun').textContent = '▶ Смоделировать';
}

function updatePgMetrics(steps){
  const faults = steps.filter(s => s.fault).length, hits = steps.length - faults;
  $('#pgFaults').textContent = faults;
  $('#pgHits').textContent = hits;
  const h = steps.length ? hits / steps.length : 0;
  $('#pgRate').textContent = (h * 100).toFixed(1) + '%';
  const eat = h * 100 + (1 - h) * 8e6;
  $('#pgEAT').textContent = eat > 1e6 ? (eat / 1e6).toFixed(2) + ' мс' : (eat / 1000).toFixed(1) + ' мкс';
}

function pageSim(ref, F, algo){
  const frames = [], steps = []; let fifoPtr = 0; const last = {}, refBit = []; let hand = 0;
  ref.forEach((pg, t) => {
    let fault = false, repl = -1, hitIdx = -1, evicted = null, reason = '';
    const idx = frames.indexOf(pg);
    if (idx >= 0){
      hitIdx = idx;
      refBit[idx] = 1;
      reason = `Страница <b>${pg}</b> уже находится в <b>Кадре ${idx}</b> → <b>HIT (попадание)</b>, обращение к диску не требуется.`;
    } else {
      fault = true;
      if (frames.length < F){
        frames.push(pg); repl = frames.length - 1; refBit[repl] = 1;
        reason = `Страницы <b>${pg}</b> нет в ОЗУ → <b>Page Fault</b>. Загружена в свободный <b>Кадр ${repl}</b>.`;
      } else {
        if (algo === 'fifo'){
          repl = fifoPtr; evicted = frames[repl]; fifoPtr = (fifoPtr + 1) % F;
          reason = `Страницы <b>${pg}</b> нет в ОЗУ → <b>Page Fault</b>. По <b>FIFO</b> вытеснена самая «старая» страница <b>${evicted}</b> из <b>Кадра ${repl}</b>.`;
        } else if (algo === 'lru'){
          repl = frames.reduce((b, p, i) => last[p] < last[frames[b]] ? i : b, 0);
          evicted = frames[repl];
          reason = `Страницы <b>${pg}</b> нет в ОЗУ → <b>Page Fault</b>. По <b>LRU</b> вытеснена страница <b>${evicted}</b> из <b>Кадра ${repl}</b> (последнее обращение на шаге ${last[evicted] + 1}).`;
        } else if (algo === 'opt'){
          let far = -1;
          frames.forEach((p, i) => { const nx = ref.indexOf(p, t + 1); const d = nx < 0 ? Infinity : nx; if (d > far){ far = d; repl = i; } });
          evicted = frames[repl];
          const nx = ref.indexOf(evicted, t + 1);
          reason = `Страницы <b>${pg}</b> нет в ОЗУ → <b>Page Fault</b>. По <b>OPT</b> вытеснена страница <b>${evicted}</b> из <b>Кадра ${repl}</b> (${nx < 0 ? 'больше не встретится в строке' : 'следующее обращение только на шаге ' + (nx + 1)}).`;
        } else {
          let skipped = 0;
          while (refBit[hand]){ refBit[hand] = 0; hand = (hand + 1) % F; skipped++; }
          repl = hand; evicted = frames[repl]; hand = (hand + 1) % F;
          reason = `Страницы <b>${pg}</b> нет в ОЗУ → <b>Page Fault</b>. По <b>Clock</b> ${skipped ? `сброшен R-бит у ${skipped} стр., затем ` : ''}вытеснена страница <b>${evicted}</b> (R=0) из <b>Кадра ${repl}</b>.`;
        }
        frames[repl] = pg; refBit[repl] = 1;
      }
    }
    last[pg] = t;
    steps.push({step: t + 1, pg, frames:[...frames], fault, repl, hitIdx, evicted, reason});
  });
  return steps;
}

function renderPageView(F){
  const visible = pgLastSteps.slice(0, pgLimit);
  if (!visible.length) return;
  if (pgSelStep < 0 || pgSelStep >= visible.length) pgSelStep = visible.length - 1;
  const labels = `<div class="fcol-labels"><div>Обращение</div>${Array.from({length:F}, (_, i) => `<div>Кадр ${i}</div>`).join('')}<div class="lbl-st">Статус</div><div class="lbl-ev">Вытеснено</div></div>`;
  const cols = visible.map((s, idx) => `<div class="fcol ${idx === pgSelStep ? 'sel' : ''}" data-pgstep="${idx}" title="Шаг ${s.step}: страница ${s.pg}">
    <div class="ref">${s.pg}</div>
    ${Array.from({length:F}, (_, i) => {
      const cls = s.fault && s.repl === i ? 'new' : (!s.fault && s.hitIdx === i ? 'hit-cell' : '');
      return `<div class="cell ${cls}">${s.frames[i] ?? '·'}</div>`;
    }).join('')}
    <div class="st ${s.fault ? 'f' : 'h'}">${s.fault ? 'PF' : 'HIT'}</div>
    <div class="evict ${s.evicted !== null ? 'ev-out' : ''}">${s.evicted !== null ? '← ' + s.evicted : (s.fault ? 'своб.' : '—')}</div>
  </div>`).join('');
  $('#pgFramesView').innerHTML = labels + cols;
  $$('#pgFramesView .fcol').forEach(el => el.onclick = () => { pgSelStep = +el.dataset.pgstep; renderPageView(F); beep('click'); });
  const cur = visible[pgSelStep];
  if ($('#pgStepInfo') && cur){
    $('#pgStepInfo').innerHTML = `<span class="badge mono" style="margin-right:8px">Шаг ${cur.step} / ${pgLastSteps.length}</span> ${cur.reason}`;
  }
  updatePgMetrics(visible);
}

function runPage(resetLimit = true, animate = false){
  stopPgAnim();
  const ref = $('#pgRef').value.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter(n => !isNaN(n));
  const F = Math.max(1, Math.min(8, +$('#pgFrames').value || 3)), algo = $('#pgAlgo').value;
  if (!ref.length) return toast('Введите строку обращений');
  if ($('#pgAlgoDesc')) $('#pgAlgoDesc').innerHTML = PG_ALGO_DESC[algo] || '';
  pgLastSteps = pageSim(ref, F, algo);
  const cmp = $('#pgCompareOut'); if (cmp){ cmp.style.display = 'none'; cmp.innerHTML = ''; }
  if (animate){
    pgLimit = 1; pgSelStep = 0;
    renderPageView(F);
    if ($('#pgRun')) $('#pgRun').textContent = '❚❚ Пауза';
    pgAnimTimer = setInterval(() => {
      if (pgLimit >= pgLastSteps.length){
        stopPgAnim();
        beep('done');
        const pf = pgLastSteps.filter(s => s.fault).length;
        toast(`✓ ${algo.toUpperCase()}: завершено (${pf} PF · ${pgLastSteps.length - pf} HIT)`);
        return;
      }
      pgLimit++;
      pgSelStep = pgLimit - 1;
      renderPageView(F);
      const wrap = $('#pgFramesView'); if (wrap) wrap.scrollLeft = wrap.scrollWidth;
    }, 240);
    return;
  }
  if (resetLimit){ pgLimit = pgLastSteps.length; pgSelStep = pgLastSteps.length - 1; }
  renderPageView(F);
}
$('#pgRun').onclick = () => {
  if (pgAnimTimer){ stopPgAnim(); beep('click'); return; }
  beep('ok');
  runPage(true, true);
};
$('#pgRand')?.addEventListener('click', () => {
  const len = 14 + Math.floor(Math.random() * 7);
  const arr = Array.from({length: len}, () => Math.floor(Math.random() * 8));
  $('#pgRef').value = arr.join(' ');
  beep('click');
  runPage(true, true);
});
$('#pgRef')?.addEventListener('keydown', e => { if (e.key === 'Enter'){ e.preventDefault(); runPage(true, true); } });
$('#pgAlgo').onchange = () => runPage(true, false);
$('#pgFrames').onchange = () => runPage(true, false);
$('#pgStepPrev')?.addEventListener('click', () => {
  stopPgAnim();
  const F = Math.max(1, Math.min(8, +$('#pgFrames').value || 3));
  if (!pgLastSteps.length) runPage(true, false);
  pgLimit = Math.max(1, (pgLimit >= pgLastSteps.length ? pgSelStep : pgLimit - 1));
  pgSelStep = pgLimit - 1;
  renderPageView(F); beep('click');
});
$('#pgStepNext')?.addEventListener('click', () => {
  stopPgAnim();
  const F = Math.max(1, Math.min(8, +$('#pgFrames').value || 3));
  if (!pgLastSteps.length) runPage(true, false);
  if (pgLimit >= pgLastSteps.length) pgLimit = 1;
  else pgLimit = Math.min(pgLastSteps.length, pgLimit + 1);
  pgSelStep = pgLimit - 1;
  renderPageView(F); beep('click');
});
$('#pgStepAll')?.addEventListener('click', () => {
  stopPgAnim();
  const F = Math.max(1, Math.min(8, +$('#pgFrames').value || 3));
  if (!pgLastSteps.length) runPage(true, false);
  pgLimit = pgLastSteps.length; pgSelStep = pgLastSteps.length - 1;
  renderPageView(F); beep('click');
});
$('#pgCompare').onclick = () => {
  const ref = $('#pgRef').value.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter(n => !isNaN(n));
  const F = Math.max(1, Math.min(8, +$('#pgFrames').value || 3));
  if (!ref.length) return toast('Введите строку обращений');
  const algos = [['fifo','FIFO'],['lru','LRU'],['opt','OPT (Белади)'],['clock','Clock (второй шанс)']];
  const rows = algos.map(([id, name]) => {
    const st = pageSim(ref, F, id);
    const pf = st.filter(s => s.fault).length, ht = ref.length - pf;
    return { name, pf, ht, rate: (ht / ref.length * 100).toFixed(1) };
  });
  const bestPf = Math.min(...rows.map(r => r.pf));
  const out = $('#pgCompareOut');
  if (out){
    out.style.display = 'block';
    out.innerHTML = `<div class="table-wrap" style="border:1px solid var(--line2);border-radius:10px;padding:10px;background:var(--bg-elev)">
      <table><thead><tr><th>Алгоритм</th><th>Page Faults (PF)</th><th>Попадания (HIT)</th><th>Hit Ratio</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${r.pf === bestPf ? 'bench-best' : ''}"><td>${r.name}${r.pf === bestPf ? ' ★' : ''}</td><td class="mono val-static" style="color:var(--red)">${r.pf}</td><td class="mono val-static" style="color:var(--green)">${r.ht}</td><td class="mono val-static">${r.rate}%</td></tr>`).join('')}
      </tbody></table></div>`;
  }
  beep('ok');
};

/* ---- Producer / Consumer ---- */
const PC = {N:5, buf:[], empty:5, full:0, mutex:1, item:0, prodBlocked:false, consBlocked:false, auto:null, lost:0};
const PROD_CODE = ['while (true) {','  item = produce_item();','  P(empty);   // ждать свободную ячейку','  P(mutex);   // вход в критическую секцию','  buffer[in] = item;','  V(mutex);','  V(full);    // сигнал потребителю','}'];
const CONS_CODE = ['while (true) {','  P(full);    // ждать заполненную ячейку','  P(mutex);','  item = buffer[out];','  V(mutex);','  V(empty);   // освободить ячейку','  consume_item(item);','}'];
function pcCode(code, hl){ return code.map((l, i) => i === hl ? `<span style="background:color-mix(in srgb,var(--accent) 26%,transparent);color:var(--text);font-weight:700">${esc(l)}</span>` : esc(l)).join('\n'); }
function pcLog(msg, cls = ''){ const l = $('#pcLog'); l.innerHTML += `<div class="${cls}" style="color:${cls === 'err' ? '#ef4444' : cls === 'warn' ? '#f59e0b' : ''}">[${new Date().toTimeString().slice(0,8)}] ${esc(msg)}</div>`; l.scrollTop = l.scrollHeight; }
function pcRender(ph = -1, ch = -1){
  $('#pcBuf').innerHTML = Array.from({length:PC.N}, (_, i) => `<div class="slot ${PC.buf[i] !== undefined ? 'full' : ''}">${PC.buf[i] !== undefined ? '#' + PC.buf[i] : i}</div>`).join('');
  const sync = $('#pcSync').checked;
  $('#pcSem').innerHTML = sync ? `<div>empty = <b style="color:var(--green)">${PC.empty}</b></div><div>full = <b style="color:var(--accent2)">${PC.full}</b></div><div>mutex = <b style="color:var(--amber)">${PC.mutex}</b></div><div>Производитель: <b>${PC.prodBlocked ? '<span style="color:#ef4444">BLOCKED</span>' : 'READY'}</b></div><div>Потребитель: <b>${PC.consBlocked ? '<span style="color:#ef4444">BLOCKED</span>' : 'READY'}</b></div>` : `<div style="color:#ef4444">Синхронизация отключена — семафоры не используются</div><div>Потеряно/испорчено: <b style="color:#ef4444">${PC.lost}</b></div>`;
  $('#pcProdCode').innerHTML = pcCode(PROD_CODE, ph); $('#pcConsCode').innerHTML = pcCode(CONS_CODE, ch);
}
function pcProduce(){
  const sync = $('#pcSync').checked, item = ++PC.item;
  if (sync){
    if (PC.empty === 0){ PC.prodBlocked = true; pcLog(`Производитель: P(empty) — буфер полон, поток заблокирован`, 'warn'); pcRender(2); beep('err'); return; }
    PC.empty--; PC.buf[PC.buf.findIndex((x, i) => x === undefined) >= 0 ? PC.buf.findIndex(x => x === undefined) : PC.buf.length] = item;
    PC.full++; pcLog(`Производитель: P(empty) → P(mutex) → buffer ← #${item} → V(mutex) → V(full)`);
    if (PC.consBlocked){ PC.consBlocked = false; pcLog('Потребитель разбужен операцией V(full)', 'warn'); }
    pcRender(4); beep('ok');
  } else {
    const free = PC.buf.findIndex(x => x === undefined);
    if (free < 0 && PC.buf.length >= PC.N){ const k = Math.floor(Math.random() * PC.N); pcLog(`ГОНКА! Производитель перезаписал ячейку ${k} (#${PC.buf[k]} потерян)`, 'err'); PC.buf[k] = item; PC.lost++; beep('err'); }
    else PC.buf[free >= 0 ? free : PC.buf.length] = item, pcLog(`Производитель записал #${item} без синхронизации`);
    pcRender(4);
  }
}
function pcConsume(){
  const sync = $('#pcSync').checked;
  const idx = PC.buf.findIndex(x => x !== undefined);
  if (sync){
    if (PC.full === 0){ PC.consBlocked = true; pcLog('Потребитель: P(full) — буфер пуст, поток заблокирован', 'warn'); pcRender(-1, 1); beep('err'); return; }
    const it = PC.buf[idx]; PC.buf[idx] = undefined; PC.full--; PC.empty++;
    pcLog(`Потребитель: P(full) → P(mutex) → взят #${it} → V(mutex) → V(empty)`);
    if (PC.prodBlocked){ PC.prodBlocked = false; pcLog('Производитель разбужен операцией V(empty)', 'warn'); }
    pcRender(-1, 3); beep('click');
  } else {
    if (idx < 0){ pcLog('ГОНКА! Потребитель прочитал мусор из пустой ячейки', 'err'); PC.lost++; beep('err'); }
    else { pcLog(`Потребитель взял #${PC.buf[idx]} без синхронизации`); PC.buf[idx] = undefined; }
    pcRender(-1, 3);
  }
}
function pcReset(){ clearInterval(PC.auto); PC.auto = null; $('#pcAuto').textContent = '⏵ Автозапуск'; Object.assign(PC, {buf:[], empty:PC.N, full:0, mutex:1, item:0, prodBlocked:false, consBlocked:false, lost:0}); $('#pcLog').innerHTML = ''; pcRender(); pcLog('Буфер инициализирован: empty = 5, full = 0, mutex = 1'); }
$('#pcProd').onclick = pcProduce; $('#pcCons').onclick = pcConsume; $('#pcReset').onclick = pcReset; $('#pcSync').onchange = pcReset;
$('#pcAuto').onclick = () => {
  if (PC.auto){ clearInterval(PC.auto); PC.auto = null; $('#pcAuto').textContent = '⏵ Автозапуск'; return; }
  $('#pcAuto').textContent = '❚❚ Пауза';
  PC.auto = setInterval(() => (Math.random() < 0.55 ? pcProduce : pcConsume)(), 800);
};

/* ---- Banker ---- */
const BANK_DEF = {alloc:[[0,1,0],[2,0,0],[3,0,2],[2,1,1],[0,0,2]], max:[[7,5,3],[3,2,2],[9,0,2],[2,2,2],[4,3,3]], avail:[3,3,2]};
let bank = JSON.parse(JSON.stringify(BANK_DEF));
function bankLog(m, c){ const l = $('#bankLog'); l.innerHTML += `<div style="color:${c || ''}">${esc(m)}</div>`; l.scrollTop = l.scrollHeight; }
function renderBank(hl = []){
  const R = ['A','B','C'];
  let h = `<tr><th>Процесс</th><th colspan="3">Allocation</th><th colspan="3">Max</th><th colspan="3">Need</th></tr><tr><th></th>${R.map(r => `<th>${r}</th>`).join('').repeat(3)}</tr>`;
  bank.alloc.forEach((row, i) => {
    const need = bank.max[i].map((m, j) => m - row[j]);
    h += `<tr style="${hl.includes(i) ? 'background:#10b98122' : ''}"><td><b>P${i}</b></td>${row.map((v, j) => `<td><input type="number" min="0" value="${v}" data-m="alloc" data-i="${i}" data-j="${j}"></td>`).join('')}${bank.max[i].map((v, j) => `<td><input type="number" min="0" value="${v}" data-m="max" data-i="${i}" data-j="${j}"></td>`).join('')}${need.map(v => `<td class="mono val-static" style="color:${v < 0 ? '#ef4444' : 'var(--amber)'}">${v}</td>`).join('')}</tr>`;
  });
  $('#bankTable').innerHTML = h;
  $('#bankAvail').innerHTML = bank.avail.map((v, j) => `${R[j]}=<input type="number" min="0" value="${v}" data-av="${j}" style="width:50px">`).join(' ');
  $$('#bankTable input').forEach(inp => inp.onchange = () => { bank[inp.dataset.m][inp.dataset.i][inp.dataset.j] = Math.max(0, +inp.value || 0); renderBank(); });
  $$('[data-av]').forEach(inp => inp.onchange = () => { bank.avail[inp.dataset.av] = Math.max(0, +inp.value || 0); });
  const prevReqP = $('#bankReqP').value;
  $('#bankReqP').innerHTML = bank.alloc.map((_, i) => `<option value="${i}">P${i}</option>`).join('');
  if (prevReqP !== '' && +prevReqP < bank.alloc.length) $('#bankReqP').value = prevReqP;
  if (!$('#bankReqV').innerHTML) $('#bankReqV').innerHTML = R.map((r, j) => `${r}<input type="number" min="0" value="${[1,0,2][j]}" data-rq="${j}" style="width:46px">`).join(' ');
}
function safety(st, verbose){
  const n = st.alloc.length, work = [...st.avail], finish = Array(n).fill(false), seq = [];
  const need = st.max.map((r, i) => r.map((m, j) => m - st.alloc[i][j]));
  if (need.some(r => r.some(v => v < 0))){ if (verbose) bankLog('Ошибка: Allocation превышает Max', '#ef4444'); return null; }
  let progress = true;
  while (progress){
    progress = false;
    for (let i = 0; i < n; i++){
      if (!finish[i] && need[i].every((v, j) => v <= work[j])){
        if (verbose) bankLog(`P${i}: Need [${need[i]}] ≤ Work [${work}] → выполняется, освобождает [${st.alloc[i]}]`);
        st.alloc[i].forEach((v, j) => work[j] += v); finish[i] = true; seq.push(i); progress = true;
      }
    }
  }
  return finish.every(Boolean) ? seq : null;
}
$('#bankRun').onclick = () => {
  $('#bankLog').innerHTML = ''; bankLog(`Work = Available = [${bank.avail}]`);
  const seq = safety(JSON.parse(JSON.stringify(bank)), true);
  if (seq){ bankLog(`✓ Система в БЕЗОПАСНОМ состоянии. Последовательность: ⟨${seq.map(i => 'P' + i).join(', ')}⟩`, '#10b981'); renderBank(seq); beep('done'); }
  else { bankLog('✗ Состояние НЕБЕЗОПАСНО — возможна взаимоблокировка!', '#ef4444'); beep('err'); }
};
$('#bankReset').onclick = () => { bank = JSON.parse(JSON.stringify(BANK_DEF)); $('#bankLog').innerHTML = ''; renderBank(); bankLog('Загружен пример: 5 процессов, 3 типа ресурсов (A=10, B=5, C=7)'); };
$('#bankReq').onclick = () => {
  const p = +$('#bankReqP').value, req = $$('[data-rq]').map(i => +i.value || 0);
  const need = bank.max[p].map((m, j) => m - bank.alloc[p][j]);
  $('#bankLog').innerHTML = ''; bankLog(`Request(P${p}) = [${req}]`);
  if (req.some((v, j) => v > need[j])) return bankLog('Отказ: запрос превышает заявленную потребность Need', '#ef4444');
  if (req.some((v, j) => v > bank.avail[j])) return bankLog('Ресурсов недостаточно: процесс переводится в ожидание', '#f59e0b');
  const trial = JSON.parse(JSON.stringify(bank));
  req.forEach((v, j) => { trial.avail[j] -= v; trial.alloc[p][j] += v; });
  const seq = safety(JSON.parse(JSON.stringify(trial)), true);
  if (seq){ bank = trial; renderBank(seq); bankLog(`✓ Запрос удовлетворён. Безопасная последовательность: ⟨${seq.map(i => 'P' + i).join(', ')}⟩`, '#10b981'); beep('done'); }
  else { bankLog('✗ Запрос отклонён: система перешла бы в небезопасное состояние', '#ef4444'); beep('err'); }
};

/* ---- MMU ---- */
let PT = [], TLB = [], mmuClock = 0;
function mmuInit(){
  const frames = [...Array(32).keys()].sort(() => Math.random() - 0.5);
  PT = Array.from({length:16}, (_, i) => ({valid: i < 11 || Math.random() < 0.3, frame: frames[i], rw: Math.random() < 0.7 ? 'RW' : 'R', dirty: Math.random() < 0.3}));
  PT[3] = {valid:true, frame:7, rw:'RW', dirty:false};
  TLB = [{p:0, f:PT[0].frame, t:0},{p:5, f:PT[5].frame, t:0}];
  mmuRender();
}
function mmuRender(hp = -1, tlbHit = false){
  $('#tlbTable').innerHTML = '<tr><th>Страница</th><th>Кадр</th><th>LRU</th></tr>' + Array.from({length:4}, (_, i) => TLB[i] ? `<tr class="${tlbHit && TLB[i].p === hp ? 'hit' : ''}"><td>${TLB[i].p}</td><td>${TLB[i].f}</td><td>${TLB[i].t}</td></tr>` : '<tr><td>—</td><td>—</td><td>—</td></tr>').join('');
  $('#ptTable').innerHTML = '<tr><th>Стр.</th><th>Кадр</th><th>Valid</th><th>Права</th><th>Dirty</th></tr>' + PT.map((e, i) => `<tr class="${i === hp ? (e.valid ? 'hit' : 'bad') : ''}"><td>${i}</td><td>${e.valid ? e.frame : '—'}</td><td>${e.valid ? '1' : '<span style="color:#ef4444">0</span>'}</td><td>${e.rw}</td><td>${e.dirty ? 1 : 0}</td></tr>`).join('');
}
function mmuLog(m, c){ const l = $('#mmuLog'); l.innerHTML += `<div style="color:${c || ''}">${esc(m)}</div>`; l.scrollTop = l.scrollHeight; }
function mmuGo(){
  const size = +$('#mmuPage').value, bits = Math.log2(size);
  let va = parseInt($('#mmuAddr').value.replace(/^0x/i, ''), 16);
  if (isNaN(va)) return toast('Введите адрес в шестнадцатеричном виде');
  const maxVA = 16 * size;
  if (va >= maxVA){ mmuLog(`Адрес 0x${va.toString(16)} вне адресного пространства (0..0x${(maxVA-1).toString(16)}) → Segmentation fault (SIGSEGV)`, '#ef4444'); beep('err'); return; }
  const p = Math.floor(va / size), d = va % size; mmuClock++;
  let tl = TLB.find(e => e.p === p), hit = !!tl, f, fault = false;
  if (hit){ f = tl.f; tl.t = mmuClock; mmuLog(`TLB hit: страница ${p} → кадр ${f} (1 обращение к памяти)`, '#10b981'); }
  else {
    mmuLog(`TLB miss: обращение к таблице страниц, запись ${p}`, '#f59e0b');
    if (!PT[p].valid){
      fault = true; const used = PT.filter(e => e.valid).map(e => e.frame); let nf = 0; while (used.includes(nf)) nf++;
      PT[p] = {valid:true, frame:nf, rw:'RW', dirty:false};
      mmuLog(`PAGE FAULT: страница ${p} отсутствует в памяти → обработчик загружает её с диска в кадр ${nf}`, '#ef4444'); beep('err');
    }
    f = PT[p].frame;
    if (TLB.length >= 4){ const v = TLB.reduce((a, b) => a.t < b.t ? a : b); TLB.splice(TLB.indexOf(v), 1); mmuLog(`TLB: вытеснена запись страницы ${v.p} (LRU)`); }
    TLB.push({p, f, t:mmuClock});
  }
  const pa = f * size + d, hex = n => '0x' + n.toString(16).toUpperCase();
  $('#mmuFlow').innerHTML = `<div class="mmu-box" style="border-color:var(--accent2)"><small>Виртуальный адрес</small><b>${hex(va)}</b><small>${va.toString(2).padStart(bits + 4, '0').replace(new RegExp(`(.{4})(.{${bits}})$`), '$1 $2')}</small></div><span class="arrow">→</span>
    <div class="mmu-box"><small>Номер страницы p</small><b style="color:var(--violet)">${p}</b><small>старшие 4 бита</small></div>
    <div class="mmu-box"><small>Смещение d</small><b style="color:var(--amber)">${hex(d)}</b><small>младшие ${bits} бит</small></div><span class="arrow">→</span>
    <div class="mmu-box" style="border-color:${hit ? 'var(--green)' : fault ? 'var(--red)' : 'var(--amber)'}"><small>${hit ? 'TLB HIT' : fault ? 'PAGE FAULT → загрузка' : 'TLB MISS → таблица'}</small><b>кадр ${f}</b><small>${f} × ${size} + d</small></div><span class="arrow">→</span>
    <div class="mmu-box" style="border-color:var(--green)"><small>Физический адрес</small><b style="color:var(--green)">${hex(pa)}</b><small>${pa} (dec)</small></div>`;
  mmuLog(`VA ${hex(va)} = (p=${p}, d=${hex(d)}) → PA ${hex(pa)}`);
  mmuRender(p, hit);
}
$('#mmuGo').onclick = mmuGo;
$('#mmuRand').onclick = () => { const size = +$('#mmuPage').value; $('#mmuAddr').value = '0x' + Math.floor(Math.random() * 16 * size).toString(16).toUpperCase(); mmuGo(); };
$('#mmuPage').onchange = () => { mmuInit(); $('#mmuLog').innerHTML = ''; mmuLog('Размер страницы изменён, таблицы переинициализированы'); };

/* ===================== 4. ПРАКТИКУМ ===================== */
let curLab = 1; const labPassed = new Set(store.get('labs', [])); const labCode = store.get('labCode', {});
function renderLabList(){
  $('#labList').innerHTML = LABS.map(l => `<div class="lab-item ${l.id === curLab ? 'cur' : ''}" data-lab="${l.id}">${labPassed.has(l.id) ? '✓' : l.id === curLab ? '▶' : '○'} ${esc(l.title)}<div class="lvl">Уровень: ${l.lvl}${labPassed.has(l.id) ? ' · сдано' : ''}</div></div>`).join('')
    + `<p class="small muted" style="margin-top:10px">Сдано: ${labPassed.size} из ${LABS.length}</p>`;
  $$('.lab-item').forEach(el => el.onclick = () => openLab(+el.dataset.lab));
}
function openLab(id){
  curLab = id; const l = LABS.find(x => x.id === id);
  $('#labTitle').textContent = l.title; $('#labTask').innerHTML = l.task; $('#labFile').textContent = l.file;
  $('#labEditor').value = labCode[id] || l.tpl;
  $('#labHintBox').classList.remove('open'); $('#labHintBox').textContent = '💡 ' + l.hint;
  $('#labConsole').innerHTML = '<span class="muted">$ консоль компиляции… Нажмите «gcc + автотесты»</span>';
  renderLabList();
}
function runLab(){
  const l = LABS.find(x => x.id === curLab), code = $('#labEditor').value; labCode[curLab] = code; store.set('labCode', labCode);
  const c = $('#labConsole'); const lines = [`<span style="color:var(--accent2)">$ gcc -Wall -Wextra ${l.file} -o lab${l.id}${l.id === 4 ? ' -lpthread' : ''}</span>`];
  const open = (code.match(/{/g) || []).length, close = (code.match(/}/g) || []).length, par = (code.match(/\(/g) || []).length - (code.match(/\)/g) || []).length;
  if (open !== close || par !== 0 || /\/\*\s*TODO[^*]*\*\/\s*;/.test(code)){
    lines.push(`<span style="color:#ef4444">${l.file}: error: ${open !== close ? "expected '}' at end of input" : par ? "expected ')' before ';' token" : 'expected expression before \';\' token'}</span>`, '<span style="color:#ef4444">compilation terminated.</span>');
    c.innerHTML = lines.join('\n'); beep('err'); return;
  }
  lines.push('<span style="color:#10b981">Компиляция успешна (0 errors, 0 warnings)</span>', '', '<b>Автотесты:</b>');
  let pass = 0;
  l.tests.forEach((t, i) => { const ok = t.r.test(code); if (ok) pass++; lines.push(`[TEST ${i + 1}] ${esc(t.n).padEnd(52, '.')} <span style="color:${ok ? '#10b981' : '#ef4444'}">${ok ? 'PASS' : 'FAIL'}</span>`); });
  const all = pass === l.tests.length, pct = Math.round(pass / l.tests.length * 100);
  lines.push('', `<span style="color:var(--accent2)">$ ./lab${l.id}</span>`, esc(all ? l.out : (l.bad || 'Segmentation fault (core dumped)')));
  lines.push('', `<b style="color:${all ? '#10b981' : '#f59e0b'}">=> ИТОГ: ${pass}/${l.tests.length} тестов (${pct}%) — ${all ? 'работа принята. Оценка: «Отлично»' : 'доработайте решение'}</b>`);
  c.innerHTML = lines.join('\n');
  if (all){ labPassed.add(curLab); store.set('labs', [...labPassed]); renderLabList(); beep('done'); toast(l.title.split('.')[0] + ' сдана!'); } else beep('err');
}
$('#labRun').onclick = runLab;
$('#labHint').onclick = () => $('#labHintBox').classList.toggle('open');
$('#labReset').onclick = () => { const l = LABS.find(x => x.id === curLab); $('#labEditor').value = l.tpl; delete labCode[curLab]; store.set('labCode', labCode); };
$('#labSolution').onclick = () => { if (confirm('Подставить эталонное решение? Попробуйте сначала решить самостоятельно.')) $('#labEditor').value = LABS.find(x => x.id === curLab).sol; };
$('#labEditor').addEventListener('keydown', e => {
  if (e.key === 'Tab'){ e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '    ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 4; }
  if (e.key === 'Enter' && e.ctrlKey){ e.preventDefault(); runLab(); }
});

/* ===================== 5. ТЕСТИРОВАНИЕ ===================== */
const T = {qs:[], ans:[], cur:0, timer:null, left:0};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function testBegin(){
  T.qs = shuffle(QUIZ).map(q => { const order = shuffle(q.o.map((_, i) => i)); return {q:q.q, o:order.map(i => q.o[i]), a:order.indexOf(q.a)}; });
  T.ans = Array(T.qs.length).fill(-1); T.cur = 0; T.left = 25 * 60;
  $('#testStart').style.display = 'none'; $('#testResult').style.display = 'none'; $('#testRun').style.display = '';
  clearInterval(T.timer); T.timer = setInterval(() => { T.left--; renderTimer(); if (T.left <= 0) testFinish(); }, 1000);
  renderTimer(); renderQ();
}
function renderTimer(){ $('#timer').textContent = '⏱ ' + String(Math.floor(T.left / 60)).padStart(2, '0') + ':' + String(T.left % 60).padStart(2, '0'); }
function renderQ(){
  const q = T.qs[T.cur], answered = T.ans.filter(a => a >= 0).length;
  $('#qNum').textContent = `Вопрос ${T.cur + 1} из ${T.qs.length} · отвечено ${answered}`;
  $('#qBar').style.width = (answered / T.qs.length * 100) + '%';
  $('#qText').textContent = q.q;
  $('#qOpts').innerHTML = q.o.map((o, i) => `<button class="option ${T.ans[T.cur] === i ? 'sel' : ''}" data-o="${i}">${'ABCD'[i]}) ${esc(o)}</button>`).join('');
  $$('.option').forEach(b => b.onclick = () => { T.ans[T.cur] = +b.dataset.o; beep('click'); renderQ(); });
  $('#qGrid').innerHTML = T.qs.map((_, i) => `<button class="${T.ans[i] >= 0 ? 'ans' : ''} ${i === T.cur ? 'cur' : ''}" data-q="${i}">${i + 1}</button>`).join('');
  $$('[data-q]').forEach(b => b.onclick = () => { T.cur = +b.dataset.q; renderQ(); });
  $('#qPrev').disabled = T.cur === 0; $('#qNext').textContent = T.cur === T.qs.length - 1 ? 'Завершить ✓' : 'Далее →';
}
function testFinish(){
  const left = T.ans.filter(a => a < 0).length;
  if (T.left > 0 && left && !confirm(`Не отвечено вопросов: ${left}. Завершить тест?`)) return;
  clearInterval(T.timer);
  const right = T.qs.filter((q, i) => T.ans[i] === q.a).length, pct = Math.round(right / T.qs.length * 100);
  const grade = pct >= 90 ? 'Отлично' : pct >= 80 ? 'Хорошо' : pct >= 70 ? 'Удовлетворительно' : null;
  const name = $('#certName').value.trim() || 'Студент';
  store.set('testBest', Math.max(store.get('testBest', 0), pct));
  $('#testRun').style.display = 'none'; const r = $('#testResult'); r.style.display = '';
  r.innerHTML = (grade ? `<div class="cert" id="cert">
      <img src="icons/test.svg" width="72" alt="">
      <h2>★ ЭЛЕКТРОННЫЙ СЕРТИФИКАТ ★</h2>
      <p class="muted">Настоящий документ подтверждает, что</p>
      <div class="name">${esc(name)}</div>
      <p>успешно прошёл(а) итоговое тестирование по курсу<br><b>«Операционные системы»</b></p>
      <p style="margin-top:10px">Результат: <b>${right} из ${T.qs.length} (${pct}%)</b></p>
      <div class="grade">Оценка: «${grade}»</div>
      <p class="small muted" style="margin-top:14px">ФГБОУ ВО «ТГТУ», кафедра САПР · ${new Date().toLocaleDateString('ru-RU')} · № OS-${Date.now().toString(36).toUpperCase()}</p>
    </div>` : `<div class="card" style="max-width:720px;margin:20px auto;text-align:center;border-color:#ef4444"><h2 style="color:#ef4444">Тест не пройден</h2><p>Результат: <b>${right} из ${T.qs.length} (${pct}%)</b>. Необходимо не менее 70%.</p><p class="muted">Повторите материал курса и попробуйте снова.</p></div>`)
    + `<div class="row" style="justify-content:center;margin:10px 0 20px"><button class="btn" id="retry">Пройти заново</button>${grade ? '<button class="btn ghost" id="printCert">🖨 Печать сертификата</button>' : ''}</div>
    <div class="card"><h3 style="margin-top:0">Разбор ответов</h3>${T.qs.map((q, i) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${i + 1}. ${esc(q.q)}</b><br><span style="color:${T.ans[i] === q.a ? 'var(--green)' : '#ef4444'}">${T.ans[i] === q.a ? '✓' : '✗'} Ваш ответ: ${T.ans[i] >= 0 ? esc(q.o[T.ans[i]]) : '— нет ответа'}</span>${T.ans[i] !== q.a ? `<br><span class="muted">Правильно: ${esc(q.o[q.a])}</span>` : ''}</div>`).join('')}</div>`;
  $('#retry').onclick = testBegin;
  if (grade){ $('#printCert').onclick = () => { const w = window.open('', '_blank'); w.document.write(`<html><head><title>Сертификат</title><link rel="stylesheet" href="${location.href.replace(/[^/]*$/, '')}css/style.css"></head><body style="padding:30px">${$('#cert').outerHTML}<script>setTimeout(()=>print(),600)<\/script></body></html>`); w.document.close(); }; beep('done'); }
  else beep('err');
}
$('#testBegin').onclick = testBegin;
$('#qPrev').onclick = () => { if (T.cur > 0){ T.cur--; renderQ(); } };
$('#qNext').onclick = () => { if (T.cur < T.qs.length - 1){ T.cur++; renderQ(); } else testFinish(); };
$('#qFinish').onclick = testFinish;

/* ===================== 6. СПРАВОЧНИК ===================== */
const CAT_COL = {'Процессы':'#38bdf8','Планирование':'#8b5cf6','Память':'#10b981','IPC':'#ec4899','Синхронизация':'#f59e0b','Файлы':'#06b6d4','Ввод-вывод':'#f97316','Безопасность':'#ef4444'};
let glCat = 'Все';
function renderGloss(){
  const cats = ['Все', ...Object.keys(CAT_COL)];
  $('#glCats').innerHTML = cats.map(c => `<button class="chip ${c === glCat ? 'on' : ''}" data-cat="${c}">${c} (${c === 'Все' ? GLOSSARY.length : GLOSSARY.filter(g => g.c === c).length})</button>`).join('');
  $$('[data-cat]').forEach(b => b.onclick = () => { glCat = b.dataset.cat; renderGloss(); });
  const q = $('#glSearch').value.trim().toLowerCase();
  const list = GLOSSARY.filter(g => (glCat === 'Все' || g.c === glCat) && (!q || (g.t + ' ' + g.d).toLowerCase().includes(q)));
  $('#glGrid').innerHTML = list.length ? list.map(g => `<div class="term-card" style="border-left-color:${CAT_COL[g.c]}"><div class="cat" style="color:${CAT_COL[g.c]}">${g.c}</div><h4>${esc(g.t)}</h4><p>${esc(g.d)}</p><button class="more">Пример →</button><pre>${esc(g.e)}</pre></div>`).join('') : '<p class="muted">Ничего не найдено.</p>';
  $$('.term-card .more').forEach(b => b.onclick = () => { const c = b.parentElement; c.classList.toggle('open'); b.textContent = c.classList.contains('open') ? 'Скрыть ↑' : 'Пример →'; });
}
$('#glSearch').addEventListener('input', renderGloss);

/* ===================== 7. НАСТРОЙКИ И ТЕМА ДЕНЬ/НОЧЬ ===================== */
function applySettings(){
  document.documentElement.setAttribute('data-theme', settings.theme);
  document.documentElement.setAttribute('data-accent', settings.accent || 'emerald');
  document.body.classList.toggle('light', settings.theme === 'light');
  document.documentElement.style.setProperty('--fs', settings.font + 'px');
  if ($('#setTheme')) $('#setTheme').value = settings.theme;
  if ($('#setAccent')) $('#setAccent').value = settings.accent || 'emerald';
  $$('#accentDots .adot').forEach(b => b.classList.toggle('on', b.dataset.acc === (settings.accent || 'emerald')));
  if ($('#setFont')) $('#setFont').value = String(settings.font);
  if ($('#setRate')) $('#setRate').value = String(settings.rate.toFixed(1));
  if ($('#setSound')) $('#setSound').checked = settings.sound;
  store.set('settings', settings);
  if (typeof window._redrawDiskCanvas === 'function') window._redrawDiskCanvas();
}
function setAccent(acc){
  settings.accent = acc;
  applySettings();
  beep('click');
  const names = {emerald:'Emerald Lab', violet:'Violet Pulse', copper:'Sunset Copper'};
  toast('🎨 Цветовой акцент: ' + (names[acc] || acc));
}
$$('#accentDots .adot').forEach(b => b.addEventListener('click', () => setAccent(b.dataset.acc)));
if ($('#setAccent')) $('#setAccent').onchange = e => setAccent(e.target.value);

function toggleTheme(ev){
  const doSwitch = () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    applySettings();
  };
  if (typeof runViewTransitionTheme === 'function') runViewTransitionTheme(ev, doSwitch);
  else doSwitch();
  beep('click');
  toast(settings.theme === 'light' ? '☀ Включён дневной режим (Warm Alabaster)' : '☾ Включён ночной режим (Obsidian Emerald)');
  unlockAch('theme');
}
$('#themeToggle')?.addEventListener('click', e => toggleTheme(e));
$('#setTheme').onchange = e => { settings.theme = e.target.value; applySettings(); unlockAch('theme'); };
$('#setFont').onchange = e => { settings.font = +e.target.value; applySettings(); };
$('#setRate').onchange = e => { settings.rate = +e.target.value; applySettings(); };
$('#setSound').onchange = e => { settings.sound = e.target.checked; applySettings(); beep('ok'); };
$('#setResetProgress').onclick = () => {
  if (!confirm('Сбросить прогресс курса, лабораторных, достижений и историю терминала?')) return;
  doneSet.clear(); labPassed.clear(); achSet.clear();
  store.set('done', []); store.set('labs', []); store.set('labCode', {}); store.set('hist', []); store.set('ach', []);
  renderTOC(); renderLabList(); renderAchievements(); openChapter(allChapters[0].id);
  toast('Прогресс сброшен');
};

/* ===================== SIDEBAR, ZEN MODE & UI EFFECTS ===================== */
function toggleSidebar(){
  const collapsed = document.body.classList.toggle('sidebar-collapsed');
  store.set('sidebarCollapsed', collapsed);
  beep('click');
}
if (store.get('sidebarCollapsed', false)) document.body.classList.add('sidebar-collapsed');
$('#sidebarToggle')?.addEventListener('click', toggleSidebar);

$('#mobileMenuBtn')?.addEventListener('click', () => {
  document.body.classList.toggle('mobile-nav-open');
  $('#sidebarBackdrop')?.classList.toggle('show');
});
$('#sidebarBackdrop')?.addEventListener('click', () => {
  document.body.classList.remove('mobile-nav-open');
  $('#sidebarBackdrop')?.classList.remove('show');
});

function toggleZen(){
  const on = document.body.classList.toggle('zen-mode');
  beep('click');
  toast(on ? '🧘 Режим фокуса (Zen Mode) включён · Esc для выхода' : 'Выход из режима фокуса');
}
$('#zenToggle')?.addEventListener('click', toggleZen);

/* Reading scroll progress bar */
window.addEventListener('scroll', () => {
  const rp = $('#readProgress');
  if (!rp) return;
  const h = document.documentElement.scrollHeight - window.innerHeight;
  rp.style.width = h > 20 ? Math.min(100, Math.round(window.scrollY / h * 100)) + '%' : '0%';
}, {passive:true});

/* Spotlight hover on Bento cards */
document.addEventListener('mousemove', e => {
  const card = e.target.closest('.spotlight');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
  card.style.setProperty('--my', (e.clientY - r.top) + 'px');
}, {passive:true});

/* 1-click Copy Code buttons in lectures */
function enhanceCodeBlocks(){
  $$('#lecBody pre').forEach(pre => {
    if (pre.querySelector('.copy-code-btn')) return;
    const btn = document.createElement('button');
    btn.className = 'copy-code-btn';
    btn.type = 'button';
    btn.textContent = 'Копировать';
    btn.onclick = () => {
      const txt = pre.innerText.replace(/Копировать|Скопировано ✓/g, '').trim();
      navigator.clipboard?.writeText(txt).catch(()=>{});
      btn.textContent = 'Скопировано ✓';
      btn.classList.add('copied');
      beep('ok');
      setTimeout(()=>{ btn.textContent = 'Копировать'; btn.classList.remove('copied'); }, 1600);
    };
    pre.appendChild(btn);
  });
}

/* Live Kernel Monitor Canvas (Sidebar Widget) */
(function initKernelMonitor(){
  const canvas = $('#kernelCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const pts = Array.from({length:32}, () => 22 + Math.random() * 24);
  const ramPts = Array.from({length:32}, () => 38 + Math.random() * 14);
  function draw(){
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let y = 11; y < h; y += 11){ ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    const plot = (arr, color, fill) => {
      ctx.beginPath();
      arr.forEach((v, i) => {
        const x = (i / (arr.length - 1)) * w;
        const y = h - (v / 100) * (h - 6) - 3;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    };
    const cs = getComputedStyle(document.documentElement);
    const colA = cs.getPropertyValue('--accent').trim() || '#10b981';
    const colB = cs.getPropertyValue('--indigo').trim() || '#f59e0b';
    plot(ramPts, colB, 'rgba(245,158,11,0.12)');
    plot(pts, colA, 'rgba(16,185,129,0.18)');
  }
  draw();
  setInterval(() => {
    const nextCpu = Math.max(8, Math.min(92, pts[pts.length - 1] + (Math.random() - 0.48) * 16));
    const nextRam = Math.max(28, Math.min(78, ramPts[ramPts.length - 1] + (Math.random() - 0.5) * 5));
    pts.shift(); pts.push(nextCpu);
    ramPts.shift(); ramPts.push(nextRam);
    if ($('#kwCpu')) $('#kwCpu').textContent = Math.round(nextCpu) + '%';
    if ($('#kwRam')) $('#kwRam').textContent = Math.round(nextRam) + '%';
    draw();
  }, 1200);
})();

/* ===================== СИСТЕМА ДОСТИЖЕНИЙ (ACHIEVEMENTS) ===================== */
const OS_ACHIEVEMENTS = [
  {id:'first_ch', ico:'📘', name:'Первая глава', desc:'Отметьте первую главу курса как изученную'},
  {id:'cli', ico:'💻', name:'Повелитель Bash', desc:'Выполните команду в POSIX-терминале'},
  {id:'sim', ico:'⚙️', name:'Архитектор CPU', desc:'Откройте раздел интерактивных симуляторов'},
  {id:'lab', ico:'🧪', name:'Мастер Практикума', desc:'Запустите проверку кода в практикуме C'},
  {id:'theme', ico:'🌗', name:'День и Ночь', desc:'Переключите цветовую тему интерфейса'},
  {id:'all_ch', ico:'🏆', name:'Гуру ОС', desc:'Изучите все главы учебного курса'}
];

function renderAchievements(){
  const cnt = $('#achCount');
  if (cnt) cnt.textContent = `${achSet.size}/${OS_ACHIEVEMENTS.length}`;
  const grid = $('#achGrid');
  if (!grid) return;
  grid.innerHTML = OS_ACHIEVEMENTS.map(a => `
    <div class="ach-card ${achSet.has(a.id) ? 'unlocked' : ''}">
      <div class="ach-ico">${a.ico}</div>
      <div><b>${a.name}</b><small>${a.desc}</small></div>
    </div>
  `).join('');
}
function unlockAch(id){
  if (achSet.has(id)) return;
  const item = OS_ACHIEVEMENTS.find(a => a.id === id);
  if (!item) return;
  achSet.add(id);
  store.set('ach', [...achSet]);
  renderAchievements();
  beep('done');
  toast(`★ Достижение открыто: ${item.name}`);
}
function openAchModal(){
  renderAchievements();
  $('#achModal')?.classList.add('open');
  $('#achModal')?.setAttribute('aria-hidden', 'false');
}
function closeAchModal(){
  $('#achModal')?.classList.remove('open');
  $('#achModal')?.setAttribute('aria-hidden', 'true');
}
$('#achOpenBtn')?.addEventListener('click', openAchModal);
$('#achCloseBtn')?.addEventListener('click', closeAchModal);
$('#achModal')?.addEventListener('click', e => { if (e.target === $('#achModal')) closeAchModal(); });

/* Hook achievements into CLI & Practicum */
$('#termIn')?.addEventListener('keydown', e => { if (e.key === 'Enter') unlockAch('cli'); });
$('#labRun')?.addEventListener('click', () => { unlockAch('lab'); setTimeout(updateProgress, 100); });
$$('.sim-tabs .chip').forEach(b => b.addEventListener('click', () => {
  if ($('#crumbDetail') && $('#sim').classList.contains('active')) $('#crumbDetail').textContent = b.textContent;
}));

/* ===================== ГОРЯЧИЕ КЛАВИШИ ===================== */
document.addEventListener('keydown', e => {
  if (e.altKey && /^[1-7]$/.test(e.key)){ e.preventDefault(); go(SECTIONS[+e.key - 1]); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); cmdModal?.classList.contains('open') ? closeCmdPalette() : openCmdPalette(); }
  else if (e.altKey && e.key.toLowerCase() === 't'){ e.preventDefault(); toggleTheme(); }
  else if (e.altKey && e.key.toLowerCase() === 'z'){ e.preventDefault(); toggleZen(); }
  else if (e.key === 'Escape'){
    closeCmdPalette();
    closeAchModal();
    closeLightbox();
    if (typeof closeStatsModal === 'function') closeStatsModal();
    $('#tourModal')?.classList.remove('open');
    $$('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
    stopLiveTop();
    $('#pomoPop')?.classList.remove('open');
    if (document.body.classList.contains('zen-mode')) document.body.classList.remove('zen-mode');
    document.body.classList.remove('mobile-nav-open');
    $('#sidebarBackdrop')?.classList.remove('show');
    stopTTS();
  }
  else if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && $('#course').classList.contains('active')){
    if (e.key === 'ArrowRight') $('#nextCh')?.click(); else if (e.key === 'ArrowLeft') $('#prevCh')?.click();
  }
});

/* ===================== ИНИЦИАЛИЗАЦИЯ ===================== */
applySettings();
renderAchievements();
renderTOC(); openChapter(allChapters.some(c => c.id === curChapter) ? curChapter : allChapters[0].id);
tprint('<span class="ok">OS-EDU Linux 6.1-edu (tstu-os) — учебная POSIX-песочница</span>');
tprint('Последний вход: ' + new Date().toLocaleString('ru-RU') + ' с 10.0.2.2');
tprint('Введите <span class="p">help</span> для списка команд. Попробуйте: <span class="p">gcc process_spawn.c -o spawn</span>, затем <span class="p">./spawn</span>', 'dim');
$('#termPrompt').textContent = promptStr();
renderPCB();
renderCpuTable(); runCpu();
runPage();
pcReset();
renderBank(); bankLog('Нажмите «Проверить безопасность»');
mmuInit(); mmuLog('Введите виртуальный адрес и нажмите «Транслировать»');
renderLabList(); openLab(1);
renderGloss();
updateProgress();
go(location.hash.slice(1) || 'course');


/* ===================== ВИДЕОПЛЕЕРЫ УЧЕБНОГО КУРСА (Рис. 7 и Рис. 8) ===================== */
function initLectureAnimations(){
  // При смене главы останавливаем фоновое воспроизведение видео
  document.querySelectorAll('video').forEach(v => {
    try { v.pause(); } catch(e){}
  });
}


/* ===================== V2 ФИЧИ: LIGHTBOX, KERNEL MAP, POMODORO, CPU COMPARE, FLASHCARDS ===================== */

/* 1. Fullscreen Lightbox for Lecture Diagrams */
function attachLightboxHandlers(){
  $$('#lecBody .figure img').forEach(img => {
    img.onclick = () => {
      const m = $('#lightboxModal');
      if (!m) return;
      $('#lbImg').src = img.src;
      $('#lbCap').textContent = img.closest('.figure')?.querySelector('figcaption')?.textContent || img.alt || '';
      m.classList.add('open');
      m.setAttribute('aria-hidden', 'false');
    };
  });
}
function closeLightbox(){
  $('#lightboxModal')?.classList.remove('open');
  $('#lightboxModal')?.setAttribute('aria-hidden', 'true');
}
$('#lbClose')?.addEventListener('click', closeLightbox);
$('#lightboxModal')?.addEventListener('click', e => { if (e.target === $('#lightboxModal')) closeLightbox(); });

/* 2. Interactive OS Kernel Architecture Map */
$('#toggleKernelMap')?.addEventListener('click', () => {
  const card = $('#kernelMapCard');
  if (!card) return;
  const vis = card.style.display === 'none';
  card.style.display = vis ? 'block' : 'none';
  beep('click');
});
$('#closeKernelMap')?.addEventListener('click', () => { if ($('#kernelMapCard')) $('#kernelMapCard').style.display = 'none'; });
$$('.kmap-layer').forEach(btn => {
  btn.addEventListener('click', () => {
    const act = btn.dataset.kmap;
    beep('click');
    if (act === 'cli') go('cli');
    else if (act.startsWith('sim:')) { go('sim'); openSim(act.slice(4)); }
    else if (act.startsWith('ch:')) { go('course'); openChapter(act.slice(3)); }
  });
});

/* 3. Pomodoro Focus Timer */
(function initPomodoro(){
  let total = 25 * 60, left = total, timer = null;
  const fmt = s => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  function renderPomo(){
    if ($('#pomoTime')) $('#pomoTime').textContent = fmt(left);
    if ($('#pomoBig')) $('#pomoBig').textContent = fmt(left);
    if ($('#pomoBar')) $('#pomoBar').style.width = Math.round(left / total * 100) + '%';
    $('#pomoDot')?.classList.toggle('running', !!timer);
    if ($('#pomoStart')) $('#pomoStart').textContent = timer ? '❚❚ Пауза' : '▶ Старт';
  }
  $('#pomoToggle')?.addEventListener('click', e => { e.stopPropagation(); $('#pomoPop')?.classList.toggle('open'); });
  document.addEventListener('click', e => { if (!e.target.closest('.pomo-wrap')) $('#pomoPop')?.classList.remove('open'); });
  $('#pomoWork')?.addEventListener('click', () => {
    clearInterval(timer); timer = null; total = 25 * 60; left = total;
    $('#pomoWork').classList.add('on'); $('#pomoBreak').classList.remove('on'); renderPomo();
  });
  $('#pomoBreak')?.addEventListener('click', () => {
    clearInterval(timer); timer = null; total = 5 * 60; left = total;
    $('#pomoBreak').classList.add('on'); $('#pomoWork').classList.remove('on'); renderPomo();
  });
  $('#pomoStart')?.addEventListener('click', () => {
    if (timer) { clearInterval(timer); timer = null; renderPomo(); return; }
    beep('click');
    timer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(timer); timer = null; left = 0; renderPomo();
        beep('done'); toast('⏱ Цикл Pomodoro завершён! Сделайте короткий перерыв.');
        return;
      }
      renderPomo();
    }, 1000);
    renderPomo();
  });
  $('#pomoReset')?.addEventListener('click', () => { clearInterval(timer); timer = null; left = total; renderPomo(); });
  renderPomo();
})();

/* 4. CPU Simulator: Compare All 5 Algorithms Benchmark */
$('#cpuCompare')?.addEventListener('click', () => {
  const out = $('#cpuCompareOut');
  if (!out) return;
  const q = Math.max(1, +$('#cpuQ').value || 4);
  const algos = [
    {id:'fcfs', name:'FCFS / FIFO'},
    {id:'sjf', name:'SJF (невытесн.)'},
    {id:'srtf', name:'SRTF (вытесн. SJF)'},
    {id:'prio', name:'Priority (вытесн.)'},
    {id:'rr', name:`Round Robin (q=${q})`}
  ];
  const rows = algos.map(a => {
    const r = schedule(cpuProcs, a.id, q);
    const avgWT = r.stat.reduce((s,v)=>s+v.wt,0) / r.stat.length;
    const avgTAT = r.stat.reduce((s,v)=>s+v.tat,0) / r.stat.length;
    return {name:a.name, wt:avgWT, tat:avgTAT, util:r.util || 0};
  });
  const bestWT = Math.min(...rows.map(x => x.wt));
  out.style.display = 'block';
  out.innerHTML = `<div class="table-wrap" style="border:1px solid var(--line2);border-radius:10px;padding:10px;background:var(--bg-elev)">
    <div class="row" style="justify-content:space-between;margin-bottom:6px"><b class="small" style="color:var(--accent2)">⚡ Сравнительный бенчмарк алгоритмов планирования</b><button class="icon-btn" style="width:26px;height:26px" onclick="document.getElementById('cpuCompareOut').style.display='none'">✕</button></div>
    <table><thead><tr><th>Алгоритм</th><th>Ср. ожидание (WT)</th><th>Ср. оборотное (TAT)</th><th>Загрузка CPU</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${Math.abs(r.wt - bestWT) < 0.001 ? 'bench-best' : ''}"><td>${r.name}${Math.abs(r.wt - bestWT) < 0.001 ? ' ★' : ''}</td><td class="mono">${r.wt.toFixed(2)} мс</td><td class="mono">${r.tat.toFixed(2)} мс</td><td class="mono">${r.util.toFixed(1)}%</td></tr>`).join('')}
    </tbody></table></div>`;
  beep('ok');
  toast('Сравнение 5 алгоритмов CPU выполнено');
});

/* 5. 3D Flashcards Trainer inside Glossary */
(function initFlashcards(){
  let known = new Set(store.get('flashKnown', []));
  let idx = 0;
  function renderCard(){
    if (!GLOSSARY.length || !$('#fcTerm')) return;
    const item = GLOSSARY[idx % GLOSSARY.length];
    $('#flashCard')?.classList.remove('flipped');
    $('#fcCat').textContent = item.c;
    $('#fcCatBack').textContent = item.c + (known.has(item.t) ? ' · ✓ Выучено' : '');
    $('#fcTerm').textContent = item.t;
    $('#fcDef').textContent = item.d;
    $('#fcCode').textContent = item.e;
    $('#fcCounter').textContent = `Карточка ${(idx % GLOSSARY.length) + 1} из ${GLOSSARY.length}`;
    if ($('#flashKnown')) $('#flashKnown').textContent = `${known.size} / ${GLOSSARY.length}`;
  }
  $('#glModeGrid')?.addEventListener('click', () => {
    $('#glModeGrid').classList.add('on'); $('#glModeFlash').classList.remove('on');
    $('#glSearchWrap').style.display = 'block'; $('#glGrid').style.display = 'grid';
    $('#flashStage').style.display = 'none'; $('#flashStats').style.display = 'none';
  });
  $('#glModeFlash')?.addEventListener('click', () => {
    $('#glModeFlash').classList.add('on'); $('#glModeGrid').classList.remove('on');
    $('#glSearchWrap').style.display = 'none'; $('#glGrid').style.display = 'none';
    $('#flashStage').style.display = 'block'; $('#flashStats').style.display = 'inline';
    renderCard();
  });
  $('#flashCard')?.addEventListener('click', () => { $('#flashCard').classList.toggle('flipped'); beep('click'); });
  $('#fcPrev')?.addEventListener('click', () => { idx = (idx - 1 + GLOSSARY.length) % GLOSSARY.length; renderCard(); });
  $('#fcNext')?.addEventListener('click', () => { idx = (idx + 1) % GLOSSARY.length; renderCard(); });
  $('#fcKnow')?.addEventListener('click', () => {
    const item = GLOSSARY[idx % GLOSSARY.length];
    known.add(item.t); store.set('flashKnown', [...known]);
    beep('done'); idx = (idx + 1) % GLOSSARY.length; renderCard();
  });
  $('#fcRepeat')?.addEventListener('click', () => {
    const item = GLOSSARY[idx % GLOSSARY.length];
    known.delete(item.t); store.set('flashKnown', [...known]);
    beep('click'); idx = (idx + 1) % GLOSSARY.length; renderCard();
  });
  document.addEventListener('keydown', e => {
    const anyModal = $$('.modal-overlay.open').length > 0;
    if (!anyModal && e.code === 'Space' && $('#gloss')?.classList.contains('active') && $('#flashStage')?.style.display === 'block' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      $('#flashCard')?.classList.toggle('flipped');
    }
  });
  renderCard();
})();
