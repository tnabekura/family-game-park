import {hands,emojis,rpsResult,replay,step,moves,counts,randomHex,hashHand,cleanCode,freshRound,directions,arrows,freshHoi,hoiOutcome,advanceHoi} from './game.js?v=13';
const $=id=>document.getElementById(id), show=(id,v)=>$(id).hidden=!v, txt=(id,s)=>$(id).textContent=s;
const firebaseConfig = {
  apiKey: "AIzaSyA_KfVPZxfcNJYHyFs3hS8xay__MZvYrvE",
  authDomain: "family-game-park.firebaseapp.com",
  projectId: "family-game-park",
  storageBucket: "family-game-park.firebasestorage.app",
  messagingSenderId: "279846093328",
  appId: "1:279846093328:web:98b7f5237c8eddc6a98095"
};
let db,uid,api,ref=null,room=null,code='',unsub=null,busy=false,autoBusy=false,connected=false,guide=true,version=0,server=false;
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}},remove(k){try{localStorage.removeItem(k)}catch{}}};
const resumeKey='fgp-room-v1'; const slot=r=>r.host===uid?1:r.guest===uid?2:0;const secretKey=(r,c=code)=>`fgp-secret:${c}:${r.round}:${uid}`;const committedSecret=(r,c=code)=>store.get(secretKey(r,c)+':'+r['c'+slot(r)])||store.get(secretKey(r,c));
function err(e){const msg=e?.code==='permission-denied'?'参加できません。ルームコード・参加人数・Firebaseのルールを確認してください。':e?.code==='unavailable'?'通信できません。ネット接続を確認して再操作してください。':e?.message||String(e);txt('error',msg);show('error',true)}
function clearError(){show('error',false)}
function setLobby(){show('room',false);show('lobby',true);const c=store.get(resumeKey);show('resume',!!c);if(c)txt('resume',`前の対戦に戻る（${c}）`);for(const id of ['join','rpsCreate','othCreate','hoiCreate'])$(id).disabled=!connected||busy;$('resume').disabled=!connected||busy}
function detach(){version++;if(unsub)unsub();unsub=null;room=null;ref=null;code='';server=false;setLobby()}
async function action(fn){if(busy)return;busy=true;clearError();render();try{await fn()}catch(e){err(e)}finally{busy=false;render()}}
async function txOn(target,fn){return api.runTransaction(db,async t=>{const snap=await t.get(target);if(!snap.exists())throw Error('ルームが見つかりません。');const r=snap.data();const data=await fn(r);if(data)t.update(target,data)})}
function randomCode(){return String(1000+crypto.getRandomValues(new Uint32Array(1))[0]%9000)}
async function create(game){for(let j=0;j<12;j++){const c=randomCode(),target=api.doc(db,'rooms',c);const ok=await api.runTransaction(db,async t=>{const s=await t.get(target);if(s.exists())return false;t.set(target,{host:uid,guest:'',game,round:1,...freshRound(),...(game==='hoi'?freshHoi():{}),createdAt:api.serverTimestamp()});return true});if(ok){watch(c,target);return}}throw Error('コードの作成に失敗。もう一度お試しください。')}
async function join(raw){const c=cleanCode(raw);if(!/^(?:[0-9]{4}|[A-HJ-NP-Z2-9]{8})$/.test(c))throw Error('数字4桁のルームコードを入力してください。');const target=api.doc(db,'rooms',c);await txOn(target,r=>{if(slot(r))return null;if(r.guest)throw Error('ルームは満員です。');return {guest:uid}});watch(c,target)}
function watch(c,target){detach();code=c;ref=target;store.set(resumeKey,c);show('lobby',false);show('room',true);show('playArea',false);show('waiting',true);txt('waiting','ルームに接続中…');txt('gameTitle','対戦ルーム');txt('round','');txt('role','');txt('presence','');txt('roomCode',c);$('endRoom').disabled=true;const v=version;unsub=api.onSnapshot(target,{includeMetadataChanges:true},s=>{if(v!==version)return;server=!s.metadata.fromCache&&!s.metadata.hasPendingWrites;if(!s.exists()){if(!server){txt('waiting','接続を待っています…');return}store.remove(resumeKey);detach();err(Error('ルームが終了しました。'));return}room=s.data();render();if(server)void automatic()},e=>{if(v!==version)return;detach();err(e)})}
function baseRender(){if(!ref){setLobby();return false}show('room',true);show('lobby',false);if(!room)return false;const r=room,me=slot(r);if(!me){err(Error('このルームには参加できません。'));return false}txt('gameTitle',r.game==='rps'?'じゃんけん':r.game==='hoi'?'あっち向いてホイ！':'オセロ');txt('round',`第 ${r.game==='hoi'?r.hoiMatch:r.round} 戦`);txt('role',r.game==='oth'?(me===1?'あなたは黒（先手）':'あなたは白（後手）'):(me===1?'あなたはルーム作成者':'あなたは参加者'));txt('presence',server?'同期中 ✓':'接続確認中… 操作は一時停止');$('endRoom').disabled=!server||busy;show('waiting',!r.guest);if(!r.guest)txt('waiting','相手の参加を待っています…');show('playArea',!!r.guest);show('rps',r.game==='rps');show('othello',r.game==='oth');show('hoi',r.game==='hoi');return !!r.guest}
function render(){if(!baseRender())return;const r=room,me=slot(r),other=3-me,ownReady=r['ready'+me];let done=false;try{if(r.game==='hoi'){renderHoi(r,me);return}if(r.game==='rps'){const mine=r['c'+me],theirs=r['c'+other],reveal=r['h'+me],opReveal=r['h'+other];done=!!(reveal&&opReveal);const secret=committedSecret(r);const myVal=reveal||secret||'';txt('myHand',mine&&myVal?emojis[Number(myVal[0])]||'❔':'❔');txt('theirHand','❔');txt('myState',mine?'確定済み':'選択中');txt('theirState',theirs?'確定済み':'選択中');txt('rpsStatus',done?'勝敗を確認中…':mine?(theirs?'両者確定・結果を照合中…':'相手の選択を待っています…'):'あなたの手を選んでね');for(const b of $('hands').children)b.disabled=busy||!server||!!mine;if(done){const v=version;void verify(r,code).then(ok=>{if(v!==version||room!==r)return;if(!ok){txt('rpsStatus','手の照合に失敗しました。ルームを終了してください。');show('rematch',false);return}const a=Number(reveal[0]),b=Number(opReveal[0]),res=rpsResult(a,b);txt('theirHand',emojis[b]);txt('rpsStatus',res===0?'あいこ！':res===1?'あなたの勝ち！':'相手の勝ち！');txt('myState','公開済み');txt('theirState','公開済み')}).catch(err)}}else{const s=replay(r.moves);if(s.turn!==r.turn)throw Error('手番データが一致しません。ルームを終了してください。');const [b,w]=counts(s.board),p=me===1?1:-1,legal=moves(s.board,s.turn);done=s.turn===0;txt('blackName',me===1?'あなた・黒':'相手・黒');txt('whiteName',me===2?'あなた・白':'相手・白');txt('blackScore',b);txt('whiteScore',w);$('blackCard').classList.toggle('active',s.turn===1);$('whiteCard').classList.toggle('active',s.turn===-1);txt('othStatus',done?(b===w?'引き分け！':(b>w?1:-1)===p?'あなたの勝ち！':'相手の勝ち！'):(s.passed?(s.passed===1?'黒':'白')+'はパス。':'')+(s.turn===p?'あなたの番':'相手の番'));for(let i=0;i<64;i++){const cell=$('board').children[i],val=s.board[i];cell.disabled=busy||!server||s.turn!==p||!legal.includes(i);cell.classList.toggle('last',s.last===i);cell.replaceChildren();if(val||guide&&legal.includes(i)&&s.turn===p){const a=document.createElement('span');a.className=val?'disc '+(val===1?'black':'white'):'hint';cell.append(a)}cell.setAttribute('aria-label',`${String.fromCharCode(65+i%8)}${1+(i>>3)} ${val===1?'黒':val===-1?'白':legal.includes(i)?'置ける':'空き'}`)}}show('rematch',done);$('rematch').disabled=busy||!server||ownReady;txt('rematch',ownReady?'相手の再戦を待っています…':r['ready'+other]?'相手が再戦を希望しています！':'もう一戦！')}catch(e){err(e);for(const b of $('board').children)b.disabled=true;show('rematch',false)}}
async function verify(r,c){const [a,b]=await Promise.all([hashHand(c,r.round,r.host,r.h1),hashHand(c,r.round,r.guest,r.h2)]);const pattern=r.game==='hoi'&&r.hoiPhase==='dir'?/^[0-3]:[a-f0-9]{32}$/:/^[0-2]:[a-f0-9]{32}$/;return a===r.c1&&b===r.c2&&pattern.test(r.h1)&&pattern.test(r.h2)}
async function chooseHand(i){const target=ref,r=room,c=code,me=slot(r);if(!server||!me||!r.guest||r['c'+me])return;const max=r.game==='hoi'&&r.hoiPhase==='dir'?3:2;if(!Number.isInteger(i)||i<0||i>max)return;const key=secretKey(r,c);const secret=i+':'+randomHex(16);const commitment=await hashHand(c,r.round,uid,secret);if(!store.set(key+':'+commitment,secret))throw Error('ブラウザの保存機能を有効にしてください。');await txOn(target,x=>{if(x.round!==r.round||slot(x)!==me||!x.guest||x['c'+me])throw Error('手はすでに確定済みです。');return {['c'+me]:commitment}})}
async function playOth(i){const target=ref,r=room,me=slot(r);await txOn(target,x=>{if(x.round!==r.round||x.moves.length!==r.moves.length)throw Error('盤面が更新されました。もう一度選んでください。');const s=replay(x.moves);if(s.turn!==x.turn||s.turn!==(me===1?1:-1))throw Error('相手の番です。');const n=step(s,i);return {moves:[...x.moves,i],turn:n.turn}})}
async function requestAgain(){const target=ref,r=room,me=slot(r),c=code;if((r.game==='rps'||r.game==='hoi')&&!await verify(r,c))throw Error('手の照合に失敗しました。');await txOn(target,x=>{if(x.round!==r.round)return null;return {['ready'+me]:true}})}
async function automatic(){if(autoBusy||!server||!room||!room.guest||!ref)return;const r=room,me=slot(r),target=ref,c=code,v=version;if(!me)return;autoBusy=true;let changed=false;try{if((r.game==='rps'||r.game==='hoi')&&r.c1&&r.c2&&!r['h'+me]){const secret=committedSecret(r,c);if(!secret||await hashHand(c,r.round,uid,secret)!==r['c'+me])throw Error('確定した手を復元できません。同じブラウザで再接続するか、ルームを終了してください。');await txOn(target,x=>x.round===r.round&&x.c1&&x.c2&&!x['h'+me]?{['h'+me]:secret}:null);changed=true}else if(r.ready1&&r.ready2){if((r.game==='rps'||r.game==='hoi')&&!await verify(r,c))throw Error('手の照合に失敗しました。');await txOn(target,x=>x.round===r.round&&x.ready1&&x.ready2?(x.game==='hoi'?advanceHoi(x):{...freshRound(),round:x.round+1}):null);store.remove(secretKey(r,c)+':'+r['c'+me]);store.remove(secretKey(r,c));changed=true}}catch(e){if(v===version)err(e)}finally{autoBusy=false;if(changed&&room!==r&&server)void automatic();else if(v!==version&&server)void automatic()}}
function addHands(id,fn){hands.forEach((h,i)=>{const b=document.createElement('button'),s=document.createElement('span');s.textContent=emojis[i];b.append(s,document.createTextNode(h));b.onclick=()=>fn(i);$(id).append(b)})}
addHands('hands',i=>action(()=>chooseHand(i)));addHands('localHands',i=>{const j=crypto.getRandomValues(new Uint32Array(1))[0]%3,res=rpsResult(i,j);txt('localResult',`あなた ${emojis[i]} ／ CPU ${emojis[j]}　${res===0?'あいこ！':res===1?'あなたの勝ち！':'CPUの勝ち！'}`)});$('localRps').onclick=()=>show('localArea',$('localArea').hidden);
for(let i=0;i<64;i++){const b=document.createElement('button');b.className='cell'+((i+(i>>3))%2?' alt':'');b.onclick=()=>action(()=>playOth(i));$('board').append(b)}
$('hoiCreate').onclick=()=>action(()=>create('hoi'));$('rpsCreate').onclick=()=>action(()=>create('rps'));$('othCreate').onclick=()=>action(()=>create('oth'));$('join').onclick=()=>action(()=>join($('codeInput').value));$('codeInput').onkeydown=e=>{if(e.key==='Enter'&&!$('join').disabled)$('join').click()};$('resume').onclick=()=>action(()=>join(store.get(resumeKey)));$('back').onclick=()=>{if(!busy){clearError();detach()}};$('rematch').onclick=()=>action(requestAgain);$('guide').onclick=()=>{guide=!guide;txt('guide','ガイド '+(guide?'ON':'OFF'));render()};$('endRoom').onclick=()=>{if(ref&&confirm('ルームを終了しますか？相手も対戦を終了します。'))action(async()=>{const target=ref;await api.deleteDoc(target);store.remove(resumeKey);detach()})};
async function copy(s){try{await navigator.clipboard.writeText(s);return true}catch{prompt('コピーして相手に送ってください。',s);return false}}
$('copyCode').onclick=async()=>{if(await copy(code))txt('copyCode','コピーしました！');setTimeout(()=>txt('copyCode','コードをコピー'),1400)};$('share').onclick=async()=>{const u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('room',code);if(navigator.share){try{await navigator.share({title:'家族ゲーム広場',text:'対戦しよう！',url:u.href});return}catch(e){if(e.name==='AbortError')return}}await copy(u.href)};

