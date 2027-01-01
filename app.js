const DB_URL = "https://firebasedatabase.app";

let currentRole = localStorage.getItem('akko_role') || 'guest';
let selectedChallengeRole = null;
let addingPinMode = null;
let currentLevelIdx = 0;

let worldState = {
  maintenance: false,
  security: {
    playerQ: "Какой игрок планировался как «красная рубашка»?",
    playerA: "Шашог",
    playerKw: "шашог, гнолл",
    typoJoke: true,
    dmQ: "Как зовут загадочного дракона на острове Акко?",
    dmA: "Зеленый дракон",
    adminPin: "1404"
  },
  alerts: [],
  stats: {
    struct: 80, structMax: 100,
    energy: 36, energyMax: 100,
    food: 15, foodRate: 15,
    tsreke: 20, water: 5,
    pop: "Хобгоблины (покидают остров)",
    speed: "53 км/день (2 фт/с)"
  },
  gems: [
    { id: "diamond", name: "Алмаз", icon: "💎", active: true },
    { id: "garnet", name: "Гранат", icon: "♦️", active: false },
    { id: "topaz", name: "Топаз", icon: "🔶", active: false },
    { id: "emerald", name: "Изумруд", icon: "❇️", active: false },
    { id: "sapphire", name: "Сапфир", icon: "🔷", active: false }
  ],
  route: { currentDay: 6, totalDays: 78, totalKm: 4100 },
  pins: [
    { id: "p1", mode: "2d", level: 3, x: 52, y: 48, type: "spot", title: "Каменный пульт управления", desc: "Требует 5 самоцветов. Сейчас заблокирован.", secret: false },
    { id: "p2", mode: "2d", level: 2, x: 46, y: 32, type: "spot", title: "Гнездо и бассейн", desc: "Сады на 2 уровне Акко.", secret: false },
    { id: "p3", mode: "2d", level: 1, x: 35, y: 42, type: "danger", title: "Следы крови в лаборатории", desc: "Опасная зона исследований.", secret: false }
  ],
  effects: [
    { id: "e1", title: "Повреждение в колодце света", desc: "Если структура <10% — при использовании энергии Мифаллара 1d4 урона по структуре." },
    { id: "e2", title: "Перегрузка (Ослабление)", desc: "Второй уровень: трата 2 ячеек / зарядов." },
    { id: "e3", title: "Помощь Илии Олаи", desc: "1 раз в день вдохновение 1d4." }
  ],
  npcs: [
    { id: "n1", name: "Илии Олаи", note: "Даёт вдохновение 1d4 раз в день" },
    { id: "n2", name: "Барт", note: "На борту" },
    { id: "n3", name: "Зелёный дракон (?)", note: "Скрытое присутствие" }
  ],
  mainGoal: "Взять контроль над Акко",
  tasks: [
    {
      id: "t1", title: "Починить люк (вход в сердце Акко)", priority: "urgent",
      subs: [
        { text: "Найти способ чинить объекты (найти кузню)", done: false },
        { text: "Найти камушки для пульта управления", done: false },
        { text: "Попробовать открыть силой", done: false },
        { text: "Открыть магией", done: false }
      ]
    },
    { id: "t2", title: "Найти и спустить Мифаллар вниз (или зарядить по месту)", priority: "started", subs: [] },
    { id: "t3", title: "Сделать пульт управления для движения", priority: "waiting", subs: [] },
    { id: "t4", title: "Починить трещину в структуре колодца", priority: "urgent", subs: [] },
    { id: "t5", title: "Улучшить Акко для проживания и обороны", priority: "later", subs: [] },
    { id: "t6", title: "Сделать и восстановить еду и воду", priority: "urgent", subs: [] },
    { id: "t7", title: "Исследовать библиотеку", priority: "started", subs: [] }
  ],
  party: [
    { hero: "Джейс", goals: [{ text: "Изучить нетерильские механизмы", status: "started" }] },
    { hero: "Зисс", goals: [{ text: "Разобраться с охраной Цреке", status: "waiting" }] },
    { hero: "Кэлия", goals: [{ text: "Найти способ спасти источник воды и сады", status: "urgent" }] },
    { hero: "Лео", goals: [{ text: "Проверить нижние ярусы и тайники", status: "started" }] },
    { hero: "Суахили", goals: [{ text: "Узнать правду о Зелёном драконе", status: "waiting" }] }
  ]
};

const DM_JOKES = [
  {
    title: "На вас с неба летит рояль!",
    text: "Ой, кажется у вас нет божественного доступа Мастера. Вы зашли на чужую территорию — из облаков прямо в кусты рядом с вами пикирует концертный рояль!",
    svg: `<svg width="160" height="100" viewBox="0 0 160 100"><ellipse cx="80" cy="84" rx="55" ry="12" fill="#58725D"/><circle cx="52" cy="78" r="14" fill="#6D8B74"/><circle cx="106" cy="78" r="15" fill="#6D8B74"/><circle cx="80" cy="74" r="18" fill="#4B6350"/><path d="M55,22 L105,22 L105,42 C105,52 75,52 70,42 L55,42 Z" fill="#2C211B" stroke="#C28E36" stroke-width="2"/><rect x="57" y="42" width="32" height="5" fill="#FFF9EE"/><line x1="62" y1="47" x2="60" y2="58" stroke="#2C211B" stroke-width="2"/><line x1="100" y1="47" x2="102" y2="58" stroke="#2C211B" stroke-width="2"/></svg>`
  },
  {
    title: "Это оказался Мимик!",
    text: "Вы потянулись изменить свиток Мастера, но строка отрастила зубы и попыталась откусить вам палец. Инициатива за Мастером!",
    svg: `<svg width="150" height="100" viewBox="0 0 150 100"><rect x="42" y="34" width="66" height="44" rx="8" fill="#8C5A2B" stroke="#2C211B" stroke-width="2"/><path d="M42,52 L108,52" stroke="#2C211B" stroke-width="3"/><polygon points="50,52 55,61 60,52 65,61 70,52 75,61 80,52 85,61 90,52 95,61 100,52" fill="#FFF9EE"/><circle cx="62" cy="43" r="4" fill="#F2B705"/><circle cx="88" cy="43" r="4" fill="#F2B705"/></svg>`
  },
  {
    title: "Критическая единица на взлом!",
    text: "Скорпиончик Цреке в жёлтой каске вежливо стукнул вас по рукам гаечным ключом: «Доступ только для Мастера и Администратора!»",
    svg: `<svg width="150" height="100" viewBox="0 0 150 100"><circle cx="75" cy="50" r="36" fill="#F6E3B4" stroke="#C28E36" stroke-width="2"/><polygon points="75,20 102,36 102,66 75,82 48,66 48,36" fill="#9E3F2E" stroke="#2C211B" stroke-width="2"/><text x="75" y="58" text-anchor="middle" fill="#FFF9EE" font-size="22" font-weight="bold">1</text></svg>`
  }
];

