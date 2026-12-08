'use strict';

const chapters = [...document.querySelectorAll('.chapter')];
const tour = document.getElementById('overview');
function updateChapter() {
  const selected = chapters.filter(button => Number(button.dataset.time) <= tour.currentTime).at(-1);
  for (const button of chapters) {
    button.setAttribute('aria-current', String(button === selected));
  }
}
tour.addEventListener('timeupdate', updateChapter);
tour.addEventListener('seeked', updateChapter);
updateChapter();

const choices = document.getElementById('listen-select');
const player = document.getElementById('listen-compare');
const still = document.getElementById('listener-still');
const credit = document.getElementById('listener-caption');
let waiting = null;
choices.addEventListener('change', () => {
  const position = choices.elements.position.value;
  const instrument = choices.elements.source.value;
  const file = new URL('assets/listening/' + position + '_' + instrument + '.m4a', document.baseURI).href;
  const listener = position === 'cam45' ? 'Fixed listener' : 'Moving listener';
  waiting = { file, time: waiting?.time ?? player.currentTime,
              playing: waiting?.playing ?? (!player.paused && !player.ended) };
  player.src = file;
  still.src = 'stills/' + position + '.jpg';
  still.alt = 'Concert stage at 45 seconds from the ' + listener.toLowerCase();
  credit.textContent = listener + ' · ' + position + ' · 45 s';
  player.setAttribute('aria-label', listener + ', ' + instrument);
});
player.addEventListener('loadedmetadata', () => {
  if (!waiting || waiting.file !== player.currentSrc) return;
  const {time, playing} = waiting;
  waiting = null;
  player.currentTime = Math.min(time, player.duration);
  if (playing) player.play().catch(() => {});
});
document.addEventListener('play', event => {
  if (waiting && event.target !== player) waiting.playing = false;
}, true);

const backdrop = document.querySelector('.scenery');
backdrop.append(document.getElementById('reel-template').content.cloneNode(true));
const reel = document.getElementById('scene-reel');
const reelTools = document.querySelector('.reel-tools');
const toggleReel = document.getElementById('reel-toggle');
const sceneName = document.getElementById('reel-name');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let wantsReel = !reduceMotion.matches && !navigator.connection?.saveData;
reel.muted = true;
function setReelControls() {
  toggleReel.textContent = reel.paused ? 'Play' : 'Pause';
  toggleReel.setAttribute('aria-label', (reel.paused ? 'Play' : 'Pause') + ' background film');
}
const reelPlaylist = 'reel-1080p/index.m3u8';
let reelSource;
let hlsPlayer;
function playReelIfWanted() {
  if (wantsReel && !document.hidden) reel.play().catch(setReelControls);
}
function useCompatibilityClip() {
  if (reelSource === 'mp4') return;
  const time = reel.currentTime;
  reelSource = 'mp4';
  if (hlsPlayer) hlsPlayer.destroy();
  reel.src = 'immersive01-720p.mp4';
  if (time > 0) reel.addEventListener('loadedmetadata', () => { reel.currentTime = time; }, {once: true});
  playReelIfWanted();
}
function loadBackground() {
  if (location.protocol !== 'file:' && window.Hls?.isSupported()) {
    reelSource = 'hls';
    hlsPlayer = new Hls({maxBufferLength: 12, maxMaxBufferLength: 20, backBufferLength: 8});
    hlsPlayer.on(Hls.Events.MEDIA_ATTACHED, () => hlsPlayer.loadSource(reelPlaylist));
    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, playReelIfWanted);
    hlsPlayer.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) useCompatibilityClip(); });
    hlsPlayer.attachMedia(reel);
  } else if (location.protocol !== 'file:' && reel.canPlayType('application/vnd.apple.mpegurl')) {
    reelSource = 'native-hls';
    reel.addEventListener('error', useCompatibilityClip, {once: true});
    reel.src = reelPlaylist;
    playReelIfWanted();
  } else {
    useCompatibilityClip();
  }
}
function applyReelPlayback() {
  if (!wantsReel || document.hidden) reel.pause();
  else if (!reelSource) loadBackground();
  else playReelIfWanted();
}
toggleReel.addEventListener('click', () => {
  wantsReel = reel.paused;
  applyReelPlayback();
});
reduceMotion.addEventListener('change', () => {
  wantsReel = !reduceMotion.matches && !navigator.connection?.saveData;
  applyReelPlayback();
});
document.addEventListener('visibilitychange', applyReelPlayback);
reel.addEventListener('play', setReelControls);
reel.addEventListener('pause', setReelControls);
const reelChapters = ['Concert','Apartment','Gym','Mall','Street','Rural','Park','Snow'];
const sceneSeconds = 20;
function updateBackgroundScene() {
  const duration = Number.isFinite(reel.duration) ? reel.duration : Infinity;
  const time = Math.min(reel.currentTime, duration - 0.001);
  const index = Math.floor(Math.max(0, time) / sceneSeconds) % reelChapters.length;
  sceneName.textContent = reelChapters[index];
}
reel.addEventListener('timeupdate', updateBackgroundScene);
reel.addEventListener('seeked', updateBackgroundScene);
reelTools.hidden = false;
applyReelPlayback();

const soundSwitch = document.getElementById('reel-sound');
const switchText = soundSwitch.querySelector('span');
const foregroundMedia = [...document.querySelectorAll('audio,video')].filter(media => media !== reel);
let soundEnabled = false;
function syncSound() {
  const foregroundPlaying = foregroundMedia.some(media =>
    !media.paused && !media.ended && !media.muted && media.volume > 0);
  reel.muted = !soundEnabled || foregroundPlaying;
  soundSwitch.setAttribute('aria-pressed', String(soundEnabled));
  switchText.textContent = !soundEnabled ? 'Enable background sound'
    : foregroundPlaying ? 'Background sound on hold' : 'Mute background sound';
}
soundSwitch.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    for (const media of foregroundMedia) if (!media.paused && !media.muted) media.pause();
    wantsReel = true;
    syncSound();
    applyReelPlayback();
  } else {
    syncSound();
  }
});
for (const media of foregroundMedia) {
  for (const event of ['play','pause','ended','volumechange','emptied']) {
    media.addEventListener(event, syncSound);
  }
}
syncSound();
