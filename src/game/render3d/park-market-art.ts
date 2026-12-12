import {arcadeModel} from './park-shops.ts';
import type {ShopKind} from '../park/menu.ts';
import {sculpt} from './park-sculpt.ts';

const teak='#865039',oak='#c9874a',straw='#efbd67',chalk='#fff4cf';
const jade='#238776',berry='#d84840',brass='#f6a533';
export function marketModel(kind:ShopKind,covered:boolean){
    if(kind!=='fruit')return arcadeModel(kind);
    const {box,oval,drum,beam,leaf,finish}=sculpt();
    // Sidewalk, wheels with brass hubs, painted louvres and fruit crates.
    box('#ad9269',0,.072,0,2.94,.086,1.94);
    for(let i=0;i<13;i++)box(i%2?'#dfbb81':'#ecd098',i*.225-1.35,.116,0,.216,.022,1.88);
    const x=-.52;
    for(const i of [-1,1]){
        for(const z of [-.55,.04]){
            beam('#413e37',x+.59*i,.28,z-.05,x+.59*i,.28,z+.05,.17);
            beam(brass,x+.59*i,.28,z+.055,x+.59*i,.28,z+.079,.061);
        }
        drum(teak,x+.657*i,1.033,-.47,.039,1.43);
        drum(straw,x+.657*i,1.718,-.47,.061,.054);
    }
    box(jade,x,.593,-.308,1.497,.487,.768);
    for(let i=-5;i<=5;i++)box(i%2?'#55b49d':'#40a48e',x+.128*i,.594,.084,.114,.369,.034);
    for(const y of [.398,.787])box(chalk,x,y,.109,1.494,.051,.066);
    box(teak,x,.863,-.3,1.64,.096,.911);
    box(straw,x,.93,-.3,1.626,.043,.904);
    for(let i=-1;i<=1;i++){
        const a=x+i*.46;
        box(oak,a,.992,-.341,.425,.121,.512);
        for(const dx of [-1,1])for(const dz of [-1,1]){
            const tint=i<0?'#e8523c':i===0?'#7eac3a':'#ffb925';
            oval(tint,a+dx*.092,1.086,-.34+dz*.109,.109,.118,.118);
            leaf('#477834',a+dx*.092,1.175,-.34+dz*.109,i+dz,.1,.043,.041);
        }
    }
    for(let i=-4;i<=4;i++){
        const tint=i%2?chalk:berry;
        box(tint,x+i*.201,1.692,-.351,.202,.079,1.157);
        oval(tint,x+i*.201,1.625,.216,.11,.124,.043);
    }
    // Giant coconut with straw and palm fronds reads even at low zoom.
    if(kind==='fruit'){
        oval('#75a733',x,1.91,-.36,.296,.243,.296);
        drum(chalk,x,2.049,-.36,.234,.044,.209);
        beam(berry,x,2.061,-.36,x+.071,2.34,-.358,.022);
        beam(berry,x+.071,2.34,-.358,x+.19,2.37,-.35,.023);
        for(let i=0;i<4;i++)leaf(i%2?'#29794a':'#55a54d',x-.134,1.979,-.341,2.08+i*.623,.451,.13+i*.036,.092);
    }
    // One stool is available from opening day. A separate, manually
    // claimed picnic setting occupies the right bay of the same lot.
    drum(teak,.82,.23,.356,.088,.216);
    drum(oak,.82,.356,.356,.213,.071);
    drum(jade,.82,.404,.356,.2,.032);
    if(covered){
        for(const a of [.344,1.34]){
            drum(teak,a,1.147,-.763,.039,2.048);
            drum(teak,a,.443,-.173,.051,.579);
        }
        for(let j=-1;j<=1;j++)box(j?oak:straw,.843,.751,-.193+j*.178,1.187,.079,.163);
        for(let j=-3;j<=3;j++){
            const tint=j%2?chalk:'#13a695';
            box(tint,.836,2.219,-.122+j*.235,1.276,.091,.236);
            oval(tint,1.422,2.145,-.122+j*.235,.07,.12,.128);
        }
        drum(brass,1.187,.874,-.297,.06,.138,.091);
        for(let i=0;i<5;i++)leaf('#47834a',1.187,.901,-.297,i*1.26,.168,.168,.06);
    }
    return finish();
}
