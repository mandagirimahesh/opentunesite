// PCM16 RIFF with optional LIST/INFO tags. Always write a new file.
export function wave(buffer, start, end, channels, title, artist, format = 'wav') {
  const rate = buffer.sampleRate;
  const from = Math.round(start * rate);
  const frames = Math.min(buffer.length, Math.round(end * rate)) - from;
  if (!Number.isFinite(frames) || from < 0 || frames < 1 || end > buffer.duration + .05)
    throw Error('Choose a valid range within the track.');
  const tags = [['INAM', title], ['IART', artist]].filter(([,v]) => v.trim())
    .map(([key,v]) => [key, new TextEncoder().encode(v.trim() + '\0')]);
  const info = tags.reduce((size,[,v]) => size + 8 + v.length + v.length % 2, 4);
  const bytes = frames * channels * 2;
  if (bytes > 180000000) throw Error('Choose a shorter clip.');
  const header = new Uint8Array(44 + (tags.length ? 8 + info : 0));
  const view = new DataView(header.buffer);
  let offset = 0;
  const text = s => { for (const c of s) header[offset++] = c.charCodeAt(0); };
  const int = n => { view.setUint32(offset,n,true); offset += 4; };
  const short = n => { view.setUint16(offset,n,true); offset += 2; };
  text('RIFF'); int(header.length + bytes - 8); text('WAVEfmt '); int(16);
  short(1); short(channels); int(rate); int(rate*channels*2); short(channels*2); short(16);
  if (tags.length) {
    text('LIST'); int(info); text('INFO');
    for (const [key,v] of tags) {
      text(key); int(v.length); header.set(v,offset); offset += v.length + v.length % 2;
    }
  }
  text('data'); int(bytes);
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const pcm = new DataView(new ArrayBuffer(bytes));
  const sample = x => Math.round(Math.min(1,Math.max(-1,x))*32767);
  for (let i=0; i<frames; i++) {
    const a = left[from+i], b = right[from+i];
    if (channels === 1) pcm.setInt16(i*2,sample((a+b)/2),true);
    else { pcm.setInt16(i*4,sample(a),true); pcm.setInt16(i*4+2,sample(b),true); }
  }
  if (format === 'wav') return new Blob([header,pcm],{type:'audio/wav'});
  // AIFF and AU both use signed big-endian PCM16.
  for (let i=0;i<bytes;i+=2) pcm.setInt16(i,pcm.getInt16(i,true));
  if (format === 'au') {
    const au = new Uint32Array([0x2e736e64,24,bytes,3,rate,channels]);
    const data = new DataView(new ArrayBuffer(24));
    au.forEach((n,i)=>data.setUint32(i*4,n));
    return new Blob([data,pcm],{type:'audio/basic'});
  }
  const aiff = new DataView(new ArrayBuffer(54));
  aiff.setUint32(0,0x464f524d); // FORM
  aiff.setUint32(4,bytes+46);
  aiff.setUint32(8,0x41494646); // AIFF
  aiff.setUint32(12,0x434f4d4d); // COMM
  aiff.setUint32(16,18);
  aiff.setUint16(20,channels);
  aiff.setUint32(22,frames);
  aiff.setUint16(26,16);
  // 80-bit extended sample rate with explicit leading bit.
  const exponent = Math.floor(Math.log2(rate));
  aiff.setUint16(28,16383+exponent);
  aiff.setUint32(30,rate*2**(31-exponent));
  aiff.setUint32(38,0x53534e44); // SSND
  aiff.setUint32(42,bytes+8);
  return new Blob([aiff,pcm],{type:'audio/aiff'});
}
