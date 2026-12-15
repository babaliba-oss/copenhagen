// Hand the GPU only the instances in use. Flagged without a range, three uploads the whole pool: the parked cars' ten
// batches are sized for the city (0.84 MB each) and were sent whole every half second of driving, for a handful of cars.
// An empty range does the same (in WebGL2 a length of 0 means "to the end"), so an empty batch is not flagged at all:
// it draws nothing, and whoever fills it next flags it then.
export function flagRange(attribute,n){
 if(!attribute)return;attribute.clearUpdateRanges();
 if(n>0){attribute.addUpdateRange(0,n*attribute.itemSize);attribute.needsUpdate=true;}
}
// The first n instances of an InstancedMesh (its count by default); colors: also its instance colours.
export function flagInstances(mesh,n=mesh.count,colors=true){flagRange(mesh.instanceMatrix,n);if(colors)flagRange(mesh.instanceColor,n);}
