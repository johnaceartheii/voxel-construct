/* Synthesized sound effects via Web Audio — no audio files needed.
 * Sounds must be unlocked by a user gesture (pointer lock click). */
(function () {
  'use strict';
  window.VC = window.VC || {};

  var ctx = null, master = null, noiseBuf = null;
  var muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      return false;
    }
  }

  function noise(dur, freq, gain, type) {
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur);
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur);
  }

  var SOUNDS = {
    dig: function (material) {
      noise(0.08, material === 'stone' ? 700 : 1100, 0.25);
    },
    break: function (material) {
      noise(0.18, material === 'stone' ? 500 : 900, 0.4);
      tone(140, 0.09, 'square', 0.07, 90);
    },
    place: function () {
      noise(0.07, 600, 0.3);
      tone(190, 0.06, 'square', 0.06);
    },
    step: function (material) {
      noise(0.05, material === 'stone' ? 500 : 350, 0.12);
    },
    eat: function () {
      noise(0.06, 900, 0.25);
      noise(0.06, 800, 0.25);
      tone(300, 0.05, 'square', 0.05, 250, 0.18);
    },
    hurt: function () {
      tone(320, 0.25, 'sawtooth', 0.18, 80);
    },
    explode: function () {
      noise(0.8, 300, 0.9);
      tone(60, 0.6, 'sawtooth', 0.3, 30);
    },
    craft: function () {
      tone(600, 0.06, 'square', 0.1);
      tone(900, 0.08, 'square', 0.09, null, 0.07);
    },
    chest: function () {
      tone(400, 0.1, 'triangle', 0.14);
      tone(600, 0.15, 'triangle', 0.11, null, 0.1);
    },
    pig: function () {
      tone(250, 0.12, 'sawtooth', 0.13, 180);
      tone(220, 0.1, 'sawtooth', 0.1, 160, 0.15);
    },
    zombie: function () {
      tone(90, 0.5, 'sawtooth', 0.1, 70);
    },
    creeper: function () {
      noise(1.2, 3000, 0.18, 'highpass');
    },
    mobHit: function () {
      noise(0.1, 700, 0.3);
    },
    click: function () {
      tone(500, 0.04, 'square', 0.07);
    }
  };

  VC.Sfx = {
    unlock: function () {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    play: function (name, arg) {
      if (muted || !ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      var f = SOUNDS[name];
      if (f) f(arg);
    },
    toggleMute: function () {
      muted = !muted;
      return muted;
    },
    isMuted: function () { return muted; }
  };
})();
