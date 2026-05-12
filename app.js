// ===== STOTT 術科 app.js =====

let RAW = null;
let MOVEMENTS = [];
let POSTURES = {};
let PRINCIPLES = [];
let ORDERING = [];

const APPARATUS_COLORS = {
  '墊上': 'var(--apparatus-mat)',
  '核心床': 'var(--apparatus-reformer)',
  '凱迪拉克': 'var(--apparatus-cadillac)',
  '椅子': 'var(--apparatus-chair)',
  '弧形桶': 'var(--apparatus-barrel)',
  '脊椎矯正器': 'var(--apparatus-corrector)',
  '踢桶': 'var(--apparatus-ladderbarrel)'
};
const APPARATUS_LIST = ['墊上', '核心床', '凱迪拉克', '椅子', '弧形桶', '脊椎矯正器', '踢桶'];
const LEVEL_LIST = ['初級', '中級'];

// Field labels for movement details
const FIELD_LABELS = {
  padding: '鋪墊',
  setup: '器材設定',
  start_pos: '起始位置',
  first_pass: '第一次過動作',
  imagery: '想像提示',
  reps: '目標次數',
  breath: '帶呼吸練習',
  stab_muscle: '穩定肌肉',
  mover_muscle: '動作肌肉',
  stability: '穩定性',
  mobility: '靈活性',
  sequence: '順序',
  coordination: '協調性',
  endurance: '耐力',
  balance: '平衡',
  cautions: '注意事項',
  keypoints: '要點',
  modifications: '動作調整',
  page: '頁數'
};

const QTYPE_LABEL = {
  'name2apparatus': '看動作選器材',
  'name2level': '看動作選 Level',
  'name2startpos': '看動作選起始位置',
  'name2reps': '看動作選目標次數',
  'name2imagery': '看動作選想像提示',
  'apparatus2name': '看器材選動作',
};

const STATE_KEY = 'stott_exam_state_v1';
const STATS_KEY = 'stott_exam_stats_v1';
const EXAM_KEY = 'stott_exam_history_v1';
const WRONG_KEY = 'stott_exam_wrongbank_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    mode: 'browse',
    selectedApparatus: APPARATUS_LIST.slice(),
    selectedLevels: LEVEL_LIST.slice(),
    practiceConfig: { qtypes: ['name2apparatus', 'name2reps', 'apparatus2name'] },
    examConfig: { questionCount: 20, qtypes: ['name2apparatus', 'name2reps', 'apparatus2name'] }
  };
}
function saveState() { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {} }
function loadStats() {
  try { return JSON.parse(localStorage.getItem(STATS_KEY)) || { byItem: {}, total: { correct: 0, wrong: 0 } }; } catch (e) {}
  return { byItem: {}, total: { correct: 0, wrong: 0 } };
}
function saveStats() { try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch (e) {} }
function loadWrongBank() {
  try { return JSON.parse(localStorage.getItem(WRONG_KEY)) || {}; } catch (e) {}
  return {};
}
function saveWrongBank() { try { localStorage.setItem(WRONG_KEY, JSON.stringify(wrongBank)); } catch (e) {} }

let state = loadState();
let stats = loadStats();
let wrongBank = loadWrongBank();

// ===== Helpers =====
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function escapeHtml(s) {
  return (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function normalizeLevel(level) {
  if (!level) return '';
  if (level.includes('初級')) return '初級';
  if (level.includes('中級')) return '中級';
  return level;
}
function filteredMovements() {
  return MOVEMENTS.filter(m =>
    state.selectedApparatus.includes(m.apparatus) &&
    state.selectedLevels.includes(normalizeLevel(m.level))
  );
}

// ===== Chip rendering =====
function renderApparatusChips() {
  const box = document.getElementById('apparatusChips');
  if (!box) return;
  box.innerHTML = '';
  APPARATUS_LIST.forEach(ap => {
    const count = MOVEMENTS.filter(m => m.apparatus === ap).length;
    const chip = document.createElement('button');
    chip.className = 'chip' + (state.selectedApparatus.includes(ap) ? ' active' : '');
    chip.innerHTML = `${ap}<span style="opacity:.6;font-family:'JetBrains Mono',monospace;font-size:10px;margin-left:2px">·${count}</span>`;
    chip.addEventListener('click', () => {
      if (state.selectedApparatus.includes(ap)) {
        state.selectedApparatus = state.selectedApparatus.filter(x => x !== ap);
      } else {
        state.selectedApparatus.push(ap);
      }
      saveState();
      resetAllSessions();
      renderApparatusChips();
      renderAll();
    });
    box.appendChild(chip);
  });
}
function renderLevelChips() {
  const box = document.getElementById('levelChips');
  if (!box) return;
  box.innerHTML = '';
  LEVEL_LIST.forEach(lv => {
    const count = MOVEMENTS.filter(m => normalizeLevel(m.level) === lv).length;
    const chip = document.createElement('button');
    chip.className = 'chip' + (state.selectedLevels.includes(lv) ? ' active' : '');
    chip.innerHTML = `${lv}<span style="opacity:.6;font-family:'JetBrains Mono',monospace;font-size:10px;margin-left:2px">·${count}</span>`;
    chip.addEventListener('click', () => {
      if (state.selectedLevels.includes(lv)) {
        state.selectedLevels = state.selectedLevels.filter(x => x !== lv);
      } else {
        state.selectedLevels.push(lv);
      }
      saveState();
      resetAllSessions();
      renderLevelChips();
      renderAll();
    });
    box.appendChild(chip);
  });
}
function renderModeOptions() {
  const row = document.getElementById('modeOptionsRow');
  const label = document.getElementById('modeOptionsLabel');
  const box = document.getElementById('modeOptions');
  if (!row || !label || !box) return;
  box.innerHTML = '';
  if (state.mode === 'practice' || state.mode === 'exam') {
    row.style.display = '';
    label.textContent = state.mode === 'practice' ? '練習題型' : '考試題型';
    const cfg = state.mode === 'practice' ? state.practiceConfig : state.examConfig;
    Object.entries(QTYPE_LABEL).forEach(([key, lbl]) => {
      const c = document.createElement('button');
      c.className = 'chip' + (cfg.qtypes.includes(key) ? ' active' : '');
      c.textContent = lbl;
      c.addEventListener('click', () => {
        if (cfg.qtypes.includes(key)) {
          if (cfg.qtypes.length === 1) return;
          cfg.qtypes = cfg.qtypes.filter(t => t !== key);
        } else {
          cfg.qtypes.push(key);
        }
        saveState();
        practiceSession = null;
        renderModeOptions();
        renderAll();
      });
      box.appendChild(c);
    });
  } else {
    row.style.display = 'none';
  }
}
function renderSummary() {
  const items = filteredMovements();
  const el = document.getElementById('summaryText');
  if (el) el.textContent = `${state.selectedApparatus.length}/${APPARATUS_LIST.length} 器材 · ${items.length}/${MOVEMENTS.length} 動作`;
}

// ===== Filter actions =====
function bindFilterActions() {
  const sa = document.getElementById('selectAll');
  if (sa) sa.addEventListener('click', () => {
    state.selectedApparatus = APPARATUS_LIST.slice();
    state.selectedLevels = LEVEL_LIST.slice();
    saveState();
    resetAllSessions();
    renderApparatusChips(); renderLevelChips(); renderAll();
  });
  const sn = document.getElementById('selectNone');
  if (sn) sn.addEventListener('click', () => {
    state.selectedApparatus = [];
    saveState();
    resetAllSessions();
    renderApparatusChips(); renderAll();
  });
  const rs = document.getElementById('resetStats');
  if (rs) rs.addEventListener('click', () => {
    if (confirm('確定重置所有答題紀錄與錯題?')) {
      stats = { byItem: {}, total: { correct: 0, wrong: 0 } };
      wrongBank = {};
      saveStats();
      saveWrongBank();
      renderAll();
    }
  });
}

// ===== Mode tabs =====
function bindModeTabs() {
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.mode;
      saveState();
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === state.mode));
      resetAllSessions();
      renderAll();
    });
  });
}

// ===== Render dispatcher =====
function renderAll() {
  renderModeOptions();
  renderSummary();
  const c = document.getElementById('content');
  c.innerHTML = '';
  
  const items = filteredMovements();
  const needsItems = ['browse', 'practice', 'exam', 'recall', 'fillblank', 'voice'].includes(state.mode);
  if (needsItems && items.length === 0) {
    c.innerHTML = `<div class="empty"><div class="empty-title">No movement selected</div><div>請選擇至少一個器材</div></div>`;
    return;
  }
  
  switch (state.mode) {
    case 'browse': renderBrowse(c, items); break;
    case 'practice': renderPractice(c, items); break;
    case 'exam': renderExam(c, items); break;
    case 'fillblank': renderFillBlank(c, items); break;
    case 'recall': renderRecall(c, items); break;
    case 'voice': renderVoice(c, items); break;
    case 'postures': renderPostures(c); break;
    case 'principles': renderPrinciples(c); break;
    case 'ordering': renderOrdering(c); break;
    case 'ordertest': renderOrderTest(c); break;
    case 'wrong': renderWrongBank(c); break;
    case 'stats': renderStats(c); break;
  }
}

