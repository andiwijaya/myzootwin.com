/** Ride durations are whole simulation ticks, including the time to
 * board. Noise is a clearance in tiles beyond the actual footprint. */
function design(id:string,en:string,level:number,width:number,depth:number,price:number,
    seats:number,duration:number,fare:number,operating:number,noise:number,through=false){
    return {family:'facility' as const,id,en,level,width,depth,price,seats,duration,
        fare,operating,noise,through,service:operating*2+2};
}
export const rides={
    playground: design('Taman bermain','Playground',7,5,5,75,3,132,2,1,3),
    slide: design('Perosotan','Slide',7,4,5,58,2,94,2,1,3),
    swings: design('Ayunan','Swings',8,4,5,72,2,126,2,1,3),
    carousel: design('Komidi putar satwa','Wildlife carousel',10,6,6,157,4,162,4,2,5),
    miniTrain: design('Kereta mini','Mini railway',12,7,6,225,3,170,4,2,6),
    wheel: design('Bianglala','Ferris wheel',20,7,5,298,4,240,6,3,5),
    dodgems: design('Mobil senggol','Bumper cars',14,7,6,189,3,174,4,2,7),
    treehouse: design('Rumah pohon','Tree house',22,5,6,148,2,165,3,1,3),
    boats: design('Perahu laguna','Lagoon boats',15,7,6,195,3,188,4,2,4),
    splash: design('Taman percikan air','Splash pad',26,5,5,137,3,126,3,1,5),
    zipline: design('Flying fox','Zip line',26,4,9,284,2,125,6,3,5,true),
    trail: design('Jalur petualangan','Adventure trail',22,5,8,186,2,148,4,2,4,true),
    cableCar: design('Kereta gantung','Cable car',25,5,11,390,3,228,7,3,5,true),
    coaster: design('Roller coaster mini','Mini roller coaster',27,9,7,425,4,158,8,4,8),
    waterPark: design('Taman air','Water park',20,7,8,339,3,195,6,3,6)
};
export type RideKind=keyof typeof rides;
export const rideKinds=Object.keys(rides) as RideKind[];
export const isRide=(k:unknown):k is RideKind=>typeof k==='string'&&Object.hasOwn(rides,k);
export const SERVICE_INTERVAL=8,BOARDING_WINDOW=235,RETURN_TICKS=38;
export type RideTotals={kind:RideKind;starts:number;paid:number;repairs:number};
export interface Unit extends RideTotals {
    lot:number;left:number;returning:number;wear:number;fault:boolean;waiting:number;
}
export interface Fair {
    units:Unit[];
    history:RideTotals[];
}
export const expense=(u:RideTotals)=>rides[u.kind].operating*u.starts+rides[u.kind].service*u.repairs;
export const income=(u:RideTotals)=>rides[u.kind].fare*u.paid;