function showDmJoke() {
  const j = DM_JOKES[Math.floor(Math.random() * DM_JOKES.length)];
  openCardModal(`
    <div style="font-size:11px; letter-spacing:0.14em; color:var(--terracotta); font-weight:700;">БОЖЕСТВЕННЫЙ БАРЬЕР</div>
    <h3 style="font-size:23px; color:var(--terracotta); margin:4px 0 8px;">${j.title}</h3>
    <div style="margin:6px auto;">${j.svg}</div>
    <p style="font-size:14px; line-height:1.45; margin:8px 0 14px;">${j.text}</p>
    <button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Понял, не трогаю!</button>
  `);
}

function canEditWorld() { return currentRole === 'dm' || currentRole === 'admin'; }
function canEditParty() { return currentRole === 'player' || currentRole === 'dm' || currentRole === 'admin'; }

async function loadFromCloud() {
  try {
    const res = await fetch(`${DB_URL}/akkoState.json`);
    const data = await res.json();
    if (data && data.stats) {
      worldState = { ...worldState, ...data };
      worldState.alerts = data.alerts || [];
      worldState.pins = data.pins || [];
      worldState.tasks = data.tasks || [];
      worldState.effects = data.effects || [];
      worldState.npcs = data.npcs || [];
      worldState.party = data.party || worldState.party;
    } else {
      await saveToCloud();
    }
    setSyncStatus(true, "В сети • Акко синхронизирован");
  } catch (e) {
    setSyncStatus(false, "Офлайн-режим");
  }
  renderAll();
}

