/* teal digital rain, after the Awara visuals */
(function(){
  var c=document.getElementById('rain'),x=c.getContext('2d'),w,h,cols,drops,fs;
  var glyphs='0123456789ABCDEFΣΔΩΛΠΞ≠◊';
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size(){var r=Math.min(devicePixelRatio||1,2);w=innerWidth;h=innerHeight;c.width=w*r;c.height=h*r;x.setTransform(r,0,0,r,0,0);
    fs=w<700?13:16;cols=Math.ceil(w/(fs*1.15));drops=[];for(var i=0;i<cols;i++)drops.push({y:Math.random()*h/fs,s:.55+Math.random()*.9,a:.35+Math.random()*.6});
    x.fillStyle='#01060d';x.fillRect(0,0,w,h);}
  size();
  /* phones resize the window as the address bar slides away: don't restart the rain for that */
  addEventListener('resize',function(){if(innerWidth!==w||Math.abs(innerHeight-h)>150)size();});
  /* Calm drift: ROWS_PER_SECOND is the average fall speed, the same on every screen. Raise it for faster rain. */
  var ROWS_PER_SECOND=2.5,TICK=1000/15,last=0,fade=0;
  function draw(now){
    if(!reduce)requestAnimationFrame(draw);
    if(now-last<TICK)return;
    var dt=Math.min(now-last,200)/1000;last=now;
    /* the trails fade in step with the fall, so they keep the same length at any speed */
    fade+=dt*ROWS_PER_SECOND;if(fade>=.47){fade=0;x.fillStyle='rgba(1,6,13,.05)';x.fillRect(0,0,w,h);}
    x.font=fs+"px 'Share Tech Mono', monospace";
    for(var i=0;i<cols;i++){var d=drops[i],row=Math.floor(d.y),px=i*fs*1.15,py=row*fs;
      if(row!==d.row){d.row=row;
        x.fillStyle='rgba(185,245,255,'+d.a+')';x.shadowColor='#1FE4F2';x.shadowBlur=8;x.fillText(glyphs[(Math.random()*glyphs.length)|0],px,py);
        x.shadowBlur=0;x.fillStyle='rgba(0,142,155,'+(d.a*.7)+')';x.fillText(glyphs[(Math.random()*glyphs.length)|0],px,py-fs);}
      d.y+=d.s*ROWS_PER_SECOND*dt;if(py>h&&Math.random()>.95){d.y=0;d.s=.55+Math.random()*.9;}}
  }
  requestAnimationFrame(draw);
})();

/* Crew roster: reads ranks.json and crew.json (crew.json is rewritten automatically by the Mess Hall workflow) */
(function(){
  var box=document.getElementById('roster');if(!box||!window.fetch)return;
  function get(u){return fetch(u,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();});}
  Promise.all([get('ranks.json'),get('crew.json')]).then(function(d){
    var ranks=d[0].ranks,crew=(d[1].crew||[]).slice();
    /* appointed ranks (the Admiral) are given, not earned, and always head the roster */
    var given={};(d[0].appointed||[]).forEach(function(k){given[k.login]=k;if(!crew.some(function(m){return m.login===k.login;}))crew.push({login:k.login,posts:0});});
    if(!crew.length)return;
    function rankOf(n){var r=null;ranks.forEach(function(k){if(n>=k.posts)r=k;});return r;}
    crew.sort(function(a,b){return (given[b.login]?1:0)-(given[a.login]?1:0)||b.posts-a.posts||a.login.localeCompare(b.login);});
    var t=document.createElement('table'),hd=t.insertRow();
    ['Crew member','Rank','Posts'].forEach(function(h){var th=document.createElement('th');th.textContent=h;hd.appendChild(th);});
    crew.forEach(function(m){var k=given[m.login]||rankOf(m.posts);if(!k)return;var tr=t.insertRow();if(given[m.login])tr.className='admiral';
      var a=document.createElement('a');a.href='https://github.com/'+encodeURIComponent(m.login);a.textContent=m.login;a.rel='noopener';
      tr.insertCell().appendChild(a);
      var c=tr.insertCell(),i=document.createElement('img');i.src=k.badge;i.alt='';c.appendChild(i);c.appendChild(document.createTextNode(k.name));
      var n=tr.insertCell();n.className='n';n.textContent=m.posts;});
    box.textContent='';box.appendChild(t);
    if(d[1].updated){var u=document.createElement('p');u.className='updated';u.textContent='Updated '+new Date(d[1].updated).toLocaleDateString();box.appendChild(u);}
  }).catch(function(){});
})();

/* forum.json (written by the Mess Hall workflow) says which GitHub Discussions categories exist. */
var FORUM=window.fetch?fetch('forum.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).catch(function(){return null;}):Promise.resolve(null);

/* The Comms Deck: a live crew chat kept in one GitHub Discussion (giscus).
   It switches on by itself once a category called "Comms Deck" exists.
   The fixed term "Comms Deck" keeps every message attached even if the page moves.
   The screen reloads every 45 seconds to pick up new messages, but never while someone is typing in it
   or while the tab is hidden. */
FORUM.then(function(F){
  var REFRESH_SECONDS=45;
  var box=document.getElementById('forum');if(!box||!F||!F.repoId||!F.chat)return;
  var s=document.createElement('script');s.src='https://giscus.app/client.js';s.async=true;s.crossOrigin='anonymous';
  var a={'data-repo':F.repo,'data-repo-id':F.repoId,'data-category':F.chat.name,'data-category-id':F.chat.id,
    'data-mapping':'specific','data-term':'Comms Deck','data-strict':'1','data-reactions-enabled':'0','data-emit-metadata':'0',
    'data-input-position':'bottom','data-theme':'transparent_dark','data-lang':'en','data-loading':'lazy'};
  for(var k in a)s.setAttribute(k,a[k]);
  box.textContent='';box.className='forum live';box.appendChild(s);
  setInterval(function(){
    var f=box.querySelector('iframe.giscus-frame');if(!f||document.hidden)return;
    if(document.activeElement===f)return; /* someone is typing in the chat */
    f.src=f.src;
  },REFRESH_SECONDS*1000);
});

/* Forum lights: a forum's light turns from teal to purple once this visitor opens it (remembered in this browser only).
   A forum whose category does not exist yet is marked "opens soon" and cannot be opened. */
FORUM.then(function(F){
  var links=F&&F.topics||{};
  var KEY='messhall-seen-topics',seen={};
  try{seen=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(seen));}catch(e){}}
  document.querySelectorAll('.cat').forEach(function(li){
    var h=li.querySelector('h3');if(!h)return;
    var name=(h.firstChild&&h.firstChild.textContent||h.textContent).trim();
    var link=links[name.toLowerCase().replace(/[^a-z0-9]/g,'')];
    li.setAttribute('data-topic',name);
    if(!link){var t=document.createElement('span');t.className='tag soon';t.textContent='opens soon';h.appendChild(document.createTextNode(' '));h.appendChild(t);li.classList.add('waiting');return;}
    li.tabIndex=0;li.setAttribute('role','link');
    if(seen[name])li.classList.add('seen');
    function open(){seen[name]=1;save();li.classList.add('seen');location.href=link;}
    li.addEventListener('click',open);
    li.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
  });
});

/* click flash on topics, rank badges and buttons */
document.addEventListener('click',function(e){
  var el=e.target.closest&&e.target.closest('.cat:not(.waiting),.ranks li,.back,.credits a,.roster a');if(!el)return;
  el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');
  setTimeout(function(){el.classList.remove('flash');},700);
});
