function renderAll() {
  document.getElementById('currentRoleBtn').textContent = { guest: "Гость", player: "Игрок", dm: "Великий Мастер", admin: "Администратор" }[currentRole] || "Гость";
  document.getElementById('maintenanceScreen').classList.toggle('active', Boolean(worldState.maintenance && currentRole !== 'admin'));
  document.querySelectorAll('.dm-only').forEach(el => el.classList.toggle('hidden', !canEditWorld()));
  renderStats();
  renderZones();
  updateRouteVisuals();
  renderTasks();
  renderParty();
  renderAdminPanel();
}

function renderStats() {
  const s = worldState.stats;
  document.getElementById('valStruct').textContent = s.struct;
  document.getElementById('valStructRate').textContent = s.structRate;
  document.getElementById('barStruct').style.width = Math.min(100, Math.max(0, Number(s.struct))) + '%';

  document.getElementById('structStepBtns').innerHTML =
    getSteps('struct').map(v => `<button class="btn btn-sm" onclick="adjustStat('struct',${v})">${v > 0 ? '+' + v : v}%</button>`).join('') +
    `<button class="btn btn-sm" onclick="editExactStat('struct','Структура (%)')">✎</button>` +
    `<button class="btn btn-sm" onclick="editStepsModal('struct','Структура')">⚙</button>`;

  const ths = s.structThresholds || [];
  document.getElementById('structThreshTable').innerHTML =
    `<thead><tr>` + ths.map((t, i) => `<th class="inline-edit" onclick="editThresholdModal(${i})">${t.range}</th>`).join('') + `</tr></thead>` +
    `<tbody><tr>` + ths.map((t, i) => `<td class="inline-edit" onclick="editThresholdModal(${i})">${t.effect}</td>`).join('') + `</tr></tbody>`;

  document.getElementById('valEnergy').textContent = s.energy;
  document.getElementById('valEnergyRate').textContent = s.energyRate;
  document.getElementById('valEnergyDesc').textContent = s.energyDesc;
  document.getElementById('barEnergy').style.width = Math.min(100, Math.max(0, Number(s.energy))) + '%';

  document.getElementById('energyStepBtns').innerHTML =
    getSteps('energy').map(v => `<button class="btn btn-sm" onclick="adjustStat('energy',${v})">${v > 0 ? '+' + v : v}</button>`).join('') +
    `<button class="btn btn-sm" onclick="editExactStat('energy','Энергохранилище')">✎</button>` +
    `<button class="btn btn-sm" onclick="editStepsModal('energy','Энергия')">⚙</button>`;

  document.getElementById('valTsreke').textContent = s.tsreke;
  document.getElementById('valSpeed').textContent = s.speed;
  document.getElementById('valAltitude').textContent = s.altitude;

  document.getElementById('valFood').textContent = s.food;
  document.getElementById('valFoodRate').textContent = s.foodRate;
  document.getElementById('valFoodGain').textContent = s.foodGain || "+0/день";
  document.getElementById('foodStepBtns').innerHTML =
    getSteps('food').map(v => `<button class="btn btn-sm" onclick="adjustStat('food',${v})">${v > 0 ? '+' + v : v}</button>`).join('') +
    `<button class="btn btn-sm" onclick="editStepsModal('food','Пища')">⚙</button>`;

  document.getElementById('valWater').textContent = s.water;
  document.getElementById('valWaterRate').textContent = s.waterRate;
  document.getElementById('waterStepBtns').innerHTML =
    getSteps('water').map(v => `<button class="btn btn-sm" onclick="adjustWater(${v})">${v > 0 ? '+' + v : v}</button>`).join('') +
    `<button class="btn btn-sm btn-gold" onclick="setWaterInfinity()">∞</button>` +
    `<button class="btn btn-sm" onclick="editStepsModal('water','Вода')">⚙</button>`;

  document.getElementById('gemsContainer').innerHTML = worldState.gems.map((g, i) =>
    `<div class="gem-chip ${g.active ? 'active' : ''}" onclick="toggleGem(${i})">${g.active ? '◆' : '◇'} ${g.name}</div>`
  ).join('');

  const edW = canEditWorld();
  document.getElementById('residentsList').innerHTML = (worldState.residents || []).map((r, i) =>
    `<div class="row-between stat-box" style="margin:0; padding:5px 8px;">` +
      `<div class="inline-edit" onclick="editResidentModal(${i})"><b>${r.name}</b> ${r.count ? '(' + r.count + ')' : ''} <span class="muted">${r.note || ''}</span></div>` +
      (edW ? `<button class="btn btn-sm" onclick="deleteResident(${i})">✕</button>` : '') +
    `</div>`
  ).join('');

  document.getElementById('npcsList').innerHTML = (worldState.npcs || []).map((n, i) =>
    `<div class="row-between stat-box" style="margin:0; padding:5px 8px;">` +
      `<div class="inline-edit" onclick="editNpcModal(${i})"><b>${n.name}</b> <span class="muted">— ${n.note || ''}</span></div>` +
      (edW ? `<button class="btn btn-sm" onclick="deleteNpc(${i})">✕</button>` : '') +
    `</div>`
  ).join('');

  document.getElementById('effectsList').innerHTML = (worldState.effects || []).map((e, i) =>
    `<div class="stat-box" style="margin:0; padding:7px 9px;">` +
      `<div class="row-between"><span class="inline-edit" onclick="editEffectModal(${i})">${e.title}</span>` +
      (edW ? `<button class="btn btn-sm" onclick="deleteEffect(${i})">✕</button>` : '') + `</div>` +
      (e.desc ? `<div class="muted inline-edit" onclick="editEffectModal(${i})" style="margin-top:3px; color:var(--crimson);">${e.desc}</div>` : '') +
    `</div>`
  ).join('');

  const logs = worldState.dailyLog || [];
  document.getElementById('dailyLogTable').innerHTML =
    `<thead><tr><th>День</th><th>Стр.</th><th>Энерг.</th><th>Пища</th><th>Вода</th><th>Цреке</th></tr></thead><tbody>` +
    logs.map((r, idx) =>
      `<tr class="inline-edit" onclick="editLogRowModal(${idx})">` +
        `<td><b>${r.day}</b></td>` +
        `<td>${r.struct || '—'}</td>` +
        `<td>${r.energy || '—'}</td>` +
        `<td>${r.food || '—'}</td>` +
        `<td>${r.water || '—'}</td>` +
        `<td>${r.tsreke || '—'}</td>` +
      `</tr>`
    ).join('') + `</tbody>`;
}

