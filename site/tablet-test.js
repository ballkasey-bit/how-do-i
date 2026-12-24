import { mount } from './player.js';
const out = document.getElementById('out'); let ok = false;
const p = mount(document.getElementById('stage'), 'M7lc1UVf-VE', 0, { // YouTube's own developer demo video
  state() {}, time(t) { if (t > 1 && !ok) { ok = true; out.textContent = 'It works: videos play here.'; } },
  error: n => { out.textContent = `Player error ${n}. Tell Claude this number.`; }, silent: () => { out.textContent = 'Blocked: the player never answered.'; }, drift() {} });
document.getElementById('play').onclick = () => p.play();
setTimeout(() => { if (!ok && out.textContent === 'Testing…') out.textContent = 'The player loaded but no video has played. Tap Play. If nothing happens, video is blocked on this device.'; }, 15000);
