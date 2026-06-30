/* ===== Melody Mailbox ===== */

const $ = (s) => document.querySelector(s);

const state = {
  device: 'boombox',
  videoId: null,
  title: '',
  artist: '',
  playing: false,
};

/* ---------- Device CSS art templates ---------- */
const songName = (t, fallback) => esc(t || fallback);

const DEVICE_ART = {
  boombox: (title) => `
    <div class="dev boombox">
      <div class="bb-speaker"></div>
      <div class="bb-center">
        <div class="bb-screen">${songName(title,'♫ READY ♫')}</div>
        <div class="bb-deck"><span class="bb-reel"></span><span class="bb-reel"></span></div>
        <div class="bb-eq"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="bb-speaker"></div>
    </div>`,
  cassette: (title) => `
    <div class="dev cassette">
      <div class="label">${songName(title,'MIX TAPE')}</div>
      <div class="cs-window">
        <div class="cs-reel"><span></span></div>
        <div class="cs-tape"></div>
        <div class="cs-reel"><span></span></div>
      </div>
    </div>`,
  cd: (title) => `
    <div class="dev cdplayer">
      <div class="cd-title">${songName(title,'♫ NO DISC ♫')}</div>
      <div class="cd"></div>
      <div class="cd-btns"><i></i><i></i><i></i></div>
    </div>`,
  ipod: (title) => `
    <div class="dev ipod">
      <div class="screen">
        <div class="ip-title">${songName(title,'Now Playing')}</div>
        <div class="art"></div>
        <div class="bars"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="wheel">
        <span class="menu">MENU</span><span class="bk">◀◀</span>
        <span class="fw">▶▶</span><span class="pp">▶ ‖</span>
        <div class="hub"></div>
      </div>
    </div>`,
  turntable: (title) => `
    <div class="dev turntable">
      <div class="tt-platter">
        <div class="tt-vinyl"></div>
        <div class="tt-label"></div>
        <div class="tt-shine"></div>
      </div>
      <div class="tt-arm"></div>
      <div class="tt-knob"></div>
      <div class="tt-title">${songName(title,'♫ NO RECORD ♫')}</div>
    </div>`,
};

