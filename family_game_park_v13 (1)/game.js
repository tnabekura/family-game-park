export const hands=['グー','チョキ','パー'], emojis=['✊','✌️','✋'];
export function rpsResult(a,b){return a===b?0:(a+1)%3===b?1:-1}
export function initial(){const board=Array(64).fill(0);board[27]=board[36]=-1;board[28]=board[35]=1;return {board,turn:1,last:-1,passed:0}}
const dirs=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
export function flips(a,i,p){if(!Number.isInteger(i)||i<0||i>=64||a[i]!==0||!p)return [];const r=i>>3,c=i%8,out=[];for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc,path=[];while(rr>=0&&rr<8&&cc>=0&&cc<8&&a[rr*8+cc]===-p){path.push(rr*8+cc);rr+=dr;cc+=dc}if(path.length&&rr>=0&&rr<8&&cc>=0&&cc<8&&a[rr*8+cc]===p)out.push(...path)}return out}
export function moves(a,p){return Array.from({length:64},(_,i)=>i).filter(i=>flips(a,i,p).length)}
export function step(s,i){const p=s.turn,f=flips(s.board,i,p);if(!f.length)throw Error('無効な手です');const board=s.board.slice();board[i]=p;for(const j of f)board[j]=p;let turn=-p,passed=0;if(!moves(board,turn).length){if(moves(board,p).length){passed=turn;turn=p}else turn=0}return {board,turn,last:i,passed}}
export function replay(log){if(!Array.isArray(log)||log.length>60)throw Error('対局データが不正です');return log.reduce(step,initial())}
export function counts(a){return [a.filter(x=>x===1).length,a.filter(x=>x===-1).length]}
export function randomHex(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('')}
export async function hashHand(code,round,uid,reveal){const bytes=new TextEncoder().encode(`${code}|${round}|${uid}|${reveal}`);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')}
export const cleanCode=s=>String(s).toUpperCase().replace(/[\s-]/g,'');
export const freshRound=()=>({moves:[],turn:1,c1:'',c2:'',h1:'',h2:'',ready1:false,ready2:false});

// あっち向いてホイ：各フェーズで別々に手を確定・照合する。
export const directions=['上','下','左','右'], arrows=['⬆️','⬇️','⬅️','➡️'];
export const freshHoi=()=>({hoiPhase:'rps',hoiAttack:0,hoiMatch:1,hoiScore1:0,hoiScore2:0});
export function hoiOutcome(r){
  if(!r.h1||!r.h2)throw Error('まだ選択が完了していません。');
  const a=Number(r.h1[0]),b=Number(r.h2[0]);
  if(r.hoiPhase==='rps'){
    const res=rpsResult(a,b);return {attack:res===1?1:res===-1?2:0,winner:0};
  }
  if(r.hoiPhase!=='dir'||![1,2].includes(r.hoiAttack))throw Error('ゲームの状態が不正です。');
  return {attack:r.hoiAttack,winner:a===b?r.hoiAttack:0};
}
export function advanceHoi(r){
  const {attack,winner}=hoiOutcome(r);
  const dir=r.hoiPhase==='rps'&&attack!==0;
  return {...freshRound(),round:r.round+1,hoiPhase:dir?'dir':'rps',hoiAttack:dir?attack:0,
    hoiMatch:r.hoiMatch+(winner?1:0),hoiScore1:r.hoiScore1+(winner===1?1:0),hoiScore2:r.hoiScore2+(winner===2?1:0)};
}
