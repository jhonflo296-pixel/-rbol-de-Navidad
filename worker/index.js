// El HTML compilado incluye el motor 3D, la música y los estilos. Los regalos se leen aparte.
const PAGE = /* HTML */ null
const SLUG = 'richy-da-freitas'
const API = '/api/trees/' + SLUG
const OPENS = '2026-12-25T05:00:00.000Z'
const DEFAULT_LOOK = {
  sky:'aurora', tree:'verde', snow:1, lights:'calidas', top:'destello', balls:'rojas',
  friends:['muneco','pinguino'], around:['regalos','trineo','tren','fogata'],
  air:'nieve', hat:'gorro'
}
const values = {
  tree:'pino verde blanco rosa azul dorado',
  sky:'ocaso aurora perla alba',
  lights:'mixtas calidas prisma hielo caramelo bosque',
  balls:'ninguna rojas perlas azules arcoiris',
  friends:'oso pinguino alpaca conejo zorro reno gato muneco',
  around:'regalos tren farolitos fogata trineo',
  top:'destello estrella corazon luna copo lazo',
  hat:'gorro chullo cuernos corona nada',
  air:'nieve nevada luciernagas linternas calma',
  shape:'esfera corazon estrella caja campana hassi galleta luna copo baston gorrito paneton',
  tint:'rubi durazno mantequilla menta azul lila rosa perla'
}
const allowed = (key, value) => values[key].split(' ').includes(value)
const isObject = data => data && typeof data === 'object' && !Array.isArray(data)
const validLook = look => isObject(look) && Object.keys(look).length === Object.keys(DEFAULT_LOOK).length &&
  Object.keys(DEFAULT_LOOK).every(k => {
    const v = look[k]
    if (k === 'snow') return [0,1,2].includes(v)
    if (k === 'friends' || k === 'around') return Array.isArray(v) && v.length === new Set(v).size && v.every(x => allowed(k,x))
    return allowed(k,v)
  })
