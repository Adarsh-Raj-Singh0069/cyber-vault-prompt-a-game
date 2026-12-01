(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const levelRoot = $("#level-root");
  const hud = $("#hud");
  const modal = $("#modal");
  const modalContent = $("#modal-content");
  const toast = $("#toast");

  const state = {
    username: "",
    currentLevel: 0,
    score: 0,
    baseScore: 0,
    penalties: 0,
    timeBonus: 0,
    accuracy: 0,
    totalQuestions: 0,
    correctAnswers: 0,
    completionTime: 0,
    levelScores: [],
    levelStart: 0,
    gameStart: 0,
    timer: null,
    timeLeft: 0,
    sound: true,
    submitted: false,
    pattern: null,
    code: null,
    maze: null,
    memory: null,
    final: null
  };

  const symbols = ["◆","▲","●","■","★","⬟","+","×"];

  // Lightweight particles
  for (let i = 0; i < 75; i++) {
    const p = document.createElement("i");
    p.className = "particle";
    p.style.left = `${Math.random() * 100}%`;
    p.style.animationDuration = `${8 + Math.random() * 18}s`;
    p.style.animationDelay = `${-Math.random() * 20}s`;
    p.style.opacity = `${0.15 + Math.random() * .55}`;
    $("#particles").appendChild(p);
  }

  function beep(freq = 440, duration = .08, type = "sine") {
    if (!state.sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.08, ctx.currentTime + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + .02);
    } catch {}
  }

  function tone(kind) {
    const map = {
      click: [260,.05,"square"], correct:[720,.12,"sine"], wrong:[120,.18,"sawtooth"],
      level:[520,.1,"sine"], unlock:[900,.2,"sine"], victory:[660,.35,"triangle"], warning:[180,.12,"square"]
    };
    beep(...(map[kind] || map.click));
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function openModal(html) {
    modalContent.innerHTML = html;
    modal.classList.remove("hidden");
  }
  function closeModal() { modal.classList.add("hidden"); }

  $("#modal-close").onclick = closeModal;
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });

  $("#sound-btn").onclick = () => {
    state.sound = !state.sound;
    $("#sound-btn").textContent = state.sound ? "◉" : "○";
    showToast(state.sound ? "SOUND ON" : "SOUND OFF");
    if (state.sound) tone("click");
  };

  $("#how-btn").onclick = () => openModal(`
    <h2>HOW TO PLAY // MISSION BRIEF</h2>
    <h3>MISSION</h3><p>Break through all five security challenges and unlock the AI Core.</p>
    <h3>LEVEL 01 // PATTERN BREAKER</h3><p>Find the missing value in randomized logical sequences. Correct answers add 100 points. Wrong answers cost 25.</p>
    <h3>LEVEL 02 // CODE LOCK</h3><p>Use the fictional clues to calculate a four-digit vault code. You have three attempts.</p>
    <h3>LEVEL 03 // FIREWALL MAZE</h3><p>Reach the green CORE through a generated maze. Use WASD, arrow keys, or the touch pad.</p>
    <h3>LEVEL 04 // MEMORY HACK</h3><p>Watch a symbol sequence, then reproduce it exactly. Each round gets longer.</p>
    <h3>FINAL // AI CORE</h3><p>Combine the final clues and breach the Core. Higher score + faster completion = better leaderboard position.</p>
    <p><strong>Tip:</strong> The entire game is fictional. Think fast, stay calm, and don't let the firewall win.</p>
  `);

  $("#leaderboard-btn").onclick = () => showLeaderboard();
  $("#exit-btn").onclick = () => {
    if (confirm("Exit the current mission and return to the main menu?")) resetToMenu();
  };

  $("#start-form").addEventListener("submit", e => {
    e.preventDefault();
    const username = $("#username").value.trim().replace(/\s+/g, " ");
    if (username.length < 3 || username.length > 20 || !/^[a-zA-Z0-9 _.-]+$/.test(username)) {
      $("#start-status").textContent = "CALLSIGN MUST BE 3–20 LETTERS, NUMBERS, SPACES, . _ OR -";
      tone("wrong");
      return;
    }
    startGame(username);
  });

  function resetState(username = "") {
    Object.assign(state, {
      username, currentLevel:0, score:0, baseScore:0, penalties:0, timeBonus:0,
      accuracy:0, totalQuestions:0, correctAnswers:0, completionTime:0,
      levelScores:[], levelStart:0, gameStart:0, timer:null, timeLeft:0,
      submitted:false, pattern:null, code:null, maze:null, memory:null, final:null
    });
  }

  function startGame(username) {
    resetState(username);
    state.gameStart = Date.now();
    $("#start-screen").classList.add("hidden");
    $("#game-screen").classList.remove("hidden");
    hud.classList.remove("hidden");
    $("#hud-player").textContent = username.toUpperCase();
    tone("unlock");
    startLevel(1);
  }

  function updateHud() {
    $("#hud-level").textContent = String(state.currentLevel).padStart(2,"0");
    $("#hud-score").textContent = String(Math.max(0, Math.round(state.score))).padStart(4,"0");
    $("#hud-time").textContent = Math.max(0, state.timeLeft);
    $("#hud-progress-bar").style.width = `${Math.min(100, ((state.currentLevel-1)/5)*100)}%`;
  }

  function clearTimer() {
    if (state.timer) clearInterval(state.timer);
    state.timer = null;
  }

  function startTimer(seconds, onEnd) {
    clearTimer();
    state.timeLeft = seconds;
    updateHud();
    state.timer = setInterval(() => {
      state.timeLeft--;
      updateHud();
      if (state.timeLeft <= 10) tone("warning");
      if (state.timeLeft <= 0) {
        clearTimer();
        onEnd();
      }
    },1000);
  }

  function addScore(amount) {
    state.score = Math.max(0, state.score + amount);
    if (amount >= 0) state.baseScore += amount;
    else state.penalties += Math.abs(amount);
    updateHud();
  }

  function accuracy() {
    return state.totalQuestions ? Math.round(state.correctAnswers / state.totalQuestions * 10000) / 100 : 0;
  }

  function levelComplete(level, earned) {
    clearTimer();
    state.levelScores.push({ level, earned });
    state.timeBonus += Math.max(0, state.timeLeft) * 2;
    state.score = Math.max(0, state.score + Math.max(0, state.timeLeft) * 2);
    state.accuracy = accuracy();
    tone("level");
    openModal(`
      <div style="text-align:center">
        <div class="success-icon">✓</div>
        <h2>LEVEL ${String(level).padStart(2,"0")} COMPLETE</h2>
        <p>Score earned: <strong style="color:var(--cyan)">${earned}</strong></p>
        <p>Accuracy: <strong>${state.accuracy}%</strong> · Time remaining: <strong>${state.timeLeft}s</strong></p>
        <button class="primary-btn" id="next-level"><span>NEXT LEVEL</span><b>→</b></button>
      </div>
    `);
    $("#next-level").onclick = () => { closeModal(); startLevel(level + 1); };
  }

  function startLevel(level) {
    closeModal();
    clearTimer();
    state.currentLevel = level;
    state.levelStart = Date.now();
    updateHud();
    if (level === 1) renderPattern();
    if (level === 2) renderCode();
    if (level === 3) renderMaze();
    if (level === 4) renderMemory();
    if (level === 5) renderFinal();
  }

  function shell(tag, title, desc, content) {
    levelRoot.innerHTML = `
      <div class="level-wrap">
        <div class="level-header">
          <div><div class="level-tag">${tag}</div><div class="level-title">${title}</div></div>
          <div class="level-desc">${desc}</div>
        </div>
        <div class="panel challenge">${content}</div>
      </div>`;
  }

  // LEVEL 1
  function makePattern() {
    const types = ["multiply","add","subtract","alternate","geometric","symbol"];
    const type = types[Math.floor(Math.random()*types.length)];
    let seq, answer, label;
    if (type === "multiply") {
      const start = 2 + Math.floor(Math.random()*6), mul = 2 + Math.floor(Math.random()*3);
      seq = [start,start*mul,start*mul**2,start*mul**3]; answer=start*mul**4; label=`× ${mul}`;
    } else if (type === "add") {
      const start = 4 + Math.floor(Math.random()*10), d=3+Math.floor(Math.random()*8);
      seq=[start,start+d,start+2*d,start+3*d]; answer=start+4*d; label=`+ ${d}`;
    } else if (type === "subtract") {
      const start = 45 + Math.floor(Math.random()*30), d=3+Math.floor(Math.random()*7);
      seq=[start,start-d,start-2*d,start-3*d]; answer=start-4*d; label=`− ${d}`;
    } else if (type === "alternate") {
      const a=2+Math.floor(Math.random()*7), b=3+Math.floor(Math.random()*5);
      seq=[a,a+b,a+b+2,a+b+2+b,a+b+2+b+2]; answer=seq[4]+b; label=`+${b}, +2`;
    } else if (type === "geometric") {
      const a=2+Math.floor(Math.random()*4);
      seq=[a,a*a,a*a*a,a*a*a*a]; answer=a**5; label=`power ${a}`;
    } else {
      const start = Math.floor(Math.random()*symbols.length);
      seq = [0,1,2,3].map(i=>symbols[(start+i*2)%symbols.length]);
      answer=symbols[(start+8)%symbols.length]; label="symbol cycle";
    }
    return {seq, answer, label};
  }

  function renderPattern() {
    let q=0, scoreAtStart=state.score;
    const next = () => {
      q++;
      state.pattern = makePattern();
      const p=state.pattern;
      const choices = new Set([p.answer]);
      while(choices.size<4) {
        if(typeof p.answer === "number") choices.add(p.answer + (Math.floor(Math.random()*11)-5) || p.answer+7);
        else choices.add(symbols[Math.floor(Math.random()*symbols.length)]);
      }
      const arr=[...choices].sort(()=>Math.random()-.5);
      shell("LEVEL 01 // COGNITIVE", "PATTERN BREAKER", "Find the missing element before the clock hits zero.", `
        <div class="question-count">QUESTION ${q} / 5 · DETECTIVE PATTERN: ${p.label.toUpperCase()}</div>
        <div class="pattern-seq">${p.seq.map(x=>`<div class="item">${x}</div>`).join("")}<div class="item missing">?</div></div>
        <div class="answers">${arr.map((x,i)=>`<button class="answer-btn" data-answer="${String(x)}" aria-label="Answer ${i+1}">${x}</button>`).join("")}</div>
      `);
      document.querySelectorAll(".answer-btn").forEach(btn => btn.onclick=()=>{
        const correct = btn.dataset.answer === String(p.answer);
        state.totalQuestions++;
        if(correct) {
          state.correctAnswers++; addScore(100); btn.classList.add("correct"); tone("correct");
          setTimeout(()=> q>=5 ? levelComplete(1,state.score-scoreAtStart) : next(), 350);
        } else {
          addScore(-25); btn.classList.add("wrong"); tone("wrong"); showToast("WRONG // -25");
        }
      });
    };
    next();
    startTimer(60, () => {
      showToast("PATTERN PROTOCOL TIMED OUT");
      setTimeout(()=> levelComplete(1, state.score-scoreAtStart), 700);
    });
  }

  // LEVEL 2
  function renderCode() {
    const layers = 3 + Math.floor(Math.random()*5);
    const symbolsCount = 6 + Math.floor(Math.random()*5);
    const prime = [3,5,7,11][Math.floor(Math.random()*4)];
    const seed = (layers * 100) + (symbolsCount * 10) + prime;
    const code = String((seed % 10000)).padStart(4,"0");
    state.code = {code, attempts:0};
    shell("LEVEL 02 // ACCESS", "CODE LOCK", "Decode the fictional vault key. Three attempts. No hints until you earn them.", `
      <div class="code-layout">
        <div class="clues">
          <div class="clue"><b>SECURITY LAYERS</b><span>${layers}</span></div>
          <div class="clue"><b>SYMBOL COUNT</b><span>${symbolsCount}</span></div>
          <div class="clue"><b>PRIME NUMBER</b><span>${prime}</span></div>
          <div class="clue"><b>FINAL CLUE</b><span>Layers × 100 + symbols × 10 + prime</span></div>
        </div>
        <div class="lock-display">
          <div class="code-display" id="code-display">_ _ _ _</div>
          <div class="attempts" id="attempts">ATTEMPTS: 3 / 3</div>
          <div class="keypad">
            ${[1,2,3,4,5,6,7,8,9,"C",0,"↵"].map(k=>`<button class="key ${k==="C"?"clear":k==="↵"?"enter":""}" data-key="${k}">${k}</button>`).join("")}
          </div>
        </div>
      </div>
    `);
    let entered="";
    const display=()=>$("#code-display").textContent=(entered.padEnd(4,"_").split("").join(" "));
    document.querySelectorAll(".key").forEach(k=>k.onclick=()=>{
      tone("click");
      const key=k.dataset.key;
      if(key==="C") entered=entered.slice(0,-1);
      else if(key==="↵") submit();
      else if(entered.length<4) entered+=key;
      display();
    });
    function submit() {
      if(entered.length!==4) return showToast("ENTER FOUR DIGITS");
      state.code.attempts++;
      if(entered===state.code.code) {
        const pts=[300,200,100][state.code.attempts-1];
        addScore(pts); state.totalQuestions++; state.correctAnswers++; tone("unlock");
        openModal(`<div style="text-align:center"><div class="success-icon">✓</div><h2>ACCESS GRANTED</h2><p>VAULT UNLOCKED · +${pts} POINTS</p><button class="primary-btn" id="code-next"><span>NEXT LEVEL</span><b>→</b></button></div>`);
        $("#code-next").onclick=()=>{closeModal();levelComplete(2,pts);};
      } else {
        state.totalQuestions++; addScore(-25); tone("wrong");
        const left=3-state.code.attempts;
        $("#attempts").textContent=`ATTEMPTS REMAINING: ${left}`;
        $("#code-display").classList.add("shake-screen");
        setTimeout(()=>$("#code-display").classList.remove("shake-screen"),300);
        entered="";
        display();
        if(left<=0) setTimeout(()=>levelComplete(2,0),500);
        else showToast(`ACCESS DENIED // ${left} ATTEMPT(S) REMAIN`);
      }
    }
    startTimer(55, ()=>levelComplete(2,0));
  }

  // LEVEL 3
  function makeMaze(size=10) {
    const grid=Array.from({length:size},()=>Array(size).fill(1));
    const dirs=[[2,0],[-2,0],[0,2],[0,-2]];
    function carve(r,c) {
      grid[r][c]=0;
      dirs.sort(()=>Math.random()-.5);
      for(const [dr,dc] of dirs) {
        const nr=r+dr,nc=c+dc;
        if(nr>0&&nr<size-1&&nc>0&&nc<size-1&&grid[nr][nc]===1) {
          grid[r+dr/2][c+dc/2]=0; carve(nr,nc);
        }
      }
    }
    carve(1,1);
    grid[1][1]=0; grid[size-2][size-2]=0;
    return grid;
  }

  function renderMaze() {
    const size=11, grid=makeMaze(size);
    state.maze={grid,r:1,c:1,targetR:size-2,targetC:size-2};
    shell("LEVEL 03 // NAVIGATION", "FIREWALL MAZE", "Reach the CORE. Every wall hit costs 10 points. WASD / arrows / touch controls.", `
      <div class="maze-wrap">
        <div id="maze" class="maze" style="grid-template-columns:repeat(${size},1fr)"></div>
        <div class="maze-side"><div class="big" id="maze-time">45</div><div>SECONDS</div>
          <p style="color:var(--muted)">START → CORE</p>
          <div class="control-pad">
            <button data-dir="up">↑</button><button data-dir="left">←</button><button data-dir="down">↓</button><button data-dir="right">→</button>
          </div>
        </div>
      </div>
    `);
    drawMaze();
    document.querySelectorAll("[data-dir]").forEach(b=>b.onclick=()=>move(b.dataset.dir));
    function drawMaze() {
      const m=state.maze;
      $("#maze").innerHTML="";
      for(let r=0;r<size;r++) for(let c=0;c<size;c++) {
        const d=document.createElement("div");
        d.className="cell"+(m.grid[r][c]?" wall":"")+(r===m.r&&c===m.c?" player":"")+(r===m.targetR&&c===m.targetC?" core":"")+(r===1&&c===1?" start":"");
        $("#maze").appendChild(d);
      }
    }
    function move(dir) {
      const delta={up:[-1,0],down:[1,0],left:[0,-1],right:[0,1]}[dir];
      const m=state.maze,nr=m.r+delta[0],nc=m.c+delta[1];
      if(nr<0||nc<0||nr>=size||nc>=size||m.grid[nr][nc]) {
        addScore(-10); tone("wrong"); document.body.classList.add("shake-screen");
        setTimeout(()=>document.body.classList.remove("shake-screen"),300); return;
      }
      m.r=nr;m.c=nc;tone("click");drawMaze();
      if(m.r===m.targetR&&m.c===m.targetC) {
        const pts=250+state.timeLeft*3; addScore(pts); state.correctAnswers++; state.totalQuestions++;
        tone("unlock"); levelComplete(3,pts);
      }
    }
    const key=e=>{const map={ArrowUp:"up",w:"up",ArrowDown:"down",s:"down",ArrowLeft:"left",a:"left",ArrowRight:"right",d:"right"};if(map[e.key]){e.preventDefault();move(map[e.key]);}};
    window.addEventListener("keydown",key,{once:false});
    startTimer(45,()=>{window.removeEventListener("keydown",key);levelComplete(3,0);});
  }

  // LEVEL 4
  function renderMemory() {
    const rounds=[4,5,6,7], stateMem={round:0,sequence:[],input:[],phase:"show"};
    state.memory=stateMem;
    function round() {
      const len=rounds[stateMem.round];
      stateMem.sequence=Array.from({length:len},()=>symbols[Math.floor(Math.random()*symbols.length)]);
      stateMem.input=[]; stateMem.phase="show";
      shell("LEVEL 04 // RECALL", "MEMORY HACK", "Memorize the sequence. Then reproduce it exactly.", `
        <div class="memory-stage">
          <div class="question-count">ROUND ${stateMem.round+1} / 4 · ${len} SYMBOLS</div>
          <div class="memory-display" id="memory-display">${stateMem.sequence.join(" ")}</div>
          <div class="memory-countdown" id="memory-countdown">SCANNING MEMORY...</div>
          <div class="sequence-bar" id="sequence-bar"></div>
          <div class="memory-options" id="memory-options"></div>
        </div>
      `);
      let count=3;
      $("#memory-countdown").textContent=`MEMORY LOCKS IN ${count}`;
      const hide=setInterval(()=>{
        count--; $("#memory-countdown").textContent=count>0?`MEMORY LOCKS IN ${count}`:"SEQUENCE HIDDEN";
        if(count<=0) {
          clearInterval(hide);
          $("#memory-display").textContent="▰ ▰ ▰ ▰";
          stateMem.phase="input";
          renderSymbols();
        }
      },700);
    }
    function renderSymbols() {
      $("#memory-options").innerHTML=symbols.map(s=>`<button class="symbol-btn" data-symbol="${s}">${s}</button>`).join("");
      document.querySelectorAll(".symbol-btn").forEach(b=>b.onclick=()=>{
        if(stateMem.phase!=="input") return;
        stateMem.input.push(b.dataset.symbol);
        $("#sequence-bar").textContent=stateMem.input.join(" ");
        tone("click");
        if(stateMem.input.length===stateMem.sequence.length) {
          state.totalQuestions++;
          const ok=stateMem.input.every((x,i)=>x===stateMem.sequence[i]);
          if(ok) {
            state.correctAnswers++; const pts=150+(stateMem.round*75); addScore(pts); tone("correct");
            if(stateMem.round===3) setTimeout(()=>levelComplete(4,pts),450);
            else {stateMem.round++;setTimeout(round,550);}
          } else {
            addScore(-25);tone("wrong");showToast("MEMORY CORRUPTED // -25");
            setTimeout(round,600);
          }
        }
      });
    }
    round();
    startTimer(75,()=>levelComplete(4,0));
  }

  // FINAL
  function renderFinal() {
    const alpha = String.fromCharCode(65 + Math.floor(Math.random()*6));
    const number = 3 + Math.floor(Math.random()*6);
    const code = `${alpha}${number}${String(state.correctAnswers % 10)}X`;
    state.final={code,attempts:0};
    shell("FINAL // CORE BREACH", "AI CORE SECURITY BREACH", "The last lock combines your run data with the Core's final clue.", `
      <div class="core-panel">
        <div class="stability"><div class="stability-row"><span>CORE STABILITY</span><strong id="stability-text">82%</strong></div><div class="stability-bar"><span id="stability"></span></div></div>
        <div class="final-clues">
          <div class="final-clue"><small>MEMORY KEY</small><strong>${alpha}</strong></div>
          <div class="final-clue"><small>CORE NUMBER</small><strong>${number}</strong></div>
          <div class="final-clue"><small>ACCURACY DIGIT</small><strong>${state.correctAnswers % 10}</strong></div>
        </div>
        <p style="color:var(--muted)">FINAL FORMAT: MEMORY KEY + CORE NUMBER + ACCURACY DIGIT + X</p>
        <div><input id="final-code" class="final-code" maxlength="5" placeholder="_____"><button id="breach" class="breach-btn">BREACH CORE</button></div>
        <p id="final-status" style="min-height:22px;color:var(--red)"></p>
      </div>
    `);
    let stability=82;
    const updateStability=()=>{$("#stability").style.width=stability+"%";$("#stability-text").textContent=stability+"%";};
    $("#breach").onclick=()=>{
      state.final.attempts++;
      const value=$("#final-code").value.trim().toUpperCase();
      if(value===state.final.code) {
        const pts=500+state.timeLeft*5;addScore(pts);state.correctAnswers++;state.totalQuestions++;tone("victory");
        setTimeout(()=>missionComplete(),500);
      } else {
        state.totalQuestions++;addScore(-50);stability=Math.max(0,stability-12);updateStability();tone("wrong");
        $("#final-status").textContent="ACCESS DENIED // CORE STABILITY COMPROMISED";
        if(stability<=0) setTimeout(()=>missionComplete(true),500);
      }
    };
    startTimer(30,()=>missionComplete(true));
  }

  async function missionComplete(failed=false) {
    clearTimer();
    state.completionTime=Math.max(1,Math.round((Date.now()-state.gameStart)/1000));
    state.accuracy=accuracy();
    state.score=Math.max(0,Math.round(state.score));
    $("#hud-progress-bar").style.width="100%";
    levelRoot.innerHTML=`
      <div class="result-card panel">
        <div class="success-icon">${failed?"!":"✓"}</div>
        <h2>${failed?"VAULT SEALED":"MISSION COMPLETE"}</h2>
        <div class="result-sub">${failed?"THE FIREWALL SURVIVED":"AI CORE UNLOCKED · ALL SECURITY LAYERS CLEARED"}</div>
        <div class="result-grid">
          <div class="result-stat"><small>PLAYER</small><strong>${escapeHtml(state.username)}</strong></div>
          <div class="result-stat"><small>FINAL SCORE</small><strong>${state.score}</strong></div>
          <div class="result-stat"><small>ACCURACY</small><strong>${state.accuracy}%</strong></div>
          <div class="result-stat"><small>TIME</small><strong>${formatTime(state.completionTime)}</strong></div>
        </div>
        <div class="result-actions">
          <button class="primary-btn" id="again" style="width:auto;padding:0 25px"><span>PLAY AGAIN</span><b>↻</b></button>
          <button class="text-btn" id="result-leader">LEADERBOARD</button>
          <button class="text-btn" id="main-menu">MAIN MENU</button>
        </div>
        <p id="submit-status" class="status-line"></p>
      </div>`;
    $("#again").onclick=()=>startGame(state.username);
    $("#result-leader").onclick=()=>showLeaderboard();
    $("#main-menu").onclick=()=>resetToMenu();
    await submitResult();
  }

  async function submitResult() {
    if(state.submitted) return;
    state.submitted=true;
    const status=$("#submit-status");
    try {
      const res=await fetch("/api/game-result",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        username:state.username,score:state.score,completion_time:state.completionTime,
        level_reached:5,accuracy:state.accuracy
      })});
      const data=await res.json();
      status.textContent=data.success?"RESULT UPLOADED TO GLOBAL VAULT":"LEADERBOARD OFFLINE · GAME RESULT NOT SAVED";
    } catch {
      status.textContent="LEADERBOARD OFFLINE · YOUR GAME IS STILL PLAYABLE";
    }
  }

  async function showLeaderboard() {
    clearTimer();
    openModal(`<h2>GLOBAL CYBER VAULT LEADERBOARD</h2><div class="empty">CONNECTING TO VAULT...</div>`);
    try {
      const res=await fetch("/api/leaderboard");
      const data=await res.json();
      if(!data.success) throw new Error();
      if(!data.players.length) {
        modalContent.innerHTML=`<h2>GLOBAL CYBER VAULT LEADERBOARD</h2><div class="empty">NO RUNS RECORDED YET.<br>BE THE FIRST OPERATIVE.</div><button class="primary-btn" id="back-lead"><span>BACK TO MENU</span><b>←</b></button>`;
      } else {
        modalContent.innerHTML=`<h2>GLOBAL CYBER VAULT LEADERBOARD</h2>
          <div class="table-wrap"><table><thead><tr><th>RANK</th><th>PLAYER</th><th>SCORE</th><th>TIME</th><th>LEVEL</th><th>ACCURACY</th></tr></thead>
          <tbody>${data.players.map((p,i)=>`<tr class="${i<3?"top ":""}${p.username===state.username?"current":""}">
          <td class="rank">#${i+1}</td><td>${escapeHtml(p.username)}</td><td>${p.score}</td><td>${formatTime(p.completion_time)}</td><td>${p.level_reached}</td><td>${Number(p.accuracy).toFixed(0)}%</td></tr>`).join("")}</tbody></table></div>
          <button class="primary-btn" id="back-lead" style="margin-top:18px"><span>BACK</span><b>←</b></button>`;
      }
      $("#back-lead").onclick=closeModal;
    } catch {
      modalContent.innerHTML=`<h2>LEADERBOARD OFFLINE</h2><p>Your game is still playable. Start a run now and try reconnecting after MySQL is online.</p><button class="primary-btn" id="back-lead"><span>BACK</span><b>←</b></button>`;
      $("#back-lead").onclick=closeModal;
    }
  }

  function resetToMenu() {
    clearTimer(); closeModal();
    hud.classList.add("hidden");
    $("#game-screen").classList.add("hidden");
    $("#start-screen").classList.remove("hidden");
    $("#start-status").textContent="";
  }

  function formatTime(seconds) {
    const m=Math.floor(seconds/60), s=seconds%60;
    return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
  }
})();

