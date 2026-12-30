// Interaction sounds are four tiny mono samples bundled with the offline UI.
// Create audio only from an interaction, never on startup. A timer alert has
// its own switch, independent of interface feedback and reduced motion.
const KitchenFX = (() => {
  let context;
  const buffers = new Map();
  const voices = new Map();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => db.motion && !reduced.matches;
  let previous, origin;
  function unlock() {
    try {
      if (!context) {
        const AudioEngine = window.AudioContext || window.webkitAudioContext;
        if (!AudioEngine) return;
        context = new AudioEngine({ latencyHint: 'interactive' });
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      /* Offline use without audio hardware remains supported. */
    }
  }
  function buffer(name) {
    if (buffers.has(name)) return buffers.get(name);
    const bytes = atob(SAMPLES[name].pcm);
    const sample = context.createBuffer(1, bytes.length / 2, SAMPLES[name].rate);
    const channel = sample.getChannelData(0);
    for (let i = 0; i < channel.length; i++) {
      const word = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8);
      channel[i] = (word >= 32768 ? word - 65536 : word) / 32768;
    }
    buffers.set(name, sample);
    return sample;
  }
  function silence(timer) {
    for (const [voice, isAlarm] of voices)
      if (timer === isAlarm) {
        try {
          voice.stop();
        } catch {}
        voices.delete(voice);
      }
  }
  function play(name, rate = 1, volume = 0.55, delay = 0, timer = false) {
    if (timer ? !db.timerSound : !db.sounds) return;
    try {
      unlock();
      if (!context || context.state === 'closed') return;
      if (!timer && voices.size >= 6) return;
      const voice = context.createBufferSource();
      const gain = context.createGain();
      voice.buffer = buffer(name);
      voice.playbackRate.value = rate;
      gain.gain.value = volume;
      voice.connect(gain).connect(context.destination);
      voices.set(voice, timer);
      voice.onended = () => {
        voices.delete(voice);
        voice.disconnect();
        gain.disconnect();
      };
      voice.start(context.currentTime + delay);
    } catch {
      /* The selection and the timer do not depend on sound. */
    }
  }
  function alarm() {
    play('bell', 1, 0.94, 0, true);
    play('bell', 1, 0.85, 0.45, true);
  }
  function draw() {
    silence(false);
    if (!motion()) {
      play('bowl', 1, 0.66);
      return;
    }
    play('shuffle', 1.09, 0.8);
    play('bowl', 1.08, 0.87, 0.39);
  }
  function pressed(el) {
    if ((db.sounds || db.timerSound) && context?.state !== 'running') unlock();
    origin = el?.closest('.tile,.suggest')?.querySelector('.art')?.getBoundingClientRect();
  }
  function animate(el, frames, ms = 300, delay = 0) {
    if (!el?.animate || !motion()) return;
    return el.animate(frames, {
      duration: ms,
      delay,
      fill: 'backwards',
      easing: 'cubic-bezier(.2,.7,.3,1)',
    });
  }
  function bounce(el) {
    animate(
      el,
      [
        { transform: 'scale(.78)' },
        { transform: 'scale(1.14)', offset: 0.52 },
        { transform: 'none' },
      ],
      320,
    );
  }
  // Animate a copy, so a second tap never has to wait for a moving target.
  function fly(target) {
    if (!origin || !motion() || !target || !target.animate) return false;
    const to = target.getBoundingClientRect();
    if (to.top < 0 || to.bottom > innerHeight || origin.width < 1 || !to.width) return false;
    const el = target.cloneNode(true);
    el.classList.add('flying-food');
    document.body.appendChild(el);
    el.style.width = to.width + 'px';
    el.style.left = to.left + 'px';
    el.style.top = to.top + 'px';
    const x = origin.left - to.left + (origin.width - to.width) / 2;
    const y = origin.top - to.top + (origin.height - to.height) / 2;
    const a = animate(
      el,
      [
        {
          transform:
            'translate(' +
            x +
            'px,' +
            y +
            'px) scale(' +
            Math.min(2, origin.width / to.width) +
            ')',
        },
        {
          transform:
            'translate(' + x * 0.56 + 'px,' + (y * 0.45 - 30) + 'px) rotate(-14deg) scale(1.35)',
          offset: 0.52,
        },
        { transform: 'none' },
      ],
      370,
    );
    if (!a) {
      el.remove();
      return false;
    }
    a.onfinish = a.oncancel = () => el.remove();
    animate(target, [{ opacity: 0 }, { opacity: 0, offset: 0.94 }, { opacity: 1 }], 370);
    return true;
  }
  function burst(el) {
    if (!motion() || !el?.animate) return;
    const r = el.getBoundingClientRect();
    for (let n = 0; n < 8; n++) {
      const dot = document.createElement('i');
      dot.className = 'love-spark';
      dot.setAttribute('aria-hidden', 'true');
      dot.style.left = r.left + r.width / 2 - 3 + 'px';
      dot.style.top = r.top + r.height / 2 - 3 + 'px';
      dot.style.background = n % 2 ? '#ffbd39' : '#ef6034';
      document.body.appendChild(dot);
      const a = (2 * Math.PI * n) / 8;
      const x = Math.cos(a),
        y = Math.sin(a);
      const anim = animate(
        dot,
        [
          { transform: 'translate(' + x * 9 + 'px,' + y * 9 + 'px) scale(.6)', opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { transform: 'translate(' + x * 37 + 'px,' + y * 37 + 'px) scale(.4)', opacity: 0 },
        ],
        540,
      );
      if (anim) anim.onfinish = anim.oncancel = () => dot.remove();
      else dot.remove();
    }
  }
  function afterRender() {
    const now = {
      level: levels.indexOf(prefs.level),
      page,
      step,
      sheet: drawer || modal,
      foods: [...db.selected],
      must: db.must.join('|'),
      favorites: db.favorites.length,
      locked,
      sounds: db.sounds,
      timerSound: db.timerSound,
      history: db.history.length,
      theme: db.dark,
      motion: db.motion,
    };
    const last = previous;
    previous = now;
    if (!last) return;
    if (last.sounds !== now.sounds) {
      if (db.sounds) play('plop', 1.08);
      else silence(false);
    }
    if (last.timerSound !== db.timerSound) {
      if (db.timerSound) play('bell', 1, 0.64, 0, true);
      else silence(true);
    }
    if (last.motion !== db.motion && !motion()) {
      for (const x of document.querySelectorAll('.flying-food,.love-spark')) x.remove();
    }
    if (last.theme !== db.dark) {
      if (android) location.href = 'cooknow://theme/' + (db.dark ? 'dark' : 'light');
      play('plop', db.dark ? 0.83 : 1.08, 0.48);
    }
    if (now.sheet && now.sheet !== last.sheet) {
      if (motion()) $('.sheet')?.classList.add('entering');
      if (now.sheet !== 'exhaust') play('plop', 0.86, 0.27);
    }
    if (last.level !== now.level) {
      const active = $('.difficulty [aria-pressed="true"]');
      if (active) {
        play('plop', 0.9 + now.level * 0.12, 0.46);
        bounce(active);
      }
    }
    const added = now.foods.filter((n) => !last.foods.includes(n));
    if (added.length) {
      play('plop', 1 + ((now.foods.length - 1) % 4) * 0.055, 0.72);
      if (!now.sheet && page === 'home') {
        const tags = document.querySelectorAll('.ingtag');
        for (const name of added) {
          const tag = tags[now.foods.indexOf(name)];
          const landed = added.length === 1 && fly(tag?.querySelector('.art'));
          animate(
            tag,
            [
              { transform: 'scale(.90)' },
              { transform: 'scale(1.06)', offset: 0.62 },
              { transform: 'none' },
            ],
            265,
            landed ? 250 : 0,
          );
        }
        bounce($('.selected-title b'));
      } else bounce($('.catalog .tile.checked:last-of-type .tick'));
    } else if (now.foods.length < last.foods.length) {
      play('plop', 0.72, 0.51);
      bounce($('.selected-title b'));
    } else if (last.must !== now.must && page === 'home') {
      play('bowl', 1.26, 0.42);
      bounce($('.ingtag.pinned svg'));
    }
    origin = null;
    if (now.favorites > last.favorites) {
      play('bowl', 1.26, 0.85);
      bounce($('.loved svg'));
      burst($('.loved'));
    } else if (now.favorites < last.favorites) play('plop', 0.8, 0.37);
    if (now.history > last.history) {
      play('bell', 1.1, 0.8);
      bounce($('.recipeRow .art'));
    }
    if (page === 'cook' && (last.page !== 'cook' || last.step !== step)) {
      play('plop', step < last.step ? 0.91 : 1.16, 0.38);
      const offset = last.page === 'cook' && step < last.step ? -34 : 34;
      for (const node of document.querySelectorAll('.stepimage,.large-instruction,.cook h1')) {
        animate(
          node,
          [
            { opacity: 0.28, transform: 'translateX(' + offset + 'px)' },
            { opacity: 1, transform: 'none' },
          ],
          280,
        );
      }
      animate($('.progress .doing'), [{ transform: 'scaleX(.25)' }, { transform: 'none' }], 270);
    } else if (page === 'detail' && locked && !last.locked) {
      play('plop', 1.06, 0.42);
      document.querySelectorAll('.stepRow').forEach((row, i) =>
        animate(
          row,
          [
            { opacity: 0.25, transform: 'translateY(13px)' },
            { opacity: 1, transform: 'none' },
          ],
          265,
          Math.min(i, 5) * 44,
        ),
      );
    } else if (last.page !== page && !$('.hero.pop')) {
      animate($('.phone > .main'), [{ opacity: 0.45 }, { opacity: 1 }], 215);
      bounce($('.tabs .current svg'));
    }
  }
  return { motion, pressed, afterRender, draw, alarm, unlock, play };
})();