function renderHoi(r,me){
  const other=3-me,isDir=r.hoiPhase==='dir',mine=r['c'+me],theirs=r['c'+other],rev=r['h'+me],op=r['h'+other];
  const symbols=isDir?arrows:emojis,role=p=>r.hoiAttack===p?'攻撃・指をさす':'防御・顔を向ける';
  const score=(winner=0)=>txt('hoiScore',`あなた ${r['hoiScore'+me]+(winner===me?1:0)} 勝　／　相手 ${r['hoiScore'+other]+(winner===other?1:0)} 勝`);
  score();txt('hoiMyRole',isDir?'あなた：'+role(me):'あなた');txt('hoiTheirRole',isDir?'相手：'+role(other):'相手');
  const own=rev||committedSecret(r)||'';
  txt('hoiMine',mine&&own?symbols[Number(own[0])]||'❔':'❔');txt('hoiOther','❔');
  txt('hoiMyState',mine?'確定済み':'選択中');txt('hoiTheirState',theirs?'確定済み':'選択中');
  show('hoiHands',!isDir);show('hoiDirs',isDir);show('rematch',false);
  for(const id of ['hoiHands','hoiDirs'])for(const b of $(id).children)b.disabled=busy||!server||!!mine;
  txt('hoiStatus',mine?(theirs?'両者確定・結果を照合中…':'相手の選択を待っています…'):(isDir?(r.hoiAttack===me?'指をさす方向を選んでね！':'顔を向ける方向を選んでね！'):'最初はグー！ じゃんけんポン！'));
  if(!rev||!op)return;
  const v=version,c=code;
  void verify(r,c).then(ok=>{
    if(v!==version||room!==r)return;
    if(!ok){txt('hoiStatus','選択の照合に失敗しました。ルームを終了してください。');return}
    const {attack,winner}=hoiOutcome(r);
    txt('hoiOther',symbols[Number(op[0])]);txt('hoiMyState','公開済み');txt('hoiTheirState','公開済み');score(winner);
    const message=isDir?(winner?(winner===me?'🎉 あなたの勝ち！':'相手の勝ち！'):'セーフ！ もう一度じゃんけん！'):(attack?(attack===me?'じゃんけん勝ち！ 次は指をさそう！':'じゃんけん負け！ 次は顔を向けよう！'):'あいこ！');
    txt('hoiStatus',message);show('rematch',true);$('rematch').disabled=busy||!server||r['ready'+me];
    txt('rematch',r['ready'+me]?'相手を待っています…':r['ready'+other]?'相手が準備できました！':isDir&&winner?'もう一戦！':!isDir&&attack?'あっち向いてホイ！':'もう一度じゃんけん！');
  }).catch(e=>{if(v===version&&room===r)err(e)});
}
function addDirs(id,fn){directions.forEach((d,i)=>{const b=document.createElement('button'),s=document.createElement('span');b.type='button';s.textContent=arrows[i];b.append(s,document.createTextNode(d));b.onclick=()=>fn(i);$(id).append(b)})}
addHands('hoiHands',i=>action(()=>chooseHand(i)));addDirs('hoiDirs',i=>action(()=>chooseHand(i)));
// CPU戦：通信やFirebaseの書き込みを使わない。
let localPhase='rps',localAttack=0,localScore=[0,0],localPending=false,localNext='rps';
function localHoiRender(){
  txt('localHoiScore',`あなた ${localScore[0]} 勝　／　CPU ${localScore[1]} 勝`);
  show('localHoiHands',localPhase==='rps');show('localHoiDirs',localPhase==='dir');show('localHoiNext',localPending);
  for(const id of ['localHoiHands','localHoiDirs'])for(const b of $(id).children)b.disabled=localPending;
  if(!localPending){txt('localHoiMine','❔');txt('localHoiOther','❔');txt('localHoiStatus',localPhase==='rps'?'最初はグー！ じゃんけんポン！':localAttack===1?'指をさす方向を選んでね！':'顔を向ける方向を選んでね！')}
}
function localHoiPlay(i){
  if(localPending)return;const dir=localPhase==='dir',symbols=dir?arrows:emojis,j=crypto.getRandomValues(new Uint32Array(1))[0]%(dir?4:3);let message;
  if(dir){const winner=i===j?localAttack:0;if(winner)localScore[winner-1]++;message=winner===1?'🎉 あなたの勝ち！':winner===2?'CPUの勝ち！':'セーフ！ もう一度じゃんけん！';localNext='rps';txt('localHoiNext',winner?'もう一戦！':'もう一度じゃんけん！')}
  else{const res=rpsResult(i,j);localAttack=res===1?1:res===-1?2:0;localNext=localAttack?'dir':'rps';message=res===1?'じゃんけん勝ち！ 次は指をさそう！':res===-1?'じゃんけん負け！ 次は顔を向けよう！':'あいこ！';txt('localHoiNext',localAttack?'あっち向いてホイ！':'もう一度じゃんけん！')}
  localPending=true;localHoiRender();txt('localHoiMine',symbols[i]);txt('localHoiOther',symbols[j]);txt('localHoiStatus',message);
}
addHands('localHoiHands',localHoiPlay);addDirs('localHoiDirs',localHoiPlay);
$('localHoiNext').onclick=()=>{localPhase=localNext;localPending=false;if(localPhase==='rps')localAttack=0;localHoiRender()};
$('localHoiReset').onclick=()=>{localPhase='rps';localAttack=0;localScore=[0,0];localPending=false;localHoiRender()};
$('localHoi').onclick=()=>show('localHoiArea',$('localHoiArea').hidden);localHoiRender();

const invite=cleanCode(new URLSearchParams(location.search).get('room')||'');if(invite)$('codeInput').value=invite;
setLobby();
async function init(){try{const [app,auth,fire]=await Promise.all([import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')]);const a=app.initializeApp(firebaseConfig),au=auth.getAuth(a);await au.authStateReady();if(!au.currentUser)await auth.signInAnonymously(au);uid=au.currentUser.uid;db=fire.getFirestore(a);api=fire;connected=true;txt('connection','オンライン対戦の準備完了');setLobby()}catch(e){txt('connection','オンライン未接続。通信なしのゲームは遊べます。');err(e)}}
void init();
