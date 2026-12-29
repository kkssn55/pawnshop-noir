// A slow graphics driver can hold the media event loop well past an MP3
// fragment's optional end. On that path decode just the current recording,
// then expose only the audible phrase. Preserve its absolute time axis so
// seeking, Safari's media clock and the supplied cue sheet still agree.
export function phraseWave(buffer, from, to) {
  const channels=buffer.numberOfChannels, rate=buffer.sampleRate
  const start=Math.max(0,Math.round(from*rate))
  const end=Math.min(buffer.length,Math.round(to*rate))
  if(start>=end || ![1,2].includes(channels)) throw RangeError('Invalid speech span')
  const stride=channels*2
  const wave=new ArrayBuffer(44+end*stride), view=new DataView(wave)
  const text=(index,s)=>{for(let i=0;i<s.length;i++)view.setUint8(index+i,s.charCodeAt(i))}
  text(0,'RIFF')
  view.setUint32(4,wave.byteLength-8,true)
  text(8,'WAVEfmt ')
  view.setUint32(16,16,true)
  view.setUint16(20,1,true)
  view.setUint16(22,channels,true)
  view.setUint32(24,rate,true)
  view.setUint32(28,rate*stride,true)
  view.setUint16(32,stride,true)
  view.setUint16(34,16,true)
  text(36,'data')
  view.setUint32(40,end*stride,true)
  for(let c=0;c<channels;c++) {
    const samples=buffer.getChannelData(c)
    for(let i=start,at=44+start*stride+c*2;i<end;i++,at+=stride) {
      const sample=Math.max(-1,Math.min(1,samples[i]))
      view.setInt16(at,Math.round(sample*(sample<0?32768:32767)),true)
    }
  }
  return new Blob([wave],{type:'audio/wav'})
}

// file: has no fetch permission. Never seek back into a word the media
// element has already played, even if it missed more than one stop.
export function continuation(parts,previous,played) {
  let i=previous+1
  while(i<parts.length && played>=parts[i].end)i++
  return i<parts.length ? {i,from:Math.max(parts[i].from,played)} : null
}
