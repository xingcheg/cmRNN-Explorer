// Keep a compact numeric receipt without any original participant-level model outputs.
const fs=require('node:fs'),path=require('node:path');
const rows=JSON.parse(fs.readFileSync(path.resolve(process.argv[2],'comparison.json'),'utf8')).slice(1);
if(rows.length!==114||!rows.every(t=>t.difference<.00005&&t.maxError<.0005))throw Error('Run check-and-build.cjs first');
fs.writeFileSync(path.join(__dirname,'validation.csv'),[
 'model_id,reference_nats_per_100,js_nats_per_100,absolute_error,additional_reference,additional_checks,max_additional_error',
 ...rows.map(m=>[m.id,m.reference,m.calculated,m.difference,m.referenceUnit==='aggregate'?'none':m.referenceUnit,m.checks,m.checks?m.maxError:''].join(','))
].join('\n')+'\n');
