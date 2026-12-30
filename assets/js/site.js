(function () {
  'use strict';

  // Mobile menu
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('sp-menu');
  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') setMenu(false); });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1080 && !menu.hidden) setMenu(false); });
  }

  // Reveal on scroll
  var targets = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add('is-visible'); });
  }

  // Back to top
  var toTop = document.querySelector('.to-top');
  if (toTop) {
    var onScroll = function () { toTop.hidden = window.scrollY < 600; };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // GA4 events (cta clicks)
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-cta]');
    if (!a || typeof gtag !== 'function') return;
    var cta = a.getAttribute('data-cta');
    var isLine = /lin\.ee|line\.me/i.test(a.href) || /line/i.test(cta);
    gtag('event', isLine ? 'line_click' : 'contact_click', {
      cta_position: cta,
      link_url: a.href,
      page_path: location.pathname
    });
  });

  // Contact form: POST to /api/contact (受付先・送信方式はサーバー側の設定で決まる)。失敗時はLINEを案内
  var form = document.getElementById('contact-form');
  if (form) {
    var api = form.getAttribute('data-api');
    var started = form.querySelector('input[name="started_at"]');
    var status = document.getElementById('form-status');
    var btn = form.querySelector('button[type="submit"]');
    var lineFail = ' お手数ですが、公式LINE（<a href="https://lin.ee/ZV3JSOGV" target="_blank" rel="noopener">lin.ee/ZV3JSOGV</a>）でご連絡ください。';
    var say = function (html) { if (!status) return; status.innerHTML = html; status.hidden = false; status.focus(); };
    var markStart = function () { if (started) started.value = String(Date.now()); };
    markStart();

    // AI概算見積もり（/j-prout-estimate）からの引き継ぎ：1回だけ使って消す
    try {
      var raw = sessionStorage.getItem('jprout_estimate');
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d.message === 'string' && Date.now() - Number(d.at || 0) < 86400000) {
          var sel = form.querySelector('select[name="topic"]');
          if (sel && d.topic) {
            for (var k = 0; k < sel.options.length; k++) {
              if (sel.options[k].value === d.topic) { sel.selectedIndex = k; break; }
            }
          }
          var msg = form.querySelector('textarea[name="message"]');
          if (msg && !msg.value) msg.value = d.message;
          var note = document.getElementById('estimate-note');
          if (note) note.hidden = false;
        }
        sessionStorage.removeItem('jprout_estimate');
      }
    } catch (e) { /* sessionStorage不可のときは通常のフォーム */ }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (!api) { say('<strong>送信できませんでした。</strong>' + lineFail); return; }
      var f = new FormData(form);
      var data = {};
      f.forEach(function (v, k) { data[k] = v; });
      if (btn) btn.disabled = true;
      say('送信しています…');
      fetch(api, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok && j && j.ok === true; }); })
        .then(function (ok) {
          if (btn) btn.disabled = false;
          if (ok) {
            if (typeof gtag === 'function') gtag('event', 'generate_lead', { form: 'contact', topic: data.topic || '' });
            form.reset(); markStart();
            var note2 = document.getElementById('estimate-note');
            if (note2) note2.hidden = true;
            say('<strong>送信しました。</strong> 内容を確認のうえ、担当者より改めてご連絡いたします。');
          } else {
            say('<strong>送信できませんでした。</strong>' + lineFail);
          }
        })
        .catch(function () {
          if (btn) btn.disabled = false;
          say('<strong>通信できませんでした。</strong>' + lineFail);
        });
    });
  }
})();
