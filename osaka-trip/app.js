(function () {
  'use strict';

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 1900);
  }

  /* ---------- Google Maps links + Japanese copy buttons ---------- */
  function placeNameOf(el) {
    var holder = el.closest ? el.closest('[data-ja]') : null;
    return holder ? holder.getAttribute('data-ja') : '';
  }

  document.querySelectorAll('a.map').forEach(function (a) {
    var name = placeNameOf(a);
    if (!name) return;
    a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name);
    a.target = '_blank';
    a.rel = 'noopener';
  });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });
  }

  document.querySelectorAll('button.jp-copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = placeNameOf(btn);
      if (!name) return;
      copyText(name).then(function () {
        showToast('일본어 복사 완료: ' + name);
      }).catch(function () {
        showToast('복사 실패 — 일본어 원문을 길게 눌러 직접 복사해 주세요');
      });
    });
  });

  /* ---------- Place search (Korean + Japanese) ---------- */
  var searchInput = document.getElementById('placeSearch');
  var searchEmpty = document.getElementById('searchEmpty');
  var placeGroups = Array.prototype.slice.call(document.querySelectorAll('#places .place-group'));

  function normalizeSearch(text) {
    return (text || '').toLowerCase().replace(/\s+/g, '');
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      var raw = searchInput.value.trim();
      var tokens = raw ? raw.toLowerCase().split(/\s+/).map(normalizeSearch).filter(Boolean) : [];
      var anyShown = false;
      placeGroups.forEach(function (group) {
        var rows = Array.prototype.slice.call(group.querySelectorAll('.place-row'));
        var groupShown = false;
        rows.forEach(function (row) {
          var hay = normalizeSearch(
            row.textContent + ' ' +
            (row.getAttribute('data-ja') || '') + ' ' +
            (row.getAttribute('data-ko') || '')
          );
          var match = tokens.every(function (t) { return hay.indexOf(t) !== -1; });
          row.hidden = !match;
          if (match) groupShown = true;
        });
        group.hidden = !groupShown;
        if (groupShown) anyShown = true;
      });
      if (searchEmpty) searchEmpty.hidden = anyShown;
    });
  }

  /* ---------- Sticky nav active state ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  var sections = navLinks
    .map(function (a) { return document.querySelector(a.getAttribute('href')); })
    .filter(Boolean);

  function setActive(id) {
    navLinks.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + id);
    });
  }

  if ('IntersectionObserver' in window && sections.length) {
    var visible = {};
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        visible[entry.target.id] = entry.isIntersecting;
      });
      for (var i = 0; i < sections.length; i++) {
        if (visible[sections[i].id]) {
          setActive(sections[i].id);
          break;
        }
      }
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (sec) { observer.observe(sec); });
  }

  navLinks.forEach(function (a) {
    a.addEventListener('click', function () {
      setActive(a.getAttribute('href').slice(1));
    });
  });

  /* ---------- Checklist with localStorage ---------- */
  var STORAGE_KEY = 'osaka-trip-checklist-v1';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('#checklist input[type="checkbox"]'));
  var bar = document.getElementById('progressBar');
  var label = document.getElementById('progressLabel');
  var resetBtn = document.getElementById('resetChecklist');

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable — still works for this session */ }
  }

  function updateProgress() {
    var done = boxes.filter(function (b) { return b.checked; }).length;
    var total = boxes.length;
    if (label) label.textContent = done + ' / ' + total;
    if (bar) bar.style.width = total ? Math.round((done / total) * 100) + '%' : '0%';
  }

  var state = loadState();
  boxes.forEach(function (box) {
    var key = box.getAttribute('data-key');
    if (state[key]) box.checked = true;
    box.addEventListener('change', function () {
      state[key] = box.checked;
      if (!box.checked) delete state[key];
      saveState(state);
      updateProgress();
    });
  });
  updateProgress();

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      if (!window.confirm('체크한 항목을 모두 지울까요?')) return;
      boxes.forEach(function (box) { box.checked = false; });
      state = {};
      saveState(state);
      updateProgress();
      showToast('체크리스트를 비웠습니다');
    });
  }

  /* ---------- JPY ↔ KRW exchange calculator ---------- */
  var calcRateInput = document.getElementById('rateInput');
  var jpyInput = document.getElementById('jpyInput');
  var krwInput = document.getElementById('krwInput');
  var jpyResult = document.getElementById('jpyResult');
  var krwResult = document.getElementById('krwResult');
  var rateReset = document.getElementById('rateReset');
  var rateNote = document.getElementById('rateNote');
  var calcClear = document.getElementById('calcClear');
  var quickBtns = Array.prototype.slice.call(document.querySelectorAll('.calc-quick .chip-btn[data-jpy]'));

  if (calcRateInput && jpyInput && krwInput) {
    var RATE_KEY = 'osaka-trip-rate-per-100yen-v1';
    var DEFAULT_RATE = 823.65;
    var BASE_NOTE = '2026-12-28 KB국민은행 매매기준율 참고';
    var rate = DEFAULT_RATE;
    var lastSource = 'jpy';

    try {
      var savedRate = window.localStorage.getItem(RATE_KEY);
      if (savedRate !== null) {
        var parsedRate = parseFloat(String(savedRate).replace(/[^0-9.]/g, ''));
        if (isFinite(parsedRate) && parsedRate > 0) rate = parsedRate;
      }
    } catch (e) { /* storage unavailable — use default rate */ }

    function parseDigits(str) {
      return (str || '').replace(/[^0-9]/g, '');
    }

    function parseRate(str) {
      var cleaned = (str || '').replace(/[^0-9.]/g, '');
      if (!cleaned || cleaned === '.') return null;
      var value = parseFloat(cleaned);
      return isFinite(value) && value > 0 ? value : null;
    }

    function fmtInt(n) {
      var rounded = Math.round(n);
      return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function formatRate(v) {
      return String(Math.round(v * 100) / 100);
    }

    function isDefaultRate() {
      return Math.abs(rate - DEFAULT_RATE) < 0.0001;
    }

    function updateRateNote() {
      if (!rateNote) return;
      if (isDefaultRate()) {
        rateNote.innerHTML = '기본 환율 <strong>100엔 = 823.65원</strong> (8.2365원/엔) · ' + BASE_NOTE;
      } else {
        rateNote.innerHTML = '내 환율 <strong>100엔 = ' + formatRate(rate) + '원</strong> 저장됨 · 기본 100엔 = 823.65원 (' + BASE_NOTE + ')';
      }
    }

    function clearQuickActive() {
      quickBtns.forEach(function (b) { b.classList.remove('active'); });
    }

    function recalcFromJpy() {
      var digits = parseDigits(jpyInput.value);
      if (!digits) {
        krwInput.value = '';
        if (jpyResult) jpyResult.textContent = '—';
        if (krwResult) krwResult.textContent = '—';
        return;
      }
      var jpy = parseInt(digits, 10);
      var krw = Math.round(jpy * rate / 100);
      krwInput.value = fmtInt(krw);
      if (jpyResult) jpyResult.textContent = '≈ ' + fmtInt(krw) + ' 원';
      if (krwResult) krwResult.textContent = '≈ ¥' + fmtInt(jpy);
    }

    function recalcFromKrw() {
      var digits = parseDigits(krwInput.value);
      if (!digits) {
        jpyInput.value = '';
        if (jpyResult) jpyResult.textContent = '—';
        if (krwResult) krwResult.textContent = '—';
        return;
      }
      var krw = parseInt(digits, 10);
      var jpy = Math.round(krw * 100 / rate);
      jpyInput.value = fmtInt(jpy);
      if (krwResult) krwResult.textContent = '≈ ¥' + fmtInt(jpy);
      if (jpyResult) jpyResult.textContent = '≈ ' + fmtInt(krw) + ' 원';
    }

    function recalcFromSource() {
      if (lastSource === 'krw' && parseDigits(krwInput.value)) recalcFromKrw();
      else if (parseDigits(jpyInput.value)) recalcFromJpy();
      else if (parseDigits(krwInput.value)) recalcFromKrw();
    }

    jpyInput.addEventListener('input', function () {
      lastSource = 'jpy';
      clearQuickActive();
      recalcFromJpy();
    });
    jpyInput.addEventListener('focus', function () {
      var digits = parseDigits(jpyInput.value);
      if (digits) jpyInput.value = digits;
    });
    jpyInput.addEventListener('blur', function () {
      var digits = parseDigits(jpyInput.value);
      if (digits) jpyInput.value = fmtInt(parseInt(digits, 10));
    });

    krwInput.addEventListener('input', function () {
      lastSource = 'krw';
      clearQuickActive();
      recalcFromKrw();
    });
    krwInput.addEventListener('focus', function () {
      var digits = parseDigits(krwInput.value);
      if (digits) krwInput.value = digits;
    });
    krwInput.addEventListener('blur', function () {
      var digits = parseDigits(krwInput.value);
      if (digits) krwInput.value = fmtInt(parseInt(digits, 10));
    });

    quickBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var value = parseInt(btn.getAttribute('data-jpy'), 10);
        if (!isFinite(value)) return;
        clearQuickActive();
        btn.classList.add('active');
        lastSource = 'jpy';
        jpyInput.value = fmtInt(value);
        recalcFromJpy();
      });
    });

    if (calcClear) {
      calcClear.addEventListener('click', function () {
        jpyInput.value = '';
        krwInput.value = '';
        clearQuickActive();
        lastSource = 'jpy';
        if (jpyResult) jpyResult.textContent = '—';
        if (krwResult) krwResult.textContent = '—';
      });
    }

    calcRateInput.addEventListener('input', function () {
      var value = parseRate(calcRateInput.value);
      if (value === null) {
        calcRateInput.classList.add('invalid');
        return;
      }
      calcRateInput.classList.remove('invalid');
      rate = value;
      try { window.localStorage.setItem(RATE_KEY, String(rate)); } catch (e) { /* ignore */ }
      updateRateNote();
      clearQuickActive();
      recalcFromSource();
    });
    calcRateInput.addEventListener('blur', function () {
      var value = parseRate(calcRateInput.value);
      if (value !== null) {
        rate = value;
        try { window.localStorage.setItem(RATE_KEY, String(rate)); } catch (e) { /* ignore */ }
      }
      calcRateInput.classList.remove('invalid');
      calcRateInput.value = formatRate(rate);
      updateRateNote();
      recalcFromSource();
    });

    if (rateReset) {
      rateReset.addEventListener('click', function () {
        rate = DEFAULT_RATE;
        try { window.localStorage.removeItem(RATE_KEY); } catch (e) { /* ignore */ }
        calcRateInput.classList.remove('invalid');
        calcRateInput.value = formatRate(rate);
        updateRateNote();
        clearQuickActive();
        recalcFromSource();
        showToast('기본 환율로 복구했습니다 · 100엔 = 823.65원');
      });
    }

    calcRateInput.value = formatRate(rate);
    updateRateNote();
    recalcFromSource();
  }
})();
