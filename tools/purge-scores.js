#!/usr/bin/env node
/* Dọn điểm giả khỏi bảng xếp hạng online trên Upstash (không phụ thuộc gói ngoài).
 *
 * Dùng (PowerShell, cùng 2 biến như Environment trên Render):
 *   $env:UPSTASH_REDIS_REST_URL="https://..."; $env:UPSTASH_REDIS_REST_TOKEN="..."
 *   node tools/purge-scores.js              # chỉ liệt kê dòng có điểm >= 500 ở bất kỳ màn nào
 *   node tools/purge-scores.js --min 300    # đổi ngưỡng
 *   node tools/purge-scores.js --apply      # xoá đúng các dòng vừa liệt kê
 *
 * Một "dòng" = một người trên một máy (member "<mã máy>:<tên>"). Xoá dòng là bỏ nó khỏi bảng mọi lúc,
 * bảng tuần (4 tuần gần nhất, khoá tuần tự hết hạn sau 21 ngày), bảng tổng và meta của mọi màn.
 * Chỉ dùng ZREM/HDEL trên df:v2:scores:*, df:v2:wk:*, df:v2:meta:*; không bao giờ DEL cả khoá,
 * không đụng khoá của repo khác dùng chung database.
 */
'use strict';
const path = require('path');
const { weekId, KEYS } = require('../server/store');

const ROOT = path.resolve(__dirname, '..');
const LEVEL_IDS = require(path.join(ROOT, 'web/js/levels.js')).map(l => l.id);
const BOARDS = [...LEVEL_IDS, 'total'];
const WEEK_MS = 7 * 24 * 3600 * 1000;

function makePipeline(url, token, fetchImpl) {
  const base = url.replace(/\/$/, '');
  return async cmds => {
    if (!cmds.length) return [];
    const r = await fetchImpl(base + '/pipeline', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds)
    });
    const j = await r.json();
    if (!Array.isArray(j)) throw new Error('Upstash: ' + (j.error || 'pipeline'));
    return j.map(x => { if (x.error) throw new Error('Upstash: ' + x.error); return x.result; });
  };
}

/** Các dòng có điểm >= min ở ít nhất một màn: [{key, name, scores: {màn: điểm}}] */
async function findSuspects(pipeline, min) {
  const ranges = await pipeline(LEVEL_IDS.map(l => ['ZRANGE', KEYS.all(l), '0', '-1', 'REV', 'WITHSCORES']));
  const byKey = new Map();
  ranges.forEach((raw, i) => {
    for (let j = 0; j < (raw || []).length; j += 2) {
      const key = raw[j], score = Number(raw[j + 1]);
      if (!byKey.has(key)) byKey.set(key, { key, scores: {} });
      byKey.get(key).scores[LEVEL_IDS[i]] = score;
    }
  });
  const suspects = [...byKey.values()].filter(s => Object.values(s.scores).some(v => v >= min));
  const metas = await pipeline(suspects.map(s => ['HGET', KEYS.meta('total'), s.key]));
  suspects.forEach((s, i) => { try { s.name = JSON.parse(metas[i] || '{}').name || '?'; } catch (e) { s.name = '?'; } });
  return suspects;
}

/** Lệnh xoá các dòng khỏi mọi bảng; trả về danh sách lệnh Redis. */
function purgeCommands(keys, now = Date.now()) {
  if (!keys.length) return [];
  const weeks = [0, 1, 2, 3].map(n => weekId(now - n * WEEK_MS));
  const cmds = [];
  BOARDS.forEach(b => {
    cmds.push(['ZREM', KEYS.all(b), ...keys]);
    weeks.forEach(w => cmds.push(['ZREM', KEYS.week(w, b), ...keys]));
    cmds.push(['HDEL', KEYS.meta(b), ...keys]);
  });
  return cmds;
}

async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = globalThis.fetch, log = console.log) {
  const url = env.UPSTASH_REDIS_REST_URL, token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) { log('Thiếu UPSTASH_REDIS_REST_URL hoặc UPSTASH_REDIS_REST_TOKEN.'); return 1; }
  const i = argv.indexOf('--min');
  const min = i >= 0 ? Number(argv[i + 1]) : 500;
  if (!Number.isInteger(min) || min < 1 || min > 999) { log('--min phải là số nguyên 1-999.'); return 1; }
  const apply = argv.includes('--apply');
  const pipeline = makePipeline(url, token, fetchImpl);

  const suspects = await findSuspects(pipeline, min);
  if (!suspects.length) { log(`Không có dòng nào đạt từ ${min} ống trở lên.`); return 0; }
  log(`${suspects.length} dòng có điểm từ ${min} trở lên:`);
  suspects.forEach(s => {
    const vals = Object.values(s.scores);
    log(`  ${s.name.padEnd(12)} máy ${s.key.slice(0, 4)}…  ${vals.length} màn, cao nhất ${Math.max(...vals)}, tổng ${vals.reduce((a, b) => a + b, 0)}`);
  });
  if (!apply) { log('Chưa xoá gì. Kiểm tra danh sách rồi chạy lại với --apply.'); return 0; }

  const results = await pipeline(purgeCommands(suspects.map(s => s.key)));
  log(`Đã xoá ${results.reduce((a, n) => a + Number(n || 0), 0)} mục khỏi bảng xếp hạng và meta.`);
  return 0;
}

if (require.main === module) main().then(code => { process.exitCode = code; }, e => { console.error(e.message); process.exitCode = 1; });

module.exports = { main, findSuspects, purgeCommands };