async function saveToCloud() {
  setSyncStatus(true, "Сохранение...");
  try {
    await fetch(`${DB_URL}/akkoState.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(worldState)
    });
    setSyncStatus(true, "Сохранено в облаке");
  } catch (e) {
    setSyncStatus(false, "Ошибка сети");
  }
}

function setSyncStatus(ok, text) {
  document.getElementById('syncDot').style.background = ok ? '#4C9A5A' : '#C94A38';
  document.getElementById('syncText').textContent = text;
}

setInterval(async () => {
  if (document.hidden) return;
  try {
    const res = await fetch(`${DB_URL}/akkoState.json`);
    const data = await res.json();
    if (data && data.stats) {
      worldState = { ...worldState, ...data };
      worldState.alerts = data.alerts || [];
      worldState.pins = data.pins || [];
      worldState.tasks = data.tasks || [];
      worldState.effects = data.effects || [];
      worldState.npcs = data.npcs || [];
      worldState.party = data.party || worldState.party;
      renderAll();
    }
  } catch (_) {}
}, 6000);

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function checkLockout() {
  const until = Number(localStorage.getItem('akko_lock_until') || 0);
  if (Date.now() < until) {
    document.getElementById('lockoutBanner').classList.remove('hidden');
    return true;
  }
  document.getElementById('lockoutBanner').classList.add('hidden');
  return false;
}

function openAuthModal() {
  checkLockout();
  cancelChallenge();
  document.getElementById('authModal').classList.add('open');
}

function enterAsGuest() {
  currentRole = 'guest';
  localStorage.setItem('akko_role', 'guest');
  document.getElementById('authModal').classList.remove('open');
  renderAll();
}

function selectLoginRole(role) {
  if (checkLockout()) {
    showD20Result(1, "Вход заблокирован на 24 часа", "Вы исчерпали 5 попыток. Доступен только режим Гостя.");
    return;
  }
  selectedChallengeRole = role;
  document.getElementById('roleCardsGrid').classList.add('hidden');
  document.getElementById('authChallengeBox').classList.remove('hidden');
  const inp = document.getElementById('challengeInput');
  inp.value = '';
  if (role === 'player') {
    document.getElementById('challengeQuestionText').textContent = "🎲 Вопрос для Игроков: " + worldState.security.playerQ;
    inp.placeholder = "Ваш ответ...";
  } else if (role === 'dm') {
    document.getElementById('challengeQuestionText').textContent = "☀️ Вопрос для Мастера: " + worldState.security.dmQ;
    inp.placeholder = "Слово Мастера...";
  } else if (role === 'admin') {
    document.getElementById('challengeQuestionText').textContent = "🦂 Введите 4-значный PIN Администратора:";
    inp.placeholder = "••••";
  }
  setTimeout(() => inp.focus(), 80);
}

function cancelChallenge() {
  selectedChallengeRole = null;
  document.getElementById('roleCardsGrid').classList.remove('hidden');
  document.getElementById('authChallengeBox').classList.add('hidden');
}

async function submitAuthChallenge() {
  if (checkLockout()) return;
  const raw = document.getElementById('challengeInput').value.trim();
  if (!raw) return;
  const clean = raw.toLowerCase().replace(/[^a-zа-яё0-9\s]/gi, '').trim();

  let ok = false;
  let typoNote = "";

  if (selectedChallengeRole === 'admin') {
    ok = (raw === String(worldState.security.adminPin).trim());
  } else if (selectedChallengeRole === 'dm') {
    const target = worldState.security.dmA.toLowerCase().trim();
    ok = (clean === target || levenshtein(clean, target) <= 2 || clean.includes(target));
  } else if (selectedChallengeRole === 'player') {
    const target = worldState.security.playerA.toLowerCase().trim();
    const kws = (worldState.security.playerKw || "").toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    const words = clean.split(/\s+/);

    if (clean === target) {
      ok = true;
    } else {
      for (const kw of [target, ...kws]) {
        if (clean.includes(kw)) { ok = true; break; }
        for (const w of words) {
          if (w.length >= 3 && levenshtein(w, kw) <= 2) {
            ok = true;
            if (worldState.security.typoJoke && w !== target && kw === target) {
              typoNote = `Правильно, но вообще-то это пишется «${worldState.security.playerA}», а не «${raw}»!`;
            }
            break;
          }
        }
        if (ok) break;
      }
    }
  }

  if (ok) {
    localStorage.setItem('akko_fails', '0');
    currentRole = selectedChallengeRole;
    localStorage.setItem('akko_role', currentRole);
    document.getElementById('authModal').classList.remove('open');
    renderAll();
    showD20Result(20, "Критический успех!", typoNote || "Добро пожаловать на борт летающей горы Акко!");
  } else {
    let fails = Number(localStorage.getItem('akko_fails') || 0) + 1;
    localStorage.setItem('akko_fails', String(fails));
    if (fails >= 5) {
      localStorage.setItem('akko_lock_until', String(Date.now() + 24 * 60 * 60 * 1000));
      checkLockout();
      cancelChallenge();
      worldState.alerts.unshift({
        time: new Date().toLocaleString('ru-RU'),
        role: selectedChallengeRole,
        lastTry: raw
      });
      await saveToCloud();
      showD20Result(1, "5 неудачных попыток!", "Если вы не из нашей кампании, рекомендуем войти в гостевом режиме. Вход закрыт на 24 часа.");
    } else {
      showD20Result(1, "Критическая неудача!", `Ответ неверный. Осталось попыток до блокировки: ${5 - fails}.`);
    }
  }
}

function showD20Result(num, title, subtitle) {
  const is20 = num === 20;
  const color = is20 ? '#4B7A53' : '#9E3F2E';
  openCardModal(`
    <div style="font-size:11px; letter-spacing:0.15em; color:${color}; font-weight:700;">ПРОВЕРКА ДОСТУПА</div>
    <h3 style="font-size:25px; color:${color}; margin:4px 0 8px;">${title}</h3>
    <svg width="110" height="110" viewBox="0 0 110 110" style="margin:4px auto;">
      <circle cx="55" cy="55" r="48" fill="none" stroke="#C28E36" stroke-width="1.5" stroke-dasharray="4 3"/>
      <polygon points="55,10 95,33 95,77 55,100 15,77 15,33" fill="${color}" stroke="#2C211B" stroke-width="2.2"/>
      <polygon points="55,10 80,45 30,45" fill="rgba(255,255,255,0.14)"/>
      <text x="55" y="64" text-anchor="middle" fill="#FFF9EE" font-family="Cinzel Decorative, serif" font-size="28" font-weight="bold">${num}</text>
    </svg>
    <p style="font-size:14px; line-height:1.45; margin:8px 0 14px;">${subtitle}</p>
    <button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Продолжить</button>
  `);
}

function setVisualMode(mode) {
  ['3d', 'bp', 'lvl'].forEach(m => {
    document.getElementById(`view-${m}`).classList.toggle('hidden', m !== mode);
    document.getElementById(`vmode-${m}`).classList.toggle('active', m === mode);
  });
  if (mode === 'lvl') selectLevel(currentLevelIdx, false);
}

function resetCamera3D() {
  const mv = document.getElementById('akkoModel');
  if (mv) mv.cameraOrbit = "35deg 68deg 105%";
}

function selectLevel(idx, playTransition) {
  currentLevelIdx = idx;
  document.querySelectorAll('.lvl-btn').forEach(b => {
    b.classList.toggle('btn-primary', Number(b.dataset.lvl) === idx);
  });
  const names = [
    "Уровень 0: Жилой сектор и водопад",
    "Уровень 1: Лаборатория и архивы",
    "Уровень 2: Сады, бассейн и гнездо",
    "Уровень 3: Рубка и каменный пульт",
    "Уровень 4: Сердце Акко — Мифаллар"
  ];
  document.getElementById('levelCaption').textContent = names[idx];
  document.getElementById('levelImg').src = `${idx}.png`;

  const vid = document.getElementById('transitionVideo');
  if (playTransition && vid) {
    vid.classList.remove('hidden');
    vid.currentTime = 0;
    vid.play().catch(() => vid.classList.add('hidden'));
    vid.onended = () => vid.classList.add('hidden');
  }
  renderPins();
}

function toggle2DPinMode() {
  if (!canEditWorld()) return showDmJoke();
  addingPinMode = addingPinMode === '2d' ? null : '2d';
  document.getElementById('btnAdd2DPin').textContent = addingPinMode === '2d' ? "✖ Кликните на карту" : "+ Дыра / Метка";
}

function toggle3DPinMode() {
  if (!canEditWorld()) return showDmJoke();
  addingPinMode = addingPinMode === '3d' ? null : '3d';
  document.getElementById('btnAdd3DPin').textContent = addingPinMode === '3d' ? "✖ Кликните по горе" : "+ Метка 3D";
}

function handleLevelMapClick(e) {
  if (addingPinMode !== '2d') return;
  const rect = e.currentTarget.getBoundingClientRect();
  const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
  const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
  addingPinMode = null;
  document.getElementById('btnAdd2DPin').textContent = "+ Дыра / Метка";
  openNewPinForm('2d', { level: currentLevelIdx, x, y });
}

function handle3DClick(e) {
  if (addingPinMode !== '3d') return;
  const mv = document.getElementById('akkoModel');
  const hit = mv.positionAndNormalFromPoint(e.clientX, e.clientY);
  if (!hit) return;
  addingPinMode = null;
  document.getElementById('btnAdd3DPin').textContent = "+ Метка 3D";
  const posStr = `${hit.position.x.toFixed(3)}m ${hit.position.y.toFixed(3)}m ${hit.position.z.toFixed(3)}m`;
  const normStr = `${hit.normal.x.toFixed(3)}m ${hit.normal.y.toFixed(3)}m ${hit.normal.z.toFixed(3)}m`;
  openNewPinForm('3d', { pos: posStr, norm: normStr, level: currentLevelIdx });
}

function openNewPinForm(mode, coords) {
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Новая отметка на Акко</h3>
    <div style="text-align:left;">
      <label class="muted">Тип повреждения или точки:</label>
      <select id="pinTypeInp">
        <option value="hole">🕳 Дыра / пролом в полу или стене</option>
        <option value="rubble">🪨 Завал / обрушение прохода</option>
        <option value="crack">⚡ Трещина / нестабильный свод</option>
        <option value="spot">📍 Важный механизм / комната</option>
        <option value="danger">💀 Опасность / ловушка</option>
      </select>
      <label class="muted">Название:</label>
      <input type="text" id="pinTitleInp" placeholder="Напр.: Пролом вниз в Жилой уровень" />
      <label class="muted">Описание:</label>
      <textarea id="pinDescInp" rows="2" placeholder="Куда ведёт, как расчистить..."></textarea>
      <label style="display:flex; align-items:center; gap:6px; margin-top:8px; font-size:13px;">
        <input type="checkbox" id="pinSecretInp" style="width:auto;" /> Скрыть от игроков (только Мастер)
      </label>
    </div>
    <div style="display:flex; gap:8px; margin-top:12px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick='saveNewPin(${JSON.stringify(mode)}, ${JSON.stringify(coords)})'>Поставить</button>
    </div>
  `);
}

async function saveNewPin(mode, coords) {
  const title = document.getElementById('pinTitleInp').value.trim() || "Отметка на Акко";
  const desc = document.getElementById('pinDescInp').value.trim();
  const type = document.getElementById('pinTypeInp').value;
  const secret = document.getElementById('pinSecretInp').checked;
  worldState.pins.push({ id: "pin_" + Date.now(), mode, ...coords, type, title, desc, secret });
  closeCardModal();
  renderPins();
  await saveToCloud();
}

function getPinIcon(type) {
  return { hole: "🕳", rubble: "🪨", crack: "⚡", spot: "📍", danger: "💀" }[type] || "📍";
}

function renderPins() {
  const visiblePins = worldState.pins.filter(p => !p.secret || canEditWorld());
  document.getElementById('pinsCountLabel').textContent = `${visiblePins.length} отметок`;

  const layer2d = document.getElementById('levelPinsLayer');
  layer2d.innerHTML = '';
  visiblePins.filter(p => p.mode === '2d' && Number(p.level) === Number(currentLevelIdx)).forEach(p => {
    const el = document.createElement('div');
    el.className = `pin-marker pin-${p.type} ${p.secret ? 'pin-secret' : ''}`;
    el.style.left = p.x + '%';
    el.style.top = p.y + '%';
    el.textContent = getPinIcon(p.type);
    el.onclick = (ev) => { ev.stopPropagation(); showPinDetails(p); };
    layer2d.appendChild(el);
  });

  const mv = document.getElementById('akkoModel');
  mv.querySelectorAll('.hotspot-3d').forEach(n => n.remove());
  visiblePins.filter(p => p.mode === '3d').forEach((p, i) => {
    const btn = document.createElement('button');
    btn.className = 'hotspot-3d';
    btn.slot = `hotspot-${i}`;
    btn.dataset.position = p.pos;
    btn.dataset.normal = p.norm;
    btn.textContent = getPinIcon(p.type);
    btn.onclick = (ev) => { ev.stopPropagation(); showPinDetails(p); };
    mv.appendChild(btn);
  });

  const list = document.getElementById('pinsListContainer');
  if (!visiblePins.length) {
    list.innerHTML = `<div class="muted">Пока нет отмеченных проломов или завалов.</div>`;
    return;
  }
  list.innerHTML = visiblePins.map(p => `
    <div class="stat-box" style="margin:0; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;" onclick='jumpToPin("${p.id}")'>
      <div>
        <b>${getPinIcon(p.type)} ${p.title}</b> ${p.secret ? '<span class="prio-badge prio-waiting">Скрыто</span>' : ''}
        <div class="muted">${p.mode === '3d' ? '3D-корпус Акко' : 'Уровень ' + p.level} ${p.desc ? '• ' + p.desc : ''}</div>
      </div>
      ${canEditWorld() ? `<button class="btn btn-sm" onclick='event.stopPropagation(); deletePin("${p.id}")'>🗑</button>` : ''}
    </div>
  `).join('');
}

function jumpToPin(id) {
  const p = worldState.pins.find(x => x.id === id);
  if (!p) return;
  if (p.mode === '3d') setVisualMode('3d');
  else { setVisualMode('lvl'); selectLevel(Number(p.level), false); }
  showPinDetails(p);
}

function showPinDetails(p) {
  openCardModal(`
    <div style="font-size:32px;">${getPinIcon(p.type)}</div>
    <h3 style="font-size:23px; color:var(--terracotta); margin:4px 0;">${p.title}</h3>
    <div class="muted" style="margin-bottom:8px;">${p.mode === '3d' ? 'На внешней модели Акко' : 'Уровень ' + p.level}</div>
    <p style="font-size:14px; line-height:1.45;">${p.desc || 'Дополнительного описания нет.'}</p>
    <button class="btn btn-primary" style="width:100%; margin-top:10px;" onclick="closeCardModal()">Закрыть</button>
  `);
}

async function deletePin(id) {
  if (!canEditWorld()) return showDmJoke();
  worldState.pins = worldState.pins.filter(p => p.id !== id);
  renderPins();
  await saveToCloud();
}

async function adjustStat(key, delta) {
  if (!canEditWorld()) return showDmJoke();
  worldState.stats[key] = Math.max(0, Number(worldState.stats[key]) + delta);
  renderStats();
  await saveToCloud();
}

function editExactStat(key, label) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Изменить: ${label}</h3>
    <input type="number" id="exactStatInp" value="${worldState.stats[key]}" />
    ${key === 'food' ? `<label class="muted" style="display:block; text-align:left; margin-top:8px;">Суточный расход пищи:</label><input type="number" id="exactFoodRate" value="${worldState.stats.foodRate}" />` : ''}
    <div style="display:flex; gap:8px; margin-top:12px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveExactStat('${key}')">Сохранить</button>
    </div>
  `);
}

async function saveExactStat(key) {
  worldState.stats[key] = Math.max(0, Number(document.getElementById('exactStatInp').value));
  if (key === 'food') worldState.stats.foodRate = Math.max(0, Number(document.getElementById('exactFoodRate').value));
  closeCardModal();
  renderStats();
  await saveToCloud();
}

async function toggleGem(idx) {
  if (!canEditWorld()) return showDmJoke();
  worldState.gems[idx].active = !worldState.gems[idx].active;
  renderStats();
  await saveToCloud();
}

function openAdvanceDayModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <div style="font-size:11px; letter-spacing:0.14em; color:var(--gold); font-weight:700;">ХРОНИКА ПОЛЁТА</div>
    <h3 style="font-size:24px; color:var(--terracotta); margin:4px 0 10px;">Завершить День ${worldState.route.currentDay}?</h3>
    <div style="text-align:left;">
      <label class="muted">Списать пищи за этот день (ед.):</label>
      <input type="number" id="advFoodInp" value="${worldState.stats.foodRate}" />
      <label class="muted" style="margin-top:8px; display:block;">Урон структуре:</label>
      <div style="display:flex; gap:6px;">
        <input type="number" id="advStructDmg" value="0" style="margin:0;" />
        <button class="btn btn-gold" onclick="document.getElementById('advStructDmg').value = Math.floor(Math.random()*4)+1">🎲 1d4</button>
      </div>
      <label class="muted" style="margin-top:8px; display:block;">Продвинуть по маршруту (+ дней):</label>
      <input type="number" id="advDaysStep" value="1" />
    </div>
    <div style="display:flex; gap:8px; margin-top:14px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="confirmAdvanceDay()">Подтвердить</button>
    </div>
  `);
}

