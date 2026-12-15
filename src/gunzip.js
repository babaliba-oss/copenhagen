// The data files are gzip'd on disk and served as stored bytes (no Content-Encoding), so the page unzips them itself.
// DecompressionStream only came to iPhones with iOS 16.4 (2023): on an older one every load ended in a ReferenceError
// and the game never opened. Those get three's bundled inflate instead, fetched only there.
export async function gunzip(bytes){
 if(typeof DecompressionStream!=='undefined')return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const {gunzipSync}=await import('three/examples/jsm/libs/fflate.module.js'),out=gunzipSync(new Uint8Array(bytes));
 return out.byteOffset===0&&out.byteLength===out.buffer.byteLength?out.buffer:out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
}
