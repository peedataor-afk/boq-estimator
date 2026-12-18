(function (CEP) {
  function createProjector(yawDeg, pitchDeg) {
    const yr = yawDeg * Math.PI / 180;
    const pr = pitchDeg * Math.PI / 180;
    const cy = Math.cos(yr), sy = Math.sin(yr);
    const cp = Math.cos(pr), sp = Math.sin(pr);
    return {
      viewDir: [-cp * sy, -cp * cy, sp],
      rot(x, y, z) {
        const x1 = x * cy - y * sy;
        const y1 = x * sy + y * cy;
        return { x: x1, y: -z * cp - y1 * sp, d: -y1 * cp + z * sp };
      }
    };
  }

  function bindIsoControls(boxes, opts) {
    const { attr, stageAttr, state, mode, dialogEl, onAction, onUpdate } = opts;
    let drag = null;
    for (const box of boxes) {
      if (!box) continue;
      box.addEventListener('click', e => {
        if (dialogEl && box === dialogEl && box.dataset.mode !== mode) return;
        const b = e.target.closest(`[${attr}]`);
        if (b) onAction(b.getAttribute(attr));
      });
      box.addEventListener('pointerdown', e => {
        if (dialogEl && box === dialogEl && box.dataset.mode !== mode) return;
        const st = e.target.closest(`[${stageAttr}]`);
        if (!st) return;
        drag = { st, id: e.pointerId, x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch };
        st.classList.add('dragging');
        st.setPointerCapture?.(e.pointerId);
      });
      box.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        state.yaw = drag.yaw - (e.clientX - drag.x) * 0.55;
        state.pitch = Math.max(5, Math.min(82, drag.pitch + (e.clientY - drag.y) * 0.45));
        onUpdate();
      });
      const endDrag = e => {
        if (drag && e.pointerId === drag.id) {
          drag.st.classList.remove('dragging');
          drag = null;
        }
      };
      box.addEventListener('pointerup', endDrag);
      box.addEventListener('pointercancel', endDrag);
    }
  }

  CEP.drawings.iso3d = {
    createProjector,
    bindIsoControls
  };
})(window.CEP);
