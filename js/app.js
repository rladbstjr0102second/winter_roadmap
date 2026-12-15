/* 앱 본체: 화면 이동, 입력 저장, 버튼 동작, 인쇄와 백업 */

const $ = (sel, root = document) => root.querySelector(sel);

const App = {
  init() {
    Store.load();
    Store.listeners.push(() => this.flashSaved());
    this.bind();
    this.render(true);
  },

  get idx() {
    return Math.min(Math.max(Number(Store.data.screen) || 0, 0), SCREENS.length - 1);
  },

  render(scrollTop = false) {
    const i = this.idx;
    const scr = SCREENS[i];
    CURRENT = scr;
    $('#screen').innerHTML = `<article class="page page-${scr.id}">${scr.render()}</article>${scr.noPager ? '' : this.pager(i)}`;
    this.renderNav();
    this.renderProgress();
    document.title = `${scr.title} · 겨울방학 로드맵`;
    if (scrollTop) window.scrollTo({ top: 0 });
  },

  // 구조가 바뀔 때(줄 추가, 점수 선택 등) 스크롤 위치를 지키며 다시 그리기
  rerender() {
    const y = window.scrollY;
    this.render(false);
    window.scrollTo(0, y);
  },

  updateLive() {
    const scr = SCREENS[this.idx];
    if (!scr.live) return;
    CURRENT = scr;
    document.querySelectorAll('#screen [data-live]').forEach((el) => {
      const fn = scr.live[el.dataset.live];
      if (fn) el.innerHTML = fn();
    });
  },

  pager(i) {
    const last = i === SCREENS.length - 1;
    return `<nav class="pager no-print" aria-label="페이지 이동">
      ${i > 0 ? '<button type="button" class="btn btn-ghost" data-action="prev">← 이전</button>' : '<span></span>'}
      <span class="pager-pos">${i + 1} / ${SCREENS.length}</span>
      ${last ? '<span></span>' : '<button type="button" class="btn btn-primary" data-action="next">다음 →</button>'}
    </nav>`;
  },

  go(target) {
    const i = this.idx;
    target = Math.min(Math.max(target, 0), SCREENS.length - 1);
    if (target === i) return;
    if (target > i) {
      // 한 칸 앞으로 갈 때는 지금 화면을 검사하고, 그보다 멀리는 이미 가 본 곳까지만 이동
      if (target === i + 1) {
        const msg = SCREENS[i].validate && SCREENS[i].validate();
        if (msg) return this.toast(msg, 'warn');
      } else if (target > Store.data.maxScreen) {
        return;
      }
    }
    Store.data.screen = target;
    Store.data.maxScreen = Math.max(Store.data.maxScreen, target);
    Store.save();
    this.render(true);
  },

  renderNav() {
    const cur = this.idx;
    const max = Store.data.maxScreen;
    const html = GROUPS.map((g) => {
      const items = SCREENS.map((s, i) => ({ s, i })).filter(({ s }) => s.group === g.key);
      const active = items.some(({ i }) => i === cur);
      const first = items[0].i;
      const links = items
        .map(({ s, i }) => `<li><button type="button" class="nav-link ${i === cur ? 'current' : ''}" data-action="goto" data-index="${i}" ${i > max ? 'disabled' : ''}>${s.title}</button></li>`)
        .join('');
      return `<li class="nav-group ${active ? 'active' : ''} ${first > max ? 'locked' : ''}">
        <button type="button" class="nav-head" data-action="goto" data-index="${first}" ${first > max ? 'disabled' : ''}>
          ${g.step ? `<span class="nav-step">${g.step}</span>` : ''}<span class="nav-label">${g.label}</span>
        </button>
        ${items.length > 1 ? `<ul class="nav-sub">${links}</ul>` : ''}
      </li>`;
    }).join('');
    $('#nav').innerHTML = `<ol class="nav-list">${html}</ol>`;
    const activeEl = $('#nav .nav-group.active');
    if (activeEl && window.matchMedia('(max-width: 900px)').matches) activeEl.scrollIntoView({ block: 'nearest', inline: 'center' });
  },

  renderProgress() {
    const pct = Math.round((this.idx / (SCREENS.length - 1)) * 100);
    $('#progress-fill').style.width = `${pct}%`;
    $('#progress-text').textContent = `${pct}%`;
  },

  flashSaved() {
    const el = $('#save-state');
    el.textContent = '저장됨 ✓';
    el.classList.add('show');
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => el.classList.remove('show'), 1200);
  },

  toast(msg, kind = '') {
    const el = $('#toast');
    el.textContent = msg;
    el.className = `toast show ${kind}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => (el.className = 'toast'), 3200);
  },

  printAll() {
    const root = $('#print-root');
    root.innerHTML = SCREENS.filter((s) => !s.noPrint)
      .map((s) => {
        CURRENT = s;
        return `<article class="page print-page page-${s.id}">${s.render()}</article>`;
      })
      .join('');
    CURRENT = SCREENS[this.idx];
    root.querySelectorAll('details.hint-box').forEach((d) => (d.open = true));
    window.print();
  },

  exportFile() {
    const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `겨울방학로드맵-백업-${DateUtil.iso(DateUtil.today())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.toast('백업 파일을 저장했어요. 다른 기기에서 ‘불러오기’로 이어서 쓸 수 있어요.');
  },

  bind() {
    // 글자를 입력할 때마다 저장하고, 자동 계산 영역만 새로 고침 (입력 중인 칸은 그대로)
    document.addEventListener('input', (e) => {
      const el = e.target;
      if (!el.dataset || !el.dataset.path || el.closest('#print-root')) return;
      if (el.type === 'checkbox' || el.type === 'date' || el.tagName === 'SELECT') return;
      Store.set(el.dataset.path, el.value);
      this.updateLive();
    });

    // 체크박스, 날짜, 선택 상자는 화면 전체에 영향을 주므로 다시 그리기
    document.addEventListener('change', (e) => {
      const el = e.target;
      if (el.id === 'import-file') return this.importFile(el);
      if (!el.dataset || !el.dataset.path || el.closest('#print-root')) return;
      if (el.type === 'checkbox' || el.type === 'date' || el.tagName === 'SELECT') {
        Store.set(el.dataset.path, el.type === 'checkbox' ? el.checked : el.value);
        this.rerender();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'subject-input' && !e.isComposing) {
        e.preventDefault();
        ACTIONS['add-subject']();
      }
    });

    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || el.disabled || el.closest('#print-root')) return;
      const fn = ACTIONS[el.dataset.action];
      if (fn) fn(el);
    });

    window.addEventListener('afterprint', () => ($('#print-root').innerHTML = ''));
  },

  importFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        Store.importJSON(String(reader.result));
        this.render(true);
        this.toast('백업을 불러왔어요.');
      } catch (err) {
        this.toast(`불러오지 못했어요: ${err.message}`, 'warn');
      }
      input.value = '';
    };
    reader.readAsText(file);
  },
};