function renderTasks() {
  document.getElementById('mainGoalText').textContent = worldState.mainGoal;
  const ed = canEditTasksAndParty();

  document.getElementById('boardTasksContainer').innerHTML = (worldState.boardTasks || []).map((t, i) =>
    `<div class="row-between stat-box" style="margin:0; padding:6px 8px;" draggable="${ed}" ondragstart="onDragStart(event,'board',${i})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'board',${i})">` +
      `<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editTaskModal('board',${i})">${t.title}</span></div>` +
      `<div style="display:flex; gap:4px;">` +
        buildStatusSelect(t.status, `changeTaskStatus('board',${i},this.value)`) +
        (ed ? `<button class="btn btn-sm" onclick="deleteTaskItem('board',${i})">✕</button>` : '') +
      `</div>` +
    `</div>`
  ).join('');

  document.getElementById('globalTasksContainer').innerHTML = (worldState.globalTasks || []).map((gt, i) => {
    const subs = (gt.subs || []).map((sub, si) =>
      `<div class="row-between" style="padding:3px 0 3px 12px; border-left:1px solid var(--gold-dim); margin-top:4px;">` +
        `<span class="inline-edit" onclick="editSubModal(${i},${si})">↳ ${sub.text}</span>` +
        `<div style="display:flex; gap:4px;">` +
          buildStatusSelect(sub.status, `changeSubStatus(${i},${si},this.value)`) +
          (ed ? `<button class="btn btn-sm" onclick="deleteSubtask(${i},${si})">✕</button>` : '') +
        `</div>` +
      `</div>`
    ).join('');

    return `<div class="stat-box" style="margin:0; padding:6px 8px;" draggable="${ed}" ondragstart="onDragStart(event,'global',${i})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'global',${i})">` +
      `<div class="row-between">` +
        `<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><b class="inline-edit" onclick="editTaskModal('global',${i})">${gt.title}</b></div>` +
        `<div style="display:flex; gap:4px;">` +
          buildStatusSelect(gt.status, `changeTaskStatus('global',${i},this.value)`) +
          (ed ? `<button class="btn btn-sm" onclick="addSubtaskModal(${i})">+шаг</button><button class="btn btn-sm" onclick="deleteTaskItem('global',${i})">✕</button>` : '') +
        `</div>` +
      `</div>` + subs +
    `</div>`;
  }).join('');
}