async function confirmAdvanceDay() {
  const foodCost = Number(document.getElementById('advFoodInp').value || 0);
  const dmg = Number(document.getElementById('advStructDmg').value || 0);
  const step = Number(document.getElementById('advDaysStep').value || 1);
  worldState.stats.food = Math.max(0, worldState.stats.food - foodCost);
  worldState.stats.struct = Math.max(0, worldState.stats.struct - dmg);
  worldState.route.currentDay = Math.min(worldState.route.totalDays, Math.max(0, worldState.route.currentDay + step));
  closeCardModal();
  renderAll();
  await saveToCloud();
}

function addEffectModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Новый эффект Акко</h3>
    <input type="text" id="effTitleInp" placeholder="Название эффекта" />
    <textarea id="effDescInp" rows="2" placeholder="Описание..."></textarea>
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveEffect()">Добавить</button>
    </div>
  `);
}
async function saveEffect() {
  const title = document.getElementById('effTitleInp').value.trim();
  if (!title) return;
  worldState.effects.push({ id: "eff_" + Date.now(), title, desc: document.getElementById('effDescInp').value.trim() });
  closeCardModal();
  renderStats();
  await saveToCloud();
}
async function deleteEffect(id) {
  if (!canEditWorld()) return showDmJoke();
  worldState.effects = worldState.effects.filter(e => e.id !== id);
  renderStats();
  await saveToCloud();
}

function addNpcModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Добавить НИПа на борт</h3>
    <input type="text" id="npcNameInp" placeholder="Имя персонажа" />
    <input type="text" id="npcNoteInp" placeholder="Роль или статус" />
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveNpc()">Добавить</button>
    </div>
  `);
}
async function saveNpc() {
  const name = document.getElementById('npcNameInp').value.trim();
  if (!name) return;
  worldState.npcs.push({ id: "npc_" + Date.now(), name, note: document.getElementById('npcNoteInp').value.trim() });
  closeCardModal();
  renderStats();
  await saveToCloud();
}
async function deleteNpc(id) {
  if (!canEditWorld()) return showDmJoke();
  worldState.npcs = worldState.npcs.filter(n => n.id !== id);
  renderStats();
  await saveToCloud();
}

