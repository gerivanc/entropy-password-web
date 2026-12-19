/*!
 * EntroPy Password Generator — Versão Web
 * Script da página: lógica do gerador, visualização Entropy Stream, UX de rolagem.
 * Toda a aleatoriedade vem de window.crypto.getRandomValues com amostragem
 * por rejeição (sem viés de módulo). Nada aqui envia dados a lugar nenhum —
 * cada senha é gerada e descartada localmente no navegador.
 */
(function () {
  'use strict';

  /* ----------------------------------------------------------------------
   * Conjuntos de caracteres (verificados em password_generator.py)
   *   Completo, com ambíguos : 26 + 26 + 10 + 29 = 91 caracteres
   *   Completo, sem ambíguos : 23 + 23 +  8 + 27 = 81 caracteres
   * -------------------------------------------------------------------- */
  var UPPER   = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var LOWER   = 'abcdefghijklmnopqrstuvwxyz';
  var DIGITS  = '0123456789';
  var SPECIAL = '!@#$%^&*()_+-=[]{}|;:,.<>?~`\\';
  var AMBIGUOUS = 'ILOilo01|`';

  function stripAmbiguous(pool) {
    var out = '';
    for (var i = 0; i < pool.length; i++) {
      if (AMBIGUOUS.indexOf(pool[i]) === -1) out += pool[i];
    }
    return out;
  }

  var UPPER_NA   = stripAmbiguous(UPPER);   // 23
  var LOWER_NA   = stripAmbiguous(LOWER);   // 23
  var DIGITS_NA  = stripAmbiguous(DIGITS);  // 8
  var SPECIAL_NA = stripAmbiguous(SPECIAL); // 27

  /* ----------------------------------------------------------------------
   * 20 modos predefinidos (Bloco I = 24 caracteres fixos, com ambíguos;
   * Bloco II = comprimentos variados, ambíguos removidos exceto no modo 12)
   * -------------------------------------------------------------------- */
  var PRESET_MODES = {
    1:  { length: 24, upper: false, lower: true,  digits: false, special: true,  avoid: false, label: 'Minúsculas + Especiais' },
    2:  { length: 24, upper: true,  lower: false, digits: false, special: true,  avoid: false, label: 'Maiúsculas + Especiais' },
    3:  { length: 24, upper: true,  lower: true,  digits: false, special: false, avoid: false, label: 'Maiúsculas + Minúsculas' },
    4:  { length: 24, upper: true,  lower: false, digits: true,  special: false, avoid: false, label: 'Maiúsculas + Dígitos' },
    5:  { length: 24, upper: false, lower: true,  digits: true,  special: false, avoid: false, label: 'Minúsculas + Dígitos' },
    6:  { length: 24, upper: false, lower: false, digits: true,  special: true,  avoid: false, label: 'Dígitos + Especiais' },
    7:  { length: 24, upper: true,  lower: true,  digits: true,  special: false, avoid: false, label: 'Maiúsculas + Minúsculas + Dígitos' },
    8:  { length: 24, upper: true,  lower: true,  digits: false, special: true,  avoid: false, label: 'Maiúsculas + Minúsculas + Especiais' },
    9:  { length: 24, upper: true,  lower: false, digits: true,  special: true,  avoid: false, label: 'Maiúsculas + Dígitos + Especiais' },
    10: { length: 24, upper: false, lower: true,  digits: true,  special: true,  avoid: false, label: 'Minúsculas + Dígitos + Especiais' },
    11: { length: 15, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    12: { length: 18, upper: true,  lower: true,  digits: true,  special: true,  avoid: false, label: 'Todos os tipos, com ambíguos' },
    13: { length: 20, upper: false, lower: true,  digits: true,  special: false, avoid: true,  label: 'Minúsculas + Dígitos, sem ambíguos' },
    14: { length: 20, upper: true,  lower: false, digits: true,  special: false, avoid: true,  label: 'Maiúsculas + Dígitos, sem ambíguos' },
    15: { length: 24, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    16: { length: 32, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    17: { length: 42, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    18: { length: 60, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    19: { length: 75, upper: true,  lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' },
    20: { length: 128, upper: true, lower: true,  digits: true,  special: true,  avoid: true,  label: 'Todos os tipos, sem ambíguos' }
  };

  /* ----------------------------------------------------------------------
   * Aleatoriedade criptograficamente segura — amostragem por rejeição, sem viés.
   * -------------------------------------------------------------------- */
  function getCryptoRandom(max) {
    if (max <= 0) return 0;
    var range = Math.ceil(Math.log2(max));
    var bytesNeeded = Math.ceil(range / 8) || 1;
    var mask = Math.pow(2, range) - 1;
    var arr = new Uint8Array(bytesNeeded);
    while (true) {
      window.crypto.getRandomValues(arr);
      var val = 0;
      for (var i = 0; i < bytesNeeded; i++) val = (val << 8) | arr[i];
      val = (val & mask) >>> 0;
      if (val < max) return val;
    }
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = getCryptoRandom(i + 1);
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  /**
   * Monta uma senha a partir das classes de caracteres selecionadas,
   * garantindo ao menos um caractere de cada classe ativada (embaralhamento
   * Fisher–Yates no final para que os caracteres garantidos não fiquem em
   * posições previsíveis).
   */
  function buildPassword(classes, length) {
    var pools = classes.map(function (c) { return c.pool; });
    var fullPool = pools.join('');
    if (!fullPool) return null;

    var chars = [];
    classes.forEach(function (c) {
      chars.push(c.pool[getCryptoRandom(c.pool.length)]);
    });
    while (chars.length < length) {
      chars.push(fullPool[getCryptoRandom(fullPool.length)]);
    }
    chars = shuffle(chars).slice(0, length);
    return { password: chars.join(''), poolSize: fullPool.length };
  }

  function classesFor(opts) {
    var avoid = !!opts.avoid;
    var list = [];
    if (opts.upper)   list.push({ key: 'upper',   pool: avoid ? UPPER_NA   : UPPER });
    if (opts.lower)   list.push({ key: 'lower',   pool: avoid ? LOWER_NA   : LOWER });
    if (opts.digits)  list.push({ key: 'digits',  pool: avoid ? DIGITS_NA  : DIGITS });
    if (opts.special) list.push({ key: 'special', pool: avoid ? SPECIAL_NA : SPECIAL });
    return list;
  }

  function entropyBits(poolSize, length) {
    return Math.log2(poolSize) * length;
  }

  function classify(bits) {
    if (bits < 75)   return { label: 'Abaixo do padrão', cls: 'weak' };
    if (bits < 100)  return { label: 'Forte', cls: 'ok' };
    if (bits < 150)  return { label: 'Muito forte', cls: 'ok' };
    if (bits < 200)  return { label: 'Extremamente forte', cls: 'great' };
    if (bits < 380)  return { label: 'Criptográfica', cls: 'great' };
    return { label: 'Ultra segura', cls: 'great' };
  }

  function countTypes(pw) {
    var up = 0, lo = 0, di = 0, sp = 0;
    for (var i = 0; i < pw.length; i++) {
      var ch = pw[i];
      if (/[A-Z]/.test(ch)) up++;
      else if (/[a-z]/.test(ch)) lo++;
      else if (/[0-9]/.test(ch)) di++;
      else sp++;
    }
    return { up: up, lo: lo, di: di, sp: sp };
  }

  /* ----------------------------------------------------------------------
   * Referências do DOM
   * -------------------------------------------------------------------- */
  var $ = function (id) { return document.getElementById(id); };

  var errorMsg   = $('errorMsg');
  var tabCustom  = $('tabCustom');
  var tabPreset  = $('tabPreset');
  var customCtrl = $('customCtrl');
  var modeCtrl   = $('modeCtrl');
  var customTgls = $('customTgls');
  var lengthRange = $('length');
  var lengthNum   = $('lengthNum');
  var presetBtns  = document.querySelectorAll('.ep-presets [data-len]');
  var ckUpper  = $('uppercase');
  var ckLower  = $('lowercase');
  var ckDigits = $('numbers');
  var ckSpecial = $('symbols');
  var ckAvoid  = $('avoid-ambiguous');
  var modeSelect = $('modeSelect');
  var modeHint   = $('modeHint');
  var generateBtn = $('generateBtn');
  var genCopyBtn  = $('genCopyBtn');
  var clearBtn    = $('clearBtn');

  var pwBadge = $('pwBadge');
  var pwText  = $('pwText');
  var pwCopy  = $('pwCopy');
  var meterFill = $('meterFill');
  var meterBits = $('meterBits');
  var entropyWarn = $('entropyWarn');

  var anaLength = $('anaLength');
  var anaUpper  = $('anaUpper');
  var anaLower  = $('anaLower');
  var anaDigits = $('anaDigits');
  var anaSpecial = $('anaSpecial');
  var anaEntropy = $('anaEntropy');

  var streamCanvas = $('streamCanvas');
  var streamFp  = $('streamFp');
  var streamPause = $('streamPause');

  var dock = $('dock');
  var dockPw = $('dockPw');
  var dockCopy = $('dockCopy');
  var dockGen = $('dockGen');

  var codeBlock = $('codeBlock');
  var codeCopy  = $('codeCopy');

  var activeTab = 'custom';
  var lastPassword = '';
  var lastPasswordTimer = null;

  // Respeita tanto a preferência de movimento reduzido do sistema operacional
  // quanto o alternador explícito "Animações: Desligadas" do painel de
  // acessibilidade compartilhado da marca gerivan.me.
  function prefersReducedMotion() {
    var osPref = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var brandPref = document.documentElement.getAttribute('data-gx-motion') === 'off';
    return !!osPref || brandPref;
  }

  /* ----------------------------------------------------------------------
   * Auxiliar de erro
   * -------------------------------------------------------------------- */
  function showError(msg) {
    if (!errorMsg) return;
    errorMsg.textContent = msg;
    errorMsg.hidden = false;
  }
  function clearError() {
    if (!errorMsg) return;
    errorMsg.hidden = true;
    errorMsg.textContent = '';
  }

  /* ----------------------------------------------------------------------
   * Abas
   * -------------------------------------------------------------------- */
  function setTab(tab) {
    activeTab = tab;
    var isCustom = tab === 'custom';
    tabCustom.setAttribute('aria-selected', String(isCustom));
    tabPreset.setAttribute('aria-selected', String(!isCustom));
    customCtrl.hidden = !isCustom;
    if (customTgls) customTgls.hidden = !isCustom;
    modeCtrl.hidden = isCustom;
    generateBtn.innerHTML = isCustom
      ? 'Gerar <span aria-hidden="true">🔐</span>'
      : 'Gerar modo <span aria-hidden="true">🔐</span>';
    clearError();
  }
  if (tabCustom && tabPreset) {
    tabCustom.addEventListener('click', function () { setTab('custom'); });
    tabPreset.addEventListener('click', function () { setTab('preset'); });
  }

  /* ----------------------------------------------------------------------
   * Controle deslizante / campo numérico / atalhos de comprimento
   * -------------------------------------------------------------------- */
  // Controla o preenchimento do slider (--p, lido pelo gradiente da trilha
  // no CSS) a partir do valor atual — antes nunca era definido, então a
  // trilha no WebKit sempre mostrava o valor padrão do CSS (20% fixo),
  // não importa o comprimento real, daí a barra parecer apagada/sem vida.
  function rangePct(v) {
    return ((v - 15) / (128 - 15) * 100).toFixed(1) + '%';
  }

  function setLength(v) {
    v = Math.max(15, Math.min(128, parseInt(v, 10) || 15));
    lengthRange.value = String(v);
    lengthRange.style.setProperty('--p', rangePct(v));
    lengthNum.value = String(v);
    presetBtns.forEach(function (b) {
      b.setAttribute('aria-pressed', String(parseInt(b.dataset.len, 10) === v));
    });
  }
  if (lengthRange) lengthRange.addEventListener('input', function () { setLength(this.value); });
  // Digitar no campo numérico não pode ser limitado/sobrescrito a cada
  // tecla — isso impedia limpar o campo e digitar um novo valor (apagar
  // "72" fazia o campo voltar instantaneamente para "15", brigando com
  // cada tecla seguinte). Enquanto o usuário digita, só o preenchimento/
  // posição do slider e o destaque dos atalhos acompanham um valor válido
  // ao vivo; o próprio campo só é normalizado (limitado entre 15 e 128)
  // quando a digitação termina, ao perder o foco ou pressionar Enter.
  if (lengthNum) {
    lengthNum.addEventListener('input', function () {
      var n = parseInt(lengthNum.value, 10);
      if (isNaN(n)) return;
      var clamped = Math.max(15, Math.min(128, n));
      lengthRange.value = String(clamped);
      lengthRange.style.setProperty('--p', rangePct(clamped));
      presetBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(parseInt(b.dataset.len, 10) === clamped));
      });
    });
    var commitLengthNum = function () { setLength(lengthNum.value); };
    lengthNum.addEventListener('blur', commitLengthNum);
    lengthNum.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { commitLengthNum(); }
    });
  }
  presetBtns.forEach(function (b) {
    b.addEventListener('click', function () { setLength(b.dataset.len); });
  });

  /* ----------------------------------------------------------------------
   * Dica do modo predefinido
   * -------------------------------------------------------------------- */
  if (modeSelect) {
    modeSelect.addEventListener('change', function () {
      var m = PRESET_MODES[modeSelect.value];
      if (m && modeHint) {
        modeHint.textContent = m.label + ' — ' + m.length + ' caracteres' + (m.avoid ? ', sem caracteres ambíguos.' : ', caracteres ambíguos incluídos.');
      }
    });
  }

  /* ----------------------------------------------------------------------
   * Geração
   * -------------------------------------------------------------------- */
  function renderPassword(password, poolSize) {
    lastPassword = password;
    var bits = entropyBits(poolSize, password.length);
    var strength = classify(bits);
    var counts = countTypes(password);

    pwText.textContent = password;
    pwText.classList.remove('empty');
    pwBadge.textContent = strength.label;
    pwBadge.className = 'ep-pw-badge ' + strength.cls;

    var pct = Math.max(2, Math.min(100, Math.round((bits / 400) * 100)));
    meterFill.dataset.pct = String(pct);
    meterBits.textContent = bits.toFixed(2).replace('.', ',') + ' bits';
    entropyWarn.hidden = bits >= 75;

    anaLength.textContent = String(password.length);
    anaUpper.textContent = String(counts.up);
    anaLower.textContent = String(counts.lo);
    anaDigits.textContent = String(counts.di);
    anaSpecial.textContent = String(counts.sp);
    anaEntropy.textContent = bits.toFixed(2).replace('.', ',');

    if (dockPw) dockPw.textContent = password.length > 18 ? password.slice(0, 18) + '…' : password;

    updateStreamFingerprint(password, bits);
    scheduleMemoryClear();
  }

  function generateFromCustom() {
    var opts = {
      upper: ckUpper.checked,
      lower: ckLower.checked,
      digits: ckDigits.checked,
      special: ckSpecial.checked,
      avoid: ckAvoid.checked
    };
    if (!opts.upper && !opts.lower && !opts.digits && !opts.special) {
      showError('Selecione pelo menos um tipo de caractere.');
      return;
    }
    var length = parseInt(lengthNum.value, 10) || 72;
    if (length < 15 || length > 128) {
      showError('O comprimento deve estar entre 15 e 128 caracteres.');
      return;
    }
    clearError();
    var classes = classesFor(opts);
    var result = buildPassword(classes, length);
    if (!result) { showError('Não foi possível criar uma senha com as opções selecionadas.'); return; }
    renderPassword(result.password, result.poolSize);
  }

  function generateFromPreset() {
    var mode = PRESET_MODES[modeSelect.value];
    if (!mode) { showError('Selecione um modo válido.'); return; }
    clearError();
    var classes = classesFor(mode);
    var result = buildPassword(classes, mode.length);
    if (!result) { showError('Não foi possível criar uma senha para este modo.'); return; }
    renderPassword(result.password, result.poolSize);
  }

  function generate() {
    if (activeTab === 'custom') generateFromCustom();
    else generateFromPreset();
  }

  if (generateBtn) generateBtn.addEventListener('click', generate);
  if (dockGen) dockGen.addEventListener('click', generate);

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      lastPassword = '';
      pwText.textContent = 'Sua senha gerada vai aparecer aqui';
      pwText.classList.add('empty');
      pwBadge.textContent = '—';
      pwBadge.className = 'ep-pw-badge';
      meterFill.dataset.pct = '2';
      meterBits.textContent = '0 bits';
      entropyWarn.hidden = true;
      [anaLength, anaUpper, anaLower, anaDigits, anaSpecial, anaEntropy].forEach(function (n) { n.textContent = '–'; });
      if (dockPw) dockPw.textContent = '—';
      clearError();
    });
  }

  /* ----------------------------------------------------------------------
   * Copiar (Clipboard API com fallback execCommand) + limpeza em memória
   * -------------------------------------------------------------------- */
  var pwBox = $('pwBox');
  function doCopy(btn) {
    if (!lastPassword) return;
    var done = function (ok) {
      if (!btn) return;
      var original = btn.getAttribute('data-label') || btn.innerHTML;
      btn.setAttribute('data-label', original);
      btn.innerHTML = btn === pwCopy
        // icon-only copy button inside the password box (DNAPass layout)
        ? (ok ? '<span aria-hidden="true">✓</span><span class="sr">Copiado</span>' : '<span aria-hidden="true">⚠</span><span class="sr">Falhou</span>')
        : (ok ? '✓ Copiado' : '⚠ Falhou');
      window.setTimeout(function () { btn.innerHTML = original; }, 1600);
      if (ok && pwBox) {
        pwBox.classList.remove('copied');
        void pwBox.offsetWidth; // reinicia a animação
        pwBox.classList.add('copied');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastPassword).then(function () { done(true); }, function () { done(false); });
    } else {
      try {
        var ta = document.createElement('textarea');
        ta.value = lastPassword;
        ta.setAttribute('readonly', '');
        ta.className = 'ep-cpy-ta';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done(true);
      } catch (e) { done(false); }
    }
  }
  if (pwCopy) pwCopy.addEventListener('click', function () { doCopy(pwCopy); });
  if (genCopyBtn) genCopyBtn.addEventListener('click', function () { doCopy(genCopyBtn); });
  if (dockCopy) dockCopy.addEventListener('click', function () { doCopy(dockCopy); });

  // Limpa a cópia da senha na página da memória um curto período após ela
  // deixar de ser usada ativamente, e imediatamente se a aba ficar oculta.
  function scheduleMemoryClear() {
    if (lastPasswordTimer) window.clearTimeout(lastPasswordTimer);
    lastPasswordTimer = window.setTimeout(function () { lastPassword = ''; }, 120000);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { /* mantém o valor, mas reduz o tempo de vida restante */
      if (lastPasswordTimer) window.clearTimeout(lastPasswordTimer);
      lastPasswordTimer = window.setTimeout(function () { lastPassword = ''; }, 15000);
    }
  });

  /* ----------------------------------------------------------------------
   * Atalhos de teclado: G gera, C copia (ignorados ao digitar em um campo)
   * -------------------------------------------------------------------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.key === 'g' || e.key === 'G') generate();
    if (e.key === 'c' || e.key === 'C') doCopy(pwCopy);
  });

  /* ----------------------------------------------------------------------
   * Exemplo de código Python — botão de copiar
   * -------------------------------------------------------------------- */
  if (codeCopy && codeBlock) {
    codeCopy.addEventListener('click', function () {
      var text = codeBlock.innerText;
      var original = codeCopy.innerHTML;
      var finish = function (ok) {
        codeCopy.innerHTML = ok ? '✓ Copiado' : '⚠ Falhou';
        window.setTimeout(function () { codeCopy.innerHTML = original; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(false); });
      } else {
        finish(false);
      }
    });
  }

  /* ----------------------------------------------------------------------
   * Entropy Stream — visualização cosmética em canvas (estilo code-rain),
   * presa à paleta ciano / verde-brilhante estilo terminal da página.
   * -------------------------------------------------------------------- */
  (function entropyStream() {
    if (!streamCanvas) return;
    var ctx = streamCanvas.getContext('2d');
    var cols = [];
    var fontSize = 14;
    var charset = '01' + UPPER + DIGITS + '!@#$%&*';
    var paused = false;
    var reduceMotion = prefersReducedMotion();

    function resize() {
      var rect = streamCanvas.parentElement.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      streamCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
      streamCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
      // O CSS (.ep-stream canvas { width:100%; height:100% }) cuida do
      // tamanho de exibição — aqui só é definida a resolução do bitmap, sem
      // nenhum estilo inline (mantendo o CSP limpo, style-src 'self').
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.max(8, Math.floor(rect.width / fontSize));
      cols = new Array(n).fill(0).map(function () { return Math.random() * -40; });
    }

    function tick() {
      if (!paused) {
        var rect = streamCanvas.getBoundingClientRect();
        ctx.fillStyle = 'rgba(2,6,10,0.18)';
        ctx.fillRect(0, 0, rect.width, rect.height);
        ctx.font = fontSize + 'px "JetBrains Mono", monospace';
        for (var i = 0; i < cols.length; i++) {
          var ch = charset[getCryptoRandom(charset.length)];
          var useGreen = (i + Math.floor(cols[i])) % 7 === 0;
          ctx.fillStyle = useGreen ? 'rgba(43,255,154,0.9)' : 'rgba(62,230,255,0.85)';
          ctx.fillText(ch, i * fontSize, cols[i] * fontSize);
          if (cols[i] * fontSize > rect.height && Math.random() > 0.975) cols[i] = 0;
          cols[i]++;
        }
      }
      window.requestAnimationFrame(tick);
    }

    if (streamPause) {
      streamPause.addEventListener('click', function () {
        paused = !paused;
        streamPause.setAttribute('aria-pressed', String(paused));
        streamPause.innerHTML = paused ? '▶ retomar' : '❙❙ pausar';
      });
    }

    window.addEventListener('resize', resize, { passive: true });
    resize();
    if (!reduceMotion) window.requestAnimationFrame(tick);
    else paused = true;
  })();

  function updateStreamFingerprint(password, bits) {
    if (!streamFp) return;
    // Impressão puramente cosmética, derivada de bytes aleatórios frescos —
    // nunca derivada dos caracteres reais da senha, nunca transmitida.
    var bytes = new Uint8Array(4);
    window.crypto.getRandomValues(bytes);
    var hex = Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    streamFp.textContent = 'última leitura 0x' + hex + ' — ' + bits.toFixed(1).replace('.', ',') + ' bits de entropia fresca (' + password.length + ' caracteres)';
  }

  /* ----------------------------------------------------------------------
   * Canvas de partículas ambientes (#fx) — mesmo efeito de constelação do
   * fundo compartilhado da marca, mantido local para não exigir outro ativo.
   * -------------------------------------------------------------------- */
  (function ambientParticles() {
    var fx = $('fx');
    if (!fx) return;
    if (prefersReducedMotion()) return;
    var ctx = fx.getContext('2d');
    var pts = [];
    var N = Math.min(70, Math.floor((window.innerWidth * window.innerHeight) / 22000));

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      fx.width = window.innerWidth * dpr;
      fx.height = window.innerHeight * dpr;
      // O CSS (#fx { width:100%; height:100% }) cobre o tamanho de exibição.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function seed() {
      pts = [];
      for (var i = 0; i < N; i++) {
        pts.push({
          x: Math.random() * window.innerWidth,
          y: Math.random() * window.innerHeight,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25
        });
      }
    }
    function frame() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > window.innerWidth) p.vx *= -1;
        if (p.y < 0 || p.y > window.innerHeight) p.vy *= -1;
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j];
          var dx = p.x - q.x, dy = p.y - q.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 130) {
            ctx.strokeStyle = 'rgba(62,230,255,' + (0.12 * (1 - d / 130)) + ')';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(43,255,154,0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      window.requestAnimationFrame(frame);
    }
    window.addEventListener('resize', function () { resize(); seed(); }, { passive: true });
    resize(); seed();
    window.requestAnimationFrame(frame);
  })();

  /* ----------------------------------------------------------------------
   * Revelação ao rolar para as seções de conteúdo
   * -------------------------------------------------------------------- */
  (function reveal() {
    var els = document.querySelectorAll('.ep-reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ----------------------------------------------------------------------
   * Trilha lateral — destaque da seção ativa
   * -------------------------------------------------------------------- */
  (function rail() {
    var rail = document.querySelector('.ep-rail');
    if (!rail) return;
    var links = Array.prototype.slice.call(rail.querySelectorAll('a[href^="#"]'));
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = links.find(function (a) { return a.getAttribute('href') === '#' + entry.target.id; });
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach(function (a) { a.removeAttribute('aria-current'); });
          link.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  })();

  /* ----------------------------------------------------------------------
   * Visibilidade do dock móvel (oculto perto do topo, exibido após rolar)
   * -------------------------------------------------------------------- */
  if (dock) {
    var showDock = function () {
      dock.classList.toggle('show', window.scrollY > 320);
    };
    window.addEventListener('scroll', showDock, { passive: true });
    showDock();
  }

  /* ----------------------------------------------------------------------
   * Inicialização
   * -------------------------------------------------------------------- */
  setLength(72);
  setTab('custom');
  generate();
})();