// ===== Keyword utility (for fill-blank & voice scoring) =====
// STOTT / Pilates 領域詞彙白名單(優先匹配這些有意義的詞)
const STOTT_VOCAB = [
  // 解剖部位
  '脊椎','胸椎','腰椎','頸椎','骨盆','髖部','肋骨架','肋骨','肩頰','肩胛','肩部','肩膀',
  '頭部','頸部','膝部','膝蓋','踝部','腳踝','腳跟','腳尖','腳趾','跖球','大腿','小腿',
  '手臂','手肘','手腕','手掌','掌心','虎口','手指','大手臂','小手臂',
  '坐骨','骶骨','腰部','腹部','胸部','胸口','胸骨','後腦','頭頂','下顎',
  '尾椎','胸椎上部','胸椎下部','頸椎中立','腰椎中立','骨盆中立','骨盆水平','骨盆穩定',
  '髂前上棘','髂後上棘','大轉子','小轉子','關節盂',
  // 肌肉
  '腹橫肌','腹直肌','腹斜肌','腹內斜','腹外斜','豎脊肌','多裂肌','骨盆底肌',
  '背闊肌','大圓肌','小圓肌','胸大肌','胸小肌','肩頰穩定','三角肌','前三角','後三角','中三角',
  '二頭肌','三頭肌','肱二頭','肱三頭','肱橈肌','棘上肌','棘下肌','旋轉肌袖',
  '股四頭','股後肌群','膕繩肌','髖屈肌','髖伸肌','髖外展','髖內收','髖外旋','髖內旋',
  '臀大肌','臀中肌','臀小肌','梨狀肌','內收肌','外展肌','腓腸肌','比目魚','脛前肌','腓骨肌',
  // 體位
  '仰臥','俯臥','側臥','坐姿','站姿','跪姿','側跪','俯臥撐','倒立','盤坐',
  '中立位','下沈位','下沉位','後傾','前傾','屈曲','伸展','側屈','旋轉','側彎','彎曲',
  '外展','內收','外旋','內旋','背屈','跖屈','屈髖','屈膝','髖屈','膝屈','髖伸','膝伸',
  // 動作
  '吸氣','吐氣','呼氣','呼吸','拉伸','收縮','放鬆','穩定','發力','離心','向心','等長',
  '推開','復位','推出','拉動','上提','下壓','上抬','落下','上捲','下捲','逐節','逐節活動',
  '前彎','後仰','弓背','直背','圓背','拱背','卷動','捲動','滾動','點頭','轉動','對拉',
  // 器材
  '滑車','滑墊','腳踏杆','腳踏竿','肩托','拉環','繩索','彈簧','把手','握把','延伸板',
  '推拉框','推拉匡','滾筒','箱子','盒子','弧形桶','曼麗丘','墊子','踏板','金屬底座',
  // 方向
  '同寬','同高','平行','併攏','分開','水平','豎直','一直線','正中','對齊','對稱',
  // 抽象
  '中立','張力','彈性','靈活','穩固','正位','排列','延伸','拉長','旋前','旋後',
  // 動作名詞
  '起始位置','起始姿勢','回到起始','控制','維持','穩定肌','動作肌',
  // 阻力
  '一紅','二紅','三紅','一藍','二藍','一白','二白','一綠','一黃',
  '一重低','一重高','二重低','二重高'
];

const COMMON_WORDS = new Set([
  '的','了','是','在','和','與','或','並','以','也','都','就','還',
  '不','沒','要','可','會','到','從','把','將','使','讓','給','向',
  '一','二','三','四','五','六','七','八','九','十','個','些','次',
  '保持','維持','確保','避免','透過','時','下','上','中','內','外',
  '前','後','左','右','同','另','其','它','此','這','那','你','我'
]);

function selectTopKeywords(text, maxN = 12) {
  if (!text) return [];
  const found = new Map();
  STOTT_VOCAB.forEach(word => {
    if (text.includes(word)) {
      let count = 0, idx = 0;
      while ((idx = text.indexOf(word, idx)) !== -1) {
        count++;
        idx += word.length;
      }
      found.set(word, count);
    }
  });
  // Sort: longer first, then more frequent
  const ranked = Array.from(found.entries()).sort((a, b) => {
    if (b[0].length !== a[0].length) return b[0].length - a[0].length;
    return b[1] - a[1];
  });
  // Dedup: skip shorter words contained in longer ones already chosen
  const result = [];
  for (const [word] of ranked) {
    if (result.length >= maxN) break;
    if (result.some(w => w.includes(word))) continue;
    result.push(word);
  }
  return result;
}

function scoreAnswer(userAnswer, keywords) {
  if (!userAnswer || keywords.length === 0) return { hits: [], misses: keywords.slice(), pct: 0 };
  const hits = [], misses = [];
  keywords.forEach(k => {
    if (userAnswer.includes(k)) hits.push(k); else misses.push(k);
  });
  return { hits, misses, pct: keywords.length > 0 ? Math.round((hits.length / keywords.length) * 100) : 0 };
}

// ===== Data load =====
async function loadData() {
  try {
    const res = await fetch('data.json', { cache: 'no-cache' });
    if (res.ok) {
      RAW = await res.json();
      MOVEMENTS = RAW.movements || [];
      POSTURES = RAW.postures || {};
      PRINCIPLES = RAW.principles || [];
      ORDERING = RAW.ordering || [];
      // Ensure each movement has an id
      MOVEMENTS.forEach((m, i) => { if (!m.id) m.id = `mv${(i+1).toString().padStart(3, '0')}`; });
      return true;
    }
  } catch (e) {
    console.warn('fetch data.json failed:', e);
  }
  return false;
}

// ===== Record =====
function recordResult(item, correct, qtype) {
  if (!stats.byItem[item.id]) stats.byItem[item.id] = { correct: 0, wrong: 0 };
  if (correct) {
    stats.byItem[item.id].correct++;
    stats.total.correct++;
  } else {
    stats.byItem[item.id].wrong++;
    stats.total.wrong++;
    // Auto-add to wrong bank
    if (!wrongBank[item.id]) {
      wrongBank[item.id] = { count: 0, firstWrongAt: new Date().toISOString(), lastWrongAt: null, qtypes: [] };
    }
    wrongBank[item.id].count++;
    wrongBank[item.id].lastWrongAt = new Date().toISOString();
    if (qtype && !wrongBank[item.id].qtypes.includes(qtype)) {
      wrongBank[item.id].qtypes.push(qtype);
    }
    saveWrongBank();
  }
  saveStats();
}
function removeFromWrongBank(id) {
  delete wrongBank[id];
  saveWrongBank();
}

function resetAllSessions() {
  practiceSession = null;
  examSession = null;
  quizSession = null;
  fillSession = null;
  voiceSession = null;
  orderTestSession = null;
  stopVoiceRecording();
}

// ===== Hero (動作大字標頭,取代圖片) =====
function movementHero(item) {
  const color = APPARATUS_COLORS[item.apparatus] || 'var(--sun)';
  return `
    <div class="mv-hero" style="--apparatus-color:${color}">
      <div class="mv-hero-apparatus">${item.apparatus} · ${item.level || ''}</div>
      <div class="mv-hero-zh">${item.name_zh}</div>
      ${item.name_en ? `<div class="mv-hero-en">${item.name_en}</div>` : ''}
    </div>
  `;
}