function getFantasyDate(dayNum) {
  const base = new Date(2026, 3, 1);
  base.setDate(base.getDate() + Number(dayNum));
  const months = ["января","февраля","марта","апреля","мая","июня","июля","августа"];
  return `${base.getDate()} ${months[base.getMonth()]}`;
}

async function changeCurrentDay(delta) {
  if (!canEditWorld()) return showDmJoke();
  setCurrentDay(Number(worldState.route.currentDay) + delta);
}

async function setCurrentDay(val) {
  if (!canEditWorld()) {
    document.getElementById('inputCurrentDay').value = worldState.route.currentDay;
    return showDmJoke();
  }
  worldState.route.currentDay = Math.max(0, Math.min(worldState.route.totalDays, Number(val) || 0));
  updateRouteVisuals();
  await saveToCloud();
}

function updateRouteVisuals() {
  const cur = Number(worldState.route.currentDay);
  const tot = Number(worldState.route.totalDays);
  const forecastAdd = Math.max(0, Number(document.getElementById('inputForecastDays').value || 0));
  const forecastDay = Math.min(tot, cur + forecastAdd);

  document.getElementById('inputCurrentDay').value = cur;
  document.getElementById('routeDateLabel').textContent = `День ${cur} • ${getFantasyDate(cur)}`;
  const kmDone = Math.round((cur / tot) * worldState.route.totalKm);
  document.getElementById('routeKmLabel').textContent = `Пройдено: ${kmDone.toLocaleString('ru-RU')} / 4 100 км`;
  document.getElementById('pinDayBadge').textContent = `День ${cur}`;
  document.getElementById('forecastResultText').textContent = `→ День ${forecastDay} (${getFantasyDate(forecastDay)})`;

  const sx = 471, sy = 67, ex = 188, ey = 578;
  const tCur = cur / tot;
  const tFore = forecastDay / tot;

  const cx = sx + (ex - sx) * tCur;
  const cy = sy + (ey - sy) * tCur;
  const fx = sx + (ex - sx) * tFore;
  const fy = sy + (ey - sy) * tFore;

  const passedLine = document.getElementById('svgPassedLine');
  passedLine.setAttribute('x2', cx);
  passedLine.setAttribute('y2', cy);

  const foreLine = document.getElementById('svgForecastLine');
  foreLine.setAttribute('x1', cx);
  foreLine.setAttribute('y1', cy);
  foreLine.setAttribute('x2', fx);
  foreLine.setAttribute('y2', fy);

  const foreDot = document.getElementById('svgForecastDot');
  foreDot.setAttribute('cx', fx);
  foreDot.setAttribute('cy', fy);

  const pin = document.getElementById('akkoMapPin');
  pin.style.left = (cx / 10) + '%';
  pin.style.top = (cy / 7.25) + '%';
}

