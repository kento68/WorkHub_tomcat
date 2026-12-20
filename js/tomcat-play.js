'use strict';
(() => {
    const $ = id => document.getElementById(id), cat = $('play-cat'), stage = $('stage');
    if (!cat || !stage)
        return;
    // 共通歩行処理を利用し、遊び場固有の状態管理から分離する。
    const motion = window.WorkHubCatMotion?.create(cat);
    if (!motion)
        return;
    const { pose, restore } = motion;
    const W = 126, H = 90, reduced = matchMedia('(prefers-reduced-motion: reduce)'), toy = $('toy'), effect = $('effect'), lead = $('play-lead'), leadPath = lead.querySelector('path'), bubble = cat.querySelector('.wh-cat-bubble code');
    // 個人記録：サーバーを正とし、APIの応答を検証する。
    const defaults = () => ({ friend: 0, energy: 100, full: 60, count: 0, played: [], found: 0, course: 0 });
    const modeNames = { starball: '星ボール', free: '自由行動', feather: '猫じゃらし', laser: 'レーザー', ball: 'ボール', mouse: 'おもちゃのネズミ', feed: 'ごはん', pet: 'なでる', leash: 'リード散歩', hide: 'かくれんぼ', course: 'ミニコース', nap: 'お昼寝', yarn: '毛糸玉', butterfly: 'ちょうちょ', bell: '鈴', scratch: '爪とぎ', tunnel: 'トンネル', tidy: 'お片付け', bubble: 'シャボン玉', paper: '紙ボール', robotmouse: '自走ネズミ', fishing: '魚釣り' };
    const descriptions = { starball: '特別な星ボールを転がします。', bubble: 'ふわふわ浮く泡を追いかけます。', paper: '紙のボールを転がして遊びます。', robotmouse: 'ジグザグに逃げるネズミを追いかけます。', fishing: '魚のおもちゃを揺らして捕まえます。', free: '自由に歩くtomcatを眺めたり、クリックしてなでたりできます。', feather: '遊び場でカーソルを動かすと猫じゃらしを追いかけます。クリックでじゃれます。', laser: '赤い光を動かすと追いかけます。クリックで光を追わせましょう。', ball: '遊び場をクリックしてボールを転がし、tomcatに追いかけてもらいましょう。', mouse: '遊び場をクリックしておもちゃのネズミを置きます。', feed: '遊び場をクリックしておやつを置きます。近づくと食べます。', pet: 'tomcatをクリックしてなでましょう。', leash: 'カーソルやタッチ位置にリードを伸ばして一緒に散歩します。', hide: '3つの箱から1つ選び、tomcatとおもちゃを探しましょう。', course: '目印を順番にクリックして、tomcatを3か所へ案内しましょう。', nap: '猫の家で休憩。呼び寄せる・wakeUp(); で起きます。', yarn: 'クリックで毛糸玉を転がします。', butterfly: 'クリックでちょうちょが飛び、tomcatが追いかけます。', bell: 'クリックで鈴を置くと、tomcatが近づきます。', scratch: 'クリックで爪とぎを置きます。', tunnel: 'クリックでトンネルを置き、くぐって遊びます。', tidy: 'tomcatがおもちゃを一つずつ家へ運びます。家へ直接ドラッグしても片付けられます。' };
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    let stats = defaults(), ready = false, pending = 0, queue = Promise.resolve(), failed = false;
    const endpoint = document.body.dataset.bondUrl, csrf = document.body.dataset.csrf;
    const ranks = [[0, 'はじめまして'], [20, '顔なじみ'], [40, 'お友だち'], [60, 'なかよし'], [80, '大親友'], [100, '最高の相棒']];
    const specials = { greet: [20, 'greet();', '♪', 1000], stretch: [40, 'stretch();', '', 1300], happy: [60, 'happy();', '✦', 1000], snuggle: [80, 'snuggle();', '♥', 1400], love: [100, 'love();', '♥ ♥ ♥', 1600] };
    function rankFor(v) { return ranks.filter(([n]) => v >= n).at(-1); }
    function profileStatus(text) { $('bond-save').textContent = text; }
    async function request(event) {
        const opts = { credentials: 'same-origin', cache: 'no-store' };
        if (event) {
            opts.method = 'POST';
            opts.body = new URLSearchParams({ csrf, event });
        }
        const res = await fetch(endpoint, opts);
        if (!res.ok)
            throw new Error(String(res.status));
        const data = await res.json();
        if (!data || !['friend', 'energy', 'full'].every(k => Number.isInteger(data[k]) && data[k] >= 0 && data[k] <= 100) || !['count', 'found', 'course'].every(k => Number.isInteger(data[k]) && data[k] >= 0) || !Array.isArray(data.played) || !data.played.every(k => typeof k === 'string'))
            throw new Error('invalid');
        return data;
    }
    function fail(err) { failed = true; ready = false; profileStatus(['401', '403'].includes(err.message) ? 'ログイン期限切れ、または表示設定が変更されました。画面を再表示してください。' : '記録の取得・保存ができません。SQL適用・DB接続を確認し、画面を再表示してください。'); renderStats(); }
    async function loadProfile() { try {
        stats = await request();
        ready = true;
        renderStats();
        profileStatus('個人記録を読み込みました');
    }
    catch (err) {
        fail(err);
    } }
    // 報酬イベントはキューで直列化し、別の操作による上書きを防ぐ。
    function send(event) {
        if (!ready || failed || pending >= 12)
            return;
        pending++;
        profileStatus('保存中…');
        queue = queue.then(async () => {
            if (failed)
                return;
            const old = rankFor(stats.friend)[0];
            stats = await request(event);
            renderStats();
            if (event === 'reset') {
                life.favorites = {};
                saveLife();
                renderLife();
            }
            if (event !== 'reset' && rankFor(stats.friend)[0] > old)
                status('レベルアップ！ ' + rankFor(stats.friend)[1] + '：新しいモーション解放');
        }).catch(fail).finally(() => { pending--; if (!failed)
            profileStatus(pending ? '保存中…' : '保存済み'); renderStats(); });
    }
    const achievements = [['はじめまして', s => s.count >= 1], ['なかよし', s => s.friend >= 50], ['遊びの達人', s => s.played.length >= 6], ['お散歩仲間', s => s.played.includes('leash')], ['かくれんぼ名人', s => s.found >= 1], ['コースクリア', s => s.course >= 1], ['基本11種体験', s => ['free', 'feather', 'laser', 'ball', 'mouse', 'feed', 'pet', 'leash', 'hide', 'course', 'nap'].every(k => s.played.includes(k))]];
    function renderStats() { for (const k of ['friend', 'energy', 'full']) {
        $(k).value = stats[k];
        $(k + '-val').textContent = ready ? stats[k] : '—';
    } $('count').textContent = ready ? stats.count : '—'; let n = 0; $('badges').replaceChildren(...achievements.map(([name, fn]) => { const el = document.createElement('li'), ok = ready && fn(stats); if (ok)
        n++; el.dataset.earned = String(ok); el.textContent = (ok ? '✓ ' : '○ ') + name; return el; })); $('badge-count').textContent = n; cat.dataset.bond = String(rankFor(stats.friend)[0]); $('bond-rank').textContent = ready ? rankFor(stats.friend)[1] : '記録未取得'; const nextRank = ranks.find(([n]) => n > stats.friend); $('bond-next').textContent = ready ? (nextRank ? '次の解放まで ' + (nextRank[0] - stats.friend) + ' ポイント' : 'すべての仲良しモーション解放済み') : ''; document.querySelectorAll('[data-special]').forEach(b => { b.disabled = !ready || stats.friend < Number(b.dataset.unlock); b.title = b.disabled ? '仲良し度 ' + b.dataset.unlock + ' で解放' : 'モーションを再生'; }); $('reset').disabled = !ready || pending > 0; renderLife(); }
    const toyReward = { starball: 'ball', yarn: 'ball', butterfly: 'feather', bell: 'mouse', scratch: 'pet', tunnel: 'mouse', bubble: 'laser', paper: 'ball', robotmouse: 'mouse', fishing: 'feather' };
    function reward(kind) { noteFavorite(kind); send(toyReward[kind] || kind); }
    // 遊び場の行動状態・移動目標・アニメーション時間。
    let mode = 'free', paused = false, point = { x: 0, y: 0 }, target = null, cursor = null, goalKind = null, arrive = null, actEnd = 0, next = 0, last = 0, raf = 0, speed = 0, effectEnd = 0, courseIndex = 0, secret = 0, boxBusy = false, leashDistance = 0, leashEarned = false, lastReward = -Infinity, napAt = 0, napReward = false, roll = null;
    let inHouse = false, houseUntil = 0;
    const house = $('cat-house');
    // 猫の家：入口の座標と入退室・休憩。
    function housePoint() { const r = house.getBoundingClientRect(), b = stage.getBoundingClientRect(); return safe({ x: r.left + r.width / 2 - b.left, y: r.top + r.height * .78 - b.top }); }
    function leaveHouse() { if (!inHouse)
        return; inHouse = false; house.dataset.occupied = 'false'; cat.hidden = false; const p = housePoint(); place({ x: p.x, y: p.y + H * .6 }); action('idle'); }
    function enterHouse(rest = false) { if (paused)
        return; if (inHouse) {
        if (rest) {
            houseUntil = Infinity;
            napAt = performance.now();
        }
        return;
    } go(housePoint(), 'house', () => { inHouse = true; house.dataset.occupied = 'true'; cat.hidden = true; houseUntil = rest ? Infinity : performance.now() + 4500; napAt = performance.now(); status('home(); — 猫の家で休憩中'); }); }
    function toggleHouse() { if (paused)
        setPaused(false); if (inHouse || goalKind === 'house') {
        select('free');
        status('wakeUp(); — おうちから出ました');
    }
    else {
        select('nap');
    } }
    const center = () => ({ x: point.x + W / 2, y: point.y + H / 2 });
    function safe(p) { return { x: clamp(p.x, W / 2 + 6, Math.max(W / 2 + 6, stage.clientWidth - W / 2 - 6)), y: clamp(p.y, H / 2 + 24, Math.max(H / 2 + 24, stage.clientHeight - H / 2 - 6)) }; }
    function place(p) { p = safe(p); point = { x: p.x - W / 2, y: p.y - H / 2 }; cat.style.left = point.x + 'px'; cat.style.top = point.y + 'px'; }
    function status(s) { $('status').textContent = s; }
    let currentActionCode = '';
    function action(a, code) { if (cat.dataset.action !== a)
        lifeSound(a); currentActionCode = code || ''; if (a !== 'walk')
        restore(); cat.dataset.action = a; if (code) {
        const parts = code.split(/([.();])/);
        bubble.replaceChildren(...parts.filter(Boolean).map(part => { const span = document.createElement('span'); span.className = 'wh-cat-code-' + (/^[.();]$/.test(part) ? 'punct' : part === 'tomcat' ? 'obj' : 'fn'); span.textContent = part; return span; }));
    } }
    function toyImage(k) { const img = document.querySelector('button[data-mode="' + k + '"] .toy-icon,button[data-furniture="' + k + '"] .toy-icon'); if (!img)
        return null; const copy = img.cloneNode(); copy.className = 'toy-art'; return copy; }
    function toyAt(p, k, text) {
        if (toy.dataset.kind !== k || !toy.firstChild) {
            toy.style.removeProperty('--toy-roll-angle');
            const img = toyImage(k);
            toy.replaceChildren(img || document.createTextNode(text));
        }
        toy.dataset.kind = k;
        toy.hidden = false;
        toy.style.left = p.x + 'px';
        toy.style.top = p.y + 'px';
        toy.setAttribute('aria-label', (modeNames[k] || '目標') + ' — ドラッグで移動');
    }
    function showEffect(text) { effect.textContent = text; effect.hidden = false; effectEnd = performance.now() + 850; const c = center(); effect.style.left = c.x + 'px'; effect.style.top = Math.max(12, c.y - 48) + 'px'; }
    function animate(a, code, duration = 750) { roll = null; target = null; arrive = null; goalKind = null; speed = 0; action(a, code); actEnd = performance.now() + duration; }
    function go(p, kind, fn) { target = safe(p); goalKind = kind; arrive = fn || null; actEnd = 0; }
    function stop() { usingItem = null; roll = null; target = null; arrive = null; goalKind = null; actEnd = 0; speed = 0; restore(); action('idle'); }
    function pointer(e) { const b = stage.getBoundingClientRect(); return safe({ x: e.clientX - b.left, y: e.clientY - b.top }); }
    function drawLead() { if (mode !== 'leash' || !cursor || paused) {
        lead.hidden = true;
        lead.setAttribute('hidden', '');
        return;
    } lead.removeAttribute('hidden'); lead.setAttribute('viewBox', `0 0 ${stage.clientWidth} ${stage.clientHeight}`); const c = center(), x = c.x + (cat.dataset.facing === 'left' ? -12 : 12), y = c.y + 6; leadPath.setAttribute('d', `M ${x} ${y} Q ${(x + cursor.x) / 2} ${(y + cursor.y) / 2 + 12} ${cursor.x} ${cursor.y}`); }
    function track(p) { cursor = p; if (!['feather', 'laser', 'leash'].includes(mode) || paused || drag?.active)
        return; toyAt(p, mode, mode === 'feather' ? '🪶' : ''); const c = center(), dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy), gap = mode === 'leash' ? 90 : 60; if (d > gap + 6) {
        go({ x: p.x - dx / d * gap, y: p.y - dy / d * gap }, mode, null);
    }
    else {
        if (goalKind === mode)
            stop();
        if (mode === 'leash')
            action('leashwait', 'walk();');
    } drawLead(); }
    function pet() { if (paused)
        return; if (mode === 'tidy') {
        exitTidy();
    } leaveHouse(); if (mode === 'nap')
        select('free'); if (mode === 'hide' && boxBusy)
        return; boxBusy = false; const level = ready ? stats.friend : 0; const k = level >= 100 ? 'love' : level >= 80 ? 'snuggle' : level >= 60 ? 'happy' : level >= 40 ? 'stretch' : level >= 20 ? 'greet' : null; if (k) {
        const [, code, fx, duration] = specials[k];
        animate(k, code, duration);
        if (fx)
            showEffect(fx);
        status(code + ' — なかよしの反応');
    }
    else {
        animate('pet', 'purr();');
        showEffect('♥');
        status('purr(); — ごろごろ。');
    } reward('pet'); }
    function finishToy(k) { toy.hidden = k === 'feed'; animate(k === 'feed' ? 'sniff' : 'pounce', k === 'feed' ? 'eat();' : 'catch();'); reward(k, 3, k === 'feed' ? 3 : -2, k === 'feed' ? 12 : 0); showEffect(k === 'feed' ? '♥' : '✦'); status(k === 'feed' ? 'eat(); — おやつを食べました。' : 'catch(); — おもちゃを捕まえました！'); }
    function playNewToy(k, p) {
        const c = center(), dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1;
        const ux = dx / d, uy = dy / d;
        const offsets = k === 'robotmouse' ? [[42, 25], [88, -28], [126, 15]] : k === 'bubble' ? [[20, -28], [45, -60], [75, -85]] : k === 'fishing' ? [[18, -24], [42, 16], [60, -12]] : [[75, 12]];
        const points = [p, ...offsets.map(([a, b]) => safe({ x: p.x + ux * a - uy * b, y: p.y + uy * a + ux * b }))];
        toyAt(p, k, '');
        let i = 1;
        function chase() { const from = points[i - 1], to = points[i]; roll = { from, to, start: performance.now(), kind: k, text: '', duration: ['paper', 'starball'].includes(k) ? 550 : 650 }; go(to, k, () => { if (mode !== k)
            return; if (++i < points.length) {
            chase();
            return;
        } toy.hidden = k === 'bubble'; animate('pounce', k === 'bubble' ? 'pop();' : k === 'fishing' ? 'fish.catch();' : 'catch();'); reward(k); showEffect(k === 'bubble' ? '○ ✧' : '✦'); status(k === 'bubble' ? 'pop(); — シャボン玉を割りました！' : k === 'fishing' ? 'fish.catch(); — 魚のおもちゃを捕まえました！' : 'catch(); — おもちゃを捕まえました！'); }); }
        chase();
    }
    function interact(p) { if (!itemUnlocked(mode) || paused || mode === 'tidy')
        return; if (inHouse && mode !== 'nap')
        leaveHouse(); cursor = p; switch (mode) {
        case 'starball':
        case 'bubble':
        case 'paper':
        case 'robotmouse':
        case 'fishing':
            playNewToy(mode, p);
            break;
        case 'free':
            go(p, 'free', () => { reward('free', 1, 0); animate('command', 'meow();', 800); });
            break;
        case 'feather':
        case 'laser':
            toyAt(p, mode, mode === 'feather' ? '🪶' : '');
            go(p, mode, () => finishToy(mode));
            break;
        case 'ball': {
            const c = center(), dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1, end = safe({ x: p.x + dx / d * 65, y: p.y + dy / d * 65 });
            toyAt(p, 'ball', '');
            roll = { from: p, to: end, start: performance.now() };
            go(end, 'ball', () => finishToy('ball'));
            break;
        }
        case 'yarn':
        case 'butterfly':
        case 'bell':
        case 'scratch':
        case 'tunnel': {
            const k = mode;
            const icons = { yarn: '🧶', butterfly: '🦋', bell: '🔔', scratch: '', tunnel: '' };
            const c = center(), dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1;
            const end = ['yarn', 'butterfly'].includes(k) ? safe({ x: p.x + dx / d * 85, y: p.y + dy / d * 85 }) : p;
            toyAt(p, k, icons[k]);
            if (k === 'yarn' || k === 'butterfly')
                roll = { from: p, to: end, start: performance.now(), kind: k, text: icons[k] };
            go(end, k, () => { reward(k); if (k === 'scratch') {
                animate('scratch', 'scratch();', 1300);
                showEffect('✦');
                status('scratch(); — 爪とぎ中');
            }
            else if (k === 'tunnel') {
                animate('crawl', 'crawl();', 950);
                showEffect('✦');
                status('crawl(); — トンネル遊び');
            }
            else {
                animate('pounce', k === 'bell' ? 'ring();' : 'catch();');
                showEffect('✦');
                status('catch(); — おもちゃで遊びました');
            } /* おもちゃは遊び終えても残す。 */ });
            break;
        }
        case 'mouse':
        case 'feed':
            toyAt(p, mode, mode === 'mouse' ? '🐭' : '🐟');
            go(p, mode, () => finishToy(mode));
            break;
        case 'pet':
            pet();
            break;
        case 'leash':
            track(p);
            break;
        case 'nap':
            status('sleep(); — 休憩中。wakeUp(); で起きます。');
            break;
    } }
    function resetCourse() { courseIndex = 0; [...$('course').children].forEach((el, i) => { el.dataset.active = String(i === 0); el.dataset.done = 'false'; }); }
    function select(k, keepActive = false) { if (!itemUnlocked(k) || !Object.hasOwn(modeNames, k))
        return false; if (mode === 'tidy' && k !== 'tidy' && !keepActive && activeToy()) {
        const t = snapshotToy();
        if (!parkable.has(t.kind) || roomItems.size >= 8) {
            exitTidy('お片付けを中止しました。残ったおもちゃを収納してから遊びを切り替えてください。');
            return false;
        }
        cancelTidyTask();
        stop();
        addRoomItem(t.kind, 'toy', safe(t));
    } cancelTidyTask(); toy.style.removeProperty('--toy-roll-angle'); leaveHouse(); stop(); mode = k; cursor = null; toy.hidden = true; effect.hidden = true; $('hiding').hidden = k !== 'hide'; $('course').hidden = k !== 'course'; lead.setAttribute('hidden', ''); boxBusy = false; leashDistance = 0; leashEarned = false; napReward = false; next = performance.now() + 500; for (const b of document.querySelectorAll('[data-mode]'))
        b.setAttribute('aria-pressed', String(b.dataset.mode === k)); $('mode-title').textContent = modeNames[k]; $('instructions').textContent = descriptions[k]; status(modeNames[k] + 'モード'); updateTidyUI(); if (k === 'hide') {
        secret = Math.floor(Math.random() * 3);
        for (const b of $('hiding').children) {
            b.dataset.found = 'false';
            b.textContent = '箱 ' + String.fromCharCode(65 + Number(b.dataset.box));
        }
    } if (k === 'course')
        resetCourse(); if (k === 'nap') {
        napAt = performance.now();
        enterHouse(true);
    }
    else if (k === 'leash') {
        action('leashwait', 'walk();');
    } return true; }
    function boxPick(b) { if (paused || mode !== 'hide' || boxBusy)
        return; boxBusy = true; const rect = b.getBoundingClientRect(), sr = stage.getBoundingClientRect(); const p = { x: rect.left + rect.width / 2 - sr.left, y: rect.bottom - sr.top + H / 2 + 5 }; go(p, 'hide', () => { boxBusy = false; const yes = Number(b.dataset.box) === secret; b.dataset.found = String(yes); b.textContent = yes ? '発見！' : 'からっぽ'; animate('sniff', yes ? 'found();' : 'sniff();'); status(yes ? 'found(); — おもちゃを見つけた！' : 'sniff(); — 別の箱を探そう。'); if (yes) {
        reward('found');
        showEffect('★');
        boxBusy = true;
        next = performance.now() + 1600;
    }
    else
        reward('hide', 1, 0); }); }
    function coursePick(i) { if (paused || mode !== 'course' || goalKind === 'course')
        return; if (i < 0 || i >= 3 || i !== courseIndex) {
        status('目印 ' + (courseIndex + 1) + ' から順番に進みましょう。');
        return;
    } const el = $('course').children[i], r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); go({ x: r.left + r.width / 2 - s.left, y: r.bottom - s.top + H / 2 + 5 }, 'course', () => { el.dataset.done = 'true'; el.dataset.active = 'false'; courseIndex++; if (courseIndex === 3) {
        reward('course');
        animate('pounce', 'clear();');
        showEffect('★');
        status('clear(); — コースクリア！');
        next = performance.now() + 1800;
    }
    else {
        $('course').children[courseIndex].dataset.active = 'true';
        status('次の目印 ' + (courseIndex + 1) + ' へ。');
    } }); }
    function command(k) { if (paused)
        return; if (mode === 'tidy')
        exitTidy(); if (inHouse && k !== 'nap')
        select('free'); if (mode === 'nap' && k !== 'nap' && k !== 'wake')
        select('free'); boxBusy = false; switch (k) {
        case 'meow':
            animate('command', 'meow();', 1000);
            status('meow(); — にゃー。');
            reward('free', 1, 0);
            break;
        case 'jump':
            animate('jump', 'jump();', 850);
            reward('jump');
            status('jump();');
            break;
        case 'pet':
            pet();
            break;
        case 'nap':
            select('nap');
            break;
        case 'wake':
            select('free');
            status('wakeUp();');
            break;
    } }
    // フレーム更新：一時停止・自律移動・遊具・休憩を順に処理する。
    function tick(now) {
        const dt = Math.min(50, now - (last || now));
        last = now;
        if (document.hidden || paused || drag?.active || $('life-dialog').open)
            return;
        updateEnvironment(now);
        $('park-toy').disabled = mode === 'tidy' || toy.hidden || !parkable.has(toy.dataset.kind) || roomItems.size >= 8;
        if (effectEnd && now >= effectEnd) {
            effect.hidden = true;
            effectEnd = 0;
        }
        if (inHouse) {
            if (mode === 'nap' && !napReward && now - napAt >= 3000) {
                napReward = true;
                reward('nap');
                status('sleep(); — 元気が回復しました。');
            }
            if (mode !== 'nap' && now >= houseUntil) {
                leaveHouse();
                next = now + 900;
                status('wakeUp(); — 外に出ました');
            }
            return;
        }
        if (mode === 'nap' && !target) {
            enterHouse(true);
            return;
        }
        if (mode === 'tidy') {
            if (tidyTask?.phase === 'carry')
                target = housePoint();
            if (!target && !actEnd && now >= next)
                tidyNext();
            updateCarry();
        }
        if (roll) {
            const u = reduced.matches ? 1 : clamp((now - roll.start) / (roll.duration || 420), 0, 1), f = 1 - (1 - u) ** 2;
            toyAt({ x: roll.from.x + (roll.to.x - roll.from.x) * f, y: roll.from.y + (roll.to.y - roll.from.y) * f }, roll.kind || 'ball', roll.text || '');
            toy.style.setProperty('--toy-roll-angle', ((Math.hypot(roll.to.x - roll.from.x, roll.to.y - roll.from.y) * f / 20) * 180 / Math.PI * (roll.to.x < roll.from.x ? -1 : 1)) + 'deg');
            if (u === 1)
                roll = null;
        }
        if (actEnd && now >= actEnd) {
            actEnd = 0;
            action('idle');
            next = Math.max(next, now + 600);
        }
        if (target) {
            const c = center(), dx = target.x - c.x, dy = target.y - c.y, d = Math.hypot(dx, dy);
            if (d <= 1.5 || reduced.matches) {
                if (roll && !reduced.matches)
                    return;
                const fn = arrive, k = goalKind;
                place(target);
                stop();
                if (fn)
                    fn();
                else if (k === 'leash') {
                    action('leashwait', 'walk();');
                    if (reduced.matches && !leashEarned) {
                        leashEarned = true;
                        reward('leash', 4, 0);
                    }
                }
                else if (k === 'feather' || k === 'laser')
                    action('sniff', 'sniff();');
            }
            else {
                const desired = Math.min(mode === 'leash' ? 100 : mode === 'free' ? 40 : 85, Math.max(15, d * 2));
                speed += (desired - speed) * Math.min(1, dt / 170);
                const step = Math.min(d, Math.max(8, speed) * dt / 1000);
                if (Math.abs(dx) > 1)
                    cat.dataset.facing = dx < 0 ? 'left' : 'right';
                place({ x: c.x + dx / d * step, y: c.y + dy / d * step });
                if (cat.dataset.action !== 'walk')
                    action('walk', mode === 'tidy' ? (tidyTask?.phase === 'carry' ? 'carry();' : 'pickUp();') : 'tomcat.meow();');
                pose(step * .8, dt, Math.min(1, speed / 18, d / 12));
                if (goalKind === 'leash') {
                    leashDistance += step;
                    if (leashDistance >= 100 && !leashEarned) {
                        leashEarned = true;
                        reward('leash', 4, -1);
                        status('walk(); — 一緒にお散歩！');
                    }
                }
            }
            drawLead();
            updateCarry();
            return;
        }
        if (actEnd)
            return;
        if (mode === 'free' && !reduced.matches && now >= next) {
            if (lifeAutonomy())
                return;
            const p = safe({ x: Math.random() * stage.clientWidth, y: Math.random() * stage.clientHeight });
            go(p, 'wander', () => { next = performance.now() + 1300; });
        }
        if (mode === 'hide' && boxBusy && now >= next) {
            select('hide');
        }
        if (mode === 'course' && courseIndex === 3 && now >= next)
            resetCourse();
    }
    // 表示は現在の制御状態から取得する。過去のメッセージやDB保存結果に依存しない。
    // 左下のターミナル表示：現在の行動からコード名を決める。
    const actionTerminal = $('action-terminal'), actionFunction = $('action-state-function'), actionCaption = $('action-state-caption'), actionMode = $('action-state-mode');
    let previousActionState = '';
    const actionLabels = { groom: '毛づくろい中', sunbathe: 'ひなたぼっこ中', yawn: 'あくび', idle: '待機中', walk: '歩行中', pet: 'なでられてごろごろ', pounce: 'おもちゃにじゃれる', sniff: 'においを嗅ぐ', jump: 'ジャンプ', nap: '休憩中', scratch: '爪とぎ中', crawl: 'トンネルをくぐる', greet: 'ごあいさつ', stretch: '伸びをする', happy: '喜んでいる', snuggle: '甘えている', love: '大好きの表現', leashwait: 'リード散歩の待機', command: 'コマンドを実行中' };
    const commandLabels = { royalSleep: '特別ベッドで休む', groom: '毛づくろい中', sunbathe: 'ひなたぼっこ中', yawn: 'あくび', meow: '鳴いている', purr: 'ごろごろ', eat: 'ごはんを食べる', catch: 'おもちゃを捕まえる', ring: '鈴で遊ぶ', found: 'おもちゃを発見', clear: 'コースクリア', putAway: '家に収納中', pop: 'シャボン玉を割る', 'fish.catch': '魚のおもちゃを捕まえる', climb: 'キャットタワーで遊ぶ', relax: 'クッションで休む', drink: '水を飲む', swing: 'ハンモックで休む', watch: '外を眺める', 'fish.watch': '水槽を眺める' };
    function renderActionState() {
        if (!actionTerminal)
            return;
        let fn = 'idle', label = '待機中', state = 'idle';
        const a = cat.dataset.action || 'idle';
        if (paused) {
            fn = 'pause';
            label = '一時停止中';
            state = 'paused';
        }
        else if (drag?.active) {
            fn = 'wait';
            label = 'ドラッグ操作中';
            state = 'drag';
        }
        else if (inHouse) {
            fn = mode === 'nap' ? 'sleep' : 'rest';
            label = '猫の家で休憩中';
            state = 'house';
        }
        else if (mode === 'tidy' && tidyTask) {
            const carrying = tidyTask.phase === 'carry';
            fn = carrying ? 'carry' : 'pickUp';
            label = (modeNames[tidyTask.kind] || 'おもちゃ') + (carrying ? 'を家へ運搬中' : 'を取りに行く');
            state = 'tidy';
        }
        else if (target) {
            state = 'moving';
            switch (goalKind) {
                case 'house':
                    fn = 'goHome';
                    label = '家へ帰る途中';
                    break;
                case 'room':
                    fn = 'approach';
                    label = '生活設備へ移動中';
                    break;
                case 'call':
                    fn = 'come';
                    label = '呼び寄せに応じる';
                    break;
                case 'wander':
                case 'free':
                    fn = 'walk';
                    label = '自由に歩行中';
                    break;
                case 'leash':
                    fn = 'follow';
                    label = 'リード散歩中';
                    break;
                case 'hide':
                    fn = 'search';
                    label = '箱を調べに行く';
                    break;
                case 'course':
                    fn = 'runCourse';
                    label = '目印に向かう';
                    break;
                case 'feed':
                    fn = 'approachFood';
                    label = 'ごはんへ移動中';
                    break;
                default:
                    fn = 'chase';
                    label = (modeNames[goalKind] || '目標') + 'を追いかける';
            }
        }
        else if (a !== 'idle' && a !== 'walk') {
            fn = currentActionCode.replace(/^tomcat\./, '').replace(/\(\);$/, '') || ({ pet: 'purr', pounce: 'catch', nap: 'sleep', leashwait: 'wait' }[a] || a);
            label = commandLabels[fn] || actionLabels[a] || '動作中';
            state = mode === 'tidy' ? 'tidy' : 'active';
            if (a === 'leashwait') {
                fn = 'wait';
            }
        }
        else if (mode === 'tidy') {
            fn = 'tidy';
            label = '次のおもちゃを探す';
            state = 'tidy';
        }
        const modeText = mode.toUpperCase(), key = [fn, label, state, modeText].join('|');
        if (key === previousActionState)
            return;
        previousActionState = key;
        actionTerminal.dataset.state = state;
        actionFunction.textContent = fn;
        actionCaption.textContent = label;
        actionMode.textContent = modeText;
    }
    function frame(now) { tick(now); renderActionState(); raf = requestAnimationFrame(frame); }
    function setPaused(v) { paused = v; stage.dataset.paused = String(v); $('pause').setAttribute('aria-pressed', String(v)); $('pause').textContent = v ? '再開' : '一時停止'; if (v) {
        cancelTidyTask();
        stop();
        effect.hidden = true;
        lead.setAttribute('hidden', '');
        cursor = null;
        boxBusy = false;
        status('一時停止中');
        roomCount();
    }
    else {
        next = performance.now() + 500;
        if (mode === 'nap') {
            napAt = performance.now();
            enterHouse(true);
        }
        status(modeNames[mode] + 'モード');
    } last = 0; }
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { if (paused)
        setPaused(false); select(b.dataset.mode); }));
    document.querySelectorAll('[data-theme]').forEach(b => { if (b.tagName !== 'BUTTON')
        return; b.addEventListener('click', () => { stage.dataset.theme = b.dataset.theme; manualTheme = b.dataset.theme; saveLayout(); document.querySelectorAll('button[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); life.clock = 'manual'; saveLife(); $('life-clock').value = 'manual'; }); });
    document.querySelectorAll('[data-command]').forEach(b => b.addEventListener('click', () => command(b.dataset.command)));
    house.addEventListener('click', toggleHouse);
    $('home-cat').addEventListener('click', toggleHouse);
    $('pause').addEventListener('click', () => setPaused(!paused));
    $('center').addEventListener('click', () => { if (paused)
        setPaused(false); if (!select('free'))
        return; go({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 }, 'call', () => { animate('command', 'meow();', 700); status('meow(); — 呼び寄せました。'); }); });
    $('reset').addEventListener('click', () => { if (ready && !pending && confirm('ログイン中の個人記録をすべてリセットしますか？')) {
        send('reset');
        status('記録をリセットしています。');
    } });
    stage.addEventListener('pointerleave', () => { if (!drag && ['feather', 'laser', 'leash'].includes(mode)) {
        cursor = null;
        if (goalKind === mode && !arrive)
            stop();
        drawLead();
    } });
    stage.addEventListener('pointermove', e => { if (e.pointerType === 'touch' && e.buttons === 0)
        return; if (drag?.active || e.target.closest('button,#toy') || cat.contains(e.target))
        return; track(pointer(e)); });
    stage.addEventListener('pointerdown', e => { if (e.button !== 0 || drag || e.target.closest('button,#toy') || cat.contains(e.target))
        return; interact(pointer(e)); });
    cat.addEventListener('click', e => { e.stopPropagation(); pet(); });
    cat.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        pet();
    } });
    $('course').addEventListener('click', e => { const b = e.target.closest('button'); if (b)
        coursePick([...$('course').children].indexOf(b)); });
    $('hiding').addEventListener('click', e => { const b = e.target.closest('button[data-box]'); if (b)
        boxPick(b); });
    stage.addEventListener('keydown', e => { if (e.target !== stage)
        return; if (mode === 'tidy' && e.key !== 'Escape')
        return; const dirs = { ArrowLeft: [-25, 0], ArrowRight: [25, 0], ArrowUp: [0, -25], ArrowDown: [0, 25] }; if (dirs[e.key]) {
        e.preventDefault();
        const [dx, dy] = dirs[e.key], p = cursor || center();
        cursor = safe({ x: p.x + dx, y: p.y + dy });
        if (['feather', 'laser', 'leash'].includes(mode))
            track(cursor);
        else
            toyAt(cursor, 'cursor', '＋');
    }
    else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (mode === 'course')
            coursePick(courseIndex);
        else
            interact(cursor || center());
    }
    else if (e.key === 'Escape')
        setPaused(!paused); });
    new ResizeObserver(() => { if (houseLayout)
        positionHouse({ x: houseLayout.x * stage.clientWidth, y: houseLayout.y * stage.clientHeight }, false); place(center()); if (target)
        target = goalKind === 'house' ? housePoint() : safe(target); if (cursor)
        cursor = safe(cursor); if (!toy.hidden) {
        const q = safe({ x: parseFloat(toy.style.left), y: parseFloat(toy.style.top) });
        if (Number.isFinite(q.x) && Number.isFinite(q.y))
            toyAt(q, toy.dataset.kind, '');
    } if (roll) {
        roll.from = safe(roll.from);
        roll.to = safe(roll.to);
    } for (const item of roomItems.values())
        layoutItem(item); if (tidyTask?.phase === 'pickup' && tidyTask.item)
        target = safe({ x: tidyTask.item.el.offsetLeft, y: tidyTask.item.el.offsetTop }); updateCarry(); drawLead(); }).observe(stage);
    document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) {
        cancelTidyTask();
        stop();
        boxBusy = false;
        cursor = null;
        drawLead();
    }
    else if (mode === 'nap') {
        napAt = performance.now();
        enterHouse(true);
    } });
    window.addEventListener('pagehide', () => cancelAnimationFrame(raf));
    window.addEventListener('pageshow', () => { cancelAnimationFrame(raf); last = 0; raf = requestAnimationFrame(frame); });
    document.querySelectorAll('[data-special]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.special, spec = specials[k]; if (paused || !ready || !spec || stats.friend < spec[0])
        return; if (mode === 'tidy')
        exitTidy();
    else if (inHouse || mode === 'nap' || mode === 'hide' || mode === 'course')
        select('free'); const [, code, fx, duration] = spec; animate(k, code, duration); if (fx)
        showEffect(fx); status(code + ' — 仲良しモーション'); }));
    // Pointer Events: マウス・ペン・タッチを共通化。クリック操作は従来通り。
    // ドラッグ操作：選択・移動・収納。タッチとマウスを共通処理する。
    const draggableModes = new Set(['starball', 'feather', 'laser', 'ball', 'mouse', 'feed', 'pet', 'leash', 'yarn', 'butterfly', 'bell', 'scratch', 'tunnel', 'bubble', 'paper', 'robotmouse', 'fishing']);
    const ghost = document.createElement('div');
    ghost.className = 'play-drag-ghost';
    ghost.hidden = true;
    ghost.setAttribute('aria-hidden', 'true');
    document.body.append(ghost);
    let drag = null, suppressClickUntil = 0;
    const palette = document.querySelector('.dock-block');
    const labels = { royalbed: '特別ベッド', starball: '星ボール', house: '猫の家', pet: 'なでる', leash: 'リード散歩', tower: 'キャットタワー', cushion: 'クッション', water: '水飲み場', hammock: 'ハンモック', window: '窓', aquarium: '水槽' };
    function positionHouse(p, remember = true) { if (remember)
        houseLayout = { x: clamp(p.x / Math.max(1, stage.clientWidth), 0, 1), y: clamp(p.y / Math.max(1, stage.clientHeight), 0, 1) }; const w = house.offsetWidth, h = house.offsetHeight; house.style.right = 'auto'; house.style.left = clamp(p.x - w / 2, 4, Math.max(4, stage.clientWidth - w - 4)) + 'px'; house.style.top = clamp(p.y - h / 2, 4, Math.max(4, stage.clientHeight - h - 4)) + 'px'; }
    function inside(el, x, y) { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
    function startDrag(e, source, kind, origin) { if (!e.isPrimary || e.button !== 0 || drag || source.disabled)
        return; suppressClickUntil = 0; const r = source.getBoundingClientRect(); drag = { id: e.pointerId, source, kind, origin, x: e.clientX, y: e.clientY, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), active: false }; }
    function cleanupDrag() { const d = drag; drag = null; ghost.hidden = true; delete stage.dataset.drop; delete palette.dataset.drop; delete house.dataset.drop; d?.source.classList.remove('drag-source'); if (d?.source.hasPointerCapture(d.id))
        d.source.releasePointerCapture(d.id); return d; }
    function cancelDrag() { if (!drag)
        return; if (drag.active)
        suppressClickUntil = performance.now() + 450; cleanupDrag(); last = 0; }
    document.querySelectorAll('button[data-mode]').forEach(b => { const k = b.dataset.mode; if (!draggableModes.has(k))
        return; b.classList.add('drag-tool'); b.title = '遊び場へドラッグ、またはクリックして選択'; b.addEventListener('pointerdown', e => startDrag(e, b, k, 'palette')); });
    toy.addEventListener('pointerdown', e => { if (draggableModes.has(toy.dataset.kind))
        startDrag(e, toy, toy.dataset.kind, 'toy'); });
    house.addEventListener('pointerdown', e => startDrag(e, house, 'house', 'house'));
    window.addEventListener('pointermove', e => {
        const d = drag;
        if (!d || e.pointerId !== d.id)
            return;
        if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7)
            return;
        if (!d.active) {
            d.active = true;
            try {
                d.source.setPointerCapture(d.id);
            }
            catch (_) { }
            d.source.classList.add('drag-source');
            const img = toyImage(d.kind);
            ghost.replaceChildren(...(img ? [img] : []), document.createTextNode((labels[d.kind] || modeNames[d.kind]) + ' ↘'));
            ghost.hidden = false;
        }
        ghost.style.left = e.clientX + 'px';
        ghost.style.top = e.clientY + 'px';
        stage.dataset.drop = inside(stage, e.clientX, e.clientY) ? 'ready' : 'waiting';
        palette.dataset.drop = ['toy', 'room'].includes(d.origin) && inside(palette, e.clientX, e.clientY) ? 'return' : '';
        house.dataset.drop = canStore(d) && inside(house, e.clientX, e.clientY) ? 'store' : '';
        e.preventDefault();
        e.stopPropagation();
    }, { capture: true, passive: false });
    window.addEventListener('pointerup', e => {
        if (!drag || e.pointerId !== drag.id)
            return;
        const d = cleanupDrag();
        if (!d.active)
            return;
        suppressClickUntil = performance.now() + 450;
        e.preventDefault();
        e.stopPropagation();
        last = 0;
        if (canStore(d) && inside(house, e.clientX, e.clientY)) {
            storeByDrop(d);
            return;
        }
        if (d.origin === 'room' && inside(palette, e.clientX, e.clientY)) {
            removeRoomItem(d.source.dataset.item);
            return;
        }
        if (d.origin === 'toy' && inside(palette, e.clientX, e.clientY)) {
            storeByDrop(d);
            return;
        }
        if (!inside(stage, e.clientX, e.clientY))
            return;
        if (d.origin === 'furniture' || d.origin === 'room') {
            const r = stage.getBoundingClientRect(), p = { x: e.clientX - r.left - stage.clientLeft - (d.origin === 'room' ? d.dx : 0), y: e.clientY - r.top - stage.clientTop - (d.origin === 'room' ? d.dy : 0) };
            if (d.origin === 'room') {
                const item = roomItems.get(d.source.dataset.item);
                if (item) {
                    moveRoomItem(item, p);
                    saveLayout();
                    status('アイテムを移動しました。');
                }
            }
            else
                addRoomItem(d.kind, 'furniture', p);
            return;
        }
        if (d.kind === 'house') {
            const r = stage.getBoundingClientRect();
            positionHouse({ x: e.clientX - r.left - stage.clientLeft - d.dx, y: e.clientY - r.top - stage.clientTop - d.dy });
            if (goalKind === 'house')
                target = housePoint();
            saveLayout();
            status('猫の家を移動しました。');
            return;
        }
        if (mode === 'tidy' && d.origin === 'toy') {
            cancelTidyTask();
            stop();
            const r = stage.getBoundingClientRect();
            toyAt(safe({ x: e.clientX - r.left - stage.clientLeft, y: e.clientY - r.top - stage.clientTop }), d.kind, '');
            next = performance.now() + 350;
            updateTidyUI();
            return;
        }
        if (paused)
            setPaused(false);
        if (!select(d.kind))
            return;
        const r = stage.getBoundingClientRect(), p = safe({ x: e.clientX - r.left - stage.clientLeft, y: e.clientY - r.top - stage.clientTop });
        interact(p);
    }, { capture: true, passive: false });
    window.addEventListener('pointercancel', e => { if (drag?.id === e.pointerId)
        cancelDrag(); }, true);
    window.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId && e.target === drag.source && !drag.source.hasPointerCapture(e.pointerId))
        cancelDrag(); }, true);
    window.addEventListener('blur', cancelDrag);
    window.addEventListener('pagehide', cancelDrag);
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        cancelDrag(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && drag) {
        cancelDrag();
        e.preventDefault();
        e.stopPropagation();
    } }, true);
    window.addEventListener('pointerdown', () => { if (!drag)
        suppressClickUntil = 0; }, true);
    window.addEventListener('click', e => { if (e.detail > 0 && performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopImmediatePropagation();
        suppressClickUntil = 0;
    } }, true);
    $('clear-toy').addEventListener('click', () => { if (mode === 'tidy') {
        exitTidy();
        return;
    } if (paused)
        setPaused(false); startTidy(); });
    function replayToy() { if (mode === 'tidy') {
        status('片付け中です。中止してから遊べます。');
        return;
    } if (!paused && draggableModes.has(toy.dataset.kind)) {
        const k = toy.dataset.kind, p = { x: parseFloat(toy.style.left), y: parseFloat(toy.style.top) };
        if (select(k))
            interact(p);
    } }
    toy.addEventListener('click', e => { e.stopPropagation(); replayToy(); });
    toy.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        replayToy();
    } });
    // 設備・置いた遊具は個別に配置する。仲良し度の保存APIとは独立。
    // 常設家具とおもちゃ：配置制限・再利用・個人別ブラウザ保存。
    const furniture = { royalbed: ['royalSleep();', 'nap', 2600, '♥'], tower: ['climb();', 'jump', 1000, '✦'], cushion: ['relax();', 'nap', 2200, ''], water: ['drink();', 'sniff', 1100, '♪'], hammock: ['swing();', 'nap', 2200, ''], window: ['watch();', 'sniff', 1400, ''], aquarium: ['fish.watch();', 'sniff', 1400, '♪'] };
    const parkable = new Set(['starball', 'ball', 'mouse', 'yarn', 'butterfly', 'bell', 'scratch', 'tunnel', 'feather', 'bubble', 'paper', 'robotmouse', 'fishing']);
    const roomItems = new Map(), roomLayer = $('room-items'), layoutKey = 'workhub.tomcat.room.v1:' + location.pathname + ':' + document.body.dataset.layoutOwner;
    let itemSerial = 0, usingItem = null, houseLayout = null;
    function setPalette(f) { $('toy-palette').hidden = f; $('furniture-palette').hidden = !f; $('tab-toys').setAttribute('aria-pressed', String(!f)); $('tab-furniture').setAttribute('aria-pressed', String(f)); }
    $('tab-toys').addEventListener('click', () => setPalette(false));
    $('tab-furniture').addEventListener('click', () => setPalette(true));
    function roomCount() { if (mode === 'tidy')
        updateTidyUI(); $('room-count').textContent = '設備・遊具 ' + roomItems.size + '/8'; $('park-toy').disabled = mode === 'tidy' || toy.hidden || !parkable.has(toy.dataset.kind) || roomItems.size >= 8; }
    function layoutItem(item) { const w = item.el.offsetWidth / 2 + 4, h = item.el.offsetHeight / 2 + 4; item.el.style.left = clamp(item.x * stage.clientWidth, w, Math.max(w, stage.clientWidth - w)) + 'px'; item.el.style.top = clamp(item.y * stage.clientHeight, h, Math.max(h, stage.clientHeight - h)) + 'px'; }
    function moveRoomItem(item, p) { if (tidyTask?.item === item) {
        cancelTidyTask();
        stop();
        next = performance.now() + 350;
    } item.x = clamp(p.x / Math.max(1, stage.clientWidth), 0, 1); item.y = clamp(p.y / Math.max(1, stage.clientHeight), 0, 1); layoutItem(item); if (usingItem === item.id) {
        stop();
        usingItem = null;
        next = performance.now() + 800;
    } }
    function saveLayout() { try {
        localStorage.setItem(layoutKey, JSON.stringify({ theme: manualTheme, house: houseLayout, items: [...roomItems.values()].map(({ kind, type, x, y }) => ({ kind, type, x, y })) }));
    }
    catch (_) { /* 保存不可でも遊べる */ } }
    function addRoomItem(kind, type, p, persist = true) { if (persist && !itemUnlocked(kind))
        return null; if (roomItems.size >= 8) {
        status('配置は8個まで。パレットに戻して片付けられます。');
        return null;
    } if (type === 'furniture' ? !Object.hasOwn(furniture, kind) : !parkable.has(kind))
        return null; const img = toyImage(kind); if (!img)
        return null; const el = document.createElement('button'); el.type = 'button'; el.className = 'room-item'; el.dataset.kind = kind; el.dataset.type = type; el.dataset.item = String(++itemSerial); el.title = (labels[kind] || modeNames[kind]) + '：クリックで遊ぶ／ドラッグで移動'; el.setAttribute('aria-label', el.title); el.append(img); roomLayer.append(el); const item = { id: el.dataset.item, kind, type, x: 0, y: 0, el }; roomItems.set(item.id, item); moveRoomItem(item, p); el.addEventListener('pointerdown', e => startDrag(e, el, kind, 'room')); el.addEventListener('click', () => useRoomItem(item, true)); roomCount(); if (persist) {
        saveLayout();
        status((labels[kind] || modeNames[kind]) + ' を配置しました。');
    } return item; }
    function removeRoomItem(id, persist = true) { const item = roomItems.get(id); if (!item)
        return; if (tidyTask?.item === item) {
        cancelTidyTask();
        stop();
        next = performance.now() + 350;
    } if (usingItem === id) {
        stop();
        usingItem = null;
        next = performance.now() + 700;
    } item.el.remove(); roomItems.delete(id); roomCount(); if (persist) {
        saveLayout();
        status('アイテムを片付けました。');
    } }
    function useRoomItem(item, manual) {
        if (!itemUnlocked(item.kind) || !roomItems.has(item.id))
            return;
        if (paused) {
            if (!manual)
                return;
            setPaused(false);
        }
        if (manual) {
            if (!select('free'))
                return;
        }
        else if (mode !== 'free' || inHouse)
            return;
        if (item.type === 'toy') {
            const p = { x: item.el.offsetLeft, y: item.el.offsetTop }, k = item.kind;
            removeRoomItem(item.id);
            select(k);
            interact(safe(p));
            return;
        }
        const [code, motion, duration, fx] = furniture[item.kind];
        usingItem = item.id;
        const p = safe({ x: item.el.offsetLeft, y: item.el.offsetTop + item.el.offsetHeight / 2 + H / 3 });
        go(p, 'room', () => { if (!roomItems.has(item.id))
            return; animate(motion, code, duration); item.el.dataset.active = 'true'; setTimeout(() => { delete item.el.dataset.active; }, duration); if (fx)
            showEffect(fx); status(code + ' — ' + labels[item.kind]); if (manual)
            reward('free'); usingItem = null; });
    }
    document.querySelectorAll('[data-furniture]').forEach(b => { b.classList.add('drag-tool'); b.addEventListener('pointerdown', e => startDrag(e, b, b.dataset.furniture, 'furniture')); b.addEventListener('click', () => { const n = roomItems.size; addRoomItem(b.dataset.furniture, 'furniture', { x: stage.clientWidth * (.18 + (n % 4) * .21), y: stage.clientHeight * (.28 + Math.floor(n / 4) * .38) }); }); });
    $('park-toy').addEventListener('click', () => { if (toy.hidden || !parkable.has(toy.dataset.kind))
        return; const item = addRoomItem(toy.dataset.kind, 'toy', { x: parseFloat(toy.style.left), y: parseFloat(toy.style.top) }); if (item) {
        select('free');
        status('おもちゃを置きました。クリックでまた遊べます。');
        roomCount();
    } });
    $('focus-play').addEventListener('click', () => { const v = document.body.classList.toggle('play-focus'); $('focus-play').setAttribute('aria-pressed', String(v)); $('focus-play').textContent = v ? '元に戻す' : '拡大'; });
    $('layout-reset').addEventListener('click', () => { if (!confirm('遊び場の配置だけをリセットしますか？ 仲良し度は変わりません。'))
        return; select('free', true); for (const id of [...roomItems.keys()])
        removeRoomItem(id, false); houseLayout = null; house.style.removeProperty('left'); house.style.removeProperty('top'); house.style.removeProperty('right'); stage.dataset.theme = 'room'; manualTheme = 'room'; document.querySelectorAll('button[data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === 'room'))); saveLayout(); status('配置をリセットしました。'); });
    function restoreLayout() { try {
        const data = JSON.parse(localStorage.getItem(layoutKey) || 'null');
        if (!data || typeof data !== 'object')
            return;
        if (['room', 'garden', 'terminal', 'night'].includes(data.theme)) {
            stage.dataset.theme = data.theme;
            manualTheme = data.theme;
            document.querySelectorAll('button[data-theme]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.theme === data.theme)));
        }
        if (data.house && Number.isFinite(data.house.x) && Number.isFinite(data.house.y))
            positionHouse({ x: data.house.x * stage.clientWidth, y: data.house.y * stage.clientHeight });
        if (Array.isArray(data.items))
            for (const i of data.items.slice(0, 8)) {
                if (i && ['furniture', 'toy'].includes(i.type) && Number.isFinite(i.x) && Number.isFinite(i.y))
                    addRoomItem(i.kind, i.type, { x: i.x * stage.clientWidth, y: i.y * stage.clientHeight }, false);
            }
    }
    catch (_) { /* 不正な保存値は無視 */ } }
    // 片付け：遊具を1個ずつ拾い、家の入口まで運ぶ。収納完了まで元の配置データを残す。
    // 片付け：拾う→運搬→収納。途中で中断しても未収納の遊具を残す。
    const carry = $('tidy-carry');
    const storable = new Set([...parkable, 'feed', 'laser']);
    let tidyTask = null, tidyDone = 0;
    function activeToy() { return !toy.hidden && storable.has(toy.dataset.kind); }
    function tidyRemaining() { return [...roomItems.values()].filter(i => i.type === 'toy').length + (activeToy() ? 1 : 0); }
    function updateTidyUI() { const on = mode === 'tidy', b = $('clear-toy'); b.setAttribute('aria-pressed', String(on)); b.textContent = on ? '片付け中止' : '片付け'; house.dataset.tidying = String(on); $('tidy-count').hidden = !on; $('tidy-count').textContent = '収納 ' + tidyDone + ' 個 / 残り ' + tidyRemaining() + ' 個'; }
    function cancelTidyTask() { if (tidyTask) {
        tidyTask.source.classList.remove('tidy-picked');
        tidyTask = null;
    } carry.hidden = true; carry.replaceChildren(); }
    function snapshotToy() { return activeToy() ? { kind: toy.dataset.kind, x: parseFloat(toy.style.left), y: parseFloat(toy.style.top) } : null; }
    function restoreToy(t) { if (t)
        toyAt(safe(t), t.kind, ''); }
    function startTidy() { const t = snapshotToy(); select('tidy'); restoreToy(t); tidyDone = 0; updateTidyUI(); if (!tidyRemaining()) {
        exitTidy('片付けるおもちゃはありません。');
        return;
    } status('tidy(); — お片付けを始めます。'); next = performance.now() + 200; }
    function exitTidy(message = '片付けを中止しました。') { const t = snapshotToy(); select('free', true); restoreToy(t); roomCount(); status(message); }
    function updateCarry() { if (!tidyTask || tidyTask.phase !== 'carry')
        return; const c = center(), dir = cat.dataset.facing === 'left' ? -1 : 1; carry.style.left = (c.x + dir * W * .23) + 'px'; carry.style.top = (c.y + H * .04) + 'px'; }
    function tidyNext() {
        if (mode !== 'tidy' || paused || tidyTask)
            return;
        const candidates = [...roomItems.values()].filter(i => i.type === 'toy').map(item => ({ item, source: item.el, kind: item.kind, p: { x: item.el.offsetLeft, y: item.el.offsetTop } }));
        if (activeToy())
            candidates.push({ item: null, source: toy, kind: toy.dataset.kind, p: { x: parseFloat(toy.style.left), y: parseFloat(toy.style.top) } });
        if (!candidates.length) {
            exitTidy('tidy.complete(); — ' + tidyDone + '個のおもちゃを片付けました！');
            showEffect('✦');
            return;
        }
        const c = center();
        candidates.sort((a, b) => Math.hypot(a.p.x - c.x, a.p.y - c.y) - Math.hypot(b.p.x - c.x, b.p.y - c.y));
        const t = candidates[0];
        tidyTask = t;
        t.phase = 'pickup';
        status('pickUp(); — ' + modeNames[t.kind] + 'を取りに行きます。');
        go(t.p, 'tidy', () => {
            if (tidyTask !== t || mode !== 'tidy')
                return;
            t.phase = 'carry';
            t.source.classList.add('tidy-picked');
            const img = toyImage(t.kind);
            carry.replaceChildren(...(img ? [img] : []));
            carry.hidden = false;
            updateCarry();
            status('carry(); — ' + modeNames[t.kind] + 'を家へ運びます。');
            go(housePoint(), 'tidy', () => { if (tidyTask !== t || mode !== 'tidy')
                return; cancelTidyTask(); if (t.item)
                removeRoomItem(t.item.id);
            else
                toy.hidden = true; tidyDone++; updateTidyUI(); roomCount(); showEffect('✓'); animate('command', 'putAway();', 550); status('putAway(); — 家に収納しました。'); next = performance.now() + 650; });
        });
    }
    function canStore(d) { return d.origin === 'room' || (d.origin === 'toy' && storable.has(d.kind)); }
    function storeByDrop(d) {
        if (mode === 'tidy') {
            cancelTidyTask();
            stop();
            next = performance.now() + 350;
        }
        if (d.origin === 'room') {
            removeRoomItem(d.source.dataset.item);
        }
        else {
            if (mode === 'tidy') {
                toy.hidden = true;
            }
            else
                select('free');
        }
        if (mode === 'tidy') {
            tidyDone++;
            updateTidyUI();
        }
        roomCount();
        showEffect('✓');
        status('putAway(); — 家に収納しました。');
    }
    // 生活拡張：記録APIの権限を変更せず、演出設定のみ利用者別に保存する。
    // 生活設定：性格・解放条件・昼夜・季節・効果音・写真。
    const lifeKey = layoutKey + ':life', albumKey = layoutKey + ':album';
    const lifeDialog = $('life-dialog'), visitor = $('robo-visitor');
    let life = { personality: 'curious', clock: 'manual', season: 'auto', accessory: 'none', sound: false, visitor: false, favorites: {} }, manualTheme = 'room', album = [], audio = null, lastSound = 0, lastEnv = -Infinity, visitEnd = 0, nextVisit = performance.now() + 45000, photoBusy = false;
    function loadLife() { try {
        const p = JSON.parse(localStorage.getItem(lifeKey) || 'null');
        if (p && typeof p === 'object') {
            for (const [k, values] of Object.entries({ personality: ['curious', 'friendly', 'calm'], clock: ['manual', 'auto'], season: ['auto', 'none', 'spring', 'summer', 'autumn', 'winter'], accessory: ['none', 'collar', 'ribbon'] }))
                if (values.includes(p[k]))
                    life[k] = p[k];
            for (const k of ['sound', 'visitor'])
                life[k] = p[k] === true;
            if (p.favorites && typeof p.favorites === 'object')
                for (const k of parkable)
                    if (Number.isSafeInteger(p.favorites[k]) && p.favorites[k] > 0)
                        life.favorites[k] = Math.min(99999, p.favorites[k]);
        }
        const a = JSON.parse(localStorage.getItem(albumKey) || '[]');
        if (Array.isArray(a))
            album = a.filter(v => typeof v === 'string' && v.length < 850000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v)).slice(0, 5);
    }
    catch (_) { } }
    function saveLife() { try {
        localStorage.setItem(lifeKey, JSON.stringify(life));
    }
    catch (_) { } }
    function itemUnlocked(k) { const n = { starball: 60, royalbed: 80 }[k]; return !n || (ready && stats.friend >= n); }
    function favorite() { return Object.entries(life.favorites).sort((a, b) => b[1] - a[1])[0]?.[0]; }
    function noteFavorite(k) { if (ready && parkable.has(k)) {
        life.favorites[k] = Math.min(99999, (life.favorites[k] || 0) + 1);
        saveLife();
        renderLife();
    } }
    function renderLife() { if (mode === 'starball' && !itemUnlocked(mode)) {
        stop();
        status('星ボールは仲良し度60で解放されます。収納できます。');
    } if (usingItem && !itemUnlocked(roomItems.get(usingItem)?.kind))
        stop(); for (const b of document.querySelectorAll('[data-item-unlock]')) {
        b.disabled = !itemUnlocked(b.dataset.mode || b.dataset.furniture);
        b.title = b.disabled ? '仲良し度 ' + b.dataset.itemUnlock + ' で解放' : 'ドラッグで遊び場へ';
    } for (const i of roomItems.values())
        i.el.dataset.locked = String(!itemUnlocked(i.kind)); const f = favorite(); $('life-favorite').textContent = 'お気に入り：' + (modeNames[f] || 'まだありません'); $('life-mood').textContent = '気分：' + (stats.energy < 35 ? '眠そう' : stats.full < 25 ? 'おなかがすいた' : stats.friend >= 60 ? 'なかよし・ごきげん' : 'ごきげん'); const a = $('life-accessory-art'), r = $('life-ribbon-art'), v = ready && stats.friend >= (life.accessory === 'ribbon' ? 60 : 20) && life.accessory !== 'none'; a.setAttribute('visibility', v ? 'visible' : 'hidden'); r.setAttribute('visibility', v && life.accessory === 'ribbon' ? 'visible' : 'hidden'); for (const o of $('life-accessory').options)
        if (o.value !== 'none')
            o.disabled = !ready || stats.friend < (o.value === 'ribbon' ? 60 : 20); }
    function lifeMotion(k) { const m = { groom: ['groom();', 1700, ''], sunbathe: ['sunbathe();', 2600, '☀'], yawn: ['yawn();', 1200, '…'] }[k]; if (!m)
        return; animate(k, m[0], m[1]); if (m[2])
        showEffect(m[2]); status(m[0] + ' — ' + ({ groom: '毛づくろい', sunbathe: 'ひなたぼっこ', yawn: 'あくび' }[k])); }
    function lifeAutonomy() { const r = Math.random(), calm = life.personality === 'calm', friendly = life.personality === 'friendly'; if (r < (calm ? .23 : .10)) {
        enterHouse();
        return true;
    } if (r < .32) {
        const k = calm ? 'sunbathe' : friendly ? 'groom' : ['groom', 'sunbathe', 'yawn'][Math.floor(Math.random() * 3)];
        if (k === 'sunbathe') {
            const win = [...roomItems.values()].find(i => i.kind === 'window');
            if (win) {
                go({ x: win.el.offsetLeft, y: win.el.offsetTop + H / 2 }, 'room', () => lifeMotion(k));
                return true;
            }
        }
        lifeMotion(k);
        return true;
    } if (friendly && r < .43 && ready && stats.friend >= 20) {
        const k = stats.friend >= 80 ? 'snuggle' : 'greet', m = specials[k];
        animate(k, m[1], m[3]);
        showEffect(m[2] || '♥');
        return true;
    } if (r < .60) {
        const choices = [...roomItems.values()].filter(i => itemUnlocked(i.kind));
        const fav = choices.find(i => i.kind === favorite() && i.type === 'toy');
        const item = (fav && Math.random() < .65) ? fav : choices[Math.floor(Math.random() * choices.length)];
        if (item) {
            if (item.type === 'furniture')
                useRoomItem(item, false);
            else {
                usingItem = item.id;
                go({ x: item.el.offsetLeft, y: item.el.offsetTop }, 'room', () => { if (!roomItems.has(item.id))
                    return; animate('pounce', 'catch();', 850); showEffect('✦'); item.el.dataset.active = 'true'; setTimeout(() => delete item.el.dataset.active, 850); status('catch(); — 自分からおもちゃで遊びました'); });
            }
            return true;
        }
    } return false; }
    function lifeSound(a) { if (!life.sound || !audio || audio.state !== 'running' || !['pounce', 'pet', 'greet', 'happy', 'sniff', 'love', 'command'].includes(a) || performance.now() - lastSound < 250)
        return; lastSound = performance.now(); const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(a === 'pounce' ? 620 : 440, t); o.frequency.exponentialRampToValueAtTime(a === 'pounce' ? 330 : 260, t + .18); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.055, t + .025); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + .23); }
    function startVisit() { if (!life.visitor)
        return; visitor.hidden = false; visitEnd = performance.now() + 12000; nextVisit = visitEnd + 45000; visitor.style.left = '8%'; visitor.style.top = '22%'; status('hello(); — カクイチクンが遊びに来ました。'); }
    function updateEnvironment(now) { if (!visitor.hidden) {
        if (now >= visitEnd || !life.visitor)
            visitor.hidden = true;
        else if (!reduced.matches)
            visitor.style.left = (8 + Math.min(58, (12000 - (visitEnd - now)) / 12000 * 58)) + '%';
    }
    else if (life.visitor && mode === 'free' && !target && now >= nextVisit)
        startVisit(); if (now - lastEnv < 1000)
        return; lastEnv = now; const date = new Date(), h = date.getHours(), m = date.getMonth() + 1; stage.dataset.theme = life.clock === 'auto' ? (h >= 6 && h < 18 ? (manualTheme === 'night' ? 'room' : manualTheme) : 'night') : manualTheme; const season = life.season === 'auto' ? (m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter') : life.season; if (stage.dataset.season !== season) {
        stage.dataset.season = season;
        $('season-decor').textContent = { spring: '❀　　❀　　❀', summer: '☀　　✦　　☀', autumn: '🍂　　🍁　　🍂', winter: '❄　　❄　　❄', none: '' }[season] || '';
    } }
    // 写真アルバム：端末内に保存する。サーバーへの画像送信は行わない。
    function renderAlbum() {
        const holder = $('life-photos');
        holder.replaceChildren(...album.map((src, index) => {
            const box = document.createElement('div');
            const img = document.createElement('img');
            const download = document.createElement('a');
            const remove = document.createElement('button');
            img.src = src;
            img.alt = 'tomcatの写真 ' + (index + 1);
            download.href = src;
            download.download = 'tomcat-photo-' + (index + 1) + '.png';
            download.textContent = '保存';
            remove.type = 'button';
            remove.textContent = '削除';
            remove.addEventListener('click', () => removePhoto(index));
            box.append(img, download, remove);
            return box;
        }));
    }
    // 保存できない場合は元の写真を残す。画面だけ削除され、再読込で復活するのを防ぐ。
    function removePhoto(index) {
        const previous = album;
        album = album.filter((_, current) => current !== index);
        if (!persistAlbum()) {
            album = previous;
            $('life-message').textContent = '写真を削除できませんでした。ﾌﾞﾗｳｻﾞｰの保存設定を確認してください。';
            return;
        }
        renderAlbum();
        $('life-message').textContent = '写真を削除しました。';
    }
    function persistAlbum() { try {
        localStorage.setItem(albumKey, JSON.stringify(album));
        return true;
    }
    catch (_) {
        return false;
    } }
    async function photo() { if (photoBusy)
        return; photoBusy = true; $('life-photo').disabled = true; try {
        const w = stage.clientWidth, h = stage.clientHeight;
        if (!w || !h)
            throw Error('stage');
        const c = document.createElement('canvas'), scale = Math.min(1, 900 / w, 600 / h);
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        const ctx = c.getContext('2d');
        ctx.scale(scale, scale);
        const theme = stage.dataset.theme, colors = { room: ['#e9f3fa', '#edf2f6'], garden: ['#dff4ff', '#e2f0d6'], terminal: ['#182b39', '#243c49'], night: ['#263a58', '#405474'] }[theme] || ['#e9f3fa', '#edf2f6'];
        ctx.fillStyle = colors[0];
        ctx.fillRect(0, 0, w, h * .54);
        ctx.fillStyle = colors[1];
        ctx.fillRect(0, h * .54, w, h * .46);
        const sr = stage.getBoundingClientRect(), layers = [];
        function capture(el) { if (!el || el.hidden || el.classList.contains('tidy-picked'))
            return; const image = el.matches('svg,img') ? el : el.querySelector('svg,img'); if (!image)
            return; const rect = image.getBoundingClientRect(); let src; if (image.tagName.toLowerCase() === 'svg') {
            const copy = image.cloneNode(true);
            copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            copy.setAttribute('width', String(rect.width));
            copy.setAttribute('height', String(rect.height));
            if (el === house) {
                const sleeper = copy.querySelector('.house-sleeper');
                if (sleeper && house.dataset.occupied !== 'true')
                    sleeper.setAttribute('visibility', 'hidden');
            }
            if (el === cat) {
                copy.setAttribute('fill', '#000');
                if (cat.dataset.facing === 'left') {
                    copy.querySelector('#g10')?.setAttribute('transform', 'translate(260.162 0) scale(-1 1)');
                    copy.querySelector('#life-accessory-art')?.setAttribute('transform', 'translate(260.162 0) scale(-1 1)');
                }
            }
            src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
        }
        else
            src = image.currentSrc || image.src; layers.push({ src, x: rect.left - sr.left, y: rect.top - sr.top, w: rect.width, h: rect.height }); }
        for (const item of roomItems.values())
            capture(item.el);
        capture(house);
        capture(toy);
        capture(visitor);
        capture(cat);
        capture(carry);
        for (const l of layers) {
            const im = new Image();
            im.src = l.src;
            await im.decode();
            ctx.drawImage(im, l.x, l.y, l.w, l.h);
        }
        ctx.font = '16px sans-serif';
        ctx.fillStyle = theme === 'night' || theme === 'terminal' ? '#e2e8f0' : '#34546e';
        ctx.fillText($('season-decor').textContent, 18, 24);
        ctx.font = '12px monospace';
        ctx.fillText('tomcat.play();  ' + new Date().toLocaleDateString('ja-JP'), 12, h - 12);
        album.unshift(c.toDataURL('image/png'));
        album = album.slice(0, 5);
        const saved = persistAlbum();
        renderAlbum();
        $('life-message').textContent = saved ? '写真を保存しました。' : 'ブラウザ保存不可。今の画面から画像を保存できます。';
    }
    catch (e) {
        $('life-message').textContent = '写真の作成に失敗しました。';
    }
    finally {
        photoBusy = false;
        $('life-photo').disabled = false;
    } }
    loadLife();
    for (const k of ['personality', 'clock', 'season', 'accessory']) {
        $('life-' + k).value = life[k];
        $('life-' + k).addEventListener('change', e => { life[k] = e.target.value; saveLife(); renderLife(); lastEnv = -Infinity; updateEnvironment(performance.now()); });
    }
    for (const k of ['sound', 'visitor']) {
        $('life-' + k).checked = life[k];
        $('life-' + k).addEventListener('change', async (e) => { life[k] = e.target.checked; if (k === 'sound' && life.sound) {
            try {
                audio = audio || new AudioContext();
                await audio.resume();
                lifeSound('command');
            }
            catch (_) {
                life.sound = false;
                e.target.checked = false;
            }
        } if (k === 'visitor' && !life.visitor)
            visitor.hidden = true; saveLife(); });
    }
    if (life.sound) {
        life.sound = false;
        $('life-sound').checked = false;
    } // 音は毎回明示操作で有効化
    $('life-settings').addEventListener('click', () => { renderLife(); renderAlbum(); lifeDialog.showModal(); });
    $('life-close').addEventListener('click', () => lifeDialog.close());
    lifeDialog.addEventListener('close', () => { last = 0; });
    $('visit-now').addEventListener('click', () => { life.visitor = true; $('life-visitor').checked = true; saveLife(); lifeDialog.close(); startVisit(); });
    $('life-photo').addEventListener('click', photo);
    document.querySelectorAll('[data-life-motion]').forEach(b => b.addEventListener('click', () => { lifeDialog.close(); if (paused)
        setPaused(false); if (mode === 'tidy')
        exitTidy(); if (inHouse || mode === 'nap')
        select('free'); if (mode === 'hide' || mode === 'course')
        select('free'); lifeMotion(b.dataset.lifeMotion); }));
    // 初期化：保存された部屋を復元し、個人記録を取得して描画を開始する。
    restoreLayout();
    roomCount();
    place({ x: stage.clientWidth / 2, y: stage.clientHeight * .68 });
    renderStats();
    select('free');
    loadProfile();
    raf = requestAnimationFrame(frame);
})();
