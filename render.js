function renderAll() {
  const roleNames = { guest: "Гость", player: "Игрок", dm: "Великий Мастер", admin: "Администратор" };
  document.getElementById('currentRoleBtn').textContent = roleNames[currentRole] || "Гость";
  document.getElementById('maintenanceScreen').classList.toggle('active', Boolean(worldState.maintenance && currentRole !== 'admin'));

  const isWorldEd = canEditWorld();
  const isAdm = currentRole === 'admin';
  document.querySelectorAll('.dm-only').forEach(function(el) { el.classList.toggle('hidden', !isWorldEd); });
  document.querySelectorAll('.admin-only').forEach(function(el) { el.classList.toggle('hidden', !isAdm); });

  renderStats();
  renderZones();
  updateRouteVisuals();
  renderTasks();
  renderParty();
  renderAdminPanel();
  renderDesignPanel();
  renderLogsPanel();
}

function renderStats() {
  const s = worldState.stats;
  document.getElementById('valStruct').textContent = s.struct;
  document.getElementById('valStructRate').textContent = s.structRate;
  document.getElementById('barStruct').style.width = Math.min(100, Math.max(0, Number(s.struct))) + '%';

  document.getElementById('structStepBtns').innerHTML =
    getSteps('struct').map(function(v) { return '<button class="btn btn-sm" onclick="adjustStat(\'struct\',' + v + ')">' + (v > 0 ? '+' + v : v) + '%</button>'; }).join('') +
    '<button class="btn btn-sm" onclick="editExactStat(\'struct\',\'Структура (%)\')">✎</button>' +
    '<button class="btn btn-sm" onclick="editStepsModal(\'struct\',\'Структура\')">⚙</button>';

  const ths = s.structThresholds || [];
  document.getElementById('structThreshTable').innerHTML =
    '<thead><tr>' + ths.map(function(t, i) { return '<th class="inline-edit" onclick="editThresholdModal(' + i + ')">' + t.range + '</th>'; }).join('') + '</tr></thead>' +
    '<tbody><tr>' + ths.map(function(t, i) { return '<td class="inline-edit" onclick="editThresholdModal(' + i + ')">' + t.effect + '</td>'; }).join('') + '</tr></tbody>';

  document.getElementById('valEnergy').textContent = s.energy;
  document.getElementById('valEnergyRate').textContent = s.energyRate;
  document.getElementById('valEnergyDesc').textContent = s.energyDesc;
  document.getElementById('barEnergy').style.width = Math.min(100, Math.max(0, Number(s.energy))) + '%';

  document.getElementById('energyStepBtns').innerHTML =
    getSteps('energy').map(function(v) { return '<button class="btn btn-sm" onclick="adjustStat(\'energy\',' + v + ')">' + (v > 0 ? '+' + v : v) + '</button>'; }).join('') +
    '<button class="btn btn-sm" onclick="editExactStat(\'energy\',\'Энергохранилище\')">✎</button>' +
    '<button class="btn btn-sm" onclick="editStepsModal(\'energy\',\'Энергия\')">⚙</button>';

  document.getElementById('valTsreke').textContent = s.tsreke;
  document.getElementById('valSpeed').textContent = s.speed;
  document.getElementById('valAltitude').textContent = s.altitude;

  document.getElementById('valFood').textContent = s.food;
  document.getElementById('valFoodRate').textContent = s.foodRate;
  document.getElementById('valFoodGain').textContent = s.foodGain || "+0/день";
  document.getElementById('foodStepBtns').innerHTML =
    getSteps('food').map(function(v) { return '<button class="btn btn-sm" onclick="adjustStat(\'food\',' + v + ')">' + (v > 0 ? '+' + v : v) + '</button>'; }).join('') +
    '<button class="btn btn-sm" onclick="editStepsModal(\'food\',\'Пища\')">⚙</button>';

  document.getElementById('valWater').textContent = s.water;
  document.getElementById('valWaterRate').textContent = s.waterRate;
  document.getElementById('waterStepBtns').innerHTML =
    getSteps('water').map(function(v) { return '<button class="btn btn-sm" onclick="adjustWater(' + v + ')">' + (v > 0 ? '+' + v : v) + '</button>'; }).join('') +
    '<button class="btn btn-sm btn-gold" onclick="setWaterInfinity()">∞</button>' +
    '<button class="btn btn-sm" onclick="editStepsModal(\'water\',\'Вода\')">⚙</button>';

  const icons = (worldState.appearance && worldState.appearance.icons) || {};
  document.getElementById('gemsContainer').innerHTML = (worldState.gems || []).map(function(g, i) {
    const cKey = g.color || g.id || 'diamond';
    const ic = icons['gem_' + g.id] || icons['gem_' + cKey];
    const iconHtml = ic ? '<img src="' + ic + '" alt="" />' : (g.active ? '◆' : '◇');
    return '<div class="gem-chip gem-' + cKey + (g.active ? ' active' : '') + '" onclick="toggleGem(' + i + ')">' + iconHtml + ' ' + g.name + '</div>';
  }).join('');

  const edW = canEditWorld();
  document.getElementById('residentsList').innerHTML = (worldState.residents || []).map(function(r, i) {
    return '<div class="row-between stat-box" style="margin:0; padding:5px 8px;">' +
      '<div class="inline-edit" onclick="editResidentModal(' + i + ')"><b>' + r.name + '</b> ' + (r.count ? '(' + r.count + ')' : '') + ' <span class="muted">' + (r.note || '') + '</span></div>' +
      (edW ? '<button class="btn btn-sm" onclick="deleteResident(' + i + ')">✕</button>' : '') +
    '</div>';
  }).join('');

  document.getElementById('npcsList').innerHTML = (worldState.npcs || []).map(function(n, i) {
    return '<div class="row-between stat-box" style="margin:0; padding:5px 8px;">' +
      '<div class="inline-edit" onclick="editNpcModal(' + i + ')"><b>' + n.name + '</b> <span class="muted">— ' + (n.note || '') + '</span></div>' +
      (edW ? '<button class="btn btn-sm" onclick="deleteNpc(' + i + ')">✕</button>' : '') +
    '</div>';
  }).join('');

  document.getElementById('effectsList').innerHTML = (worldState.effects || []).map(function(e, i) {
    return '<div class="stat-box" style="margin:0; padding:7px 9px;">' +
      '<div class="row-between"><span class="inline-edit" onclick="editEffectModal(' + i + ')">' + e.title + '</span>' +
      (edW ? '<button class="btn btn-sm" onclick="deleteEffect(' + i + ')">✕</button>' : '') + '</div>' +
      (e.desc ? '<div class="muted inline-edit" onclick="editEffectModal(' + i + ')" style="margin-top:3px; color:var(--crimson);">' + e.desc + '</div>' : '') +
    '</div>';
  }).join('');

  const logs = worldState.dailyLog || [];
  document.getElementById('dailyLogTable').innerHTML =
    '<thead><tr><th>День</th><th>Стр.</th><th>Энерг.</th><th>Пища</th><th>Вода</th><th>Цреке</th></tr></thead><tbody>' +
    logs.map(function(r, idx) {
      return '<tr class="inline-edit" onclick="editLogRowModal(' + idx + ')">' +
        '<td><b>' + r.day + '</b></td>' +
        '<td>' + (r.struct || '—') + '</td>' +
        '<td>' + (r.energy || '—') + '</td>' +
        '<td>' + (r.food || '—') + '</td>' +
        '<td>' + (r.water || '—') + '</td>' +
        '<td>' + (r.tsreke || '—') + '</td>' +
      '</tr>';
    }).join('') + '</tbody>';
}