const PRIO_MAP = {
  urgent: { label: "Срочно", cls: "prio-urgent" },
  started: { label: "Начали", cls: "prio-started" },
  waiting: { label: "Ждёт", cls: "prio-waiting" },
  later: { label: "Потерпит", cls: "prio-later" },
  done: { label: "Закончили", cls: "prio-done" }
};

function editMainGoal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Главная цель Акко</h3>
    <input type="text" id="mainGoalInp" value="${worldState.mainGoal}" />
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveMainGoal()">Сохранить</button>
    </div>
  `);
}
async function saveMainGoal() {
  worldState.mainGoal = document.getElementById('mainGoalInp').value.trim() || worldState.mainGoal;
  closeCardModal();
  renderTasks();
  await saveToCloud();
}

function openAddTaskModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Новая проблема / задача</h3>
    <input type="text" id="newTaskTitle" placeholder="Название задачи..." />
    <select id="newTaskPrio">
      <option value="urgent">Срочно</option>
      <option value="started">Начали</option>
      <option value="waiting" selected>Ждёт</option>
      <option value="later">Потерпит</option>
      <option value="done">Закончили</option>
    </select>
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveNewTask()">Добавить</button>
    </div>
  `);
}

async function saveNewTask() {
  const title = document.getElementById('newTaskTitle').value.trim();
  if (!title) return;
  worldState.tasks.unshift({ id: "task_" + Date.now(), title, priority: document.getElementById('newTaskPrio').value, subs: [] });
  closeCardModal();
  renderTasks();
  await saveToCloud();
}

async function cycleTaskPriority(taskId) {
  if (!canEditWorld()) return showDmJoke();
  const order = ['urgent', 'started', 'waiting', 'later', 'done'];
  const t = worldState.tasks.find(x => x.id === taskId);
  if (!t) return;
  t.priority = order[(order.indexOf(t.priority) + 1) % order.length];
  renderTasks();
  await saveToCloud();
}

async function toggleSubtask(taskId, subIdx) {
  if (!canEditWorld()) return showDmJoke();
  const t = worldState.tasks.find(x => x.id === taskId);
  if (!t) return;
  t.subs[subIdx].done = !t.subs[subIdx].done;
  renderTasks();
  await saveToCloud();
}

function addSubtaskPrompt(taskId) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`
    <h3 style="font-size:20px; color:var(--terracotta); margin-bottom:8px;">Добавить подзадачу</h3>
    <input type="text" id="newSubText" placeholder="Шаг решения..." />
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveSubtask('${taskId}')">Добавить</button>
    </div>
  `);
}

async function saveSubtask(taskId) {
  const txt = document.getElementById('newSubText').value.trim();
  if (!txt) return;
  const t = worldState.tasks.find(x => x.id === taskId);
  if (t) {
    t.subs = t.subs || [];
    t.subs.push({ text: txt, done: false });
  }
  closeCardModal();
  renderTasks();
  await saveToCloud();
}

