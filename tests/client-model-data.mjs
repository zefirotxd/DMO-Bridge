import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {clientModelData} from '../catalog.mjs'

const data=fs.mkdtempSync(path.join(os.tmpdir(),'bridge-model-table-'))
const index=path.join(data,'Pack01.hf')
const loose=path.join(data,'Model.dat')
const fixture=id=>{const b=Buffer.alloc(200);b.writeUInt32LE(1);b.writeUInt32LE(id,4);return b}
try{
 assert.equal(clientModelData(index,()=>null).issue,'missing')
 fs.writeFileSync(loose,fixture(500),{flag:'wx'})
 const fromDisk=clientModelData(index,()=>null)
 assert.equal(fromDisk.source,'Data')
 assert.ok(fromDisk.definitions.has('500'))
 const packed=clientModelData(index,()=>fixture(100))
 assert.equal(packed.source,'Pack01')
 assert.ok(packed.definitions.has('100'))
 assert.equal(packed.definitions.has('500'),false)
 assert.equal(clientModelData(index,()=>Buffer.alloc(3)).issue,'incompatible')
 fs.writeFileSync(loose,Buffer.alloc(3))
 assert.equal(clientModelData(index,()=>null).issue,'incompatible')
}finally{
 if(fs.existsSync(loose))fs.unlinkSync(loose)
 fs.rmdirSync(data)
}
console.log('Tabla de modelos: prioridad del paquete, Data automático, ausencia y formato inválido.')
