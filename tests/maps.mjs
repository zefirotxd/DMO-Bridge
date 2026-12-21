import {placement,checkCsp} from '../terrain-objects.mjs'
import {validateTerrain} from '../terrain.mjs'
import assert from 'node:assert/strict'
import {emptyMap,readMap,addPoint,analyze,location,resurrectionTSV,sculpt,reuse,surface,tint} from '../web/map-model.js'
{
 const m=emptyMap()
 m.id=904
 addPoint(m,'spawn',1,1)
 assert.equal(validateTerrain(m,250).w,32000)
 assert.throws(()=>validateTerrain(m,1400),/borde/)
 assert.throws(()=>validateTerrain({...m,step:10000},250),/EMR/)
 assert.throws(()=>validateTerrain({...m,items:[]},250),/aparición/)
 assert.equal(resurrectionTSV(m,1499),'904\t1500\t1500\t1499\r\n')
 assert.throws(()=>resurrectionTSV(m,1500),/límite/)
 assert.throws(()=>resurrectionTSV(m,1,null,{maps:new Map([[904,{name:'A'}]])}),/pertenece/)
 for(const r of [0,-1,NaN,1.5])assert.throws(()=>resurrectionTSV(m,r),/entero/)
 const wall=addPoint(m,'block',2,2)
 assert.equal(validateTerrain(m,250).x,1500)
 assert.throws(()=>resurrectionTSV(m,708),/obstáculo/)
 assert.ok(resurrectionTSV(m,707))
 wall.y=1
 assert.throws(()=>resurrectionTSV(m,500),/obstáculo/)
}
{
 const a=emptyMap(),b=emptyMap()
 a.id=12;b.id=17
 sculpt(a,4,4,'raise',3,500,0)
 assert.equal(surface(a,4,4),500)
 reuse(b,a,'relief')
 sculpt(a,4,4,'smooth',3,100,0)
 assert.ok(surface(a,4,4)<500)
 assert.equal(surface(b,4,4),500)
 sculpt(a,4,4,'level',3,1000,-200)
 assert.equal(surface(a,4,4),-200)
 sculpt(a,4,4,'lower',3,100,0)
 assert.equal(surface(a,4,4),-300)
 addPoint(a,'spawn',1,1);addPoint(b,'spawn',2,2)
 addPoint(a,'portal',3,3).ref=a.id
 addPoint(a,'prop',5,5).yaw=45
 reuse(b,a,'items')
 assert.equal(b.items.length,3)
 assert.equal(b.items[1].ref,17)
 assert.equal(b.items[2].yaw,45)
 assert.throws(()=>readMap({...a,heights:[NaN]}))
 assert.throws(()=>reuse(b,{...a,step:500},'items'))
}
{
 const m=emptyMap()
 tint(m,.5,.5,1,0x0011ff,100)
 assert.equal(m.colors[0],0x0011ff)
 assert.equal(m.colors[1],0xffffff)
 tint(m,.5,.5,1,0xff1100,50)
 assert.equal(m.colors[0],0x801180)
 assert.deepEqual(readMap(m).colors,m.colors)
 assert.throws(()=>readMap({...m,colors:[-1]}))
 assert.throws(()=>tint(m,.5,.5,2,0,0))
}
{
 const m=emptyMap()
 m.id=904
 const prop=addPoint(m,'prop',12,11)
 Object.assign(prop,{nif:'Modelo.nif',dx:-.1,scale:1.5,z:4,yaw:90})
 addPoint(m,'spawn',3,4)
 assert.equal(validateTerrain(m,250).x,3500)
 const transform=placement(m,prop)
 assert.deepEqual(transform.slice(9),[12400,11500,4,1.5])
 assert.equal(transform[1],-1);assert.equal(transform[3],1)
 prop.rotation=[0,1,0,-1,0,0,0,0,1]
 assert.equal(placement(m,prop)[0],1)
 prop.rotation.fill(0)
 assert.throws(()=>placement(m,prop),/Orientación/)
 const csp=Buffer.alloc(54)
 csp.writeUInt32LE(65537);csp.writeUInt32LE(1,4);csp.writeUInt32LE(4,8);csp.writeUInt16LE(4,20)
 assert.equal(checkCsp(csp),1)
 assert.throws(()=>checkCsp(csp.subarray(0,53)),/CSP/)
 csp.writeFloatLE(NaN,22)
 assert.throws(()=>checkCsp(csp),/CSP/)
}
const map=emptyMap()
assert.deepEqual(analyze(map).terrain.levels.map(l=>l.level),[1,2,3])
assert.equal(analyze({...map,width:31}).terrain.levels.length,0)
assert.equal(analyze({...map,step:155}).terrain.levels.length,0)
map.id=901
const spawn=addPoint(map,'spawn',1,1)
const npc=addPoint(map,'npc',10,1)
npc.ref=12
const portal=addPoint(map,'portal',2,2)
portal.ref=901
assert.deepEqual(location(map,spawn),{x:1500,y:1500})
assert.deepEqual(analyze(map).issues,[])
const refs={maps:new Map([[901,{name:'Existente'}],[902,{name:'Destino',width:4000,height:3000}]]),npcs:new Set([11])}
portal.ref=902;portal.destX=4000
assert.equal(analyze(map,null,refs).issues.length,3)
portal.ref=901;portal.destX=0
const obstacle=addPoint(map,'block',5,0)
obstacle.h=map.height
assert.equal(analyze(map).route(npc).length,0)
assert.equal(analyze(map).issues[0].id,npc.id)
obstacle.h--
assert.ok(analyze(map).route(npc).length>10)
portal.destX=5000
assert.match(analyze(map).issues[0].text,/bloqueado/)
portal.destX=40000
assert.match(analyze(map).issues[0].text,/fuera/)
const prop=addPoint(map,'prop',1,1)
prop.solid=true
assert.ok(analyze(map).issues.some(i=>i.id===spawn.id))
assert.deepEqual(readMap(JSON.parse(JSON.stringify(map))),map)
assert.throws(()=>readMap({...map,width:5000}))
assert.throws(()=>readMap({...map,items:[spawn,spawn]}))
assert.throws(()=>readMap({...map,items:[{...npc,x:-1}]}))
console.log('Mapas: rutas, bloqueos, portales, límites y reapertura verificados.')
