/* Selection logic is pure. Public instructions, personal history and the
   current draw are separate so all entry points can apply the same exclusions. */
const Rules = (() => {
  const levels = ['不限', '简单', '中等', '困难'];
  function normalizeLevel(value) {
    const legacy = ['不限', '新手', '家常', '进阶'];
    return levels.includes(value) ? value : levels[legacy.indexOf(value)] || levels[0];
  }
  const allergies = {
    鸡蛋: ['鸡蛋', '面条', '熟腊肠'],
    奶类: ['熟腊肠', '面条'],
    小麦: ['面粉', '面条', '生抽', '醋', '淀粉', '熟腊肠'],
    大豆: ['豆腐', '生抽', '熟腊肠', '食用油'],
    花生: ['食用油', '熟腊肠'],
    坚果: ['食用油', '熟腊肠'],
    芝麻: ['食用油', '熟腊肠'],
    甲壳类: ['鲜虾', '虾仁'],
    鱼类: ['鲈鱼'],
  };
  const groups = {
    猪肉: ['猪肉末', '排骨', '熟腊肠'],
    牛肉: ['牛腩'],
    鸡肉: ['鸡翅', '鸡胸肉'],
    海鲜: ['鲜虾', '虾仁', '鲈鱼'],
    鲜虾: ['虾仁'],
    虾仁: ['鲜虾'],
    辣椒: ['青椒'],
    肉类: ['猪肉', '猪肉末', '排骨', '熟腊肠', '牛肉', '牛腩', '鸡翅', '鸡胸肉'],
    蒜: ['熟腊肠'],
    葱: ['熟腊肠'],
    姜: ['熟腊肠'],
  };
  // Variant and compound ingredients are excluded broadly, never counted as
  // interchangeable when deciding whether the pantry covers a recipe.
  const mix = [
    '袋装螺蛳粉',
    '蒸肉米粉',
    '火腿肠',
    '速冻薯条',
    '豆豉鲮鱼罐头',
    '龟苓膏粉',
    '桂林辣椒酱',
    '甜面酱',
    '藤椒油',
    '话梅',
    '小汤圆',
    '糍粑',
    '速冻水饺',
    '速冻花卷',
    '果酱',
    '面包糠',
    '花椒油',
    '熟腊肠',
    '午餐肉',
    '培根',
    '蛋黄酱',
    '奥尔良腌料',
    '咖喱块',
    '方便面',
    '老干妈',
    '豆瓣酱',
    '蒜蓉酱',
    '蚝油',
    '黄豆酱',
    '鸡精',
    '吐司',
    '饼干',
    '蛋挞皮',
    '混合坚果',
    '棉花糖',
    '蒸鱼豉油',
    '辣椒油',
  ];
  const soySauces = ['生抽', '老抽', '酱油', '蒸鱼豉油'];
  const meats = [
    '鸭肉',
    '猪蹄',
    '猪油',
    '火腿肠',
    '五花肉',
    '猪里脊',
    '午餐肉',
    '培根',
    '肥牛卷',
    '鸡腿',
    '整鸡',
    '鸡精',
  ];
  const fish = [
    '三文鱼',
    '鲤鱼',
    '巴沙鱼',
    '豆豉鲮鱼罐头',
    '鲫鱼',
    '鳊鱼',
    '鲈鱼',
    '蒸鱼豉油',
    '蚝油',
  ];
  Object.assign(groups, {
    猪肉: [...groups.猪肉, '火腿肠', '猪蹄', '猪油', '五花肉', '猪里脊', '午餐肉', '培根'],
    牛肉: ['牛腩', '肥牛卷'],
    鸡肉: ['整鸡', '鸡胸肉', '鸡腿', '鸡翅', '鸡精'],
    肉类: [...groups.肉类, ...meats],
    海鲜: ['虾仁', '鲜虾', '虾皮', ...fish],
    鲜虾: ['虾仁', '虾皮'],
    虾仁: ['鲜虾', '虾皮'],
    鱼类: fish,
    辣椒: [
      '辣椒粉',
      '桂林辣椒酱',
      '青椒',
      '红椒',
      '干辣椒',
      '剁椒',
      '辣椒油',
      '老干妈',
      '泡椒',
      '豆瓣酱',
      '奥尔良腌料',
    ],
    鸡蛋: ['蛋黄酱', '蛋挞皮', '皮蛋'],
    葱: ['红葱头', '熟腊肠', '葱'],
    蒜: ['蒜蓉酱', '蒜苗', '蒜苔', '熟腊肠'],
    芝麻: ['白芝麻', '黑芝麻', '香油', '芝麻酱'],
    花椒: ['花椒油', '藤椒油'],
    面条: ['鲜面条', '荞麦面'],
    糯米: ['糍粑', '醪糟', '小汤圆'],
    红薯: ['红薯淀粉', '红薯粉丝', '红薯粉条'],
    粉丝: ['红薯粉丝'],
    面粉: ['低筋面粉', '高筋面粉', '鲜面条', '荞麦面', '甜面酱', '面包糠', '速冻水饺', '速冻花卷'],
    食用油: [
      '猪油',
      '花生油',
      '藤椒油',
      '花椒油',
      '玉米油',
      '橄榄油',
      '辣椒油',
      '香油',
      '豆油',
      '菜籽油',
      '黄油',
    ],
    豆腐: ['内酯豆腐', '香干'],
    牛奶: ['酸奶', '炼乳', '淡奶油', '奶粉', '黄油'],
    酒类: ['醪糟', '啤酒', '米酒', '料酒', '黄酒'],
    香菇: ['干香菇'],
    醋: ['米醋', '白醋', '陈醋', '香醋'],
    淀粉: ['红薯淀粉', '玉米淀粉', '土豆淀粉'],
    酱油: soySauces,
    白糖: ['冰糖', '果酱', '红糖', '话梅', '炼乳'],
    胡椒粉: ['黑胡椒', '白胡椒'],
    花生: ['花生油', '生花生', '熟花生米', '混合坚果'],
  });
  const plus = {
    鸡蛋: ['鲜面条', '荞麦面', '皮蛋', '蛋黄酱', '意大利面'],
    奶类: groups.牛奶.concat('牛奶'),
    小麦: [
      ...groups.面粉,
      '面粉',
      '啤酒',
      '燕麦',
      '意大利面',
      '陈醋',
      '香醋',
      '料酒',
      '黄酒',
      ...soySauces,
    ],
    大豆: ['毛豆', '豆芽', '豆角', '豆油', '内酯豆腐', '香干', ...soySauces],
    芝麻: groups.芝麻,
    花生: groups.花生,
    坚果: ['松子仁', '椰奶', '混合坚果'],
    鱼类: fish,
    甲壳类: ['虾皮', '鲜虾', '虾仁', '蚝油'],
    贝类: ['蚝油'],
  };
  for (const [name, items] of Object.entries(plus))
    allergies[name] = [...new Set([...(allergies[name] || []), ...items, ...mix])];
  function defaults() {
    return {
      avoid: [],
      allergy: [],
      pantry: ['食用油', '盐'],
      tool: '不限',
      level: '不限',
      taste: '不限',
      minutes: 0,
    };
  }
  function blocked(p) {
    const names = new Set(p.avoid);
    // Fillings and seasoning sachets vary by brand. Never guess their contents.
    if (p.avoid.length) {
      names.add('速冻水饺');
      names.add('方便面');
      names.add('袋装螺蛳粉');
      names.add('速冻花卷');
    }
    for (const a of p.avoid) for (const s of groups[a] || []) names.add(s);
    for (const a of p.allergy) for (const s of allergies[a] || []) names.add(s);
    return names;
  }
  function rejection(recipe, p, hidden = [], checkLevel = true) {
    if (hidden.includes(recipe.id)) return '已隐藏';
    const ban = blocked(p);
    const bad = recipe.ingredients.find((x) => ban.has(x.name));
    if (bad) return '需避开' + bad.name;
    if (
      p.tool !== '不限' &&
      recipe.alsoNeeds &&
      ['炒锅', '汤锅', '煮锅', '蒸锅', '小锅', '电压力锅'].includes(recipe.alsoNeeds) &&
      recipe.alsoNeeds !== p.tool
    )
      return '还需' + recipe.alsoNeeds;
    if (p.tool !== '不限' && !recipe.tools.includes('免开火') && !recipe.tools.includes(p.tool))
      return '需要' + recipe.tools.join('或');
    if (p.minutes && (!recipe.minutes || recipe.minutes > p.minutes)) return '超出时间';
    const level = normalizeLevel(p.level);
    if (checkLevel && level !== levels[0] && levels[recipe.level] !== level) return '难度不符';
    if (p.taste !== '不限' && recipe.taste !== p.taste) return '口味不符';
    return '';
  }
  // Saved dishes and ongoing cooking remain reachable after switching difficulty.
  function access(recipe, p, hidden) {
    return rejection(recipe, p, hidden, false);
  }
  function compare(recipe, selected, p) {
    const have = new Set([...selected, ...p.pantry]);
    return {
      recipe,
      missing: recipe.ingredients.filter((i) => !have.has(i.name)).map((i) => i.name),
      used: recipe.ingredients.filter((i) => selected.includes(i.name)).map((i) => i.name),
    };
  }
  function match(recipes, { selected, must, prefs, hidden }, surprise = false) {
    let conflict = must.find((s) => blocked(prefs).has(s));
    const allowed = recipes.filter((r) => !rejection(r, prefs, hidden));
    const rows = allowed
      .map((r) => compare(r, selected, prefs))
      .filter(
        (x) => surprise || (x.used.length > 0 && must.every((item) => x.used.includes(item))),
      );
    rows.sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.used.length - a.used.length ||
        (a.recipe.minutes ?? Infinity) - (b.recipe.minutes ?? Infinity),
    );
    const unique = [...new Map(rows.map((x) => [x.recipe.id, x])).values()];
    const ready = unique.filter((x) => !x.missing.length);
    const near = unique.filter((x) => x.missing.length > 0 && x.missing.length <= 2);
    const more = unique.filter((x) => x.missing.length > 2);
    const counts = {};
    for (const x of near)
      if (x.missing.length === 1) {
        const key = x.missing[0];
        counts[key] = (counts[key] || 0) + 1;
      }
    const unlock = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    return { conflict, ready, near, more, unlock, rows: unique };
  }
  function draw(candidates, seen, history, favorites, random = Math.random, now = Date.now()) {
    const left = candidates.filter((x) => !seen.includes(x.recipe.id));
    if (!left.length) return null;
    const recent = new Set(history.filter((h) => h.at > now - 7 * 86400000).map((h) => h.id));
    const weights = left.map(
      ({ recipe: r }) => (recent.has(r.id) ? 0.3 : 1) * (favorites.includes(r.id) ? 1.2 : 1),
    );
    let v = random() * weights.reduce((s, x) => s + x, 0);
    return left.find((x, i) => (v -= weights[i]) < 0) || left[left.length - 1];
  }
  function parse(raw, dict) {
    const names = Object.values(dict.groups).join(' ').split(' ');
    const choices = [],
      unknown = [],
      ambiguous = [];
    const words = raw
      .trim()
      .split(/[\s、,，;；。+＋]+/u)
      .filter(Boolean);
    for (let value of words) {
      const word =
        names.includes(value) || Object.prototype.hasOwnProperty.call(dict.aliases, value)
          ? value
          : value.replace(
              /^(?:[一二两三四五六七八九十\d.]+(?:个|只|颗|根|条|块|斤|克|枚|袋|把|g|kg)?)|(?:[\d.]+(?:个|只|颗|根|条|块|斤|克|枚|袋|把|g|kg))$/gi,
              '',
            );
      const name = Object.prototype.hasOwnProperty.call(dict.aliases, word)
        ? dict.aliases[word]
        : word;
      if (names.includes(name)) choices.push(name);
      else if (Object.prototype.hasOwnProperty.call(dict.ask, word))
        ambiguous.push({ word, options: dict.ask[word] });
      else unknown.push(value);
    }
    return { choices: [...new Set(choices)], unknown, ambiguous };
  }
  function visibleVideos(videos, p, removed = []) {
    if (p.allergy.length) return [];
    const ban = blocked(p);
    return videos.filter(
      (v) =>
        !removed.includes(v.bv) &&
        (!p.avoid.length ||
          (v.scope === 'description' && !(v.extras || []).some((x) => ban.has(x)))),
    );
  }
  return {
    levels,
    normalizeLevel,
    access,
    allergies,
    groups,
    defaults,
    blocked,
    rejection,
    compare,
    match,
    draw,
    parse,
    visibleVideos,
  };
})();
if (typeof module !== 'undefined') module.exports = Rules;
