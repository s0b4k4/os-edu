/* ==========================================================================
   OS-EDU v3 — 4 Additional Interactive OS Simulators
   1. Disk Scheduling (FCFS, SSTF, SCAN, C-SCAN, LOOK)
   2. Heap Memory Allocator (malloc / free: First Fit, Best Fit, Worst Fit, Buddy)
   3. Inode & FAT File System Explorer (ln, ln -s, blocks)
   4. Dining Philosophers (Deadlock vs Hierarchy Solution)
   ========================================================================== */
'use strict';

function initExtraSimulators() {
  /* ===================== 1. DISK SCHEDULING ===================== */
  function runDiskAlgo(queue, start, maxCyl, algo) {
    const seq = [start];
    let cur = start;
    const rem = [...queue];
    if (algo === 'fcfs') {
      rem.forEach(c => seq.push(c));
    } else if (algo === 'sstf') {
      while (rem.length) {
        let bi = 0, bd = Infinity;
        rem.forEach((c, i) => { const d = Math.abs(c - cur); if (d < bd) { bd = d; bi = i; } });
        cur = rem.splice(bi, 1)[0];
        seq.push(cur);
      }
    } else if (algo === 'scan' || algo === 'look') {
      const right = rem.filter(c => c >= start).sort((a, b) => a - b);
      const left = rem.filter(c => c < start).sort((a, b) => b - a);
      right.forEach(c => seq.push(c));
      if (algo === 'scan' && left.length) seq.push(maxCyl);
      left.forEach(c => seq.push(c));
    } else if (algo === 'cscan') {
      const right = rem.filter(c => c >= start).sort((a, b) => a - b);
      const left = rem.filter(c => c < start).sort((a, b) => a - b);
      right.forEach(c => seq.push(c));
      if (left.length) { seq.push(maxCyl); seq.push(0); }
      left.forEach(c => seq.push(c));
    }
    let total = 0;
    for (let i = 1; i < seq.length; i++) total += Math.abs(seq[i] - seq[i - 1]);
    return { seq, total };
  }

  let diskAnimTimer = null;
  function stopDiskAnim() {
    if (diskAnimTimer) { clearInterval(diskAnimTimer); diskAnimTimer = null; }
    if ($('#diskRun')) $('#diskRun').textContent = '▶ Построить';
  }

  function drawDiskFrame(res, limit, rawLen) {
    const canvas = $('#diskCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const cs = getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue('--accent').trim() || '#10b981';
    const indigo = cs.getPropertyValue('--indigo').trim() || '#f59e0b';
    const textC = isLight ? '#18181b' : '#e4e4e7';
    const gridC = isLight ? 'rgba(24,24,27,0.1)' : 'rgba(255,255,255,0.09)';

    const padL = 36, padR = 24, padT = 30, padB = 18;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const totalSteps = Math.max(1, res.seq.length - 1);
    const visible = res.seq.slice(0, Math.min(limit, res.seq.length));

    // Top cylinder scale (0..199)
    ctx.strokeStyle = gridC; ctx.fillStyle = textC; ctx.font = '11px JetBrains Mono, monospace'; ctx.textAlign = 'center';
    [0, 25, 50, 75, 100, 125, 150, 175, 199].forEach(c => {
      const x = padL + (c / 199) * plotW;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, H - padB); ctx.stroke();
      ctx.fillText(String(c), x, 18);
    });

    // Trajectory line
    ctx.beginPath();
    visible.forEach((c, i) => {
      const x = padL + (c / 199) * plotW;
      const y = padT + (i / totalSteps) * plotH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.stroke();

    // Points & labels
    visible.forEach((c, i) => {
      const x = padL + (c / 199) * plotW;
      const y = padT + (i / totalSteps) * plotH;
      const isHead = i === visible.length - 1 && visible.length < res.seq.length;
      ctx.beginPath(); ctx.arc(x, y, i === 0 || isHead ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 || isHead ? indigo : accent; ctx.fill();
      ctx.fillStyle = textC; ctx.font = 'bold 11px JetBrains Mono, monospace';
      ctx.fillText(String(c), x, y - 9);
    });

    let partialTotal = 0;
    for (let i = 1; i < visible.length; i++) partialTotal += Math.abs(visible[i] - visible[i - 1]);
    if ($('#diskTotal')) $('#diskTotal').textContent = partialTotal + ' цил.';
    if ($('#diskAvg')) $('#diskAvg').textContent = (partialTotal / Math.max(1, visible.length - 1)).toFixed(1) + ' цил.';
    if (visible.length >= res.seq.length && $('#diskAvg')) $('#diskAvg').textContent = (res.total / rawLen).toFixed(1) + ' цил.';
    if ($('#diskSeq')) $('#diskSeq').textContent = visible.join(' → ');
  }

  function renderDisk(animate = false) {
    stopDiskAnim();
    const raw = ($('#diskQueue').value || '').trim().split(/[\s,;]+/).map(Number).filter(n => !isNaN(n) && n >= 0 && n <= 199);
    const startRaw = Number($('#diskStart').value);
    const start = isNaN(startRaw) ? 53 : Math.max(0, Math.min(199, startRaw));
    const algo = $('#diskAlgo').value;
    if (!raw.length) { toast('Введите номера цилиндров от 0 до 199'); return; }
    const res = runDiskAlgo(raw, start, 199, algo);
    if (!animate) {
      drawDiskFrame(res, res.seq.length, raw.length);
      return;
    }
    let step = 1;
    drawDiskFrame(res, step, raw.length);
    if ($('#diskRun')) $('#diskRun').textContent = '❚❚ Пауза';
    diskAnimTimer = setInterval(() => {
      step++;
      drawDiskFrame(res, step, raw.length);
      if (step >= res.seq.length) {
        stopDiskAnim();
        beep('done');
        toast(`✓ Диск (${algo.toUpperCase()}): общий путь ${res.total} цил.`);
      }
    }, 260);
  }

  $('#diskRun')?.addEventListener('click', () => {
    if (diskAnimTimer) { stopDiskAnim(); beep('click'); return; }
    beep('ok');
    renderDisk(true);
  });
  $('#diskRand')?.addEventListener('click', () => {
    const arr = Array.from({ length: 8 }, () => Math.floor(Math.random() * 195) + 2);
    $('#diskQueue').value = arr.join(' ');
    $('#diskStart').value = String(Math.floor(Math.random() * 160) + 20);
    beep('click');
    renderDisk(true);
  });
  $('#diskQueue')?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); renderDisk(true); } });
  $('#diskAlgo')?.addEventListener('change', () => renderDisk(false));
  $('#diskStart')?.addEventListener('change', () => renderDisk(false));
  window._redrawDiskCanvas = () => renderDisk(false);
  $('#diskCompare')?.addEventListener('click', () => {
    const raw = ($('#diskQueue').value || '').trim().split(/[\s,;]+/).map(Number).filter(n => !isNaN(n) && n >= 0 && n <= 199);
    const startRaw = Number($('#diskStart').value);
    const start = isNaN(startRaw) ? 53 : Math.max(0, Math.min(199, startRaw));
    if (!raw.length) return;
    const algos = [['fcfs', 'FCFS'], ['sstf', 'SSTF'], ['scan', 'SCAN (Лифт)'], ['cscan', 'C-SCAN'], ['look', 'LOOK']];
    const rows = algos.map(([id, n]) => ({ n, ...runDiskAlgo(raw, start, 199, id) }));
    const best = Math.min(...rows.map(r => r.total));
    const out = $('#diskCompareOut');
    if (out) {
      out.style.display = 'block';
      out.innerHTML = `<div class="table-wrap" style="margin-top:10px;border:1px solid var(--line2);border-radius:10px;padding:10px;background:var(--bg-elev)">
        <table><thead><tr><th>Алгоритм</th><th>Общий путь головки</th><th>Среднее перемещение</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${r.total === best ? 'bench-best' : ''}"><td>${r.n}${r.total === best ? ' ★' : ''}</td><td class="mono">${r.total} цил.</td><td class="mono">${(r.total / raw.length).toFixed(1)} цил.</td></tr>`).join('')}
        </tbody></table></div>`;
    }
    beep('ok');
  });
  renderDisk();

  /* ===================== 2. HEAP ALLOCATOR (malloc / free) ===================== */
  const HEAP_TOTAL = 256;
  let heapBlocks = [{ id: 0, start: 0, size: HEAP_TOTAL, free: true, label: 'FREE' }];
  let heapNextId = 1;
  const HEAP_COLS = ['#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#38bdf8', '#f97316', '#14b8a6', '#a855f7'];

  function heapLog(msg) {
    const el = $('#heapLog');
    if (!el) return;
    el.innerHTML += `<div>${msg}</div>`;
    el.scrollTop = el.scrollHeight;
  }

  function renderHeap() {
    const strip = $('#heapStrip');
    if (!strip) return;
    strip.innerHTML = heapBlocks.map((b, idx) => {
      const pct = (b.size / HEAP_TOTAL) * 100;
      const col = b.free ? '' : `background:${HEAP_COLS[b.id % HEAP_COLS.length]};color:#09090b`;
      return `<div class="heap-blk ${b.free ? 'free' : 'used'}" data-hidx="${idx}" style="width:${pct}%;${col}" title="${b.free ? 'Свободный блок' : b.label} · ${b.size} КБ (${b.start}–${b.start + b.size})${b.free ? '' : ' · Клик для free()'}">
        <b>${b.free ? 'FREE' : b.label}</b><small>${b.size}K</small>
      </div>`;
    }).join('');
    strip.querySelectorAll('.heap-blk.used').forEach(el => {
      el.onclick = () => {
        const b = heapBlocks[+el.dataset.hidx];
        if (!b) return;
        heapLog(`<span class="warn">free(${b.label})</span> → освобождено ${b.size} КБ по адресу 0x${(b.start * 1024).toString(16)}`);
        b.free = true; b.label = 'FREE';
        beep('click'); renderHeap();
      };
    });
    const used = heapBlocks.filter(b => !b.free).reduce((s, b) => s + b.size, 0);
    const freeBlks = heapBlocks.filter(b => b.free);
    const totalFree = HEAP_TOTAL - used;
    const maxFree = freeBlks.length ? Math.max(...freeBlks.map(b => b.size)) : 0;
    const frag = totalFree > 0 ? Math.round((1 - maxFree / totalFree) * 100) : 0;
    if ($('#heapUsed')) $('#heapUsed').textContent = `${used} / ${HEAP_TOTAL} КБ`;
    if ($('#heapFree')) $('#heapFree').textContent = `${totalFree} КБ (${freeBlks.length} отр.)`;
    if ($('#heapFrag')) $('#heapFrag').textContent = `${frag}%`;
  }

  function heapMalloc(reqSize) {
    const strat = $('#heapStrat')?.value || 'first';
    let size = Math.max(8, Math.min(128, reqSize));
    if (strat === 'buddy') {
      let p = 8; while (p < size) p *= 2; size = p;
    }
    const cands = heapBlocks.map((b, i) => ({ b, i })).filter(x => x.b.free && x.b.size >= size);
    if (!cands.length) {
      heapLog(`<span class="err">malloc(${size}K) → NULL!</span> Нет непрерывного блока (внешняя фрагментация или нехватка ОЗУ)`);
      beep('err'); toast('malloc() вернул NULL — попробуйте Coalesce или free()');
      return;
    }
    let chosen = cands[0];
    if (strat === 'best' || strat === 'buddy') chosen = cands.reduce((a, b) => (b.b.size < a.b.size ? b : a));
    else if (strat === 'worst') chosen = cands.reduce((a, b) => (b.b.size > a.b.size ? b : a));
    const blk = chosen.b;
    const id = heapNextId++;
    const label = 'B' + id;
    const rem = blk.size - size;
    const newBlocks = [{ id, start: blk.start, size, free: false, label }];
    if (rem > 0) newBlocks.push({ id: 0, start: blk.start + size, size: rem, free: true, label: 'FREE' });
    heapBlocks.splice(chosen.i, 1, ...newBlocks);
    heapLog(`<span class="ok">malloc(${size}K) [${strat}]</span> → ${label} @ 0x${(blk.start * 1024).toString(16)}`);
    beep('ok'); renderHeap();
  }

  function heapCoalesce() {
    let merged = 0;
    for (let i = 0; i < heapBlocks.length - 1; ) {
      if (heapBlocks[i].free && heapBlocks[i + 1].free) {
        heapBlocks[i].size += heapBlocks[i + 1].size;
        heapBlocks.splice(i + 1, 1);
        merged++;
      } else i++;
    }
    heapLog(merged ? `<span class="p">coalesce()</span> → объединено смежных свободных блоков: ${merged}` : '<span class="dim">Нет смежных свободных блоков для слияния</span>');
    beep('click'); renderHeap();
  }

  $('#heapAlloc')?.addEventListener('click', () => heapMalloc(+$('#heapSize').value || 32));
  $('#heapCoalesce')?.addEventListener('click', heapCoalesce);
  $('#heapReset')?.addEventListener('click', () => {
    heapBlocks = [{ id: 0, start: 0, size: HEAP_TOTAL, free: true, label: 'FREE' }];
    heapNextId = 1;
    if ($('#heapLog')) $('#heapLog').innerHTML = '';
    heapMalloc(48); heapMalloc(32); heapMalloc(64);
    renderHeap();
  });
  heapMalloc(48); heapMalloc(32); heapMalloc(64);

  /* ===================== 3. INODE & FAT FILE SYSTEM EXPLORER ===================== */
  const fsInodes = {
    101: { ino: 101, perms: '-rw-r--r--', links: 1, size: '12 КБ', owner: 'student', blocks: [2, 3, 4], indirect: null },
    102: { ino: 102, perms: '-rwxr-xr-x', links: 1, size: '16 КБ', owner: 'student', blocks: [7, 8, 12, 13], indirect: null },
    103: { ino: 103, perms: '-rw-r--r--', links: 2, size: '8 КБ', owner: 'root', blocks: [16, 17], indirect: null },
    104: { ino: 104, perms: '-rw-r-----', links: 1, size: '24 КБ', owner: 'root', blocks: [20, 21, 22, 25], indirect: [26, 27] }
  };
  let fsEntries = [
    { name: '/home/student/notes.txt', ino: 101, type: 'file' },
    { name: '/home/student/spawn', ino: 102, type: 'file' },
    { name: '/etc/os-release', ino: 103, type: 'file' },
    { name: '/etc/os-release.hard', ino: 103, type: 'hardlink' },
    { name: '/var/log/kernel.log', ino: 104, type: 'file' },
    { name: '/home/student/link_notes', ino: 101, type: 'symlink', target: '/home/student/notes.txt' }
  ];
  let fsSelIdx = 0, fsNextIno = 105;

  function renderFS() {
    const list = $('#fsTree'), det = $('#fsDetails'), grid = $('#fsBlocks');
    if (!list || !det || !grid) return;
    list.innerHTML = fsEntries.map((e, i) => {
      const tag = e.type === 'symlink' ? '→ symlink' : (e.type === 'hardlink' ? '⇄ hardlink' : 'file');
      return `<div class="proc-item ${i === fsSelIdx ? 'sel' : ''}" data-fsi="${i}"><span>${esc(e.name)}</span><span class="muted">ino:${e.ino} · ${tag}</span></div>`;
    }).join('');
    list.querySelectorAll('[data-fsi]').forEach(el => el.onclick = () => { fsSelIdx = +el.dataset.fsi; renderFS(); });

    const entry = fsEntries[fsSelIdx] || fsEntries[0];
    const node = fsInodes[entry.ino];
    det.innerHTML = `
      <div class="field"><small>Имя файла / путь</small><b>${esc(entry.name)}</b></div>
      <div class="field"><small>Тип записи</small><b>${entry.type === 'symlink' ? 'Символическая ссылка → ' + esc(entry.target) : (entry.type === 'hardlink' ? 'Жёсткая ссылка (общий inode!)' : 'Обычный файл (Regular File)')}</b></div>
      <div class="field"><small>Inode # / Права доступа / Владелец</small><b>#${node.ino} · ${node.perms} · ${node.owner}</b></div>
      <div class="field"><small>Счётчик жёстких ссылок (st_nlink) / Размер</small><b>${node.links} · ${node.size}</b></div>
      <div class="field"><small>Прямые блоки (Direct) / Косвенные (Indirect)</small><b>[${node.blocks.join(', ')}] / ${node.indirect ? '[' + node.indirect.join(', ') + ']' : 'нет'}</b></div>
    `;

    const usedAll = new Set(Object.values(fsInodes).flatMap(n => [...n.blocks, ...(n.indirect || [])]));
    const activeDirect = new Set(node.blocks);
    const activeInd = new Set(node.indirect || []);
    grid.innerHTML = Array.from({ length: 32 }, (_, b) => {
      let cls = 'fs-blk';
      if (b === 0) cls += ' super';
      else if (b === 1) cls += ' imap';
      else if (activeDirect.has(b)) cls += ' act-dir';
      else if (activeInd.has(b)) cls += ' act-ind';
      else if (usedAll.has(b)) cls += ' occ';
      const lbl = b === 0 ? 'SB' : (b === 1 ? 'IN' : String(b));
      return `<div class="${cls}" title="Блок #${b}">${lbl}</div>`;
    }).join('');
  }

  $('#fsNewFile')?.addEventListener('click', () => {
    const usedAll = new Set(Object.values(fsInodes).flatMap(n => [...n.blocks, ...(n.indirect || [])]));
    const free = [];
    for (let b = 2; b < 32 && free.length < 2; b++) if (!usedAll.has(b)) free.push(b);
    if (free.length < 1) { toast('На учебном диске нет свободных блоков'); return; }
    const ino = fsNextIno++;
    fsInodes[ino] = { ino, perms: '-rw-r--r--', links: 1, size: `${free.length * 4} КБ`, owner: 'student', blocks: free, indirect: null };
    fsEntries.push({ name: `/home/student/file_${ino}.dat`, ino, type: 'file' });
    fsSelIdx = fsEntries.length - 1;
    beep('ok'); renderFS();
  });
  $('#fsHardLink')?.addEventListener('click', () => {
    const e = fsEntries[fsSelIdx]; if (!e) return;
    fsInodes[e.ino].links++;
    fsEntries.push({ name: e.name + '_hl' + fsInodes[e.ino].links, ino: e.ino, type: 'hardlink' });
    fsSelIdx = fsEntries.length - 1;
    beep('ok'); toast(`Создана жёсткая ссылка (st_nlink = ${fsInodes[e.ino].links})`); renderFS();
  });
  $('#fsSymLink')?.addEventListener('click', () => {
    const e = fsEntries[fsSelIdx]; if (!e) return;
    fsEntries.push({ name: `/tmp/sym_${fsEntries.length}`, ino: e.ino, type: 'symlink', target: e.name });
    fsSelIdx = fsEntries.length - 1;
    beep('ok'); toast('Создана символическая ссылка (ln -s)'); renderFS();
  });
  renderFS();

  /* ===================== 4. DINING PHILOSOPHERS (DEADLOCK) ===================== */
  let phState = ['THINK', 'THINK', 'THINK', 'THINK', 'THINK']; // THINK, HUNGRY, EAT
  let forks = [-1, -1, -1, -1, -1]; // owner philosopher index or -1
  let phTimer = null;

  function phLog(msg) {
    const el = $('#phLog'); if (!el) return;
    el.innerHTML += `<div>${msg}</div>`; el.scrollTop = el.scrollHeight;
  }

  function renderPh() {
    const svg = $('#phSvg');
    if (!svg) return;
    const cx = 180, cy = 140, R = 95, Rf = 62;
    const cols = { THINK: '#cbd5e1', HUNGRY: '#f59e0b', EAT: '#10b981' };
    const names = { THINK: 'Думает', HUNGRY: 'Ждёт вилку', EAT: 'Ест' };
    let out = `<circle cx="${cx}" cy="${cy}" r="50" fill="var(--bg-elev)" stroke="var(--line2)" stroke-width="2"/>
               <text x="${cx}" y="${cy + 4}" text-anchor="middle" fill="var(--muted)" font-size="11" font-family="JetBrains Mono">СТОЛ ОС</text>`;
    for (let i = 0; i < 5; i++) {
      const angF = ((i + 0.5) * 72 - 90) * Math.PI / 180;
      const fx = cx + Rf * Math.cos(angF), fy = cy + Rf * Math.sin(angF);
      const taken = forks[i] >= 0;
      out += `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="10" fill="${taken ? '#f43f5e' : '#34d399'}" stroke="#09090b" stroke-width="1.5"/>
              <text x="${fx.toFixed(1)}" y="${(fy + 3.5).toFixed(1)}" text-anchor="middle" fill="#09090b" font-size="9" font-weight="700">F${i}</text>`;
    }
    for (let i = 0; i < 5; i++) {
      const ang = (i * 72 - 90) * Math.PI / 180;
      const px = cx + R * Math.cos(ang), py = cy + R * Math.sin(ang);
      out += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="24" fill="${cols[phState[i]]}" stroke="#09090b" stroke-width="2"/>
              <text x="${px.toFixed(1)}" y="${(py - 2).toFixed(1)}" text-anchor="middle" fill="#09090b" font-size="11" font-weight="800">P${i}</text>
              <text x="${px.toFixed(1)}" y="${(py + 10).toFixed(1)}" text-anchor="middle" fill="#09090b" font-size="8" font-weight="700">${names[phState[i]]}</text>`;
    }
    svg.innerHTML = out;
  }

  function phStep() {
    const safe = $('#phSafe')?.checked;
    // Check deadlock
    if (phState.every(s => s === 'HUNGRY') && forks.every(f => f >= 0)) {
      phLog('<span class="err">⛔ DEADLOCK! Все 5 философов держат по одной вилке и бесконечно ждут вторую!</span>');
      clearInterval(phTimer); phTimer = null;
      if ($('#phAuto')) $('#phAuto').textContent = '⏵ Авто';
      beep('err'); toast('Обнаружена взаимная блокировка (Deadlock)!');
      return;
    }
    if (!safe) {
      // Naive algorithm: everyone picks left fork first -> leads directly to Deadlock
      const idx = phState.findIndex(s => s === 'THINK');
      if (idx >= 0) {
        const left = idx;
        phState[idx] = 'HUNGRY';
        if (forks[left] === -1) {
          forks[left] = idx;
          phLog(`<span class="warn">P${idx}</span> взял левую вилку F${left}, ждёт правую F${(idx + 4) % 5}…`);
        }
      } else {
        // All hungry, check if any can grab right
        for (let i = 0; i < 5; i++) {
          const right = (i + 4) % 5;
          if (phState[i] === 'HUNGRY' && forks[right] === -1) {
            forks[right] = i; phState[i] = 'EAT';
            phLog(`<span class="ok">P${i}</span> взял F${right} и начал есть`);
            break;
          }
        }
      }
    } else {
      // Resource hierarchy: always acquire lower-numbered fork first, release after eating
      const eating = phState.findIndex(s => s === 'EAT');
      if (eating >= 0) {
        forks.forEach((o, fi) => { if (o === eating) forks[fi] = -1; });
        phState[eating] = 'THINK';
        phLog(`<span class="p">P${eating}</span> поел и освободил обе вилки`);
      } else {
        const cand = Math.floor(Math.random() * 5);
        const f1 = Math.min(cand, (cand + 4) % 5);
        const f2 = Math.max(cand, (cand + 4) % 5);
        if (forks[f1] === -1 && forks[f2] === -1) {
          forks[f1] = cand; forks[f2] = cand; phState[cand] = 'EAT';
          phLog(`<span class="ok">P${cand}</span> [иерархия] взял F${f1} → F${f2} и ест (Deadlock невозможен)`);
        } else {
          phState[cand] = 'HUNGRY';
          phLog(`<span class="dim">P${cand}</span> ожидает освобождения F${f1}/F${f2}`);
        }
      }
    }
    renderPh();
  }

  function phReset() {
    clearInterval(phTimer); phTimer = null;
    if ($('#phAuto')) $('#phAuto').textContent = '⏵ Авто';
    phState = ['THINK', 'THINK', 'THINK', 'THINK', 'THINK'];
    forks = [-1, -1, -1, -1, -1];
    if ($('#phLog')) $('#phLog').innerHTML = '';
    phLog('Сброс сцены. Отключите защиту, чтобы воспроизвести классический Deadlock за 5 шагов.');
    renderPh();
  }

  $('#phStep')?.addEventListener('click', phStep);
  $('#phReset')?.addEventListener('click', phReset);
  $('#phSafe')?.addEventListener('change', phReset);
  $('#phAuto')?.addEventListener('click', () => {
    if (phTimer) { clearInterval(phTimer); phTimer = null; $('#phAuto').textContent = '⏵ Авто'; return; }
    $('#phAuto').textContent = '❚❚ Пауза';
    phTimer = setInterval(phStep, 750);
  });
  phReset();
}
