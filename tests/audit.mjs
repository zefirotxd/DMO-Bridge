import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {audit,compare} from '../web/audit.js'

const parts=['Body.nif','Model.kfm','Move.kf','Skin.dds']
const files=parts.map(name=>new File(['abc'],name))
const row=(nombre,text='abc')=>({nombre,bytes:text.length,sha256:createHash('sha256').update(text).digest('hex')})
const entries=parts.map(name=>row(name))
const manifest=(archivos=entries,actor='10001')=>new File([JSON.stringify({actor,archivos})],'Proyecto.json')
const clean=await audit([manifest(),...files])
assert.equal(clean.incidencias,0)
const broken=await audit([manifest(),files[0],new File(['xyz'],'Model.kfm'),new File(['q'],'Skin.dds'),new File(['extra'],'note.txt')])
assert.equal(broken.incidencias,4)
assert.deepEqual(broken.archivos.map(r=>r.estado),['Coincide','Modificado','Falta','Tamaño distinto','Extra'])
const next=await audit([manifest([row(parts[0],'xyz'),...entries.slice(1)]),new File(['xyz'],'body.nif'),...files.slice(1)])
assert.deepEqual(compare(clean,next).map(r=>r.estado),['Cambió','Sin cambios','Sin cambios','Sin cambios'])
assert.equal(compare(clean,broken).filter(r=>r.estado==='Sin verificar').length,3)
assert.throws(()=>compare(clean,{...next,actor:'999'}),/mismo personaje/)
await assert.rejects(audit([manifest([...entries,row('../bad.nif')])]),/no válidos/)
await assert.rejects(audit([manifest([...entries,row('body.NIF')])]),/duplicados/)
await assert.rejects(audit([manifest(entries.slice(0,2))]),/KFM/)
await assert.rejects(audit(files),/Falta/)
await assert.rejects(audit([new File(['{'],'Proyecto.json')]),/JSON válido/)
console.log('Integridad, comparación y rechazo de manifiestos inválidos verificados.')