// ===== Browse =====
function renderBrowse(container, items) {
  const grid = document.createElement('div');
  grid.className = 'mv-grid';
  items.forEach(item => {
    const color = APPARATUS_COLORS[item.apparatus] || 'var(--sun)';
    const card = document.createElement('div');
    card.className = 'mv-card';
    card.style.setProperty('--apparatus-color', color);
    card.innerHTML = `
      <div class="mv-card-head">
        <div class="mv-apparatus-row">
          <span class="mv-apparatus-badge">${item.apparatus}</span>
          <span class="mv-level-badge">${item.level || ''}</span>
        </div>
        <div class="mv-name-zh">${item.name_zh}</div>
        ${item.name_en ? `<div class="mv-name-en">${item.name_en}</div>` : ''}
      </div>
      <div class="mv-card-body">
        ${shortField('器材', item.setup) + shortField('鋪墊', item.padding) + shortField('次數', item.reps) + shortField('想像', item.imagery)}
      </div>
      <button class="mv-card-toggle">展開完整資訊 ▾</button>
      <div class="mv-details">${detailFields(item)}</div>
    `;
    card.querySelector('.mv-card-toggle').addEventListener('click', () => {
      card.classList.add('expanded');
    });
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

function shortField(label, val) {
  if (!val || val === 'x' || val === 'X') return '';
  return `<div class="mv-field"><span class="mv-field-label">${label}</span><span class="mv-field-text">${escapeHtml(val)}</span></div>`;
}

function detailFields(item) {
  const order = ['start_pos', 'first_pass', 'breath', 'stab_muscle', 'mover_muscle',
    'stability', 'mobility', 'sequence', 'coordination', 'endurance', 'balance',
    'cautions', 'keypoints', 'modifications', 'page'];
  return order.map(k => {
    if (!item[k] || item[k] === 'x' || item[k] === 'X') return '';
    return `<div class="mv-field"><span class="mv-field-label">${FIELD_LABELS[k]}</span><span class="mv-field-text">${escapeHtml(item[k])}</span></div>`;
  }).filter(x => x).join('');
}

// ===== Quiz Session (for practice & recall) =====
let quizSession = null;

// ===== Practice mode (4 選 1 即時答案) =====
let practiceSession = null;

function startPractice(items) {
  practiceSession = {
    items: items,
    itemsSig: items.map(it => it.id).sort().join(','),
    correct: 0,
    wrong: 0,
    total: 0,
    judged: false,
    currentQ: null,
    recentIds: []
  };
  nextPracticeQ();
}

function nextPracticeQ() {
  const sess = practiceSession;
  const items = sess.items;
  
  // Smart pick: 30% from wrong items (those with wrong > correct), 70% unfamiliar (no record or acc<60%)
  let pool;
  const wrongPool = items.filter(it => {
    const s = stats.byItem[it.id];
    return s && s.wrong > 0 && (s.correct / Math.max(s.correct + s.wrong, 1)) < 0.6;
  });
  if (Math.random() < 0.3 && wrongPool.length > 0) {
    pool = wrongPool;
  } else {
    const unfam = items.filter(it => {
      const s = stats.byItem[it.id];
      if (!s) return true;
      const total = s.correct + s.wrong;
      if (total < 2) return true;
      return (s.correct / total) < 0.6;
    });
    pool = unfam.length > 0 ? unfam : items;
  }
  pool = pool.filter(it => !sess.recentIds.includes(it.id));
  if (pool.length === 0) pool = items;
  
  const item = pool[Math.floor(Math.random() * pool.length)];
  sess.recentIds.push(item.id);
  if (sess.recentIds.length > 5) sess.recentIds.shift();
  
  const qtype = state.practiceConfig.qtypes[Math.floor(Math.random() * state.practiceConfig.qtypes.length)];
  sess.currentQ = buildQuestion(item, qtype, items);
  sess.judged = false;
}

function buildQuestion(item, qtype, allItems) {
  // Get field to ask about
  let promptHtml = '';
  let choices = [];
  let correctVal = '';
  
  if (qtype === 'name2apparatus') {
    promptHtml = `<div class="quiz-question">動作 <span class="q-highlight">${item.name_zh}</span> 的器材是?</div>`;
    correctVal = item.apparatus;
    const otherApparatus = APPARATUS_LIST.filter(a => a !== item.apparatus);
    const distractors = shuffle(otherApparatus).slice(0, 3);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  } else if (qtype === 'name2level') {
    promptHtml = `<div class="quiz-question">動作 <span class="q-highlight">${item.name_zh}</span> 的 Level 是?</div>`;
    correctVal = normalizeLevel(item.level);
    const allLvls = ['初級', '中級', '高級'];
    const distractors = allLvls.filter(v => v !== correctVal);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  } else if (qtype === 'name2startpos') {
    promptHtml = `<div class="quiz-question">動作 <span class="q-highlight">${item.name_zh}</span> 的起始位置是?</div>`;
    correctVal = item.start_pos;
    const others = allItems.filter(x => x.id !== item.id && x.start_pos && x.start_pos !== item.start_pos);
    const distractors = shuffle(others).slice(0, 3).map(x => x.start_pos);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  } else if (qtype === 'name2reps') {
    promptHtml = `<div class="quiz-question">動作 <span class="q-highlight">${item.name_zh}</span> 的目標次數是?</div>`;
    correctVal = item.reps;
    const others = allItems.filter(x => x.id !== item.id && x.reps && x.reps !== item.reps);
    const distractors = shuffle(others).slice(0, 3).map(x => x.reps);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  } else if (qtype === 'name2imagery') {
    promptHtml = `<div class="quiz-question">動作 <span class="q-highlight">${item.name_zh}</span> 的想像提示是?</div>`;
    correctVal = item.imagery;
    const others = allItems.filter(x => x.id !== item.id && x.imagery && x.imagery !== item.imagery);
    const distractors = shuffle(others).slice(0, 3).map(x => x.imagery);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  } else if (qtype === 'apparatus2name') {
    // Pick movements from same apparatus to make it tricky
    promptHtml = `<div class="quiz-question">以下哪一個動作的器材是 <span class="q-highlight">${item.apparatus}</span>?</div>`;
    correctVal = item.name_zh;
    const others = allItems.filter(x => x.id !== item.id && x.apparatus !== item.apparatus);
    const distractors = shuffle(others).slice(0, 3).map(x => x.name_zh);
    choices = shuffle([correctVal, ...distractors]).map(v => ({ value: v, label: v }));
  }
  
  return { qtype, item, promptHtml, choices, correctVal };
}

function renderPractice(container, items) {
  if (items.length < 4) {
    container.innerHTML = `<div class="empty"><div class="empty-title">動作數量不足</div><div>選擇複習至少需要 4 個動作以提供誘餌選項</div></div>`;
    return;
  }
  if (!practiceSession) startPractice(items);
  
  const sess = practiceSession;
  const q = sess.currentQ;
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  const pct = sess.total > 0 ? Math.round((sess.correct / sess.total) * 100) : 0;
  const itemStats = stats.byItem[q.item.id];
  const familiarity = !itemStats ? '陌生'
    : (itemStats.correct + itemStats.wrong < 2 ? '陌生'
      : (itemStats.correct / (itemStats.correct + itemStats.wrong) >= 0.6 ? '熟悉' : '需加強'));
  const famColor = familiarity === '熟悉' ? 'var(--leaf-deep)' : familiarity === '需加強' ? 'var(--rose)' : 'var(--sun-deep)';
  
  stage.innerHTML = `
    <div class="quiz-progress">
      <span>第 <strong>${sess.total + 1}</strong> 題 &nbsp;·&nbsp; ${QTYPE_LABEL[q.qtype]} &nbsp;·&nbsp; <span style="color:${famColor};font-weight:700">${familiarity}</span></span>
      <span><span class="score-pos">✓ ${sess.correct}</span> &nbsp; <span class="score-neg">✗ ${sess.wrong}</span> &nbsp; <span style="color:var(--ink-soft)">${pct}%</span></span>
    </div>
    ${q.promptHtml}
    <div class="choice-grid" id="choices"></div>
    <div class="quiz-feedback" id="feedback"></div>
  `;
  container.appendChild(stage);
  
  const choicesEl = document.getElementById('choices');
  q.choices.forEach((c, idx) => {
    const btn = document.createElement('button');
    btn.className = 'choice';
    // For long text (start_pos, imagery), display as single line; for short (apparatus, level, reps), big
    const isLongText = q.qtype === 'name2startpos' || q.qtype === 'name2imagery';
    btn.innerHTML = `
      <span class="choice-letter">${String.fromCharCode(65 + idx)}</span>
      <span class="choice-zh" style="${isLongText ? 'font-size:12.5px;font-weight:500;line-height:1.45' : ''}">${escapeHtml(c.label)}</span>
    `;
    btn.addEventListener('click', () => {
      if (sess.judged) return;
      sess.judged = true;
      const isCorrect = c.value === q.correctVal;
      sess.total++;
      if (isCorrect) sess.correct++; else sess.wrong++;
      recordResult(q.item, isCorrect, q.qtype);
      
      choicesEl.querySelectorAll('.choice').forEach((el, i) => {
        if (q.choices[i].value === q.correctVal) el.classList.add('correct');
        else if (i === idx) el.classList.add('incorrect');
      });
      
      showPracticeFeedback(isCorrect, q);
    });
    choicesEl.appendChild(btn);
  });
}

function showPracticeFeedback(isCorrect, q) {
  const fb = document.getElementById('feedback');
  fb.classList.add('show');
  const item = q.item;
  fb.innerHTML = `
    <div class="qf-status ${isCorrect ? 'correct' : 'wrong'}">${isCorrect ? '✓ 答對' : '✗ 再記一次'}</div>
    <div class="qf-details">
      <div class="qf-field"><strong style="color:var(--tangerine-deep)">${item.name_zh}</strong> ${item.name_en ? `<em style="color:var(--ink-soft);margin-left:6px">${item.name_en}</em>` : ''}</div>
      <div class="qf-field"><span style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:1.2px;color:var(--rose);text-transform:uppercase;font-weight:600;margin-right:4px">器材</span>${item.apparatus} · ${item.level || ''}</div>
      ${item.reps ? `<div class="qf-field"><span style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:1.2px;color:var(--rose);text-transform:uppercase;font-weight:600;margin-right:4px">次數</span>${escapeHtml(item.reps)}</div>` : ''}
      ${item.imagery ? `<div class="qf-field"><span style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:1.2px;color:var(--rose);text-transform:uppercase;font-weight:600;margin-right:4px">想像</span>${escapeHtml(item.imagery)}</div>` : ''}
      ${item.start_pos ? `<div class="qf-field"><span style="font-family:'JetBrains Mono',monospace;font-size:9px;letter-spacing:1.2px;color:var(--rose);text-transform:uppercase;font-weight:600;margin-right:4px">起始</span>${escapeHtml(item.start_pos)}</div>` : ''}
    </div>
    <div class="btn-row">
      <button class="btn primary-cta" id="nextPracticeBtn">下一題 →</button>
    </div>
  `;
  document.getElementById('nextPracticeBtn').addEventListener('click', () => {
    nextPracticeQ();
    renderAll();
  });
  document.getElementById('nextPracticeBtn').focus();
}

// ===== Recall mode (翻卡背誦) =====
function renderRecall(container, items) {
  if (!quizSession || quizSession.sourceMode !== 'recall' || quizSession.itemsSig !== items.map(it => it.id).sort().join(',')) {
    quizSession = {
      sourceMode: 'recall',
      queue: shuffle(items),
      index: 0,
      itemsSig: items.map(it => it.id).sort().join(',')
    };
  }
  if (quizSession.index >= quizSession.queue.length) {
    container.innerHTML = `
      <div class="quiz-stage" style="text-align:center;padding:40px 20px">
        <div style="font-family:'Fraunces',serif;font-style:italic;font-size:34px;color:var(--tangerine-deep);font-weight:600">Done</div>
        <div style="font-size:14px;color:var(--ink-soft);margin:8px 0 24px">本回合翻卡完成</div>
        <div class="btn-row" style="justify-content:center">
          <button class="btn primary-cta" id="recallRestart">再來一輪</button>
        </div>
      </div>
    `;
    document.getElementById('recallRestart').addEventListener('click', () => {
      quizSession = null;
      renderAll();
    });
    return;
  }
  
  const item = quizSession.queue[quizSession.index];
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  const sections = [
    { key: 'start_pos', label: '起始位置' },
    { key: 'first_pass', label: '第一次過動作' },
    { key: 'imagery', label: '想像提示' },
    { key: 'reps', label: '目標次數' },
    { key: 'breath', label: '帶呼吸練習' },
    { key: 'stab_muscle', label: '穩定肌肉' },
    { key: 'mover_muscle', label: '動作肌肉' },
    { key: 'keypoints', label: '要點' },
    { key: 'cautions', label: '注意事項' },
    { key: 'modifications', label: '動作調整' }
  ];
  
  let sectionsHtml = '';
  sections.forEach((s, idx) => {
    if (!item[s.key] || item[s.key] === 'x' || item[s.key] === 'X') return;
    sectionsHtml += `
      <div class="recall-section" data-section="${s.key}">
        <div class="recall-section-head">
          <span class="recall-section-label">${s.label}</span>
          <button class="recall-section-toggle" data-toggle="${s.key}">顯示</button>
        </div>
        <div class="recall-section-body">${escapeHtml(item[s.key])}</div>
      </div>
    `;
  });
  
  stage.innerHTML = `
    <div class="quiz-progress">
      <span>第 <strong>${quizSession.index + 1}</strong> / ${quizSession.queue.length} 題</span>
      <span>翻卡背誦模式</span>
    </div>
    ${movementHero(item)}
    <div style="font-size:13px;color:var(--ink-soft);text-align:center;margin-bottom:14px">在心中回想各欄位內容,逐一翻牌核對</div>
    ${sectionsHtml}
    <div class="btn-row" style="justify-content:center;margin-top:18px">
      <button class="btn secondary" id="revealAllBtn">全部顯示</button>
      <button class="btn primary-cta" id="nextRecallBtn">下一張 →</button>
    </div>
  `;
  container.appendChild(stage);
  
  stage.querySelectorAll('.recall-section-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('.recall-section').classList.toggle('open');
      btn.textContent = btn.closest('.recall-section').classList.contains('open') ? '收起' : '顯示';
    });
  });
  // Click on the head row also toggles
  stage.querySelectorAll('.recall-section-head').forEach(head => {
    head.addEventListener('click', e => {
      if (e.target.classList.contains('recall-section-toggle')) return;
      const btn = head.querySelector('.recall-section-toggle');
      btn.click();
    });
  });
  document.getElementById('revealAllBtn').addEventListener('click', () => {
    stage.querySelectorAll('.recall-section').forEach(s => {
      s.classList.add('open');
      s.querySelector('.recall-section-toggle').textContent = '收起';
    });
  });
  document.getElementById('nextRecallBtn').addEventListener('click', () => {
    quizSession.index++;
    renderAll();
  });
}

// ===== Exam mode =====
let examSession = null;

function renderExam(container, items) {
  if (!examSession) {
    renderExamIntro(container, items);
    return;
  }
  if (examSession.finished) {
    renderExamResult(container);
    return;
  }
  renderExamQuestion(container);
}

function renderExamIntro(container, items) {
  const cfg = state.examConfig;
  const wrap = document.createElement('div');
  wrap.className = 'quiz-stage';
  wrap.style.textAlign = 'center';
  wrap.innerHTML = `
    <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:32px;color:var(--tangerine-deep);font-weight:600;margin-bottom:4px">Mock Exam</h2>
    <div style="font-family:'Noto Serif TC',serif;font-size:16px;font-weight:700;letter-spacing:4px;margin-bottom:18px">術 科 模 擬 考</div>
    <p style="color:var(--ink-soft);font-size:13.5px;max-width:480px;margin:0 auto 20px;line-height:1.75">
      隨機抽取題目並生成 4 選 1 選擇題;考完之後才看結果與詳解,模擬實際考試節奏。
    </p>
    <div style="display:flex;flex-direction:column;gap:14px;max-width:440px;margin:0 auto 20px;text-align:left">
      <div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:10px;text-transform:uppercase;letter-spacing:1.5px;color:var(--ink-soft);margin-bottom:6px">題數</div>
        <div id="examCountChips" style="display:flex;flex-wrap:wrap;gap:6px"></div>
      </div>
    </div>
    <div style="font-family:'JetBrains Mono',monospace;font-size:10.5px;color:var(--ink-soft);margin-bottom:16px;letter-spacing:0.5px">
      已選 ${items.length} 個動作 · 題型可在「設定區」勾選
    </div>
    <div class="btn-row" style="justify-content:center">
      <button class="btn primary-cta" id="startExamBtn">開始考試 →</button>
    </div>
  `;
  container.appendChild(wrap);
  
  const countBox = document.getElementById('examCountChips');
  const opts = [10, 20, 30, items.length].filter(n => n <= items.length || n === items.length);
  const uniq = [...new Set(opts)];
  if (cfg.questionCount > items.length) {
    cfg.questionCount = items.length;
    saveState();
  }
  uniq.forEach(n => {
    const chip = document.createElement('button');
    chip.className = 'chip' + (cfg.questionCount === n ? ' active' : '');
    chip.textContent = n === items.length ? `全部 ${n}` : `${n} 題`;
    chip.addEventListener('click', () => {
      cfg.questionCount = n;
      saveState();
      renderAll();
    });
    countBox.appendChild(chip);
  });
  
  document.getElementById('startExamBtn').addEventListener('click', () => {
    if (cfg.qtypes.length === 0) {
      alert('請至少選一種題型');
      return;
    }
    if (items.length < 4) {
      alert('題庫至少需要 4 個動作才能出選擇題');
      return;
    }
    startExam(items);
    renderAll();
  });
}

function startExam(items) {
  const cfg = state.examConfig;
  const picked = shuffle(items).slice(0, cfg.questionCount);
  while (picked.length < cfg.questionCount) {
    picked.push(items[Math.floor(Math.random() * items.length)]);
  }
  const questions = picked.map(it => {
    const t = cfg.qtypes[Math.floor(Math.random() * cfg.qtypes.length)];
    return buildQuestion(it, t, items);
  });
  examSession = {
    questions,
    index: 0,
    answers: new Array(questions.length).fill(null),
    startTime: Date.now(),
    finished: false
  };
}

function renderExamQuestion(container) {
  const sess = examSession;
  const q = sess.questions[sess.index];
  const total = sess.questions.length;
  const answered = sess.answers.filter(a => a !== null).length;
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  stage.innerHTML = `
    <div style="height:5px;background:var(--rule-soft);border-radius:999px;margin-bottom:12px;overflow:hidden;border:1px solid var(--rule)">
      <div style="height:100%;width:${(sess.index / total) * 100}%;background:linear-gradient(90deg,var(--sun) 0%,var(--tangerine) 100%);transition:width 0.4s"></div>
    </div>
    <div class="quiz-progress">
      <span>第 <strong>${sess.index + 1}</strong> / ${total} 題 · 已答 ${answered}</span>
      <span>${QTYPE_LABEL[q.qtype] || ''}</span>
    </div>
    ${q.promptHtml}
    <div class="choice-grid" id="examChoices"></div>
    <div class="btn-row" style="justify-content:space-between;border-top:1px solid var(--rule);padding-top:14px;margin-top:14px">
      <button class="btn secondary" id="examPrev" ${sess.index === 0 ? 'disabled' : ''}>← 上一題</button>
      ${sess.index < total - 1
        ? `<button class="btn" id="examNext">下一題 →</button>`
        : `<button class="btn primary-cta" id="examSubmit">交卷 (${answered}/${total})</button>`}
    </div>
  `;
  container.appendChild(stage);
  
  const choicesEl = document.getElementById('examChoices');
  q.choices.forEach((c, idx) => {
    const btn = document.createElement('button');
    btn.className = 'choice' + (sess.answers[sess.index] === idx ? ' selected' : '');
    const isLong = q.qtype === 'name2startpos' || q.qtype === 'name2imagery';
    btn.innerHTML = `
      <span class="choice-letter">${String.fromCharCode(65 + idx)}</span>
      <span class="choice-zh" style="${isLong ? 'font-size:12.5px;font-weight:500;line-height:1.45' : ''}">${escapeHtml(c.label)}</span>
    `;
    btn.addEventListener('click', () => {
      const wasAnswered = sess.answers[sess.index] !== null;
      sess.answers[sess.index] = idx;
      if (!wasAnswered && sess.index < total - 1) {
        sess.index++;
        renderAll();
      } else {
        renderAll();
      }
    });
    choicesEl.appendChild(btn);
  });
  
  document.getElementById('examPrev')?.addEventListener('click', () => { sess.index--; renderAll(); });
  document.getElementById('examNext')?.addEventListener('click', () => { sess.index++; renderAll(); });
  document.getElementById('examSubmit')?.addEventListener('click', () => {
    const un = sess.answers.filter(a => a === null).length;
    if (un > 0 && !confirm(`還有 ${un} 題未作答,確定交卷?`)) return;
    finalizeExam();
    renderAll();
  });
}

function finalizeExam() {
  const sess = examSession;
  let correct = 0;
  sess.questions.forEach((q, i) => {
    const ans = sess.answers[i];
    const isCorrect = ans !== null && q.choices[ans].value === q.correctVal;
    if (isCorrect) correct++;
    recordResult(q.item, isCorrect, q.qtype);
  });
  sess.correct = correct;
  sess.finished = true;
  sess.endTime = Date.now();
}

function renderExamResult(container) {
  const sess = examSession;
  const total = sess.questions.length;
  const correct = sess.correct;
  const wrong = total - correct;
  const pct = Math.round((correct / total) * 100);
  const elapsed = Math.round((sess.endTime - sess.startTime) / 1000);
  const mins = Math.floor(elapsed / 60), secs = elapsed % 60;
  
  let grade = 'D', gradeLabel = '需加強';
  if (pct >= 90) { grade = 'A'; gradeLabel = '優秀'; }
  else if (pct >= 75) { grade = 'B'; gradeLabel = '良好'; }
  else if (pct >= 60) { grade = 'C'; gradeLabel = '及格'; }
  const gradeColors = { A: 'var(--leaf-deep)', B: 'var(--sun-deep)', C: 'var(--tangerine-deep)', D: 'var(--rose)' };
  
  const summary = document.createElement('div');
  summary.className = 'quiz-stage';
  summary.style.textAlign = 'center';
  summary.innerHTML = `
    <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:42px;font-weight:600;color:${gradeColors[grade]};margin-bottom:4px">Grade ${grade}</h2>
    <div style="font-family:'Noto Serif TC',serif;font-size:16px;font-weight:700;letter-spacing:4px;margin-bottom:20px">${gradeLabel}</div>
    <div style="display:inline-flex;align-items:center;justify-content:center;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,var(--sun) 0%,var(--tangerine) 70%,var(--tangerine-deep) 100%);margin:0 auto 16px;font-family:'Fraunces',serif;color:var(--paper);font-weight:700;font-size:46px;box-shadow:0 5px 0 var(--shadow-strong)">${pct}<span style="font-size:22px;align-self:flex-start;margin-top:14px">%</span></div>
    <div style="display:flex;justify-content:center;gap:28px;flex-wrap:wrap;margin-bottom:18px">
      <div><div style="font-size:10px;letter-spacing:1.5px;color:var(--ink-soft);font-family:'JetBrains Mono',monospace">題數</div><div style="font-family:'Fraunces',serif;font-size:28px;font-weight:600">${total}</div></div>
      <div><div style="font-size:10px;letter-spacing:1.5px;color:var(--ink-soft);font-family:'JetBrains Mono',monospace">答對</div><div style="font-family:'Fraunces',serif;font-size:28px;font-weight:600;color:var(--leaf-deep)">${correct}</div></div>
      <div><div style="font-size:10px;letter-spacing:1.5px;color:var(--ink-soft);font-family:'JetBrains Mono',monospace">答錯</div><div style="font-family:'Fraunces',serif;font-size:28px;font-weight:600;color:var(--rose)">${wrong}</div></div>
      <div><div style="font-size:10px;letter-spacing:1.5px;color:var(--ink-soft);font-family:'JetBrains Mono',monospace">耗時</div><div style="font-family:'Fraunces',serif;font-size:28px;font-weight:600;color:var(--sun-deep)">${mins}:${String(secs).padStart(2,'0')}</div></div>
    </div>
    <div class="btn-row" style="justify-content:center">
      <button class="btn primary-cta" id="newExamBtn">再考一次</button>
      <button class="btn secondary" id="backBrowseBtn">回到瀏覽</button>
    </div>
  `;
  container.appendChild(summary);
  
  // Review
  const review = document.createElement('div');
  review.className = 'quiz-stage';
  review.style.marginTop = '14px';
  let reviewHtml = `<h3 style="font-family:'Fraunces',serif;font-style:italic;font-size:22px;color:var(--tangerine-deep);margin-bottom:14px;font-weight:600">詳解 Review</h3>`;
  sess.questions.forEach((q, i) => {
    const ans = sess.answers[i];
    const isCorrect = ans !== null && q.choices[ans].value === q.correctVal;
    const userVal = ans !== null ? q.choices[ans].label : '未作答';
    reviewHtml += `
      <div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px dashed var(--rule);align-items:flex-start">
        <div style="flex-shrink:0;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;color:var(--paper);background:${isCorrect ? 'var(--leaf)' : 'var(--rose)'}">${isCorrect ? '✓' : '✗'}</div>
        <div style="flex:1;min-width:0">
          <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--ink-soft);letter-spacing:1px;margin-bottom:3px">Q${i+1} · ${QTYPE_LABEL[q.qtype]}</div>
          <div style="font-size:13.5px;margin-bottom:4px"><strong>${q.item.name_zh}</strong> <em style="color:var(--ink-soft);font-size:12px">${q.item.name_en || ''}</em></div>
          <div style="font-size:12.5px;line-height:1.55">
            <span style="font-family:'JetBrains Mono',monospace;font-size:9px;color:var(--ink-soft);letter-spacing:1px;margin-right:4px">正解</span><span style="color:var(--leaf-deep);font-weight:600">${escapeHtml(q.correctVal)}</span>
          </div>
          ${!isCorrect ? `<div style="font-size:12.5px;line-height:1.55"><span style="font-family:'JetBrains Mono',monospace;font-size:9px;color:var(--ink-soft);letter-spacing:1px;margin-right:4px">你選</span><span style="color:var(--rose);font-weight:600;text-decoration:line-through">${escapeHtml(userVal)}</span></div>` : ''}
        </div>
      </div>
    `;
  });
  review.innerHTML = reviewHtml;
  container.appendChild(review);
  
  document.getElementById('newExamBtn').addEventListener('click', () => { examSession = null; renderAll(); });
  document.getElementById('backBrowseBtn').addEventListener('click', () => {
    state.mode = 'browse';
    saveState();
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === state.mode));
    examSession = null;
    renderAll();
  });
}

// ===== Postures =====
function renderPostures(container) {
  Object.entries(POSTURES).forEach(([key, p]) => {
    const card = document.createElement('div');
    card.className = 'posture-card';
    let featuresHtml = '';
    p.features.forEach(f => {
      if (!f.desc && !f.suggestion) return;
      featuresHtml += `
        <div class="posture-feature">
          <div class="pf-desc">${escapeHtml(f.desc)}</div>
          <div class="pf-sug">${escapeHtml(f.suggestion)}</div>
        </div>
      `;
    });
    const l1 = p.levels['第一層次'].join('\n');
    const l2 = p.levels['第二層次'].join('\n');
    card.innerHTML = `
      <h2>${p.name}</h2>
      <div class="sub">${key === '凹背' ? 'Lordosis posture' : key === '平背' ? 'Flat-back posture' : 'Posture profile'}</div>
      <div class="posture-section">
        <h3>體態描述 & 課程設計建議</h3>
        ${featuresHtml}
      </div>
      <div class="posture-section">
        <h3>動作流程</h3>
        <div class="posture-level">
          <div class="posture-level-title">第一層次</div>
          <div class="posture-level-list">${escapeHtml(l1)}</div>
        </div>
        <div class="posture-level">
          <div class="posture-level-title">第二層次</div>
          <div class="posture-level-list">${escapeHtml(l2)}</div>
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

// ===== Principles =====
function renderPrinciples(container) {
  PRINCIPLES.forEach((p, idx) => {
    const card = document.createElement('div');
    card.className = 'principle-card';
    let drillsHtml = '';
    p.drills.forEach(d => {
      drillsHtml += `
        <div class="principle-drill">
          <div class="principle-drill-title">${d.name}</div>
          ${d.goal ? `<div class="principle-drill-field"><span class="label">目標</span>${escapeHtml(d.goal)}</div>` : ''}
          ${d.start_pos ? `<div class="principle-drill-field"><span class="label">起始</span>${escapeHtml(d.start_pos)}</div>` : ''}
          ${d.breath ? `<div class="principle-drill-field"><span class="label">呼吸</span><span style="white-space:pre-wrap">${escapeHtml(d.breath)}</span></div>` : ''}
        </div>
      `;
    });
    card.innerHTML = `
      <h2>${idx + 1}. ${p.name}</h2>
      <div class="sub">Principle ${idx + 1}</div>
      <div class="principle-desc">${escapeHtml(p.description)}</div>
      ${drillsHtml}
    `;
    container.appendChild(card);
  });
}

// ===== Ordering =====
function renderOrdering(container) {
  const intro = document.createElement('div');
  intro.style.cssText = 'background:var(--paper);border:1.5px solid var(--ink);padding:18px;border-radius:4px;box-shadow:3px 3px 0 var(--shadow-strong);margin-bottom:16px';
  intro.innerHTML = `
    <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:24px;color:var(--tangerine-deep);font-weight:600;margin-bottom:4px">Movement Order</h2>
    <div style="font-family:'Noto Serif TC',serif;font-size:14px;font-weight:700;letter-spacing:3px;margin-bottom:8px">動 作 排 序 流 程</div>
    <p style="font-size:13px;color:var(--ink-soft);line-height:1.6">術科考試的標準動作流程,共 ${ORDERING.length} 個區段。背熟順序對口試評分至關重要。</p>
  `;
  container.appendChild(intro);
  
  ORDERING.forEach((section, sIdx) => {
    const sec = document.createElement('div');
    sec.className = 'ordering-section';
    let rowsHtml = '';
    section.items.forEach((item, iIdx) => {
      const color = APPARATUS_COLORS[item.apparatus] || 'var(--sun)';
      rowsHtml += `
        <div class="ordering-row">
          <div class="or-idx">${iIdx + 1}.</div>
          <div class="or-apparatus" style="background:${color}">${item.apparatus}</div>
          <div class="or-name-block">
            <div class="or-name">${escapeHtml(item.name)}</div>
            <div class="or-meta-mobile">${item.apparatus} · ${item.level || ''} · ${item.reps || '—'}${item.resistance ? ' · ' + item.resistance : ''}</div>
          </div>
          <div class="or-reps">${escapeHtml(item.reps || '—')}</div>
          <div class="or-resistance">${escapeHtml(item.resistance || '')}</div>
        </div>
      `;
    });
    sec.innerHTML = `
      <div class="ordering-section-head"><span class="num">${String(sIdx + 1).padStart(2, '0')}</span>${section.section}</div>
      <div class="ordering-section-body">${rowsHtml}</div>
    `;
    container.appendChild(sec);
  });
}

// ===== Fill-in-the-blank =====
let fillSession = null;
const FILL_FIELDS = [
  { key: 'start_pos', label: '起始位置' },
  { key: 'first_pass', label: '第一次過動作' },
  { key: 'breath', label: '帶呼吸練習' },
  { key: 'stab_muscle', label: '穩定肌肉' },
  { key: 'mover_muscle', label: '動作肌肉' },
  { key: 'keypoints', label: '要點' }
];

function renderFillBlank(container, items) {
  if (!fillSession || fillSession.itemsSig !== items.map(it => it.id).sort().join(',')) {
    fillSession = {
      itemsSig: items.map(it => it.id).sort().join(','),
      queue: shuffle(items),
      index: 0,
      currentField: null,
      result: null,
      total: 0,
      hit: 0,
    };
    nextFillQuestion();
  }
  const sess = fillSession;
  if (sess.index >= sess.queue.length) {
    container.innerHTML = `
      <div class="quiz-stage" style="text-align:center;padding:36px 20px">
        <div style="font-family:'Fraunces',serif;font-style:italic;font-size:30px;color:var(--tangerine-deep);font-weight:600">Done</div>
        <div style="font-size:14px;color:var(--ink-soft);margin:8px 0 18px">填空背誦回合結束</div>
        <div class="btn-row" style="justify-content:center">
          <button class="btn primary-cta" id="fillRestart">再來一輪</button>
        </div>
      </div>
    `;
    document.getElementById('fillRestart').addEventListener('click', () => {
      fillSession = null;
      renderAll();
    });
    return;
  }
  
  const item = sess.queue[sess.index];
  const field = sess.currentField;
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  const keywords = selectTopKeywords(item[field.key], 10);
  const showResult = sess.result !== null;
  
  stage.innerHTML = `
    <div class="quiz-progress">
      <span>第 <strong>${sess.index + 1}</strong> / ${sess.queue.length} 題</span>
      <span>填空背誦 · <span style="color:var(--rose);font-weight:700">${field.label}</span></span>
    </div>
    ${movementHero(item)}
    <div class="quiz-question">請輸入此動作的 <span class="q-highlight">${field.label}</span></div>
    <textarea class="answer-input" id="fillInput" placeholder="${showResult ? '' : '在此輸入...(關鍵字命中率判分)'}" ${showResult ? 'disabled' : ''}>${showResult ? escapeHtml(sess.userAnswer) : ''}</textarea>
    <div class="btn-row" id="fillBtns">
      ${showResult
        ? `<button class="btn primary-cta" id="fillNextBtn">下一題 →</button>
           <button class="btn secondary" id="fillShowAnswer">看完整答案</button>`
        : `<button class="btn" id="fillCheckBtn">提交判分</button>
           <button class="btn secondary" id="fillSkipBtn">略過 / 看答案</button>`}
    </div>
    <div id="fillResult"></div>
  `;
  container.appendChild(stage);
  
  if (!showResult) {
    document.getElementById('fillInput').focus();
    document.getElementById('fillCheckBtn').addEventListener('click', () => {
      const userAns = document.getElementById('fillInput').value.trim();
      if (!userAns) {
        if (!confirm('沒輸入任何內容,要直接看答案嗎?')) return;
      }
      sess.userAnswer = userAns;
      sess.result = scoreAnswer(userAns, keywords);
      sess.total++;
      const passed = sess.result.pct >= 70;
      if (passed) sess.hit++;
      recordResult(item, passed, 'fillblank-' + field.key);
      renderAll();
    });
    document.getElementById('fillSkipBtn').addEventListener('click', () => {
      sess.userAnswer = '';
      sess.result = scoreAnswer('', keywords);
      sess.total++;
      recordResult(item, false, 'fillblank-' + field.key);
      renderAll();
    });
  } else {
    // Show result
    const r = sess.result;
    const fb = document.getElementById('fillResult');
    const passed = r.pct >= 70;
    const partial = r.pct >= 40 && r.pct < 70;
    const fillColor = passed ? 'var(--leaf)' : partial ? 'var(--sun)' : 'var(--rose)';
    fb.innerHTML = `
      <div class="quiz-feedback show">
        <div class="qf-status ${passed ? 'correct' : (partial ? 'review' : 'wrong')}">
          ${passed ? '✓ 答對' : partial ? '△ 部分命中' : '✗ 需再記'}
        </div>
        <div class="fill-score-bar">
          <span class="label">命中率</span>
          <div class="bar-track"><div class="bar-fill" style="width:${r.pct}%;background:${fillColor}"></div></div>
          <span class="pct" style="color:${fillColor}">${r.pct}%</span>
        </div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:9.5px;letter-spacing:1.2px;color:var(--ink-soft);text-transform:uppercase;margin-top:14px;margin-bottom:6px">關鍵字 (${r.hits.length}/${keywords.length})</div>
        <div class="fill-keyword-list">
          ${keywords.map(k => `<span class="fill-keyword ${r.hits.includes(k) ? 'hit' : 'miss'}">${k}</span>`).join('')}
        </div>
        <div class="fill-target-box" id="fillFullAnswer" style="display:none">
          <span class="fill-target-label">完整原文</span>${escapeHtml(item[field.key])}
        </div>
      </div>
    `;
    document.getElementById('fillNextBtn').addEventListener('click', () => {
      sess.index++;
      sess.result = null;
      sess.userAnswer = '';
      nextFillQuestion();
      renderAll();
    });
    document.getElementById('fillShowAnswer').addEventListener('click', () => {
      const el = document.getElementById('fillFullAnswer');
      el.style.display = 'block';
    });
  }
}

function nextFillQuestion() {
  if (!fillSession) return;
  const sess = fillSession;
  if (sess.index >= sess.queue.length) return;
  const item = sess.queue[sess.index];
  // Pick a field that has non-empty content
  const available = FILL_FIELDS.filter(f => item[f.key] && item[f.key] !== 'x' && item[f.key] !== 'X' && item[f.key].length > 20);
  if (available.length === 0) {
    // Skip this item
    sess.index++;
    nextFillQuestion();
    return;
  }
  sess.currentField = available[Math.floor(Math.random() * available.length)];
  sess.result = null;
  sess.userAnswer = '';
}

// ===== Voice mode =====
const VOICE_AVAILABLE = typeof window !== 'undefined'
  && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
let voiceSession = null;
let voiceRecognition = null;
let voiceIsRecording = false;

function renderVoice(container, items) {
  if (!VOICE_AVAILABLE) {
    container.innerHTML = `
      <div class="quiz-stage">
        <div class="voice-unsupported">
          <strong>瀏覽器不支援語音辨識</strong><br>
          建議使用 Chrome / Safari(桌面或 iOS)開啟此功能;Firefox 不支援 Web Speech API。
        </div>
      </div>
    `;
    return;
  }
  if (!voiceSession || voiceSession.itemsSig !== items.map(it => it.id).sort().join(',')) {
    voiceSession = {
      itemsSig: items.map(it => it.id).sort().join(','),
      queue: shuffle(items),
      index: 0,
      currentField: FILL_FIELDS[0],
      transcript: '',
      result: null
    };
  }
  const sess = voiceSession;
  if (sess.index >= sess.queue.length) {
    container.innerHTML = `
      <div class="quiz-stage" style="text-align:center;padding:36px 20px">
        <div style="font-family:'Fraunces',serif;font-style:italic;font-size:30px;color:var(--tangerine-deep);font-weight:600">Done</div>
        <div style="font-size:14px;color:var(--ink-soft);margin:8px 0 18px">口述練習回合結束</div>
        <div class="btn-row" style="justify-content:center">
          <button class="btn primary-cta" id="voiceRestart">再來一輪</button>
        </div>
      </div>
    `;
    document.getElementById('voiceRestart').addEventListener('click', () => {
      voiceSession = null;
      renderAll();
    });
    return;
  }
  
  const item = sess.queue[sess.index];
  const field = sess.currentField;
  const keywords = selectTopKeywords(item[field.key], 10);
  const showResult = sess.result !== null;
  
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  let fieldPickerHtml = '<div class="voice-field-picker">';
  FILL_FIELDS.forEach(f => {
    const has = item[f.key] && item[f.key].length > 20;
    if (!has) return;
    fieldPickerHtml += `<button class="chip ${field.key === f.key ? 'active' : ''}" data-field="${f.key}">${f.label}</button>`;
  });
  fieldPickerHtml += '</div>';
  
  stage.innerHTML = `
    <div class="quiz-progress">
      <span>第 <strong>${sess.index + 1}</strong> / ${sess.queue.length} 題</span>
      <span>口述練習</span>
    </div>
    ${movementHero(item)}
    <div style="font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--ink-soft);margin-bottom:6px;font-weight:500">選擇要練習的欄位</div>
    ${fieldPickerHtml}
    <div class="quiz-question" style="margin-top:14px">請口述此動作的 <span class="q-highlight">${field.label}</span></div>
    <button class="voice-button" id="voiceBtn">
      <span class="mic-icon">🎙</span>
      <span id="voiceBtnLabel">${voiceIsRecording ? '錄音中...點此停止' : '按一下開始口述'}</span>
    </button>
    <div class="voice-transcript ${sess.transcript ? '' : 'empty'}" id="voiceTranscript">${sess.transcript || '(口述後的文字會顯示在這裡)'}</div>
    <div class="btn-row" id="voiceBtns">
      ${showResult
        ? `<button class="btn primary-cta" id="voiceNextBtn">下一題 →</button>
           <button class="btn secondary" id="voiceShowAnswer">看完整答案</button>
           <button class="btn secondary" id="voiceRetry">重新口述</button>`
        : `<button class="btn" id="voiceCheckBtn" ${!sess.transcript ? 'disabled' : ''}>提交判分</button>
           <button class="btn secondary" id="voiceSkipBtn">略過 / 看答案</button>`}
    </div>
    <div id="voiceResult"></div>
  `;
  container.appendChild(stage);
  
  // Field picker
  stage.querySelectorAll('[data-field]').forEach(b => {
    b.addEventListener('click', () => {
      const k = b.dataset.field;
      sess.currentField = FILL_FIELDS.find(f => f.key === k);
      sess.transcript = '';
      sess.result = null;
      stopVoiceRecording();
      renderAll();
    });
  });
  
  // Voice button
  document.getElementById('voiceBtn').addEventListener('click', () => {
    if (voiceIsRecording) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  });
  
  if (showResult) {
    const r = sess.result;
    const passed = r.pct >= 70;
    const partial = r.pct >= 40 && r.pct < 70;
    const fillColor = passed ? 'var(--leaf)' : partial ? 'var(--sun)' : 'var(--rose)';
    document.getElementById('voiceResult').innerHTML = `
      <div class="quiz-feedback show">
        <div class="qf-status ${passed ? 'correct' : (partial ? 'review' : 'wrong')}">
          ${passed ? '✓ 口述精準' : partial ? '△ 部分命中' : '✗ 需再記'}
        </div>
        <div class="fill-score-bar">
          <span class="label">命中率</span>
          <div class="bar-track"><div class="bar-fill" style="width:${r.pct}%;background:${fillColor}"></div></div>
          <span class="pct" style="color:${fillColor}">${r.pct}%</span>
        </div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:9.5px;letter-spacing:1.2px;color:var(--ink-soft);text-transform:uppercase;margin-top:14px;margin-bottom:6px">關鍵字 (${r.hits.length}/${keywords.length})</div>
        <div class="fill-keyword-list">
          ${keywords.map(k => `<span class="fill-keyword ${r.hits.includes(k) ? 'hit' : 'miss'}">${k}</span>`).join('')}
        </div>
        <div class="fill-target-box" id="voiceFullAnswer" style="display:none">
          <span class="fill-target-label">完整原文</span>${escapeHtml(item[field.key])}
        </div>
      </div>
    `;
    document.getElementById('voiceNextBtn').addEventListener('click', () => {
      stopVoiceRecording();
      sess.index++;
      sess.transcript = '';
      sess.result = null;
      renderAll();
    });
    document.getElementById('voiceShowAnswer').addEventListener('click', () => {
      document.getElementById('voiceFullAnswer').style.display = 'block';
    });
    document.getElementById('voiceRetry').addEventListener('click', () => {
      sess.transcript = '';
      sess.result = null;
      renderAll();
    });
  } else {
    const checkBtn = document.getElementById('voiceCheckBtn');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        stopVoiceRecording();
        sess.result = scoreAnswer(sess.transcript, keywords);
        const passed = sess.result.pct >= 70;
        recordResult(item, passed, 'voice-' + field.key);
        renderAll();
      });
    }
    document.getElementById('voiceSkipBtn').addEventListener('click', () => {
      stopVoiceRecording();
      sess.result = scoreAnswer('', keywords);
      recordResult(item, false, 'voice-' + field.key);
      renderAll();
    });
  }
}

