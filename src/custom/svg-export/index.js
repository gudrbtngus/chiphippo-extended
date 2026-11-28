// SPDX-License-Identifier: GPL-3.0-or-later
import { serializeArtwork, withCleanDesk, desktopSurface } from './serialize.js';

export async function serializeDesktopSvg(surface = desktopSurface(), { isCurrent = () => true } = {}) {
  if (!surface) throw Error('Open the 2D breadboard view before exporting SVG.');
  await document.fonts.ready;
  if (!isCurrent() || surface !== desktopSurface()) throw Error('The active view changed during export.');
  return withCleanDesk(surface, () => '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(serializeArtwork(surface)));
}
