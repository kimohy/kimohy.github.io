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
        showToast('일본어 장소명 복사 완료: ' + name);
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
})();
