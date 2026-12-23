import {mkdir, readFile, writeFile, cp} from 'node:fs/promises'
import assert from 'node:assert/strict'
const input = await readFile('worker/index.js', 'utf8')
const html = await readFile('worker/arbol.html', 'utf8')
assert(!/hassiel|g47d|vista previa local/i.test(html))
assert(html.includes('Richy Da Freitas') && html.includes('/api/'))
assert(input.includes('/* HTML */ null'))
await mkdir('dist/server',{recursive:true})
await mkdir('dist/.openai',{recursive:true})
await cp('.openai/hosting.json','dist/.openai/hosting.json')
await cp('drizzle','dist/.openai/drizzle',{recursive:true})
await writeFile('dist/server/index.js',input.replace('/* HTML */ null',()=>JSON.stringify(html)))
console.log('Aplicación de Richy compilada')
