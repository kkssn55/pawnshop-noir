// A dedicated worker owns each HTTP fetch, so the page's Resource Timing
// list only contains its script. Account for the bytes actually delivered
// to the parser, even in local archives or browsers that omit wire sizes.
export function tally() {
  const models=[]
  return {
    add(slot,directory,data,timing) {
      if(!data?.byteLength)return
      models.push({slot,directory,bytes:data.byteLength,
        responseBytes:timing?.encodedBodySize??null,wireBytes:timing?.transferSize??null})
    },
    summary() {
      const sum=k=>models.length && models.every(m=>Number.isFinite(m[k]))
        ? models.reduce((a,m)=>a+m[k],0) : null
      return {count:models.length,bodyBytes:sum('bytes')||0,
        responseBytes:sum('responseBytes'),wireBytes:sum('wireBytes'),models:models.slice()}
    }
  }
}
export const traffic=new URLSearchParams(globalThis.location?.search).get('fps')==='1' ? tally() : null
