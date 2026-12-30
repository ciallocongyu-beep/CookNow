const $ = (s) => document.querySelector(s);
const app = $('#app');
const { dict, dishes, videos } = DATA;
const database = new Map(dishes.map((r) => [r.id, r]));
const groups = Object.fromEntries(Object.entries(dict.groups).map(([k, v]) => [k, v.split(' ')]));
const ingredients = Object.values(groups).flat();
const pantryArt = dict.pantryArt.split(' '),
  newArt = dict.newArt.split(' '),
  moreArt = dict.moreArt.split(' '),
  baseArt = dict.art.split(' '),
  extraArt = dict.extra.split(' ');
const safetyURL =
  'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures';
const categories = [
  '全部',
  '本次上新',
  '有视频',
  '蛋蔬',
  '荤菜',
  '豆腐',
  '水产',
  '主食',
  '汤羹',
  '早餐',
  '甜品饮品',
];
const timeText = (r) =>
  r.minutes
    ? r.timeLabel && r.timeLabel.includes('～')
      ? r.timeLabel
      : '约 ' + r.minutes + ' 分钟'
    : r.timeLabel || '看步骤';
const amount = (i) => i.quantity;

function citation(r, small = false) {
  return btn(
    `${ico('BookOpen', small ? 16 : 20)}<span><strong>${small ? '参考资料' : '文字做法参考'}</strong><small>${esc(r.source.site)} · ${esc(r.source.title)}</small></span>${ico('ChevronRight', 18)}`,
    () => openSheet('citation'),
    'citation' + (small ? ' quiet' : ''),
    '查看文字参考资料',
  );
}
function precautions(r) {
  const includes = (names) => r.ingredients.some((x) => names.includes(x.name));
  const lines = [];
  if (includes(['鸡腿', '鸡胸肉', '整鸡', '鸡翅', '鸭肉']))
    lines.push('禽肉请测最厚处，中心达到 74℃。');
  if (includes(['猪肉末'])) lines.push('碎肉中心至少达到 71℃。');
  if (includes(['鸡蛋'])) lines.push('蛋类菜肴要彻底加热，中心达到 71℃。');
  if (includes(['米饭'])) lines.push('若用冷藏的剩饭，复热至中心 74℃。');
  if (includes(['鲈鱼', '鳊鱼', '鲫鱼', '鲤鱼', '三文鱼', '巴沙鱼']))
    lines.push('鱼肉最厚处应达到 63℃。');
  if (includes(['鲜虾', '虾仁'])) lines.push('虾肉应熟至整体不透明。');
  return lines.join('');
}
function refPanel(r) {
  const s = r.source,
    gh = s.site === 'HowToCook';
  const timers = r.steps.filter((st) => st.seconds);
  const specific = r.ingredients.filter((i) => /未注明|适量|少许/.test(i.quantity));
  const note = precautions(r);
  return [
    '文字做法参考',
    `<article class="reference">
      <div class="reference-head">${plate(r)}<div><span>${esc(s.site)}</span><h3>${esc(s.title)}</h3><small>${esc(s.author)}</small></div></div>
      <h4>${s.note ? '配方说明' : '这道菜的做法'}</h4><p>${esc(s.note || r.intro)}</p>
      <p>${gh ? '用量、步骤参考「计算」与「操作」两节。原始版本 ' + s.revision.slice(0, 9) + '，打开链接可对照固定版本。' : '用料与步骤根据「食材明细」和「做法步骤」独立整理。原配方见作者发布的第 ' + s.url.match(/recipe-(\d+)/)[1] + ' 号菜谱。'}</p>
      ${specific.length ? `<p class="measure"><b>没有精确用量的食材</b><br>${specific.map((i) => esc(i.name)).join('、')}。原文写「适量」「少许」的照原意保留，只提到食材却没写用量的标为「未注明」。</p>` : ''}
      ${timers.length ? `<h4>可计时的步骤</h4>${timers.map((t) => `<div class="sourceTimer">${esc(t.title)}<b>${formatTime(t.seconds)}</b></div>`).join('')}` : ''}
      <p class="tip">${r.minutes ? '时长参考原文，实际用时会受火力和备料影响。' : '未给出可靠总时长，限时筛选会跳过这道菜。'}口味和难度为编者分类。原文可选配料和视频做法可能与本页不同。</p>
      ${note ? `<h4>另附熟度提醒</h4><p>${esc(note)}</p><a class="referenceSafety" href="${safetyURL}" ${webTarget} rel="noopener noreferrer">FoodSafety.gov 食品温度表 ${ico('ArrowUpRight', 14)}</a>` : ''}
      <div class="copyurl">${esc(decodeURIComponent(s.url))}</div>
    </article>`,
    btn(ico('Copy', 17) + '复制链接', () => copyLink(s.url), 'outline') +
      `<a href="${esc(s.url)}" class="primary read-original" ${webTarget} rel="noopener noreferrer">打开原文 ${ico('ArrowUpRight', 18)}</a>`,
  ];
}

const { levels } = Rules;
const prefsBase = Rules.defaults();
const android =
  location.hostname === 'appassets.androidplatform.net' &&
  navigator.userAgent.includes('CookNowAndroid/');
const webTarget = android ? '' : 'target="_blank"';
const KEY = 'yousha.kitchen.v1';
const empty = {
  favorites: [],
  history: [],
  hidden: [],
  badVideos: [],
  recent: [],
  selected: [],
  must: [],
  prefs: prefsBase,
  keep: false,
  motion: true,
  sounds: true,
  timerSound: true,
  large: false,
  dark: false,
  active: null,
};
let disk;
try {
  disk = JSON.parse(localStorage.getItem(KEY) || '{}');
} catch {}
// Old or missing IDs should never prevent opening an updated local library.
let db = { ...empty, ...disk };
for (const k of Object.keys(empty)) {
  if (Array.isArray(empty[k]) && !Array.isArray(db[k])) db[k] = [];
}
if (db.active && !database.has(db.active.id)) db.active = null;
// The 0.1 recipes have been re-sourced. An old index may now describe
// another action; retain the dish but never resume an obsolete countdown.
if (db.active && db.active.revision !== database.get(db.active.id).revision) {
  db.active = {
    id: db.active.id,
    index: 0,
    timer: null,
    revision: database.get(db.active.id).revision,
    revised: true,
  };
}
let prefs = { ...Rules.defaults(), ...db.prefs };
prefs.level = Rules.normalizeLevel(prefs.level);
if (!db.keep) {
  prefs.avoid = [];
  prefs.allergy = [];
}
for (const k of ['selected', 'must', 'recent'])
  db[k] = db[k].filter((x) => ingredients.includes(x));
for (const k of ['favorites', 'hidden']) db[k] = db[k].filter((id) => database.has(id));
let page = 'home',
  modal = '',
  drawer = '',
  draft,
  chosen,
  selectedGroup = '蔬菜',
  mode = 'ready',
  seen = [],
  pool = [],
  step = 0,
  locked = false,
  view = 'ready';
let events = [],
  msgTimeout,
  search = '',
  pickerSearch = '',
  ambigs = [],
  unknown = [];
let wake = null,
  forceLight = true;
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const ico = (name, size = 21) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" width="${size}" height="${size}" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const action = (fn) => `data-act="${events.push(fn) - 1}"`;
const btn = (html, fn, cls = '', label = '') =>
  `<button type="button" class="${cls}" ${action(fn)} ${label ? `aria-label="${esc(label)}"` : ''}>${html}</button>`;