async function deleteTask(taskId) {
  if (!canEditWorld()) return showDmJoke();
  worldState.tasks = worldState.tasks.filter(x => x.id !== taskId);
  renderTasks();
  await saveToCloud();
}

function openAddHeroGoalModal() {
  if (!canEditParty()) return showDmJoke();
  const opts = worldState.party.map((p, i) => `<option value="${i}">${p.hero}</option>`).join('');
  openCardModal(`
    <h3 style="font-size:22px; color:var(--terracotta); margin-bottom:8px;">Новая цель героя</h3>
    <select id="heroSelectInp">${opts}</select>
    <input type="text" id="heroGoalInp" placeholder="Цель персонажа..." />
    <select id="heroGoalPrio">
      <option value="urgent">Срочно</option>
      <option value="started" selected>Начали</option>
      <option value="waiting">Ждёт</option>
      <option value="done">Закончили</option>
    </select>
    <div style="display:flex; gap:8px; margin-top:10px;">
      <button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button>
      <button class="btn btn-primary" style="flex:1;" onclick="saveHeroGoal()">Добавить</button>
    </div>
  `);
}

async function saveHeroGoal() {
  const idx = Number(document.getElementById('heroSelectInp').value);
  const text = document.getElementById('heroGoalInp').value.trim();
  if (!text) return;
  worldState.party[idx].goals = worldState.party[idx].goals || [];
  worldState.party[idx].goals.push({ text, status: document.getElementById('heroGoalPrio').value });
  closeCardModal();
  renderParty();
  await saveToCloud();
}

async function cycleHeroGoal(hIdx, gIdx) {
  if (!canEditParty()) return showDmJoke();
  const order = ['urgent', 'started', 'waiting', 'done'];
  const g = worldState.party[hIdx].goals[gIdx];
  g.status = order[(order.indexOf(g.status) + 1) % order.length];
  renderParty();
  await saveToCloud();
}

async function deleteHeroGoal(hIdx, gIdx) {
  if (!canEditParty()) return showDmJoke();
  worldState.party[hIdx].goals.splice(gIdx, 1);
  renderParty();
  await saveToCloud();
}

async function toggleMaintenance() {
  if (currentRole !== 'admin') return;
  worldState.maintenance = !worldState.maintenance;
  renderAll();
  await saveToCloud();
}

async function saveSecurityConfig() {
  if (currentRole !== 'admin') return;
  worldState.security.playerQ = document.getElementById('cfgPlayerQ').value.trim();
  worldState.security.playerA = document.getElementById('cfgPlayerA').value.trim();
  worldState.security.playerKw = document.getElementById('cfgPlayerKw').value.trim();
  worldState.security.typoJoke = document.getElementById('cfgTypoJoke').checked;
  worldState.security.dmQ = document.getElementById('cfgDmQ').value.trim();
  worldState.security.dmA = document.getElementById('cfgDmA').value.trim();
  worldState.security.adminPin = document.getElementById('cfgAdminPin').value.trim();
  await saveToCloud();
  showD20Result(20, "Настройки сохранены!", "Новые вопросы доступа и PIN-код мгновенно обновлены.");
}

async function clearAlerts() {
  if (currentRole !== 'admin') return;
  worldState.alerts = [];
  renderAdminPanel();
  await saveToCloud();
}

function renderAll() {
  const roleTitles = { guest: "👁 Гость", player: "🎲 Игрок", dm: "☀️ Великий Мастер", admin: "🦂 Администратор" };
  document.getElementById('currentRoleBtn').textContent = roleTitles[currentRole] || "👁 Гость";

  const maint = Boolean(worldState.maintenance && currentRole !== 'admin');
  document.getElementById('maintenanceScreen').classList.toggle('active', maint);
  document.querySelectorAll('.dm-only').forEach(el => el.classList.toggle('hidden', !canEditWorld()));

  renderStats();
  renderPins();
  updateRouteVisuals();
  renderTasks();
  renderParty();
  renderAdminPanel();
}

function renderStats() {
  const s = worldState.stats;
  document.getElementById('valStruct').textContent = s.struct;
  document.getElementById('maxStruct').textContent = s.structMax;
  const pctStruct = Math.min(100, Math.round((s.struct / s.structMax) * 100));
  document.getElementById('barStruct').style.width = pctStruct + '%';
  document.getElementById('structCritLabel').textContent = pctStruct <= 10 ? "⚠️ КРИТИЧЕСКИЙ (<10%)" : "";

  document.getElementById('valEnergy').textContent = s.energy;
  document.getElementById('maxEnergy').textContent = s.energyMax;
  document.getElementById('barEnergy').style.width = Math.min(100, Math.round((s.energy / s.energyMax) * 100)) + '%';

  document.getElementById('valFood').textContent = s.food;
  document.getElementById('valFoodRate').textContent = s.foodRate;
  const daysLeft = s.foodRate > 0 ? Math.floor(s.food / s.foodRate) : "∞";
  document.getElementById('foodDaysLeft').textContent = `(на ~${daysLeft} дн.)`;

  document.getElementById('valTsreke').textContent = s.tsreke;
  document.getElementById('valWater').textContent = s.water;
  document.getElementById('valPop').textContent = s.pop;
  document.getElementById('valSpeed').textContent = s.speed;

  document.getElementById('gemsContainer').innerHTML = worldState.gems.map((g, i) => `
    <div class="gem-chip ${g.active ? 'active' : ''}" onclick="toggleGem(${i})">
      <div style="font-size:18px;">${g.icon}</div>
      <div>${g.name}</div>
    </div>
  `).join('');

  document.getElementById('effectsList').innerHTML = worldState.effects.map(e => `
    <div class="stat-box" style="margin:0; padding:8px 10px;">
      <div class="row-between">
        <b style="font-size:13px;">${e.title}</b>
        ${canEditWorld() ? `<button class="btn btn-sm" onclick="deleteEffect('${e.id}')">✕</button>` : ''}
      </div>
      <div class="muted" style="margin-top:2px;">${e.desc}</div>
    </div>
  `).join('');

  document.getElementById('npcsList').innerHTML = worldState.npcs.map(n => `
    <div class="row-between" style="background:var(--bg-card-alt); padding:6px 10px; border-radius:10px; font-size:13px;">
      <div><b>${n.name}</b> <span class="muted">${n.note ? '— ' + n.note : ''}</span></div>
      ${canEditWorld() ? `<button class="btn btn-sm" onclick="deleteNpc('${n.id}')">✕</button>` : ''}
    </div>
  `).join('');
}

