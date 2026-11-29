/* Narração em português com as vozes oferecidas pelo navegador. */
(function (root) {
  'use strict';
  const G = root.Game.prototype;

  const names = ['francisca', 'thalita', 'maria', 'yara', 'camila', 'luciana', 'fernanda', 'vitória', 'vitoria'];
  const firstName = voice => names.find(n => (voice.name + ' ' + voice.voiceURI).toLowerCase().includes(n));

  function priority(voice) {
    const name = voice.name + ' ' + voice.voiceURI;
    const microsoft = /microsoft/i.test(name);
    const brazil = /^pt[-_]br\b/i.test(voice.lang);
    const female = names.indexOf(firstName(voice));
    const base = brazil ? 0 : 50;
    if (female >= 0) return base + (microsoft ? 0 : 10) + female;
    return base + 30;
  }

  function preferred(voices, localOnly) {
    return voices.filter(v => /^pt\b|^pt_/i.test(v.lang) && (!localOnly || v.localService))
      .sort((a, b) => priority(a) - priority(b))[0];
  }

  G.initNarration = function () {
    const synth = root.speechSynthesis;
    if (!synth) return;
    const refresh = () => {
      const selected = preferred(synth.getVoices(), navigator.onLine === false);
      this.voiceName = selected && firstName(selected);
    };
    synth.addEventListener('voiceschanged', refresh);
    root.addEventListener('online', refresh);
    root.addEventListener('offline', refresh);
    refresh();
  };

  G.stopNarration = function () {
    clearTimeout(this.voiceTimer);
    this.voiceRequest = null;
    if (this.voiceReady) root.speechSynthesis?.removeEventListener('voiceschanged', this.voiceReady);
    root.speechSynthesis?.cancel();
  };

  G.narrate = function (text, delay = 0) {
    const synth = root.speechSynthesis;
    if (!synth || !root.SpeechSynthesisUtterance || !this.save.voice || document.hidden) return;
    this.stopNarration();
    const request = this.voiceRequest = {};
    const current = () => this.voiceRequest === request && this.save.voice && !document.hidden;
    const say = (voice, retry) => {
      if (!current()) return;
      const line = new root.SpeechSynthesisUtterance(text);
      line.lang = voice?.lang || 'pt-BR';
      if (voice) line.voice = voice;
      line.rate = 0.96;
      line.pitch = 1;
      line.onerror = event => {
        if (!current() || !retry || ['interrupted', 'canceled', 'not-allowed'].includes(event.error)) return;
        const local = preferred(synth.getVoices(), true);
        if (local && local !== voice) say(local, false);
      };
      synth.speak(line);
    };
    const begin = () => {
      if (!current()) return;
      const start = () => {
        if (!current()) return;
        clearTimeout(this.voiceTimer);
        if (this.voiceReady) synth.removeEventListener('voiceschanged', this.voiceReady);
        say(preferred(synth.getVoices(), navigator.onLine === false), true);
      };
      if (synth.getVoices().length) start();
      else {
        this.voiceReady = start;
        synth.addEventListener('voiceschanged', start);
        this.voiceTimer = setTimeout(start, 550);
      }
    };
    if (delay) this.voiceTimer = setTimeout(begin, delay);
    else begin();
  };
})(window);
