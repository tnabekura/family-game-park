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
