// Low pieces of the city model that lie on a car lane (the top of an abutment across a bridge's end, a ramp's wall):
// cities/<id>/model-sunk.json lists them tile by tile as runs of vertices [[first vertex, vertex count], ...]
// (scripts/lane-stubs.mjs finds them). A tile's runs are sunk under the ground when the tile is loaded, after its parts
// are set on the ground: neither drawn nor in the way, and the part they belong to keeps its houses.
export const SINK=6;
// file: model-sunk.json; tiles: the model index's tiles. Each tile with runs gets them as t.sunk. -> tiles marked
export function markSunk(tiles,file){let n=0;for(const t of tiles){const runs=file?.files?.[t.file];if(runs?.length){t.sunk=runs;t.sink=file.sink??SINK;n++;}else{delete t.sunk;delete t.sink;}}return n;}
// array: 5 floats a vertex (x, y, z, u, v)
export function sinkModelStubs(array,runs,sink=SINK){if(runs)for(const [v0,n] of runs)for(let v=v0;v<v0+n;v++)array[v*5+1]-=sink;return array;}
