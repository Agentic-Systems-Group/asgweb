// A timeline in seconds. Every frame, including a seek, derives from this clock.
const byId = id => document.getElementById(id);
const dialog = byId('cinema');
const canvas = dialog.querySelector('canvas');
const context = canvas.getContext('2d', { alpha:false });
const title = dialog.querySelector('.cinema-title');
const range = byId('position'), duration = Number(range.max);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const shots = [
  [0, 4.6, 'We stand at the advent of the Singularity.'],
  [5, 9, 'Think of something you gave up on.'],
  [9.3, 12.9, 'What did you tell yourself?'],
  [13.35, 16.1, 'That would take years.'],
  [16.15, 18.45, 'You don’t have enough time.'],
  [18.5, 20.4, 'You’d need a whole team.'],
  [20.45, 22.05, 'You can’t do that alone.'],
  [22.1, 23.4, 'You don’t know how.'],
  [23.45, 24.65, 'Who will maintain it?'],
  [24.7, 25.85, 'Is it even worth it?'],
  [31.6, 39, 'Everything is possible.'],
];
const clamp = n => Math.max(0,Math.min(1,n));
const ease = n => clamp(n)**2 * (3 - 2*clamp(n));
const sky = new Image();
let seed = 347;
function random() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
const stars = Array.from({length:2300}, () => {
  const angle = random()*Math.PI*2, radius = Math.sqrt(random());
  return [radius*Math.cos(angle),radius*Math.sin(angle),random(),random()];
});
let time = 0, anchor, frame, running = false, audio, gain, muted = true;
function score() {
  if (!gain) return;
  const volume = ease(time/3) * (1-ease((time-25.64)/0.2)) + ease((time-28.5)/3)*(1-ease((time-36)/3));
  gain.gain.setTargetAtTime(muted || !running ? 0 : volume*.09, audio.currentTime, .03);
}
byId('sound').onclick = async () => {
  if (!audio) {
    audio = new AudioContext();
    gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(audio.destination);
    for (const frequency of [73.42,110,146.83,220.3,277.18,329.63]) {
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.frequency.value = frequency;
      level.gain.value = 65 / frequency;
      tone.connect(level).connect(gain);
      tone.start();
    }
  }
  await audio.resume();
  muted = !muted;
  byId('sound').textContent = muted ? 'Sound off' : 'Sound on';
  score();
};
function resize() {
  const ratio = Math.min(devicePixelRatio,1.5,1920/innerWidth);
  canvas.width = Math.round(dialog.clientWidth*ratio);
  canvas.height = Math.round(dialog.clientHeight*ratio);
  paint();
}
function paint() {
  const w = canvas.width, h = canvas.height;
  const t = time, motion = !reduce.matches;
  const speed = ease((t-12)/14);
  const after = t>=28;
  context.fillStyle = '#000';
  context.fillRect(0,0,w,h);
  if (t<25.86 && sky.naturalWidth) {
    const scale = Math.max(w/1600,h/1150)*(motion ? 1+t*.022+speed*2 : 1.3);
    context.globalAlpha = (.58-.38*speed)*(1-ease((t-24)/1.8));
    context.drawImage(sky,w*.5-scale*1699,h*.5-scale*662,scale*2400,scale*1350);
  }
  if (after) {
    const radius = Math.min(w,h)*(.02+.94*ease((t-28)/5));
    const light = context.createRadialGradient(w/2,h/2,0,w/2,h/2,radius);
    light.addColorStop(0,'#fff6df');
    light.addColorStop(.09,'#fcba82');
    light.addColorStop(.38,'#506c9f');
    light.addColorStop(1,'#070a10');
    context.globalAlpha = ease((t-28)/.55)*(.94-.78*ease((t-29.5)/2.5));
    context.fillStyle=light;
    context.fillRect(0,0,w,h);
  }
  const reveal = after ? ease((t-28.7)/3.4) : 1-ease((t-25.48)/.37);
  if (reveal>0) {
    const age = motion ? (after ? (t-28)*.026 : t*.012 + speed**3*1.4) : 0;
    const spread = after && motion ? .006+reveal : 1;
    const depth = Math.hypot(w,h)*.5*spread;
    for (const [x,y,z,lum] of stars) {
      const d = .04+((z+100-age)%1);
      const X = x*depth/d, Y=y*depth/d;
      if (Math.abs(X)>w/2 || Math.abs(Y)>h/2) continue;
      const size = Math.max(.6,(1.6-d)*lum*lum*w/1150);
      context.globalAlpha = (.18+.8*lum)*reveal;
      context.fillStyle = lum>.83 ? '#fff1d7' : '#c6dcff';
      context.fillRect(X+w/2,Y+h/2,size,size);
      if (!after && motion && speed>.12) {
        context.strokeStyle = context.fillStyle;
        context.lineWidth = size*.64;
        context.beginPath();
        context.moveTo(w/2+X,h/2+Y);
        context.lineTo(w/2+X*(1+speed**4*.29),h/2+Y*(1+speed**4*.29));
        context.stroke();
      }
    }
  }
  context.globalAlpha = 1;
  const shot = shots.find(([a,b]) => t>=a && t<=b);
  const words = shot?.[2] || '';
  if (words!==title.textContent) title.textContent = words;
  if (shot) {
    const fade = Math.min((shot[1]-shot[0])/6,.72);
    title.style.opacity = String(Math.min(ease((t-shot[0])/fade),after?1:ease((shot[1]-t)/fade)));
    title.style.transform = motion ? 'scale('+(1+.038*(t-shot[0]))+')' : '';
  }
  range.value = t.toFixed(1);
  byId('elapsed').value = '0:'+String(Math.floor(t)).padStart(2,'0');
  score();
}
function tick(stamp) {
  time = Math.min(duration,Math.max(0,(stamp-anchor)/1000));
  paint();
  if (time>=duration) pause();
  else frame = requestAnimationFrame(tick);
}
function play() {
  if (time>=duration) time=0;
  anchor = performance.now()-time*1000;
  running=true;
  byId('pause').textContent='Pause';
  frame=requestAnimationFrame(tick);
}
function pause() {
  running=false;
  cancelAnimationFrame(frame);
  byId('pause').textContent=time>=duration?'Replay':'Play';
  score();
}
byId('pause').onclick = () => running ? pause() : play();
range.oninput = () => {
  time=Number(range.value);
  anchor=performance.now()-time*1000;
  paint();
  if (!running) pause();
};
document.querySelector('[data-play]').onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  if (!sky.src) sky.src=innerWidth>900?'/advent-2400.webp':'/advent-1200.webp';
  time=0;
  dialog.showModal();
  resize();
  play();
};
dialog.querySelector('.close').onclick=()=>dialog.close();
dialog.querySelector('.transcript').onclick=()=>dialog.close();
dialog.onclose=()=>{
  pause();
  if (audio) audio.close();
  audio=gain=null;
  muted=true;
  byId('sound').textContent='Sound off';
};
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
window.addEventListener('resize',()=>{ if(dialog.open) resize(); });
function transcript() {
  const details = byId('transcript');
  if (location.hash==='#transcript' && details) details.open=true;
}
window.addEventListener('hashchange',transcript);
transcript();
