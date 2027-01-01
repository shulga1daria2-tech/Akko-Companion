const DM_JOKES = [
  {
    title: "На вас с неба летит рояль!",
    text: "Ой, кажется у вас нет божественного доступа Мастера. Вы зашли на территорию Мастера — из облаков прямо в кусты рядом с вами пикирует концертный рояль!",
    svg: `<svg width="140" height="85" viewBox="0 0 160 95"><ellipse cx="80" cy="80" rx="55" ry="11" fill="#4E6E50"/><circle cx="52" cy="74" r="14" fill="#638765"/><circle cx="106" cy="74" r="15" fill="#638765"/><path d="M55,20 L105,20 L105,40 C105,50 75,50 70,40 L55,40 Z" fill="#241B15" stroke="#B08238" stroke-width="2"/><rect x="57" y="40" width="32" height="5" fill="#FAF4E8"/></svg>`
  },
  {
    title: "Это оказался Мимик!",
    text: "Вы потянулись изменить свиток Мастера, но строка отрастила зубы и попыталась откусить вам палец.",
    svg: `<svg width="130" height="85" viewBox="0 0 150 95"><rect x="42" y="30" width="66" height="44" rx="6" fill="#7A4E2D" stroke="#241B15" stroke-width="2"/><path d="M42,48 L108,48" stroke="#241B15" stroke-width="3"/><polygon points="50,48 55,57 60,48 65,57 70,48 75,57 80,48 85,57 90,48 95,57 100,48" fill="#FAF4E8"/></svg>`
  }
];

let dragInfo = null;

function showDmJoke() {
  const j = DM_JOKES[Math.floor(Math.random() * DM_JOKES.length)];
  openCardModal(`<div style="font-size:11px; color:var(--gold);">БОЖЕСТВЕННЫЙ БАРЬЕР</div><h3 style="font-size:20px; margin:4px 0 8px;">${j.title}</h3><div style="margin:4px auto;">${j.svg}</div><p style="font-size:14px;">${j.text}</p><button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Понял, не трогаю</button>`);
}

function canEditWorld() { return currentRole === 'dm' || currentRole === 'admin'; }
function canEditParty() { return currentRole === 'player' || currentRole === 'dm' || currentRole === 'admin'; }

async function loadFromCloud() {
  try {
    const res = await fetch(`${DB_URL}/${DATA_NODE}.json`);
    const data = await res.json();
    if (data && data.stats) {
      worldState = { ...worldState, ...data };
      ['alerts','zones','residents','npcs','effects','boardTasks','globalTasks'].forEach(k => worldState[k] = data[k] || []);
      worldState.party = data.party || worldState.party;
      worldState.levels = data.levels || worldState.levels;
    } else {
      await saveToCloud();
    }
    setSyncStatus(true, "Акко синхронизирован");
  } catch (e) { setSyncStatus(false, "Офлайн-режим"); }
  renderAll();
}

async function saveToCloud() {
  setSyncStatus(true, "Сохранение...");
  try {
    await fetch(`${DB_URL}/${DATA_NODE}.json`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(worldState) });
    setSyncStatus(true, "Сохранено");
  } catch (e) { setSyncStatus(false, "Ошибка сети"); }
}

function setSyncStatus(ok, text) {
  document.getElementById('syncDot').style.background = ok ? '#4E6E50' : '#8F3329';
  document.getElementById('syncText').textContent = text;
}

setInterval(async () => {
  if (document.hidden) return;
  try {
    const res = await fetch(`${DB_URL}/${DATA_NODE}.json`);
    const data = await res.json();
    if (data && data.stats) {
      worldState = { ...worldState, ...data };
      ['alerts','zones','residents','npcs','effects','boardTasks','globalTasks'].forEach(k => worldState[k] = data[k] || []);
      worldState.party = data.party || worldState.party;
      renderAll();
    }
  } catch (_) {}
}, 7000);

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(dp[i-1][j] + 1, dp[i][j-1] + 1, dp[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    }
  }
  return dp[m][n];
}

function checkLockout() {
  const locked = Date.now() < Number(localStorage.getItem('akko_lock_until') || 0);
  document.getElementById('lockoutBanner').classList.toggle('hidden', !locked);
  return locked;
}

function openAuthModal() { checkLockout(); cancelChallenge(); document.getElementById('authModal').classList.add('open'); }
function enterAsGuest() { currentRole = 'guest'; localStorage.setItem('akko_role', 'guest'); document.getElementById('authModal').classList.remove('open'); renderAll(); }

