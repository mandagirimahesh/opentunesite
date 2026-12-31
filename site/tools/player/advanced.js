export function encode(data) {
  return new Promise((resolve,reject)=>{
    const worker = new Worker(new URL('./encode.js',import.meta.url),{type:'module'});
    const finish = (error,result) => {
      clearTimeout(timeout);
      worker.terminate();
      if (error) reject(Error(error));
      else resolve(new Blob([result]));
    };
    const timeout = setTimeout(()=>finish('Export timed out. Choose a shorter clip.'),120000);
    worker.onerror = ()=>finish('Encoder unavailable. Connect to the internet and retry.');
    worker.onmessage = e=>finish(e.data.error,e.data.result);
    worker.postMessage(data);
  });
}

// Compare positive energy changes at candidate beat intervals, using 10 ms bins.
export function estimateTempo(buffer) {
  const samples = buffer.getChannelData(0);
  const size = Math.round(buffer.sampleRate/100);
  const changes = [];
  let previous=0;
  for (let i=0;i+size<=samples.length && changes.length<9000;i+=size) {
    let energy=0;
    for (let j=i;j<i+size;j++) energy+=samples[j]*samples[j];
    changes.push(Math.max(0,energy-previous));
    previous=energy;
  }
  if (changes.length<400) return null;
  let best=0,lag=0;
  const sum = changes.reduce((s,x)=>s+x*x,0);
  for (let k=30;k<=100;k++) {
    let score=0;
    for (let i=k;i<changes.length;i++) score+=changes[i]*changes[i-k];
    if (score>best) { best=score; lag=k; }
  }
  return best>sum*.12 ? Math.round(6000/lag) : null;
}
