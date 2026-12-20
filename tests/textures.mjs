import assert from 'node:assert/strict'
import {blocks,decode} from '../web/textures.js'
const red=[0,248,0,0,0,0,0,0]
for(const [fmt,header,alpha] of [[4,[],255],[5,[8,0,0,0,0,0,0,0],136],[6,[78,20,0,0,0,0,0,0],78]]){
 const rgba=blocks(Uint8Array.from([...header,...red]),3,2,fmt)
 assert.equal(rgba.length,24)
 assert.deepEqual([...rgba.slice(0,4)],[255,0,0,alpha])
}
assert.throws(()=>blocks(new Uint8Array(7),4,4,4))
const tex=decode({fmt:0,w:1,h:1,bits:32,masks:[16711680,65280,255,0],bytes:Uint8Array.of(3,2,1,0)},{pixels:1})
assert.deepEqual([...tex.image.data],[1,2,3,255])
console.log('DXT1, DXT3, DXT5 y BGRX verificados')