function selectLoginRole(role) {
  if (checkLockout()) return showD20Result(1, "Вход заблокирован на 24 часа", "Вы исчерпали 5 попыток. Доступен только режим Гостя.");
  selectedChallengeRole = role;
  document.getElementById('roleCardsGrid').classList.add('hidden');
  document.getElementById('authChallengeBox').classList.remove('hidden');
  const inp = document.getElementById('challengeInput'); inp.value = '';
  document.getElementById('challengeQuestionText').textContent = role === 'player' ? "Вопрос для Игроков: " + worldState.security.playerQ : role === 'dm' ? "Вопрос для Мастера: " + worldState.security.dmQ : "Введите 4-значный PIN Администратора:";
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
  let ok = false, typoNote = "";

  if (selectedChallengeRole === 'admin') {
    ok = (raw === String(worldState.security.adminPin).trim());
  } else if (selectedChallengeRole === 'dm') {
    const t = worldState.security.dmA.toLowerCase().trim();
    ok = (clean === t || levenshtein(clean, t) <= 2 || clean.includes(t));
  } else if (selectedChallengeRole === 'player') {
    const t = worldState.security.playerA.toLowerCase().trim();
    const kws = (worldState.security.playerKw || "").toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    if (clean === t) ok = true;
    else {
      for (const kw of [t, ...kws]) {
        if (clean.includes(kw)) { ok = true; break; }
        for (const w of clean.split(/\s+/)) {
          if (w.length >= 3 && levenshtein(w, kw) <= 2) {
            ok = true;
            if (worldState.security.typoJoke && w !== t && kw === t) typoNote = `Правильно, но вообще-то его зовут ${worldState.security.playerA}, а не ${raw}!`;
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
    showD20Result(20, "Критический успех!", typoNote || "Добро пожаловать на борт Акко.");
  } else {
    const fails = Number(localStorage.getItem('akko_fails') || 0) + 1;
    localStorage.setItem('akko_fails', String(fails));
    if (fails >= 5) {
      localStorage.setItem('akko_lock_until', String(Date.now() + 86400000));
      checkLockout(); cancelChallenge();
      worldState.alerts.unshift({ time: new Date().toLocaleString('ru-RU'), role: selectedChallengeRole, lastTry: raw });
      await saveToCloud();
      showD20Result(1, "5 неудачных попыток!", "Если вы не из нашей кампании, рекомендуем войти в гостевом режиме. Вход закрыт на 24 часа.");
    } else {
      showD20Result(1, "Критическая неудача!", `Ответ неверный. Осталось попыток: ${5 - fails}.`);
    }
  }
}

function showD20Result(num, title, subtitle) {
  const color = num === 20 ? '#4E6E50' : '#8F3329';
  openCardModal(`<div style="font-size:11px; color:var(--gold);">ПРОВЕРКА ДОСТУПА</div><h3 style="font-size:22px; margin:4px 0 8px;">${title}</h3><svg width="96" height="96" viewBox="0 0 110 110" style="margin:4px auto;"><polygon points="55,10 95,33 95,77 55,100 15,77 15,33" fill="${color}" stroke="#B08238" stroke-width="2.2"/><text x="55" y="64" text-anchor="middle" fill="#FAF4E8" font-family="Pangolin, cursive" font-size="28">${num}</text></svg><p style="font-size:14px;">${subtitle}</p><button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Продолжить</button>`);
}

function setVisualMode(mode) {
  ['3d', 'bp', 'lvl'].forEach(m => {
    document.getElementById(`view-${m}`).classList.toggle('hidden', m !== mode);
    document.getElementById(`vmode-${m}`).classList.toggle('active', m === mode);
  });
  if (mode === 'lvl') selectLevel(currentLevelIdx);
}

function resetCamera3D() { const mv = document.getElementById('akkoModel'); if (mv) mv.cameraOrbit = "35deg 68deg 105%"; }

function selectLevel(idx) {
  currentLevelIdx = idx;
  document.querySelectorAll('.lvl-btn').forEach(b => b.classList.toggle('btn-primary', Number(b.dataset.lvl) === idx));
  const lvl = worldState.levels[idx] || { name: `Уровень ${idx}`, places: [] };
  document.getElementById('levelCaption').textContent = lvl.name;
  document.getElementById('levelImg').src = `${idx}.png`;
  document.getElementById('levelPlacesList').innerHTML = (lvl.places || []).map((pl, pIdx) => `
    <div class="stat-box" style="margin:0; padding:6px 8px;">
      <div class="row-between"><b class="inline-edit" onclick="editLevelPlace(${idx},${pIdx})">${pl.name}</b>${canEditWorld() ? `<button class="btn btn-sm" onclick="deleteLevelPlace(${idx},${pIdx})">✕</button>` : ''}</div>
      <div class="muted inline-edit" onclick="editLevelPlace(${idx},${pIdx})">${pl.desc}</div>
    </div>`).join('');
  renderZones();
}

function addLevelPlaceModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Новое место</h3><input type="text" id="plNameInp" placeholder="Название (или ?)" /><textarea id="plDescInp" rows="2" placeholder="Описание..."></textarea><div style="display:flex; gap:8px; margin-top:8px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveLevelPlace()">Добавить</button></div>`);
}
async function saveLevelPlace() {
  worldState.levels[currentLevelIdx].places.push({ name: document.getElementById('plNameInp').value.trim() || "?", desc: document.getElementById('plDescInp').value.trim() || "?" });
  closeCardModal(); selectLevel(currentLevelIdx); await saveToCloud();
}
function editLevelPlace(lIdx, pIdx) {
  if (!canEditWorld()) return showDmJoke();
  const pl = worldState.levels[lIdx].places[pIdx];
  openCardModal(`<h3 style="font-size:19px;">Редактировать место</h3><input type="text" id="editPlName" value="${pl.name}" /><textarea id="editPlDesc" rows="2">${pl.desc}</textarea><div style="display:flex; gap:8px; margin-top:8px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEditPlace(${lIdx},${pIdx})">Сохранить</button></div>`);
}
async function commitEditPlace(lIdx, pIdx) {
  worldState.levels[lIdx].places[pIdx] = { name: document.getElementById('editPlName').value.trim() || "?", desc: document.getElementById('editPlDesc').value.trim() || "?" };
  closeCardModal(); selectLevel(lIdx); await saveToCloud();
}
async function deleteLevelPlace(lIdx, pIdx) { if (!canEditWorld()) return showDmJoke(); worldState.levels[lIdx].places.splice(pIdx, 1); selectLevel(lIdx); await saveToCloud(); }

function toggleDrawZoneMode() {
  if (!canEditWorld()) return showDmJoke();
  drawingZoneMode = !drawingZoneMode; currentPolygonPoints = [];
  document.getElementById('btnDrawZone').textContent = drawingZoneMode ? "Обведите область..." : "+ Область";
  const svg = document.getElementById('levelZonesSvg');
  if (!drawingZoneMode) { svg.onpointerdown = svg.onpointermove = svg.onpointerup = null; return; }
  let active = false;
  const pt = (e) => { const r = svg.getBoundingClientRect(); return `${(((e.clientX - r.left)/r.width)*100).toFixed(1)},${(((e.clientY - r.top)/r.height)*100).toFixed(1)}`; };
  svg.onpointerdown = (e) => { active = true; currentPolygonPoints = [pt(e)]; renderZones(); };
  svg.onpointermove = (e) => { if (active) { currentPolygonPoints.push(pt(e)); renderZones(); } };
  svg.onpointerup = () => {
    if (!active) return; active = false; drawingZoneMode = false;
    document.getElementById('btnDrawZone').textContent = "+ Область";
    svg.onpointerdown = svg.onpointermove = svg.onpointerup = null;
    if (currentPolygonPoints.length > 2) openNewZoneForm('2d', { level: currentLevelIdx, points: currentPolygonPoints });
    currentPolygonPoints = [];
  };
}

function toggle3DPinMode() {
  if (!canEditWorld()) return showDmJoke();
  addingPinMode = !addingPinMode;
  document.getElementById('btnAdd3DPin').textContent = addingPinMode ? "Кликните по горе" : "+ Метка 3D";
}
function handle3DClick(e) {
  if (!addingPinMode) return;
  const hit = document.getElementById('akkoModel').positionAndNormalFromPoint(e.clientX, e.clientY);
  if (!hit) return;
  addingPinMode = false; document.getElementById('btnAdd3DPin').textContent = "+ Метка 3D";
  openNewZoneForm('3d', { pos: `${hit.position.x.toFixed(3)}m ${hit.position.y.toFixed(3)}m ${hit.position.z.toFixed(3)}m`, norm: `${hit.normal.x.toFixed(3)}m ${hit.normal.y.toFixed(3)}m ${hit.normal.z.toFixed(3)}m`, level: currentLevelIdx });
}

function openNewZoneForm(mode, coords) {
  openCardModal(`<h3 style="font-size:19px;">Новая область / отметка</h3><div style="text-align:left;"><select id="zoneTypeInp"><option value="hole">Дыра / пролом</option><option value="rubble">Завал / обрушение</option><option value="danger">Опасная зона</option></select><input type="text" id="zoneTitleInp" placeholder="Название..." /><textarea id="zoneDescInp" rows="2" placeholder="Описание..."></textarea><label style="display:flex; gap:6px; margin-top:6px;"><input type="checkbox" id="zoneSecretInp" style="width:auto;" /> Скрыть от игроков</label></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal(); renderZones();">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick='saveNewZone(${JSON.stringify(mode)}, ${JSON.stringify(coords)})'>Сохранить</button></div>`);
}
async function saveNewZone(mode, coords) {
  worldState.zones.push({ id: "z_" + Date.now(), mode, ...coords, type: document.getElementById('zoneTypeInp').value, title: document.getElementById('zoneTitleInp').value.trim() || "Область", desc: document.getElementById('zoneDescInp').value.trim(), secret: document.getElementById('zoneSecretInp').checked });
  closeCardModal(); renderZones(); await saveToCloud();
}

function renderZones() {
  const visible = worldState.zones.filter(z => !z.secret || canEditWorld());
  document.getElementById('zonesCountLabel').textContent = visible.length;
  const cols = { hole: { fill: "rgba(143,51,41,0.42)", stroke: "#8F3329", tag: "Пролом" }, rubble: { fill: "rgba(176,130,56,0.42)", stroke: "#B08238", tag: "Завал" }, danger: { fill: "rgba(105,62,130,0.42)", stroke: "#693E82", tag: "Опасность" } };
  let html = "";
  visible.filter(z => z.mode === '2d' && Number(z.level) === Number(currentLevelIdx)).forEach(z => {
    const c = cols[z.type] || cols.hole;
    html += `<polygon points="${z.points.join(' ')}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="0.9" onclick='showZoneDetails("${z.id}")' />`;
  });
  if (currentPolygonPoints.length > 1) html += `<polyline points="${currentPolygonPoints.join(' ')}" fill="rgba(176,130,56,0.25)" stroke="#B08238" stroke-width="1" />`;
  document.getElementById('levelZonesSvg').innerHTML = html;

  const mv = document.getElementById('akkoModel');
  mv.querySelectorAll('.hotspot-3d').forEach(n => n.remove());
  visible.filter(z => z.mode === '3d').forEach((z, i) => {
    const b = document.createElement('button'); b.className = 'hotspot-3d'; b.slot = `hotspot-${i}`; b.dataset.position = z.pos; b.dataset.normal = z.norm; b.textContent = i + 1;
    b.onclick = (e) => { e.stopPropagation(); showZoneDetails(z.id); }; mv.appendChild(b);
  });

  document.getElementById('zonesListContainer').innerHTML = visible.length ? visible.map(z => {
    const c = cols[z.type] || cols.hole;
    return `<div class="stat-box" style="margin:0; padding:6px 8px; display:flex; justify-content:space-between; align-items:center;" onclick='jumpToZone("${z.id}")'><div><b>[${c.tag}] ${z.title}</b><div class="muted">${z.mode === '3d' ? '3D-модель' : (worldState.levels[z.level]?.name || '')} ${z.desc ? '• ' + z.desc : ''}</div></div>${canEditWorld() ? `<button class="btn btn-sm" onclick='event.stopPropagation(); deleteZone("${z.id}")'>✕</button>` : ''}</div>`;
  }).join('') : `<div class="muted">Области проломов и завалов пока не отмечены.</div>`;
}

function jumpToZone(id) {
  const z = worldState.zones.find(x => x.id === id);
  if (!z) return;
  if (z.mode === '3d') setVisualMode('3d'); else { setVisualMode('lvl'); selectLevel(Number(z.level)); }
  showZoneDetails(id);
}
function showZoneDetails(id) {
  const z = worldState.zones.find(x => x.id === id);
  if (z) openCardModal(`<h3 style="font-size:20px;">${z.title}</h3><p style="font-size:14px;">${z.desc || 'Без описания'}</p><button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Закрыть</button>`);
}
async function deleteZone(id) { if (!canEditWorld()) return showDmJoke(); worldState.zones = worldState.zones.filter(z => z.id !== id); renderZones(); await saveToCloud(); }

// --- НАСТРАИВАЕМЫЕ КНОПКИ ШАГА (-5/-1/+1/+5) ---
function getSteps(key) {
  worldState.customSteps = worldState.customSteps || { struct: [-5, -1, 1, 5], energy: [-5, -1, 1, 5], food: [-5, -1, 1, 5], water: [-1, 1] };
  return worldState.customSteps[key] || [-5, -1, 1, 5];
}
function editStepsModal(key, label) {
  if (!canEditWorld()) return showDmJoke();
  const arr = getSteps(key);
  openCardModal(`<h3 style="font-size:19px;">Кнопки шага: ${label}</h3><div class="muted">Введите числа через запятую (например: -10, -1, 1, 10)</div><input type="text" id="stepsInp" value="${arr.join(', ')}" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveSteps('${key}')">Сохранить</button></div>`);
}
async function saveSteps(key) {
  const nums = document.getElementById('stepsInp').value.split(',').map(s => Number(s.trim())).filter(n => !isNaN(n) && n !== 0);
  if (nums.length) {
    worldState.customSteps = worldState.customSteps || {};
    worldState.customSteps[key] = nums;
    renderStats(); await saveToCloud();
  }
  closeCardModal();
}

async function adjustStat(k, d) { if (!canEditWorld()) return showDmJoke(); worldState.stats[k] = Math.max(0, Number(worldState.stats[k]) + d); renderStats(); await saveToCloud(); }
function editExactStat(k, l) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">${l}</h3><input type="number" id="exactStatInp" value="${worldState.stats[k]}" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveExactStat('${k}')">Сохранить</button></div>`);
}
async function saveExactStat(k) { worldState.stats[k] = Math.max(0, Number(document.getElementById('exactStatInp').value)); closeCardModal(); renderStats(); await saveToCloud(); }
function editField(k, l) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">${l}</h3><textarea id="fieldValInp" rows="3">${worldState.stats[k] || ""}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveField('${k}')">Сохранить</button></div>`);
}
async function saveField(k) { worldState.stats[k] = document.getElementById('fieldValInp').value.trim(); closeCardModal(); renderStats(); await saveToCloud(); }
async function adjustWater(d) {
  if (!canEditWorld()) return showDmJoke();
  const n = parseInt(String(worldState.stats.water), 10);
  worldState.stats.water = `${isNaN(n) ? Math.max(0, d) : Math.max(0, n + d)} ед.`; renderStats(); await saveToCloud();
}
async function setWaterInfinity() { if (!canEditWorld()) return showDmJoke(); worldState.stats.water = "∞ (бесконечно)"; worldState.stats.waterRate = "+∞/день"; renderStats(); await saveToCloud(); }
async function toggleGem(i) { if (!canEditWorld()) return showDmJoke(); worldState.gems[i].active = !worldState.gems[i].active; renderStats(); await saveToCloud(); }

function openAdvanceDayModal() {
  if (!canEditWorld()) return showDmJoke();
  const rate = Math.abs(parseInt(String(worldState.stats.foodRate), 10)) || 15;
  openCardModal(`<h3 style="font-size:20px;">Завершить День ${worldState.route.currentDay}?</h3><div style="text-align:left;"><label class="muted">Списать пищи:</label><input type="number" id="advFoodInp" value="${rate}" /><label class="muted">Урон структуре (%):</label><div style="display:flex; gap:6px;"><input type="number" id="advStructDmg" value="1" style="margin:0;" /><button class="btn btn-gold" onclick="document.getElementById('advStructDmg').value=Math.floor(Math.random()*4)+1">1d4</button></div><label class="muted">Дней вперёд по маршруту:</label><input type="number" id="advDaysStep" value="1" /></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="confirmAdvanceDay()">Подтвердить</button></div>`);
}
async function confirmAdvanceDay() {
  worldState.stats.food = Math.max(0, Number(worldState.stats.food) - Number(document.getElementById('advFoodInp').value || 0));
  worldState.stats.struct = Math.max(0, Number(worldState.stats.struct) - Number(document.getElementById('advStructDmg').value || 0));
  worldState.route.currentDay = Math.min(78, Math.max(0, worldState.route.currentDay + Number(document.getElementById('advDaysStep').value || 1)));
  closeCardModal(); renderAll(); await saveToCloud();
}

// --- РЕДАКТИРОВАНИЕ ЖИТЕЛЕЙ, НИПОВ, ЭФФЕКТОВ ---
function addResidentModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Добавить жителей</h3><input type="text" id="resN" placeholder="Народ..." /><input type="text" id="resC" placeholder="Кол-во..." /><input type="text" id="resM" placeholder="Примечание..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveRes()">Добавить</button></div>`);
}
async function saveRes() {
  const name = document.getElementById('resN').value.trim(); if (!name) return;
  worldState.residents.push({ id: "r_" + Date.now(), name, count: document.getElementById('resC').value.trim(), note: document.getElementById('resM').value.trim() });
  closeCardModal(); renderStats(); await saveToCloud();
}
function editResidentModal(i) {
  if (!canEditWorld()) return showDmJoke();
  const r = worldState.residents[i];
  openCardModal(`<h3 style="font-size:19px;">Редактировать жителей</h3><input type="text" id="eResN" value="${r.name}" /><input type="text" id="eResC" value="${r.count || ''}" /><input type="text" id="eResM" value="${r.note || ''}" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitRes(${i})">Сохранить</button></div>`);
}
async function commitRes(i) {
  worldState.residents[i] = { ...worldState.residents[i], name: document.getElementById('eResN').value.trim(), count: document.getElementById('eResC').value.trim(), note: document.getElementById('eResM').value.trim() };
  closeCardModal(); renderStats(); await saveToCloud();
}
async function deleteResident(i) { if (!canEditWorld()) return showDmJoke(); worldState.residents.splice(i, 1); renderStats(); await saveToCloud(); }

function addNpcModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Добавить НИПа</h3><input type="text" id="npcN" placeholder="Имя..." /><input type="text" id="npcM" placeholder="Описание..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNpc()">Добавить</button></div>`);
}
async function saveNpc() {
  const name = document.getElementById('npcN').value.trim(); if (!name) return;
  worldState.npcs.push({ id: "n_" + Date.now(), name, note: document.getElementById('npcM').value.trim() });
  closeCardModal(); renderStats(); await saveToCloud();
}
function editNpcModal(i) {
  if (!canEditWorld()) return showDmJoke();
  const n = worldState.npcs[i];
  openCardModal(`<h3 style="font-size:19px;">Редактировать НИПа</h3><input type="text" id="eNpcN" value="${n.name}" /><input type="text" id="eNpcM" value="${n.note || ''}" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitNpc(${i})">Сохранить</button></div>`);
}
async function commitNpc(i) {
  worldState.npcs[i] = { ...worldState.npcs[i], name: document.getElementById('eNpcN').value.trim(), note: document.getElementById('eNpcM').value.trim() };
  closeCardModal(); renderStats(); await saveToCloud();
}
async function deleteNpc(i) { if (!canEditWorld()) return showDmJoke(); worldState.npcs.splice(i, 1); renderStats(); await saveToCloud(); }

function addEffectModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Новый эффект</h3><textarea id="effT" rows="2" placeholder="Описание..."></textarea><textarea id="effD" rows="2" placeholder="Эффект:..."></textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveEff()">Добавить</button></div>`);
}
async function saveEff() {
  const title = document.getElementById('effT').value.trim(); if (!title) return;
  worldState.effects.push({ id: "e_" + Date.now(), title, desc: document.getElementById('effD').value.trim() });
  closeCardModal(); renderStats(); await saveToCloud();
}
function editEffectModal(i) {
  if (!canEditWorld()) return showDmJoke();
  const e = worldState.effects[i];
  openCardModal(`<h3 style="font-size:19px;">Редактировать эффект</h3><textarea id="eEffT" rows="2">${e.title}</textarea><textarea id="eEffD" rows="2">${e.desc || ''}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEff(${i})">Сохранить</button></div>`);
}
async function commitEff(i) {
  worldState.effects[i] = { ...worldState.effects[i], title: document.getElementById('eEffT').value.trim(), desc: document.getElementById('eEffD').value.trim() };
  closeCardModal(); renderStats(); await saveToCloud();
}
async function deleteEffect(i) { if (!canEditWorld()) return showDmJoke(); worldState.effects.splice(i, 1); renderStats(); await saveToCloud(); }

