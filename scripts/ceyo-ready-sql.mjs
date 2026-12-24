import fs from 'node:fs';
const token=process.env.SUPABASE_ACCESS_TOKEN;
if(!token){console.log('no SUPABASE_ACCESS_TOKEN, skipping');process.exit(0)}
const ref='kcrssdgsefhpzoidlhhm';
async function run(label,sql){const r=await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query:sql})});const t=await r.text();console.log('SQLRUN',label,r.status,t.slice(0,1500));if(!r.ok)process.exit(1)}
let files=[];
for(const n of ['00','01','02','03','04','05','06','07','09','10'])files.push(...fs.globSync(`docs/sql-runbook/step${n}_*.sql`).sort());
files.push(...fs.globSync('ceyo-ready-capi-dec24/**/*.sql').sort());
files.push(...fs.globSync('supabase/**/*.sql').filter(f=>f.toLowerCase().includes('otp')).sort());
console.log('SQLFILES',files);
for(const f of files)await run(f,fs.readFileSync(f,'utf8'));
await run('verify',"select to_regclass('public.meta_capi_events') capi,to_regclass('public.auth_otp_attempts') otp,(select count(*) from pg_tables where schemaname='public' and not rowsecurity) rls_off;");
