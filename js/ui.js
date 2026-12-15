/* 화면을 그릴 때 반복해서 쓰는 조각들 */

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// 지금 그리고 있는 화면. live()가 이 화면의 자동 계산 함수를 찾을 때 씁니다.
let CURRENT = null;

// 입력할 때마다 바로 다시 계산되는 영역 (예: 쓸 수 있는 날, AI 질문 문장)
function live(key, tag = 'span', cls = '') {
  const fn = CURRENT && CURRENT.live && CURRENT.live[key];
  return `<${tag} class="${cls}" data-live="${key}">${fn ? fn() : ''}</${tag}>`;
}

// 줄 추가 버튼이 새로 만드는 빈 줄
const TEMPLATES = {
  busy: () => ({ name: '', date: '', days: '' }),
  quota: () => ({ subject: '', material: '', total: '', unit: '쪽' }),
  slot: () => ({ time: '', subject: '', todo: '' }),
  todo: () => ({ subject: '', text: '', done: false }),
};

const UI = {
  input(path, { type = 'text', ph = '', cls = '', attrs = '' } = {}) {
    return `<input type="${type}" class="field ${cls}" data-path="${path}" value="${esc(Store.get(path))}" placeholder="${esc(ph)}" ${attrs}>`;
  },

  area(path, ph = '', rows = 3) {
    return `<textarea class="field" data-path="${path}" rows="${rows}" placeholder="${esc(ph)}">${esc(Store.get(path))}</textarea>`;
  },

  scale(path, n = 5) {
    const v = Number(Store.get(path)) || 0;
    const btns = Array.from(
      { length: n },
      (_, i) =>
        `<button type="button" class="scale-btn ${v === i + 1 ? 'on' : ''}" data-action="scale" data-path="${path}" data-value="${i + 1}" aria-pressed="${v === i + 1}">${i + 1}</button>`
    ).join('');
    return `<div class="scale">${btns}</div>`;
  },

  badge(kind) {
    const map = { ai: ['✦', 'AI 찬스 구간'], self: ['◯', '스스로 생각 구간'], hint: ['💡', '막힐 때 힌트'] };
    const [icon, text] = map[kind];
    return `<span class="badge ${kind}"><span class="badge-icon">${icon}</span>${text}</span>`;
  },

  head(step, title, sub = '', kind = '') {
    return `<header class="page-head">
      <div>
        <span class="step-pill">${step}</span>
        <h2 class="page-title">${title}<small class="page-sub">${sub}</small></h2>
      </div>
      <div class="head-right">${kind ? UI.badge(kind) : ''}<span class="head-flake">${UI.flake(30)}</span></div>
    </header>`;
  },

  section(title, note = '', extra = '') {
    return `<h3 class="sec-title">${title}${note ? `<span class="sec-note">${note}</span>` : ''}${extra}</h3>`;
  },

  ai(key, title = 'AI에게 이렇게 물어봐도 돼요') {
    return `<div class="ai-box">
      <span class="ai-star">✦</span>
      <div class="ai-main"><p class="ai-title">${title}</p><p class="ai-text">“${live(key)}”</p></div>
      <button type="button" class="btn btn-ghost btn-sm no-print" data-action="copy" data-live-key="${key}">복사</button>
    </div>`;
  },

  hint(title, body) {
    return `<details class="hint-box">
      <summary>${UI.badge('hint')}<span class="hint-title">${title}</span><span class="hint-open no-print">먼저 충분히 고민해 보고, 그래도 막히면 눌러 보세요</span></summary>
      <div class="hint-body">${body}</div>
    </details>`;
  },

  carry(html) {
    return `<div class="carry"><p class="carry-title">→ 다음 단계로 가져갈 것</p><div class="carry-body">${html}</div></div>`;
  },

  del(path, i, label = '삭제') {
    return `<button type="button" class="icon-btn no-print" data-action="del-row" data-path="${path}" data-index="${i}" aria-label="${label}" title="${label}">×</button>`;
  },

  addBtn(path, template, label, max = 0) {
    return `<button type="button" class="btn btn-ghost btn-sm no-print" data-action="add-row" data-path="${path}" data-template="${template}" ${max ? `data-max="${max}"` : ''}>${label}</button>`;
  },

  gotoBtn(screenId, label) {
    const i = SCREENS.findIndex((s) => s.id === screenId);
    return `<button type="button" class="btn btn-ghost btn-sm no-print" data-action="goto" data-index="${i}">${label}</button>`;
  },

  subjectList() {
    return `<datalist id="subject-list">${Store.data.subjects.map((s) => `<option value="${esc(s.name)}">`).join('')}</datalist>`;
  },

  empty(text, action = '') {
    return `<div class="empty"><p>${text}</p>${action}</div>`;
  },

  flake(size = 40, cls = '') {
    const arms = [0, 60, 120, 180, 240, 300]
      .map((r) => `<path transform="rotate(${r})" d="M0 0V-28M-8-23L0-16L8-23"/>`)
      .join('');
    return `<svg class="flake ${cls}" width="${size}" height="${size}" viewBox="-32 -32 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${arms}</g></svg>`;
  },

  // 표지 배경의 눈송이들 (매번 같은 자리에 보이도록 고정된 난수 사용)
  snowfield(n = 26, seed = 7) {
    let s = seed;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    let out = '';
    for (let i = 0; i < n; i++) {
      const size = Math.round(14 + rand() * 26);
      const tone = rand() > 0.5 ? 'snow-white' : 'snow-blue';
      out += `<span class="snow ${tone}" style="left:${(rand() * 94).toFixed(1)}%;top:${(rand() * 92).toFixed(1)}%">${UI.flake(size)}</span>`;
    }
    return `<div class="snowfield" aria-hidden="true">${out}</div>`;
  },
};