// --- МАРШРУТ ---
function getFantasyDate(d) {
  const b = new Date(2026, 3, 1); b.setDate(b.getDate() + Number(d));
  return `${b.getDate()} ${["января","февраля","марта","апреля","мая","июня","июля","августа"][b.getMonth()]}`;
}
async function changeCurrentDay(d) { if (!canEditWorld()) return showDmJoke(); setCurrentDay(Number(worldState.route.currentDay) + d); }
async function setCurrentDay(v) {
  if (!canEditWorld()) { document.getElementById('inputCurrentDay').value = worldState.route.currentDay; return showDmJoke(); }
  worldState.route.currentDay = Math.max(0, Math.min(78, Number(v) || 0)); updateRouteVisuals(); await saveToCloud();
}
function updateRouteVisuals() {
  const cur = Number(worldState.route.currentDay), tot = 78;
  const fDay = Math.min(tot, cur + Math.max(0, Number(document.getElementById('inputForecastDays').value || 0)));
  document.getElementById('inputCurrentDay').value = cur;
  document.getElementById('routeDateLabel').textContent = `День ${cur} • ${getFantasyDate(cur)}`;
  document.getElementById('routeKmLabel').textContent = `Пройдено: ${Math.round((cur/tot)*4100).toLocaleString('ru-RU')} / 4 100 км`;
  document.getElementById('pinDayBadge').textContent = `День ${cur}`;
  document.getElementById('forecastResultText').textContent = `→ День ${fDay} (${getFantasyDate(fDay)})`;
  const cx = 471 + (188 - 471) * (cur / tot), cy = 67 + (578 - 67) * (cur / tot);
  const fx = 471 + (188 - 471) * (fDay / tot), fy = 67 + (578 - 67) * (fDay / tot);
  document.getElementById('svgPassedLine').setAttribute('x2', cx); document.getElementById('svgPassedLine').setAttribute('y2', cy);
  const fl = document.getElementById('svgForecastLine'); fl.setAttribute('x1', cx); fl.setAttribute('y1', cy); fl.setAttribute('x2', fx); fl.setAttribute('y2', fy);
  document.getElementById('svgForecastDot').setAttribute('cx', fx); document.getElementById('svgForecastDot').setAttribute('cy', fy);
  const pin = document.getElementById('akkoMapPin'); pin.style.left = (cx / 10) + '%'; pin.style.top = (cy / 7.25) + '%';
}

// --- ЗАДАЧИ, ПЕРСОНАЖИ, ПОЛНОЕ РЕДАКТИРОВАНИЕ И ПЕРЕТАСКИВАНИЕ ---
function buildStatusSelect(val, fn) {
  return `<select class="status-select st-${val}" onchange="${fn}">${STATUS_OPTIONS.map(o => `<option value="${o.val}" ${o.val===val?'selected':''}>${o.label}</option>`).join('')}</select>`;
}
function editMainGoal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Общая цель</h3><textarea id="mgInp" rows="2">${worldState.mainGoal}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveMG()">Сохранить</button></div>`);
}
async function saveMG() { worldState.mainGoal = document.getElementById('mgInp').value.trim() || worldState.mainGoal; closeCardModal(); renderTasks(); await saveToCloud(); }