const chip = (name, on, fn) => btn(esc(name), fn, 'choice' + (on ? ' chosen' : ''));
const toggle = (a, x) => (a.includes(x) ? a.filter((i) => i !== x) : [...a, x]);
function say(msg, ms = 2450) {
  const t = $('#toast');
  clearTimeout(msgTimeout);
  t.textContent = msg;
  t.className = 'show';
  msgTimeout = setTimeout(() => {
    t.className = '';
  }, ms);
}
function save() {
  db.prefs = { ...prefs, avoid: db.keep ? prefs.avoid : [], allergy: db.keep ? prefs.allergy : [] };
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    say('本次修改仅在当前页面有效，请允许本地存储。');
  }
}
function spr(sheet, n, col, cls = '', cx, cy, scale = col) {
  const x = cx ?? (((n % col) + 0.5) * 100) / col,
    y = cy ?? ((Math.floor(n / col) + 0.5) * 100) / col;
  return `<span class="art atlas-${sheet} ${cls}" aria-hidden="true" style="--col:${scale};--x:${(x * scale - 50) / (scale - 1)}%;--y:${(y * scale - 50) / (scale - 1)}%"></span>`;
}
const pot = (cls = '') => spr('kitchen', 0, 4, 'mascot ' + cls);
function food(name, cls = '') {
  const at = pantryArt.indexOf(name);
  if (at >= 0) {
    const cell = at % 25;
    // Preserve narrow gutters between asymmetric ingredients on the two sheets.
    const centers = {
      20: 10.35,
      21: 29.8,
      22: 49.1,
      23: 69,
      24: 89.4,
      35: 9.75,
      36: 30.2,
      37: 50,
      38: 69.7,
      39: 90.3,
    };
    const scales = { 21: 5.27, 22: 5.12, 23: 5.25, 24: 4.84, 36: 4.82, 37: 5.47, 38: 5, 39: 5.1 };
    const x = centers[at] ?? [10, 30, 49.7, 69.7, 89.8][cell % 5];
    return spr(
      at < 25 ? 'food-e' : 'food-f',
      cell,
      5,
      cls,
      x,
      [10.3, 30.35, 50.1, 70, 89.9][Math.floor(cell / 5)],
      scales[at] ?? 5.04,
    );
  }
  const fresh = newArt.indexOf(name);
  if (fresh >= 0)
    return spr(
      'food-d',
      fresh,
      3,
      cls,
      [18.1, 50.1, 82.1, 17.1, 49.1, 81.9, 16.5, 48.15, 82][fresh],
      [18.9, 50.5, 82.4][Math.floor(fresh / 3)],
      3.11,
    );
  const extra = moreArt.indexOf(name);
  if (extra >= 0) {
    const idx = extra % 36;
    return spr(
      ['food-a', 'food-b', 'food-c'][Math.floor(extra / 36)],
      idx,
      6,
      cls,
      [9.1, 25.45, 41.6, 58.1, 74.4, 90.65][idx % 6],
      [10.8, 27.5, 43.8, 59.8, 75.35, 91.4][Math.floor(idx / 6)],
    );
  }
  const n = baseArt.indexOf(name);
  if (n < 0)
    return extraArt.includes(name) ? spr('kitchen', extraArt.indexOf(name), 4, cls) : ico('Leaf');
  const cx = [9.2, 25.5, 41.65, 58.25, 74.1, 90.2][n % 6],
    cy = [10.35, 27.4, 44, 60.6, 76.4, 91.6][Math.floor(n / 6)];
  return spr('food', n, 6, cls, cx, cy);
}
function plate(r, cls = '') {
  if (r.art === 1) return spr('kitchen', 15, 4, cls);
  if (r.art > 54) {
    const index = r.art - 55,
      cell = index % 25;
    if (r.art >= 155)
      return spr(
        r.art < 180 ? 'plates-h' : 'plates-i',
        cell,
        5,
        cls,
        [10.22, 30, 49.65, 69.38, 89.37][cell % 5],
        [13.02, 32.21, 51.32, 70.47, 89.64][Math.floor(cell / 5)],
        5.08,
      );
    // The 0.4 sheet has narrower gutters and a lower top row.
    if (r.art >= 130)
      return spr(
        'plates-g',
        cell,
        5,
        cls,
        [10.34, 30.04, 49.65, 69.45, 89.38][cell % 5],
        [13.06, 32.17, 51.5, 70.78, 90.25][Math.floor(cell / 5)],
        5.08,
      );
    return spr(
      ['plates-d', 'plates-e', 'plates-f'][Math.floor(index / 25)],
      cell,
      5,
      cls,
      [10.5, 30.25, 50, 69.7, 89.3][cell % 5],
      [11.8, 31.45, 51, 70.45, 90][Math.floor(cell / 5)],
    );
  }
  if (r.art > 50) return spr('plates-c', r.art - 51, 2, cls);
  const n = (r.art - 1) % 25;
  return spr(
    r.art > 25 ? 'plates-b' : 'plates-a',
    n,
    5,
    cls,
    [10.5, 30.25, 50, 69.7, 89.3][n % 5],
    [11.8, 31.45, 51, 70.45, 90][Math.floor(n / 5)],
  );
}
function stepArt(r, i, cls = '') {
  if (i === r.steps.length - 1) return plate(r, cls);
  if (r.art === 1) return spr('kitchen', i + 1, 4, cls);
  return food(r.steps[i].uses.find((n) => !groups.调味.includes(n)) || r.steps[i].uses[0], cls);
}
function stats() {
  return Rules.match(dishes, { ...db, prefs });
}
function change() {
  seen = [];
  pool = [];
  save();
  render();
}
function go(next) {
  modal = drawer = '';
  page = next;
  clearTimeout(msgTimeout);
  $('#toast').className = '';
  render(true);
}
function openSheet(id) {
  modal = id;
  drawer = '';
  pickerSearch = '';
  render(false, true);
}
function closeSheet() {
  if (drawer) drawer = '';
  else modal = '';
  pickerSearch = '';
  render(false, true);
}
function setFood(x, add = true) {
  if (!add) db.selected = db.selected.filter((n) => n !== x);
  else {
    if (!db.selected.includes(x)) db.selected.push(x);
    db.recent = [x, ...db.recent.filter((n) => n !== x)].slice(0, 10);
  }
  db.must = db.must.filter((n) => db.selected.includes(n));
}
function updateFood(x) {
  setFood(x, !db.selected.includes(x));
  change();
}
function clearSelection() {
  db.selected = [];
  db.must = [];
  search = '';
  unknown = [];
  ambigs = [];
  change();
}
function submitFood() {
  const value = ($('#input')?.value || search).trim();
  if (!value) {
    unknown = [];
    openSheet('catalog');
    return;
  }
  if (/忌|过敏|不要|不放|不吃|不加|不能|没有|别放|除外|不要放|无葱|避开|免辣|去掉/.test(value)) {
    search = '';
    openPrefs();
    say('请在这里确认要避开的食材，本次输入未加入。', 3200);
    return;
  }
  const info = Rules.parse(value, dict);
  for (const n of info.choices) setFood(n);
  unknown = info.unknown;
  ambigs = info.ambiguous;
  search = unknown.join(' ');
  change();
  if (unknown.length) say('未识别的食材已保留，请改名或从「全部」里选择。', 3000);
}
function showSuggestions() {
  const node = $('#suggestions');
  if (!node) return;
  const q = search
    .trim()
    .split(/[\s，、,；]+/)
    .pop();
  let opts = q
    ? ingredients
        .filter(
          (s) =>
            s.includes(q) ||
            Object.keys(dict.aliases).some((key) => dict.aliases[key] === s && key.includes(q)),
        )
        .slice(0, 6)
    : [];
  node.innerHTML = opts
    .map((x) => `<button class="suggest" data-add="${esc(x)}">${food(x)}${esc(x)}</button>`)
    .join('');
  node.hidden = !opts.length;
}
function chooseSuggestion(name) {
  const parts = search.trim().split(/[\s，、,；]+/);
  parts.pop();
  parts.push(name);
  search = parts.join(' ');
  $('#input').value = search;
  submitFood();
}
function openPrefs() {
  draft = { ...prefs, keep: db.keep };
  openSheet('prefs');
}
function openTool() {
  draft = { ...prefs, keep: db.keep };
  openSheet('tools');
}
function screenHeader(title, right = '', backfn = back) {
  return `<header class="top">${btn(ico('ChevronLeft', 27), backfn, 'round', '返回')}<strong>${title}</strong><div class="top-right">${right}</div></header>`;
}
const logosvg = `<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><g fill="currentColor" transform="rotate(-16 20 20)"><path d="M6 17h28v12q0 7-7 7H13q-7 0-7-7zM2 17h3v6H3q-2 0-2-3zM35 17h3q2 0 1 5l-4 1z"/><path d="M6 13q1-7 14-7t14 7z"/><rect x="16" y="2" width="9" height="4" rx="2"/></g></svg>`;
function nav() {
  return `<nav class="tabs">${[
    ['home', 'House', '首页'],
    ['favorites', 'Heart', '收藏'],
    ['history', 'History', '做过'],
  ]
    .map(([k, icon, t]) =>
      btn(
        ico(icon, 24) + t,
        () => {
          if (page === k) {
            scrollTo(0, 0);
          } else go(k);
        },
        page === k ? 'current' : '',
      ),
    )
    .join('')}</nav>`;
}
function tile(n, on, fn) {
  return btn(
    food(n) + `<span>${n}</span>` + (on ? `<i class="tick">${ico('Check', 13)}</i>` : ''),
    fn,
    'tile' + (on ? ' checked' : ''),
  );
}
function selectedTags() {
  if (!db.selected.length) return '';
  return `<div class="line selected-title"><h3>已选食材 <b>${db.selected.length}</b></h3><small class="mutetip">${db.must.length ? '已固定 ' + db.must.length + ' 种' : '点名称设为必用'}</small>${btn('清空', clearSelection, 'muted')}</div>
  <div class="tags">${db.selected
    .map((s) => {
      const must = db.must.includes(s);
      return `<div class="ingtag ${must ? 'pinned' : ''}">${btn(
        food(s) + (must ? ico('Pin', 14) : '') + s,
        () => {
          db.must = toggle(db.must, s);
          change();
          say(db.must.includes(s) ? '这道菜必须用到' + s : '已取消必用' + s);
        },
        '',
        '切换必用' + s,
      )}${btn(ico('X', 17), () => updateFood(s), 'remove', '移除' + s)}</div>`;
    })
    .join('')}</div>`;
}
function openList(kind, quick = false) {
  listQuick = quick;
  listKind = '全部';
  libraryQuery = '';
  view = kind;
  go('list');
}
const levelHints = [
  '所有难度都能抽到',
  '步骤少，切配和火候都容易掌握',
  '需要分步处理食材，留意下锅顺序',
  '讲究刀工、火候或整形，需要多道工序',
];
function setLevel(value) {
  if (prefs.level === value) return;
  prefs.level = value;
  change();
  $('.difficulty [aria-pressed="true"]')?.focus({ preventScroll: true });
}
function difficulty() {
  return `<div class="difficulty" role="group" aria-label="做菜难度">
    <strong>难度</strong><div class="level-options">${levels
      .map((level, index) => {
        const bars = index
          ? '<span class="level-bars" aria-hidden="true">' + '<i></i>'.repeat(index) + '</span>'
          : '';
        return `<button type="button" aria-pressed="${prefs.level === level}" title="${levelHints[index]}" ${action(() => setLevel(level))}>${bars}${level}</button>`;
      })
      .join('')}</div>
  </div>`;
}
function home() {
  const m = stats(),
    has = db.selected.length > 0;
  const first = [
    '番茄',
    '鸡蛋',
    '土豆',
    '青椒',
    '豆腐',
    '茄子',
    '猪肉',
    '胡萝卜',
    '西兰花',
    '鸡翅',
    '洋葱',
    '黄瓜',
    '大米',
    '米饭',
    '面条',
    '蒜',
  ];
  const shown = [...new Set([...first, ...ingredients])]
    .filter((n) => !db.selected.includes(n))
    .slice(0, 8);
  const browseCount = has ? 0 : Rules.match(dishes, { ...db, prefs }, true).rows.length;
  const other = [
    prefs.minutes ? prefs.minutes + '分钟内' : '',
    prefs.taste === '不限' ? '' : prefs.taste,
  ].filter(Boolean);
  const summary = [
    prefs.avoid.length ? '不吃' + prefs.avoid.join('、') : '',
    prefs.allergy.length ? prefs.allergy.length + '项过敏' : '',
    ...other,
  ]
    .filter(Boolean)
    .join(' · ');
  const quick = prefs.pantry.includes('食用油') && prefs.pantry.includes('盐');
  let candidate = m.conflict
    ? '必用和忌口冲突 · ' + m.conflict
    : has
      ? m.ready.length
        ? `现在能做 <b>${m.ready.length}</b> 道菜 ${ico('ChevronRight', 16)}`
        : m.near.length
          ? `有 <b>${m.near.length}</b> 道只差一两样 ${ico('ChevronRight', 16)}`
          : m.more.length
            ? `有 <b>${m.more.length}</b> 道用得上，查看缺料 ${ico('ChevronRight', 16)}`
            : '暂无匹配，看看原因'
      : prefs.level !== '不限'
        ? browseCount
          ? levelHints[levels.indexOf(prefs.level)]
          : '当前筛选无结果，点这里调整'
        : '不选食材也能随缘抽一道';
  return `<div class="main home">
    <header class="brand">${logosvg}<strong>有啥吃啥</strong>${btn(ico('Settings', 25), () => openSheet('settings'), 'round', '设置')}</header>
    <div class="welcome"><h1>家里有<span class="swash">什么？</span></h1>${pot()}</div>
    <div class="searchbox">${ico('Search', 23)}<input id="input" value="${esc(search)}" autocomplete="off" enterkeyhint="done" placeholder="输入食材，用空格隔开" aria-label="添加食材" maxlength="120">${btn(ico('Plus', 22), submitFood, 'round addButton', '添加')}<div id="suggestions" hidden></div></div>
    ${unknown.length ? `<div class="warning">没认出 ${esc(unknown.join('、'))}，请修改后添加。</div>` : ''}
    ${ambigs
      .map(
        ({ word, options }) =>
          `<div class="choices">${esc(word)}是哪种？ ${options
            .map((n) =>
              chip(n, false, () => {
                setFood(n);
                ambigs = ambigs.filter((a) => a.word !== word);
                change();
              }),
            )
            .join('')}${btn(
            ico('X', 18),
            () => {
              ambigs = ambigs.filter((a) => a.word !== word);
              render();
            },
            'round',
            '跳过',
          )}</div>`,
      )
      .join('')}
    ${difficulty()}
    ${selectedTags()}
    <div class="line common"><h3>常用食材</h3>${btn(
      '全部' + ico('ChevronRight', 18),
      () => {
        selectedGroup = '蔬菜';
        openSheet('catalog');
      },
      'muted',
    )}</div>
    <div class="grid">${shown
      .map((n) =>
        tile(n, false, () => {
          setFood(n);
          change();
        }),
      )
      .join('')}</div>
    ${has ? '' : `<div class="browse">${btn(ico('BookOpen', 20) + (prefs.level === '不限' ? '全部' : prefs.level) + ' ' + browseCount + ' 道菜' + ico('ChevronRight', 16), () => openList('all'), 'text')}${btn(ico('Clock', 19) + '15 分钟快手菜', () => openList('all', true), 'text')}</div>`}
    <section class="options">
    ${btn(ico('SlidersHorizontal') + '<b>忌口与偏好</b><small>' + esc(summary || '不限') + '</small>' + ico('ChevronRight', 19), openPrefs, 'optionrow')}
    <div class="line basics">${btn(ico(quick ? 'SquareCheck' : 'Square', 22) + '常备油、盐', () => {
      prefs.pantry = prefs.pantry.filter((x) => !['食用油', '盐'].includes(x));
      if (!quick) prefs.pantry.push('食用油', '盐');
      change();
    })}${btn((prefs.tool === '不限' ? '厨具不限' : prefs.tool) + ico('ChevronDown', 16), openTool)}</div></section>
    ${db.active && database.has(db.active.id) ? continueButton() : ''}
    <div class="home-actions">
    ${btn(candidate, () => (m.conflict ? openPrefs() : openList(has ? (m.ready.length ? 'ready' : 'near') : 'all')), 'count' + (m.conflict ? ' danger' : ''))}
    ${btn(
      ico('Dices', 26) + '今天吃什么？',
      () => {
        if (search.trim()) {
          submitFood();
          return;
        }
        if (ambigs.length) {
          say('请先确认食材种类');
          return;
        }
        if (m.conflict) {
          say('请先取消冲突的必用食材或修改忌口');
          return;
        }
        if (!has) {
          if (!browseCount) {
            openList('all');
            return;
          }
          openSheet('random');
          return;
        }
        if (!m.ready.length) {
          openList('near');
          return;
        }
        startDraw(m.ready, 'ready');
      },
      'primary wide maincta',
    )}
    </div>
  </div>${nav()}`;
}

