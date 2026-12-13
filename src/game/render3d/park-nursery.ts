import {sculpt} from './park-sculpt.ts';

/** Eight-cell conservation nursery with open sight lines and an inset
 * gate. Neutral fittings stay in the instanced batch as residents grow. */
export function nurseryModel(close=false){
    const {box,beam,oval,drum,leaf,finish}=sculpt();
    const timber='#89563b',rail='#c48a57',dark='#29564a',mint='#4c9975',cream='#ffebbf';
    box('#639853',0,.023,0,7.97,.09,7.97);
    box('#80b350',0,.073,0,7.76,.02,7.76);
    for(let k=0;k<27;k++){
        const angle=k*2.4,r=Math.sqrt(k/27)*3.54;
        drum(k%3?'#91b953':'#70a558',r*Math.cos(angle),.084+k*.00011,r*Math.sin(angle),.19+.044*(k%7),.004,undefined,7);
    }
    // Low meadow edges remain visible even in a close portrait.
    for(let k=0;k<96;k++){
        const a=2.4*k,r=k%4===0?.15+1.15*(k%17)/17:3.04+.42*(k%11)/11;
        const x=Math.cos(a)*r,z=Math.sin(a)*r;
        for(let i=0;i<3;i++){
            leaf(['#659c46','#8ab249','#b1c758'][i],x,.085,z,a+2.09*i,.08+.024*i,.03+.023*(k%4),.019);
        }
        if(k%5===1)oval(k%2?'#ffce5d':'#ffeaa8',x,.186,z,.044,.038,.05);
    }
    // Front paths end at the centred double gate. The rear carries
    // the deeper shade, with low railings toward the camera.
    for(const side of [-1,1]){
        for(let i=-4;i<=4;i++){
            const t=i*.94;
            if(close){
                if(i!==4){
                    box(rail,side*3.76,.136,t+.47,.067,.108,.96);
                    if(side===-1||i>0||i<-1)box(rail,t+.47,.136,side*3.76,.97,.108,.066);
                }
                continue;
            }
            drum(timber,side*3.76,.53,t,.088,1.05,.078,7);
            drum(rail,side*3.76,1.075,t,.104,.09,.088,7);
            if(Math.abs(i)!==4){
                const peak=side===1?.86:1.27;
                drum(timber,t,peak/2,side*3.76,.083,peak,.076,7);
                drum(rail,t,peak,side*3.76,.094,.092,.08,7);
            }
            if(i===4)continue;
            for(const y of [.34,.68]){
                box(rail,side*3.76,y,t+.47,.067,.108,.96);
                if(side===-1||i>0||i<-1)box(rail,t+.47,y,side*3.76,.97,.108,.066);
            }
        }
        // Shaded corners with a turned parasol and inlaid leaf beds.
        if(!close){
            const x=side*2.82,z=-2.88;
            drum(timber,x,1.1,z,.088,2.1,.073);
            drum(dark,x,2.02,z,1.015,.15,1.02,10);
            drum(mint,x,2.305,z,1.02,.43,.175,10);
            drum(cream,x,2.548,z,.177,.091,.1,10);
        }
        for(let n=0;n<5;n++){
            const u=side*(3.24+.21*Math.cos(2.4*n)),v=-2.8+n*1.29;
            oval(n%2?'#ffcd63':'#608949',u,.137,v,.257,.182,.293);
            for(let j=0;j<4;j++)leaf(j%2?'#267558':'#40974e',u,.1,v,j*1.57,.41,close?.16:.39+j*.073,.134);
            if(!close&&n%2){
                for(let j=0;j<5;j++){
                    const theta=1.257*j;
                    oval('#ff9460',u+.084*Math.cos(theta),.57,v+.084*Math.sin(theta),.073,.105,.073);
                }
                oval('#ffdd72',u,.628,v,.076,.106,.076);
            }
        }
        if(close)continue;
        // Inlaid egg-and-leaf emblem on the lintel.
        box(timber,side*.97,.875,3.76,.14,1.72,.16);
        for(const h of [.21,.77])box(dark,side*.47,h,3.76,.905,.12,.14);
        for(let i=0;i<4;i++)box(mint,side*(.16+.19*i),.495,3.76,.126,.49,.068);
        beam(cream,side*.91,1.1,3.76,side*.59,1.47,3.76,.059);
        leaf('#9fce5d',0,1.69,3.918,side===1?0:Math.PI,.49,.225,.06);
    }
    if(close)return finish();
    box(dark,0,1.57,3.75,2.38,.24,.344);
    box('#ca7a42',0,1.749,3.75,2.515,.126,.428);
    oval(cream,0,1.83,3.82,.193,.283,.165);
    return finish();
}