function renderTasks() {
  document.getElementById('mainGoalText').textContent = worldState.mainGoal;
  const ed = canEditTasksAndParty();

  document.getElementById('boardTasksContainer').innerHTML = (worldState.boardTasks || []).map(function(t, i) {
    return '<div class="row-between stat-box" style="margin:0; padding:6px 8px;" draggable="' + ed + '" ondragstart="onDragStart(event,\'board\',' + i + ')" ondragover="onDragOver(event)" ondrop="onDropItem(event,\'board\',' + i + ')">' +
      '<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editTaskModal(\'board\',' + i + ')">' + t.title + '</span></div>' +
      '<div style="display:flex; gap:4px;">' +
        buildStatusSelect(t.status, 'changeTaskStatus(\'board\',' + i + ',this.value)') +
        (ed ? '<button class="btn btn-sm" onclick="deleteTaskItem(\'board\',' + i + ')">✕</button>' : '') +
      '</div>' +
    '</div>';
  }).join('');

  document.getElementById('globalTasksContainer').innerHTML = (worldState.globalTasks || []).map(function(gt, i) {
    const subs = (gt.subs || []).map(function(sub, si) {
      return '<div class="row-between" style="padding:3px 0 3px 12px; border-left:1px solid var(--gold-dim); margin-top:4px;">' +
        '<span class="inline-edit" onclick="editSubModal(' + i + ',' + si + ')">↳ ' + sub.text + '</span>' +
        '<div style="display:flex; gap:4px;">' +
          buildStatusSelect(sub.status, 'changeSubStatus(' + i + ',' + si + ',this.value)') +
          (ed ? '<button class="btn btn-sm" onclick="deleteSubtask(' + i + ',' + si + ')">✕</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    return '<div class="stat-box" style="margin:0; padding:6px 8px;" draggable="' + ed + '" ondragstart="onDragStart(event,\'global\',' + i + ')" ondragover="onDragOver(event)" ondrop="onDropItem(event,\'global\',' + i + ')">' +
      '<div class="row-between">' +
        '<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><b class="inline-edit" onclick="editTaskModal(\'global\',' + i + ')">' + gt.title + '</b></div>' +
        '<div style="display:flex; gap:4px;">' +
          buildStatusSelect(gt.status, 'changeTaskStatus(\'global\',' + i + ',this.value)') +
          (ed ? '<button class="btn btn-sm" onclick="addSubtaskModal(' + i + ')">+шаг</button><button class="btn btn-sm" onclick="deleteTaskItem(\'global\',' + i + ')">✕</button>' : '') +
        '</div>' +
      '</div>' + subs +
    '</div>';
  }).join('');
}

function renderParty() {
  const ed = canEditTasksAndParty();
  document.getElementById('partyContainer').innerHTML = (worldState.party || []).map(function(h, hi) {
    const avHtml = h.avatar
      ? '<img class="hero-avatar" src="' + h.avatar + '" alt="" />'
      : '<div class="hero-avatar" style="display:flex; align-items:center; justify-content:center; color:var(--crimson); font-weight:bold;">' + (h.hero ? h.hero.charAt(0) : '?') + '</div>';

    const goals = (h.goals || []).map(function(g, gi) {
      return '<div class="row-between" style="padding:4px 0; border-top:1px dashed var(--gold-dim);" draggable="' + ed + '" ondragstart="onDragStart(event,\'goal\',' + gi + ',' + hi + ')" ondragover="onDragOver(event)" ondrop="onDropItem(event,\'goal\',' + gi + ',' + hi + ')">' +
        '<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editHeroGoalModal(' + hi + ',' + gi + ')">' + g.text + '</span></div>' +
        '<div style="display:flex; gap:4px;">' +
          buildStatusSelect(g.status, 'changeHeroGoalStatus(' + hi + ',' + gi + ',this.value)') +
          (ed ? '<button class="btn btn-sm" onclick="deleteHeroGoal(' + hi + ',' + gi + ')">✕</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    return '<div class="stat-box" style="margin:0;">' +
      '<div class="row-between" style="margin-bottom:6px;">' +
        '<div style="display:flex; align-items:center; gap:8px;">' +
          avHtml +
          '<b class="inline-edit" onclick="editHeroModal(' + hi + ')" style="font-size:16px; color:var(--crimson);">' + h.hero + '</b>' +
        '</div>' +
        (ed ? '<div style="display:flex; gap:4px;">' +
          '<label class="btn btn-sm" style="margin:0;">Фото<input type="file" accept="image/*" class="hidden" onchange="uploadHeroAvatar(event,' + hi + ')" /></label>' +
          '<button class="btn btn-sm" onclick="openAddHeroGoalModal(' + hi + ')">+ цель</button>' +
        '</div>' : '') +
      '</div>' +
      (goals || '<div class="muted">Целей пока нет</div>') +
    '</div>';
  }).join('');
}

function renderAdminPanel() {
  if (currentRole !== 'admin') return;
  document.getElementById('btnToggleMaint').textContent = worldState.maintenance ? "Выключить ремонт" : "Включить ремонт";
  const pw = worldState.partyWidth || 760;
  document.getElementById('partyWidthRange').value = pw;
  document.getElementById('partyWidthLabel').textContent = pw + " px";
  document.getElementById('cfgAdminPin').value = worldState.security.adminPin || "1404";

  document.getElementById('adminPlayerQList').innerHTML = (worldState.security.playerQuestions || []).map(function(q, i) {
    return '<div class="row-between" style="background:var(--bg-card); padding:5px 8px; border:1px solid var(--gold-dim); border-radius:6px;">' +
      '<div><b>' + q.q + '</b><div class="muted">Ответ: ' + q.a + ' | Ключи: ' + (q.kw || '—') + '</div></div>' +
      '<div style="display:flex; gap:4px;"><button class="btn btn-sm" onclick="editQuestionModal(\'player\',' + i + ')">✎</button><button class="btn btn-sm" onclick="deleteQuestion(\'player\',' + i + ')">✕</button></div>' +
    '</div>';
  }).join('');

  document.getElementById('adminDmQList').innerHTML = (worldState.security.dmQuestions || []).map(function(q, i) {
    return '<div class="row-between" style="background:var(--bg-card); padding:5px 8px; border:1px solid var(--gold-dim); border-radius:6px;">' +
      '<div><b>' + q.q + '</b><div class="muted">Ответ: ' + q.a + ' | Ключи: ' + (q.kw || '—') + '</div></div>' +
      '<div style="display:flex; gap:4px;"><button class="btn btn-sm" onclick="editQuestionModal(\'dm\',' + i + ')">✎</button><button class="btn btn-sm" onclick="deleteQuestion(\'dm\',' + i + ')">✕</button></div>' +
    '</div>';
  }).join('');
}

function renderDesignPanel() {
  if (currentRole !== 'admin') return;
  const ap = worldState.appearance || {};
  const sc = ap.bgScale || 500;
  document.getElementById('bgScaleRange').value = sc;
  document.getElementById('bgScaleLabel').textContent = sc + " px";
  document.getElementById('bgPreviewThumb').src = ap.customBg || "bg_watercolor.png";

  document.getElementById('cardTexThumb').src = ap.cardTex || "bg_watercolor.png";
  document.getElementById('cardTexSizeRange').value = ap.cardTexSize || 320;
  document.getElementById('cardTexSizeLabel').textContent = (ap.cardTexSize || 320) + " px";
  const opPct = Math.round((ap.cardTexOpacity !== undefined ? ap.cardTexOpacity : 0.18) * 100);
  document.getElementById('cardTexOpRange').value = opPct;
  document.getElementById('cardTexOpLabel').textContent = opPct + "%";
  document.getElementById('cardTexToneSel').value = ap.cardTexTone || "none";

  const mfBox = document.getElementById('modalFrameThumbBox');
  mfBox.innerHTML = ap.modalFrame
    ? '<img src="' + ap.modalFrame + '" style="width:100%; height:100%; object-fit:contain;" />'
    : '<span class="muted">стандарт</span>';

  const iconDefs = [
    { key: "gem_diamond", label: "Камень: Алмаз" },
    { key: "gem_garnet", label: "Камень: Гранат" },
    { key: "gem_topaz", label: "Камень: Топаз" },
    { key: "gem_emerald", label: "Камень: Изумруд" },
    { key: "gem_sapphire", label: "Камень: Сапфир" },
    { key: "role_dm", label: "Роль: Великий Мастер" },
    { key: "role_admin", label: "Роль: Администратор" },
    { key: "role_player", label: "Роль: Игрок" },
    { key: "role_guest", label: "Роль: Гость" },
    { key: "dice_20", label: "Кубик: Успех (20)" },
    { key: "dice_1", label: "Кубик: Провал (1)" },
    { key: "maint_tsreke", label: "Цреке (ремонт)" }
  ];
  const icons = ap.icons || {};
  document.getElementById('customIconsGrid').innerHTML = iconDefs.map(function(d) {
    const src = icons[d.key];
    return '<div style="background:var(--bg-card); border:1px solid var(--gold-dim); border-radius:8px; padding:7px; text-align:center;">' +
      '<div style="font-size:12px; margin-bottom:4px;"><b>' + d.label + '</b></div>' +
      (src ? '<img src="' + src + '" style="width:52px; height:52px; object-fit:contain; display:block; margin:0 auto 5px;" />' : '<div class="muted" style="height:52px; display:flex; align-items:center; justify-content:center;">стандарт</div>') +
      '<div style="display:flex; gap:4px; justify-content:center;">' +
        '<label class="btn btn-sm btn-gold" style="margin:0;">Загрузить<input type="file" accept="image/*" class="hidden" onchange="uploadCustomIcon(event,\'' + d.key + '\')" /></label>' +
        (src ? '<button class="btn btn-sm" onclick="clearCustomIcon(\'' + d.key + '\')">✕</button>' : '') +
      '</div>' +
    '</div>';
  }).join('');

  document.getElementById('adminJokesList').innerHTML = (worldState.jokes || []).map(function(jk, i) {
    return '<div style="background:var(--bg-card); border:1px solid var(--gold-dim); border-radius:8px; padding:8px;">' +
      '<div class="row-between">' +
        '<b class="inline-edit" onclick="editJokeModal(' + i + ')">' + jk.title + '</b>' +
        '<div style="display:flex; gap:4px;">' +
          '<label class="btn btn-sm btn-gold" style="margin:0;">Картинка<input type="file" accept="image/*" class="hidden" onchange="uploadJokeImg(event,' + i + ')" /></label>' +
          '<button class="btn btn-sm" onclick="editJokeModal(' + i + ')">✎</button>' +
          '<button class="btn btn-sm" onclick="deleteJoke(' + i + ')">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="muted" style="margin-top:3px;">' + jk.text + '</div>' +
      (jk.img ? '<img src="' + jk.img + '" style="max-height:70px; margin-top:5px; border-radius:6px;" />' : '') +
    '</div>';
  }).join('');
}

function renderLogsPanel() {
  if (currentRole !== 'admin') return;
  document.getElementById('lockedClicksBadge').textContent = worldState.lockedClicksCount || 0;
  document.getElementById('securityAlertsList').innerHTML = (worldState.alerts && worldState.alerts.length)
    ? worldState.alerts.map(function(a) { return '<div><b>' + a.time + '</b> — 5 ошибок входа (' + a.role + '), ввод: «' + a.lastTry + '»</div>'; }).join('')
    : "Тревог пока нет.";

  const logs = worldState.activityLog || [];
  document.getElementById('activityLogList').innerHTML = logs.length
    ? logs.map(function(item) {
        return '<div style="background:var(--bg-card); border:1px solid var(--gold-dim); border-radius:6px; padding:5px 8px; font-size:13px;">' +
          '<span class="muted">[' + item.time + ']</span> <b>' + item.actor + '</b>: ' + item.action +
        '</div>';
      }).join('')
    : '<div class="muted">Записей пока нет.</div>';
}
