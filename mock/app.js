(() => {
  const KEY = 'task-board-mock';
  const $ = (id) => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2, 9);

  const sample = () => [
    { id: uid(), name: '未着手', cards: [
      { id: uid(), title: '要件定義', desc: '機能一覧と画面ラフを作る', due: '2026-12-10', pri: '2' },
      { id: uid(), title: 'DB設計', desc: '', due: '2026-12-05', pri: '1' } ] },
    { id: uid(), name: '進行中', cards: [
      { id: uid(), title: '画面設計', desc: '', due: '2026-12-12' } ] },
    { id: uid(), name: '完了', cards: [
      { id: uid(), title: '環境構築', desc: '', due: '' } ] },
  ];

  let lists = JSON.parse(localStorage.getItem(KEY) || 'null') || sample();
  const save = () => localStorage.setItem(KEY, JSON.stringify(lists));

  // UI state
  let openMenu = null, addingCardIn = null, addingList = false, renamingList = null;
  let editing = null; // {listId, cardId}
  let drag = null;    // {cardId, fromList}

  const PRI = { 1: '高', 2: '中', 3: '低' };
  const today = () => new Date().toISOString().slice(0, 10);
  const fmt = (d) => { const [, m, day] = d.split('-'); return `${+m}/${+day}`; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function render() {
    const board = $('board');
    board.innerHTML = '';
    lists.forEach((l) => board.appendChild(renderList(l)));
    if (addingList) {
      const f = el('div', 'list-form add-form');
      const inp = el('input'); inp.placeholder = 'リスト名を入力...'; inp.maxLength = 30;
      const err = el('span', 'error');
      const row = el('div', 'row');
      const ok = el('button', 'btn primary', '追加');
      const cancel = el('button', 'icon-btn', '✕');
      const submit = () => {
        if (!inp.value.trim()) { err.textContent = 'リスト名を入力してください'; inp.focus(); return; }
        lists.push({ id: uid(), name: inp.value.trim(), cards: [] });
        addingList = false; save(); render();
      };
      ok.onclick = submit;
      cancel.onclick = () => { addingList = false; render(); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') cancel.onclick(); };
      row.append(ok, cancel); f.append(inp, err, row); board.appendChild(f);
      setTimeout(() => inp.focus());
    } else {
      const b = el('button', 'add-list-btn', '+ リストを追加');
      b.onclick = () => { addingList = true; render(); };
      board.appendChild(b);
    }
  }

  function renderList(l) {
    const box = el('section', 'list');
    box.dataset.id = l.id;

    const head = el('div', 'list-head');
    if (renamingList === l.id) {
      const t = el('div', 'list-title'); const inp = el('input'); inp.value = l.name; inp.maxLength = 30;
      const done = () => { if (inp.value.trim()) l.name = inp.value.trim(); renamingList = null; save(); render(); };
      inp.onblur = done;
      inp.onkeydown = (e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { renamingList = null; render(); } };
      t.appendChild(inp); head.appendChild(t);
      setTimeout(() => { inp.focus(); inp.select(); });
    } else {
      const t = el('div', 'list-title', l.name);
      t.appendChild(el('span', 'count', `(${l.cards.length})`));
      head.appendChild(t);
    }
    const sortBtn = el('button', 'icon-btn sort-btn', '↕ 並べ替え');
    sortBtn.onclick = (e) => { e.stopPropagation(); openMenu = openMenu === 's' + l.id ? null : 's' + l.id; render(); };
    head.appendChild(sortBtn);
    if (openMenu === 's' + l.id) {
      const m = el('div', 'menu');
      const opt = (label, fn) => { const b = el('button', '', label); b.onclick = (e) => { e.stopPropagation(); openMenu = null; l.cards = fn(l.cards); save(); render(); }; m.appendChild(b); };
      // 未設定は常に末尾。同順位は現在の並びを維持(安定ソート)
      const byPri = (a, b) => (a.pri || 9) - (b.pri || 9);
      const byDue = (a, b) => (a.due || '9999').localeCompare(b.due || '9999');
      opt('優先度順(高→低)', (cs) => [...cs].sort(byPri));
      opt('期限順(近い→遠い)', (cs) => [...cs].sort(byDue));
      opt('優先度 → 期限', (cs) => [...cs].sort((a, b) => byPri(a, b) || byDue(a, b)));
      head.appendChild(m);
    }
    const menuBtn = el('button', 'icon-btn', '⋯');
    menuBtn.onclick = (e) => { e.stopPropagation(); openMenu = openMenu === l.id ? null : l.id; render(); };
    head.appendChild(menuBtn);
    if (openMenu === l.id) {
      const m = el('div', 'menu');
      const r = el('button', '', '名前を変更');
      r.onclick = (e) => { e.stopPropagation(); openMenu = null; renamingList = l.id; render(); };
      const d = el('button', 'red', 'リストを削除');
      d.onclick = (e) => {
        e.stopPropagation(); openMenu = null; render();
        confirmDialog(`リスト「${l.name}」を削除しますか?(カード${l.cards.length}枚も削除されます)`, () => {
          lists = lists.filter((x) => x.id !== l.id); save(); render();
        });
      };
      m.append(r, d); head.appendChild(m);
    }
    box.appendChild(head);

    const cards = el('div', 'cards');
    l.cards.forEach((c) => cards.appendChild(renderCard(l, c)));
    box.appendChild(cards);

    // drag & drop
    box.ondragover = (e) => {
      if (!drag) return;
      e.preventDefault();
      box.classList.add('drag-over');
      cards.querySelector('.drop-indicator')?.remove();
      const ind = el('div', 'drop-indicator');
      const after = [...cards.querySelectorAll('.card:not(.dragging)')].find((c) => {
        const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2;
      });
      cards.insertBefore(ind, after || null);
    };
    box.ondragleave = (e) => { if (!box.contains(e.relatedTarget)) { box.classList.remove('drag-over'); cards.querySelector('.drop-indicator')?.remove(); } };
    box.ondrop = (e) => {
      e.preventDefault();
      if (!drag) return;
      const ind = cards.querySelector('.drop-indicator');
      const idx = ind ? [...cards.children].filter((x) => x.classList.contains('card') || x === ind).indexOf(ind) : l.cards.length;
      const src = lists.find((x) => x.id === drag.fromList);
      const pos = src.cards.findIndex((c) => c.id === drag.cardId);
      const [card] = src.cards.splice(pos, 1);
      let at = idx;
      if (src === l && pos < idx) at--; // 同一リスト内の補正(indicator位置は元カードを含む)
      l.cards.splice(Math.max(0, at), 0, card);
      drag = null; save(); render();
    };

    // add card
    if (addingCardIn === l.id) {
      const f = el('div', 'add-form');
      const ta = el('textarea'); ta.rows = 2; ta.placeholder = 'タイトルを入力...'; ta.maxLength = 100;
      const err = el('span', 'error');
      const row = el('div', 'row');
      const ok = el('button', 'btn primary', '追加');
      const cancel = el('button', 'icon-btn', '✕');
      const submit = () => {
        if (!ta.value.trim()) { err.textContent = 'タイトルを入力してください'; ta.focus(); return; }
        l.cards.push({ id: uid(), title: ta.value.trim(), desc: '', due: '' });
        save(); render(); // フォームは開いたまま連続追加できる
      };
      ok.onclick = submit;
      cancel.onclick = () => { addingCardIn = null; render(); };
      ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } if (e.key === 'Escape') cancel.onclick(); };
      row.append(ok, cancel); f.append(ta, err, row); box.appendChild(f);
      setTimeout(() => ta.focus());
    } else {
      const b = el('button', 'add-card-btn', '+ カード追加');
      b.onclick = () => { addingCardIn = l.id; render(); };
      box.appendChild(b);
    }
    return box;
  }

  function renderCard(l, c) {
    const d = el('div', 'card');
    d.draggable = true;
    d.appendChild(el('div', '', c.title));
    if (c.pri || c.due) {
      const meta = el('div', 'meta');
      if (c.pri) meta.appendChild(el('span', 'pri pri-' + c.pri, '優先度 ' + PRI[c.pri]));
      if (c.due) {
        const over = c.due < today() && l.name !== '完了';
        meta.appendChild(el('span', 'due' + (over ? ' overdue' : ''), `📅 ${fmt(c.due)}${over ? ' 🔴' : ''}`));
      }
      d.appendChild(meta);
    }
    d.onclick = () => openModal(l.id, c.id);
    d.ondragstart = (e) => { drag = { cardId: c.id, fromList: l.id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.id); setTimeout(() => d.classList.add('dragging')); };
    d.ondragend = () => { drag = null; render(); };
    return d;
  }

  // ----- modal -----
  function openModal(listId, cardId) {
    const l = lists.find((x) => x.id === listId), c = l.cards.find((x) => x.id === cardId);
    editing = { listId, cardId };
    $('f-title').value = c.title; $('f-desc').value = c.desc; $('f-due').value = c.due; $('f-pri').value = c.pri || '';
    $('f-list').textContent = l.name; $('f-error').textContent = ''; $('f-title').classList.remove('invalid');
    $('modal').hidden = false; $('f-title').focus();
  }
  const closeModal = () => { $('modal').hidden = true; editing = null; };
  function saveModal() {
    const title = $('f-title').value.trim();
    if (!title) { $('f-error').textContent = 'タイトルを入力してください'; $('f-title').classList.add('invalid'); return; }
    const c = lists.find((x) => x.id === editing.listId).cards.find((x) => x.id === editing.cardId);
    c.title = title; c.desc = $('f-desc').value; c.due = $('f-due').value; c.pri = $('f-pri').value;
    save(); closeModal(); render();
  }

  let onConfirm = null;
  function confirmDialog(msg, cb) { $('confirm-msg').textContent = msg; onConfirm = cb; $('confirm').hidden = false; }

  $('btn-save').onclick = saveModal;
  $('card-form').onsubmit = (e) => { e.preventDefault(); saveModal(); };
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeModal));
  $('modal').onmousedown = (e) => { if (e.target === $('modal')) closeModal(); };
  $('btn-delete').onclick = () => {
    const { listId, cardId } = editing;
    confirmDialog('このカードを削除しますか?', () => {
      const l = lists.find((x) => x.id === listId);
      l.cards = l.cards.filter((x) => x.id !== cardId);
      save(); closeModal(); render();
    });
  };
  $('confirm-cancel').onclick = () => { $('confirm').hidden = true; onConfirm = null; };
  $('confirm-ok').onclick = () => { $('confirm').hidden = true; const cb = onConfirm; onConfirm = null; cb && cb(); };
  $('reset').onclick = () => confirmDialog('サンプルデータに戻しますか?(現在のデータは消えます)', () => { lists = sample(); save(); render(); });
  document.addEventListener('click', () => { if (openMenu) { openMenu = null; render(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('modal').hidden && $('confirm').hidden) closeModal(); });

  render();
})();
