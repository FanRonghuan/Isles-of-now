export function createTimer(duration) {
 let state='idle', elapsed=0, since=0;
 function read(now) {
   let value=state==='running'?elapsed+Math.max(0,now-since):elapsed;
   if(value>=duration){value=elapsed=duration;state='done';}
   return {state,progress:value/duration,remaining:duration-value};
 }
 function toggle(now) {
   read(now);
   if(state==='running'){elapsed+=Math.max(0,now-since);state='paused';}
   else {if(state==='done')elapsed=0;since=now;state='running';}
 }
 function reset(){state='idle';elapsed=0;since=0;}
 return {read,toggle,reset};
}