function renderParty() {
  const ed = canEditTasksAndParty();
  document.getElementById('partyContainer').innerHTML = (worldState.party || []).map((h, hi) => {
    const goals = (h.goals || []).map((g, gi) =>
      `<div class="row-between" style="padding:4px 0; border-top:1px dashed var(--gold-dim);" draggable="${ed}" ondragstart="onDragStart(event,'goal',${gi},${hi})" ondragover="onDragOver(event)" ondrop="onDropItem(event,'goal',${gi},${hi})">` +
        `<div style="display:flex; align-items:center; gap:4px;"><span class="drag-handle">⋮⋮</span><span class="inline-edit" onclick="editHeroGoalModal(${hi},${gi})">${g.text}</span></div>` +
        `<div style="display:flex; gap:4px;">` +
          buildStatusSelect(g.status, `changeHeroGoalStatus(${hi},${gi},this.value)`) +
          (ed ? `<button class="btn btn-sm" onclick="deleteHeroGoal(${hi},${gi})">✕</button>` : '') +
        `</div>` +
      `</div>`
    ).join('');

    return `<div class="stat-box" style="margin:0;">` +
      `<div class="row-between" style="margin-bottom:4px;">` +
        `<b class="inline-edit" onclick="editHeroModal(${hi})" style="font-size:16px; color:var(--crimson);">${h.hero}</b>` +
        (ed ? `<button class="btn btn-sm" onclick="openAddHeroGoalModal(${hi})">+ цель</button>` : '') +
      `</div>` +
      (goals || '<div class="muted">Целей пока нет</div>') +
    `</div>`;
  }).join('');
}

function renderAdminPanel() {
  const isAdm = currentRole === 'admin';
  document.getElementById('adminPanelCard').classList.toggle('hidden', !isAdm);
  if (!isAdm) return;

  document.getElementById('btnToggleMaint').textContent = worldState.maintenance ? "Выключить ремонт" : "Включить ремонт";
  const sc = worldState.appearance?.bgScale || 500;
  document.getElementById('bgScaleRange').value = sc;
  document.getElementById('bgScaleLabel').textContent = sc + " px";
  document.getElementById('cfgAdminPin').value = worldState.security.adminPin || "1404";

  document.getElementById('adminPlayerQList').innerHTML = (worldState.security.playerQuestions || []).map((q, i) =>
    `<div class="row-between" style="background:var(--bg-card); padding:5px 8px; border:1px solid var(--gold-dim); border-radius:6px;">` +
      `<div><b>${q.q}</b><div class="muted">Ответ: ${q.a} | Ключи: ${q.kw || '—'}</div></div>` +
      `<button class="btn btn-sm" onclick="deleteQuestion('player',${i})">✕</button>` +
    `</div>`
  ).join('');

  document.getElementById('adminDmQList').innerHTML = (worldState.security.dmQuestions || []).map((q, i) =>
    `<div class="row-between" style="background:var(--bg-card); padding:5px 8px; border:1px solid var(--gold-dim); border-radius:6px;">` +
      `<div><b>${q.q}</b><div class="muted">Ответ: ${q.a} | Ключи: ${q.kw || '—'}</div></div>` +
      `<button class="btn btn-sm" onclick="deleteQuestion('dm',${i})">✕</button>` +
    `</div>`
  ).join('');

  document.getElementById('securityAlertsList').innerHTML = (worldState.alerts && worldState.alerts.length)
    ? worldState.alerts.map(a => `<div>${a.time} — 5 ошибок входа (${a.role}), ввод: «${a.lastTry}»</div>`).join('')
    : "Тревог пока нет.";
}
