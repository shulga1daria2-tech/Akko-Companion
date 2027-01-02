let dragInfo = null;
let routeTransform = { scale: 1, x: 0, y: 0 };
let lvlTransform = { scale: 1, x: 0, y: 0 };
let isSavingNow = false;
let hasLoadedCloud = false;

function getDeviceTag() {
  let tag = localStorage.getItem('akko_device_tag');
  if (!tag) {
    const ua = navigator.userAgent || "";
    const dev = /iPad|Tablet/i.test(ua) ? "Планшет" : (/Mobi|Android|iPhone/i.test(ua) ? "Телефон" : "ПК");
    const br = /Edg/i.test(ua) ? "Edge" : (/YaBrowser/i.test(ua) ? "Яндекс" : (/OPR|Opera/i.test(ua) ? "Opera" : (/Firefox/i.test(ua) ? "Firefox" : (/Chrome/i.test(ua) ? "Chrome" : (/Safari/i.test(ua) ? "Safari" : "Браузер")))));
    const num = Math.floor(100 + Math.random() * 900);
    tag = dev + " • " + br + " #" + num;
    localStorage.setItem('akko_device_tag', tag);
  }
  return tag;
}

function getPerms() {
  return Object.assign({ editTasks: true, editPartyGoals: true, manageHeroes: true, uploadAvatars: true, editWorldPins: true, editZones: false, editStats: false }, worldState.playerPermissions || {});
}
function canEditWorld() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().editStats); }
function canEditZones() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().editZones); }
function canEditTasks() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().editTasks); }
function canEditPartyGoals() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().editPartyGoals); }
function canManageHeroes() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().manageHeroes); }
function canUploadAvatars() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().uploadAvatars); }
function canEditWorldPins() { return currentRole === 'dm' || currentRole === 'admin' || (currentRole === 'player' && getPerms().editWorldPins); }
function getRoleLabel() { return ({ guest: "Гость", player: "Игрок", dm: "Мастер", admin: "Админ" }[currentRole] || "Гость") + " (" + getDeviceTag() + ")"; }

function logActivity(actionText) {
  worldState.activityLog = worldState.activityLog || [];
  worldState.activityLog.unshift({
    time: new Date().toLocaleString('ru-RU'),
    actor: getRoleLabel(),
    action: actionText
  });
  if (worldState.activityLog.length > 250) worldState.activityLog.length = 250;
}

function showDmJoke() {
  if (hasLoadedCloud) {
    worldState.lockedClicksCount = (worldState.lockedClicksCount || 0) + 1;
    logActivity("попытка нажать закрытую кнопку/зону (всего: " + worldState.lockedClicksCount + ")");
    saveToCloud();
  }
  const list = worldState.jokes || [];
  const j = list.length ? list[Math.floor(Math.random() * list.length)] : { title: "Барьер Мастера", text: "У вас нет доступа для изменения этого раздела.", img: "" };
  const imgHtml = j.img ? '<img src="' + j.img + '" style="max-width:190px; max-height:120px; object-fit:contain; display:block; margin:6px auto; border-radius:6px;" />' : '';
  openCardModal('<div style="font-size:11px; color:var(--gold);">БОЖЕСТВЕННЫЙ БАРЬЕР</div><h3 style="font-size:21px; margin:4px 0 6px;">' + j.title + '</h3>' + imgHtml + '<p style="font-size:14px;">' + j.text + '</p><button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Понял</button>');
}

function mergeCloudData(data) {
  if (!data || !data.stats) return;
  const localAp = worldState.appearance || {};
  worldState = Object.assign({}, worldState, data);
  worldState.playerPermissions = Object.assign({ editTasks: true, editPartyGoals: true, manageHeroes: true, uploadAvatars: true, editWorldPins: true, editZones: false, editStats: false }, data.playerPermissions || {});
  worldState.appearance = Object.assign({ customBg: "", bgScale: 500, customBlueprint: "", modalFrame: "", cardTex: "", cardTexSize: 320, cardTexOpacity: 0.18, cardTexTone: "none", levelImages: {}, icons: {} }, localAp, data.appearance || {});
  worldState.appearance.icons = Object.assign({}, localAp.icons || {}, (data.appearance && data.appearance.icons) || {});
  worldState.appearance.levelImages = Object.assign({}, localAp.levelImages || {}, (data.appearance && data.appearance.levelImages) || {});
  worldState.security = Object.assign({}, worldState.security, data.security || {});
  ['alerts','activityLog','zones','worldPins','residents','npcs','effects','boardTasks','globalTasks','dailyLog'].forEach(function(k) {
    worldState[k] = data[k] || worldState[k] || [];
  });
  worldState.jokes = (data.jokes && data.jokes.length) ? data.jokes : worldState.jokes;
  worldState.party = data.party || worldState.party;
  worldState.levels = data.levels || worldState.levels;
  worldState.gems = data.gems || worldState.gems;
}

