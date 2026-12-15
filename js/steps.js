/* 로드맵의 각 화면. 화면 하나 = 객체 하나.
   - render(): 화면 HTML
   - live: 입력할 때마다 다시 계산되는 영역
   - validate(): '다음'을 누를 때 검사. 문구를 돌려주면 넘어가지 않아요. */

const REASON_TAGS = [
  '개념 이해 부족', '문제 풀이량 부족', '복습을 안 함', '암기 부족',
  '시험 때 실수가 많음', '시간 관리 실패', '집중력 부족', '아는 줄 알았는데 모름',
];
const UNITS = ['쪽', '강', '문제', '단원', '회', '장'];
const WEEK_KO = ['월', '화', '수', '목', '금', '토', '일'];

const ROADMAP = [
  { n: 0, t: '시작하기', d: '방학 계산 · 잘하고 싶은 과목과 이유', b: ['ai', 'self', 'hint'] },
  { n: 1, t: '나 돌아보기', d: '과목별 자신감 vs 실제 실력', b: ['self', 'hint'] },
  { n: 2, t: '목표 정하기', d: '우선순위 TOP 3 · 막연한 목표를 구체적으로', b: ['self', 'hint'] },
  { n: 3, t: '쪼개기', d: '분량 나누기 · 하루 분량 계산', b: ['ai'] },
  { n: 4, t: '시간 확보하기', d: '달력에 일정 표시 · 기본 하루 틀', b: ['ai'] },
  { n: 5, t: '실행하기', d: '하루 학습 플래너 · 주간 기록', b: [] },
  { n: 6, t: '중간 점검', d: '목표 조정하기', b: ['self'] },
  { n: 7, t: '마무리', d: '돌아보기 · 다음 학년으로 연결', b: ['self'] },
];

