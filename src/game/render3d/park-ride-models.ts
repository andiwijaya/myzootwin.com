import {type RideKind,rides} from '../park/rides.ts';
import {circle,ovalTrack,playRoute,raft,seatAt,swingTop,wheelCentre} from '../park/ride-motion.ts';
import {sculpt} from './park-sculpt.ts';

type Studio=ReturnType<typeof sculpt>;
const teak='#875331',bark='#62402f',reed='#d49455',leaf='#328052',grass='#79af50';
const tile='#f0ca8f',cream='#fff0bb',ink='#244754',pine='#206c69',foam='#eefffc',pool='#35b6cb';
const melon='#ef7650',sun='#f9bf33',red='#c44238',blue='#2c87bc',navy='#30517b',jade='#16948d';
const tones=[red,sun,jade,blue,melon,leaf];
function garden(b:Studio,x:number,z:number,h:number){
    b.drum(teak,x,h*.5,z,.108,h,.065);
    for(let j=0;j<6;j++){
        const angle=j*circle/6;
        b.leaf(j%2?grass:leaf,x,h,z,angle,.52,.12,.147);
        if(j%2)b.oval('#ff9530',x+.127*Math.cos(angle),h-.053,z+.127*Math.sin(angle),.077,.12,.077);
    }
}
function flowerbed(b:Studio,x:number,z:number,scale=1){
    b.oval('#526638',x,.191,z,scale*.608,.055,scale*.372);
    for(const side of [-1,0,1]){
        const p=x+side*.254*scale,h=(side ? .308:.401)*scale;
        b.oval(side<0?grass:leaf,p,.171+h*.5,z,.231*scale,h*.528,.21*scale);
        b.oval(side===1?melon:sun,p+.062*scale,.141+h,z+.094*scale,.119*scale,.106*scale,.124*scale);
    }
}
function flag(b:Studio,x:number,y:number,z:number,c:string){
    b.drum(cream,x,y+.43,z,.039,.86);
    b.oval(sun,x,y+.911,z,.083,.085,.083);
    b.box(c,x+.206,y+.73,z,.412,.232,.046);
    b.box(cream,x+.154,y+.73,z,.062,.241,.059);
}
function island(b:Studio,k:RideKind){
    const {box,drum,beam,oval}=b,{width:w,depth:d,through}=rides[k];
    const water=k==='waterPark'||k==='boats'||k==='splash';
    const dark=k==='dodgems';
    const floor=water?'#45aec0':dark?'#60736e':k==='treehouse'||k==='trail'||k==='miniTrain'||k==='coaster'||through?'#82af60':'#e9bf7b';
    box(teak,0,.074,0,w-.044,.112,d-.044);
    box(floor,0,.127,0,w-.127,.06,d-.127);
    if(water){
        for(let i=0;i<21;i++){
            const x=(.5-(i*7%23)/23)*(w-.842),z=(.5-(i*5%23)/23)*(d-.681);
            box(i%4?'#86e1db':foam,x,.161,z,.153+.18*Math.sin(i)**2,.009,.051,.081);
        }
    }
    const z=d/2-.193;
    for(const side of [-1,1]){
        const x=side*(w/2-.257);
        box(cream,x,.169,0,.197,.107,d-.42);
        for(let i=0;i<4;i++){
            const u=(i/3-.5)*(d-.96);
            drum(pine,x,.398,u,.052,.588);
            oval(i%2?sun:melon,x,.698,u,.074,.089,.074);
        }
        beam(teak,x,.521,-z+.24,x,.521,z-.24,.032);
        const corner=side*(w/2-.376);
        box(tile,corner,.175,z,.514,.144,.40);
        if(!through&&side<0)box(cream,0,.16,-z,w-.464,.094,.173);
        if(side<0){
            drum(pine,corner,.878,z,.071,1.35);
            box(cream,corner,1.465,z,.43,.415,.144);
            oval(tones[(rides[k].level+2)%tones.length],corner,1.49,z+.094,.159,.152,.055);
            box(ink,corner,1.691,z,.48,.06,.206);
        }else{
            drum(red,corner,.485,z,.15,.57);
            drum(cream,corner,.557,z,.161,.097);
        }
    }
    // The waiting lane and the second landing strip lie inside the venue.
    for(const end of through?[-1,1]:[1]){
        box(reed,0,.164,z*end,w-1.184,.067,.371);
        for(let j=0;j<rides[k].seats;j++)
            drum(cream,(j-(rides[k].seats-1)*.5)*.626,.202,(d/2-.329)*end,.115,.015);
    }
}
function family(k:RideKind,b:Studio){
    const {drum,beam,box,oval}=b;
    if(k==='playground'){
        // A circuit of stepping pads around a jungle lookout.
        for(let i=0;i<18;i++){
            const a=i*circle/18;
            const x=1.25*Math.sin(a),z=1.25*Math.cos(a)-.22;
            drum(teak,x,.205,z,.223,.122,.219);
            drum(i%2?sun:melon,x,.282,z,.225,.055);
        }
        for(const x of [-.42,.42])for(const z of [-.63,.19])drum(teak,x,.982,z,.083,1.729);
        for(let j=0;j<5;j++)box(reed,-.42,.293+j*.229,-.22,.09,.074,.877);
        box(jade,0,1.175,-.22,1.12,.15,1.125);
        drum(red,0,2.062,-.22,.793,.585,.133,8);
        drum(sun,0,1.766,-.22,.806,.086,.806,8);
        flag(b,0,2.312,-.22,melon);
        for(const sign of [-1,1])garden(b,1.78*sign,-1.68,1.54);
    }else if(k==='swings'){
        for(const x of [-1.536,1.536]){
            for(const z of [-1.53,1.144]){
                beam(teak,x,.167,z,x,swingTop+.11,-.197,.094,.075);
                drum(cream,x,.226,z,.144,.194);
            }
            box(melon,x,1.018,-.197,.104,.132,1.881);
        }
        beam(jade,-1.819,swingTop,-.197,1.819,swingTop,-.197,.106);
        for(let i=-2;i<=2;i++)oval(sun,i*.766,swingTop,-.197,.137,.14,.14);
    }else if(k==='carousel'){
        for(const [i,r] of [2.317,2.258,2.163].entries())drum([pine,sun,teak][i],0,.246+.088*i,-.21,r,.11,r,28);
        drum(jade,0,1.449,-.21,.511,2.064,.382,12);
        for(let i=0;i<3;i++)drum(sun,0,.611+.746*i,-.21,.546-.047*i,.096);
        // Gores of the striped canopy meet at a raised golden finial.
        for(let j=0;j<24;j++){
            const a=circle*j/24,q=a+circle/24;
            const p=(u:number):[number,number,number]=>[2.512*Math.cos(u),2.511,-.21+2.512*Math.sin(u)];
            beam(j%2?red:cream,...p(a),...p(q),.132);
            beam(j%2?red:cream,0,3.521,-.21,2.36*Math.cos(a),2.556,-.21+2.36*Math.sin(a),.026,.346);
            oval(sun,2.516*Math.cos(a),2.379,-.21+2.516*Math.sin(a),.116,.156,.116);
        }
        drum(sun,0,3.489,-.21,.339,.28,.088);
        flag(b,0,3.487,-.21,jade);
    }
}
function timberRoutes(b:Studio,k:'slide'|'trail'|'treehouse'){
    const {box,beam,drum,oval}=b;
    for(let i=0;i<2;i++){
        const dots=playRoute(k,i);
        const last=k==='slide'?4:k==='treehouse'?3:dots.length-1;
        for(let j=1;j<=last;j++){
            const [x,y,z]=dots[j-1],p=dots[j];
            const slope=k==='trail'&&j>=3&&j<=6;
            beam(bark,x,y-.634,z,p[0],p[1]-.634,p[2],.076);
            for(let n=0;n<4;n++){
                const f=n/4,u=y+(p[1]-y)*f,v=z+(p[2]-z)*f;
                box(slope?reed:j%2?'#c9884d':'#db9f5b',x,u-.566,v,k==='slide' ? .58:.873,.078,.234);
            }
            for(const side of [-1,1]){
                const dx=side*(k==='slide' ? .279:.415);
                beam(slope?tile:teak,x+dx,y+.003,z,p[0]+dx,p[1]+.003,p[2],.034);
                beam(slope?tile:teak,x+dx,y-.582,z,x+dx,y+.05,z,.031);
            }
        }
        if(k==='slide'){
            for(let j=6;j<dots.length;j++){
                const [x,y,z]=dots[j-1],p=dots[j];
                for(let n=-3;n<=3;n++)beam(Math.abs(n)===3?sun:i?red:jade,
                    x+n*.109,y-(Math.abs(n)===3 ? .073:.155),z,x+n*.109,p[1]-(Math.abs(n)===3 ? .073:.155),p[2],.079);
            }
        }
        if(k==='trail'){
            for(const z of [-1.602,1.602]){
                const x=dots[0][0];
                for(const side of [-1,1]){
                    drum(teak,x+side*.427,1.118,z,.083,1.986,.064);
                    oval(sun,x+side*.427,2.143,z,.108,.105,.105);
                }
            }
        }
    }
    if(k==='trail'){
        for(let i=-3;i<=3;i++)oval(i%2?leaf:grass,0,.31,.982*i,.47,.269,.62);
        return;
    }
    if(k==='treehouse'){
        for(const side of [-1,1])flowerbed(b,side*1.703,.048,.69);
        for(const z of [.099,1.152,1.883])flowerbed(b,0,z,.82);
    }
    const slide=k==='slide',y=slide?1.626:1.856;
    const z=slide?-1.377:-1.467;
    for(const sign of [-1,1]){
        drum(teak,sign*1.411,y/2,z,.137,y);
        beam(teak,0,.167,z,sign*1.411,y,z,.08);
    }
    box(reed,0,y,z,3.588,.132,slide?1.015:1.984);
    if(slide){
        for(const x of [-1.609,1.609])drum(pine,x,2.194,z-.323,.069,1.17);
        box(blue,0,2.819,z-.323,3.474,.143,.571);
        for(let i=-3;i<=3;i++)oval(i%2?cream:melon,i*.46,2.736,z-.044,.235,.132,.138);
        flag(b,-.24,2.904,z,red);
    }else{
        drum(teak,0,1.927,z,.437,3.812,.26,8);
        for(const side of [-1,1]){
            beam(teak,0,2.779,z,side*1.131,3.505,z-.353,.197,.089);
            oval(leaf,side,3.756,z,.997,.685,.885);
            oval(grass,side*.728,4.191,z+.082,.943,.614,.768);
        }
        for(let i=-3;i<=3;i++){
            box(bark,i*.543,y+.301,z-.922,.068,.595,.065);
            box(i%2?jade:cream,i*.543,y+.567,z-.922,.541,.078,.084);
        }
        flag(b,0,4.364,z,red);
    }
}
function railway(b:Studio,k:'miniTrain'|'coaster'|'boats'){
    const {beam,drum,oval}=b;
    for(let j=0;j<48;j++){
        const p=ovalTrack(k,circle*j/48),q=ovalTrack(k,circle*(j+1)/48);
        const h=k==='coaster' ? .361:.339;
        if(k==='boats'){
            if(j%4===1)oval(cream,p.x,.177,p.z,.083,.034,.179,p.angle);
            continue;
        }
        for(const side of [-1,1]){
            const dx=side*.231;
            const x=p.x+dx*Math.cos(p.angle),z=p.z-dx*Math.sin(p.angle);
            const u=q.x+dx*Math.cos(q.angle),v=q.z-dx*Math.sin(q.angle);
            beam(k==='coaster'?red:ink,x,p.y-h,z,u,q.y-h,v,.041);
            if(k==='coaster'&&j%3===0){
                beam(navy,x,.16,z,x,p.y-h,z,.061);
                beam(blue,x,.172,z,u,q.y-h,v,.037);
            }
        }
        beam(k==='miniTrain'?reed:sun,p.x-.354*Math.cos(p.angle),p.y-h-.02,p.z+.354*Math.sin(p.angle),
            p.x+.354*Math.cos(p.angle),p.y-h-.02,p.z-.354*Math.sin(p.angle),.052);
    }
    if(k==='coaster'){
        // A spring under the high bend and its bank below the trestle.
        for(const side of [-1,1]){
            const x=side*1.29;
            drum(tile,x,.171,-.173,1.22,.026,1.18,14);
            drum(pool,x,.189,-.173,1.073,.017,1.054,14);
            for(let j=0;j<3;j++)b.box('#8ae6de',x+Math.sin(j*3.75)*.481,.20,.13+.185*j,.357,.009,.067);
            flowerbed(b,side*2.493,.524,.85);
            flowerbed(b,side*.802,-1.275,.91);
            flowerbed(b,side*3.608,2.402,.74);
        }
        for(let i=0;i<3;i++){
            const x=i*1.132-1.132;
            drum(tile,x,.214,-.325,.389,.107,.415);
            garden(b,x,-.325,1.55+i*.422);
        }
    }else{
        drum(k==='miniTrain'?grass:tile,0,.197,-.23,.896,.112,.814,10);
        garden(b,-.245,-.346,1.861);
        garden(b,.441,-.201,1.29);
    }
}
function fairground(k:RideKind,b:Studio){
    const {box,beam,drum,oval}=b;
    if(k==='wheel'){
        const {y,z}=wheelCentre;
        for(const side of [-1,1]){
            const u=z+side*1.524;
            for(const x of [-1.899,1.899]){
                beam(pine,x,.182,u,0,y,u,.147,.107);
                box(teak,x,.23,u,.686,.247,.451);
            }
            beam(cream,-1.459,.896,u,1.459,.896,u,.064);
            oval(sun,0,y,u,.288,.288,.171);
            for(const side of [-1,1])flowerbed(b,side*2.668,u,.709);
        }
        beam(teak,0,y,z-1.57,0,y,z+1.57,.119);
    }else if(k==='dodgems'){
        for(const x of [-2.981,2.981])for(const z of [-2.43,2.108]){
            drum(red,x,1.337,z,.081,2.371);
            oval(sun,x,2.556,z,.149,.13,.149);
        }
        for(let i=0;i<18;i++){
            const x=-2.839+i*.331;
            box(i%2?cream:red,x,.334,-2.529,.316,.339,.251);
            for(const z of [-2.43,2.108])box(i%2?jade:cream,x,2.405,z,.324,.207,.227);
        }
        for(const x of [-2.948,2.948]){
            box(navy,x,.329,-.144,.183,.391,4.759);
            box(jade,x,2.405,-.144,.218,.187,4.722);
        }
        for(let j=0;j<5;j++)box(tile,0,.17,-1.836+j*.812,.082,.013,.445);
        flag(b,-2.943,2.514,-2.431,red);
    }else if(k==='zipline'||k==='cableCar'){
        const cable=k==='cableCar',run=cable?4.32:3.599;
        for(const end of [-1,1]){
            const point=seatAt(k,0,end<0?1:0),top=point.y+(cable?1.408:1.117);
            const z=end*run;
            for(const side of [-1,1])drum(teak,side*1.436,top/2,z,.113,top);
            box(cable?red:jade,0,top,z,3.298,.209,.261);
            box(reed,0,point.y-.398,z,3.013,.127,.917);
            for(let j=-2;j<=2;j++)box(tile,j*.602,point.y-.317,z,.573,.046,.878);
            flag(b,-1.239,top+.105,z,melon);
        }
        for(let j=0;j<(cable?1:2);j++)for(let i=0;i<28;i++){
            const a=seatAt(k,j,i/28),q=seatAt(k,j,(i+1)/28),h=cable?1.408:1.117;
            beam(ink,cable?0:a.x,a.y+h,a.z,cable?0:q.x,q.y+h,q.z,.025);
        }
        // A narrow stream stays below the lowest zip-line rider.
        for(let i=-8;i<=8;i++){
            const z=i*.313,x=.313*Math.sin(i*.47);
            box(tile,x,.162,z,1.591,.01,.313);
            box(pool,x,.173,z,1.329,.01,.313);
            if(i%2===0)box('#86e1db',x+.159*Math.sin(i),.184,z,.509,.009,.067);
        }
        for(let i=-1;i<=1;i++){
            const side=i===0?-1:1;
            garden(b,side*(cable?1.518:1.073),i*1.898,.852);
            flowerbed(b,-side*(cable?1.589:1.151),i*1.951,.832);
        }
    }else if(k==='splash'){
        drum(jade,0,.522,-.19,.299,.731,.116);
        drum(melon,0,1.058,-.19,.691,.416,.217);
        drum(sun,0,.852,-.19,.703,.047);
        for(let j=0;j<8;j++){
            const a=j*circle/8;
            drum(cream,1.672*Math.sin(a),.189,1.672*Math.cos(a)-.19,.164,.059);
        }
    }else if(k==='waterPark'){
        for(let j=0;j<3;j++)for(let i=0;i<22;i++){
            const p=raft(j,i/22),q=raft(j,(i+1)/22);
            if(i%5===0)beam(pine,p.x,.161,p.z,p.x,p.y-.21,p.z,.081);
            for(let n=-3;n<=3;n++){
                const edge=Math.abs(n)===3,h=edge?-.068:-.187;
                beam(edge?j%2?melon:sun:j%2?blue:pool,p.x+n*.164,p.y+h,p.z,q.x+n*.164,q.y+h,q.z,.106);
            }
        }
        box(teak,0,2.492,-3.085,4.877,.164,.87);
        for(const side of [-1,1]){
            const x=side*2.582;
            drum(teak,x,1.587,-3.093,.111,2.998);
            beam(reed,x,.286,2.69,x,2.494,-3.101,.113);
            for(let k=0;k<16;k++)box(tile,x,.303+k*.143,2.69-k*.364,.694,.09,.372);
        }
        for(let i=-5;i<=5;i++)box(i%2?red:cream,i*.51,3.634,-3.073,.502,.154,.903);
        for(const x of [-2.511,2.511])drum(teak,x,3.191,-3.072,.061,1.028);
    }
}
export function rideModel(k:RideKind){
    const b=sculpt();
    island(b,k);
    if(k==='trail'||k==='treehouse'||k==='slide')timberRoutes(b,k);
    else if(k==='miniTrain'||k==='coaster'||k==='boats')railway(b,k);
    else if(k==='playground'||k==='swings'||k==='carousel')family(k,b);
    else fairground(k,b);
    return b.finish();
}