function startVoiceRecording() {
  if (!VOICE_AVAILABLE) return;
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  voiceRecognition = new Rec();
  voiceRecognition.lang = 'zh-TW';
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = true;
  
  let finalText = voiceSession.transcript || '';
  
  voiceRecognition.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) {
        finalText += e.results[i][0].transcript;
      } else {
        interim += e.results[i][0].transcript;
      }
    }
    voiceSession.transcript = finalText + interim;
    const tEl = document.getElementById('voiceTranscript');
    if (tEl) {
      tEl.textContent = voiceSession.transcript;
      tEl.classList.toggle('empty', !voiceSession.transcript);
    }
    const checkBtn = document.getElementById('voiceCheckBtn');
    if (checkBtn) checkBtn.disabled = !voiceSession.transcript;
  };
  voiceRecognition.onend = () => {
    voiceIsRecording = false;
    const btn = document.getElementById('voiceBtn');
    if (btn) {
      btn.classList.remove('recording');
      const lbl = document.getElementById('voiceBtnLabel');
      if (lbl) lbl.textContent = '按一下開始口述';
    }
  };
  voiceRecognition.onerror = e => {
    console.error('Voice error:', e);
    voiceIsRecording = false;
    const btn = document.getElementById('voiceBtn');
    if (btn) btn.classList.remove('recording');
  };
  try {
    voiceRecognition.start();
    voiceIsRecording = true;
    const btn = document.getElementById('voiceBtn');
    if (btn) btn.classList.add('recording');
    const lbl = document.getElementById('voiceBtnLabel');
    if (lbl) lbl.textContent = '錄音中...點此停止';
  } catch (e) {
    console.error('start error:', e);
  }
}
function stopVoiceRecording() {
  if (voiceRecognition) {
    try { voiceRecognition.stop(); } catch (e) {}
    voiceRecognition = null;
  }
  voiceIsRecording = false;
}

