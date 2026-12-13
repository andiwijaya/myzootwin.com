import { sculpt } from './park-sculpt.ts';
import type { Kind } from '../park/catalog.ts';

export function gardenModel(kind:Kind){
    const {box,oval,drum,beam,leaf,shade,finish}=sculpt();
    const bark='#794931',tan='#d89c59',coal='#3b594a',fern='#539746',pine='#286944',lime='#94b747';
    const orchid='#f46356',cream='#ffe1a1',stone='#9d957d',dark='#71766a',aqua='#579fa3';
    const pair=[-1,1];
    const circle=(n:number,i:number)=>[Math.cos(i*Math.PI*2/n),Math.sin(i*Math.PI*2/n)];
    switch(kind){
        case 'palm':
            shade(.49);
            beam(bark,-.12,.025,0,.04,.76,-.025,.077,.053);
            beam(tan,.04,.72,-.025,0,1.27,0,.061,.076);
            for(let i=0;i<12;i++)leaf([pine,fern,lime][i%3],0,1.25,0,i*2.4,i%2 ? .49:.37,i%2?-.14:.26,.119);
            for(const x of pair)oval('#c97832',x*.072,1.18,.058,.079,.106,.091);
            break;
        case 'tree':
            shade(.99);
            drum(bark,0,.57,0,.18,1.12,.095,7);
            for(let i=0;i<7;i++){
                const [x,z]=circle(7,i),h=1.03+.32*(i%2);
                beam(bark,0,.57,0,x*.48,h,z*.52,.085,.052);
                oval([fern,pine,'#467e44'][i%3],x*.48,h,z*.49,.52,.33,.51,i);
                oval([lime,'#74a640'][i%2],x*.45,h+.24,z*.46,.43,.21,.44,i);
            }
            oval(fern,0,1.53,0,.69,.39,.65);
            oval('#8ebc55',0,1.76,0,.43,.21,.51);
            break;
        case 'bush':
            shade(.45);
            oval(pine,0,.174,0,.39,.21,.36);
            for(let i=0;i<15;i++)leaf(['#a7b639','#c9693d','#7e9a32',fern,'#ecab47'][i%5],0,.1,0,i*2.4,
                i%2 ? .32:.484,.18+.16*Math.cos(i*2.4)+i*.009,.092);
            break;
        case 'rocks':
            oval(dark,-.065,.13,-.08,.45,.31,.382);
            oval(stone,.19,.09,.19,.28,.17,.26);
            oval('#bac09b',-.33,.073,.25,.155,.095,.174);
            for(let i=0;i<5;i++)leaf(fern,-.23,.063,.187,i,.21,.24,.048);
            break;
        case 'waterfall':
            drum(aqua,0,.047,.05,.93,.069,.93,16);
            for(let i=0;i<13;i++){
                const [x,z]=circle(13,i);
                oval(i%3?dark:stone,x*.79,.132,z*.79,.22,.21,.21,i);
            }
            for(const side of pair){
                for(let i=0;i<4;i++)oval([stone,dark,'#a79e89'][i%3],side*(.42+i*.036),.24+i*.25,-.23,.41,.47,.48,i);
                for(let i=0;i<6;i++)leaf(i%2?pine:fern,side*.52,1.24,-.22,i+.7,.415,i*.045,.09);
            }
            oval(dark,0,.77,-.43,.68,.64,.51);
            oval(aqua,0,1.273,-.18,.51,.128,.38);
            for(let i=0;i<7;i++){
                const x=(i-3)*.075;
                beam(i%3?'#72cad1':'#acdfd7',x,1.3,.046,x,.13,.22,.065,.078);
                oval('#d3f4e8',x,.172,.278,.116,.128,.174);
            }
            break;
        case 'fountain':
            drum(stone,0,.13,0,.846,.204,.89,16);
            drum('#ccb790',0,.237,0,.91,.09,.91,16);
            drum('#439a97',0,.29,0,.818,.03,.818,24);
            drum(dark,0,.45,0,.21,.3,.14);
            drum(cream,0,.687,0,.17,.27,.446,12);
            drum(aqua,0,.826,0,.395,.032);
            for(let i=0;i<8;i++){
                const [x,z]=circle(8,i);
                leaf(i%2?'#ec887e':'#f4b3a5',0,.85,0,i*Math.PI/4,.264,.139,.084);
                beam('#83cddd',x*.356,.84,z*.356,x*.568,.31,z*.568,.026,.019);
            }
            oval('#fdd26f',0,.97,0,.11,.136,.111);
            break;
        case 'statue': {
            const bronze='#b68340',sun='#d1a154';
            drum(dark,0,.15,0,.455,.25,.413,8);drum(stone,0,.29,0,.443,.065);
            box(cream,0,.163,.405,.257,.124,.028);
            for(const x of pair)for(const z of pair)drum(bronze,x*.111,.429,z*.152,.063,.233,.067);
            oval(bronze,0,.65,-.045,.269,.233,.329);
            for(const x of pair)oval(sun,x*.18,.718,.158,.143,.177,.076);
            oval(sun,0,.747,.202,.166,.183,.169);
            for(const x of pair)oval('#594239',x*.097,.781,.323,.018,.021,.024);
            beam(bronze,0,.73,.32,.03,.55,.392,.065,.039);
            beam(bronze,.03,.55,.392,.14,.62,.437,.04,.027);
            break;
        }
        case 'arch':
            for(const side of pair){
                const x=.81*side;
                drum(bark,x,.644,0,.092,1.22,.074,8);
                drum(stone,x,.143,0,.174,.241,.14,8);
                for(const y of [.48,.54,.6])drum(tan,x,y,0,.094,.036);
                beam(tan,x,.89,0,side*.462,1.17,0,.052);
            }
            box(bark,0,1.23,0,1.955,.135,.27);
            box('#206452',0,1.176,.13,.795,.287,.076);
            for(let i=0;i<9;i++)leaf(i%2?lime:fern,(i-4)*.204,1.3,0,i%2?1.4:4.52,.295,.122,.09);
            for(const x of pair)oval(cream,.133*x,1.2,.18,.052,.072,.02);
            oval(tan,0,1.164,.18,.087,.077,.026);
            break;
        case 'sign':
            drum(bark,0,.476,0,.049,.919);
            for(const side of pair){
                const y=side>0 ? .82:.565;
                box(side>0?'#357167':tan,side*.056,y,.066,.634,.176,.061);
                box(cream,.324*side,y,.068,.126,.126,.06,.31);
                for(let i=0;i<3;i++)box(cream,-.132+i*.093,y,.101,.047,.023,.015);
            }
            oval(fern,0,.09,0,.22,.116,.178);
            break;
        case 'lantern':
            drum(coal,0,.137,0,.155,.218,.09);
            drum(coal,0,.67,0,.052,1.009,.039);
            drum('#fbce63',0,1.173,0,.127,.24,.159,8);
            for(let i=0;i<6;i++){
                const [x,z]=circle(6,i);
                beam(bark,x*.123,1.045,z*.123,x*.165,1.298,z*.165,.013);
            }
            drum(tan,0,1.387,0,.221,.19,.04,8);
            drum(coal,0,1.494,0,.032,.054);
            break;
        case 'gazebo':
            drum(dark,0,.093,0,.979,.136,.931,8);
            drum(tan,0,.196,0,.863,.078,.862,8);
            for(let i=0;i<6;i++){
                const [x,z]=circle(6,i);
                drum(bark,x*.707,.78,z*.707,.059,1.132);
                drum(cream,x*.707,1.218,z*.707,.081,.105);
            }
            drum('#487559',0,1.576,0,.982,.578,.17,8);
            drum('#65452b',0,1.286,0,.982,.047,.982,8);
            drum('#88a961',0,1.839,0,.36,.238,.051,8);
            break;
        case 'pergola':
            for(const side of pair){
                for(const end of pair)box(bark,side*.758,.654,end*.754,.11,1.28,.11);
                box(tan,side*.757,1.29,0,.121,.121,1.94);
            }
            for(let i=-3;i<=3;i++){
                box('#9f6b42',0,1.394,i*.255,1.91,.094,.125);
                const x=i%2 ? .74:-.74;
                oval(fern,x,1.46,i*.255,.28,.154,.206);
                oval(lime,-x,1.41,i*.255,.173,.186,.214);
                oval(orchid,x,1.58,i*.255,.087,.066,.091);
            }
            break;
        default:throw new RangeError('Unknown landscape model '+kind);
    }
    return finish();
}
