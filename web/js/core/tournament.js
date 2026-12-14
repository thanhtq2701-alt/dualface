/* DualFace - lõi giải đấu: mọi người cùng chơi mọi vòng, cộng điểm, tìm người vô địch.
 *
 * File này đứng riêng được: không biết gì về Flappy, màn chơi hay giao diện, để repo khác chép về dùng.
 * Chép sang repo khác thì giữ VERSION để biết đang dùng bản nào. Chưa có ghép cặp / lịch thi đấu.
 *
 * Giải là dữ liệu thuần (lưu JSON được):
 *   { players: [id], rounds: [bất kỳ], scoring, index, points: {id: điểm}, history: [{round, results}] }
 * scoring: 'place' = hạng 1 được N điểm, hạng cuối 1 điểm (N = số người) · 'score' = cộng dồn điểm ghi được.
 */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});

  const tournament = {
    VERSION: 1,

    create({ players, rounds, scoring = 'place', start = 0 }) {
      if (!players.length || !rounds.length) throw new Error('tournament: cần ít nhất 1 người và 1 vòng');
      return {
        players: players.slice(), rounds: rounds.slice(), scoring,
        index: Math.max(0, Math.min(rounds.length - 1, start)),
        points: Object.fromEntries(players.map(id => [id, 0])), history: []
      };
    },

    /** Vòng hiện tại (phần tử của `rounds`). */
    current(t) { return t.rounds[t.index]; },
    isLast(t) { return t.index + 1 >= t.rounds.length; },
    /** Vòng kế tiếp, null nếu đang ở vòng cuối. */
    upcoming(t) { return tournament.isLast(t) ? null : t.rounds[t.index + 1]; },
    /** Sang vòng kế. Trả false nếu đã hết vòng. */
    advance(t) {
      if (tournament.isLast(t)) return false;
      t.index++;
      return true;
    },

    /** Ghi kết quả vòng hiện tại: [{id, place, score}]. Một vòng chỉ tính một lần; trả false nếu đã ghi. */
    record(t, results) {
      if (t.history.some(h => h.round === t.index)) return false;
      results.forEach(r => { t.points[r.id] += t.scoring === 'score' ? r.score : results.length - r.place + 1; });
      t.history.push({ round: t.index, results: results.map(r => ({ id: r.id, place: r.place, score: r.score })) });
      return true;
    },

    /** Bảng điểm: [{id, pts, place}] từ cao xuống thấp. Bằng điểm thì đồng hạng (1, 1, 3), giữ thứ tự `players`. */
    standings(t) {
      const rows = t.players.map(id => ({ id, pts: t.points[id] })).sort((a, b) => b.pts - a.pts);
      rows.forEach((r, i) => { r.place = i > 0 && rows[i - 1].pts === r.pts ? rows[i - 1].place : i + 1; });
      return rows;
    },
    /** Những người đang dẫn đầu: 1 phần tử = vô địch duy nhất, nhiều hơn = hoà. */
    leaders(t) { return tournament.standings(t).filter(r => r.place === 1).map(r => r.id); }
  };

  DF.tournament = tournament;
  if (typeof module !== 'undefined' && module.exports) module.exports = tournament;
})(typeof window !== 'undefined' ? window : globalThis);