async function loadFromCloud() {
  try {
    const res = await fetch(DB_URL + "/" + DATA_NODE + ".json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data && data.stats) mergeCloudData(data);
    hasLoadedCloud = true;
    setSyncStatus(true, "Акко синхронизирован");
  } catch (e) { setSyncStatus(false, "Офлайн-режим (запись на паузе)"); }
  applyAppearance();
  renderAll();
}

async function saveToCloud() {
  if (!hasLoadedCloud) { setSyncStatus(false, "Ожидание синхронизации..."); return; }
  isSavingNow = true;
  setSyncStatus(true, "Сохранение...");
  try {
    const res = await fetch(DB_URL + "/" + DATA_NODE + ".json", {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(worldState)
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    setSyncStatus(true, "Сохранено в облако");
  } catch (e) { setSyncStatus(false, "Ошибка записи: " + e.message); }
  finally { setTimeout(function() { isSavingNow = false; }, 1200); }
}

function setSyncStatus(ok, text) {
  document.getElementById('syncDot').style.background = ok ? '#4E6E50' : '#8F3329';
  document.getElementById('syncText').textContent = text;
}

setInterval(async function() {
  if (document.hidden || isSavingNow) return;
  if (document.getElementById('cardModal')?.classList.contains('open')) return;
  try {
    const res = await fetch(DB_URL + "/" + DATA_NODE + ".json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.stats && !isSavingNow) {
      mergeCloudData(data);
      hasLoadedCloud = true;
      applyAppearance();
      renderAll();
    }
  } catch (_) {}
}, 10000);

function applyAppearance() {
  const ap = worldState.appearance || {};
  document.documentElement.style.setProperty('--party-width', (worldState.partyWidth || 820) + 'px');
  document.body.style.backgroundImage = ap.customBg ? "url('" + ap.customBg + "')" : "url('bg_watercolor.png')";
  document.body.style.backgroundSize = (ap.bgScale || 500) + "px auto";

  document.documentElement.style.setProperty('--card-tex', ap.cardTex ? "url('" + ap.cardTex + "')" : "none");
  document.documentElement.style.setProperty('--card-tex-size', (ap.cardTexSize || 320) + "px");
  document.documentElement.style.setProperty('--card-tex-opacity', ap.cardTexOpacity !== undefined ? ap.cardTexOpacity : 0.18);
  document.documentElement.style.setProperty('--card-tex-filter', ap.cardTexTone || "none");

  const bpImg = document.getElementById('blueprintImg');
  if (bpImg) bpImg.src = ap.customBlueprint || "blueprint.png";

  ['cardModalBody', 'authScrollModal', 'maintModalCard'].forEach(function(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (ap.modalFrame) { el.classList.add('custom-frame'); el.style.backgroundImage = "url('" + ap.modalFrame + "')"; }
    else { el.classList.remove('custom-frame'); el.style.backgroundImage = ""; }
  });

  const ic = ap.icons || {};
  const roleMap = [
    { box: 'boxRoleDm', key: 'role_dm', fallback: '<span style="font-size:36px; color:var(--crimson);">☀</span>' },
    { box: 'boxRoleAdmin', key: 'role_admin', fallback: '<span style="font-size:36px; color:var(--crimson);">⚙</span>' },
    { box: 'boxRolePlayer', key: 'role_player', fallback: '<span style="font-size:28px; color:var(--crimson);">20 / 1</span>' },
    { box: 'boxRoleGuest', key: 'role_guest', fallback: '<span style="font-size:34px; color:var(--slate);">👁</span>' }
  ];
  roleMap.forEach(function(r) {
    const el = document.getElementById(r.box);
    if (el) el.innerHTML = ic[r.key] ? '<img src="' + ic[r.key] + '" alt="" />' : r.fallback;
  });

  const mvBox = document.getElementById('maintVisualBox');
  if (mvBox) {
    mvBox.innerHTML = ic.maint_tsreke
      ? '<img src="' + ic.maint_tsreke + '" style="max-width:210px; max-height:130px; object-fit:contain;" />'
      : '<svg width="190" height="100" viewBox="0 0 200 110"><rect x="74" y="20" width="52" height="28" fill="#D4C5AE" stroke="#8F3329" stroke-width="1.5"/><g transform="translate(38,54)"><ellipse cx="22" cy="24" rx="14" ry="8" fill="#8C6239" stroke="#241B15" stroke-width="1.5"/><path d="M10,22 Q2,8 14,4 Q20,2 18,9" fill="none" stroke="#8C6239" stroke-width="3" stroke-linecap="round"/><path d="M24,16 A9,8 0 0,1 40,16 Z" fill="#E6B422" stroke="#241B15" stroke-width="1"/></g><g transform="translate(114,54)"><ellipse cx="26" cy="24" rx="14" ry="8" fill="#8C6239" stroke="#241B15" stroke-width="1.5"/><path d="M38,22 Q46,8 34,4 Q28,2 30,9" fill="none" stroke="#8C6239" stroke-width="3" stroke-linecap="round"/><path d="M8,16 A9,8 0 0,1 24,16 Z" fill="#E6B422" stroke="#241B15" stroke-width="1"/></g></svg>';
  }
}

function compressImageFile(file, maxDim, quality, callback) {
  const reader = new FileReader();
  reader.onload = function(ev) {
    const img = new Image();
    img.onload = function() {
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      callback(c.toDataURL('image/webp', quality));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

async function togglePlayerPerm(key, val) {
  if (currentRole !== 'admin') return;
  worldState.playerPermissions = getPerms();
  worldState.playerPermissions[key] = val;
  logActivity("право Игрока «" + key + "» → " + (val ? "РАЗРЕШЕНО" : "ЗАКРЫТО"));
  renderAll(); await saveToCloud();
}

function previewPartyWidth(v) { document.getElementById('partyWidthLabel').textContent = v + " px"; document.documentElement.style.setProperty('--party-width', v + 'px'); }
async function savePartyWidth(v) { if (currentRole === 'admin') { worldState.partyWidth = Number(v); await saveToCloud(); } }

function uploadSeamlessBg(e) {
  const file = e.target.files[0]; if (!file || currentRole !== 'admin') return;
  compressImageFile(file, 550, 0.78, async function(d) { worldState.appearance.customBg = d; applyAppearance(); renderDesignPanel(); await saveToCloud(); });
}
async function resetSeamlessBg() { if (currentRole === 'admin') { worldState.appearance.customBg = ""; applyAppearance(); renderDesignPanel(); await saveToCloud(); } }
function previewBgScale(v) { document.getElementById('bgScaleLabel').textContent = v + " px"; document.body.style.backgroundSize = v + "px auto"; }
async function saveBgScale(v) { if (currentRole === 'admin') { worldState.appearance.bgScale = Number(v); await saveToCloud(); } }

function uploadCardTexture(e) {
  const file = e.target.files[0]; if (!file || currentRole !== 'admin') return;
  compressImageFile(file, 450, 0.75, async function(d) { worldState.appearance.cardTex = d; applyAppearance(); renderDesignPanel(); await saveToCloud(); });
}
async function resetCardTexture() { if (currentRole === 'admin') { worldState.appearance.cardTex = ""; applyAppearance(); renderDesignPanel(); await saveToCloud(); } }
function previewCardTexStyle() {
  const sz = document.getElementById('cardTexSizeRange').value;
  const op = Number(document.getElementById('cardTexOpRange').value) / 100;
  const tn = document.getElementById('cardTexToneSel').value;
  document.getElementById('cardTexSizeLabel').textContent = sz + " px";
  document.getElementById('cardTexOpLabel').textContent = Math.round(op * 100) + "%";
  document.documentElement.style.setProperty('--card-tex-size', sz + "px");
  document.documentElement.style.setProperty('--card-tex-opacity', op);
  document.documentElement.style.setProperty('--card-tex-filter', tn);
}
async function saveCardTexStyle() {
  if (currentRole !== 'admin') return;
  worldState.appearance.cardTexSize = Number(document.getElementById('cardTexSizeRange').value);
  worldState.appearance.cardTexOpacity = Number(document.getElementById('cardTexOpRange').value) / 100;
  worldState.appearance.cardTexTone = document.getElementById('cardTexToneSel').value;
  await saveToCloud();
}

function uploadBlueprintFile(e) {
  const file = e.target.files[0]; if (!file || !canEditWorld()) return;
  compressImageFile(file, 1200, 0.85, async function(d) { worldState.appearance.customBlueprint = d; applyAppearance(); await saveToCloud(); });
}
function uploadModalFrame(e) {
  const file = e.target.files[0]; if (!file || currentRole !== 'admin') return;
  compressImageFile(file, 800, 0.85, async function(d) { worldState.appearance.modalFrame = d; applyAppearance(); renderDesignPanel(); await saveToCloud(); });
}
async function resetModalFrame() { if (currentRole === 'admin') { worldState.appearance.modalFrame = ""; applyAppearance(); renderDesignPanel(); await saveToCloud(); } }

function uploadCustomIcon(e, key) {
  const file = e.target.files[0]; if (!file || currentRole !== 'admin') return;
  compressImageFile(file, 260, 0.84, async function(d) { worldState.appearance.icons = worldState.appearance.icons || {}; worldState.appearance.icons[key] = d; applyAppearance(); renderAll(); await saveToCloud(); });
}
async function clearCustomIcon(key) { if (currentRole === 'admin') { delete worldState.appearance.icons[key]; applyAppearance(); renderAll(); await saveToCloud(); } }
function uploadHeroAvatar(e, hi) {
  const file = e.target.files[0]; if (!file || !canUploadAvatars()) return;
  compressImageFile(file, 360, 0.85, async function(d) { worldState.party[hi].avatar = d; renderParty(); logActivity("обновлён аватар: " + worldState.party[hi].hero); await saveToCloud(); });
}
function addJokeModal() {
  if (currentRole !== 'admin') return;
  openCardModal('<h3 style="font-size:19px;">Новая шутка</h3><input type="text" id="njTitle" placeholder="Заголовок..." /><textarea id="njText" rows="3" placeholder="Текст шутки..."></textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNewJoke()">Добавить</button></div>');
}
async function saveNewJoke() {
  const title = document.getElementById('njTitle').value.trim(), text = document.getElementById('njText').value.trim();
  if (!title || !text) return;
  worldState.jokes.push({ id: "jk_" + Date.now(), title: title, text: text, img: "" });
  closeCardModal(); renderDesignPanel(); await saveToCloud();
}
function editJokeModal(i) {
  if (currentRole !== 'admin') return;
  const jk = worldState.jokes[i];
  openCardModal('<h3 style="font-size:19px;">Редактировать шутку</h3><input type="text" id="ejTitle" value="' + jk.title + '" /><textarea id="ejText" rows="3">' + jk.text + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitJoke(' + i + ')">Сохранить</button></div>');
}
async function commitJoke(i) {
  worldState.jokes[i].title = document.getElementById('ejTitle').value.trim() || worldState.jokes[i].title;
  worldState.jokes[i].text = document.getElementById('ejText').value.trim() || worldState.jokes[i].text;
  closeCardModal(); renderDesignPanel(); await saveToCloud();
}
function uploadJokeImg(e, i) {
  const file = e.target.files[0]; if (!file || currentRole !== 'admin') return;
  compressImageFile(file, 450, 0.85, async function(d) { worldState.jokes[i].img = d; renderDesignPanel(); await saveToCloud(); });
}
async function deleteJoke(i) { if (currentRole === 'admin') { worldState.jokes.splice(i, 1); renderDesignPanel(); await saveToCloud(); } }

function pickRandomQuestion(role) {
  const list = role === 'player' ? (worldState.security.playerQuestions || []) : (worldState.security.dmQuestions || []);
  if (!list.length) return { id: "def", q: "Введите кодовое слово:", a: "Акко", kw: "акко", typoJoke: false };
  const lastId = localStorage.getItem("akko_last_q_" + role);
  const pool = list.length > 1 ? list.filter(function(item) { return item.id !== lastId; }) : list;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  localStorage.setItem("akko_last_q_" + role, chosen.id);
  return chosen;
}

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, function() { return Array(n + 1).fill(0); });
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
function enterAsGuest() {
  currentRole = 'guest'; localStorage.setItem('akko_role', 'guest');
  document.getElementById('authModal').classList.remove('open');
  renderAll();
}

function selectLoginRole(role) {
  if (checkLockout()) return showD20Result(1, "Вход заблокирован на 24 часа", "Вы исчерпали 5 попыток. Доступен только режим Гостя.");
  selectedChallengeRole = role;
  document.getElementById('roleCardsGrid').classList.add('hidden');
  document.getElementById('authChallengeBox').classList.remove('hidden');
  const inp = document.getElementById('challengeInput'); inp.value = '';
  if (role === 'admin') { activeChallengeItem = null; document.getElementById('challengeQuestionText').textContent = "Введите 4-значный PIN Администратора:"; }
  else { activeChallengeItem = pickRandomQuestion(role); document.getElementById('challengeQuestionText').textContent = activeChallengeItem.q; }
  setTimeout(function() { inp.focus(); }, 60);
}

function cancelChallenge() {
  selectedChallengeRole = null; activeChallengeItem = null;
  document.getElementById('roleCardsGrid').classList.remove('hidden');
  document.getElementById('authChallengeBox').classList.add('hidden');
}

function submitAuthChallenge() {
  if (checkLockout()) return;
  const raw = document.getElementById('challengeInput').value.trim();
  if (!raw) return;
  const clean = raw.toLowerCase().replace(/[^a-zа-яё0-9\s]/gi, '').trim();
  let ok = false, typoNote = "";

  if (selectedChallengeRole === 'admin') {
    ok = (raw === String(worldState.security.adminPin).trim());
  } else if (activeChallengeItem) {
    const t = (activeChallengeItem.a || "").toLowerCase().trim();
    const kws = (activeChallengeItem.kw || "").toLowerCase().split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    if (clean === t) ok = true;
    else {
      const all = [t].concat(kws);
      for (let i = 0; i < all.length; i++) {
        const kw = all[i];
        if (!kw) continue;
        if (clean.indexOf(kw) !== -1) { ok = true; break; }
        const words = clean.split(/\s+/);
        for (let j = 0; j < words.length; j++) {
          const w = words[j];
          if (w.length >= 3 && levenshtein(w, kw) <= 2) {
            ok = true;
            if (activeChallengeItem.typoJoke && w !== t && kw === t) typoNote = "Правильно, но вообще-то это пишется «" + activeChallengeItem.a + "», а не «" + raw + "»!";
            break;
          }
        }
        if (ok) break;
      }
    }
  }

  const targetName = { player: "Игрок", dm: "Великий Мастер", admin: "Администратор" }[selectedChallengeRole] || selectedChallengeRole;
  const devTag = getDeviceTag();
  const loggedAnswer = selectedChallengeRole === 'admin' ? (ok ? "**** (верный PIN)" : raw) : raw;

  worldState.alerts = worldState.alerts || [];
  worldState.alerts.unshift({
    time: new Date().toLocaleString('ru-RU'),
    role: targetName,
    device: devTag,
    lastTry: loggedAnswer,
    ok: ok
  });
  if (worldState.alerts.length > 150) worldState.alerts.length = 150;

  if (ok) {
    localStorage.setItem('akko_fails', '0');
    currentRole = selectedChallengeRole;
    localStorage.setItem('akko_role', currentRole);
    document.getElementById('authModal').classList.remove('open');
    showD20Result(20, "Критический успех!", typoNote || "Добро пожаловать на борт Акко.");
    renderAll();
    saveToCloud();
  } else {
    const fails = Number(localStorage.getItem('akko_fails') || 0) + 1;
    localStorage.setItem('akko_fails', String(fails));
    if (fails >= 5) {
      localStorage.setItem('akko_lock_until', String(Date.now() + 86400000));
      checkLockout(); cancelChallenge();
      showD20Result(1, "5 неудачных попыток!", "Если вы не из нашей кампании, рекомендуем войти в гостевом режиме. Вход закрыт на 24 часа.");
    } else {
      showD20Result(1, "Критическая неудача!", "Ответ неверный. Осталось попыток: " + (5 - fails) + ".");
    }
    renderLogsPanel();
    saveToCloud();
  }
}

function showD20Result(num, title, subtitle) {
  const ic = (worldState.appearance && worldState.appearance.icons) || {};
  const customDice = num === 20 ? ic.dice_20 : ic.dice_1;
  const color = num === 20 ? '#4E6E50' : '#8F3329';
  const diceHtml = customDice
    ? '<div class="dice-circle-frame"><img src="' + customDice + '" alt="" /></div>'
    : '<div class="dice-circle-frame"><svg width="104" height="104" viewBox="0 0 110 110"><polygon points="55,10 95,33 95,77 55,100 15,77 15,33" fill="' + color + '" stroke="#B08238" stroke-width="2.2"/><text x="55" y="64" text-anchor="middle" fill="#FAF4E8" font-family="Pangolin, cursive" font-size="28">' + num + '</text></svg></div>';
  openCardModal('<div style="font-size:11px; color:var(--gold);">ПРОВЕРКА ДОСТУПА</div><h3 style="font-size:23px; margin:4px 0 6px;">' + title + '</h3>' + diceHtml + '<p style="font-size:15px;">' + subtitle + '</p><button class="btn btn-primary" style="width:100%;" onclick="closeCardModal()">Продолжить</button>');
}

function setVisualMode(mode) {
  ['3d', 'bp', 'lvl'].forEach(function(m) {
    document.getElementById('view-' + m).classList.toggle('hidden', m !== mode);
    document.getElementById('vmode-' + m).classList.toggle('active', m === mode);
  });
  if (mode === 'lvl') { selectLevel(currentLevelIdx); initLevelPanZoom(); }
}
function resetCamera3D() { const mv = document.getElementById('akkoModel'); if (mv) mv.cameraOrbit = "35deg 68deg 105%"; }

function initLevelPanZoom() {
  ['lvlViewport', 'fsLvlViewport'].forEach(function(vpId) {
    const vp = document.getElementById(vpId);
    if (!vp || vp.dataset.pzReady) return;
    vp.dataset.pzReady = "1";
    vp.addEventListener('wheel', function(e) {
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      const ns = Math.min(5, Math.max(0.8, lvlTransform.scale * factor));
      lvlTransform.x = mx - (mx - lvlTransform.x) * (ns / lvlTransform.scale);
      lvlTransform.y = my - (my - lvlTransform.y) * (ns / lvlTransform.scale);
      lvlTransform.scale = ns;
      applyLevelTransform();
    }, { passive: false });

    let pan = false, sx = 0, sy = 0;
    vp.addEventListener('pointerdown', function(e) {
      if (drawingZoneMode) return;
      if (e.button === 1) e.preventDefault();
      pan = true; sx = e.clientX - lvlTransform.x; sy = e.clientY - lvlTransform.y;
    });
    window.addEventListener('pointermove', function(e) {
      if (!pan || drawingZoneMode) return;
      lvlTransform.x = e.clientX - sx; lvlTransform.y = e.clientY - sy;
      applyLevelTransform();
    });
    window.addEventListener('pointerup', function() { pan = false; });
  });
}
function applyLevelTransform() {
  const t = "translate(" + lvlTransform.x + "px, " + lvlTransform.y + "px) scale(" + lvlTransform.scale + ")";
  ['lvlTransformLayer', 'fsLvlTransformLayer'].forEach(function(id) { const el = document.getElementById(id); if (el) el.style.transform = t; });
}
function resetLevelZoom() { lvlTransform = { scale: 1, x: 0, y: 0 }; applyLevelTransform(); }

function selectLevel(idx) {
  currentLevelIdx = idx;
  document.querySelectorAll('.lvl-btn').forEach(function(b) { b.classList.toggle('btn-primary', Number(b.dataset.lvl) === idx); });
  const lvl = worldState.levels[idx] || { name: "Уровень " + idx, places: [] };
  const customMapSrc = (worldState.appearance && worldState.appearance.levelImages && worldState.appearance.levelImages[idx]) || (idx + ".png");
  document.getElementById('levelCaption').textContent = lvl.name;
  document.getElementById('levelImg').src = customMapSrc;
  document.getElementById('fsLevelTitle').textContent = lvl.name;
  document.getElementById('fsLevelImg').src = customMapSrc;

  const canZ = canEditZones();
  const canW = canEditWorld();
  const placesHtml = (lvl.places || []).map(function(pl, pIdx) {
    const linkedZone = (worldState.zones || []).find(function(z) { return z.placeRef === idx + "_" + pIdx; });
    const areaBtn = canZ
      ? '<button class="btn btn-sm ' + (linkedZone ? 'btn-gold' : '') + '" title="Отметить область на карте" onclick="bindZoneToPlace(' + idx + ',' + pIdx + ')">' + (linkedZone ? '✎ Область' : '+ Область') + '</button>'
      : '';
    const delBtn = canW ? '<button class="btn btn-sm" onclick="deleteLevelPlace(' + idx + ',' + pIdx + ')">✕</button>' : '';
    return '<div class="stat-box" style="margin:0; padding:6px 8px;">' +
      '<div class="row-between">' +
        '<b class="inline-edit" onclick="editLevelPlace(' + idx + ',' + pIdx + ')">' + pl.name + '</b>' +
        '<div style="display:flex; gap:4px;">' + areaBtn + delBtn + '</div>' +
      '</div>' +
      '<div class="muted inline-edit" onclick="editLevelPlace(' + idx + ',' + pIdx + ')">' + pl.desc + '</div>' +
    '</div>';
  }).join('');

  document.getElementById('levelPlacesList').innerHTML = placesHtml;
  const fsPl = document.getElementById('fsPlacesList');
  if (fsPl) fsPl.innerHTML = placesHtml || '<div class="muted">Нет мест</div>';
  renderZones();
}

function bindZoneToPlace(lIdx, pIdx) {
  if (!canEditZones()) return showDmJoke();
  const pl = worldState.levels[lIdx].places[pIdx];
  if (!pl) return;
  selectLevel(lIdx);
  const existing = (worldState.zones || []).find(function(z) { return z.placeRef === lIdx + "_" + pIdx; });
  if (existing) {
    toggleDrawZoneMode(false, existing.id);
  } else {
    pendingPlaceBind = { level: lIdx, pIdx: pIdx, title: pl.name, desc: pl.desc };
    toggleDrawZoneMode(false, null);
  }
}

function uploadLevelMapImage(e) {
  const file = e.target.files[0];
  if (!file || !canEditWorld()) return;
  compressImageFile(file, 1500, 0.88, async function(dataUrl) {
    worldState.appearance.levelImages = worldState.appearance.levelImages || {};
    worldState.appearance.levelImages[currentLevelIdx] = dataUrl;
    selectLevel(currentLevelIdx);
    logActivity("заменена картинка уровня " + currentLevelIdx);
    await saveToCloud();
  });
}

function openFullscreenMap() { selectLevel(currentLevelIdx); initLevelPanZoom(); document.getElementById('fullscreenMapOverlay').classList.add('open'); }
function closeFullscreenMap() { document.getElementById('fullscreenMapOverlay').classList.remove('open'); }

function addLevelPlaceModal() {
  if (!canEditWorld()) return showDmJoke();
  openCardModal('<h3 style="font-size:19px;">Новое место</h3><input type="text" id="plNameInp" placeholder="Название (или ?)" /><textarea id="plDescInp" rows="2" placeholder="Описание..."></textarea><div style="display:flex; gap:8px; margin-top:8px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveLevelPlace()">Добавить</button></div>');
}
async function saveLevelPlace() {
  const n = document.getElementById('plNameInp').value.trim() || "?";
  worldState.levels[currentLevelIdx].places.push({ name: n, desc: document.getElementById('plDescInp').value.trim() || "?" });
  logActivity("добавлено место «" + n + "» на уровень " + currentLevelIdx);
  closeCardModal(); selectLevel(currentLevelIdx); await saveToCloud();
}
function editLevelPlace(lIdx, pIdx) {
  if (!canEditWorld()) return showDmJoke();
  const pl = worldState.levels[lIdx].places[pIdx];
  openCardModal('<h3 style="font-size:19px;">Редактировать место</h3><input type="text" id="editPlName" value="' + pl.name + '" /><textarea id="editPlDesc" rows="2">' + pl.desc + '</textarea><div style="display:flex; gap:8px; margin-top:8px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEditPlace(' + lIdx + ',' + pIdx + ')">Сохранить</button></div>');
}
async function commitEditPlace(lIdx, pIdx) {
  const n = document.getElementById('editPlName').value.trim() || "?";
  worldState.levels[lIdx].places[pIdx] = { name: n, desc: document.getElementById('editPlDesc').value.trim() || "?" };
  logActivity("изменено место «" + n + "» на уровне " + lIdx);
  closeCardModal(); selectLevel(lIdx); await saveToCloud();
}
async function deleteLevelPlace(lIdx, pIdx) {
  if (!canEditWorld()) return showDmJoke();
  const old = worldState.levels[lIdx].places[pIdx]?.name || "?";
  worldState.levels[lIdx].places.splice(pIdx, 1);
  logActivity("удалено место «" + old + "» на уровне " + lIdx);
  selectLevel(lIdx); await saveToCloud();
}
function toggleDrawZoneMode(isFullscreen, existingZoneId) {
  if (!canEditZones()) return showDmJoke();
  drawingZoneMode = !drawingZoneMode;
  redrawZoneId = existingZoneId || null;
  if (!drawingZoneMode) pendingPlaceBind = null;
  currentPolygonPoints = [];
  const label = drawingZoneMode ? "Обведите область..." : "+ Область";
  document.getElementById('btnDrawZone').textContent = label;
  const fsBtn = document.getElementById('btnFsDrawZone');
  if (fsBtn) fsBtn.textContent = label;

  const svgs = [document.getElementById('levelZonesSvg'), document.getElementById('fsLevelZonesSvg')];
  if (!drawingZoneMode) { svgs.forEach(function(s) { if (s) s.onpointerdown = s.onpointermove = s.onpointerup = null; }); return; }

  svgs.forEach(function(svg) {
    if (!svg) return;
    let active = false;
    function pt(e) { const r = svg.getBoundingClientRect(); return (((e.clientX - r.left)/r.width)*100).toFixed(1) + "," + (((e.clientY - r.top)/r.height)*100).toFixed(1); }
    svg.onpointerdown = function(e) { active = true; currentPolygonPoints = [pt(e)]; renderZones(); };
    svg.onpointermove = function(e) { if (active) { currentPolygonPoints.push(pt(e)); renderZones(); } };
    svg.onpointerup = async function() {
      if (!active) return; active = false; drawingZoneMode = false;
      document.getElementById('btnDrawZone').textContent = "+ Область";
      if (fsBtn) fsBtn.textContent = "+ Область";
      svgs.forEach(function(s) { if (s) s.onpointerdown = s.onpointermove = s.onpointerup = null; });
      if (currentPolygonPoints.length > 2) {
        if (redrawZoneId) {
          const z = worldState.zones.find(function(x) { return x.id === redrawZoneId; });
          if (z) { z.points = currentPolygonPoints; z.level = currentLevelIdx; logActivity("перерисована область «" + z.title + "»"); }
          redrawZoneId = null; currentPolygonPoints = []; selectLevel(currentLevelIdx); await saveToCloud();
        } else if (pendingPlaceBind) {
          const pb = pendingPlaceBind;
          pendingPlaceBind = null;
          worldState.zones.push({
            id: "z_" + Date.now(),
            mode: "2d",
            level: pb.level,
            placeRef: pb.level + "_" + pb.pIdx,
            points: currentPolygonPoints,
            type: "place",
            title: pb.title,
            desc: pb.desc,
            secret: false
          });
          logActivity("отмечена область для места «" + pb.title + "»");
          currentPolygonPoints = []; selectLevel(currentLevelIdx); await saveToCloud();
        } else {
          openNewZoneForm('2d', { level: currentLevelIdx, points: currentPolygonPoints });
        }
      }
      currentPolygonPoints = [];
    };
  });
}

function toggle3DPinMode() {
  if (!canEditZones()) return showDmJoke();
  addingPinMode = !addingPinMode;
  document.getElementById('btnAdd3DPin').textContent = addingPinMode ? "Кликните по горе" : "+ Метка 3D";
}
function handle3DClick(e) {
  if (!addingPinMode) return;
  const hit = document.getElementById('akkoModel').positionAndNormalFromPoint(e.clientX, e.clientY);
  if (!hit) return;
  addingPinMode = false; document.getElementById('btnAdd3DPin').textContent = "+ Метка 3D";
  openNewZoneForm('3d', { pos: hit.position.x.toFixed(3) + "m " + hit.position.y.toFixed(3) + "m " + hit.position.z.toFixed(3) + "m", norm: hit.normal.x.toFixed(3) + "m " + hit.normal.y.toFixed(3) + "m " + hit.normal.z.toFixed(3) + "m", level: currentLevelIdx });
}

function openNewZoneForm(mode, coords) {
  window._pendingZone = { mode: mode, coords: coords };
  openCardModal('<h3 style="font-size:19px;">Новая отметка / область</h3><div style="text-align:left;"><select id="zoneTypeInp"><option value="place">Место / объект</option><option value="hole">Дыра / пролом</option><option value="rubble">Завал / обрушение</option><option value="danger">Опасная зона</option></select><input type="text" id="zoneTitleInp" placeholder="Название..." /><textarea id="zoneDescInp" rows="2" placeholder="Описание..."></textarea><label style="display:flex; gap:6px; margin-top:6px;"><input type="checkbox" id="zoneSecretInp" style="width:auto;" /> Скрыть от игроков</label></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal(); renderZones();">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNewZone()">Сохранить</button></div>');
}
async function saveNewZone() {
  const p = window._pendingZone; if (!p) return;
  const title = document.getElementById('zoneTitleInp').value.trim() || "Отметка";
  worldState.zones.push(Object.assign({ id: "z_" + Date.now(), mode: p.mode }, p.coords, { type: document.getElementById('zoneTypeInp').value, title: title, desc: document.getElementById('zoneDescInp').value.trim(), secret: document.getElementById('zoneSecretInp').checked }));
  logActivity("добавлена отметка «" + title + "»");
  closeCardModal(); renderZones(); await saveToCloud();
}

function editZoneModal(id) {
  if (!canEditZones()) return showDmJoke();
  const z = worldState.zones.find(function(x) { return x.id === id; });
  if (!z) return;
  openCardModal('<h3 style="font-size:19px;">Редактировать отметку</h3><div style="text-align:left;"><select id="ezType"><option value="place"' + (z.type==='place'?' selected':'') + '>Место / объект</option><option value="hole"' + (z.type==='hole'?' selected':'') + '>Дыра / пролом</option><option value="rubble"' + (z.type==='rubble'?' selected':'') + '>Завал / обрушение</option><option value="danger"' + (z.type==='danger'?' selected':'') + '>Опасная зона</option></select><input type="text" id="ezTitle" value="' + z.title + '" /><textarea id="ezDesc" rows="2">' + (z.desc || '') + '</textarea><label style="display:flex; gap:6px; margin-top:6px;"><input type="checkbox" id="ezSecret" style="width:auto;"' + (z.secret?' checked':'') + ' /> Скрыть от игроков</label>' + (z.mode === '2d' ? '<button class="btn btn-gold btn-sm" style="width:100%; margin-top:8px;" onclick="closeCardModal(); setVisualMode(\'lvl\'); selectLevel(' + z.level + '); toggleDrawZoneMode(false, \'' + z.id + '\');">Перерисовать область</button>' : '') + '</div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEditZone(\'' + z.id + '\')">Сохранить</button></div>');
}
async function commitEditZone(id) {
  const z = worldState.zones.find(function(x) { return x.id === id; });
  if (z) { z.type = document.getElementById('ezType').value; z.title = document.getElementById('ezTitle').value.trim() || z.title; z.desc = document.getElementById('ezDesc').value.trim(); z.secret = document.getElementById('ezSecret').checked; logActivity("изменена отметка «" + z.title + "»"); }
  closeCardModal(); renderZones(); await saveToCloud();
}

function renderZones() {
  const visible = worldState.zones.filter(function(z) { return !z.secret || canEditWorld(); });
  document.getElementById('zonesCountLabel').textContent = visible.length;
  const cols = { place: { fill: "rgba(61,91,112,0.38)", stroke: "#3D5B70", tag: "Место" }, hole: { fill: "rgba(143,51,41,0.42)", stroke: "#8F3329", tag: "Пролом" }, rubble: { fill: "rgba(176,130,56,0.42)", stroke: "#B08238", tag: "Завал" }, danger: { fill: "rgba(105,62,130,0.42)", stroke: "#693E82", tag: "Опасность" } };
  let html = "";
  const lvlZones = visible.filter(function(z) { return z.mode === '2d' && Number(z.level) === Number(currentLevelIdx); });
  lvlZones.forEach(function(z) {
    const c = cols[z.type] || cols.place;
    html += '<polygon points="' + z.points.join(' ') + '" fill="' + c.fill + '" stroke="' + c.stroke + '" stroke-width="0.9" onclick="showZoneDetails(\'' + z.id + '\')" />';
  });
  if (currentPolygonPoints.length > 1) html += '<polyline points="' + currentPolygonPoints.join(' ') + '" fill="rgba(176,130,56,0.25)" stroke="#B08238" stroke-width="1" />';
  ['levelZonesSvg', 'fsLevelZonesSvg'].forEach(function(sid) { const el = document.getElementById(sid); if (el) el.innerHTML = html; });

  const mv = document.getElementById('akkoModel');
  mv.querySelectorAll('.hotspot-3d').forEach(function(n) { n.remove(); });
  visible.filter(function(z) { return z.mode === '3d'; }).forEach(function(z, i) {
    const b = document.createElement('button'); b.className = 'hotspot-3d'; b.slot = 'hotspot-' + i; b.dataset.position = z.pos; b.dataset.normal = z.norm; b.textContent = i + 1;
    b.onclick = function(e) { e.stopPropagation(); showZoneDetails(z.id); }; mv.appendChild(b);
  });

  const canZ = canEditZones();
  function buildZoneCard(z) {
    const c = cols[z.type] || cols.place;
    return '<div class="stat-box" style="margin:0; padding:6px 8px; display:flex; justify-content:space-between; align-items:center;" onclick="jumpToZone(\'' + z.id + '\')"><div><b>[' + c.tag + '] ' + z.title + '</b><div class="muted">' + (z.mode === '3d' ? '3D-модель' : (worldState.levels[z.level]?.name || '')) + (z.desc ? ' • ' + z.desc : '') + '</div></div>' + (canZ ? '<div style="display:flex; gap:4px;"><button class="btn btn-sm" onclick="event.stopPropagation(); editZoneModal(\'' + z.id + '\')">✎</button><button class="btn btn-sm" onclick="event.stopPropagation(); deleteZone(\'' + z.id + '\')">✕</button></div>' : '') + '</div>';
  }
  document.getElementById('zonesListContainer').innerHTML = visible.length ? visible.map(buildZoneCard).join('') : '<div class="muted">Отмеченных мест, проломов и завалов пока нет.</div>';
  const fsZ = document.getElementById('fsZonesList');
  if (fsZ) fsZ.innerHTML = lvlZones.length ? lvlZones.map(buildZoneCard).join('') : '<div class="muted">На этом уровне отметок нет</div>';
}

function jumpToZone(id) {
  const z = worldState.zones.find(function(x) { return x.id === id; });
  if (!z) return;
  if (z.mode === '3d') setVisualMode('3d'); else { setVisualMode('lvl'); selectLevel(Number(z.level)); }
  showZoneDetails(id);
}
function showZoneDetails(id) {
  const z = worldState.zones.find(function(x) { return x.id === id; });
  if (z) openCardModal('<h3 style="font-size:20px;">' + z.title + '</h3><p style="font-size:14px;">' + (z.desc || 'Без описания') + '</p><div style="display:flex; gap:8px;">' + (canEditZones() ? '<button class="btn" style="flex:1;" onclick="closeCardModal(); editZoneModal(\'' + z.id + '\')">✎ Изменить</button>' : '') + '<button class="btn btn-primary" style="flex:1;" onclick="closeCardModal()">Закрыть</button></div>');
}
async function deleteZone(id) { if (!canEditZones()) return showDmJoke(); worldState.zones = worldState.zones.filter(function(z) { return z.id !== id; }); logActivity("удалена отметка с карты"); selectLevel(currentLevelIdx); await saveToCloud(); }

// --- ТОЧКИ НА КАРТЕ МИРА (ДЛЯ ВСЕХ КРОМЕ ГОСТЯ) ---
function toggleWorldPinMode() {
  if (!canEditWorldPins()) return showDmJoke();
  addingWorldPinMode = !addingWorldPinMode;
  document.getElementById('btnAddWorldPin').textContent = addingWorldPinMode ? "Кликните по карте..." : "+ Точка";
}
function handleWorldMapClick(e) {
  if (!addingWorldPinMode) return;
  const box = document.getElementById('worldMapInteractiveBox');
  const rect = box.getBoundingClientRect();
  const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(2);
  const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(2);
  addingWorldPinMode = false;
  document.getElementById('btnAddWorldPin').textContent = "+ Точка";
  window._pendingWorldPin = { x: x, y: y };
  openCardModal('<h3 style="font-size:19px;">Новая точка на карте мира</h3><div style="text-align:left;"><input type="text" id="wpTitle" placeholder="Название места / события..." /><select id="wpColor"><option value="#8F3329">Цвет: Алый (опасность / цель)</option><option value="#3D5B70">Цвет: Лазурный (город / союзники)</option><option value="#4E6E50">Цвет: Изумрудный (лагерь / ресурс)</option><option value="#B08238">Цвет: Золотой (тайник / артефакт)</option></select><textarea id="wpDesc" rows="3" placeholder="Описание..."></textarea></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNewWorldPin()">Сохранить</button></div>');
}
async function saveNewWorldPin() {
  const p = window._pendingWorldPin; if (!p) return;
  const title = document.getElementById('wpTitle').value.trim() || "Точка на карте";
  worldState.worldPins = worldState.worldPins || [];
  worldState.worldPins.push({ id: "wp_" + Date.now(), x: p.x, y: p.y, title: title, color: document.getElementById('wpColor').value, desc: document.getElementById('wpDesc').value.trim() });
  logActivity("поставлена точка на карте мира: «" + title + "»");
  closeCardModal(); renderWorldPins(); await saveToCloud();
}
function showWorldPinDetails(i) {
  const p = worldState.worldPins[i]; if (!p) return;
  openCardModal('<h3 style="font-size:20px;">' + p.title + '</h3><p style="font-size:14px;">' + (p.desc || 'Без описания') + '</p><div style="display:flex; gap:8px;">' + (canEditWorldPins() ? '<button class="btn" style="flex:1;" onclick="closeCardModal(); editWorldPinModal(' + i + ')">✎ Изменить</button>' : '') + '<button class="btn btn-primary" style="flex:1;" onclick="closeCardModal()">Закрыть</button></div>');
}
function editWorldPinModal(i) {
  if (!canEditWorldPins()) return showDmJoke();
  const p = worldState.worldPins[i];
  openCardModal('<h3 style="font-size:19px;">Редактировать точку</h3><div style="text-align:left;"><input type="text" id="ewpTitle" value="' + p.title + '" /><select id="ewpColor"><option value="#8F3329"' + (p.color==='#8F3329'?' selected':'') + '>Алый</option><option value="#3D5B70"' + (p.color==='#3D5B70'?' selected':'') + '>Лазурный</option><option value="#4E6E50"' + (p.color==='#4E6E50'?' selected':'') + '>Изумрудный</option><option value="#B08238"' + (p.color==='#B08238'?' selected':'') + '>Золотой</option></select><textarea id="ewpDesc" rows="3">' + (p.desc || '') + '</textarea></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitWorldPin(' + i + ')">Сохранить</button></div>');
}
async function commitWorldPin(i) {
  const p = worldState.worldPins[i];
  p.title = document.getElementById('ewpTitle').value.trim() || p.title;
  p.color = document.getElementById('ewpColor').value;
  p.desc = document.getElementById('ewpDesc').value.trim();
  logActivity("изменена точка на карте мира: «" + p.title + "»");
  closeCardModal(); renderWorldPins(); await saveToCloud();
}
async function deleteWorldPin(i) {
  if (!canEditWorldPins()) return showDmJoke();
  const old = worldState.worldPins[i]?.title || "";
  worldState.worldPins.splice(i, 1);
  logActivity("удалена точка на карте мира: «" + old + "»");
  renderWorldPins(); await saveToCloud();
}

function openGemsEditorModal() {
  if (!canEditWorld()) return showDmJoke();
  const rows = (worldState.gems || []).map(function(g, i) {
    return '<div class="row-between" style="background:var(--bg-box); padding:5px 7px; border-radius:6px; margin-bottom:5px;">' +
      '<b>' + g.name + ' <span class="muted">(' + (g.color || g.id) + ')</span></b>' +
      '<div style="display:flex; gap:3px;">' +
        '<button class="btn btn-sm" onclick="moveGem(' + i + ',-1)">↑</button>' +
        '<button class="btn btn-sm" onclick="moveGem(' + i + ',1)">↓</button>' +
        '<button class="btn btn-sm" onclick="deleteGemItem(' + i + ')">✕</button>' +
      '</div></div>';
  }).join('');
  openCardModal('<h3 style="font-size:19px;">Магические камни пульта</h3><div style="text-align:left; margin:8px 0;">' + rows + '</div>' +
    '<div style="border-top:1px solid var(--gold-dim); padding-top:8px; text-align:left;">' +
      '<input type="text" id="newGemName" placeholder="Название камня..." />' +
      '<select id="newGemColor"><option value="diamond">Алмаз (голубой)</option><option value="garnet">Гранат (бордовый)</option><option value="topaz">Топаз (янтарный)</option><option value="emerald">Изумруд (зелёный)</option><option value="sapphire">Сапфир (синий)</option><option value="amethyst">Аметист (фиолетовый)</option></select>' +
      '<button class="btn btn-gold btn-sm" style="width:100%; margin-top:6px;" onclick="addGemItem()">+ Добавить камень</button>' +
    '</div>' +
    '<button class="btn btn-primary" style="width:100%; margin-top:10px;" onclick="closeCardModal()">Готово</button>');
}
async function moveGem(i, dir) { const ni = i + dir; if (ni < 0 || ni >= worldState.gems.length) return; const tmp = worldState.gems[i]; worldState.gems[i] = worldState.gems[ni]; worldState.gems[ni] = tmp; openGemsEditorModal(); renderStats(); await saveToCloud(); }
async function deleteGemItem(i) { worldState.gems.splice(i, 1); openGemsEditorModal(); renderStats(); await saveToCloud(); }
async function addGemItem() { const name = document.getElementById('newGemName').value.trim(); if (!name) return; worldState.gems.push({ id: "g_" + Date.now(), name: name, color: document.getElementById('newGemColor').value, active: false }); openGemsEditorModal(); renderStats(); await saveToCloud(); }

function editThresholdModal(idx) { if (!canEditWorld()) return showDmJoke(); const th = worldState.stats.structThresholds[idx]; openCardModal('<h3 style="font-size:19px;">Порог структуры</h3><input type="text" id="thRange" value="' + th.range + '" /><input type="text" id="thEff" value="' + th.effect + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveThreshold(' + idx + ')">Сохранить</button></div>'); }
async function saveThreshold(idx) { worldState.stats.structThresholds[idx] = { range: document.getElementById('thRange').value.trim(), effect: document.getElementById('thEff').value.trim() }; closeCardModal(); renderStats(); await saveToCloud(); }

function editLogRowModal(idx) { if (!canEditWorld()) return showDmJoke(); const r = worldState.dailyLog[idx]; openCardModal('<h3 style="font-size:19px;">День ' + r.day + '</h3><div style="text-align:left;"><label class="muted">Структура:</label><input type="text" id="lgS" value="' + r.struct + '" /><label class="muted">Энергия:</label><input type="text" id="lgE" value="' + r.energy + '" /><label class="muted">Пища:</label><input type="text" id="lgF" value="' + r.food + '" /><label class="muted">Вода:</label><input type="text" id="lgW" value="' + r.water + '" /><label class="muted">Цреке:</label><input type="text" id="lgT" value="' + r.tsreke + '" /></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveLogRow(' + idx + ')">Сохранить</button></div>'); }
async function saveLogRow(idx) { Object.assign(worldState.dailyLog[idx], { struct: document.getElementById('lgS').value.trim(), energy: document.getElementById('lgE').value.trim(), food: document.getElementById('lgF').value.trim(), water: document.getElementById('lgW').value.trim(), tsreke: document.getElementById('lgT').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
async function addLogRowModal() { if (!canEditWorld()) return showDmJoke(); const nextD = (worldState.dailyLog.length ? Math.max.apply(null, worldState.dailyLog.map(function(x) { return Number(x.day); })) : 0) + 1; worldState.dailyLog.push({ day: nextD, struct: "", energy: "", food: "", water: "", tsreke: "" }); renderStats(); await saveToCloud(); }

function downloadHistoryTxt() {
  const s = worldState.stats;
  const lines = ["=== ХРОНИКА ПОЛЁТА АККО (День " + worldState.route.currentDay + " / 78) ===", "Дата: " + getFantasyDate(worldState.route.currentDay), "Структура: " + s.struct + "% | Энергия: " + s.energy + " | Пища: " + s.food + " | Вода: " + s.water + " | Цреке: " + s.tsreke, "", "--- ЖУРНАЛ ПО ДНЯМ ---"];
  (worldState.dailyLog || []).forEach(function(r) { lines.push("День " + r.day + ": Стр=" + (r.struct||"—") + " | Энерг=" + (r.energy||"—") + " | Пища=" + (r.food||"—") + " | Вода=" + (r.water||"—") + " | Цреке=" + (r.tsreke||"—")); });
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })); a.download = "Akko_Day_" + worldState.route.currentDay + ".txt"; a.click();
}

function getSteps(key) { worldState.customSteps = worldState.customSteps || { struct: [-5, -1, 1, 5], energy: [-5, -1, 1, 5], food: [-5, -1, 1, 5], water: [-1, 1] }; return worldState.customSteps[key] || [-5, -1, 1, 5]; }
function editStepsModal(key, label) { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Кнопки шага: ' + label + '</h3><input type="text" id="stepsInp" value="' + getSteps(key).join(', ') + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveSteps(\'' + key + '\')">Сохранить</button></div>'); }
async function saveSteps(key) { const nums = document.getElementById('stepsInp').value.split(',').map(function(s) { return Number(s.trim()); }).filter(function(n) { return !isNaN(n) && n !== 0; }); if (nums.length) { worldState.customSteps = worldState.customSteps || {}; worldState.customSteps[key] = nums; renderStats(); await saveToCloud(); } closeCardModal(); }

async function adjustStat(k, d) { if (!canEditWorld()) return showDmJoke(); worldState.stats[k] = Math.max(0, Number(worldState.stats[k]) + d); logActivity("изменено «" + k + "» на " + (d > 0 ? "+" + d : d)); renderStats(); await saveToCloud(); }
function editExactStat(k, l) { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">' + l + '</h3><input type="number" id="exactStatInp" value="' + worldState.stats[k] + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveExactStat(\'' + k + '\')">Сохранить</button></div>'); }
async function saveExactStat(k) { worldState.stats[k] = Math.max(0, Number(document.getElementById('exactStatInp').value)); logActivity("установлено «" + k + "» = " + worldState.stats[k]); closeCardModal(); renderStats(); await saveToCloud(); }
function editField(k, l) { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">' + l + '</h3><textarea id="fieldValInp" rows="3">' + (worldState.stats[k] || "") + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveField(\'' + k + '\')">Сохранить</button></div>'); }
async function saveField(k) { worldState.stats[k] = document.getElementById('fieldValInp').value.trim(); logActivity("обновлено поле «" + k + "»"); closeCardModal(); renderStats(); await saveToCloud(); }
async function adjustWater(d) { if (!canEditWorld()) return showDmJoke(); const n = parseInt(String(worldState.stats.water), 10); worldState.stats.water = (isNaN(n) ? Math.max(0, d) : Math.max(0, n + d)) + " ед."; renderStats(); await saveToCloud(); }
async function setWaterInfinity() { if (!canEditWorld()) return showDmJoke(); worldState.stats.water = "∞ (бесконечно)"; worldState.stats.waterRate = "+∞/день"; renderStats(); await saveToCloud(); }
async function toggleGem(i) { if (!canEditWorld()) return showDmJoke(); worldState.gems[i].active = !worldState.gems[i].active; logActivity("переключён камень «" + worldState.gems[i].name + "»"); renderStats(); await saveToCloud(); }

function openAdvanceDayModal() {
  if (!canEditWorld()) return showDmJoke();
  const rate = Math.abs(parseInt(String(worldState.stats.foodRate), 10)) || 15;
  const gain = Math.abs(parseInt(String(worldState.stats.foodGain), 10)) || 0;
  openCardModal('<h3 style="font-size:20px;">Завершить День ' + worldState.route.currentDay + '?</h3><div style="text-align:left;"><label class="muted">Списать пищи:</label><input type="number" id="advFoodLoss" value="' + rate + '" /><label class="muted">Прибыль пищи:</label><input type="number" id="advFoodGain" value="' + gain + '" /><label class="muted">Урон структуре (%):</label><div style="display:flex; gap:6px;"><input type="number" id="advStructDmg" value="1" style="margin:0;" /><button class="btn btn-gold" onclick="document.getElementById(\'advStructDmg\').value=Math.floor(Math.random()*4)+1">1d4</button></div><label class="muted">Изменение энергии:</label><input type="number" id="advEnDelta" value="0" /></div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="confirmAdvanceDay()">Подтвердить</button></div>');
}
async function confirmAdvanceDay() {
  const fLoss = Number(document.getElementById('advFoodLoss').value || 0), fGain = Number(document.getElementById('advFoodGain').value || 0);
  const sDmg = Number(document.getElementById('advStructDmg').value || 0), eDelta = Number(document.getElementById('advEnDelta').value || 0);
  const dayFinished = worldState.route.currentDay;
  worldState.stats.food = Math.max(0, Number(worldState.stats.food) - fLoss + fGain);
  worldState.stats.struct = Math.max(0, Number(worldState.stats.struct) - sDmg);
  worldState.stats.energy = Math.max(0, Number(worldState.stats.energy) + eDelta);
  const fNet = fGain - fLoss;
  const entry = { day: dayFinished, struct: worldState.stats.struct + "% (-" + sDmg + "%)", energy: worldState.stats.energy + " (" + (eDelta >= 0 ? '+' + eDelta : eDelta) + ")", food: worldState.stats.food + " (" + (fNet >= 0 ? '+' + fNet : fNet) + ")", water: worldState.stats.water, tsreke: String(worldState.stats.tsreke) };
  const idx = worldState.dailyLog.findIndex(function(x) { return Number(x.day) === Number(dayFinished); });
  if (idx >= 0) worldState.dailyLog[idx] = entry; else worldState.dailyLog.push(entry);
  worldState.route.currentDay = Math.min(78, dayFinished + 1);
  logActivity("завершён День " + dayFinished + " → День " + worldState.route.currentDay);
  closeCardModal(); renderAll(); await saveToCloud();
  openCardModal('<h3 style="font-size:20px;">День ' + dayFinished + ' завершён!</h3><p class="muted">Данные записаны в журнал. Рекомендуем сохранить текстовую копию.</p><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn btn-gold" style="flex:1;" onclick="downloadHistoryTxt()">Скачать .txt</button><button class="btn btn-primary" style="flex:1;" onclick="closeCardModal()">Готово</button></div>');
}

function addResidentModal() { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Добавить жителей</h3><input type="text" id="resN" placeholder="Народ..." /><input type="text" id="resC" placeholder="Кол-во..." /><input type="text" id="resM" placeholder="Примечание..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveRes()">Добавить</button></div>'); }
async function saveRes() { const name = document.getElementById('resN').value.trim(); if (!name) return; worldState.residents.push({ id: "r_" + Date.now(), name: name, count: document.getElementById('resC').value.trim(), note: document.getElementById('resM').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
function editResidentModal(i) { if (!canEditWorld()) return showDmJoke(); const r = worldState.residents[i]; openCardModal('<h3 style="font-size:19px;">Редактировать жителей</h3><input type="text" id="eResN" value="' + r.name + '" /><input type="text" id="eResC" value="' + (r.count || '') + '" /><input type="text" id="eResM" value="' + (r.note || '') + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitRes(' + i + ')">Сохранить</button></div>'); }
async function commitRes(i) { worldState.residents[i] = Object.assign({}, worldState.residents[i], { name: document.getElementById('eResN').value.trim(), count: document.getElementById('eResC').value.trim(), note: document.getElementById('eResM').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
async function deleteResident(i) { if (!canEditWorld()) return showDmJoke(); worldState.residents.splice(i, 1); renderStats(); await saveToCloud(); }

function addNpcModal() { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Добавить НИПа</h3><input type="text" id="npcN" placeholder="Имя..." /><input type="text" id="npcM" placeholder="Описание..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNpc()">Добавить</button></div>'); }
async function saveNpc() { const name = document.getElementById('npcN').value.trim(); if (!name) return; worldState.npcs.push({ id: "n_" + Date.now(), name: name, note: document.getElementById('npcM').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
function editNpcModal(i) { if (!canEditWorld()) return showDmJoke(); const n = worldState.npcs[i]; openCardModal('<h3 style="font-size:19px;">Редактировать НИПа</h3><input type="text" id="eNpcN" value="' + n.name + '" /><input type="text" id="eNpcM" value="' + (n.note || '') + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitNpc(' + i + ')">Сохранить</button></div>'); }
async function commitNpc(i) { worldState.npcs[i] = Object.assign({}, worldState.npcs[i], { name: document.getElementById('eNpcN').value.trim(), note: document.getElementById('eNpcM').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
async function deleteNpc(i) { if (!canEditWorld()) return showDmJoke(); worldState.npcs.splice(i, 1); renderStats(); await saveToCloud(); }

function addEffectModal() { if (!canEditWorld()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Новый эффект</h3><textarea id="effT" rows="2" placeholder="Описание..."></textarea><textarea id="effD" rows="2" placeholder="Эффект:..."></textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveEff()">Добавить</button></div>'); }
async function saveEff() { const title = document.getElementById('effT').value.trim(); if (!title) return; worldState.effects.push({ id: "e_" + Date.now(), title: title, desc: document.getElementById('effD').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
function editEffectModal(i) { if (!canEditWorld()) return showDmJoke(); const e = worldState.effects[i]; openCardModal('<h3 style="font-size:19px;">Редактировать эффект</h3><textarea id="eEffT" rows="2">' + e.title + '</textarea><textarea id="eEffD" rows="2">' + (e.desc || '') + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEff(' + i + ')">Сохранить</button></div>'); }
async function commitEff(i) { worldState.effects[i] = Object.assign({}, worldState.effects[i], { title: document.getElementById('eEffT').value.trim(), desc: document.getElementById('eEffD').value.trim() }); closeCardModal(); renderStats(); await saveToCloud(); }
async function deleteEffect(i) { if (!canEditWorld()) return showDmJoke(); worldState.effects.splice(i, 1); renderStats(); await saveToCloud(); }

function initRoutePanZoom() {
  const vp = document.getElementById('routeViewport');
  if (!vp || vp.dataset.pzReady) return;
  vp.dataset.pzReady = "1";
  vp.addEventListener('wheel', function(e) {
    e.preventDefault();
    const rect = vp.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    const newScale = Math.min(5, Math.max(0.8, routeTransform.scale * factor));
    routeTransform.x = mx - (mx - routeTransform.x) * (newScale / routeTransform.scale);
    routeTransform.y = my - (my - routeTransform.y) * (newScale / routeTransform.scale);
    routeTransform.scale = newScale;
    applyRouteTransform();
  }, { passive: false });

  let panning = false, startX = 0, startY = 0;
  vp.addEventListener('pointerdown', function(e) {
    if (addingWorldPinMode) return;
    if (e.button === 1) e.preventDefault();
    panning = true; startX = e.clientX - routeTransform.x; startY = e.clientY - routeTransform.y;
  });
  window.addEventListener('pointermove', function(e) { if (panning && !addingWorldPinMode) { routeTransform.x = e.clientX - startX; routeTransform.y = e.clientY - startY; applyRouteTransform(); } });
  window.addEventListener('pointerup', function() { panning = false; });
}
function applyRouteTransform() { const l = document.getElementById('routeTransformLayer'); if (l) l.style.transform = "translate(" + routeTransform.x + "px, " + routeTransform.y + "px) scale(" + routeTransform.scale + ")"; }
function resetRouteZoom() { routeTransform = { scale: 1, x: 0, y: 0 }; applyRouteTransform(); }

function getFantasyDate(d) { const b = new Date(2026, 3, 1); b.setDate(b.getDate() + Number(d)); return b.getDate() + " " + ["января","февраля","марта","апреля","мая","июня","июля","августа"][b.getMonth()]; }
async function changeCurrentDay(d) { if (!canEditWorld()) return showDmJoke(); setCurrentDay(Number(worldState.route.currentDay) + d); }
async function setCurrentDay(v) { if (!canEditWorld()) { document.getElementById('inputCurrentDay').value = worldState.route.currentDay; return showDmJoke(); } worldState.route.currentDay = Math.max(0, Math.min(78, Number(v) || 0)); updateRouteVisuals(); await saveToCloud(); }
function updateRouteVisuals() {
  const cur = Number(worldState.route.currentDay), tot = 78;
  const fDay = Math.min(tot, cur + Math.max(0, Number(document.getElementById('inputForecastDays').value || 0)));
  document.getElementById('inputCurrentDay').value = cur;
  document.getElementById('routeDateLabel').textContent = "День " + cur + " • " + getFantasyDate(cur);
  document.getElementById('routeKmLabel').textContent = Math.round((cur/tot)*4100).toLocaleString('ru-RU') + " / 4 100 км";
  document.getElementById('pinDayBadge').textContent = "День " + cur;
  document.getElementById('forecastResultText').textContent = "→ День " + fDay + " (" + getFantasyDate(fDay) + ")";
  const cx = 471 + (188 - 471) * (cur / tot), cy = 67 + (578 - 67) * (cur / tot);
  const fx = 471 + (188 - 471) * (fDay / tot), fy = 67 + (578 - 67) * (fDay / tot);
  document.getElementById('svgPassedLine').setAttribute('x2', cx); document.getElementById('svgPassedLine').setAttribute('y2', cy);
  const fl = document.getElementById('svgForecastLine'); fl.setAttribute('x1', cx); fl.setAttribute('y1', cy); fl.setAttribute('x2', fx); fl.setAttribute('y2', fy);
  document.getElementById('svgForecastDot').setAttribute('cx', fx); document.getElementById('svgForecastDot').setAttribute('cy', fy);
  const pin = document.getElementById('akkoMapPin'); pin.style.left = (cx / 10) + '%'; pin.style.top = (cy / 7.25) + '%';
}

function buildStatusSelect(val, fn) {
  return '<select class="status-select st-' + val + '" onchange="' + fn + '">' + STATUS_OPTIONS.map(function(o) { return '<option value="' + o.val + '"' + (o.val===val?' selected':'') + '>' + o.label + '</option>'; }).join('') + '</select>';
}
function editMainGoal() { if (!canEditTasks()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Общая цель</h3><textarea id="mgInp" rows="2">' + worldState.mainGoal + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveMG()">Сохранить</button></div>'); }
async function saveMG() { worldState.mainGoal = document.getElementById('mgInp').value.trim() || worldState.mainGoal; logActivity("обновлена общая цель"); closeCardModal(); renderTasks(); await saveToCloud(); }

function openAddTaskModal(kind) { if (!canEditTasks()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Новая задача</h3><input type="text" id="ntT" placeholder="Текст..." /><select id="ntS">' + STATUS_OPTIONS.map(function(o) { return '<option value="' + o.val + '">' + o.label + '</option>'; }).join('') + '</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNT(\'' + kind + '\')">Добавить</button></div>'); }
async function saveNT(kind) { const title = document.getElementById('ntT').value.trim(); if (!title) return; const status = document.getElementById('ntS').value; if (kind === 'board') worldState.boardTasks.push({ id: "bt_"+Date.now(), status: status, title: title }); else worldState.globalTasks.push({ id: "gt_"+Date.now(), status: status, title: title, subs: [] }); logActivity("добавлена задача «" + title + "»"); closeCardModal(); renderTasks(); await saveToCloud(); }
function editTaskModal(kind, i) { if (!canEditTasks()) return showDmJoke(); const item = kind === 'board' ? worldState.boardTasks[i] : worldState.globalTasks[i]; openCardModal('<h3 style="font-size:19px;">Редактировать текст</h3><textarea id="etInp" rows="2">' + item.title + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitTaskText(\'' + kind + '\',' + i + ')">Сохранить</button></div>'); }
async function commitTaskText(kind, i) { const v = document.getElementById('etInp').value.trim(); if (!v) return; if (kind === 'board') worldState.boardTasks[i].title = v; else worldState.globalTasks[i].title = v; logActivity("изменён текст задачи «" + v + "»"); closeCardModal(); renderTasks(); await saveToCloud(); }
async function changeTaskStatus(kind, i, v) { if (!canEditTasks()) { renderTasks(); return showDmJoke(); } const item = kind === 'board' ? worldState.boardTasks[i] : worldState.globalTasks[i]; item.status = v; logActivity("статус задачи «" + item.title + "» → " + v); renderTasks(); await saveToCloud(); }
async function deleteTaskItem(kind, i) { if (!canEditTasks()) return showDmJoke(); const item = kind === 'board' ? worldState.boardTasks[i] : worldState.globalTasks[i]; logActivity("удалена задача «" + item.title + "»"); if (kind === 'board') worldState.boardTasks.splice(i, 1); else worldState.globalTasks.splice(i, 1); renderTasks(); await saveToCloud(); }

function addSubtaskModal(i) { if (!canEditTasks()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Подзадача</h3><input type="text" id="nsT" placeholder="Текст..." /><select id="nsS">' + STATUS_OPTIONS.map(function(o) { return '<option value="' + o.val + '">' + o.label + '</option>'; }).join('') + '</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveSub(' + i + ')">Добавить</button></div>'); }
async function saveSub(i) { const text = document.getElementById('nsT').value.trim(); if (!text) return; worldState.globalTasks[i].subs = worldState.globalTasks[i].subs || []; worldState.globalTasks[i].subs.push({ status: document.getElementById('nsS').value, text: text }); logActivity("добавлена подзадача «" + text + "»"); closeCardModal(); renderTasks(); await saveToCloud(); }
function editSubModal(gi, si) { if (!canEditTasks()) return showDmJoke(); const s = worldState.globalTasks[gi].subs[si]; openCardModal('<h3 style="font-size:19px;">Редактировать подзадачу</h3><textarea id="esInp" rows="2">' + s.text + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitSub(' + gi + ',' + si + ')">Сохранить</button></div>'); }
async function commitSub(gi, si) { const v = document.getElementById('esInp').value.trim(); if (!v) return; worldState.globalTasks[gi].subs[si].text = v; closeCardModal(); renderTasks(); await saveToCloud(); }
async function changeSubStatus(gi, si, v) { if (!canEditTasks()) { renderTasks(); return showDmJoke(); } worldState.globalTasks[gi].subs[si].status = v; renderTasks(); await saveToCloud(); }
async function deleteSubtask(gi, si) { if (!canEditTasks()) return showDmJoke(); worldState.globalTasks[gi].subs.splice(si, 1); renderTasks(); await saveToCloud(); }

function onDragStart(e, listType, idx, extra) { dragInfo = { listType: listType, idx: idx, extra: extra }; e.currentTarget.classList.add('dragging'); }
function onDragOver(e) { e.preventDefault(); }
async function onDropItem(e, listType, targetIdx, extra) {
  e.preventDefault();
  if (!dragInfo || dragInfo.listType !== listType || dragInfo.extra !== extra || dragInfo.idx === targetIdx) return;
  const arr = listType === 'board' ? worldState.boardTasks : listType === 'global' ? worldState.globalTasks : worldState.party[extra].goals;
  const moved = arr.splice(dragInfo.idx, 1)[0];
  arr.splice(targetIdx, 0, moved);
  dragInfo = null; renderTasks(); renderParty(); await saveToCloud();
}

function addCharacterModal() { if (!canManageHeroes()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Добавить персонажа</h3><input type="text" id="nhN" placeholder="Имя..." /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveChar()">Добавить</button></div>'); }
async function saveChar() { const hero = document.getElementById('nhN').value.trim(); if (!hero) return; worldState.party.push({ hero: hero, avatar: "", goals: [] }); logActivity("добавлен персонаж «" + hero + "»"); closeCardModal(); renderParty(); await saveToCloud(); }
function editHeroModal(hi) { if (!canManageHeroes()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Редактировать имя</h3><input type="text" id="ehInp" value="' + worldState.party[hi].hero + '" /><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitHero(' + hi + ')">Сохранить</button></div>'); }
async function commitHero(hi) { const v = document.getElementById('ehInp').value.trim(); if (v) { worldState.party[hi].hero = v; logActivity("изменено имя персонажа на «" + v + "»"); } closeCardModal(); renderParty(); await saveToCloud(); }
async function moveHero(hi, dir) { if (!canManageHeroes()) return showDmJoke(); const ni = hi + dir; if (ni < 0 || ni >= worldState.party.length) return; const tmp = worldState.party[hi]; worldState.party[hi] = worldState.party[ni]; worldState.party[ni] = tmp; renderParty(); await saveToCloud(); }
async function deleteHero(hi) { if (!canManageHeroes()) return showDmJoke(); const old = worldState.party[hi]?.hero || ""; worldState.party.splice(hi, 1); logActivity("удалён персонаж «" + old + "»"); renderParty(); await saveToCloud(); }

function openAddHeroGoalModal(pre) {
  if (!canEditPartyGoals()) return showDmJoke();
  const sel = pre || 0;
  openCardModal('<h3 style="font-size:19px;">Новая цель</h3><select id="hsI">' + worldState.party.map(function(p, i) { return '<option value="' + i + '"' + (i===sel?' selected':'') + '>' + p.hero + '</option>'; }).join('') + '</select><input type="text" id="hgT" placeholder="Цель..." /><select id="hgS">' + STATUS_OPTIONS.map(function(o) { return '<option value="' + o.val + '">' + o.label + '</option>'; }).join('') + '</select><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveHG()">Добавить</button></div>');
}
async function saveHG() { const idx = Number(document.getElementById('hsI').value), text = document.getElementById('hgT').value.trim(); if (!text) return; worldState.party[idx].goals = worldState.party[idx].goals || []; worldState.party[idx].goals.push({ status: document.getElementById('hgS').value, text: text }); logActivity("добавлена цель (" + worldState.party[idx].hero + "): «" + text + "»"); closeCardModal(); renderParty(); await saveToCloud(); }
function editHeroGoalModal(hi, gi) { if (!canEditPartyGoals()) return showDmJoke(); openCardModal('<h3 style="font-size:19px;">Редактировать цель</h3><textarea id="ehgInp" rows="2">' + worldState.party[hi].goals[gi].text + '</textarea><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitHeroGoal(' + hi + ',' + gi + ')">Сохранить</button></div>'); }
async function commitHeroGoal(hi, gi) { const v = document.getElementById('ehgInp').value.trim(); if (v) { worldState.party[hi].goals[gi].text = v; logActivity("изменена цель (" + worldState.party[hi].hero + "): «" + v + "»"); } closeCardModal(); renderParty(); await saveToCloud(); }
async function changeHeroGoalStatus(hi, gi, v) { if (!canEditPartyGoals()) { renderParty(); return showDmJoke(); } worldState.party[hi].goals[gi].status = v; logActivity("статус цели (" + worldState.party[hi].hero + ") → " + v); renderParty(); await saveToCloud(); }
async function deleteHeroGoal(hi, gi) { if (!canEditPartyGoals()) return showDmJoke(); logActivity("удалена цель (" + worldState.party[hi].hero + ")"); worldState.party[hi].goals.splice(gi, 1); renderParty(); await saveToCloud(); }

function addQuestionModal(role) {
  if (currentRole !== 'admin') return;
  openCardModal('<h3 style="font-size:19px;">Новый вопрос (' + (role === 'player' ? 'Игрокам' : 'Мастеру') + ')</h3><div style="text-align:left;"><label class="muted">Текст вопроса:</label><input type="text" id="nqText" /><label class="muted">Эталонный ответ:</label><input type="text" id="nqAns" /><label class="muted">Ключевые слова (через запятую):</label><input type="text" id="nqKw" />' + (role === 'player' ? '<label style="display:flex; gap:6px; margin-top:6px;"><input type="checkbox" id="nqTypo" style="width:auto;" checked /> Шуточная поправка при опечатке</label>' : '') + '</div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="saveNewQuestion(\'' + role + '\')">Добавить</button></div>');
}
async function saveNewQuestion(role) {
  const q = document.getElementById('nqText').value.trim(), a = document.getElementById('nqAns').value.trim();
  if (!q || !a) return;
  const item = { id: role + "_" + Date.now(), q: q, a: a, kw: document.getElementById('nqKw').value.trim() };
  if (role === 'player') { item.typoJoke = document.getElementById('nqTypo').checked; worldState.security.playerQuestions.push(item); }
  else { worldState.security.dmQuestions.push(item); }
  closeCardModal(); renderAdminPanel(); await saveToCloud();
}
function editQuestionModal(role, idx) {
  if (currentRole !== 'admin') return;
  const list = role === 'player' ? worldState.security.playerQuestions : worldState.security.dmQuestions;
  const item = list[idx];
  openCardModal('<h3 style="font-size:19px;">Редактировать вопрос</h3><div style="text-align:left;"><label class="muted">Текст вопроса:</label><input type="text" id="eqText" value="' + item.q + '" /><label class="muted">Эталонный ответ:</label><input type="text" id="eqAns" value="' + item.a + '" /><label class="muted">Ключевые слова:</label><input type="text" id="eqKw" value="' + (item.kw || '') + '" />' + (role === 'player' ? '<label style="display:flex; gap:6px; margin-top:6px;"><input type="checkbox" id="eqTypo" style="width:auto;"' + (item.typoJoke ? ' checked' : '') + ' /> Шуточная поправка</label>' : '') + '</div><div style="display:flex; gap:8px; margin-top:10px;"><button class="btn" style="flex:1;" onclick="closeCardModal()">Отмена</button><button class="btn btn-primary" style="flex:1;" onclick="commitEditQuestion(\'' + role + '\',' + idx + ')">Сохранить</button></div>');
}
async function commitEditQuestion(role, idx) {
  const list = role === 'player' ? worldState.security.playerQuestions : worldState.security.dmQuestions;
  list[idx].q = document.getElementById('eqText').value.trim() || list[idx].q;
  list[idx].a = document.getElementById('eqAns').value.trim() || list[idx].a;
  list[idx].kw = document.getElementById('eqKw').value.trim();
  if (role === 'player') list[idx].typoJoke = document.getElementById('eqTypo').checked;
  closeCardModal(); renderAdminPanel(); await saveToCloud();
}
async function deleteQuestion(role, idx) { if (currentRole !== 'admin') return; if (role === 'player') worldState.security.playerQuestions.splice(idx, 1); else worldState.security.dmQuestions.splice(idx, 1); renderAdminPanel(); await saveToCloud(); }

async function saveAdminPinOnly() { if (currentRole !== 'admin') return; const p = document.getElementById('cfgAdminPin').value.trim(); if (p) worldState.security.adminPin = p; await saveToCloud(); showD20Result(20, "PIN обновлён", "Новый код Администратора сохранён."); }
async function toggleMaintenance() { if (currentRole === 'admin') { worldState.maintenance = !worldState.maintenance; logActivity("режим ремонта: " + (worldState.maintenance ? "ВКЛЮЧЁН" : "ВЫКЛЮЧЕН")); renderAll(); await saveToCloud(); } }
async function clearAlerts() { if (currentRole === 'admin') { worldState.alerts = []; renderLogsPanel(); await saveToCloud(); } }
async function clearActivityLog() { if (currentRole === 'admin') { worldState.activityLog = []; worldState.lockedClicksCount = 0; renderLogsPanel(); await saveToCloud(); } }

function exportFullBackupJson() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(worldState, null, 2)], { type: "application/json;charset=utf-8" })); a.download = "Akko_Full_Backup_" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); }
function importFullBackupJson(e) {
  const file = e.target.files[0];
  if (!file || currentRole !== 'admin') return;
  const r = new FileReader();
  r.onload = async function(ev) {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (parsed && parsed.stats) {
        worldState = parsed;
        applyAppearance();
        renderAll();
        await saveToCloud();
        showD20Result(20, "База восстановлена!", "Резервная копия успешно загружена.");
      }
    } catch (_) {
      showD20Result(1, "Ошибка файла", "Не удалось прочитать файл.");
    }
  };
  r.readAsText(file);
}

function switchTab(t, b) {
  document.querySelectorAll('.tab-view').forEach(function(v) { v.classList.add('hidden'); });
  document.getElementById('tab-' + t).classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach(function(x) { x.classList.remove('active'); });
  if (b) b.classList.add('active');
  if (t === 'route') initRoutePanZoom();
}

function openCardModal(h) {
  const body = document.getElementById('cardModalBody');
  body.innerHTML = h;
  document.getElementById('cardModal').classList.add('open');
  const firstInp = body.querySelector('input[type="text"], input[type="number"], textarea');
  if (firstInp) setTimeout(function() { firstInp.focus(); }, 60);
}
function closeCardModal() { document.getElementById('cardModal').classList.remove('open'); }

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    const modal = document.getElementById('cardModal');
    if (modal && modal.classList.contains('open')) {
      const okBtn = modal.querySelector('.btn-primary');
      if (okBtn) { e.preventDefault(); okBtn.click(); }
    }
  }
});

loadFromCloud();