function renderTasks() {
  document.getElementById('mainGoalText').textContent = worldState.mainGoal;
  document.getElementById('tasksContainer').innerHTML = worldState.tasks.map(t => {
    const pr = PRIO_MAP[t.priority] || PRIO_MAP.waiting;
    const subsHtml = (t.subs || []).map((sub, idx) => `
      <div style="display:flex; align-items:center; gap:6px; padding:4px 0 4px 10px; font-size:13px; cursor:pointer;" onclick="toggleSubtask('${t.id}', ${idx})">
        <span>${sub.done ? '☑️' : '⬜'}</span>
        <span style="${sub.done ? 'text-decoration:line-through; opacity:0.6;' : ''}">${sub.text}</span>
      </div>
    `).join('');

    return `
      <div class="stat-box" style="margin:0;">
        <div class="row-between">
          <b style="font-size:14px; ${t.priority === 'done' ? 'text-decoration:line-through; opacity:0.65;' : ''}">${t.title}</b>
          <div style="display:flex; align-items:center; gap:5px;">
            <span class="prio-badge ${pr.cls}" style="cursor:pointer;" onclick="cycleTaskPriority('${t.id}')">${pr.label}</span>
            ${canEditWorld() ? `<button class="btn btn-sm" onclick="addSubtaskPrompt('${t.id}')">+шаг</button><button class="btn btn-sm" onclick="deleteTask('${t.id}')">✕</button>` : ''}
          </div>
        </div>
        ${subsHtml ? `<div style="margin-top:6px; border-left:2px solid var(--border-mucha);">${subsHtml}</div>` : ''}
      </div>
    `;
  }).join('');
}

function renderParty() {
  document.getElementById('partyContainer').innerHTML = worldState.party.map((heroObj, hIdx) => {
    const goalsHtml = (heroObj.goals || []).map((g, gIdx) => {
      const pr = PRIO_MAP[g.status] || PRIO_MAP.started;
      return `
        <div class="row-between" style="padding:5px 0; border-top:1px dashed rgba(199,168,118,0.5); font-size:13px;">
          <span style="${g.status === 'done' ? 'text-decoration:line-through; opacity:0.6;' : ''}">• ${g.text}</span>
          <div style="display:flex; align-items:center; gap:5px;">
            <span class="prio-badge ${pr.cls}" style="cursor:pointer;" onclick="cycleHeroGoal(${hIdx}, ${gIdx})">${pr.label}</span>
            ${canEditParty() ? `<button class="btn btn-sm" onclick="deleteHeroGoal(${hIdx}, ${gIdx})">✕</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="stat-box" style="margin:0;">
        <div style="font-family:'Cormorant Garamond',serif; font-size:20px; font-weight:700; color:var(--terracotta); margin-bottom:4px;">🛡 ${heroObj.hero}</div>
        ${goalsHtml || '<div class="muted">Личных целей пока не записано</div>'}
      </div>
    `;
  }).join('');
}

function renderAdminPanel() {
  const isAdmin = currentRole === 'admin';
  document.getElementById('adminPanelCard').classList.toggle('hidden', !isAdmin);
  if (!isAdmin) return;

  document.getElementById('btnToggleMaint').textContent = worldState.maintenance ? "🟢 Выключить ремонт" : "🚧 Включить ремонт";
  document.getElementById('cfgPlayerQ').value = worldState.security.playerQ || "";
  document.getElementById('cfgPlayerA').value = worldState.security.playerA || "";
  document.getElementById('cfgPlayerKw').value = worldState.security.playerKw || "";
  document.getElementById('cfgTypoJoke').checked = Boolean(worldState.security.typoJoke);
  document.getElementById('cfgDmQ').value = worldState.security.dmQ || "";
  document.getElementById('cfgDmA').value = worldState.security.dmA || "";
  document.getElementById('cfgAdminPin').value = worldState.security.adminPin || "1404";

  const alertsEl = document.getElementById('securityAlertsList');
  if (!worldState.alerts || !worldState.alerts.length) {
    alertsEl.textContent = "Тревог пока нет. Скорпиончики Цреке на посту.";
  } else {
    alertsEl.innerHTML = worldState.alerts.map(a => `
      <div style="padding:4px 0; border-bottom:1px solid rgba(199,168,118,0.4);">
        ⚠️ <b>${a.time}</b> — провал 5 попыток входа (${a.role}), последний ввод: «${a.lastTry}»
      </div>
    `).join('');
  }
}

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-view').forEach(v => v.classList.add('hidden'));
  document.getElementById('tab-' + tabId).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

function openCardModal(html) {
  document.getElementById('cardModalBody').innerHTML = html;
  document.getElementById('cardModal').classList.add('open');
}
function closeCardModal() {
  document.getElementById('cardModal').classList.remove('open');
}

loadFromCloud();
