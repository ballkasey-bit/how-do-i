// Talks to the embedded player by postMessage, so nothing loads from youtube.com itself.
export const HOST = 'https://www.youtube-nocookie.com';
export function mount(stage, id, startAt, on) {
  const f = document.createElement('iframe');
  const q = new URLSearchParams({ enablejsapi: 1, origin: location.origin, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, autoplay: 1, start: Math.floor(startAt) });
  f.title = 'Video';
  f.allow = 'autoplay; encrypted-media; fullscreen';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  // No allow-popups or allow-top-navigation: links inside the player cannot open YouTube.
  f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
  f.src = `${HOST}/embed/${encodeURIComponent(id)}?${q}`;
  const post = m => f.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...m }), HOST);
  let heard = false, state = -1, length = 0;
  const hello = setInterval(() => heard ? clearInterval(hello) : post({ event: 'listening' }), 300);
  const silent = setTimeout(() => heard || on.silent(), 15000);
  const hear = e => {
    if (e.origin !== HOST || e.source !== f.contentWindow) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (!heard) { heard = true; clearTimeout(silent); for (const ev of ['onStateChange', 'onError']) post({ event: 'command', func: 'addEventListener', args: [ev] }); }
    if (m.event === 'onError') return on.error(Number(m.info));
    const i = m.event === 'onStateChange' ? { playerState: m.info } : m.info;
    if (!i || typeof i !== 'object') return;
    if (i.videoData?.video_id && i.videoData.video_id !== id) return on.drift();
    if (i.duration) length = i.duration;
    if (typeof i.playerState === 'number' && i.playerState !== state) { state = i.playerState; on.state(state); }
    if (typeof i.currentTime === 'number') on.time(i.currentTime, length);
  };
  addEventListener('message', hear);
  stage.append(f);
  const cmd = (func, ...args) => post({ event: 'command', func, args });
  return { play: () => cmd('playVideo'), pause: () => cmd('pauseVideo'), seek: t => cmd('seekTo', t, true), isPlaying: () => state === 1 || state === 3,
    remove() { clearInterval(hello); clearTimeout(silent); removeEventListener('message', hear); f.remove(); } };
}