// ===== Order test (排序考試) =====
let orderTestSession = null;

function renderOrderTest(container) {
  if (ORDERING.length === 0) {
    container.innerHTML = `<div class="empty"><div class="empty-title">無排序資料</div></div>`;
    return;
  }
  
  if (!orderTestSession) {
    // Intro: pick a section
    const wrap = document.createElement('div');
    wrap.className = 'quiz-stage';
    wrap.innerHTML = `
      <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:28px;color:var(--tangerine-deep);font-weight:600;margin-bottom:4px;text-align:center">Order Test</h2>
      <div style="font-family:'Noto Serif TC',serif;font-size:15px;font-weight:700;letter-spacing:3px;margin-bottom:14px;text-align:center">動 作 排 序 考 試</div>
      <p style="font-size:13px;color:var(--ink-soft);line-height:1.7;text-align:center;max-width:520px;margin:0 auto 18px">
        選擇一個區段練習動作排序。動作會打亂順序,你透過上下箭頭重新排列為正確順序。
      </p>
      <div style="font-family:'JetBrains Mono',monospace;font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--ink-soft);margin-bottom:8px">選擇區段</div>
      <div style="display:flex;flex-direction:column;gap:6px" id="ordertestSections"></div>
      <div style="margin-top:14px;text-align:center">
        <button class="btn primary-cta" id="ordertestAll">混合全部 (${ORDERING.reduce((sum, s) => sum + s.items.length, 0)} 個動作)</button>
      </div>
    `;
    container.appendChild(wrap);
    
    const sectionsBox = document.getElementById('ordertestSections');
    ORDERING.forEach((sec, idx) => {
      const btn = document.createElement('button');
      btn.className = 'chip';
      btn.style.cssText = 'text-align:left;padding:10px 14px;font-size:13px;border-radius:4px;display:flex;justify-content:space-between;align-items:center';
      btn.innerHTML = `<span><strong>${String(idx+1).padStart(2,'0')}.</strong> ${sec.section}</span><span style="font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--ink-soft)">${sec.items.length} 個動作</span>`;
      btn.addEventListener('click', () => startOrderTest(idx));
      sectionsBox.appendChild(btn);
    });
    document.getElementById('ordertestAll').addEventListener('click', () => startOrderTest(-1));
    return;
  }
  
  if (orderTestSession.finished) {
    renderOrderTestResult(container);
    return;
  }
  renderOrderTestPlay(container);
}