/* 여러 화면에서 같이 쓰는 계산 */
const Calc = {
  total() {
    const v = Store.data.vacation;
    const s = DateUtil.parse(v.start);
    const e = DateUtil.parse(v.end);
    return s && e && e > s ? DateUtil.diff(s, e) : 0;
  },
  busy() {
    return Store.data.vacation.busy.reduce((a, b) => a + (Math.max(0, Number(b.days)) || 0), 0);
  },
  usable() {
    return Math.max(0, this.total() - this.busy());
  },
  goal(i) {
    const g = Store.data.goal;
    return (g.concrete[i] || '').trim() || (g.top[i] || '').trim();
  },
  daily(q) {
    const t = Number(q.total);
    const u = this.usable();
    if (!t || !u) return '';
    // 하루 1 이상이면 올림해서 정수로 (18.5문제 → 19문제), 1보다 작으면 소수 한 자리 (0.2단원)
    const per = t / u;
    return `${per >= 1 ? Math.ceil(per) : Math.ceil(per * 10) / 10}${q.unit}`;
  },
  currentDay() {
    if (!DateUtil.parse(Store.data.currentDay)) Store.data.currentDay = DateUtil.iso(DateUtil.today());
    return Store.data.currentDay;
  },
  ensureDay(iso) {
    const days = Store.data.days;
    if (!days[iso]) {
      days[iso] = { goal: '', time: {}, todos: [0, 1, 2].map(TEMPLATES.todo), h: '', m: '', good: '', change: '' };
    }
    return days[iso];
  },
  dayStats(iso) {
    const d = Store.data.days[iso];
    if (!d) return null;
    const todos = (d.todos || []).filter((t) => (t.subject || '').trim() || (t.text || '').trim());
    const done = todos.filter((t) => t.done);
    const mins = (Number(d.h) || 0) * 60 + (Number(d.m) || 0);
    return {
      todos: todos.length,
      done: done.length,
      doneText: done.map((t) => [t.subject, t.text].filter(Boolean).join(' ')).join(', '),
      mins,
    };
  },
  mark(st) {
    if (!st || !st.todos) return '';
    const r = st.done / st.todos;
    return r >= 0.8 ? '○' : r >= 0.4 ? '△' : '×';
  },
  weeks() {
    const v = Store.data.vacation;
    let s = DateUtil.parse(v.start);
    let e = DateUtil.parse(v.end);
    if (!s || !e || e <= s) {
      s = DateUtil.today();
      e = DateUtil.addDays(s, 42);
    }
    const out = [];
    for (let m = DateUtil.monday(s); m < e; m = DateUtil.addDays(m, 7)) out.push(DateUtil.iso(m));
    return out;
  },
  fmtMins(m) {
    if (!m) return '–';
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h}시간 ${r}분` : `${h}시간`;
  },
  dday(iso) {
    const e = DateUtil.parse(Store.data.vacation.end);
    const d = DateUtil.parse(iso);
    if (!e || !d) return '';
    const n = DateUtil.diff(d, e);
    return n > 0 ? `개학 D-${n}` : n === 0 ? '개학 D-Day' : '개학 이후';
  },
};

const SCREENS = [
  /* ───────── 표지 ───────── */
  {
    id: 'cover', group: 'cover', title: '표지', noPager: true,
    render() {
      return `<section class="cover">
        ${UI.snowfield(28)}
        <div class="cover-inner">
          <div class="cover-flake">${UI.flake(120)}</div>
          <h1 class="cover-title">WINTER BREAK</h1>
          <p class="cover-sub">ROADMAP</p>
          <p class="cover-desc">따라가다 보면 계획이 완성되는 겨울방학 로드맵</p>
          <div class="cover-line"></div>
          <div class="cover-card">
            <label class="row-label"><span>이름</span>${UI.input('profile.name', { cls: 'line', ph: '이름이나 별명' })}</label>
            <label class="row-label"><span>기간</span>${UI.input('profile.period', { cls: 'line', ph: '예) 12월 24일 ~ 3월 2일' })}</label>
          </div>
          <button type="button" class="btn btn-primary btn-lg no-print" data-action="next">로드맵 시작하기 →</button>
          <p class="cover-note no-print">적은 내용은 이 기기의 브라우저에만 저장돼요.</p>
        </div>
      </section>`;
    },
  },

  /* ───────── STEP 0 · 사용법 ───────── */
  {
    id: 'guide', group: 0, title: '이 플래너 쓰는 법',
    render() {
      const zones = [
        ['ai', '계산하고 정리하는 구간이에요. AI에게 물어보거나 맡겨도 괜찮아요.', '예) 방학 일수 계산, 분량 나누기, 달력에 일정 배치하기. 이 앱이 계산을 대신 해 주기도 해요.'],
        ['self', '나에 대해 고민하는 구간이에요. 반드시 내 머리에서 나와야 해요.', '예) 잘하고 싶은 과목, 내가 부족한 이유, 목표 정하기. 비워 두면 다음으로 넘어갈 수 없어요.'],
        ['hint', '고민해도 정 생각이 안 날 때만 보는 구간이에요. 일반적인 예시를 모아 뒀어요.', '처음엔 접혀 있어요. 먼저 충분히 고민해 보고, 그래도 막히면 그때 펼쳐 보세요.'],
      ]
        .map(([k, t, d]) => `<div class="zone"><div>${UI.badge(k)}</div><div><p class="zone-title">${t}</p><p class="zone-desc">${d}</p></div></div>`)
        .join('');
      const road = ROADMAP.map(
        (r) => `<li class="road-item"><span class="road-num">${r.n}</span><span class="road-title">${r.t}</span><span class="road-desc">${r.d}</span><span class="road-badges">${r.b.map((b) => UI.badge(b)).join('')}</span></li>`
      ).join('');
      return `${UI.head('STEP 0', '시작하기', '이 플래너 쓰는 법')}
        <p class="lead">이 플래너는 칸을 채우는 플래너가 아니라, 질문에 하나씩 답하다 보면 어느새 구체적인 방학 계획이 완성되는 로드맵이에요. 앞에서 쓴 답이 다음 단계의 재료가 되니까, 순서대로 따라와 주세요.</p>
        ${UI.section('세 가지 구간')}
        <div class="zones">${zones}</div>
        ${UI.section('전체 로드맵')}
        <ol class="roadmap">${road}</ol>`;
    },
  },

  /* ───────── STEP 0 · 방학 계산 ───────── */
  {
    id: 'calc', group: 0, title: '방학 계산하기',
    validate() {
      if (!Calc.total()) return '방학 시작일과 개학일을 골라 주세요. 개학일이 시작일보다 뒤여야 해요.';
    },
    live: {
      total: () => (Calc.total() ? Calc.total() : '–'),
      busy: () => Calc.busy(),
      usable: () => (Calc.total() ? Calc.usable() : '–'),
      prompt: () => {
        const v = Store.data.vacation;
        const s = DateUtil.label(v.start) || '○월 ○일';
        const e = DateUtil.label(v.end) || '○월 ○일';
        const list = v.busy
          .filter((b) => b.name.trim())
          .map((b) => `${b.name.trim()}(${b.date.trim() || '날짜 미정'}${b.days ? `, ${b.days}일` : ''})`)
          .join(', ');
        return esc(`방학이 ${s}부터 개학일인 ${e} 전까지고, ${list ? `이런 일정이 있어: ${list}.` : '이런 일정이 있어.'} 실제로 공부할 수 있는 날은 며칠이야?`);
      },
      carry: () =>
        Calc.total()
          ? `실제로 쓸 수 있는 날 <b>${Calc.usable()}일</b> → STEP 3 하루 분량 계산에 자동으로 들어가요.`
          : '방학 기간을 고르면 실제로 쓸 수 있는 날이 여기에 나와요.',
    },
    render() {
      const busy = Store.data.vacation.busy
        .map(
          (b, i) => `<tr>
            <td>${UI.input(`vacation.busy.${i}.name`, { ph: '예) 가족 여행' })}</td>
            <td>${UI.input(`vacation.busy.${i}.date`, { ph: '예) 1/10 ~ 1/12' })}</td>
            <td class="col-num">${UI.input(`vacation.busy.${i}.days`, { type: 'number', ph: '0', attrs: 'min="0" inputmode="numeric"' })}</td>
            <td class="col-del">${UI.del('vacation.busy', i)}</td>
          </tr>`
        )
        .join('');
      return `${UI.head('STEP 0', '방학 계산하기', '내 방학은 실제로 며칠일까?', 'ai')}
        ${UI.section('방학 기간')}
        <div class="period">
          <label class="stack"><span class="lbl">방학 시작일</span>${UI.input('vacation.start', { type: 'date' })}</label>
          <label class="stack"><span class="lbl">개학일</span>${UI.input('vacation.end', { type: 'date' })}</label>
          <div class="pill-total">총 ${live('total', 'b')} 일</div>
        </div>
        ${UI.section('공부하기 어려운 날', '여행, 명절, 가족 행사, 학원 특강 등')}
        <table class="tbl">
          <thead><tr><th>일정</th><th>날짜</th><th class="col-num">며칠</th><th class="col-del"></th></tr></thead>
          <tbody>${busy}</tbody>
        </table>
        <div class="row-actions">${UI.addBtn('vacation.busy', 'busy', '+ 일정 추가', 20)}</div>
        <div class="equation">
          <div class="eq-box"><span>총 방학 일수</span><p><b>${live('total')}</b>일</p></div>
          <div class="eq-op">−</div>
          <div class="eq-box"><span>어려운 날</span><p><b>${live('busy')}</b>일</p></div>
          <div class="eq-op">=</div>
          <div class="eq-box dark"><span>실제로 쓸 수 있는 날</span><p><b>${live('usable')}</b>일</p></div>
        </div>
        ${UI.ai('prompt')}
        ${UI.carry(live('carry'))}`;
    },
  },

  /* ───────── STEP 0 · 잘하고 싶은 과목 ───────── */
  {
    id: 'subjects', group: 0, title: '잘하고 싶은 과목',
    validate() {
      const subs = Store.data.subjects;
      if (!subs.length) return '잘하고 싶은 과목을 하나 이상 적어 주세요.';
      const empty = subs.find((s) => !s.why.trim() && !s.block.trim());
      if (empty) return `'${empty.name}' 칸이 비어 있어요. 스스로 생각 구간이라 직접 적어야 넘어갈 수 있어요.`;
    },
    live: {
      carry: () => {
        const names = Store.data.subjects.map((s) => esc(s.name));
        return names.length
          ? `과목 <b>${names.join(', ')}</b> → STEP 1 표에 자동으로 들어가요.`
          : '과목을 추가하면 다음 단계 표에 자동으로 들어가요.';
      },
    },
    render() {
      const subs = Store.data.subjects;
      const chips = subs
        .map((s, i) => `<span class="chip">${esc(s.name)}<button type="button" class="chip-x no-print" data-action="del-subject" data-index="${i}" aria-label="${esc(s.name)} 지우기">×</button></span>`)
        .join('');
      const cards = subs.length
        ? subs
            .map(
              (s, i) => `<div class="card">
                <p class="card-title"><span class="lbl">과목</span> ${esc(s.name)}</p>
                <label class="stack"><span class="lbl">왜 잘하고 싶을까?</span>${UI.area(`subjects.${i}.why`, '', 2)}</label>
                <label class="stack"><span class="lbl">왜 지금은 잘 안 될까?</span>${UI.area(`subjects.${i}.block`, '', 2)}</label>
              </div>`
            )
            .join('')
        : UI.empty('위에서 과목을 추가하면 여기에 질문 칸이 생겨요.');
      const hints = ['자기 객관화 부족 (아는 줄 알았는데 모름)', '집중력 (앉아 있어도 머리에 안 들어옴)', '복습을 안 함', '개념보다 문제만 풂', '시간 관리 (미루다가 몰아서 함)', '기초 개념에 구멍이 있음'];
      return `${UI.head('STEP 0', '잘하고 싶은 과목', '막연해도 괜찮아요', 'self')}
        ${UI.section('이번 방학, 잘하고 싶은 과목은?', '떠오르는 대로 다 적어 보세요. 아직 순서는 정하지 않아도 돼요.')}
        <div class="add-line no-print">
          <input class="field" id="subject-input" placeholder="과목 이름을 적고 Enter (예: 수학)" maxlength="20" autocomplete="off">
          <button type="button" class="btn btn-primary" data-action="add-subject">추가</button>
        </div>
        <div class="chips">${chips}</div>
        ${UI.section('왜 잘하고 싶을까? 그리고 왜 지금은 잘 안 될까?')}
        <div class="cards">${cards}</div>
        ${UI.hint('잘 안 되는 이유, 보통은 이런 것들이에요', `<ul class="hint-list">${hints.map((h) => `<li>${h}</li>`).join('')}</ul>`)}
        ${UI.carry(live('carry'))}`;
    },
  },

  /* ───────── STEP 1 · 나 돌아보기 ───────── */
  {
    id: 'check', group: 1, title: '나 돌아보기',
    validate() {
      const miss = Store.data.subjects.find((s) => !s.conf || !s.real);
      if (miss) return `'${miss.name}'의 자신감과 실제 실력을 모두 골라 주세요.`;
    },
    render() {
      const subs = Store.data.subjects;
      const head = UI.head('STEP 1', '나 돌아보기', '지난 학기를 냉정하게', 'self');
      if (!subs.length) return head + UI.empty('STEP 0에서 잘하고 싶은 과목을 먼저 적어 주세요.', UI.gotoBtn('subjects', '과목 적으러 가기'));

      const rows = subs
        .map((s, i) => {
          const gap = s.conf && s.real ? s.conf - s.real : null;
          const gapHtml = gap === null ? '' : `<span class="gap ${gap > 0 ? 'over' : gap < 0 ? 'under' : 'even'}">${gap > 0 ? '+' : ''}${gap}</span>`;
          return `<tr>
            <th class="subj">${esc(s.name)}</th>
            <td>${UI.scale(`subjects.${i}.conf`)}</td>
            <td>${UI.scale(`subjects.${i}.real`)}</td>
            <td><div class="memo">${gapHtml}${UI.input(`subjects.${i}.memo`, { ph: '한 줄 메모' })}</div></td>
          </tr>`;
        })
        .join('');

      const rated = subs.filter((s) => s.conf && s.real);
      let gapAnswer = '자신감과 실력을 고르면 차이가 가장 큰 과목을 찾아 드려요.';
      if (rated.length) {
        const max = Math.max(...rated.map((s) => Math.abs(s.conf - s.real)));
        const top = rated.filter((s) => Math.abs(s.conf - s.real) === max);
        if (max === 0) gapAnswer = '모든 과목에서 자신감과 실력이 같아요. 내 실력을 꽤 정확히 알고 있네요!';
        else
          gapAnswer = top
            .map((s) => {
              const note = s.conf > s.real ? '생각보다 실력이 낮아요. 아는 줄 알았는데 모르는 부분이 있을 수 있어요.' : '생각보다 잘하고 있어요. 자신감을 가져도 돼요.';
              return `<b>${esc(s.name)}</b> (자신감 ${s.conf} · 실력 ${s.real}) — ${note}`;
            })
            .join('<br>');
      }

      const tags = REASON_TAGS.map(
        (t, i) => `<label class="tag-row"><span>${t}</span>${UI.input(`check.tags.${i}`, { cls: 'line', ph: '과목 이름', attrs: 'list="subject-list"' })}</label>`
      ).join('');

      return `${head}
        <p class="lead small">자신감은 ‘내가 느끼는 실력’, 실제 실력은 ‘성적과 결과로 보이는 실력’이에요. 둘의 차이가 클수록 자기 객관화가 필요한 과목이에요.</p>
        <div class="tbl-wrap"><table class="tbl check-tbl">
          <thead><tr><th>과목</th><th>자신감 (1~5)</th><th>실제 실력 (1~5)</th><th>차이 · 한 줄 메모</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        ${UI.section('자신감과 실력이 가장 차이 나는 과목은?')}
        <div class="auto-answer">${gapAnswer}</div>
        ${UI.area('check.gapWhy', '왜 이렇게 차이가 날까? 스스로 생각해서 적어 보세요.', 2)}
        ${UI.section('과목별로 부족한 이유 고르기', '해당하는 이유 옆에 과목 이름을 적어 보세요')}
        ${UI.hint('잘 안 되는 이유, 보통은 이런 것들이에요', `<div class="tags">${tags}</div><p class="small-note">여기에 없는 이유라면 아래에 직접 적어 주세요.</p>`)}
        ${UI.area('check.other', '나만의 이유 (예: 수학 – 서술형 풀이를 끝까지 안 씀)', 2)}
        ${UI.subjectList()}
        ${UI.carry('자신감 vs 실력 차이와 부족한 이유 → STEP 2에서 우선순위를 정할 때 참고해요.')}`;
    },
  },

  /* ───────── STEP 2 · 목표 정하기 ───────── */
  {
    id: 'goal', group: 2, title: '목표 정하기',
    validate() {
      const g = Store.data.goal;
      if (!g.top[0].trim()) return '우선순위 1번 과목을 정해 주세요.';
      for (let i = 0; i < 3; i++) {
        if (g.top[i].trim() && !g.concrete[i].trim()) return `TOP ${i + 1}의 구체적인 목표를 적어 주세요. 숫자와 범위가 들어가면 좋아요.`;
      }
    },
    live: {
      carry: () => {
        const list = [0, 1, 2].map((i) => Calc.goal(i)).filter(Boolean);
        return list.length
          ? `<ol class="carry-list">${list.map((g) => `<li>${esc(g)}</li>`).join('')}</ol>→ STEP 3에서 해낼 수 있는 크기로 쪼개요.`
          : 'TOP 3 목표를 적으면 STEP 3 쪼개기에 자동으로 들어가요.';
      },
    },
    render() {
      const g = Store.data.goal;
      const subs = Store.data.subjects.map((s) => `<span class="chip">${esc(s.name)}</span>`).join('') || '<span class="muted">STEP 0에서 적은 과목이 없어요.</span>';
      const tops = [0, 1, 2]
        .map((i) => `<div class="top-card ${i === 0 ? 'first' : ''}"><span class="top-num">${i + 1}</span>${UI.input(`goal.top.${i}`, { cls: 'line', ph: '과목', attrs: 'list="subject-list"' })}</div>`)
        .join('');
      const rows = [0, 1, 2]
        .map(
          (i) => `<div class="goal-row">
            <p class="goal-label">TOP ${i + 1}${g.top[i] ? ` · ${esc(g.top[i])}` : ''}</p>
            <div class="goal-pair">
              <label class="stack"><span class="lbl">막연한 목표</span>${UI.input(`goal.vague.${i}`, { cls: 'line', ph: '예) 열심히 하기' })}</label>
              <span class="arrow">→</span>
              <label class="stack"><span class="lbl">구체적인 목표</span>${UI.input(`goal.concrete.${i}`, { cls: 'line', ph: '숫자와 범위가 있는 목표' })}</label>
            </div>
          </div>`
        )
        .join('');
      return `${UI.head('STEP 2', '목표 정하기', '막연함을 구체적으로', 'self')}
        ${UI.section('지금까지 내가 고른 과목 확인하기')}
        <div class="grid-2">
          <div class="soft-box"><p class="box-title">STEP 0 · 1에서 고른 과목</p><div class="chips">${subs}</div></div>
          <div class="soft-box"><p class="box-title">학교에서 고른 선택과목 <span class="muted">다음 학년에 들을 과목도 꼭 확인해요</span></p>${UI.input('goal.school', { cls: 'line', ph: '예) 확률과 통계, 물리학' })}</div>
        </div>
        ${UI.section('우선순위 TOP 3')}
        <div class="tops">${tops}</div>
        ${UI.section('목표 바꾸기 연습', '막연한 목표를 숫자와 범위가 있는 목표로')}
        <div class="example"><span class="ex-tag">예시</span><span>수학 열심히 하기</span><span class="arrow">→</span><span>수학 3단원 개념 + 문제집 1권 끝내기</span></div>
        ${rows}
        ${UI.hint('감이 안 잡힌다면 이 순서로 물어보세요', `<div class="ask-order"><span class="ask-step"><b>1</b> 선생님께 먼저</span><span class="arrow">→</span><span class="ask-step"><b>2</b> AI와 대화하며</span></div><p class="small-note">선생님은 내 실력과 학교 진도를 알고 있어요. AI는 그다음에 생각을 정리하는 데 써요.</p>`)}
        ${UI.subjectList()}
        ${UI.carry(live('carry'))}`;
    },
  },

  /* ───────── STEP 3 · 쪼개기 ───────── */
  {
    id: 'split', group: 3, title: '쪼개기',
    live: Object.fromEntries(
      [0, 1, 2].map((i) => [
        `p${i}`,
        () => {
          const s = Store.data.split[i];
          return esc(
            `목표는 '${Calc.goal(i) || '○○'}'이고, 교재는 ${s.material.trim() || '○○'}, 총 분량은 ${s.total.trim() || '○○'}이야. 공부할 수 있는 날은 ${Calc.usable() || '○'}일이야. 하루 몇 쪽, 며칠에 한 단원처럼 나에게 맞게 쪼개 줘.`
          );
        },
      ])
    ),
    render() {
      const cards = [0, 1, 2]
        .map(
          (i) => `<div class="split-card">
            <div class="split-side"><b>TOP ${i + 1}</b>${UI.flake(30)}</div>
            <div class="split-main">
              <p class="split-goal"><span class="lbl">목표</span> ${Calc.goal(i) ? esc(Calc.goal(i)) : `<span class="muted">STEP 2에서 TOP ${i + 1} 목표를 정하면 여기에 나와요</span>`}</p>
              <div class="grid-2">
                <label class="stack"><span class="lbl">교재 · 자료</span>${UI.input(`split.${i}.material`, { cls: 'line', ph: '예) 개념원리 수학 상' })}</label>
                <label class="stack"><span class="lbl">총 분량</span>${UI.input(`split.${i}.total`, { cls: 'line', ph: '예) 320쪽 / 12단원 / 40강' })}</label>
              </div>
              <label class="stack"><span class="lbl">나만의 쪼개기</span>${UI.area(`split.${i}.method`, '예) 평일 하루 15쪽, 주말은 복습만 / 3일에 한 단원', 3)}</label>
              ${UI.ai(`p${i}`, 'AI에게 이렇게 물어봐도 돼요')}
            </div>
          </div>`
        )
        .join('');
      return `${UI.head('STEP 3', '쪼개기', '목표를 해낼 수 있는 크기로', 'ai')}
        <p class="lead small">쪼개는 방식은 자유예요. ‘하루 몇 쪽’도, ‘몇 단원을 며칠 컷’도, ‘인강 몇 강씩’도 좋아요. 나에게 맞는 방식으로 적어 보세요.</p>
        ${cards}`;
    },
  },

  /* ───────── STEP 3 · 하루 분량 계산 ───────── */
  {
    id: 'quota', group: 3, title: '하루 분량 계산',
    live: Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        `d${i}`,
        () => {
          const q = Store.data.quota[i];
          return q ? esc(Calc.daily(q) || '–') : '';
        },
      ])
    ),
    render() {
      const u = Calc.usable();
      const cards = Store.data.quota
        .map((q, i) => {
          const units = UNITS.map((x) => `<option ${x === q.unit ? 'selected' : ''}>${x}</option>`).join('');
          return `<div class="quota-card">
            <div class="quota-head">
              <span class="num-badge">${i + 1}</span>
              ${UI.input(`quota.${i}.subject`, { cls: 'line', ph: '과목', attrs: 'list="subject-list"' })}
              ${UI.input(`quota.${i}.material`, { cls: 'line', ph: '교재' })}
              ${UI.del('quota', i)}
            </div>
            <div class="equation small">
              <div class="eq-box"><span>총 분량</span><div class="inline-pair">${UI.input(`quota.${i}.total`, { type: 'number', ph: '0', attrs: 'min="0" inputmode="decimal"' })}<select class="field" data-path="quota.${i}.unit" aria-label="단위">${units}</select></div></div>
              <div class="eq-op">÷</div>
              <div class="eq-box"><span>쓸 수 있는 날</span><p><b>${u || '–'}</b>일</p></div>
              <div class="eq-op">=</div>
              <div class="eq-box dark"><span>하루 분량</span><p><b>${live(`d${i}`)}</b></p></div>
            </div>
          </div>`;
        })
        .join('');
      return `${UI.head('STEP 3', '하루 분량 계산', '총 분량 ÷ 쓸 수 있는 날', 'ai')}
        <div class="tip"><b>방학엔 모든 과목을 조금씩이라도 건드려 보는 게 좋아요!</b><br>그래서 과목별로 하루 분량을 계산해요. 서로 다른 과목으로 최대 12칸까지 채울 수 있어요. ‘쓸 수 있는 날’은 STEP 0에서 계산한 숫자가 자동으로 들어가요.</div>
        ${u ? '' : `<div class="warn">아직 쓸 수 있는 날이 없어요. ${UI.gotoBtn('calc', 'STEP 0 방학 계산하러 가기')}</div>`}
        <div class="row-actions">
          <button type="button" class="btn btn-ghost btn-sm no-print" data-action="load-top">STEP 2·3의 TOP 3 불러오기</button>
        </div>
        <div class="quota-grid">${cards}</div>
        <div class="row-actions">${UI.addBtn('quota', 'quota', '+ 과목 추가', 12)}</div>
        ${UI.subjectList()}
        ${UI.carry('과목별 하루 분량 → STEP 5 하루 학습 플래너에서 ‘하루 분량 불러오기’ 버튼으로 오늘 할 일에 넣을 수 있어요.')}`;
    },
  },

  /* ───────── STEP 4 · 달력 ───────── */
  {
    id: 'calendar', group: 4, title: '달력에 일정 표시',
    render() {
      const head = UI.head('STEP 4', '시간 확보하기', '고정 일정부터 표시하기', 'ai');
      const v = Store.data.vacation;
      const s = DateUtil.parse(v.start);
      const e = DateUtil.parse(v.end);
      if (!s || !e || e <= s) return head + UI.empty('STEP 0에서 방학 시작일과 개학일을 정하면 방학 달력이 만들어져요.', UI.gotoBtn('calc', '방학 계산하러 가기'));

      const busy = v.busy.filter((b) => b.name.trim());
      const busyHtml = busy.length
        ? `<div class="ref-line"><span class="lbl">STEP 0에서 적은 어려운 날</span>${busy.map((b) => `<span class="chip small">${esc(b.name)} ${esc(b.date)}</span>`).join('')}</div>`
        : '';

      let months = '';
      for (let m = new Date(s.getFullYear(), s.getMonth(), 1); m <= e; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
        const daysIn = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        let cells = '<div class="cal-cell blank"></div>'.repeat(m.getDay());
        for (let d = 1; d <= daysIn; d++) {
          const date = new Date(m.getFullYear(), m.getMonth(), d);
          const iso = DateUtil.iso(date);
          const hol = holidayOf(iso);
          const inRange = date >= s && date < e;
          const isEnd = iso === v.end;
          const cls = [
            inRange ? 'in' : 'out',
            date.getDay() === 0 || hol ? 'sun' : date.getDay() === 6 ? 'sat' : '',
            isEnd ? 'end' : '',
          ].join(' ');
          cells += `<div class="cal-cell ${cls}">
            <div class="cal-top"><span class="cal-day">${d}</span><span class="cal-hol">${isEnd ? '개학' : hol}</span></div>
            ${inRange ? `<textarea class="cal-input" data-path="calendar.${iso}" rows="2" aria-label="${m.getMonth() + 1}월 ${d}일 일정">${esc(Store.data.calendar[iso])}</textarea>` : ''}
          </div>`;
        }
        months += `<div class="month">
          <p class="month-title"><small>${m.getFullYear()}년</small> ${m.getMonth() + 1}월</p>
          <div class="cal-grid">
            ${['일', '월', '화', '수', '목', '금', '토'].map((w, i) => `<div class="cal-wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}
            ${cells}
          </div>
        </div>`;
      }
      return `${head}
        <div class="tip center">꼭 이 달력이 아니어도 괜찮아요. 휴대폰 캘린더든 탁상 달력이든 편한 걸 쓰세요!</div>
        <p class="lead small">학원, 여행, 명절 같은 고정 일정을 먼저 적고, 남은 칸에 STEP 3의 분량을 넣어요. 달력에는 양력 공휴일만 표시돼요. 설 연휴는 직접 적어 주세요.</p>
        ${busyHtml}
        ${months}`;
    },
  },

  /* ───────── STEP 4 · 나의 기본 하루 ───────── */
  {
    id: 'routine', group: 4, title: '나의 기본 하루',
    live: {
      prompt: () => {
        const p = Store.data.dayplan;
        const fixed = p.fixed.map((x) => x.trim()).filter(Boolean).join(', ');
        const need = Store.data.quota
          .filter((q) => q.subject.trim())
          .map((q) => `${q.subject.trim()} ${Calc.daily(q) || ''}`.trim())
          .join(', ');
        return esc(`고정 일정이 ${fixed || '○○'}이고, 하루에 ${need || '수학 2시간, 영어 1시간'}씩 공부해야 해. 하루 시간표 짜 줘.`);
      },
    },
    render() {
      const p = Store.data.dayplan;
      const fixed = [0, 1, 2, 3].map((i) => UI.input(`dayplan.fixed.${i}`, { ph: i === 0 ? '예) 학원 수학 월·수·금 14~17시' : '고정 일정' })).join('');
      const bar = (key, label) => {
        const cells = p[key]
          .map((st, h) => `<button type="button" class="bar-cell ${st}" data-action="cycle" data-path="dayplan.${key}.${h}" title="${6 + h}시 ~ ${7 + h}시" aria-label="${label} ${6 + h}시"></button>`)
          .join('');
        const study = p[key].filter((x) => x === 'study').length;
        return `<div class="bar-row">
          <span class="bar-label">${label}</span>
          <div class="bar-wrap"><div class="bar">${cells}</div>
          <div class="bar-scale">${[6, 9, 12, 15, 18, 21, 24].map((t) => `<span style="left:${((t - 6) / 18) * 100}%">${t}</span>`).join('')}</div></div>
          <span class="bar-sum">공부 ${study}시간</span>
        </div>`;
      };
      const slots = p.slots
        .map(
          (s, i) => `<tr>
            <td>${UI.input(`dayplan.slots.${i}.time`, { ph: '예) 9~11시' })}</td>
            <td>${UI.input(`dayplan.slots.${i}.subject`, { ph: '과목', attrs: 'list="subject-list"' })}</td>
            <td>${UI.input(`dayplan.slots.${i}.todo`, { ph: '할 것' })}</td>
            <td class="col-del">${UI.del('dayplan.slots', i)}</td>
          </tr>`
        )
        .join('');
      return `${UI.head('STEP 4', '나의 기본 하루', '매일 돌아가는 뼈대 만들기', 'ai')}
        ${UI.section('고정 일정', '학원, 식사, 운동처럼 매일 정해진 것')}
        <div class="grid-2">${fixed}</div>
        ${UI.section('하루 시간 막대', '칸을 누를 때마다 빈칸 → 고정 일정 → 공부 시간으로 바뀌어요')}
        <div class="legend"><span><i class="lg fixed"></i>고정 일정</span><span><i class="lg study"></i>공부 시간</span></div>
        ${bar('weekday', '평일')}
        ${bar('weekend', '주말')}
        ${UI.section('공부 시간 배치')}
        <table class="tbl">
          <thead><tr><th>시간대</th><th>과목</th><th>할 것</th><th class="col-del"></th></tr></thead>
          <tbody>${slots}</tbody>
        </table>
        <div class="row-actions">${UI.addBtn('dayplan.slots', 'slot', '+ 줄 추가', 16)}</div>
        ${UI.ai('prompt')}
        ${UI.subjectList()}`;
    },
  },

  /* ───────── 중간 표지 ───────── */
  {
    id: 'interlude', group: 5, title: '계획은 여기까지!', noPrint: true,
    render() {
      return `<section class="interlude">
        ${UI.snowfield(24, 3)}
        <div class="interlude-inner">
          <p class="inter-kicker">계획은 여기까지!</p>
          <h2 class="inter-title">이제 플래너 들고<br>방학 갓생 시작</h2>
          <div class="cover-line"></div>
          <p class="inter-desc">다음 장부터는 매일, 매주 기록하는 실행 페이지예요.<br>방학 동안 매일 이 앱을 열어서 기록해 보세요.</p>
        </div>
      </section>`;
    },
  },

  /* ───────── STEP 5 · 하루 학습 플래너 ───────── */
  {
    id: 'daily', group: 5, title: '하루 학습 플래너',
    render() {
      const iso = Calc.currentDay();
      const d = Calc.ensureDay(iso);
      const date = DateUtil.parse(iso);
      const wdIdx = (date.getDay() + 6) % 7;
      const base = `days.${iso}`;
      const timeline = Array.from({ length: 19 }, (_, k) => {
        const hh = String(6 + k).padStart(2, '0');
        return `<div class="tl-row"><span class="tl-h">${hh}</span>${UI.input(`${base}.time.${hh}`, { cls: 'tl-input' })}</div>`;
      }).join('');
      const todos = d.todos
        .map(
          (t, i) => `<tr class="${t.done ? 'done' : ''}">
            <td>${UI.input(`${base}.todos.${i}.subject`, { ph: '과목', attrs: 'list="subject-list"' })}</td>
            <td>${UI.input(`${base}.todos.${i}.text`, { ph: '할 것' })}</td>
            <td class="col-check"><input type="checkbox" class="check" data-path="${base}.todos.${i}.done" ${t.done ? 'checked' : ''} aria-label="완료"></td>
            <td class="col-del">${UI.del(`${base}.todos`, i)}</td>
          </tr>`
        )
        .join('');
      const st = Calc.dayStats(iso);
      const pct = st && st.todos ? Math.round((st.done / st.todos) * 100) : 0;
      return `${UI.head('STEP 5', '하루 학습 플래너', 'DAILY')}
        <div class="day-bar">
          <button type="button" class="icon-btn big no-print" data-action="day-shift" data-delta="-1" aria-label="전날">‹</button>
          <label class="stack day-date"><span class="lbl">날짜</span>${UI.input('currentDay', { type: 'date' })}</label>
          <button type="button" class="icon-btn big no-print" data-action="day-shift" data-delta="1" aria-label="다음 날">›</button>
          <div class="weekdays">${WEEK_KO.map((w, i) => `<span class="wd ${i === wdIdx ? 'on' : ''}">${w}</span>`).join('')}</div>
          <div class="dday">${Calc.dday(iso)}</div>
        </div>
        <label class="goal-pill"><span>오늘의 핵심 목표</span>${UI.input(`${base}.goal`, { cls: 'line', ph: '오늘 꼭 해낼 한 가지' })}</label>
        <div class="daily-grid">
          <div class="timeline">${timeline}</div>
          <div>
            ${UI.section('오늘 할 일')}
            <table class="tbl todo-tbl">
              <thead><tr><th>과목</th><th>할 것</th><th class="col-check">완료</th><th class="col-del"></th></tr></thead>
              <tbody>${todos}</tbody>
            </table>
            <div class="row-actions">
              ${UI.addBtn(`${base}.todos`, 'todo', '+ 할 일', 30)}
              <button type="button" class="btn btn-ghost btn-sm no-print" data-action="load-todos">STEP 3 하루 분량 불러오기</button>
            </div>
            <div class="progress-line"><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><span>${st ? st.done : 0} / ${st ? st.todos : 0} 완료 · ${pct}%</span></div>
            ${UI.section('오늘 공부 시간')}
            <div class="study-time">${UI.input(`${base}.h`, { type: 'number', attrs: 'min="0" max="24" inputmode="numeric"' })}<span>시간</span>${UI.input(`${base}.m`, { type: 'number', attrs: 'min="0" max="59" step="10" inputmode="numeric"' })}<span>분</span></div>
            ${UI.section('오늘의 피드백')}
            <div class="feedback">
              <label class="stack"><span class="lbl">잘한 것</span>${UI.area(`${base}.good`, '', 3)}</label>
              <label class="stack"><span class="lbl">내일 바꿀 것</span>${UI.area(`${base}.change`, '', 3)}</label>
            </div>
          </div>
        </div>
        ${UI.subjectList()}`;
    },
  },

  /* ───────── STEP 5 · 주간 기록 ───────── */
  {
    id: 'weekly', group: 5, title: '주간 기록',
    render() {
      const weeks = Calc.weeks();
      let cur = Store.data.currentWeek;
      if (!weeks.includes(cur)) {
        const thisWeek = DateUtil.iso(DateUtil.monday(DateUtil.today()));
        cur = weeks.includes(thisWeek) ? thisWeek : weeks[0];
        Store.data.currentWeek = cur;
      }
      if (!Store.data.weeks[cur]) Store.data.weeks[cur] = { late: '', change: '' };
      const mon = DateUtil.parse(cur);
      const options = weeks
        .map((w, i) => `<option value="${w}" ${w === cur ? 'selected' : ''}>${i + 1}주차 · ${DateUtil.short(w)} ~ ${DateUtil.short(DateUtil.addDays(DateUtil.parse(w), 6))}</option>`)
        .join('');
      let totalMins = 0;
      const ratios = [];
      const rows = WEEK_KO.map((w, k) => {
        const iso = DateUtil.iso(DateUtil.addDays(mon, k));
        const st = Calc.dayStats(iso);
        const mark = Calc.mark(st);
        if (st) totalMins += st.mins;
        if (st && st.todos) ratios.push(st.done / st.todos);
        return `<tr>
          <td><button type="button" class="day-chip" data-action="open-day" data-date="${iso}" title="이날 플래너 열기">${w}<small>${DateUtil.short(iso)}</small></button></td>
          <td class="did">${st && st.doneText ? esc(st.doneText) : '<span class="muted">기록 없음</span>'}</td>
          <td class="col-time">${st ? Calc.fmtMins(st.mins) : '–'}</td>
          <td class="marks">${['○', '△', '×'].map((m) => `<span class="${m === mark ? 'on' : ''}">${m}</span>`).join('')}</td>
        </tr>`;
      }).join('');
      const rate = ratios.length ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100) : null;
      return `${UI.head('STEP 5', '주간 기록', '이번 주에 내가 한 것')}
        <div class="week-bar">
          <label class="stack"><span class="lbl">주차</span><select class="field" data-path="currentWeek">${options}</select></label>
          <p class="small-note">하루 학습 플래너에 기록한 내용으로 자동으로 채워져요. 요일을 누르면 그날 플래너로 가요.</p>
        </div>
        <div class="tbl-wrap"><table class="tbl week-tbl">
          <thead class="dark"><tr><th>요일</th><th>내가 한 것</th><th class="col-time">공부 시간</th><th>계획 달성</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <div class="grid-2 stats">
          <div class="stat dark"><span>이번 주 계획 달성률</span><p><b>${rate === null ? '–' : rate}</b>%</p></div>
          <div class="stat"><span>이번 주 총 공부 시간</span><p><b>${Calc.fmtMins(totalMins)}</b></p></div>
        </div>
        ${UI.section('밀린 것과 처리 방법')}
        ${UI.area(`weeks.${cur}.late`, '예) 영어 단어 2일 밀림 → 주말에 30분씩 추가', 2)}
        ${UI.section('다음 주에 바꿀 것')}
        ${UI.area(`weeks.${cur}.change`, '', 2)}
        <p class="small-note">달성 표시는 그날 할 일 중 80% 이상 끝내면 ○, 40% 이상이면 △, 그보다 적으면 ×예요.</p>`;
    },
  },

  /* ───────── STEP 6 · 중간 점검 ───────── */
  {
    id: 'mid', group: 6, title: '중간 점검',
    render() {
      const goals = [0, 1, 2].map((i) => Calc.goal(i)).filter(Boolean);
      const rows = [0, 1, 2, 3]
        .map(
          (i) => `<div class="change-card">
            <span class="change-num">${i + 1}</span>
            <div class="change-main">
              <div class="goal-pair">
                <label class="stack"><span class="lbl">기존 목표</span>${UI.input(`mid.changes.${i}.before`, { cls: 'line', ph: Calc.goal(i) || '' })}</label>
                <span class="arrow">→</span>
                <label class="stack"><span class="lbl accent">새 목표</span>${UI.input(`mid.changes.${i}.after`, { cls: 'line' })}</label>
              </div>
              <label class="inline-label"><span class="lbl">바꾼 이유</span>${UI.input(`mid.changes.${i}.why`, { cls: 'dashed' })}</label>
            </div>
          </div>`
        )
        .join('');
      return `${UI.head('STEP 6', '중간 점검', '방학 절반쯤 왔을 때', 'self')}
        <div class="pass-box"><b>버틸 만하다면? 이 페이지는 쿨하게 패스!</b><p>목표 수정은 정말 힘들 때만 쓰는 비상구예요. 할 만하면 원래 목표 그대로 밀고 가요.</p></div>
        ${goals.length ? `<div class="ref-line"><span class="lbl">지금 내 목표</span>${goals.map((g) => `<span class="chip small">${esc(g)}</span>`).join('')}</div>` : ''}
        ${UI.section('지금까지 어땠나요?')}
        <div class="scale-row"><span>계획대로 된 정도</span>${UI.scale('mid.progress')}</div>
        <div class="scale-row"><span>체감 난이도</span>${UI.scale('mid.difficulty')}</div>
        ${UI.section('목표 조정하기')}
        ${rows}`;
    },
  },

  /* ───────── STEP 7 · 마무리 ───────── */
  {
    id: 'final', group: 7, title: '마무리',
    render() {
      const scores = [0, 1, 2]
        .map((i) => `<div class="score-row"><span class="score-label">TOP ${i + 1}</span><span class="score-goal">${esc(Calc.goal(i)) || '<span class="muted">목표 없음</span>'}</span>${UI.scale(`final.scores.${i}`)}</div>`)
        .join('');
      return `${UI.head('STEP 7', '마무리', '방학을 돌아보고 다음 학년으로', 'self')}
        ${UI.section('목표 달성도')}
        ${scores}
        ${UI.section('이번 방학에 잘한 점')}
        ${UI.area('final.good', '', 3)}
        ${UI.section('아쉬운 점')}
        ${UI.area('final.bad', '', 3)}
        ${UI.section('다음 학년으로 가져갈 것')}
        <div class="grid-2">
          <label class="soft-box stack"><span class="box-title">이어갈 습관 1개</span>${UI.area('final.keep', '', 2)}</label>
          <label class="plain-box stack"><span class="box-title">바꿀 것 1개</span>${UI.area('final.change', '', 2)}</label>
        </div>`;
    },
  },

  /* ───────── 완주 ───────── */
  {
    id: 'finish', group: 'end', title: '완주!',
    render() {
      const name = Store.data.profile.name.trim();
      return `<section class="cover finish">
        ${UI.snowfield(26, 11)}
        <div class="cover-inner">
          <div class="cover-flake">${UI.flake(110)}</div>
          <h2 class="finish-title">방학 갓생, 완주!</h2>
          <p class="cover-desc">${name ? `${esc(name)}, ` : ''}여기까지 온 나, 이미 다음 학년 준비 끝.</p>
          <div class="cover-card">
            <p class="box-title center">방학을 마친 나에게 한 마디</p>
            ${UI.input('final.message', { cls: 'line center' })}
          </div>
          <div class="finish-actions no-print">
            <button type="button" class="btn btn-primary" data-action="print-all">내 로드맵 전체 인쇄 · PDF 저장</button>
            <button type="button" class="btn btn-ghost" data-action="export">백업 파일 받기</button>
          </div>
        </div>
      </section>`;
    },
  },
];

const GROUPS = [
  { key: 'cover', step: '', label: '표지' },
  ...ROADMAP.map((r) => ({ key: r.n, step: `STEP ${r.n}`, label: r.t })),
  { key: 'end', step: '', label: '완주' },
];