const ACTIONS = {
  next: () => App.go(App.idx + 1),
  prev: () => App.go(App.idx - 1),
  goto: (el) => App.go(Number(el.dataset.index)),

  scale(el) {
    const p = el.dataset.path;
    const v = Number(el.dataset.value);
    Store.set(p, Number(Store.get(p)) === v ? 0 : v);
    App.rerender();
  },

  cycle(el) {
    const order = ['', 'fixed', 'study'];
    const p = el.dataset.path;
    const cur = Store.get(p) || '';
    Store.set(p, order[(order.indexOf(cur) + 1) % order.length]);
    App.rerender();
  },

  'add-row'(el) {
    const arr = Store.get(el.dataset.path);
    const max = Number(el.dataset.max) || 99;
    if (!Array.isArray(arr)) return;
    if (arr.length >= max) return App.toast(`최대 ${max}개까지 추가할 수 있어요.`);
    arr.push(TEMPLATES[el.dataset.template]());
    Store.save();
    App.rerender();
  },

  'del-row'(el) {
    const arr = Store.get(el.dataset.path);
    if (!Array.isArray(arr)) return;
    arr.splice(Number(el.dataset.index), 1);
    Store.save();
    App.rerender();
  },

  'add-subject'() {
    const input = $('#subject-input');
    const name = input.value.trim();
    if (!name) return input.focus();
    if (Store.data.subjects.some((s) => s.name === name)) return App.toast('이미 적은 과목이에요.');
    Store.data.subjects.push({ name, why: '', block: '', conf: 0, real: 0, memo: '' });
    Store.save();
    App.rerender();
    $('#subject-input').focus();
  },

  'del-subject'(el) {
    const i = Number(el.dataset.index);
    const s = Store.data.subjects[i];
    if (!s) return;
    if ((s.why || s.block || s.memo) && !confirm(`'${s.name}'을(를) 지울까요? 이 과목에 적어 둔 내용도 함께 지워져요.`)) return;
    Store.data.subjects.splice(i, 1);
    Store.save();
    App.rerender();
  },

  copy(el) {
    const node = $(`#screen [data-live="${el.dataset.liveKey}"]`);
    const text = node ? node.textContent.trim() : '';
    if (!navigator.clipboard) return App.toast('복사하지 못했어요. 문장을 직접 선택해서 복사해 주세요.', 'warn');
    navigator.clipboard.writeText(text).then(
      () => App.toast('복사했어요. AI 채팅창에 붙여 넣어 보세요.'),
      () => App.toast('복사하지 못했어요. 문장을 직접 선택해서 복사해 주세요.', 'warn')
    );
  },

  // STEP 2의 TOP 3와 STEP 3 쪼개기 내용을 하루 분량 표로 가져오기
  'load-top'() {
    const { goal, split, quota } = Store.data;
    let added = 0;
    for (let i = 0; i < 3; i++) {
      const subject = goal.top[i].trim();
      if (!subject || quota.some((q) => q.subject.trim() === subject)) continue;
      const row = { subject, material: split[i].material.trim(), total: parseFloat(split[i].total) || '', unit: '쪽' };
      const emptyIdx = quota.findIndex((q) => !q.subject.trim() && !q.material.trim() && !q.total);
      if (emptyIdx >= 0) quota[emptyIdx] = row;
      else if (quota.length < 12) quota.push(row);
      else break;
      added++;
    }
    Store.save();
    App.rerender();
    App.toast(added ? `${added}개 과목을 불러왔어요. 총 분량과 단위를 확인해 주세요.` : '불러올 새 TOP 3 과목이 없어요.');
  },

  // STEP 3 하루 분량을 오늘 할 일로 넣기
  'load-todos'() {
    const iso = Calc.currentDay();
    const day = Calc.ensureDay(iso);
    const items = Store.data.quota
      .filter((q) => q.subject.trim())
      .map((q) => ({ subject: q.subject.trim(), text: [q.material.trim(), Calc.daily(q)].filter(Boolean).join(' '), done: false }));
    if (!items.length) return App.toast('STEP 3 하루 분량 계산을 먼저 채워 주세요.', 'warn');
    let added = 0;
    for (const it of items) {
      if (day.todos.some((t) => t.subject === it.subject && t.text === it.text)) continue;
      const emptyIdx = day.todos.findIndex((t) => !t.subject.trim() && !t.text.trim());
      if (emptyIdx >= 0) day.todos[emptyIdx] = it;
      else day.todos.push(it);
      added++;
    }
    Store.save();
    App.rerender();
    App.toast(added ? `${added}개를 오늘 할 일에 넣었어요.` : '이미 다 들어가 있어요.');
  },

  'day-shift'(el) {
    const d = DateUtil.parse(Calc.currentDay());
    Store.set('currentDay', DateUtil.iso(DateUtil.addDays(d, Number(el.dataset.delta))));
    App.rerender();
  },

  'open-day'(el) {
    Store.data.currentDay = el.dataset.date;
    App.go(SCREENS.findIndex((s) => s.id === 'daily'));
  },

  'print-all': () => App.printAll(),
  'print-page': () => window.print(),
  export: () => App.exportFile(),
  import: () => $('#import-file').click(),

  reset() {
    if (!confirm('정말 처음부터 다시 할까요?\n지금까지 적은 내용이 모두 지워져요. 지우기 전에 ‘백업’을 받아 두면 안전해요.')) return;
    Store.reset();
    App.render(true);
    App.toast('처음 상태로 돌아왔어요.');
  },

  'toggle-menu'() {
    $('#tools').classList.toggle('open');
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
