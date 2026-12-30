// The index is generated from reviewed metadata. This script never crawls Bilibili.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { catalog, check } from './build.mjs';
const data = catalog();
check(data);
const path = 'docs/视频索引.md';
const time = (t) => [Math.floor(t / 60), t % 60].map((n) => String(n).padStart(2, '0')).join(':');
const md = (s) => s.replace(/[\\*_\x60[\]|~]/g, '\\$&').replace(/\s+/g, ' ');
const rows = Object.values(data.videos).flat();
const lines = [
  '# B 站跟做视频索引',
  '',
  '共 ' +
    data.dishes.length +
    ' 道菜，' +
    rows.length +
    ' 个独立视频。每道菜选自不同 UP 主。点击标题观看原视频，点击时间点可查看抽查位置。少数客户端会从头播放。部分标题已精简。',
  '',
  '按公开详情核对 BV 号、投稿账号、时长、标题与可见简介，并在播放器抽看做菜画面。时间点是抽查记录，可能受播放器定位精度影响。没有完整审看每段视频或核实所有用料。视频有时会修改或下架。',
  '',
  '标有「变体」的教程在食材、器具或步骤上有明显差别。未标注的也可能有少量差异。文字做法的依据请看[原配方索引](文字做法参考.md)。视频和封面归相应权利人所有，项目仅收录链接和索引信息。',
  '',
  '| 编号 | 菜名 | B 站视频 | UP 主 | 时长 | 内容提示 | 抽查位置 | 核对日期 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
];
for (const dish of data.dishes) {
  for (const item of data.videos[dish.id] || []) {
    const url = 'https://www.bilibili.com/video/' + item.bv + '/';
    const link =
      '[' + md(item.title) + '](' + url + (item.start != null ? '?t=' + item.start : '') + ')';
    const samples = item.samples
      .map((t) => '[' + time(t) + '](' + url + '?t=' + t + ')')
      .join(' · ');
    lines.push(
      '| ' +
        [
          dish.id,
          dish.name,
          link,
          md(item.author),
          time(item.duration),
          (item.variant ? '变体 · ' : '') + md(item.note),
          samples,
          item.checked,
        ].join(' | ') +
        ' |',
    );
  }
}
const index = lines.join('\n') + '\n';
if (process.argv.includes('--write')) writeFileSync(path, index, 'utf8');
else
  assert(
    readFileSync(path, 'utf8').replaceAll('\r\n', '\n') === index,
    '视频索引需要更新。请先检查元数据，再执行 node tools/videos.mjs --write',
  );
console.log(
  '视频索引已检查，共 ' + rows.reduce((s, r) => s + r.samples.length, 0) + ' 个抽查时间点。',
);