function openAddTaskModal(kind) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Новая задача</h3><input type="text" id="ntT" placeholder="Текст..." /><select id="ntS">${STATUS_OPTIONS.map(o=>`<option value="${o.val}">${o.label}</option>`).join('')}</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNT('${kind}')">Добавить</button></div>`);
}
async function saveNT(kind) {
  const title = document.getElementById('ntT').value.trim(); if (!title) return;
  const status = document.getElementById('ntS').value;
  if (kind === 'board') worldState.boardTasks.push({ id: "bt_"+Date.now(), status, title });
  else worldState.globalTasks.push({ id: "gt_"+Date.now(), status, title, subs: [] });
  closeCardModal(); renderTasks(); await saveToCloud();
}
function editTaskModal(kind, i) {
  if (!canEditWorld()) return showDmJoke();
  const item = kind === 'board' ? worldState.boardTasks[i] : worldState.globalTasks[i];
  openCardModal(`<h3 style="font-size:19px;">Редактировать текст</h3><textarea id="etInp" rows="2">${item.title}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitTaskText('${kind}',${i})">Сохранить</button></div>`);
}
async function commitTaskText(kind, i) {
  const v = document.getElementById('etInp').value.trim(); if (!v) return;
  if (kind === 'board') worldState.boardTasks[i].title = v; else worldState.globalTasks[i].title = v;
  closeCardModal(); renderTasks(); await saveToCloud();
}
async function changeTaskStatus(kind, i, v) {
  if (!canEditWorld()) { renderTasks(); return showDmJoke(); }
  if (kind === 'board') worldState.boardTasks[i].status = v; else worldState.globalTasks[i].status = v;
  renderTasks(); await saveToCloud();
}
async function deleteTaskItem(kind, i) {
  if (!canEditWorld()) return showDmJoke();
  if (kind === 'board') worldState.boardTasks.splice(i, 1); else worldState.globalTasks.splice(i, 1);
  renderTasks(); await saveToCloud();
}