function startOrderTest(sectionIdx) {
  let correctOrder;
  let title;
  if (sectionIdx === -1) {
    correctOrder = [];
    ORDERING.forEach(sec => { correctOrder = correctOrder.concat(sec.items); });
    title = '完整流程 (全部區段)';
  } else {
    correctOrder = ORDERING[sectionIdx].items.slice();
    title = ORDERING[sectionIdx].section;
  }
  // Shuffle for the question
  const shuffled = shuffle(correctOrder.map((it, idx) => ({ ...it, origIdx: idx })));
  orderTestSession = {
    title,
    correctOrder,
    currentOrder: shuffled,
    selectedIdx: null,
    finished: false
  };
}

function renderOrderTestPlay(container) {
  const sess = orderTestSession;
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  
  stage.innerHTML = `
    <div class="quiz-progress">
      <span>排序考試</span>
      <span style="color:var(--ink)">${sess.title}</span>
    </div>
    <div style="font-size:13px;color:var(--ink-soft);text-align:center;margin-bottom:14px;line-height:1.6">
      使用 <strong>▲▼</strong> 按鈕將動作移到正確順序,完成後按交卷
    </div>
    <div class="ordertest-list" id="orderList"></div>
    <div class="btn-row">
      <button class="btn primary-cta" id="orderSubmit">交卷</button>
      <button class="btn secondary" id="orderCancel">取消</button>
    </div>
  `;
  container.appendChild(stage);
  
  const list = document.getElementById('orderList');
  renderOrderList(list);
  
  document.getElementById('orderSubmit').addEventListener('click', () => {
    sess.finished = true;
    renderAll();
  });
  document.getElementById('orderCancel').addEventListener('click', () => {
    if (confirm('取消後進度會遺失,確定?')) {
      orderTestSession = null;
      renderAll();
    }
  });
}

