#!/usr/bin/env node
// The buildings of one municipality from the national building register (BBR, Datafordeleren): where each stands, its
// storeys, its year and its use. For the houses the city's 3D model does not hold (Frederiksberg: unmodelled.json has
// their heights estimated from houses of the same footprint class nearby).
//
// Needs an API key of the modernised Datafordeler in the environment (DATAFORDELER_API_KEY). It is read from there and
// nowhere else, sent as the `apiKey` parameter, and never printed: every line this script writes has the key cut out.
// Run by .github/workflows/bbr-buildings.yml (started by hand), which hands the result back as a file.
//
//   DATAFORDELER_API_KEY=... node scripts/bbr-buildings.mjs 0147 bbr-buildings.json
//
// The service (https://graphql.datafordeler.dk/BBR/v1): a GraphQL query per page of at most 1000 rows, `pageInfo
// {endCursor hasNextPage}` and `nodes`; without `virkningstid` and `registreringstid` every past version of a row comes
// too. Field names are read from the service's own schema first (the register's å, ø, æ are spelled out in them).
const KEY=process.env.DATAFORDELER_API_KEY||'',[kommune='0147',out='bbr-buildings.json']=process.argv.slice(2),BASE='https://graphql.datafordeler.dk/BBR/v1';
const say=(...a)=>console.log(...a.map(v=>String(v).split(KEY||'\u0000').join('***')));
if(!KEY){say('No DATAFORDELER_API_KEY in the environment (the repository secret is missing or empty).');process.exit(2);}
if(!/^\d{4}$/.test(kommune)){say('The municipality code is four digits (0147 Frederiksberg, 0101 København).');process.exit(2);}
const WANT=['id_lokalId','status','kommunekode','byg007','byg021','byg026','byg027','byg041','byg054','byg404'];
const GUESS=['id_lokalId','status','kommunekode','byg007Bygningsnummer','byg021BygningensAnvendelse','byg026Opfoerelsesaar','byg041BebyggetAreal','byg054AntalEtager','byg404Koordinat'];
let keyName='apiKey'; // as documented; the map services spell it `apikey`: tried once if the first is refused
async function post(query){
 for(let tryNo=1;;tryNo++){
  let r,text;try{r=await fetch(BASE+'?'+keyName+'='+encodeURIComponent(KEY),{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/graphql-response+json, application/json'},body:JSON.stringify({query})});text=await r.text();}
  catch(e){if(tryNo<4){await new Promise(f=>setTimeout(f,3000*tryNo));continue;}throw new Error('no answer from the service: '+e.message);}
  if(r.status>=500&&tryNo<4){await new Promise(f=>setTimeout(f,3000*tryNo));continue;}
  if(r.status===401&&keyName==='apiKey'){keyName='apikey';say('Refused with the key as `apiKey`: trying `apikey`.');continue;}
  let j=null;try{j=JSON.parse(text);}catch{}
  if(!r.ok||!j)throw new Error(`the service answered ${r.status}: ${text.slice(0,600)}`);
  if(j.errors)throw Object.assign(new Error('the query was refused: '+JSON.stringify(j.errors).slice(0,600)),{query:true});
  return j.data;
 }
}
try{
 // the row type's fields, from the schema
 let names=[];try{names=((await post('{__type(name:"BBR_Bygning"){fields{name}}}'))?.__type?.fields||[]).map(f=>f.name);}catch(e){say('The schema could not be read ('+e.message.slice(0,200)+'): asking for the names as documented.');}
 let fields=names.length?WANT.map(w=>names.find(n=>n===w)||names.find(n=>n.toLowerCase().startsWith(w.toLowerCase()))).filter(Boolean):[...GUESS];
 say('BBR_Bygning:',names.length||'unknown','fields; asking for',fields.join(', '));
 const now=new Date().toISOString(),rows=[];let after=null,pages=0,dropped=0;
 for(;;){
  const q=`{BBR_Bygning(first:1000${after?`,after:${JSON.stringify(after)}`:''},virkningstid:"${now}",registreringstid:"${now}",where:{kommunekode:{eq:"${kommune}"}}){pageInfo{endCursor hasNextPage} nodes{${fields.join(' ')}}}}`;
  let d;try{d=await post(q);}catch(e){const bad=e.query&&fields.find(f=>f!=='id_lokalId'&&e.message.includes(f));if(!pages&&bad&&dropped++<6){say('The service does not know',bad+': left out.');fields=fields.filter(f=>f!==bad);continue;}throw e;} // a guessed name that is not in the schema
  const page=d?.BBR_Bygning;if(!page)throw new Error('no BBR_Bygning in the answer');
  rows.push(...page.nodes);pages++;if(pages%5===0)say(rows.length,'rows');
  if(!page.pageInfo?.hasNextPage)break;after=page.pageInfo.endCursor;if(pages>400)throw new Error('more than 400 pages: stopped');
 }
 const fs=await import('node:fs');fs.writeFileSync(out,JSON.stringify({source:'Bygnings- og Boligregistret (BBR), Datafordeleren',fetched:now,kommune,fields,rows}));
 const storeys=fields.find(f=>/^byg054/i.test(f)),place=fields.find(f=>/^byg404/i.test(f));
 say(`${rows.length} buildings of municipality ${kommune} in ${pages} pages; ${rows.filter(r=>r[storeys]>0).length} with storeys, ${rows.filter(r=>r[place]).length} with a place; written ${out} (${fs.statSync(out).size} bytes)`);
}catch(e){say('Failed:',e.message);process.exit(1);}