/* ---------- security helpers ---------- */
// Escape every HTML-significant char (incl. quotes/backtick) before any innerHTML use.
function esc(s){return String(s).replace(/[&<>"'`]/g,c=>(
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','`':'&#96;'}[c]));}

// A YouTube video id is exactly 11 url-safe chars — reject anything else
// so crafted input can't be fed to the player API or built into URLs.
const VIDEO_ID_RE=/^[A-Za-z0-9_-]{11}$/;
function isValidVideoId(id){return typeof id==='string' && VIDEO_ID_RE.test(id);}

// Only accept https image URLs (blocks javascript:, data:text/html, etc.)
function safeImg(u){return (typeof u==='string' && /^https:\/\//i.test(u)) ? u : null;}

// Clamp any user/URL-supplied text to a sane length
function clamp(s,n){return String(s==null?'':s).slice(0,n);}

function renderDevice(){
  $('#deviceDisplay').innerHTML = DEVICE_ART[state.device](state.title);
  document.querySelectorAll('.device-chip').forEach(c=>{
    c.classList.toggle('active', c.dataset.device===state.device);
  });
  document.body.classList.toggle('playing', state.playing);
  sizeDevice();
}

/* Scale the device so it fills ~50% of the screen (height-driven,
   but clamped so its width still fits the viewport). */
function sizeDevice(){
  const wrap=$('#deviceDisplay');
  const dev=wrap.querySelector('.dev');
  if(!dev)return;
  dev.style.transform='scale(1)';                 // measure natural size
  const nw=dev.offsetWidth, nh=dev.offsetHeight;
  if(!nw||!nh)return;
  const targetH=window.innerHeight*0.5;           // 50% of screen height
  const maxW=Math.min(window.innerWidth,1100)-32;  // keep within viewport width
  let scale=targetH/nh;
  if(nw*scale>maxW) scale=maxW/nw;                // width-limit on narrow screens
  scale=Math.max(scale,1);                         // never shrink below natural
  // the boombox handle is drawn above the box — reserve room so it doesn't
  // overlap the chips/notes above it
  const topGap=state.device==='boombox' ? 26*scale : 0;
  dev.style.transform=`scale(${scale})`;
  wrap.style.paddingTop=topGap+'px';
  wrap.style.minHeight=(nh*scale+24+topGap)+'px'; // reserve layout space
}

let resizeTimer;
window.addEventListener('resize',()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(sizeDevice,120);
});

/* ---------- YouTube IFrame player ---------- */
let player=null, playerReady=false, pendingId=null, progressTimer=null;

window.onYouTubeIframeAPIReady = function(){
  player = new YT.Player('ytHost',{
    height:'1',width:'1',
    playerVars:{playsinline:1,controls:0,disablekb:1},
    events:{
      onReady:()=>{ playerReady=true; player.setVolume(+$('#vol').value);
        if(pendingId){loadVideo(pendingId);pendingId=null;} },
      onStateChange:onPlayerState,
    },
  });
};

(function loadYT(){
  const t=document.createElement('script');
  t.src='https://www.youtube.com/iframe_api';
  document.head.appendChild(t);
})();

function onPlayerState(e){
  if(e.data===YT.PlayerState.PLAYING){ setPlaying(true); startProgress(); }
  else if(e.data===YT.PlayerState.PAUSED){ setPlaying(false); }
  else if(e.data===YT.PlayerState.ENDED){ setPlaying(false); $('#playBtn').textContent='▶'; }
}

function setPlaying(p){
  state.playing=p;
  $('#playBtn').textContent=p?'❚❚':'▶';
  document.body.classList.toggle('playing',p);
}

function loadVideo(id){
  if(!isValidVideoId(id)){ showToast('⚠️ Invalid video id'); return; }
  if(!playerReady){ pendingId=id; return; }
  player.loadVideoById(id);
  $('#playBtn').disabled=false;
  $('#seek').disabled=false;
  $('#shareBtn').disabled=false;
}

function startProgress(){
  clearInterval(progressTimer);
  progressTimer=setInterval(()=>{
    if(!player||!player.getDuration)return;
    const d=player.getDuration()||0, c=player.getCurrentTime()||0;
    if(d>0 && !seeking){ $('#seek').value=(c/d)*100; }
    $('#timeLabel').textContent=`${fmt(c)} / ${fmt(d)}`;
  },500);
}
function fmt(s){s=Math.floor(s||0);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}

/* ---------- Search (Piped API w/ fallbacks) ---------- */
const PIPED_INSTANCES=[
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.private.coffee',
  'https://pipedapi.leptons.xyz',
];

function parseYouTubeId(str){
  const m=str.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/);
  if(m)return m[1];
  if(/^[A-Za-z0-9_-]{11}$/.test(str.trim()))return str.trim();
  return null;
}

async function search(q){
  q=clamp(q,150).trim();                 // bound the input length
  if(!q)return;
  const results=$('#results');
  // direct link / id?
  const id=parseYouTubeId(q);
  if(id){
    pickSong(id, q.length>20?'Pasted YouTube link':q, '');
    results.innerHTML=`<div class="hint">▶ Loaded from link. Searching is also available!</div>`;
    return;
  }
  results.innerHTML=`<div class="spinner">searching the airwaves…</div>`;
  let data=null;
  for(const base of PIPED_INSTANCES){
    try{
      const r=await fetch(`${base}/search?q=${encodeURIComponent(q)}&filter=music_songs`,{signal:AbortSignal.timeout(6000)});
      if(!r.ok)continue;
      const j=await r.json();
      if(j&&j.items&&j.items.length){data=j.items;break;}
    }catch(_){/* try next */}
  }
  if(!data){
    // fallback to generic video filter on first instance
    for(const base of PIPED_INSTANCES){
      try{
        const r=await fetch(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`,{signal:AbortSignal.timeout(6000)});
        if(!r.ok)continue;
        const j=await r.json();
        if(j&&j.items&&j.items.length){data=j.items;break;}
      }catch(_){}
    }
  }
  if(!data){
    results.innerHTML=`<div class="hint">😖 Search is offline right now. Tip: paste a YouTube link or video ID instead!</div>`;
    return;
  }
  renderResults(data.slice(0,12));
}

function renderResults(items){
  const results=$('#results');
  results.textContent='';                       // safe clear
  items.forEach(it=>{
    // derive a strictly-validated 11-char id; skip anything malformed
    const id=parseYouTubeId(it.url||'') || (isValidVideoId(it.videoId)?it.videoId:null);
    if(!id)return;
    const title=clamp(it.title||'Untitled',200);
    const artist=clamp(it.uploaderName||'',120);
    const thumb=safeImg(it.thumbnail) || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
    const dur=it.duration>0?fmt(it.duration):'';

    // build with DOM APIs + textContent so nothing is parsed as HTML
    const row=document.createElement('div');
    row.className='result';
    const img=document.createElement('img');
    img.src=thumb; img.alt=''; img.loading='lazy'; img.referrerPolicy='no-referrer';
    const meta=document.createElement('div'); meta.className='r-meta';
    const t=document.createElement('div'); t.className='r-title'; t.textContent=title;
    const s=document.createElement('div'); s.className='r-sub';
    s.textContent=artist+(dur?(artist?' · ':'')+dur:'');
    meta.append(t,s); row.append(img,meta);
    row.addEventListener('click',()=>pickSong(id,title,artist));
    results.appendChild(row);
  });
}

