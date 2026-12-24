// Puente de pruebas: imita el punto /rest/v1/rpc/* de Supabase sobre un Postgres local,
// ejecutando cada función con el rol "anon", igual que lo haría un visitante.
// Uso: node puente_nube.mjs [puerto]   (PG en /tmp, puerto 54329)
import http from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(process.env.CA_NODE_MODULES || '/home/claude/vend/'); // carpeta con node_modules (pg, jspdf)
const pg = require('pg');
const puerto = +(process.argv[2] || 54330);
const pool = new pg.Pool({ host: '/tmp', port: 54329, user: 'puente', database: 'cronoactiv', max: 4 });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
let cortar = false; // para simular caída de red en las pruebas
http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (req.url === '/__cortar') { cortar = true; res.writeHead(200, CORS); return res.end('ok'); }
  if (req.url === '/__reanudar') { cortar = false; res.writeHead(200, CORS); return res.end('ok'); }
  const m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(req.url || '');
  if (cortar) { req.socket.destroy(); return; }
  if (req.method !== 'POST' || !m) { res.writeHead(404, CORS); return res.end('{}'); }
  if (!req.headers.apikey) { res.writeHead(401, CORS); return res.end('{"message":"No API key"}'); }
  let cuerpo = '';
  for await (const c of req) cuerpo += c;
  let args;
  try { args = JSON.parse(cuerpo || '{}'); } catch { res.writeHead(400, CORS); return res.end('{}'); }
  const claves = Object.keys(args);
  if (!claves.every(k => /^p_[a-z_]+$/.test(k))) { res.writeHead(400, CORS); return res.end('{}'); }
  const cli = await pool.connect();
  try {
    await cli.query('set role anon');
    const sql = `select public.${m[1]}(${claves.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
    const r = await cli.query(sql, claves.map(k => args[k]));
    res.writeHead(200, { ...CORS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r.rows[0].r));
  } catch (e) {
    res.writeHead(e.code === '42501' ? 403 : (e.code === '42883' ? 404 : 400), { ...CORS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: e.code, message: e.message }));
  } finally { await cli.query('reset role').catch(() => {}); cli.release(); }
}).listen(puerto, '127.0.0.1', () => console.log('puente en http://127.0.0.1:' + puerto));
