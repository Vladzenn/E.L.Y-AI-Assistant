export type SeenRow = {key:string; text:string}
export function additions(previous:string[], rows:SeenRow[]) {
  // Require an overlapping tail. Changing threads or loading a different page is not a new message.
  if (!previous.length || !rows.length) return []
  for (let n=Math.min(previous.length,rows.length); n>0; n--) {
    for (let i=rows.length-n; i>=0; i--) {
      if (previous.slice(-n).every((key,j)=>rows[i+j].key===key))
        return rows.slice(i+n).map(r=>r.text).filter(Boolean)
    }
  }
  return []
}
export function englishLook(look: Record<string,any>) {
  const copy={...look}
  if(copy.renderer==='Chibi'){copy.renderer='Vector';copy.bodyType='Chibi'}
  if(copy.engine==='Voicevox'||(copy.engine==='Kokoro' && /^j[fm]_/.test(copy.kokoro))) {
    copy.engine=copy.englishEngine==='Windows'?'Windows':'Kokoro'
    copy.kokoro=copy.englishVoice||'af_heart'
  }
  return copy
}