/* ---------- pick + play ---------- */
function pickSong(id,title,artist){
  state.videoId=id; state.title=title; state.artist=artist;
  $('#npTitle').textContent=title;
  $('#npArtist').textContent=artist||'now playing on your '+state.device;
  renderDevice();
  loadVideo(id);
  $('#shareLink').value='';
  $('#copyBtn').disabled=true;
  showToast('▶ Loading your track…');
}

/* ---------- share link ---------- */
function buildShareLink(){
  const u=new URL(location.origin+location.pathname);
  u.searchParams.set('d',state.device);
  u.searchParams.set('v',state.videoId);
  if(state.title)u.searchParams.set('t',state.title);
  if(state.artist)u.searchParams.set('a',state.artist);
  const msg=$('#msgInput').value.trim();
  const from=$('#fromInput').value.trim();
  if(msg)u.searchParams.set('m',msg);
  if(from)u.searchParams.set('f',from);
  return u.toString();
}

function loadFromUrl(){
  const p=new URLSearchParams(location.search);
  // device: only accept a known key (never trust the raw value)
  const d=p.get('d');
  if(d && Object.prototype.hasOwnProperty.call(DEVICE_ART,d)) state.device=d;
  renderDevice();

  // video id: must match the strict 11-char format, else ignore entirely
  const v=p.get('v');
  if(isValidVideoId(v)){
    state.title=clamp(p.get('t')||'Shared song',200);
    state.artist=clamp(p.get('a')||'',120);
    $('#npTitle').textContent=state.title;
    $('#npArtist').textContent=state.artist||'shared with you ♡';
    state.videoId=v;
    renderDevice();                 // re-render so the device shows the title
    loadVideo(v);
    $('#shareBtn').disabled=false;

    // show the personal note, if any (textContent = never parsed as HTML)
    const msg=clamp(p.get('m'),20000), from=clamp(p.get('f'),40);
    if(msg||from){
      const note=$('#giftNote');
      $('#giftMsg').textContent=msg;
      $('#giftFrom').textContent=from?`♫ a song from ${from} ♫`:'♫ a song just for you ♫';
      note.hidden=false;
    }
    showToast('🎁 Someone shared a song with you!');
  }
}

/* ---------- toast ---------- */
let toastTimer;
function showToast(msg){
  const t=$('#toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2600);
}

/* ---------- events ---------- */
let seeking=false;

document.querySelectorAll('.device-chip').forEach(c=>{
  c.addEventListener('click',()=>{ state.device=c.dataset.device; renderDevice();
    updateShareIfOpen(); });
});

$('#searchForm').addEventListener('submit',e=>{
  e.preventDefault();
  const q=$('#searchInput').value.trim();
  if(q)search(q);
});

$('#playBtn').addEventListener('click',()=>{
  if(!player)return;
  if(state.playing)player.pauseVideo(); else player.playVideo();
});

const seek=$('#seek');
seek.addEventListener('input',()=>{seeking=true;});
seek.addEventListener('change',()=>{
  if(player&&player.getDuration){player.seekTo(player.getDuration()*(seek.value/100),true);}
  seeking=false;
});

$('#vol').addEventListener('input',e=>{ if(player&&playerReady)player.setVolume(+e.target.value); });

$('#shareBtn').addEventListener('click',()=>{
  if(!state.videoId){showToast('Pick a song first!');return;}
  const link=buildShareLink();
  $('#shareLink').value=link;
  $('#copyBtn').disabled=false;
  copyText(link);
});

$('#copyBtn').addEventListener('click',()=>copyText($('#shareLink').value));

// Reset: drop all share params and reload to a clean, fresh page (both views)
const resetPage=()=>{ location.href=location.pathname; };
$('#resetBtn').addEventListener('click',resetPage);
$('#resetBtnMain').addEventListener('click',resetPage);

const WORD_LIMIT=2000;
$('#msgInput').addEventListener('input',e=>{
  let words=e.target.value.trim().match(/\S+/g)||[];
  if(words.length>WORD_LIMIT){                 // enforce the word cap
    words=words.slice(0,WORD_LIMIT);
    e.target.value=words.join(' ');
  }
  $('#msgCount').textContent=`${words.length}/${WORD_LIMIT} words`;
  updateShareIfOpen();
});
$('#fromInput').addEventListener('input',updateShareIfOpen);

function copyText(t){
  if(!t)return;
  navigator.clipboard.writeText(t).then(
    ()=>showToast('🔗 Link copied! Send it to a friend ♡'),
    ()=>{ $('#shareLink').select(); showToast('Press ⌘/Ctrl+C to copy'); }
  );
}
function updateShareIfOpen(){
  if($('#shareLink').value&&state.videoId){ $('#shareLink').value=buildShareLink(); }
}

/* ---------- init ---------- */
renderDevice();
loadFromUrl();
