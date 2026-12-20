/* tomcat：自律歩行・マウス遊び・お散歩。業務データは扱わない。ログイン者の仲良し度のみ取得する。 */
'use strict';
(() => {
    const cat = document.getElementById('workhub-cat'), motion = document.getElementById('workhub-cat-motion');
    const robo = document.querySelector('.platform-robo');
    if (!cat)
        return;
    // ログイン者の仲良し度を取得し、クリック時の反応を変更する。
    let friendship = 0;
    async function refreshFriendship() { if (!cat.dataset.bondUrl)
        return; try {
        const r = await fetch(cat.dataset.bondUrl, { credentials: 'same-origin', cache: 'no-store' });
        const data = r.ok ? await r.json() : null;
        friendship = Number.isInteger(data?.friend) ? Math.max(0, Math.min(100, data.friend)) : 0;
    }
    catch (_) {
        friendship = 0;
    } cat.dataset.bond = String(friendship); }
    refreshFriendship();
    window.addEventListener('pageshow', e => { if (e.persisted)
        refreshFriendship(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden)
        refreshFriendship(); });
    function petReaction() { return friendship >= 100 ? 'love' : friendship >= 80 ? 'snuggle' : friendship >= 60 ? 'happy' : friendship >= 40 ? 'stretch' : friendship >= 20 ? 'greet' : 'pet'; }
    const key = 'workHub.robo.motionStopped.v1', reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const read = (k) => { try {
        return localStorage.getItem(k);
    }
    catch (_) {
        return null;
    } };
    let stopped = read(key) === 'true';
    let point = null, goal = null, last = 0, next = 0, actionEnd = 0, lastActivity = Date.now(), timer = 0;
    let speed = 0;
    let clickCount = 0, lastClick = -Infinity;
    const resetClicks = () => { clickCount = 0; lastClick = -Infinity; };
    // 7回連続クリックで遊び場へ遷移する。長押しとは別判定。
    function playClick() {
        const now = performance.now();
        clickCount = (now - lastClick <= 900 ? clickCount : 0) + 1;
        lastClick = now;
        if (clickCount === 7) {
            resetClicks();
            abortInteraction();
            location.assign(cat.dataset.playUrl);
            return true;
        }
        return false;
    }
    let pointer = null, blurred = false, leash = false, press = null;
    let pair = null, pairAfter = 0;
    const roboHost = robo?.querySelector("#platform-robo-character");
    let pointerTime = -Infinity, pointerSpeed = 0, pointerBlocked = true, playAfter = 0, chaseAfter = 0;
    const lead = cat.querySelector('.wh-cat-leash'), leadPath = lead?.querySelector('path'), leadEnd = lead?.querySelector('circle');
    if (!leadPath || !leadEnd) {
        cat.hidden = true;
        return;
    }
    const HOLD = 550, FOLLOW_GAP = 88, INTEREST = 220;
    const W = 96, H = 70, pad = 7;
    // 業務操作を優先し、ボタンや入力欄の上を歩かないよう判定する。
    const selector = 'a[href],button,input,textarea,select,[contenteditable=true],[role=button],[role=link],[role=menuitem],label,summary,[contenteditable="plaintext-only"],.app-card,.work-task,table,dialog[open],.platform-robo,#toast:not([hidden]),#robo-tour:not([hidden]),.robo-guide-target,.alert';
    const bounds = () => ({ left: Math.max(8, (document.querySelector('.workspace')?.getBoundingClientRect().left || 0) + 8), top: Math.max(8, (document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) + 8), right: innerWidth - W - 8, bottom: innerHeight - H - 8 });
    function boxes(excludeRobo = false) { return [...document.querySelectorAll(selector)].filter(e => !cat.contains(e) && (!excludeRobo || !robo?.contains(e)) && !e.closest('[hidden]') && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect()).filter(b => b.width && b.height); }
    function clear(p, b, obstacles, lift = 0) { return p.x >= b.left && p.x <= b.right && p.y - Math.max(lift, 22) >= b.top && p.y <= b.bottom && !obstacles.some(o => p.x + W + pad > o.left && p.x - pad < o.right && p.y + H + pad > o.top && p.y - Math.max(lift, 22) - pad < o.bottom); }
    function place(p) { point = p; cat.style.left = p.x + 'px'; cat.style.top = p.y + 'px'; }
    const code = cat.querySelector('.wh-cat-bubble code');
    const phrases = [
        [['fn', 'meow'], ['punct', '();']],
        [['obj', 'tomcat'], ['punct', '.'], ['fn', 'meow'], ['punct', '();']],
        [['fn', 'meow'], ['punct', '('], ['str', '"nya"'], ['punct', ');']]
    ];
    let lastPhrase = -1;
    function action(a) {
        if (a === 'walk' && cat.dataset.action !== 'walk' && code) {
            const index = lastPhrase < 0 ? 0 : (lastPhrase + 1 + Math.floor(Math.random() * (phrases.length - 1))) % phrases.length;
            lastPhrase = index;
            code.replaceChildren(...phrases[index].map(([kind, value]) => {
                const span = document.createElement('span');
                span.className = 'wh-cat-code-' + kind;
                span.textContent = value;
                return span;
            }));
        }
        if (a !== cat.dataset.action && code && ['sniff', 'pounce', 'surprise', 'pet', 'leashwait', 'greet', 'stretch', 'happy', 'snuggle', 'love'].includes(a)) {
            const name = { sniff: 'sniff', pounce: 'play', surprise: '!?', pet: 'purr', leashwait: 'walk', greet: 'greet', stretch: 'stretch', happy: 'happy', snuggle: 'snuggle', love: 'love' }[a];
            const span = document.createElement('span');
            span.className = 'wh-cat-code-fn';
            span.textContent = name;
            const end = document.createElement('span');
            end.className = 'wh-cat-code-punct';
            end.textContent = a === 'surprise' ? '' : '();';
            code.replaceChildren(span, end);
        }
        cat.dataset.action = a;
    }
    // 共通歩行処理。障害物判定・ペア散歩は業務画面だけで管理する。
    const catMotion = window.WorkHubCatMotion?.create(cat);
    if (!catMotion) {
        cat.hidden = true;
        return;
    }
    const { pose, restore, resetPhase } = catMotion;
    let obstacleCache = [], pairObstacles = [], obstacleTime = -Infinity;
    function cancel() { restore(); goal = null; actionEnd = 0; speed = 0; resetPhase(); action('idle'); next = performance.now() + 1700; }
    function safeSpot(b, obstacles) {
        if (b.right < b.left || b.bottom < b.top)
            return null;
        const spots = [];
        for (let row = 0; row <= 8; row++)
            for (let col = 0; col <= 8; col++)
                spots.push({ x: b.left + (b.right - b.left) * col / 8, y: b.bottom - (b.bottom - b.top) * row / 8 });
        if (point)
            spots.sort((a, c) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(c.x - point.x, c.y - point.y));
        return spots.find(p => clear(p, b, obstacles)) || null;
    }
    function destination(b, obstacles) {
        const start = Math.random() < .5 ? 0 : Math.PI;
        for (const distance of [120, 75, 40])
            for (let i = 0; i < 12; i++) {
                const a = start + ([0, 1, -1, 2, -2, 6, 5, 7, 3, -3, 4, -4][i]) * Math.PI / 6, dx = Math.cos(a) * distance, dy = Math.sin(a) * distance * .6;
                const p = { x: point.x + dx, y: point.y + dy };
                if ([.25, .5, .75, 1].every(t => clear({ x: point.x + dx * t, y: point.y + dy * t }, b, obstacles)))
                    return p;
            }
        return null;
    }
    // 手動のお散歩：リードの開始・解除。
    function setLeash(value) {
        if (value)
            endPair();
        leash = value;
        cat.dataset.leash = String(value);
        cat.setAttribute('aria-pressed', String(value));
        lead.toggleAttribute('hidden', !value);
        cancel();
        if (value)
            action('leashwait');
        else
            chaseAfter = performance.now() + 1800;
    }
    function releasePress() { if (press) {
        clearTimeout(press.timer);
        press = null;
    } }
    function abortInteraction() { resetClicks(); endPair(); pairAfter = performance.now() + 2200; releasePress(); if (leash)
        setLeash(false);
    else
        cancel(); }
    function center() { return { x: point.x + W / 2, y: point.y + H / 2 }; }
    function face(dx) { if (Math.abs(dx) > .001)
        cat.dataset.facing = dx < 0 ? 'left' : 'right'; }
    function drawLead() {
        const target = pair ? handPoint() : leash ? pointer : null;
        if (!target || !point || cat.hidden) {
            lead.setAttribute('hidden', '');
            return;
        }
        lead.removeAttribute('hidden');
        lead.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
        const x = point.x + (cat.dataset.facing === 'left' ? 39 : 57), y = point.y + 40;
        const tx = target.x, ty = target.y, sag = Math.min(17, Math.hypot(tx - x, ty - y) * .15);
        leadPath.setAttribute('d', `M ${x} ${y} Q ${(x + tx) / 2} ${(y + ty) / 2 + sag} ${tx} ${ty}`);
        leadEnd.setAttribute('cx', tx);
        leadEnd.setAttribute('cy', ty);
    }
    // 両方表示の時だけ連携。リード端は実際に描画された手のSVG座標に追従する。
    // カクイチクンとのペア散歩：手元の位置と2体の移動経路を計算する。
    function handPoint() {
        if (!robo || !pair)
            return null;
        const b = robo.getBoundingClientRect(), side = pair.side;
        const arms = [...robo.querySelectorAll(`[data-part="${side < 0 ? 'left' : 'right'}-arm"]`)];
        const arm = arms.find(a => a.getBoundingClientRect().width > 0 && a.getBoundingClientRect().height > 0);
        const hand = arm?.querySelectorAll('path')[1];
        const h = hand?.getBoundingClientRect();
        if (h?.width && h.height)
            return { x: h.left + h.width * .5, y: h.top + h.height * .60 };
        return { x: b.left + b.width * (side < 0 ? .30 : .70), y: b.top + b.height * .75 };
    }
    function gesture(state) { document.dispatchEvent(new CustomEvent('workhub:robo-pair-gesture', { detail: { state } })); }
    function endPair() {
        if (!pair)
            return;
        pair = null;
        delete robo.dataset.catPair;
        delete cat.dataset.paired;
        lead.setAttribute('hidden', '');
        gesture('');
        cancel();
    }
    function pairEligible(now) {
        return robo && robo.dataset.roboReady === 'true' && roboHost?.dataset.playing === 'true' &&
            robo.dataset.interaction === 'idle' && getComputedStyle(robo).visibility === 'visible' && !robo.closest('[hidden]') && robo.getClientRects().length &&
            ['idle', 'walking'].includes(roboHost.dataset.state) && !robo.dataset.roaming &&
            !leash && !press && now >= pairAfter && Date.now() - lastActivity < 45000;
    }
    function robotClear(p, rb, b, obs) {
        return p.x >= b.left && p.y >= b.top && p.x + rb.width <= innerWidth - 8 && p.y + rb.height <= innerHeight - 8 &&
            !obs.some(o => p.x + rb.width + pad > o.left && p.x - pad < o.right && p.y + rb.height + pad > o.top && p.y - pad < o.bottom);
    }
    function formation(rb, b, obs) {
        const candidates = [-1, 1].map(side => ({ side, x: side < 0 ? rb.left - W - 14 : rb.right + 14, y: rb.bottom - H }));
        return candidates.filter(p => clear(p, b, obs)).sort((a, c) => point ? Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(c.x - point.x, c.y - point.y) : 0)[0];
    }
    function routePair(rb, b, obs) {
        const start = Math.random() < .5 ? 0 : Math.PI;
        for (const length of [120, 75, 40])
            for (const offset of [0, Math.PI, -Math.PI / 4, Math.PI / 4, -Math.PI / 2, Math.PI / 2, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
                const a = start + offset, dx = Math.cos(a) * length, dy = Math.sin(a) * length * .7;
                const steps = Math.ceil(Math.hypot(dx, dy) / 7);
                if (Array.from({ length: steps }, (_, i) => (i + 1) / steps).every(t => robotClear({ x: rb.left + dx * t, y: rb.top + dy * t }, rb, b, obs) && clear({ x: point.x + dx * t, y: point.y + dy * t }, b, obs)))
                    return { dx, dy, length: Math.hypot(dx, dy), progress: 0 };
            }
        return null;
    }
    function pairTick(now, dt, b, obs) {
        if (!pairEligible(now)) {
            endPair();
            return false;
        }
        const rb = robo.getBoundingClientRect(), scene = pairObstacles;
        if (!robotClear({ x: rb.left, y: rb.top }, rb, b, scene)) {
            endPair();
            return false;
        }
        if (!pair) {
            const spot = formation(rb, b, obs);
            if (!spot)
                return false;
            const dx = spot.x - point.x, dy = spot.y - point.y, dist = Math.hypot(dx, dy);
            // 近くまで自力で歩いて合流（画面を飛び越えて瞬間移動しない）。
            if (dist > 2) {
                const step = Math.min(dist, 52 * dt / 1000), p = { x: point.x + dx / dist * step, y: point.y + dy / dist * step };
                if (!clear(p, b, obs)) {
                    pairAfter = now + 1500;
                    return false;
                }
                goal = null;
                actionEnd = 0;
                face(dx);
                action('walk');
                place(p);
                pose(step, dt, Math.min(1, dist / 12));
                return true;
            }
            pair = { side: spot.side, dx: point.x - rb.left, dy: point.y - rb.top, route: null, next: now + 850 };
            robo.dataset.catPair = 'true';
            cat.dataset.paired = 'true';
            document.dispatchEvent(new CustomEvent('workhub:robo-pair-start'));
            goal = null;
            actionEnd = 0;
            still('idle');
            drawLead();
            return true;
        }
        if (Math.hypot(point.x - rb.left - pair.dx, point.y - rb.top - pair.dy) > 5) {
            endPair();
            return false;
        }
        if (pointer && [rb, { left: point.x, top: point.y, right: point.x + W, bottom: point.y + H }].some(o => pointer.x > o.left - 15 && pointer.x < o.right + 15 && pointer.y > o.top - 15 && pointer.y < o.bottom + 15)) {
            if (pair.route) {
                pair.route = null;
                gesture('');
                still('idle');
            }
            pair.next = now + 1300;
            drawLead();
            return true;
        }
        if (!pair.route && now >= pair.next) {
            pair.route = routePair(rb, b, scene);
            if (pair.route) {
                if (Math.abs(pair.route.dx) > 3) {
                    face(pair.route.dx);
                    robo.dataset.facing = pair.route.dx < 0 ? 'left' : 'right';
                }
                gesture('walking');
                action('walk');
            }
            else
                pair.next = now + 1800;
        }
        const route = pair.route;
        if (route) {
            const remaining = route.length - route.progress;
            const step = Math.min(remaining, Math.min(36, 12 + route.progress * 2, 12 + remaining * 2) * dt / 1000);
            const dx = route.dx / route.length * step, dy = route.dy / route.length * step;
            const rp = { x: rb.left + dx, y: rb.top + dy }, cp = { x: point.x + dx, y: point.y + dy };
            if (remaining <= .1 || !robotClear(rp, rb, b, scene) || !clear(cp, b, scene)) {
                pair.route = null;
                pair.next = now + 1500;
                gesture('');
                still('idle');
            }
            else {
                Object.assign(robo.style, { left: rp.x + 'px', top: rp.y + 'px', right: 'auto', bottom: 'auto' });
                const actual = robo.getBoundingClientRect();
                place({ x: actual.left + pair.dx, y: actual.top + pair.dy });
                route.progress += step;
                pose(step, dt, Math.min(1, (remaining + 2) / 12));
            }
        }
        drawLead();
        return true;
    }
    // カーソルに密着せず、一定距離を保つ。近傍の空き方向を試す。
    function follow(b, obstacles, dt, gap, maxSpeed) {
        const c = center(), dx = pointer.x - c.x, dy = pointer.y - c.y, dist = Math.hypot(dx, dy);
        if (dist <= gap + 4) {
            speed = 0;
            return false;
        }
        const a = Math.atan2(dy, dx), desired = Math.min(maxSpeed, Math.max(10, (dist - gap) * 1.4));
        speed += (desired - speed) * Math.min(1, dt / 160);
        const step = Math.min(dist - gap, speed * dt / 1000);
        if (step <= 0)
            return false;
        for (const offset of [0, .52, -.52, 1.05, -1.05, 1.57, -1.57]) {
            const vx = Math.cos(a + offset), vy = Math.sin(a + offset);
            const p = { x: point.x + vx * step, y: point.y + vy * step };
            const ahead = { x: point.x + vx * Math.max(step, 10), y: point.y + vy * Math.max(step, 10) };
            if (!clear(p, b, obstacles) || !clear(ahead, b, obstacles))
                continue;
            if (Math.abs(vx) > .15)
                face(vx);
            if (cat.dataset.action !== 'walk')
                action('walk');
            place(p);
            pose(step, dt, Math.min(1, speed / 18));
            return true;
        }
        speed = 0;
        return false;
    }
    function still(a) {
        if (cat.dataset.action === 'walk')
            restore();
        speed = 0;
        action(a);
    }
    function react(a, now, b, obstacles) {
        goal = null;
        still(a);
        actionEnd = now + ({ pounce: 560, surprise: 420, pet: 750, sniff: 850, greet: 1000, stretch: 1300, happy: 1000, snuggle: 1400, love: 1600 }[a] || 850);
        if (['pounce', 'surprise', 'happy'].includes(a) && !clear(point, b, obstacles, 22)) {
            action('sniff');
            actionEnd = now + 850;
        }
    }
    // 自律行動の更新。操作中や障害物の近くでは退避する。
    function tick() {
        const now = performance.now(), dt = Math.min(50, now - (last || now));
        last = now;
        const editing = document.activeElement?.matches('input:not([type=button]):not([type=submit]):not([type=hidden]),textarea,select,[contenteditable=true],[contenteditable="plaintext-only"]');
        const busy = Boolean(editing || robo?.dataset.workmode === 'true' || document.querySelector('dialog[open],.menu-open'));
        if (document.hidden || busy || blurred) {
            if (!cat.hidden || pair || leash || press || goal || actionEnd) {
                cat.hidden = true;
                abortInteraction();
            }
            return;
        }
        const paused = stopped || reduced.matches;
        if (cat.dataset.paused !== String(paused)) {
            cat.dataset.paused = String(paused);
            cat.tabIndex = paused ? -1 : 0;
            cat.setAttribute('aria-disabled', String(paused));
        }
        const b = bounds();
        if (now - obstacleTime >= 65) {
            obstacleCache = boxes(true);
            pairObstacles = obstacleCache;
            obstacleTime = now;
            if (pointer)
                pointerBlocked = pointer.type === 'touch' && !leash || blockedAt(pointer);
        }
        const robotBox = robo?.getBoundingClientRect();
        const obstacles = robotBox?.width && robotBox.height && getComputedStyle(robo).visibility === 'visible' ? [...obstacleCache, robotBox] : obstacleCache;
        if (!point || !clear(point, b, obstacles)) {
            if (pair || leash || press)
                abortInteraction();
            const spot = (!point || !paused) ? ((!point && robo ? formation(robo.getBoundingClientRect(), b, obstacles) : null) || safeSpot(b, obstacles)) : null;
            if (!spot) {
                cat.hidden = true;
                cancel();
                return;
            }
            place(spot);
            cancel();
        }
        cat.hidden = false;
        if (paused) {
            if (pair || leash || press || goal || actionEnd || cat.dataset.action !== 'idle')
                abortInteraction();
            return;
        }
        if (press && !press.held) {
            endPair();
            still('idle');
            return;
        }
        if (leash) {
            goal = null;
            actionEnd = 0;
            if (!pointer || pointerBlocked || !follow(b, obstacles, dt, FOLLOW_GAP, 100))
                still('leashwait');
            drawLead();
            return;
        }
        if (clickCount && now - lastClick <= 900) {
            if (actionEnd && now >= actionEnd) {
                actionEnd = 0;
                still('idle');
            }
            return;
        }
        if (clickCount)
            resetClicks();
        if (pairTick(now, dt, b, obstacles))
            return;
        if (actionEnd) {
            if (now >= actionEnd || (['jump', 'pounce', 'surprise', 'happy'].includes(cat.dataset.action) && !clear(point, b, obstacles, 22)))
                cancel();
            else
                return;
        }
        if (Date.now() - lastActivity > 45000) {
            if (goal)
                cancel();
            action('nap');
            return;
        }
        if (cat.dataset.action === 'nap') {
            action('idle');
            next = now + 1000;
        }
        const c = center(), dist = pointer ? Math.hypot(pointer.x - c.x, pointer.y - c.y) : Infinity;
        const onCat = pointer && pointer.x >= point.x - 6 && pointer.x <= point.x + W + 6 && pointer.y >= point.y - 6 && pointer.y <= point.y + H + 6;
        // マウスが業務ボタンや入力欄にある時には追いかけない。
        if (pointer && !pointerBlocked && now - pointerTime < 2800 && dist < INTEREST && now >= chaseAfter) {
            goal = null;
            if (onCat) {
                still('idle');
                next = now + 1000;
                return;
            }
            if (dist < 104 && pointerSpeed > 700 && now >= playAfter) {
                playAfter = now + 4200;
                react('surprise', now, b, obstacles);
                return;
            }
            if (dist > 92) {
                if (follow(b, obstacles, dt, 86, 52))
                    return;
            }
            still('sniff');
            if (dist <= 114 && now >= playAfter) {
                playAfter = now + 4200;
                react('pounce', now, b, obstacles);
            }
            return;
        }
        if (onCat) {
            if (goal || cat.dataset.action === 'walk')
                cancel();
            next = now + 1000;
            return;
        }
        if (cat.dataset.action === 'sniff' || (!goal && cat.dataset.action === 'walk'))
            cancel();
        if (goal) {
            const dx = goal.x - point.x, dy = goal.y - point.y, dist = Math.hypot(dx, dy);
            if (dist < 1.5) {
                cancel();
                return;
            }
            const targetSpeed = dist < 22 ? (14 + dist * .46) : dist < 76 ? (22 + dist * .20) : 39;
            speed += (targetSpeed - speed) * Math.min(1, dt / 300);
            const step = Math.min(dist, Math.max(10, speed) * dt / 1000), p = { x: point.x + dx / dist * step, y: point.y + dy / dist * step };
            if (!clear(p, b, obstacles)) {
                cancel();
                return;
            }
            place(p);
            pose(step, dt, Math.min(1, speed / 18, dist / 12));
            return;
        }
        if (now < next)
            return;
        if (Math.random() < .18 && clear(point, b, obstacles, 22)) {
            action('jump');
            actionEnd = now + 850;
            return;
        }
        goal = destination(b, obstacles);
        if (goal) {
            face(goal.x - point.x);
            speed = 0;
            resetPhase();
            pose(0, 0, 0);
            action('walk');
        }
        else {
            action('idle');
            next = now + 1700;
        }
    }
    function blockedAt(p) { return document.elementsFromPoint(p.x, p.y).some(e => !cat.contains(e) && e.closest(selector)); }
    // カーソルの速度・位置に応じて追跡や驚きの動作を選ぶ。
    function updatePointer(e) {
        const now = performance.now(), prev = pointer;
        pointerSpeed = prev ? Math.hypot(e.clientX - prev.x, e.clientY - prev.y) * 1000 / Math.max(16, now - pointerTime) : 0;
        pointer = { x: e.clientX, y: e.clientY, type: e.pointerType };
        pointerTime = now;
        lastActivity = Date.now();
        pointerBlocked = (e.pointerType === 'touch' && !leash) || blockedAt(pointer);
    }
    cat.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.isPrimary || stopped || reduced.matches || blockedAt({ x: e.clientX, y: e.clientY }))
            return;
        e.preventDefault();
        e.stopPropagation();
        updatePointer(e);
        releasePress();
        if (leash) {
            resetClicks();
            setLeash(false);
            return;
        }
        endPair();
        pairAfter = performance.now() + 2200;
        cancel();
        const p = { id: e.pointerId, x: e.clientX, y: e.clientY, held: false, type: e.pointerType, timer: 0 };
        press = p;
        p.timer = setTimeout(() => { if (press !== p || cat.hidden || stopped || reduced.matches)
            return; resetClicks(); p.held = true; setLeash(true); drawLead(); }, HOLD);
    });
    document.addEventListener('pointerup', e => {
        if (!press || press.id !== e.pointerId)
            return;
        const p = press;
        releasePress();
        if (p.held) {
            if (p.type === 'touch')
                setLeash(false);
            return;
        }
        if (!cat.hidden && !stopped && !reduced.matches && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 12 && cat.contains(document.elementFromPoint(e.clientX, e.clientY))) {
            if (playClick())
                return;
            react(petReaction(), performance.now(), bounds(), obstacleCache);
            chaseAfter = performance.now() + 1400;
        }
    }, true);
    document.addEventListener('pointercancel', e => { if (press?.id === e.pointerId)
        abortInteraction(); }, true);
    cat.addEventListener('keydown', e => { if (['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (!stopped && !reduced.matches) {
            if (point) {
                pointer = { ...center(), type: 'mouse' };
                pointerBlocked = false;
            }
            setLeash(!leash);
            drawLead();
        }
    } });
    function sync() { if (motion) {
        motion.hidden = false;
        motion.textContent = (robo ? 'キャラクター' : 'tomcat') + (stopped ? 'の動きを再開' : 'の動きを停止');
        motion.setAttribute('aria-pressed', String(stopped));
    } }
    motion?.addEventListener('click', () => { stopped = !stopped; try {
        localStorage.setItem(key, String(stopped));
    }
    catch (_) { } sync(); abortInteraction(); tick(); document.dispatchEvent(new CustomEvent('workhub:robo-motion', { detail: { stopped } })); });
    window.addEventListener('storage', e => { if (e.key === key) {
        stopped = e.newValue === 'true';
        sync();
        abortInteraction();
        tick();
    } });
    document.addEventListener('workhub:robo-motion', e => { stopped = e.detail?.stopped === true; sync(); abortInteraction(); tick(); });
    document.addEventListener('workhub:robo-workmode', () => { abortInteraction(); tick(); });
    for (const event of ['workhub:robo-state', 'workhub:robo-celebrate'])
        document.addEventListener(event, () => { endPair(); pairAfter = performance.now() + 2200; });
    document.addEventListener('pointermove', e => { updatePointer(e); if (press && !press.held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) {
        resetClicks();
        releasePress();
        chaseAfter = performance.now() + 800;
    } }, { passive: true });
    document.addEventListener('pointerdown', e => { lastActivity = Date.now(); if (!cat.contains(e.target)) {
        abortInteraction();
        chaseAfter = performance.now() + 1000;
    } }, { capture: true, passive: true });
    document.addEventListener('keydown', e => { lastActivity = Date.now(); if (e.key === 'Escape' || !cat.contains(e.target))
        abortInteraction(); }, { capture: true, passive: true });
    for (const event of ['wheel', 'focusin'])
        document.addEventListener(event, e => { lastActivity = Date.now(); if (!cat.contains(e.target)) {
            abortInteraction();
            if (event === 'focusin')
                tick();
        } }, { capture: true, passive: true });
    document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !e.relatedTarget) {
        pointer = null;
        pointerBlocked = true;
        abortInteraction();
    } }, { passive: true });
    for (const event of ['resize', 'scroll'])
        window.addEventListener(event, () => { obstacleTime = -Infinity; abortInteraction(); tick(); }, { passive: true, capture: true });
    window.addEventListener('blur', () => { blurred = true; abortInteraction(); tick(); });
    window.addEventListener('focus', () => { blurred = false; abortInteraction(); tick(); });
    document.addEventListener('visibilitychange', () => { abortInteraction(); tick(); });
    reduced.addEventListener('change', () => { abortInteraction(); tick(); });
    function frame() { tick(); timer = requestAnimationFrame(frame); }
    function start() { cancelAnimationFrame(timer); last = 0; obstacleTime = -Infinity; frame(); }
    window.addEventListener('pagehide', () => { cancelAnimationFrame(timer); abortInteraction(); });
    window.addEventListener('pageshow', start);
    sync();
    start();
})();
