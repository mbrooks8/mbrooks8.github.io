// Every event Show that is a scene of its own (docs/event-packs.md, Show scenes): the year files' SCENES, each played
// through the kit (event-scenes-kit.js), which builds its [s], keeps its drawings as sprites and fades it out at the end.
// winfx-events.js asks here first; a Show with no scene is still a cloud of its drawings (eventShowBit).
import { EV_WINFX } from './event-packs.js';
import { playScene } from './event-scenes-kit.js';
import { peaked } from './event-scene-peaks.js';
import { SCENES as Y2027 } from './event-scenes-2027.js';
import { SCENES as Y2028 } from './event-scenes-2028.js';

export const EVENT_SCENES = { ...Y2027, ...Y2028 };

/** Show [id] as { ms, still, draw(ctx, t, env, fade) } (like winfx-scenes.js), or null when it has no scene. */
export function sceneShow(id) {
  const S = EV_WINFX.show[id], story = EVENT_SCENES[id];
  if (!S || typeof story !== 'function') return null;
  const scene = peaked(id, story); // (each scene's story, landed with a peak: event-scene-peaks.js)
  const ms = S.ms || 6500;
  return { ms, still: S.still || 3000, draw: (ctx, t, env, fade) => playScene(ctx, scene, t, ms, env, S, fade) };
}
