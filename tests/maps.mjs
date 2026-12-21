import {validateTerrain} from '../terrain.mjs'
import assert from 'node:assert/strict'
import {emptyMap,readMap,addPoint,analyze,location,resurrectionTSV} from '../web/map-model.js'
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
 assert.throws(()=>validateTerrain(m,250),/solo admite/)
 assert.throws(()=>resurrectionTSV(m,708),/obstáculo/)
 assert.ok(resurrectionTSV(m,707))
 wall.y=1
 assert.throws(()=>resurrectionTSV(m,500),/obstáculo/)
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