function actionRow(text, fn, right = '', ic = '') {
  return btn(
    (ic ? ico(ic) : '') + `<b>${text}</b><small>${esc(right)}</small>` + ico('ChevronRight', 18),
    fn,
    'optionrow',
  );
}
function choices(key, values, format = (x) => x) {
  return `<div class="choices">${values
    .map((n) =>
      chip(format(n), draft[key] === n, () => {
        draft[key] = n;
        render();
      }),
    )
    .join('')}</div>`;
}
function applyDraft() {
  const { keep, ...p } = draft;
  db.keep = keep;
  prefs = p;
  modal = drawer = '';
  change();
}
function prefSheet() {
  const avoid = [...new Set(['葱', '姜', '蒜', '辣椒', '香菜', ...draft.avoid])];
  const setAvoid = (n) => {
    draft.avoid = toggle(draft.avoid, n);
    render();
  };
  return [
    '忌口与偏好',
    `<div class="line"><h3>不吃的食材</h3>${btn(
      ico('Plus', 17) + '添加',
      () => {
        drawer = 'avoid';
        render(false, true);
      },
      'text',
    )}</div>
  <div class="grid prefgrid">${avoid.map((n) => tile(n, draft.avoid.includes(n), () => setAvoid(n))).join('')}</div>
  ${actionRow(
    '过敏原',
    () => {
      drawer = 'allergies';
      render(false, true);
    },
    draft.allergy.join('、') || '未设置',
    'ShieldCheck',
  )}
  <p class="tip">速冻饺子、速冻花卷、方便面和袋装螺蛳粉的配料因品牌而异。设置忌口后会跳过这些食材。</p>
  <h3>做饭时间</h3>${choices('minutes', [0, 15, 30, 60], (n) => (n ? (n === 60 ? '1 小时内' : n + ' 分钟内') : '不限'))}
  <h3>难度</h3>${choices('level', levels)}<p class="tip">${levelHints[levels.indexOf(draft.level)]}。难度与耗时分开筛选。</p>
  ${actionRow(
    '口味与常备调料',
    () => {
      drawer = 'taste';
      render(false, true);
    },
    draft.taste,
    'Utensils',
  )}
  <div class="line persist">${[false, true]
    .map((k) =>
      btn(
        ico(draft.keep === k ? 'CircleDot' : 'Circle', 20) + (k ? '以后都避开' : '仅这顿'),
        () => {
          draft.keep = k;
          render();
        },
      ),
    )
    .join('')}</div>`,
    btn(
      '重置',
      () => {
        draft = { ...draft, level: '不限', minutes: 0, avoid: [], taste: '不限' };
        render();
        say('已清空普通忌口和筛选，过敏原保留');
      },
      'outline',
    ) + btn('确定', applyDraft, 'primary'),
  ];
}
function openLibrary() {
  const all = Object.keys(groups);
  const category = pickerSearch ? '全部' : selectedGroup;
  const results = pickerSearch
    ? ingredients.filter(
        (x) =>
          x.includes(pickerSearch) ||
          Object.entries(dict.aliases).some(([n, k]) => k === x && n.includes(pickerSearch)),
      )
    : groups[selectedGroup];
  return [
    '选择食材',
    `<div class="searchbox">${ico('Search')}<input id="picker" placeholder="搜名称或别名" value="${esc(pickerSearch)}" maxlength="32"></div>
  <div class="hscroll">${all
    .map((k) =>
      chip(k, k === category, () => {
        pickerSearch = '';
        selectedGroup = k;
        render();
      }),
    )
    .join('')}</div>
  ${!pickerSearch && db.recent.length ? `<h4>最近用过</h4><div class="hscroll">${db.recent.map((n) => chip(n, db.selected.includes(n), () => updateFood(n))).join('')}</div>` : ''}
  <p class="tip">点选食材，再点一次取消。回到首页点已选名称，可设为必用。</p>
  <div class="grid">${results.map((n) => tile(n, db.selected.includes(n), () => updateFood(n))).join('') || '<p>没有找到，换个名称试试。</p>'}</div>`,
    btn(`选好了 · ${db.selected.length} 种`, closeSheet, 'primary'),
  ];
}
function getSheet() {
  const id = drawer || modal,
    finish = () => btn('完成', closeSheet, 'primary');
  const groupPick = (arr, sel) =>
    `<div class="choices wrap">${arr
      .map((n) =>
        chip(n, draft[sel].includes(n), () => {
          draft[sel] = toggle(draft[sel], n);
          render();
        }),
      )
      .join('')}</div>`;
  if (id === 'citation') return refPanel(chosen);
  if (id === 'prefs') return prefSheet();
  if (id === 'catalog') return openLibrary();
  if (id === 'ingredients')
    return ['需要的食材', itemList(chosen, Rules.compare(chosen, db.selected, prefs)), finish()];
  if (id === 'avoid')
    return [
      '不吃的食材',
      `<h4>按类别避开</h4>${groupPick(['鸡肉', '肉类', '海鲜', '鱼类', '酒类', '芝麻', '花生'], 'avoid')}` +
        Object.entries(groups)
          .map(([g, a]) => `<h4>${g}</h4>${groupPick(a, 'avoid')}`)
          .join(''),
      finish(),
    ];
  if (id === 'allergies')
    return [
      '过敏原',
      `<p class="tip">这台设备只根据已知用料进行初筛，无法确认实际包装、制作环境和交叉接触风险。请逐项核对，不确定时不要食用。</p>
    ${groupPick(Object.keys(Rules.allergies), 'allergy')}
    <p class="tip">有过敏设置时会隐藏站外视频，并排除部分来源不明的复合配料。花生、大豆、坚果、芝麻过敏还会排除油种未注明的做法。这里的选择需要在上一级点「确定」后生效。</p>`,
      finish(),
    ];
  if (id === 'taste')
    return [
      '口味与常备调料',
      `<h4>口味</h4>${choices('taste', ['不限', '清淡', '酸甜', '清甜', '咸香', '酸香', '香辣'])}
    <h4>家里常备</h4>${groupPick(groups.调味, 'pantry')}<p class="tip">这些调料会自动计入已有食材，忌口仍然优先。</p>`,
      finish(),
    ];
  if (id === 'tools')
    return [
      '用什么做',
      `<p class="tip">只看能用这件厨具完成的菜。凉拌菜也会保留。</p>${choices('tool', ['不限', '炒锅', '平底锅', '蒸锅', '汤锅', '电饭煲', '烤箱', '免开火', '空气炸锅', '电压力锅', '料理机', '面包机'])}`,
      btn('确定', applyDraft, 'primary'),
    ];
  if (id === 'random')
    return [
      '随缘抽一道',
      `<div class="empty">${pot()}<p>${prefs.level === '不限' ? '还没选食材' : '已选「' + prefs.level + '」难度'}，会从符合忌口和偏好的菜里随机挑选。需要自己核对食材。</p></div>`,
      btn(
        '先选食材',
        () => {
          openSheet('catalog');
        },
        'outline',
      ) +
        btn(
          '随缘抽',
          () => {
            const rows = Rules.match(dishes, { ...db, prefs }, true).rows;
            if (!rows.length) {
              say('没有符合当前偏好的菜');
              return;
            }
            modal = '';
            startDraw(rows, 'all');
          },
          'primary',
        ),
    ];
  if (id === 'settings') {
    const opt = (key, label) => {
      const flip = () => {
        db[key] = !db[key];
        save();
        render();
      };
      return `<button type="button" role="switch" aria-checked="${Boolean(db[key])}" class="optionrow" ${action(flip)}><b>${esc(label)}</b><span class="switch ${db[key] ? 'on' : ''}" aria-hidden="true"></span></button>`;
    };
    return [
      '设置',
      `<p class="tip">有啥吃啥　0.5.0<br>${dishes.length} 道家常菜，${Object.values(videos).flat().length} 条视频索引。图片和文字离线可读。点「文字做法参考」可看作者与原文。打开原文和视频需联网。</p>
    ${opt('large', '大号文字')}${opt('dark', '深色模式')}${opt('motion', '界面动效')}${opt('sounds', '操作音效')}${opt('timerSound', '计时提醒音')}
    ${actionRow(
      '隐藏的菜',
      () => {
        drawer = 'hidden';
        render(false, true);
      },
      db.hidden.length + ' 道',
      'EyeOff',
    )}
    ${actionRow(
      '视频反馈',
      () => {
        drawer = 'reported';
        render(false, true);
      },
      db.badVideos.length + ' 条',
      'Video',
    )}
    ${actionRow(
      '关于用料与来源',
      () => {
        drawer = 'about';
        render(false, true);
      },
      '',
      'Info',
    )}
    ${actionRow(
      '清理本地记录',
      () => {
        drawer = 'clear';
        render(false, true);
      },
      '',
      'Trash2',
    )}`,
      finish(),
    ];
  }
  if (id === 'clear')
    return [
      '清理本地记录',
      `<p class="tip">只清理所选类别。此操作无法恢复。</p>` +
        [
          ['收藏', 'favorites'],
          ['做过', 'history'],
          ['食材与最近使用', 'food'],
          ['筛选和忌口', 'prefs'],
        ]
          .map(([n, k]) =>
            actionRow(
              n,
              () => {
                if (!confirm('确定清空' + n + '？')) return;
                if (k === 'food') {
                  db.selected = [];
                  db.recent = [];
                  db.must = [];
                  search = '';
                  ambigs = [];
                  unknown = [];
                } else if (k === 'prefs') {
                  prefs = Rules.defaults();
                  db.keep = false;
                } else db[k] = [];
                change();
                say('已清空' + n);
              },
              '清空',
            ),
          )
          .join(''),
      finish(),
    ];
  if (id === 'about')
    return [
      '关于有啥吃啥',
      `<p>选择手边的食材。点已选标签的名称设为必用，点右侧的叉移除。点可做数量可以自己挑。</p>
    <h4>食材和过敏</h4><p>只比较种类，不核对实际份量。饮用水默认可用。油、盐可取消。做饭时先核对标签和实际材料，生熟用具分开。时间仅供参考，请以食物熟透为准。</p>
    <h4>数据与隐私</h4><p>本机存储收藏、常用食材与历史。「仅这顿」的忌口和过敏设置会在确认做完或重新打开应用时清除。选择「以后都避开」即可保留。</p>
    <p>每道菜都列出具体参考篇目。用量按原料表、计算和操作段整理，未逐道实做。插图为生成式插画示意，线性图标来自 Lucide。视频使用示意插画，部分标题已精简。每条教程均抽看了制作片段，无法确认所有配料和步骤。外部页面适用各自的隐私规则。</p>
    <h4>动效与声音</h4><p>操作音效和计时提醒音可分别关闭。音量跟随设备的媒体音量，界面动效尊重系统的减少动态效果设置。</p>
    <h4>许可与署名</h4>
    <p>程序代码采用 MIT 许可。菜谱、插画与第三方内容另行说明。视频归各自权利人所有。</p>
    <details><summary>代码许可 · MIT</summary><p class="legalText">${esc(NOTICES.code)}</p></details>
    <details><summary>图标许可 · Lucide</summary><p class="legalText">${esc(NOTICES.icons)}</p></details>`,
      finish(),
    ];
  if (id === 'hidden' || id === 'reported') {
    const k = id === 'hidden' ? 'hidden' : 'badVideos';
    return [
      id === 'hidden' ? '隐藏的菜' : '已标记的视频',
      `<p class="tip">记录只保存在本机。点击恢复，可重新显示。</p>` +
        (db[k]
          .map((x) =>
            actionRow(
              database.get(x)?.name || x,
              () => {
                db[k] = toggle(db[k], x);
                change();
              },
              '恢复',
            ),
          )
          .join('') || '<p>暂无记录</p>'),
      finish(),
    ];
  }
  if (id === 'actions')
    return [
      chosen.name,
      actionRow(
        '暂时不再推荐',
        () => {
          db.hidden.push(chosen.id);
          if (db.active?.id === chosen.id) db.active = null;
          save();
          go('home');
          say('已隐藏，可在设置中恢复');
        },
        '',
        'EyeOff',
      ) +
        actionRow(
          '核对用料与偏好',
          () => {
            modal = '';
            go('home');
            openPrefs();
          },
          '',
          'SlidersHorizontal',
        ),
      finish(),
    ];
  if (id === 'video')
    return [
      '视频信息',
      `<article class="videoInspect">
      <div class="videoByline">${ico('Video', 18)} ${esc(videoForInfo.author)} · ${formatTime(videoForInfo.duration)}</div>
      <h3>${esc(videoForInfo.title)}</h3>
      <p>${videoForInfo.variant ? '相近做法 · ' : ''}${esc(videoForInfo.note)}</p>
      <h4>抽查过的片段</h4>
      <div class="jumpLinks">${videoForInfo.samples.map((t) => `<a href="${videoURL({ ...videoForInfo, start: t })}" ${webTarget} rel="noreferrer noopener" aria-label="从 ${formatTime(t)} 打开视频">${ico('Play', 14)}${formatTime(t)}</a>`).join('')}</div>
      <p class="tip">${videoForInfo.checked} 抽看了以上时间点。点击时间可跳转至 B 站，部分客户端会从头播放。请自行核对完整配料。</p>
      <div class="copyurl">${videoURL(videoForInfo)}</div>
      <p class="tip">发现视频失效或不对应，可在本机标记并隐藏。不会自动发送反馈。</p>
      </article>`,
      btn('复制链接', () => copyLink(videoURL(videoForInfo)), 'outline') +
        btn(
          '标记并隐藏',
          () => {
            db.badVideos.push(videoForInfo.bv);
            save();
            closeSheet();
            say('已标记，可在设置里恢复');
          },
          'primary',
        ),
    ];
  if (id === 'finish')
    return [
      '做完这道菜了？',
      `<div class="empty">${plate(chosen)}<h3>${chosen.name}</h3><p class="tip">会加入「做过」并降低一周内抽中的概率。仅这顿的忌口将在本餐结束后清除。</p></div>`,
      btn('再看看', closeSheet, 'outline') + btn('确认做完', record, 'primary'),
    ];
  if (id === 'resume')
    return [
      '还有一道没做完',
      `<p>已有「${database.get(db.active.id)?.name}」的步骤进度。要改做「${chosen.name}」吗？原有进度与计时将被替换。</p>`,
      btn('取消', closeSheet, 'outline') +
        btn(
          '改做这道',
          () => {
            db.active = null;
            modal = '';
            beginCook();
          },
          'primary',
        ),
    ];
  if (id === 'exhaust')
    return [
      '这一轮都看过啦',
      `<div class="empty">${pot()}<p>这次共 ${pool.length} 道符合，可以重新抽或调整食材。</p></div>`,
      btn('调整食材', () => go('home'), 'outline') +
        btn(
          '再来一轮',
          () => {
            modal = '';
            seen = [];
            drawNext();
          },
          'primary',
        ),
    ];
  return ['提示', '', finish()];
}
function sheet() {
  const [title, content, actions] = getSheet();
  return `<div class="veil" ${action(closeSheet)}></div><section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="sheet ${drawer || modal}">
    <div class="handle"></div><div class="line sheetHead">${drawer ? btn(ico('ChevronLeft', 25), closeSheet, 'round', '返回上一层') : ''}<h2>${esc(title)}</h2>${btn(ico('X', 26), closeSheet, 'round', '关闭')}</div>
    <div class="sheetBody">${content}</div><div class="sheetFoot">${actions}</div></section>`;
}