function renderOrderList(list) {
  const sess = orderTestSession;
  list.innerHTML = '';
  sess.currentOrder.forEach((item, idx) => {
    const color = APPARATUS_COLORS[item.apparatus] || 'var(--sun)';
    const row = document.createElement('div');
    row.className = 'ordertest-item';
    row.style.borderLeft = `4px solid ${color}`;
    row.innerHTML = `
      <div class="ot-idx">${idx + 1}.</div>
      <div class="ot-name">${escapeHtml(item.name)}<span class="ot-meta">${item.apparatus} · ${item.level || ''} · ${item.reps || ''}</span></div>
      <button class="ot-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>▲</button>
      <button class="ot-down" data-idx="${idx}" ${idx === sess.currentOrder.length - 1 ? 'disabled' : ''}>▼</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('.ot-up').forEach(b => {
    b.addEventListener('click', () => {
      const i = parseInt(b.dataset.idx);
      if (i > 0) {
        [sess.currentOrder[i], sess.currentOrder[i-1]] = [sess.currentOrder[i-1], sess.currentOrder[i]];
        renderOrderList(list);
      }
    });
  });
  list.querySelectorAll('.ot-down').forEach(b => {
    b.addEventListener('click', () => {
      const i = parseInt(b.dataset.idx);
      if (i < sess.currentOrder.length - 1) {
        [sess.currentOrder[i], sess.currentOrder[i+1]] = [sess.currentOrder[i+1], sess.currentOrder[i]];
        renderOrderList(list);
      }
    });
  });
}

function renderOrderTestResult(container) {
  const sess = orderTestSession;
  let correct = 0;
  sess.currentOrder.forEach((item, idx) => {
    if (item.origIdx === idx) correct++;
  });
  const total = sess.currentOrder.length;
  const pct = Math.round((correct / total) * 100);
  
  const stage = document.createElement('div');
  stage.className = 'quiz-stage';
  stage.innerHTML = `
    <div style="text-align:center;margin-bottom:20px">
      <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:34px;color:${pct === 100 ? 'var(--leaf-deep)' : pct >= 70 ? 'var(--sun-deep)' : 'var(--rose)'};font-weight:600;margin-bottom:6px">${pct}% 正確</h2>
      <div style="font-size:14px;color:var(--ink-soft);letter-spacing:2px">${sess.title} · ${correct}/${total} 個位置正確</div>
    </div>
    <div class="ordertest-list" id="orderResultList"></div>
    <div class="btn-row" style="justify-content:center">
      <button class="btn primary-cta" id="orderRetry">再試一次</button>
      <button class="btn secondary" id="orderBackIntro">回選擇</button>
    </div>
  `;
  container.appendChild(stage);
  
  const list = document.getElementById('orderResultList');
  sess.currentOrder.forEach((item, idx) => {
    const color = APPARATUS_COLORS[item.apparatus] || 'var(--sun)';
    const isCorrect = item.origIdx === idx;
    const correctItem = sess.correctOrder[idx];
    const row = document.createElement('div');
    row.className = 'ordertest-item ' + (isCorrect ? 'correct' : 'incorrect');
    row.style.borderLeft = `4px solid ${color}`;
    row.style.cursor = 'default';
    row.innerHTML = `
      <div class="ot-idx" style="color:${isCorrect ? 'var(--leaf-deep)' : 'var(--rose)'};font-weight:700">${idx + 1}.</div>
      <div class="ot-name">${escapeHtml(item.name)}<span class="ot-meta">${item.apparatus} · ${item.level || ''}</span>${!isCorrect ? `<div style="margin-top:4px;font-size:11px;color:var(--leaf-deep)">正確位置應為: ${escapeHtml(correctItem.name)}</div>` : ''}</div>
      <div style="text-align:center;font-size:18px;color:${isCorrect ? 'var(--leaf-deep)' : 'var(--rose)'};font-weight:700;grid-column:span 2">${isCorrect ? '✓' : '✗'}</div>
    `;
    list.appendChild(row);
  });
  
  document.getElementById('orderRetry').addEventListener('click', () => {
    // Re-shuffle same section
    const shuffled = shuffle(sess.correctOrder.map((it, idx) => ({ ...it, origIdx: idx })));
    sess.currentOrder = shuffled;
    sess.finished = false;
    renderAll();
  });
  document.getElementById('orderBackIntro').addEventListener('click', () => {
    orderTestSession = null;
    renderAll();
  });
}

// ===== Wrong bank =====
function renderWrongBank(container) {
  const ids = Object.keys(wrongBank);
  if (ids.length === 0) {
    container.innerHTML = `
      <div class="empty">
        <div class="empty-title">尚無錯題</div>
        <div style="margin-top:10px;line-height:1.8">
          完成「選擇複習」、「模擬考」、「填空背誦」、「口述練習」時,答錯的動作會自動加入這裡<br>
          <span style="color:var(--ink-soft);font-size:13px">每題下方可選擇「已掌握,移出」</span>
        </div>
      </div>
    `;
    return;
  }
  
  const entries = ids.map(id => {
    const item = MOVEMENTS.find(m => m.id === id);
    return item ? { item, bank: wrongBank[id] } : null;
  }).filter(x => x);
  entries.sort((a, b) => new Date(b.bank.lastWrongAt || 0) - new Date(a.bank.lastWrongAt || 0));
  
  const intro = document.createElement('div');
  intro.style.cssText = 'background:var(--paper);border:1.5px solid var(--ink);padding:18px;border-radius:4px;box-shadow:3px 3px 0 var(--shadow-strong);margin-bottom:14px;text-align:left';
  intro.innerHTML = `
    <h2 style="font-family:'Fraunces',serif;font-style:italic;font-size:24px;color:var(--tangerine-deep);font-weight:600;margin-bottom:4px">Wrong Bank</h2>
    <div style="font-family:'Noto Serif TC',serif;font-size:14px;font-weight:700;letter-spacing:3px;margin-bottom:10px">錯 題 複 習 區</div>
    <p style="font-size:13px;color:var(--ink-soft);line-height:1.7;margin-bottom:12px">
      累計 <strong style="color:var(--rose);font-size:16px">${entries.length}</strong> 個動作曾答錯;按上次答錯時間排序。
    </p>
    <div class="btn-row" style="margin:0">
      <button class="btn primary-cta" id="wrongPracticeAll">集中複習錯題 →</button>
      <button class="btn secondary" id="wrongClearAll">清空整個錯題區</button>
    </div>
  `;
  container.appendChild(intro);
  
  const listEl = document.createElement('div');
  listEl.className = 'wrong-list';
  entries.forEach(({ item, bank }) => {
    const dt = new Date(bank.lastWrongAt);
    const dtStr = `${dt.getMonth()+1}/${dt.getDate()} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
    const s = stats.byItem[item.id];
    const acc = s ? Math.round((s.correct / Math.max(s.correct + s.wrong, 1)) * 100) : 0;
    
    const row = document.createElement('div');
    row.className = 'wrong-item';
    row.innerHTML = `
      <div class="wrong-item-head">
        <div>
          <div class="wi-name">${item.name_zh}</div>
          ${item.name_en ? `<div class="wi-name-en">${item.name_en}</div>` : ''}
        </div>
        <div class="wi-meta">${item.apparatus} · ${item.level || ''}</div>
      </div>
      <div class="wi-stats">
        上次錯於 ${dtStr} · 累錯 ${bank.count} 次 · 整體 ${s ? s.correct + '/' + (s.correct + s.wrong) : '0/0'} (${acc}%)
      </div>
      <div class="wi-actions">
        <button class="chip-action wb-practice" data-id="${item.id}">練習此題 →</button>
        <button class="chip-action wb-mastered" data-id="${item.id}" style="color:var(--leaf-deep);text-decoration-color:var(--leaf-deep)">已掌握,移出</button>
      </div>
    `;
    listEl.appendChild(row);
  });
  container.appendChild(listEl);
  
  document.getElementById('wrongPracticeAll').addEventListener('click', () => {
    const wrongItems = entries.map(e => e.item);
    if (wrongItems.length < 4) {
      alert('錯題不足 4 個,無法生成選擇題(誘餌不夠)。建議先到「選擇複習」或「模擬考」累積更多錯題。');
      return;
    }
    state.mode = 'practice';
    saveState();
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === state.mode));
    startPractice(wrongItems);
    practiceSession.itemsSig = '__wrongbank__';
    renderAll();
  });
  document.getElementById('wrongClearAll').addEventListener('click', () => {
    if (confirm(`確定清空全部 ${entries.length} 個錯題?此動作不可復原。`)) {
      wrongBank = {};
      saveWrongBank();
      renderAll();
    }
  });
  container.querySelectorAll('.wb-mastered').forEach(b => {
    b.addEventListener('click', () => {
      removeFromWrongBank(b.dataset.id);
      renderAll();
    });
  });
  container.querySelectorAll('.wb-practice').forEach(b => {
    b.addEventListener('click', () => {
      const item = MOVEMENTS.find(m => m.id === b.dataset.id);
      if (!item) return;
      state.mode = 'practice';
      saveState();
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === state.mode));
      const allFiltered = filteredMovements();
      const pool = allFiltered.length >= 4 ? allFiltered : MOVEMENTS;
      startPractice(pool);
      // Force current question to feature this item
      const others = pool.filter(x => x.id !== item.id);
      const distractors = shuffle(others).slice(0, 3);
      // Use a random qtype from practice config
      const qtype = state.practiceConfig.qtypes[Math.floor(Math.random() * state.practiceConfig.qtypes.length)];
      practiceSession.currentQ = buildQuestion(item, qtype, pool);
      renderAll();
    });
  });
}

