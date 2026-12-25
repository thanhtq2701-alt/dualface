/* DualFace - webcam: mở luồng video, cắt mặt vùng giữa khung thành ảnh tròn */
(function (root) {
  'use strict';
  const DF = root.DF || (root.DF = {});
  let stream = null;
  let turn = 0;   // tăng mỗi lần mở hoặc tắt, để biết lần mở đang chờ quyền có bị huỷ chưa
  let asked = Promise.resolve();   // lần xin camera gần nhất

  /** Xin camera cho lần mở `mine`. Người chơi đã rời màn chụp trong lúc trình duyệt hỏi quyền thì tắt ngay, trả null. */
  async function ask(mine) {
    if (mine !== turn) return null;
    const s = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false
    });
    if (mine === turn) return stream = s;
    s.getTracks().forEach(t => t.stop());
    return null;
  }

  DF.camera = {
    supported() { return !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); },
    /** Mở webcam vào thẻ video. Trả null nếu đã bị tắt hoặc mở lại trong lúc chờ.
     *  Đang mở mà camera bị ngắt (rút dây, trình duyệt tắt) thì gọi onLost(). */
    async open(videoEl, onLost = () => {}) {
      if (!DF.camera.supported()) throw new Error('Trình duyệt không hỗ trợ camera');
      DF.camera.stop();
      const mine = turn;
      // Đợi lần xin trước xong hẳn: xin chồng lên nhau thì Chrome tắt cả hai luồng
      const opening = asked.then(() => ask(mine));
      asked = opening.catch(() => {});
      try { if (!await opening) return null; } catch (e) { if (mine !== turn) return null; throw e; }
      stream.getTracks().forEach(t => t.addEventListener('ended', () => { if (mine === turn) { DF.camera.stop(); onLost(); } }));
      videoEl.srcObject = stream;
      await new Promise(res => {
        if (videoEl.readyState >= 2) return res();
        videoEl.onloadedmetadata = () => res();
      });
      try { await videoEl.play(); } catch (e) { /* autoplay bị chặn thì vẫn hiển thị được khung */ }
      return mine === turn ? stream : null;
    },
    stop() {
      turn++;
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    },
    get active() { return !!stream; },
    /**
     * Cắt vùng vuông ở giữa video (tỉ lệ `frac` chiều cao), lật gương, trả về dataURL PNG size x size.
     */
    capture(videoEl, size = 128, frac = 0.6) {
      const vw = videoEl.videoWidth, vh = videoEl.videoHeight;
      if (!vw || !vh) return null;
      const s = Math.min(vw, vh) * frac;
      const sx = (vw - s) / 2, sy = (vh - s) / 2;
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const g = c.getContext('2d');
      g.save();
      g.translate(size, 0); g.scale(-1, 1);
      g.drawImage(videoEl, sx, sy, s, s, 0, 0, size, size);
      g.restore();
      return c.toDataURL('image/png');
    },
    /** Tải dataURL thành Image (promise). */
    load(dataUrl) {
      return new Promise((res, rej) => {
        if (!dataUrl) return res(null);
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error('Không tải được ảnh'));
        img.src = dataUrl;
      });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
