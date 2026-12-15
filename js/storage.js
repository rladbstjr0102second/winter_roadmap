/* 저장소: 사용자가 입력한 모든 답을 이 브라우저(localStorage)에만 저장합니다.
   서버로 보내는 데이터는 없습니다. */
const STORAGE_KEY = 'winter-roadmap-v1';

function createDefaults() {
  const rows = (n, make) => Array.from({ length: n }, make);
  return {
    screen: 0,
    maxScreen: 0,
    profile: { name: '', period: '' },
    vacation: { start: '', end: '', busy: [{ name: '', date: '', days: '' }] },
    // 과목별 정보: { name, why, block, conf, real, memo }
    subjects: [],
    check: { gapWhy: '', tags: rows(8, () => ''), other: '' },
    goal: { school: '', top: ['', '', ''], vague: ['', '', ''], concrete: ['', '', ''] },
    split: rows(3, () => ({ material: '', total: '', method: '' })),
    quota: rows(3, () => ({ subject: '', material: '', total: '', unit: '쪽' })),
    calendar: {},
    dayplan: {
      fixed: ['', '', '', ''],
      weekday: rows(18, () => ''),
      weekend: rows(18, () => ''),
      slots: rows(4, () => ({ time: '', subject: '', todo: '' })),
    },
    days: {},
    weeks: {},
    currentDay: '',
    currentWeek: '',
    mid: { progress: 0, difficulty: 0, changes: rows(4, () => ({ before: '', after: '', why: '' })) },
    final: { scores: [0, 0, 0], good: '', bad: '', keep: '', change: '', message: '' },
  };
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// 저장된 값 위에 기본값을 채워 넣습니다. (앱이 업데이트돼 새 항목이 생겨도 깨지지 않게)
function mergeDefaults(def, saved) {
  if (saved === undefined || saved === null) return def;
  if (isPlainObject(def)) {
    if (!isPlainObject(saved)) return def;
    const out = { ...def };
    for (const k of Object.keys(saved)) out[k] = k in def ? mergeDefaults(def[k], saved[k]) : saved[k];
    return out;
  }
  if (Array.isArray(def) && !Array.isArray(saved)) return def;
  return saved;
}

const Store = {
  data: createDefaults(),
  listeners: [],

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.data = raw ? mergeDefaults(createDefaults(), JSON.parse(raw)) : createDefaults();
    } catch (e) {
      console.warn('저장된 데이터를 읽지 못했어요.', e);
      this.data = createDefaults();
    }
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('저장하지 못했어요.', e);
    }
    this.listeners.forEach((fn) => fn());
  },

  get(path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), this.data);
  },

  set(path, value) {
    const keys = path.split('.');
    let o = this.data;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      o = o[k];
    }
    o[keys[keys.length - 1]] = value;
    this.save();
  },

  reset() {
    this.data = createDefaults();
    this.save();
  },

  exportJSON() {
    return JSON.stringify(this.data, null, 2);
  },

  importJSON(text) {
    const parsed = JSON.parse(text);
    if (!isPlainObject(parsed) || !('vacation' in parsed)) throw new Error('겨울방학 로드맵 백업 파일이 아니에요.');
    this.data = mergeDefaults(createDefaults(), parsed);
    this.save();
  },
};

/* 날짜 계산 도우미 (모두 현지 시간 기준, 'YYYY-MM-DD' 문자열 사용) */
const DateUtil = {
  parse(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  },
  iso(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  addDays(d, n) {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
  },
  diff(a, b) {
    return Math.round((b - a) / 86400000);
  },
  today() {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  },
  weekday(d) {
    return '일월화수목금토'[d.getDay()];
  },
  monday(d) {
    return this.addDays(d, -((d.getDay() + 6) % 7));
  },
  label(s) {
    const d = typeof s === 'string' ? this.parse(s) : s;
    return d ? `${d.getMonth() + 1}월 ${d.getDate()}일` : '';
  },
  short(s) {
    const d = typeof s === 'string' ? this.parse(s) : s;
    return d ? `${d.getMonth() + 1}/${d.getDate()}` : '';
  },
};

// 날짜가 해마다 같은 양력 공휴일만 넣었어요. 설 연휴처럼 해마다 바뀌는 날은 달력에 직접 적어요.
const SOLAR_HOLIDAYS = { '01-01': '신정', '03-01': '삼일절', '12-25': '성탄절' };
function holidayOf(isoDate) {
  return SOLAR_HOLIDAYS[isoDate.slice(5)] || '';
}
