// Run one job per worker so termination releases the WebAssembly heap.
import createCore from './encoder/ffmpeg-core.js';
self.onmessage = async ({data}) => {
  try {
    const ff = await createCore({mainScriptUrlOrBlob:'#'+btoa(JSON.stringify({
      wasmURL:new URL('./encoder/ffmpeg-core.wasm',location.href).href
    }))});
    const {files,format,cover,title,artist,hz,channels,speed,pitch,boost,trim,copy} = data;
    const args = ['-v','error','-protocol_whitelist','file'];
    const parts = [];
    for (const [i,file] of files.entries()) {
      ff.FS.writeFile('in'+i,new Uint8Array(await file.arrayBuffer()));
      if (!copy && !data.merge) args.push('-ss',String(data.start),'-t',String(data.end-data.start));
      args.push('-i','in'+i);
      parts.push('['+i+':a:0]aresample='+hz+',aformat=channel_layouts='+(channels===1?'mono':'stereo')+',asetpts=PTS-STARTPTS[a'+i+']');
    }
    const picture = cover && format==='mp3';
    if (picture) {
      ff.FS.writeFile('art',new Uint8Array(await cover.arrayBuffer()));
      args.push('-i','art');
    }
    if (copy) args.push('-map','0:a:0','-c:a','copy');
    else {
      const ratio = 2**(pitch/12);
      const chain = [files.map((_,i)=>'[a'+i+']').join('')+'concat=n='+files.length+':v=0:a=1'];
      if (trim) chain.push('silenceremove=start_periods=1:start_duration=0.03:start_threshold=-45dB',
        'areverse','silenceremove=start_periods=1:start_duration=0.03:start_threshold=-45dB','areverse');
      if (ratio!==1) chain.push('asetrate='+Math.round(hz*ratio),'aresample='+hz);
      const tempo = Math.sqrt(speed/ratio);
      if (tempo!==1) chain.push('atempo='+tempo,'atempo='+tempo);
      if (boost) chain.push('volume='+boost+'dB','alimiter=limit=0.95:level=false');
      args.push('-filter_complex',parts.join(';')+';'+chain.join(',')+'[out]','-map','[out]',
        '-c:a',({mp3:'libmp3lame',flac:'flac',aac:'aac',ogg:'libvorbis',wav:'pcm_s16le'})[format]);
    }
    if (picture) args.push('-map',files.length+':v:0','-c:v','copy','-disposition:v:0','attached_pic');
    if (format==='mp3') args.push('-id3v2_version','3');
    args.push('-metadata','title='+title,'-metadata','artist='+artist,'out.'+format);
    if (ff.exec(...args)!==0) throw Error('Cannot export these files. Check the source format and selection.');
    const result = ff.FS.readFile('out.'+format);
    if (result.length < 64) throw Error('No audio left after editing.');
    postMessage({result},[result.buffer]);
  } catch(e) { postMessage({error:e.message}); }
};