function addSubtaskModal(i) {
  if (!canEditWorld()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Подзадача</h3><input type="text" id="nsT" placeholder="Текст..." /><select id="nsS">${STATUS_OPTIONS.map(o=>`<option value="${o.val}">${o.label}</option>`).join('')}</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveSub(${i})">Добавить</button></div>`);
}
async function saveSub(i) {
  const text = document.getElementById('nsT').value.trim(); if (!text) return;
  worldState.globalTasks[i].subs = worldState.globalTasks[i].subs || [];
  worldState.globalTasks[i].subs.push({ status: document.getElementById('nsS').value, text });
  closeCardModal(); renderTasks(); await saveToCloud();
}
function editSubModal(gi, si) {
  if (!canEditWorld()) return showDmJoke();
  const s = worldState.globalTasks[gi].subs[si];
  openCardModal(`<h3 style="font-size:19px;">Редактировать подзадачу</h3><textarea id="esInp" rows="2">${s.text}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitSub(${gi},${si})">Сохранить</button></div>`);
}
async function commitSub(gi, si) {
  const v = document.getElementById('esInp').value.trim(); if (!v) return;
  worldState.globalTasks[gi].subs[si].text = v; closeCardModal(); renderTasks(); await saveToCloud();
}
async function changeSubStatus(gi, si, v) { if (!canEditWorld()) { renderTasks(); return showDmJoke(); } worldState.globalTasks[gi].subs[si].status = v; renderTasks(); await saveToCloud(); }
async function deleteSubtask(gi, si) { if (!canEditWorld()) return showDmJoke(); worldState.globalTasks[gi].subs.splice(si, 1); renderTasks(); await saveToCloud(); }

// Drag & Drop сортировка для задач и целей
function onDragStart(e, listType, idx, extra) {
  dragInfo = { listType, idx, extra };
  e.currentTarget.classList.add('dragging');
}
function onDragOver(e) { e.preventDefault(); }
async function onDropItem(e, listType, targetIdx, extra) {
  e.preventDefault();
  if (!dragInfo || dragInfo.listType !== listType || dragInfo.extra !== extra || dragInfo.idx === targetIdx) return;
  let arr = listType === 'board' ? worldState.boardTasks : listType === 'global' ? worldState.globalTasks : worldState.party[extra].goals;
  const [moved] = arr.splice(dragInfo.idx, 1);
  arr.splice(targetIdx, 0, moved);
  dragInfo = null;
  renderTasks(); renderParty(); await saveToCloud();
}

function addCharacterModal() {
  if (!canEditParty()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Добавить персонажа</h3><input type="text" id="nhN" placeholder="Имя..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveChar()">Добавить</button></div>`);
}
async function saveChar() { const hero = document.getElementById('nhN').value.trim(); if (!hero) return; worldState.party.push({ hero, goals: [] }); closeCardModal(); renderParty(); await saveToCloud(); }
function editHeroModal(hi) {
  if (!canEditParty()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Редактировать имя</h3><input type="text" id="ehInp" value="${worldState.party[hi].hero}" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitHero(${hi})">Сохранить</button></div>`);
}
async function commitHero(hi) { const v = document.getElementById('ehInp').value.trim(); if (v) worldState.party[hi].hero = v; closeCardModal(); renderParty(); await saveToCloud(); }

function openAddHeroGoalModal(pre = 0) {
  if (!canEditParty()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Новая цель</h3><select id="hsI">${worldState.party.map((p,i)=>`<option value="${i}" ${i===pre?'selected':''}>${p.hero}</option>`).join('')}</select><input type="text" id="hgT" placeholder="Цель..." /><select id="hgS">${STATUS_OPTIONS.map(o=>`<option value="${o.val}">${o.label}</option>`).join('')}</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveHG()">Добавить</button></div>`);
}
async function saveHG() {
  const idx = Number(document.getElementById('hsI').value), text = document.getElementById('hgT').value.trim(); if (!text) return;
  worldState.party[idx].goals = worldState.party[idx].goals || [];
  worldState.party[idx].goals.push({ status: document.getElementById('hgS').value, text });
  closeCardModal(); renderParty(); await saveToCloud();
}
function editHeroGoalModal(hi, gi) {
  if (!canEditParty()) return showDmJoke();
  openCardModal(`<h3 style="font-size:19px;">Редактировать цель</h3><textarea id="ehgInp" rows="2">${worldState.party[hi].goals[gi].text}</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitHeroGoal(${hi},${gi})">Сохранить</button></div>`);
}
async function commitHeroGoal(hi, gi) { const v = document.getElementById('ehgInp').value.trim(); if (v) worldState.party[hi].goals[gi].text = v; closeCardModal(); renderParty(); await saveToCloud(); }
async function changeHeroGoalStatus(hi, gi, v) { if (!canEditParty()) { renderParty(); return showDmJoke(); } worldState.party[hi].goals[gi].status = v; renderParty(); await saveToCloud(); }
async function deleteHeroGoal(hi, gi) { if (!canEditParty()) return showDmJoke(); worldState.party[hi].goals.splice(gi, 1); renderParty(); await saveToCloud(); }

async function toggleMaintenance() { if (currentRole === 'admin') { worldState.maintenance = !worldState.maintenance; renderAll(); await saveToCloud(); } }
async function saveSecurityConfig() {
  if (currentRole !== 'admin') return;
  Object.assign(worldState.security, {
    playerQ: document.getElementById('cfgPlayerQ').value.trim(),
    playerA: document.getElementById('cfgPlayerA').value.trim(),
    playerKw: document.getElementById('cfgPlayerKw').value.trim(),
    typoJoke: document.getElementById('cfgTypoJoke').checked,
    dmQ: document.getElementById('cfgDmQ').value.trim(),
    dmA: document.getElementById('cfgDmA').value.trim(),
    adminPin: document.getElementById('cfgAdminPin').value.trim()
  });
  await saveToCloud(); showD20Result(20, "Настройки сохранены", "Вопросы и PIN обновлены.");
}
async function clearAlerts() { if (currentRole === 'admin') { worldState.alerts = []; renderAdminPanel(); await saveToCloud(); } }

function renderAll() {
  document.getElementById('currentRoleBtn').textContent = { guest: "Гость", player: "Игрок", dm: "Великий Мастер", admin: "Администратор" }[currentRole] || "Гость";
  document.getElementById('maintenanceScreen').classList.toggle('active', Boolean(worldState.maintenance && currentRole !== 'admin'));
  document.querySelectorAll('.dm-only').forEach(el => el.classList.toggle('hidden', !canEditWorld()));
  renderStats(); renderZones(); updateRouteVisuals(); renderTasks(); renderParty(); renderAdminPanel();
}

function renderStats() {
  const s = worldState.stats;
  document.getElementById('valStruct').textContent = s.struct; document.getElementById('valStructRate').textContent = s.structRate;
  document.getElementById('barStruct').style.width = Math.min(100, Math.max(0, Number(s.struct))) + '%';
  document.getElementById('structStepBtns').innerHTML = getSteps('struct').map(v => `<button class="btn btn-sm" onclick="adjustStat('struct',${v})">${v>0?'+'+v:v}%</button>`).join('') + `<button class="btn btn-sm" onclick="editExactStat('struct','Структура (%)')">✎</button><button class="btn btn-sm" onclick="editStepsModal('struct','Структура')">⚙</button>`;

  document.getElementById('valEnergy').textContent = s.energy; document.getElementById('valEnergyRate').textContent = s.energyRate;
  document.getElementById('valEnergyDesc').textContent = s.energyDesc;
  document.getElementById('barEnergy').style.width = Math.min(100, Math.max(0, Number(s.energy))) + '%';
  document.getElementById('energyStepBtns').innerHTML = getSteps('energy').map(v => `<button class="btn btn-sm" onclick="adjustStat('energy',${v})">${v>0?'+'+v:v}</button>`).join('') + `<button class="btn btn-sm" onclick="editExactStat('energy','Энергохранилище')">✎</button><button class="btn btn-sm" onclick="editStepsModal('energy','Энергия')">⚙</button>`;

  document.getElementById('valTsreke').textContent = s.tsreke; document.getElementById('valSpeed').textContent = s.speed; document.getElementById('valAltitude').textContent = s.altitude;
  document.getElementById('valFood').textContent = s.food; document.getElementById('valFoodRate').textContent = s.foodRate;
  document.getElementById('foodStepBtns').innerHTML = getSteps('food').map(v => `<button class="btn btn-sm" onclick="adjustStat('food',${v})">${v>0?'+'+v:v}</button>`).join('') + `<button class="btn btn-sm" onclick="editStepsModal('food','Пища')">⚙</button>`;

  document.getElementById('valWater').textContent = s.water; document.getElementById('valWaterRate').textContent = s.waterRate;
  document.getElementById('waterStepBtns').innerHTML = getSteps('water').map(v => `<button class="btn btn-sm" onclick="adjustWater(${v})">${v>0?'+'+v:v}</button>`).join('') + `<button class="btn btn-sm btn-gold" onclick="setWaterInfinity()">∞</button><button class="btn btn-sm" onclick="editStepsModal('water','Вода')">⚙</button>`;

  document.getElementById('gemsContainer').innerHTML = worldState.gems.map((g, i) => `<div class="gem-chip ${g.active?'active':''}" onclick="toggleGem(${i})">${g.active?'◆':'◇'} ${g.name}</div>`).join('');
  document.getElementById('residentsList').innerHTML = (worldState.residents || []).map((r, i) => `<div class="row-between stat-box" style="margin:0; padding:5px 8px;"><div class="inline-edit" onclick="editResidentModal(${i})"><b>${r.name}</b> ${r.count?`(${r.count})`:''} <span class="muted">${r.note || ''}</span></div>${canEditWorld()?`<button class="btn btn-sm" onclick="deleteResident(${i})">✕</button>`:''}</div>`).join('');
  document.getElementById('npcsList').innerHTML = (worldState.npcs || []).map((n, i) => `<div class="row-between stat-box" style="margin:0; padding:5px 8px;"><div class="inline-edit" onclick="editNpcModal(${i})"><b>${n.name}</b> <span class="muted">— ${n.note || ''}</span></div>${canEditWorld()?`<button class="btn btn-sm" onclick="deleteNpc(${i})">✕</button>`:''}</div>`).join('');
  document.getElementById('effectsList').innerHTML = (worldState.effects || []).map((e, i) => `<div class="stat-box" style="margin:0; padding:7px 9px;"><div class="row-between"><span class="inline-edit" onclick="editEffectModal(${i})">${e.title}</span>${canEditWorld()?`<button class="btn btn-sm" onclick="deleteEffect(${i})">✕</button>`:''}</div>${e.desc?`<div class="muted inline-edit" onclick="editEffectModal(${i})" style="margin-top:3px; color:var(--crimson);">${e.desc}</div>`:''}</div>`).join('');
}

function renderTasks() {
  document.getElementById('mainGoalText').textContent = worldState.mainGoal;
  document.getElementById('boardTasksContainer').innerHTML = (worldState.boardTasks || []).map((t, i) => `
    <div class="row-between stat-box" style="margin:0; padding:6px 8px;" draggable="${canEditWorld()}" ondragstart="onDragStart(event,'board',${i})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'board',${i})">
      <div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editTaskModal('board',${i})">${t.title}</span></div>
      <div style="display:flex; gap:4px;">${buildStatusSelect(t.status, `changeTaskStatus('board',${i},this.value)`)}${canEditWorld()?`<button class="btn btn-sm" onclick="deleteTaskItem('board',${i})">✕</button>`:''}</div>
    </div>`).join('');

  document.getElementById('globalTasksContainer').innerHTML = (worldState.globalTasks || []).map((gt, i) => {
    const subs = (gt.subs || []).map((sub, si) => `<div class="row-between" style="padding:3px 0 3px 12px; border-left:1px solid var(--gold-dim); margin-top:4px;"><span class="inline-edit" onclick="editSubModal(${i},${si})">↳ ${sub.text}</span><div style="display:flex; gap:4px;">${buildStatusSelect(sub.status, `changeSubStatus(${i},${si},this.value)`)}${canEditWorld()?`<button class="btn btn-sm" onclick="deleteSubtask(${i},${si})">✕</button>`:''}</div></div>`).join('');
    return `
      <div class="stat-box" style="margin:0; padding:6px 8px;" draggable="${canEditWorld()}" ondragstart="onDragStart(event,'global',${i})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'global',${i})">
        <div class="row-between"><div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><b class="inline-edit" onclick="editTaskModal('global',${i})">${gt.title}</b></div><div style="display:flex; gap:4px;">${buildStatusSelect(gt.status, `changeTaskStatus('global',${i},this.value)`)}${canEditWorld()?`<button class="btn btn-sm" onclick="addSubtaskModal(${i})">+шаг</button><button class="btn btn-sm" onclick="deleteTaskItem('global',${i})">✕</button>`:''}</div></div>
        ${subs}
      </div>`;
  }).join('');
}

function renderParty() {
  document.getElementById('partyContainer').innerHTML = (worldState.party || []).map((h, hi) => {
    const goals = (h.goals || []).map((g, gi) => `
      <div class="row-between" style="padding:4px 0; border-top:1px dashed var(--gold-dim);" draggable="${canEditParty()}" ondragstart="onDragStart(event,'goal',${gi},${hi})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'goal',${gi},${hi})">
        <div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editHeroGoalModal(${hi},${gi})">${g.text}</span></div>
        <div style="display:flex; gap:4px;">${buildStatusSelect(g.status, `changeHeroGoalStatus(${hi},${gi},this.value)`)}${canEditParty()?`<button class="btn btn-sm" onclick="deleteHeroGoal(${hi},${gi})">✕</button>`:''}</div>
      </div>`).join('');
    return `<div class="stat-box" style="margin:0;"><div class="row-between" style="margin-bottom:4px;"><b class="inline-edit" onclick="editHeroModal(${hi})" style="font-size:16px; color:var(--crimson);">${h.hero}</b>${canEditParty()?`<button class="btn btn-sm" onclick="openAddHeroGoalModal(${hi})">+ цель</button>`:''}</div>${goals || '<div class="muted">Целей пока нет</div>'}</div>`;
  }).join('');
}

function renderAdminPanel() {
  const isAdm = currentRole === 'admin';
  document.getElementById('adminPanelCard').classList.toggle('hidden', !isAdm);
  if (!isAdm) return;
  document.getElementById('btnToggleMaint').textContent = worldState.maintenance ? "Выключить ремонт" : "Включить ремонт";
  document.getElementById('cfgPlayerQ').value = worldState.security.playerQ || "";
  document.getElementById('cfgPlayerA').value = worldState.security.playerA || "";
  document.getElementById('cfgPlayerKw').value = worldState.security.playerKw || "";
  document.getElementById('cfgTypoJoke').checked = Boolean(worldState.security.typoJoke);
  document.getElementById('cfgDmQ').value = worldState.security.dmQ || "";
  document.getElementById('cfgDmA').value = worldState.security.dmA || "";
  document.getElementById('cfgAdminPin').value = worldState.security.adminPin || "1404";
  document.getElementById('securityAlertsList').innerHTML = (worldState.alerts && worldState.alerts.length) ? worldState.alerts.map(a => `<div>${a.time} — 5 ошибок входа (${a.role}), ввод: «${a.lastTry}»</div>`).join('') : "Тревог пока нет.";
}

function switchTab(t, b) {
  document.querySelectorAll('.tab-view').forEach(v => v.classList.add('hidden'));
  document.getElementById('tab-' + t).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(x => x.classList.remove('active'));
  if (b) b.classList.add('active');
}
function openCardModal(h) { document.getElementById('cardModalBody').innerHTML = h; document.getElementById('cardModal').classList.add('open'); }
function closeCardModal() { document.getElementById('cardModal').classList.remove('open'); }

loadFromCloud();
