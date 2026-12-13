export interface CameraFrame {
  width: number; height: number; halfWidth: number; halfHeight: number;
  rightX: number; rightZ: number; upX: number; upZ: number;
  originX: number; originZ: number; mapWidth: number; mapHeight: number;
  mapCenterX?:number;mapCenterZ?:number;upY?:number;panInset?:number;maxZoom?:number;
}
export type CameraCommand = 'zoom-in' | 'zoom-out' | 'reset' | 'rotate-left' | 'rotate-right' | 'pan-left' | 'pan-right' | 'pan-up' | 'pan-down' | 'drag-pan' | 'drag-rotate';
const clamp = (value:number, min:number, max:number) => Math.max(min,Math.min(max,value));

/** Ground-plane navigation only: no simulation, renderer loop, picking or placement. */
export function createCameraNavigation(onChange:()=>void = ()=>{}) {
  let frame:CameraFrame|undefined, zoom=1, x=0, z=0;
  const ceiling=()=>frame?.maxZoom??3;
  function limits() {
    if(!frame)return {minX:0,maxX:0,minZ:0,maxZ:0};
    const t=1-1/zoom, f=frame, inset=f.panInset??.6;
    // At overview no pan; zoom progressively exposes travel, always inside the map.
    return {minX:((f.mapCenterX??0)-f.mapWidth/2+inset-f.originX)*t,maxX:((f.mapCenterX??0)+f.mapWidth/2-inset-f.originX)*t,minZ:((f.mapCenterZ??0)-f.mapHeight/2+inset-f.originZ)*t,maxZ:((f.mapCenterZ??0)+f.mapHeight/2-inset-f.originZ)*t};
  }
  function commit() {const b=limits();x=clamp(x,b.minX,b.maxX);z=clamp(z,b.minZ,b.maxZ);onChange();}
  function ground(u:number,v:number) {
    const f=frame!;const determinant=f.rightX*f.upZ-f.rightZ*f.upX;
    return {x:(u*f.upZ-f.rightZ*v)/determinant,z:(f.rightX*v-u*f.upX)/determinant};
  }
  function zoomBy(factor:number, anchorX=0, anchorY=0) {
    if(!frame||!Number.isFinite(factor)||factor<=0||![anchorX,anchorY].every(Number.isFinite))return;
    const next=clamp(zoom*factor,1,ceiling()),delta=1/zoom-1/next;
    const p=ground(clamp(anchorX,-1,1)*frame.halfWidth*delta,clamp(anchorY,-1,1)*frame.halfHeight*delta);
    x+=p.x;z+=p.z;zoom=next;commit();
  }
  function panPixels(dx:number,dy:number){if(!frame||![dx,dy].every(Number.isFinite))return;const p=ground(-dx*2*frame.halfWidth/(zoom*frame.width),dy*2*frame.halfHeight/(zoom*frame.height));x+=p.x;z+=p.z;commit();}
  /** Apply the two-finger centroid and span together, clamping only the final view. */
  function panZoomPixels(dx:number,dy:number,factor:number,anchorX:number,anchorY:number){
    if(!frame||![dx,dy,factor,anchorX,anchorY].every(Number.isFinite)||factor<=0)return;
    const next=clamp(zoom*factor,1,ceiling()),delta=1/zoom-1/next;
    const p=ground(-dx*2*frame.halfWidth/(zoom*frame.width)+clamp(anchorX,-1,1)*frame.halfWidth*delta,dy*2*frame.halfHeight/(zoom*frame.height)+clamp(anchorY,-1,1)*frame.halfHeight*delta);
    x+=p.x;z+=p.z;zoom=next;commit();
  }
  return {
    configure(next:CameraFrame, preserveFocus=false) {
      if(!Object.values(next).every(Number.isFinite)||(next.maxZoom??3)<1||(next.maxZoom??3)>12||next.width<=0||next.height<=0||next.halfWidth<=0||next.halfHeight<=0||next.mapWidth<=0||next.mapHeight<=0||(next.panInset??.6)<0||(next.panInset??.6)>=Math.min(next.mapWidth,next.mapHeight)/2||(next.panInset===undefined&&(next.mapWidth<=2||next.mapHeight<=2||Math.abs(next.originX-(next.mapCenterX??0))>next.mapWidth/2-.6||Math.abs(next.originZ-(next.mapCenterZ??0))>next.mapHeight/2-.6))||Math.abs(next.rightX*next.upZ-next.rightZ*next.upX)<.01)throw new RangeError('Invalid camera frame');
      const previous=frame?{x:frame.originX+x,z:frame.originZ+z}:undefined;
      frame={...next};zoom=Math.min(zoom,ceiling());if(preserveFocus&&previous&&zoom>1){x=previous.x-frame.originX;z=previous.z-frame.originZ;}commit();
    },
    panPixels,
    panZoomPixels,
    focus(point:{x:number;z:number}){if(!frame||![point.x,point.z].every(Number.isFinite))return;zoom=ceiling()*5/6;x=point.x-frame.originX;z=point.z-frame.originZ;commit();},
    /** Fit a whole habitat with padding using the existing bounded pan policy. Existing close-up focus is unchanged. */
    focusArea(area:{x:number;z:number;width:number;depth:number}){
      if(!frame||!Object.values(area).every(Number.isFinite)||area.width<=0||area.depth<=0)return;
      const f=frame,center={x:area.x+area.width/2,z:area.z+area.depth/2};
      for(let step=Math.floor((ceiling()-1)*40);step>=0;step--){zoom=1+step/40;const b=limits();x=clamp(center.x-f.originX,b.minX,b.maxX);z=clamp(center.z-f.originZ,b.minZ,b.maxZ);const fits=[area.x-1,area.x+area.width+1].every(px=>[area.z-1,area.z+area.depth+1].every(pz=>{const dx=px-f.originX-x,dz=pz-f.originZ-z;return Math.abs(dx*f.rightX+dz*f.rightZ)<=f.halfWidth/zoom*.94&&[0,3.4].every(y=>Math.abs(dx*f.upX+dz*f.upZ+y*(f.upY??0))<=f.halfHeight/zoom*.94);}));if(fits||step===0)break;}
      commit();
    },
    zoomBy,
    restore(view:{zoom:number;focusX:number;focusZ:number}) {if(!frame||!Object.values(view).every(Number.isFinite))return;zoom=clamp(view.zoom,1,ceiling());x=view.focusX-frame.originX;z=view.focusZ-frame.originZ;commit();},
    command(command:CameraCommand) {if(command.startsWith('pan-'))panPixels(command==='pan-left'?40:command==='pan-right'?-40:0,command==='pan-up'?40:command==='pan-down'?-40:0);else if(command==='reset'){zoom=1;x=z=0;commit();}else if(command==='zoom-in'||command==='zoom-out')zoomBy(command==='zoom-in'?1.25:.8);},
    inspect:()=>({zoom,x,z,focusX:(frame?.originX??0)+x,focusZ:(frame?.originZ??0)+z,...limits()}),
  };
}
