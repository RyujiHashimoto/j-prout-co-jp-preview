// J-PROUT AI概算見積もり — ブラウザ内で計算するだけ（外部API・課金なし）
(function () {
  'use strict';

  var STORE_KEY = 'jprout_estimate';
  var PC_RATE = 5000; // 1台あたり月額（税別）
  var LINE_URL = 'https://lin.ee/ZV3JSOGV';
  var CAVEAT = '※概算目安です。正式なお見積りはヒアリング後に確定します。';

  function yen(n) { return Math.round(n).toLocaleString('ja-JP'); }
  function man(n) {
    var v = Math.round(n / 10000 * 10) / 10;
    return (v % 1 === 0 ? String(v) : v.toFixed(1)) + '万円';
  }
  function round5(n) { return Math.round(n / 5) * 5; }
  function checked(form, name) { return form.querySelector('input[name="' + name + '"]:checked'); }
  function label(el) { return el.getAttribute('data-label'); }

  // AI導入・システム開発の想定レンジ [下限, 上限]（万円）と期間目安
  var AI_COST = {
    biz: { poc: [30, 80, '1〜2か月'], part: [80, 250, '2〜4か月'], all: [200, 500, '3〜6か月'] },
    // AIによる組織構築（AI社員の役割設計・チーム運用・定着教育を含む想定）
    org: { poc: [30, 80, '1〜2か月'], part: [80, 250, '2〜4か月'], all: [200, 500, '3〜6か月'] },
    dev: { poc: [50, 150, '1〜2か月'], part: [150, 400, '2〜5か月'], all: [300, 800, '4〜8か月'] },
    any: { poc: [30, 150, '1〜2か月'], part: [80, 400, '2〜5か月'], all: [200, 800, '4〜8か月'] }
  };

  var CALC = {
    pc: function (form) {
      var q = checked(form, 'pc-qty'), t = checked(form, 'pc-term'), u = checked(form, 'pc-use');
      if (!q || !t) return null;
      var months = Number(t.value);
      var qmin = Number(q.getAttribute('data-min'));
      var qmax = q.getAttribute('data-max') ? Number(q.getAttribute('data-max')) : 0;
      var low = qmin * months * PC_RATE;
      var high = qmax ? qmax * months * PC_RATE : 0;
      var lines = [
        ['台数', label(q)],
        ['利用期間', label(t) + '（日割りなし）'],
        ['料金', '月額5,000円（税別）']
      ];
      if (u) lines.push(['主な用途', label(u)]);
      if (!qmax) lines.push(['30台以上の場合', '台数に応じて個別にお見積りします']);
      var sum = [
        '【AI概算見積もり】アップサイクルPCレンタル',
        '・台数：' + label(q),
        '・利用期間：' + label(t) + '（日割りなし）'
      ];
      if (u) sum.push('・主な用途：' + label(u));
      sum.push('・概算：' + (qmax ? yen(low) + '円〜' + yen(high) + '円' : yen(low) + '円〜') + '（税別）');
      sum.push('・条件：月額5,000円（税別）・配送料無料・日割りなし');
      return {
        topic: 'アップサイクルPCレンタル',
        amountLabel: '概算の合計（税別）',
        amount: qmax ? yen(low) + '円〜' + yen(high) + '円' : yen(low) + '円〜',
        sub: qmax ? '1か月あたり ' + yen(low / months) + '円〜' + yen(high / months) + '円（税別）' : '30台以上の台数は個別にお見積りします',
        facts: [['配送料', '無料'], ['日割り', 'なし']],
        lines: lines,
        summary: sum.join('\n') + '\n' + CAVEAT
      };
    },

    zpool: function (form) {
      var c = checked(form, 'zp-cost'), s = checked(form, 'zp-scale'), i = checked(form, 'zp-issue');
      if (!c || !s) return null;
      var w = s.getAttribute('data-weeks').split('-');
      var lead = w[0] + '〜' + w[1] + '週間';
      // 削減率など根拠のない数値は表示しない。費用は現状調査後の正式なお見積りで案内する。
      var lines = [
        ['現在の月額', label(c)],
        ['導入目安', lead + '程度'],
        ['費用の目安', '現在の構成と利用状況を伺ってから、正式なお見積りでご案内します']
      ];
      if (i) lines.push(['いちばんの課題', label(i)]);
      var sum = [
        '【AI概算見積もり】ZPOOL（クラウド運用支援）',
        '・現在の月額サーバー費：' + label(c),
        '・サーバーの台数・規模：' + label(s)
      ];
      if (i) sum.push('・いちばんの課題：' + label(i));
      sum.push('・導入目安：' + lead + '程度');
      sum.push('・費用の目安：現在の構成と利用状況を伺ってから、正式なお見積りでご案内します');
      return {
        topic: 'ZPOOL（サーバー運用）',
        amountLabel: '費用の目安（月額）',
        amount: '現状調査の後にご案内',
        sub: '導入目安 ' + lead + '程度',
        facts: [['データ', '各社で分離'], ['処理能力', '余力を分け合う'], ['監視', '自動化']],
        lines: lines,
        caveat: '※費用は、ご相談（現状調査）の後に正式なお見積りでご案内します。',
        summary: sum.join('\n')
      };
    },

    ai: function (form) {
      var t = checked(form, 'ai-task'), sc = checked(form, 'ai-scope'), sz = checked(form, 'ai-size');
      if (!sc || !sz) return null;
      var kind = !t ? 'any' : (t.getAttribute('data-dev') ? 'dev' : (t.getAttribute('data-org') ? 'org' : 'biz'));
      var r = AI_COST[kind][sc.value];
      var f = Number(sz.getAttribute('data-f'));
      // 想定レンジ（万円）に規模係数をかけ、5万円単位に丸めて円に戻す
      var low = round5(r[0] * f) * 10000, high = round5(r[1] * f) * 10000;
      var lines = [
        ['対象業務', t ? label(t) : '未選択（幅広い目安で計算）'],
        ['導入の範囲', label(sc)],
        ['規模感', label(sz)],
        ['開発期間の目安', r[2]]
      ];
      var sum = [
        '【AI概算見積もり】AI導入・システム開発',
        '・対象業務：' + (t ? label(t) : '未定'),
        '・導入の範囲：' + label(sc),
        '・対象となる社員の規模感：' + label(sz),
        '・概算費用：' + man(low) + '〜' + man(high) + '（税別）',
        '・開発期間の目安：' + r[2]
      ];
      return {
        topic: kind === 'dev' ? 'システム開発' : (kind === 'org' ? 'AIによる組織構築' : 'AI導入・業務DX支援'),
        amountLabel: '概算費用（税別）',
        amount: man(low) + '〜' + man(high),
        sub: (t ? label(t) : '業務・システム開発') + '／' + label(sc),
        facts: [['期間目安', r[2]], ['含まれるもの', kind === 'org' ? '役割設計・運用教育・定着支援' : 'ヒアリング・設定・教育'], ['税', '税別']],
        lines: lines,
        summary: sum.join('\n') + '\n※毎月のAI利用料（ChatGPT・Claudeなど）は別途かかります。\n' + CAVEAT
      };
    }
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function resultHtml(r) {
    var facts = r.facts.map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('');
    var lines = r.lines.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('');
    return '<div class="est-card">'
      + '<p class="est-amount-label">' + esc(r.amountLabel) + '</p>'
      + '<p class="est-amount">' + esc(r.amount) + '</p>'
      + (r.sub ? '<p class="est-amount-sub">' + esc(r.sub) + '</p>' : '')
      + '<dl class="est-facts">' + facts + '</dl>'
      + '<dl class="est-breakdown">' + lines + '</dl>'
      + '<p class="est-caveat">' + esc(r.caveat || CAVEAT) + '</p>'
      + '<div class="est-actions">'
      + '<button type="button" class="btn btn-light" data-send>この内容でお問い合わせへ</button>'
      + '<a class="btn btn-line" href="' + LINE_URL + '" target="_blank" rel="noopener" data-cta="estimate-line">LINEで相談</a>'
      + '</div>'
      + '<p class="est-privacy">押すと、選んだ内容がお問い合わせフォームに入ります（送信はまだされません）。</p>'
      + '</div>';
  }

  function placeholderHtml() {
    return '<div class="est-placeholder"><p class="est-placeholder-title">ここに概算が表示されます</p>'
      + '<p>必須の質問に答えると、その場で計算します。お使いのブラウザの中だけで計算し、外部には送信しません。</p></div>';
  }

  var current = {};
  var shown = {};

  function setup(form) {
    var type = form.getAttribute('data-type');
    var box = document.querySelector('.est-result[data-type="' + type + '"]');
    if (!box) return;
    box.innerHTML = placeholderHtml();
    form.addEventListener('change', function () {
      var r = CALC[type](form);
      if (!r) { current[type] = null; box.innerHTML = placeholderHtml(); return; }
      current[type] = r;
      box.innerHTML = resultHtml(r);
      if (!shown[type]) {
        shown[type] = true;
        if (typeof gtag === 'function') gtag('event', 'estimate_complete', { estimate_type: type });
      }
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-send]');
      if (!b || !current[type]) return;
      var r = current[type];
      try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify({ topic: r.topic, message: r.summary + '\n\n（ご希望・ご質問がありましたら、この下に追記してください）', type: type, at: Date.now() }));
      } catch (err) { /* sessionStorage不可の場合は通常のフォームへ */ }
      if (typeof gtag === 'function') gtag('event', 'estimate_to_contact', { estimate_type: type });
      location.href = '/j-prout-contact#contact-form';
    });
  }

  [].forEach.call(document.querySelectorAll('form.est-form'), setup);

  // URLパラメータで条件を引き継ぐ（例：/j-prout-estimate?type=pc&pc-qty=10&pc-term=6）
  try {
    var qs = new URLSearchParams(location.search);
    var applied = false;
    [].forEach.call(document.querySelectorAll('form.est-form input[type="radio"]'), function (input) {
      var v = qs.get(input.name);
      if (v && input.value === v) { input.checked = true; applied = true; }
    });
    if (applied) {
      [].forEach.call(document.querySelectorAll('form.est-form'), function (form) {
        form.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  } catch (e) { /* URLSearchParams非対応時は無視 */ }

  // Tabs
  var tabs = [].slice.call(document.querySelectorAll('[role="tab"]'));
  var panels = [].slice.call(document.querySelectorAll('[role="tabpanel"]'));
  if (!tabs.length) return;

  function selectTab(id, focus, pushUrl) {
    tabs.forEach(function (t) {
      var on = t.id === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach(function (p) { p.hidden = p.getAttribute('aria-labelledby') !== id; });
    if (pushUrl !== false) {
      var type = id.replace('tab-', '');
      try { history.replaceState(null, '', location.pathname + '?type=' + type); } catch (e) {}
    }
  }

  tabs.forEach(function (t, idx) {
    t.addEventListener('click', function () { selectTab(t.id, false); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = (idx + d + tabs.length) % tabs.length;
      selectTab(tabs[n].id, true);
    });
  });

  var want = null;
  try { want = new URLSearchParams(location.search).get('type'); } catch (e) {}
  if (!want) { var h = location.hash.replace('#', ''); if (/^(pc|zpool|ai)$/.test(h)) want = h; }
  if (want && document.getElementById('tab-' + want)) selectTab('tab-' + want, false, false);
})();