// ===== Stats =====
function renderStats(container) {
  const totalAttempts = stats.total.correct + stats.total.wrong;
  const acc = totalAttempts > 0 ? Math.round((stats.total.correct / totalAttempts) * 100) : 0;
  const studied = Object.keys(stats.byItem).length;
  
  const weak = [];
  Object.entries(stats.byItem).forEach(([id, s]) => {
    const item = MOVEMENTS.find(m => m.id === id);
    if (!item) return;
    const total = s.correct + s.wrong;
    if (total >= 2 && (s.correct / total) < 0.5) {
      weak.push({ item, ...s, total, acc: s.correct / total });
    }
  });
  weak.sort((a, b) => a.acc - b.acc);
  
  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-box">
        <div class="stat-label">總答題次數</div>
        <div class="stat-value">${totalAttempts}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">總準確率</div>
        <div class="stat-value">${acc}<span style="font-size:18px">%</span></div>
      </div>
      <div class="stat-box">
        <div class="stat-label">已練動作</div>
        <div class="stat-value">${studied}<span style="font-size:18px">/${MOVEMENTS.length}</span></div>
      </div>
      <div class="stat-box">
        <div class="stat-label">需加強</div>
        <div class="stat-value" style="color:var(--rose)">${weak.length}</div>
      </div>
    </div>
    ${weak.length > 0 ? `
      <div style="background:var(--paper);border:1.5px solid var(--ink);padding:18px;border-radius:4px;box-shadow:3px 3px 0 var(--shadow-strong)">
        <h3 style="font-family:'Fraunces',serif;font-style:italic;font-size:20px;color:var(--tangerine-deep);font-weight:600;margin-bottom:12px">需加強的動作</h3>
        ${weak.slice(0, 20).map(w => `
          <div style="display:grid;grid-template-columns:1fr 60px 60px;gap:12px;padding:10px 0;border-bottom:1px dashed var(--rule-soft);font-size:13px;align-items:center">
            <div>
              <strong>${w.item.name_zh}</strong>
              <div style="color:var(--ink-soft);font-size:11px;font-family:'JetBrains Mono',monospace;margin-top:2px">${w.item.apparatus} · ${w.item.level || ''}</div>
            </div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--ink-soft);text-align:right">${w.correct}/${w.total}</div>
            <div style="font-family:'Fraunces',serif;font-size:20px;font-weight:600;color:var(--rose);text-align:right">${Math.round(w.acc * 100)}%</div>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
}

// ===== Boot =====
(async function boot() {
  const content = document.getElementById('content');
  content.innerHTML = '<div class="empty"><div class="empty-title">Loading…</div><div>正在載入術科資料</div></div>';
  
  const ok = await loadData();
  if (!ok || MOVEMENTS.length === 0) {
    content.innerHTML = `
      <div class="empty">
        <div class="empty-title">無法載入資料</div>
        <div style="margin-top: 12px; line-height: 1.8">
          找不到 <code>data.json</code><br>
          <span style="color: var(--ink-soft); font-size: 13px">
            若是用 file:// 直接開啟,瀏覽器會擋 fetch 請求;<br>
            請改用本機 server 或部署到 GitHub Pages
          </span>
        </div>
      </div>
    `;
    return;
  }
  
  // Migration / validation
  if (!state.selectedApparatus || state.selectedApparatus.length === 0) {
    state.selectedApparatus = APPARATUS_LIST.slice();
  }
  if (!state.selectedLevels || state.selectedLevels.length === 0) {
    state.selectedLevels = LEVEL_LIST.slice();
  }
  saveState();
  
  document.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === state.mode));
  bindFilterActions();
  bindModeTabs();
  renderApparatusChips();
  renderLevelChips();
  renderAll();
})();
