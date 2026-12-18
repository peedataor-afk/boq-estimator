(function (CEP) {
  function triPts(W, ch) {
    const S3 = Math.sqrt(3), h = W * S3 / 2, c = Math.min(Math.max(ch, 0), W * 0.48);
    return c > 1e-6
      ? [[-W / 2 + c, -h / 3], [W / 2 - c, -h / 3], [W / 2 - c / 2, -h / 3 + c * S3 / 2], [c / 2, 2 * h / 3 - c * S3 / 2], [-c / 2, 2 * h / 3 - c * S3 / 2], [-W / 2 + c / 2, -h / 3 + c * S3 / 2]]
      : [[-W / 2, -h / 3], [W / 2, -h / 3], [0, 2 * h / 3]];
  }
  function triInset(W, ch, cov) {
    const S3 = Math.sqrt(3), Wi = W - 2 * S3 * cov;
    if (Wi <= 0.04) return null;
    const ci = Math.max(0, ch - 2 * cov / S3);
    return triPts(Wi, ci);
  }
  function polyPerim(pts) {
    let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]) }
    return s;
  }
  function signedArea2D(pts) {
    let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1] }
    return s / 2;
  }
  function clipLinePoly(poly, ox, oy, dx, dy) {
    let t0 = -1e9, t1 = 1e9;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1];
      const den = ex * dy - ey * dx, numv = ex * (oy - p[1]) - ey * (ox - p[0]);
      if (Math.abs(den) < 1e-12) { if (numv < -1e-9) return null }
      else { const t = -numv / den; if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t) }
    }
    if (t1 - t0 <= 1e-6) return null;
    return [[ox + t0 * dx, oy + t0 * dy], [ox + t1 * dx, oy + t1 * dy]];
  }
  function triBarSegments(W, ch, cov, cntDir) {
    const poly = triInset(W, ch, cov);
    if (!poly || cntDir <= 0) return [];
    const S3 = Math.sqrt(3), Wi = W - 2 * S3 * cov, rIn = Wi / (2 * S3), bandW = Math.max(0.08, Wi * S3 / 2 * 0.38);
    const segs = [];
    for (let dir = 0; dir < 3; dir++) {
      const th = dir * 2 * Math.PI / 3, cd = Math.cos(th), sd = Math.sin(th);
      for (let i = 0; i < cntDir; i++) {
        const dist = cntDir === 1 ? bandW * 0.5 : 0.02 + Math.min(bandW, rIn * 1.35) * i / (cntDir - 1);
        const u = -rIn + dist, ox = -u * sd, oy = u * cd;
        const cl = clipLinePoly(poly, ox, oy, cd, sd);
        if (cl) { const len = Math.hypot(cl[1][0] - cl[0][0], cl[1][1] - cl[0][1]); if (len > 0.03) segs.push({ dir, a: cl[0], b: cl[1], len }) }
      }
    }
    return segs;
  }

  CEP.drawings.geometry = {
    triPts,
    triInset,
    polyPerim,
    signedArea2D,
    clipLinePoly,
    triBarSegments
  };
})(window.CEP);