const validMusic = m => typeof m === 'string' && /^(?:navidad|caja|silencio|yt\/[\w-]{11}|yl\/[\w-]{12,60}|sp\/(?:track|playlist|album|episode|artist)\/[a-zA-Z0-9]{22})?$/.test(m)
const canOpen = () => Date.now() >= Date.parse(OPENS)
const response = (body, status=200) => Response.json(body, {status,headers:{
  'Cache-Control':'private, no-store, max-age=0',
  'X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Vary':'X-Key'
}})
const fail = (error='invalid',status=400) => response({error},status)
const encode = new TextEncoder()
async function hash(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(text)))
  return Array.from(bytes,b => b.toString(16).padStart(2,'0')).join('')
}
async function owner(req,env) {
  const key = req.headers.get('x-key')
  if (!env.OWNER_HASH || !/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key || '')) return false
  return (await hash(key)) === env.OWNER_HASH
}
async function readBody(req) {
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
      Number(req.headers.get('content-length')) > 8192 || !req.body) return null
  const reader = req.body.getReader()
  const buf = new Uint8Array(8192)
  let used = 0
  while (true) {
    const {value,done} = await reader.read()
    if (done) break
    if (value.length + used > buf.length) {
      await reader.cancel()
      return null
    }
    buf.set(value,used)
    used += value.length
  }
  try {
    const data = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,used)))
    return isObject(data) ? data : null
  } catch {return null}
}
const publicColumns = 'id,at,seat,name,shape,tint,opened'
const publicGift = row => ({
  id:row.id, at:row.at, seat:row.seat, name:row.name,
  shape:row.shape, tint:row.tint, opened:!!row.opened, message:null
})
async function tree(db,mine) {
  const open = canOpen()
  const read = mine && open
  const result = await db.batch([
    db.prepare('SELECT look,music FROM settings WHERE id = 1'),
    db.prepare('SELECT '+publicColumns+(read?',message':'')+' FROM gifts ORDER BY at,seat')
  ])
  const settings = result[0].results[0]
  const gifts = result[1].results.map(row => ({...publicGift(row),message:read ? row.message : null}))
  return response({name:'Richy Da Freitas',slug:SLUG,lang:'es',open,opens:OPENS,mine,gifts,
    music:settings?.music ?? '',look:settings?.look ? JSON.parse(settings.look) : DEFAULT_LOOK})
}
async function give(data,req,env) {
  const {name,shape,tint,message='',website='',receipt=crypto.randomUUID()} = data
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 28 ||
      /[\u0000-\u001f\u007f]/.test(name) || typeof message !== 'string' ||
      message.length > 280 || message.includes('\0') || website !== '' ||
      !allowed('shape',shape) || !allowed('tint',tint) || typeof receipt !== 'string' ||
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(receipt)) return fail()
  const now = Date.now()
  const at = new Date(now).toISOString()
  const ip = req.headers.get('cf-connecting-ip')
  const bucket = ip ? await hash(env.OWNER_HASH+'|'+at.slice(0,13)+'|'+ip) : crypto.randomUUID()
  const db = env.DB
  // Selección de la rama e inserción en una operación, incluso con dos regalos simultáneos.
  const sql = [
    'INSERT INTO gifts(id,at,name,shape,tint,message,receipt,sender_bucket,seat)',
    'SELECT ?1,?2,?3,?4,?5,?6,?7,?8,slot FROM (',
    'SELECT 0 AS slot UNION ALL SELECT seat+1 AS slot FROM gifts WHERE seat < 119',
    ') AS slots WHERE NOT EXISTS (SELECT 1 FROM gifts WHERE seat=slots.slot)',
    'AND NOT EXISTS (SELECT 1 FROM gifts WHERE receipt=?7)',
    'AND (SELECT COUNT(*) FROM gifts WHERE sender_bucket=?8 AND at>=?9) < 10',
    'ORDER BY slot LIMIT 1 RETURNING '+publicColumns
  ].join(' ')
  const row = await db.prepare(sql).bind(crypto.randomUUID(),at,name.trim(),shape,tint,message,receipt,bucket,new Date(now-60000).toISOString()).first()
  if (row) return response(publicGift(row),201)
  const existing = await db.prepare('SELECT '+publicColumns+' FROM gifts WHERE receipt=?1').bind(receipt).first()
  if (existing) return response(publicGift(existing))
  const count = await db.prepare('SELECT COUNT(*) AS total FROM gifts').first()
  return count.total >= 120 ? fail('full',409) : fail('slow',429)
}
async function update(db,data) {
  const {look,music} = data
  if ((look===undefined && music===undefined) || (look!==undefined && !validLook(look)) ||
      (music!==undefined && !validMusic(music))) return fail()
  await db.prepare('INSERT INTO settings(id,look,music) VALUES (1,?1,?2) ON CONFLICT(id) DO UPDATE SET look=coalesce(excluded.look,settings.look),music=coalesce(excluded.music,settings.music)')
    .bind(look ? JSON.stringify(look) : null,music ?? null).run()
  return response({ok:true})
}
async function handle(req,env) {
  const url = new URL(req.url)
  const path = url.pathname.replace(/\/+$/,'') || '/'
  const method = req.method
  if (path === '/' || path === '/'+SLUG || path === '/index.html' || path === '/arbol.html') {
    if (!['GET','HEAD'].includes(method)) return fail('invalid',405)
    const headers = {
      'content-type':'text/html; charset=utf-8',
      'cache-control':'no-cache',
      'x-content-type-options':'nosniff',
      'referrer-policy':'no-referrer',
      'x-robots-tag':'noindex, nofollow',
      'content-security-policy':"base-uri 'none'; object-src 'none'; form-action 'self'; frame-src https://www.youtube-nocookie.com https://open.spotify.com; worker-src blob: 'self'"
    }
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(new Request(new URL('/arbol.html', url.origin), { method: method === 'HEAD' ? 'HEAD' : 'GET' }))
      return new Response(method === 'HEAD' ? null : assetRes.body, { status: assetRes.status, headers })
    }
    return new Response(method==='HEAD'?null:PAGE,{headers})
  }
  if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n')
  if (path === '/favicon.ico') return new Response(null,{status:204})
  if (path !== API && !path.startsWith(API+'/gifts')) return fail('missing',404)
  const mine = await owner(req,env)
  if (path===API && method==='GET') return tree(env.DB,mine)
  const origin = req.headers.get('origin')
  if ((origin && origin !== url.origin) || req.headers.get('sec-fetch-site') === 'cross-site') return fail('invalid',403)
  if (method==='POST' && path===API+'/gifts') {
    const data = await readBody(req)
    return data ? give(data,req,env) : fail()
  }
  if (!mine) return fail('key',403)
  if (path===API && method==='PATCH') {
    const data = await readBody(req)
    return data ? update(env.DB,data) : fail()
  }
  const id = path.slice((API+'/gifts/').length)
  if (!path.startsWith(API+'/gifts/') || !/^[a-f0-9-]{36}$/.test(id)) return fail('missing',404)
  if (method==='POST' && !canOpen()) return fail('key',403)
  if (!['DELETE','POST'].includes(method)) return fail('invalid',405)
  const sql = method==='DELETE' ? 'DELETE FROM gifts WHERE id=?1' : 'UPDATE gifts SET opened=1 WHERE id=?1'
  const changed = await env.DB.prepare(sql).bind(id).run()
  return changed.meta.changes ? response({ok:true}) : fail('missing',404)
}
export default {
  async fetch(request,env) {
    try { return await handle(request,env) }
    catch { return fail('down',503) }
  }
}