let listQuick = false,
  videoForInfo,
  returnPage = 'home',
  returnTop = 0,
  wasDraw = false,
  animation = false,
  libraryQuery = '',
  listKind = '全部';
function startDraw(rows, kind) {
  mode = kind;
  pool = rows;
  seen = [];
  returnPage = page;
  returnTop = window.scrollY;
  wasDraw = true;
  drawNext();
}
function drawNext() {
  const row = Rules.draw(pool, seen, db.history, db.favorites);
  if (!row) {
    openSheet('exhaust');
    return;
  }
  chosen = row.recipe;
  seen.push(chosen.id);
  locked = false;
  animation = KitchenFX.motion();
  KitchenFX.draw();
  go('detail');
}
function direct(r) {
  const block = Rules.access(r, prefs, db.hidden);
  if (block) {
    say(block + '，请先检查当前筛选');
    return;
  }
  returnTop = window.scrollY;
  returnPage = page;
  wasDraw = false;
  locked = false;
  chosen = r;
  go('detail');
}
function rowCard(x, extra = '') {
  const r = x.recipe,
    ban = Rules.access(r, prefs, db.hidden);
  const showSource = !db.selected.length && !ban && !extra;
  const reason =
    ban ||
    (x.missing.length
      ? db.selected.length
        ? '还差 ' + x.missing.join('、')
        : '查看用料'
      : '所需种类齐全');
  return btn(
    `${plate(r)}<div><b>${r.name}</b><small>${extra || timeText(r) + ' · ' + levels[r.level] + ' · ' + r.kind}</small>${showSource ? '<em class="bySource">' + ico('BookOpen', 14) + esc(r.source.site) + '</em>' : '<em class="' + (ban || x.missing.length ? 'absent' : '') + '">' + esc(reason) + '</em>'}</div>${ico('ChevronRight', 18)}`,
    () => direct(r),
    'recipeRow',
  );
}
function noItems(heading, text, cta, fn) {
  return `<div class="empty">${pot()}<h3>${heading}</h3><p class="tip">${text}</p>${btn(cta, fn, 'outline')}</div>`;
}
function listPage() {
  const m = stats(),
    all = Rules.match(dishes, { ...db, prefs }, true).rows;
  const expand = !m.near.length && !!m.more.length;
  const labels = [
    ['ready', '能做 ' + m.ready.length],
    ['near', expand ? '缺多样 ' + m.more.length : '差一两样 ' + m.near.length],
    ['all', '全部菜谱'],
  ];
  const showMore = view === 'near' && expand;
  const a = filterList(view === 'all' ? all : showMore ? m.more : m[view]);
  function filterList(a) {
    if (listQuick) a = a.filter((x) => x.recipe.minutes && x.recipe.minutes <= 15);
    if (listKind === '本次上新') a = a.filter((x) => x.recipe.art >= 155);
    else if (listKind === '有视频')
      a = a.filter(
        (x) => Rules.visibleVideos(videos[x.recipe.id] || [], prefs, db.badVideos).length,
      );
    else if (listKind !== '全部') a = a.filter((x) => x.recipe.kind === listKind);
    if (libraryQuery) {
      const term = Object.prototype.hasOwnProperty.call(dict.aliases, libraryQuery)
        ? dict.aliases[libraryQuery]
        : libraryQuery;
      a = a.filter(
        ({ recipe: r }) =>
          r.name.includes(term) ||
          r.source.title.includes(term) ||
          r.source.site.toLowerCase().includes(term.toLowerCase()) ||
          r.source.author.toLowerCase().includes(term.toLowerCase()) ||
          r.ingredients.some((i) => i.name.includes(term)),
      );
    }
    return a;
  }
  function emptyResults() {
    if (prefs.level !== '不限' && (view === 'all' || !m.conflict)) {
      const other = Rules.match(
        dishes,
        { ...db, prefs: { ...prefs, level: '不限' } },
        view === 'all',
      );
      const ready = view === 'near' && filterList(other.ready).length > 0;
      const alternatives = filterList(
        view === 'all'
          ? other.rows
          : ready
            ? other.ready
            : view === 'near' && !other.near.length
              ? other.more
              : other[view],
      );
      if (alternatives.length) {
        const available = levels
          .slice(1)
          .map((l, index) => {
            const count = alternatives.filter(({ recipe }) => recipe.level === index + 1).length;
            return count ? l + ' ' + count + ' 道' : '';
          })
          .filter(Boolean)
          .join(' · ');
        return noItems(
          '「' + prefs.level + '」下没有匹配的菜',
          (ready ? '现在能做的有 ' : '其他难度有 ') + available + '。忌口和其他条件会保留。',
          ready ? '查看现在能做的菜' : '查看其他难度',
          () => {
            if (ready) view = 'ready';
            setLevel('不限');
          },
        );
      }
    }
    return noItems(
      '这里暂时没有合适的菜',
      libraryQuery || listKind !== '全部'
        ? '试试清空搜索或切换分类。'
        : db.selected.length
          ? '可以增加食材或查看其他厨具。已设置的忌口会保留。'
          : '试试调整难度、厨具或时间，已有忌口会保留。',
      '回首页选食材',
      () => go('home'),
    );
  }
  const heading = view === 'near' ? '顺路买点' : view === 'ready' ? '现在能做' : '家常菜谱';
  return `${screenHeader(heading, btn(ico('SlidersHorizontal', 22), openPrefs, 'round', '忌口与偏好'))}<div class="main listPage">
  ${
    listQuick
      ? btn(
          '仅显示 15 分钟内的菜 ' + ico('X', 15),
          () => {
            listQuick = false;
            render();
          },
          'choice chosen',
        )
      : ''
  }
  <div class="choices listFilter">${labels
    .map(([k, t]) =>
      chip(t, view === k, () => {
        view = k;
        listQuick = false;
        libraryQuery = '';
        listKind = '全部';
        render(true);
      }),
    )
    .join('')}</div>
  ${difficulty()}
  <div class="searchbox">${ico('Search')}<input id="libSearch" value="${esc(libraryQuery)}" placeholder="搜菜名、食材或来源" aria-label="搜菜名、食材或来源" maxlength="30"></div>
  <div class="hscroll kinds">${categories
    .map((k) =>
      chip(k, listKind === k, () => {
        listKind = k;
        render();
      }),
    )
    .join('')}</div>
  ${
    view === 'near' && m.unlock.length
      ? `<div class="unlock"><b>再有一样，能多做几道？</b><div class="choices wrap">${m.unlock
          .map(([n, c]) =>
            btn(
              `${food(n)}${n} +${c}`,
              () => {
                if (confirm('家里已经有' + n + '了吗？确认后加入已有食材。')) {
                  setFood(n);
                  view = 'ready';
                  listKind = '全部';
                  libraryQuery = '';
                  change();
                }
              },
              'choice',
            ),
          )
          .join('')}</div><small>点已备好的食材，加入这顿的清单</small></div>`
      : ''
  }
  ${showMore && a.length ? '<p class="tip more-needs">以下菜能用上已选食材，还缺至少三样。点开可看完整清单。</p>' : ''}
  ${view === 'all' ? '<p class="tip countResults"><b>共 ' + a.length + ' 道</b> 按偏好筛选，不限已有食材。</p>' : ''}
  ${m.conflict && view !== 'all' ? `<p class="warning">${esc(m.conflict)} 同时设为必用和避开，请回首页调整。</p>` : ''}
  ${a.length ? a.map((x) => rowCard(x)).join('') : emptyResults()}
  </div>${a.length ? `<div class="bar">${btn(ico('Dices', 22) + (view === 'near' ? '从缺料菜中抽一道' : view === 'all' ? '随缘抽一道' : '随机抽一道'), () => startDraw(a, view), 'primary')}</div>` : ''}`;
}
function library() {
  const fav = page === 'favorites',
    rows = fav ? db.favorites.map((id) => ({ id })) : db.history;
  const contents = rows
    .map(({ id, at }) => {
      const r = database.get(id);
      const date = at
        ? new Date(at).toLocaleString('zh-CN', {
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
        : '';
      return `<div class="saved">${r ? rowCard(Rules.compare(r, db.selected, prefs), date) : '<span>菜谱已撤回</span>'}
      ${btn(
        fav ? ico('Heart', 21) : '撤销',
        () => {
          if (fav) db.favorites = toggle(db.favorites, id);
          else db.history = db.history.filter((x) => x.at !== at);
          save();
          render();
          say(fav ? '已取消收藏' : '已撤销完成记录');
        },
        fav ? 'round loved' : 'smalltext',
        fav ? '取消收藏' : '撤销',
      )}</div>`;
    })
    .join('');
  return `${screenHeader(fav ? '我的收藏' : '做过的菜', btn(ico('SlidersHorizontal', 22), openPrefs, 'round', '忌口与偏好'))}
    <div class="main library">${!fav && db.active ? continueButton() : ''}
    ${
      rows.length
        ? `<p class="tip">${fav ? '收藏了 ' + rows.length + ' 道菜' : '记录了 ' + rows.length + ' 次下厨 · 近 7 天做过的菜会少抽到'}</p>${contents}`
        : noItems(
            fav ? '还没有收藏' : '还没有下厨记录',
            fav
              ? '在喜欢的菜谱上点一下爱心，就能在这里找到它。'
              : '跟做最后一步点「做完了」就会记下来。',
            '选一道菜',
            () => go('home'),
          )
    }</div>${nav()}`;
}
function itemList(r, x) {
  return `<div class="item-list">${r.ingredients.map((i) => `<div class="itemRow">${food(i.name)}<b>${i.name}</b>${db.selected.length && x.missing.includes(i.name) ? '<em class="absent">缺少</em>' : prefs.pantry.includes(i.name) ? '<small>常备</small>' : ''}<span>${esc(amount(i))}</span></div>`).join('')}</div>`;
}
const videoURL = (v) =>
  'https://www.bilibili.com/video/' + v.bv + '/' + (v.start != null ? '?t=' + v.start : '');
async function copyLink(url) {
  try {
    if (!android && navigator.clipboard) await navigator.clipboard.writeText(url);
    else {
      const a = document.createElement('textarea');
      a.value = url;
      document.body.append(a);
      a.select();
      const copied = document.execCommand('copy');
      a.remove();
      if (!copied) throw Error('clipboard');
    }
    say('链接已复制');
  } catch {
    say('请长按上方网址复制');
  }
}
function videoRows(r) {
  const entries = Rules.visibleVideos(videos[r.id] || [], prefs, db.badVideos);
  if (!(videos[r.id] || []).length) return '';
  const title = `<h3 class="videoTitle">${ico('Video', 24)} B 站视频跟做 ${entries.length ? '<small>' + entries.length + ' 条</small>' : ''}</h3>`;
  if (!entries.length)
    return (
      title +
      '<p class="tip">' +
      (prefs.allergy.length || prefs.avoid.length
        ? '为保留你的饮食限制，未能核对相关配料的视频已隐藏。'
        : '暂时没有可显示的视频。') +
      ' 离线文字步骤仍可使用。</p>'
    );
  return (
    title +
    entries
      .map(
        (
          v,
          k,
        ) => `<div class="vid"><a href="${videoURL(v)}" ${android ? '' : 'target="_blank"'} rel="noreferrer noopener" aria-label="去 B 站看${esc(v.title)}">
    <div class="thumb">${k === 0 ? plate(r) : stepArt(r, Math.min(r.steps.length - 2, r.art === 1 ? 2 : k - 1))}<span>${ico('Play', 17)}</span><small>${formatTime(v.duration)}</small></div>
    <div class="vinfo"><b>${esc(v.title)}</b><small>UP　${esc(v.author)}</small><em class="${v.variant ? 'variation' : ''}">${v.variant ? '变体 · ' : ''}${esc(v.note)}</em></div>${ico('ArrowUpRight', 17)}</a>
    ${btn(
      ico('Ellipsis', 19),
      () => {
        videoForInfo = v;
        openSheet('video');
      },
      'round vidMore',
      '视频反馈与复制链接',
    )}</div>`,
      )
      .join('') +
    `<p class="tip">插画仅作示意。点「···」查看抽查片段，打开 B 站需联网。视频配料可能与文字版不同。${prefs.avoid.length ? '已按视频简介初筛，请再次核对配料。' : ''}</p>`
  );
}
function drawIntro(r) {
  const items = r.ingredients.filter((i) => !groups.调味.includes(i.name)).slice(0, 3);
  return `<div class="pot-toss" aria-hidden="true">${pot()}${items.map((i, n) => food(i.name, 'tossed piece-' + n)).join('')}</div>`;
}
function detail() {
  const r = chosen,
    x = Rules.compare(r, db.selected, prefs),
    fav = db.favorites.includes(r.id);
  const noCheck = !db.selected.length || (wasDraw && mode === 'all');
  const tag = noCheck
    ? '未核对家中食材'
    : x.missing.length
      ? '还差 ' + x.missing.join('、')
      : '食材种类已齐';
  const avoid = prefs.avoid.length ? '已避开' + prefs.avoid.join('、') : '核对份量再开做';
  const head = screenHeader(
    locked ? r.name : '今天就吃',
    btn(
      ico('Heart', 24),
      () => {
        db.favorites = toggle(db.favorites, r.id);
        save();
        render();
        say(fav ? '已取消收藏' : '已加入收藏');
      },
      'round' + (fav ? ' loved' : ''),
      '收藏',
    ) + btn(ico('Ellipsis', 20), () => openSheet('actions'), 'round', '更多'),
  );
  if (locked) {
    return `${head}<section class="main instructions">
      <div class="line"><h2 class="swash">做法步骤</h2>${btn(ico('List') + '看食材', () => openSheet('ingredients'), 'text')}</div>
      ${citation(r)}<div class="steps">${r.steps.map((s, i) => btn(`<span class="num">${i + 1}</span><div class="steptext"><b>${s.title}</b><p>${s.text}</p></div>${stepArt(r, i)}`, () => beginCook(i), 'stepRow')).join('')}</div>
      ${safeNote(r)}${videoRows(r)}
      ${btn('已经做好了', () => openSheet('finish'), 'smalltext finishnow')}
    </section><div class="bar">${btn(ico('ChefHat', 25) + (db.active?.id === r.id ? '继续跟做' : '开始跟做'), () => beginCook(), 'primary')}</div>`;
  }
  const animate = animation;
  animation = false;
  return `${head}<div class="main detail">
    <div class="hero ${animate ? 'pop' : ''}">${plate(r)}<span class="rays"></span>${animate ? drawIntro(r) : ''}</div>
    <h1 class="swash dishname">${r.name}</h1>
    <div class="meta"><span>${ico('Clock')}${esc(timeText(r))}</span><span>${ico('Utensils')}${esc(r.portion)}</span><span>${ico('ChefHat')}${levels[r.level]}</span></div>
    <p class="intro">${r.intro}</p><p class="level-reason">${ico('ChefHat', 18)}<span><b>${levels[r.level]} · </b>${esc(r.levelReason)}。</span></p>
    <div class="notice ${x.missing.length || noCheck ? 'warn' : ''}">${ico(x.missing.length || noCheck ? 'Info' : 'CircleCheck', 21)}<b>${esc(tag)}</b><span>${esc(avoid)}</span></div>
    <div class="line need"><h3>需要的食材</h3><small>${r.tools.join(' / ')}${r.alsoNeeds ? ' + ' + r.alsoNeeds : ''}</small></div>
    ${itemList(r, x)}${citation(r, true)}
    ${prefs.allergy.length ? '<p class="warning">请自行核对标签与交叉接触风险，筛选不能替代过敏判断。</p>' : ''}
    ${btn('查看做法' + ico('ChevronDown', 19), lockRecipe, 'text moreSteps')}
    </div><div class="bar">${btn(ico(wasDraw ? 'Shuffle' : 'ChevronLeft', 22) + (wasDraw ? '换一道' : '返回'), wasDraw ? drawNext : back, 'outline')}${btn(ico('Check', 24) + '就吃它', lockRecipe, 'primary')}</div>`;
}
function lockRecipe() {
  locked = true;
  render(true);
}
function safeNote(r) {
  if (precautions(r))
    return `<p class="tip safe">${esc(precautions(r))} 时间仅供参考。${btn('温度表来源', () => openSheet('citation'), 'inlineLink')}</p>`;
  const names = r.ingredients.map((i) => i.name);
  if (names.some((n) => [...groups.肉类, '虾仁', '鲈鱼', '鲜虾'].includes(n)))
    return '<p class="tip safe">生熟用具分开，时间只作参考。请确认食材充分熟透再食用。</p>';
  return '';
}

function continueButton() {
  const active = database.get(db.active.id);
  if (!active) return '';
  const blocked = Rules.access(active, prefs, db.hidden);
  return `<div class="resume">${btn(
    ico('ChefHat') +
      (blocked
        ? '暂停 · ' + blocked
        : (db.active.revised ? '做法已更新 · ' : '继续做') +
          active.name +
          ' · 第 ' +
          (db.active.index + 1) +
          ' 步') +
      ico('ChevronRight', 18),
    () => {
      if (blocked) {
        say(blocked);
        return;
      }
      direct(active);
      locked = true;
      beginCook();
    },
  )}${btn(
    ico('X', 19),
    () => {
      if (confirm('放弃这次进度和计时？')) {
        db.active = null;
        save();
        render();
      }
    },
    'round',
    '放弃跟做',
  )}</div>`;
}
function beginCook(index) {
  if (db.active && db.active.id !== chosen.id) {
    openSheet('resume');
    return;
  }
  const block = Rules.access(chosen, prefs, db.hidden);
  if (block) {
    say(block);
    return;
  }
  if (!db.active) db.active = { id: chosen.id, index: 0, timer: null, revision: chosen.revision };
  const next = index ?? db.active.index;
  step = Math.min(next, chosen.steps.length - 1);
  db.active.index = step;
  db.active.revised = false;
  save();
  go('cook');
}
function moveStep(n) {
  if (n >= chosen.steps.length) {
    openSheet('finish');
    return;
  }
  if (n < 0) {
    back();
    return;
  }
  step = n;
  db.active.index = n;
  save();
  render(true);
}
function record() {
  const id = chosen.id;
  db.history.unshift({ id, name: chosen.name, at: Date.now() });
  if (db.active?.id === id) db.active = null;
  if (!db.keep) {
    prefs.avoid = [];
    prefs.allergy = [];
  }
  db.must = [];
  save();
  go('history');
  say('已记录这顿饭，辛苦啦！');
}
function formatTime(t) {
  const n = Math.max(0, Math.ceil(t));
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}
function remaining(t) {
  return t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.left;
}
function tick() {
  const t = db.active?.timer;
  if (!t || !t.end) return;
  const seconds = remaining(t);
  if ($('#digits')) $('#digits').textContent = formatTime(seconds);
  if (seconds <= 0) {
    t.end = null;
    t.left = 0;
    save();
    KitchenFX.alarm();
    if (page === 'cook') render();
    say('计时结束，请检查熟度', 4500);
  }
}
function toggleTimer() {
  if (db.timerSound) KitchenFX.unlock();
  KitchenFX.play('bowl', 1.16, 0.52);
  const state = db.active,
    secs = chosen.steps[step].seconds;
  if (!state.timer || state.timer.index !== step) {
    if (state.timer && remaining(state.timer) > 0 && !confirm('要替换另一步的计时器吗？')) return;
    state.timer = { index: step, end: null, left: secs };
  }
  const t = state.timer;
  if (t.end) {
    t.left = remaining(t);
    t.end = null;
  } else t.end = Date.now() + (t.left || secs) * 1000;
  save();
  render();
}
let awake = false;
async function wakeScreen() {
  const want = forceLight && page === 'cook' && !document.hidden;
  if (android) {
    if (want !== awake) {
      awake = want;
      location.href = 'cooknow://screen/' + (want ? 'on' : 'off');
    }
    return;
  }
  if (!want) {
    const prev = wake;
    wake = null;
    if (prev) await prev.release().catch(() => {});
    return;
  }
  if (!wake || wake.released) {
    try {
      wake = await navigator.wakeLock.request('screen');
      if (!forceLight || page !== 'cook') wakeScreen();
    } catch {
      forceLight = false;
      const b = $('.light');
      if (b) b.classList.remove('lit');
      say('当前浏览器无法保持常亮，可手动调长锁屏时间。');
    }
  }
}
function cook() {
  const r = chosen,
    s = r.steps[step],
    t = db.active.timer,
    last = step === r.steps.length - 1;
  const same = t?.index === step,
    secs = same ? remaining(t) : s.seconds;
  const actionName =
    same && t.end ? '暂停' : same && secs === 0 ? '重新开始' : same ? '继续计时' : '开始计时';
  const next = last ? '完成盛盘' : '下一步　' + r.steps[step + 1].title;
  const numbers = esc(s.text).replace(/(\d+(?:\.\d+)?\s*(?:分钟|秒|℃))/g, '<strong>$1</strong>');
  return `<section class="main cook">
    <header class="top">${btn(ico('X', 26), back, 'round', '退出跟做')}<strong>${r.name}</strong>${btn(
      ico('Sun', 21) + '常亮',
      () => {
        forceLight = !forceLight;
        render();
        say(forceLight ? '跟做时保持常亮' : '已关闭常亮');
      },
      'light ' + (forceLight ? 'lit' : ''),
    )}</header>
    <div class="progress">${r.steps.map((_, i) => `<i class="${i === step ? 'doing' : i < step ? 'over' : ''}"></i>`).join('')}</div>
    <b class="position">第 ${step + 1} / ${r.steps.length} 步</b>
    <h1 class="swash">${s.title}</h1><div class="stepimage">${stepArt(r, step)}</div>
    <p class="large-instruction">${numbers}</p>
    <div class="use">${r.ingredients
      .filter((a) => s.uses.includes(a.name))
      .map((a) => `<span>${food(a.name)}${a.name} ${esc(amount(a))}</span>`)
      .join('')}</div>
    ${s.uses.some((key) => r.steps.filter((item) => item.uses.includes(key)).length > 1) ? '<small>用量为整道菜合计，同一食材不用重复添加。</small>' : ''}
    ${
      secs !== undefined
        ? `<div class="timer">${ico('Timer', 26)}<b id="digits">${formatTime(secs)}</b>${
            same
              ? btn(
                  ico('RotateCcw', 17),
                  () => {
                    db.active.timer = null;
                    save();
                    render();
                  },
                  'round',
                  '重置计时',
                )
              : ''
          }${btn(ico(same && t.end ? 'Pause' : 'Play', 16) + actionName, toggleTimer, 'primary')}</div>`
        : ''
    }
    ${t && !same && remaining(t) > 0 ? btn('返回第 ' + (t.index + 1) + ' 步查看计时', () => moveStep(t.index), 'text') : ''}
    <p class="hints">${next}</p>
    <div class="bar">${btn(ico('ArrowLeft', 21) + (step === 0 ? '步骤列表' : '上一步'), () => moveStep(step - 1), 'outline')}${btn((last ? '做完了' : '下一步') + ico(last ? 'Check' : 'ArrowRight', 21), () => moveStep(step + 1), 'primary')}</div>
  </section>`;
}
function back() {
  if (modal) {
    closeSheet();
    return true;
  }
  if (page === 'cook') {
    locked = true;
    go('detail');
    return true;
  }
  if (page === 'detail') {
    if (locked) {
      locked = false;
      render(true);
      return true;
    }
    go(returnPage);
    scrollTo(0, returnTop);
    return true;
  }
  if (page !== 'home') {
    go('home');
    return true;
  }
  return false;
}
// The Android back gesture uses the same navigation as the on-screen buttons.
window.cookBack = back;
function render(reset = false, resetSheet = false) {
  const previousY = window.scrollY,
    prevTop = $('.sheetBody')?.scrollTop || 0;
  document.documentElement.dataset.theme = db.dark ? 'dark' : 'light';
  document.documentElement.dataset.motion = db.motion ? 'on' : 'off';
  document.documentElement.classList.toggle('big', db.large);
  document.body.classList.toggle('fixed', !!modal);
  document.querySelector('meta[name="theme-color"]').content = db.dark ? '#13221d' : '#fffcf5';
  events = [];
  const content =
    page === 'home'
      ? home()
      : page === 'list'
        ? listPage()
        : page === 'detail'
          ? detail()
          : page === 'cook'
            ? cook()
            : library();
  app.innerHTML =
    `<div class="phone ${page}" ${modal ? 'inert' : ''}>${content}</div>` + (modal ? sheet() : '');
  if (reset || window.scrollY !== previousY) window.scrollTo(0, reset ? 0 : previousY);
  if (modal && !resetSheet) $('.sheetBody').scrollTop = prevTop;
  for (const row of document.querySelectorAll('.kinds,.catalog .hscroll:first-child')) {
    const sel = row.querySelector('.chosen');
    if (sel)
      row.scrollLeft = Math.max(
        0,
        sel.offsetLeft - row.offsetLeft + (sel.offsetWidth - row.clientWidth) / 2,
      );
  }
  wakeScreen();
  KitchenFX.afterRender();
}
app.addEventListener('click', (e) => {
  KitchenFX.pressed(e.target);
  const pick = e.target.closest('[data-add]');
  if (pick) {
    chooseSuggestion(pick.dataset.add);
    return;
  }
  const b = e.target.closest('[data-act]');
  if (b) {
    events[+b.dataset.act]?.();
    return;
  }
  if (!e.target.closest('.searchbox') && $('#suggestions')) $('#suggestions').hidden = true;
});
function searchLibrary(el) {
  const id = el.id,
    index = el.selectionStart;
  if (id === 'libSearch') libraryQuery = el.value.trim();
  if (id === 'picker') pickerSearch = el.value.trim();
  render();
  const next = $('#' + id);
  next.focus({ preventScroll: true });
  next.setSelectionRange(index, index);
}
app.addEventListener('input', (e) => {
  if (e.target.id === 'input') {
    search = e.target.value;
    if (!search) {
      unknown = [];
      document.querySelector('.home .warning')?.remove();
    }
    showSuggestions();
  } else if (!e.isComposing) searchLibrary(e.target);
});
app.addEventListener('compositionend', (e) => {
  if (['picker', 'libSearch'].includes(e.target.id)) searchLibrary(e.target);
});
document.addEventListener('keydown', (e) => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    back();
  }
  if (e.key === 'Enter' && e.target.id === 'input') {
    e.preventDefault();
    submitFood();
  }
  if (page === 'cook' && !modal) {
    if (e.key === 'ArrowRight') moveStep(step + 1);
    if (e.key === 'ArrowLeft') moveStep(step - 1);
  }
});
document.addEventListener('visibilitychange', () => {
  tick();
  wakeScreen();
});
window.addEventListener('pageshow', tick);
setInterval(tick, 350);
render();
