import assert from 'node:assert/strict';
import test from 'node:test';
import {priority, urgent, lockReason, supplyType} from '../src/game-entry/priority.ts';

const macaw='macaw-aviary',elephant='elephant-grove',lion='lion-savanna',zebra='zebra-grasslands',giraffe='giraffe-plains';
const drink={home:elephant,action:'refill',kind:'elephant-water',id:'spring',stock:0,capacity:8,refillPrice:7,revision:9,command:17};
const meal={...drink,home:lion,kind:'lion-meat',id:'feeder'};
const reward={home:elephant,id:'EH02',action:'claim',coins:0};
const guide={...reward,action:'guide'};
const half={...drink,stock:4};
const dry={...drink,home:macaw,kind:'water',portions:[0,3],stock:3};

test('empty water outranks an empty feeder, urgent portions outrank rewards, rewards outrank optional top-ups',()=>{
    assert.equal(priority([guide,meal,reward,drink],null),drink);
    assert.equal(priority([meal,drink,reward],lion),meal);
    assert.equal(priority([guide,reward,dry],null),dry);
    assert.equal(priority([half,guide,reward],elephant),reward);
    assert.equal(priority([guide,half],elephant),half);
    assert.equal(priority([guide,{...half,stock:8}],elephant),guide);
    assert.equal(priority([meal,reward],macaw),null);
    assert.ok(urgent({...drink,stock:2}));
    assert.ok(!urgent({...drink,stock:3}));
});

test('each habitat targets only its own exact resource ID, revision, price and command',()=>{
    const homes=[macaw,elephant,lion,giraffe,zebra];
    const qs=homes.map((home,i)=>({...drink,home,id:'pond-'+i,revision:i+1,refillPrice:i+3,command:i+22}));
    for(const [i,home]of homes.entries()){
        const selected=priority(qs,home);
        assert.equal(selected,qs[i]);
        assert.equal(lockReason(selected,true,false,100),'paused');
        assert.equal(lockReason(selected,false,true,100),'wait');
        assert.equal(lockReason(selected,false,false,i+2),'funds');
        assert.equal(lockReason(selected,false,false,i+3),null);
    }
    assert.equal(priority([{...meal,refillPrice:0},{...drink,stock:8}],null),null);
    assert.equal(lockReason(guide,true,true,0),null);
    assert.equal(lockReason(reward,true,false,999),'paused');
    assert.equal(lockReason(reward,false,false,0),null);
    assert.equal(supplyType({...drink,kind:'elephant-pond'}),'pond');
    assert.equal(supplyType(meal),'food');
    assert.equal(supplyType(drink),'water');
});
