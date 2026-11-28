// SPDX-License-Identifier: GPL-3.0-or-later

/** SVG 2 viewport transform, from viewBox coordinates to viewport pixels.
 *  The caller retains the original SVG and cancels only this transform when
 *  positioning it. In particular, no path/shape data is recalculated.
 */
export function viewportMatrix(width, height, box, align = 6, meetOrSlice = 1) {
  if (!box) return [1, 0, 0, 1, 0, 0];
  if (!(width > 0 && height > 0 && box.width > 0 && box.height > 0)) {
    throw new Error("Invalid SVG viewport");
  }
  let sx = width / box.width, sy = height / box.height;
  let dx = 0, dy = 0;
  if (align !== 1) { // SVG_PRESERVEASPECTRATIO_NONE
    if (align < 2 || align > 10) throw new Error("Unknown SVG alignment");
    sx = sy = meetOrSlice === 2 ? Math.max(sx, sy) : Math.min(sx, sy);
    const col = (align - 2) % 3, row = Math.floor((align - 2) / 3);
    dx = (width - box.width * sx) * col / 2;
    dy = (height - box.height * sy) * row / 2;
  }
  return [sx, 0, 0, sy, dx - box.x * sx, dy - box.y * sy];
}
