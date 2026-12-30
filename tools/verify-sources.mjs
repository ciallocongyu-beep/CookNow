// Optional offline audit against an extracted HowToCook source archive.
// Keep original LF line endings, since Git hashes the original bytes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { catalog, check } from './build.mjs';

const dir = process.argv[2];
const data = catalog();
check(data);
const index = readFileSync('docs/文字做法参考.md', 'utf8').split(/\r?\n/);
let n = 0;
for (const r of data.dishes) {
  const s = r.source;
  const line = index.find((line) => line.startsWith('| ' + r.id + ' | '));
  assert(
    line &&
      line.includes('[' + s.title + '](' + s.url + ')') &&
      line.includes(' | ' + r.name + ' | ') &&
      line.includes(s.author),
    r.id + ' 参考索引与配方不符',
  );
  if (!dir || s.site !== 'HowToCook') continue;
  const raw = readFileSync(resolve(dir, s.path));
  const digest = createHash('sha1')
    .update('blob ' + raw.length + '\0')
    .update(raw)
    .digest('hex');
  assert.equal(digest, s.blob, r.name + ' 原文件不符，请核对提交和换行格式');
  const text = raw.toString('utf8');
  assert(text.includes('## 计算') && text.includes('## 操作'), r.name + ' 原文章节已变化');
  n++;
}
console.log(data.dishes.length + ' 条引用与文档相符');
if (dir) console.log(n + ' 个 HowToCook 原文件与记录的 Git blob 相符');
else console.log('如需复核 Git 原文件，请在命令后加上对应提交的 HowToCook 解压目录。');
