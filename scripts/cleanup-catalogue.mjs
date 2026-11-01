import { isGenericHeading } from '../apps/worker/src/content/structured-content.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Remove presentation headings only. Preserve all reporting and quotations.
export function cleanCatalogueContent(content) {
  return content.replace(/^\s{0,3}#{1,6}[ \t]+([^\n]+)\r?$/gm, (line, heading) => isGenericHeading(heading) ? '' : line)
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (tag, _level, heading) => isGenericHeading(heading.replace(/<[^>]*>/g, '')) ? '' : tag)
    .replace(/\n{3,}/g, '\n\n');
}

export function cleanCatalogueSections(json) {
  if (!json) return json;
  try {
    const parsed = JSON.parse(json);
    function clean(value, key = '') {
      if (Array.isArray(value)) return value.map(item => clean(item));
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name,item]) => [name,clean(item,name)]));
      if (typeof value === 'string' && key === 'heading' && isGenericHeading(value)) return '';
      if (typeof value === 'string' && ['content','context','perspective','introduction','conclusion'].includes(key)) return cleanCatalogueContent(value);
      return value;
    }
    const output = clean(parsed);
    return JSON.stringify(output) === JSON.stringify(parsed) ? json : JSON.stringify(output);
  } catch { return json; }
}

async function main() {
  const root = 'https://api.cloudflare.com/client/v4/accounts/' + process.env.CLOUDFLARE_ACCOUNT_ID;
  const endpoint = root + '/d1/database/' + process.env.DATABASE_ID + '/query';
  const headers = {authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN, 'content-type': 'application/json'};
  async function query(sql, params = []) {
    const response = await fetch(endpoint, {method:'POST', headers, body:JSON.stringify({sql,params})});
    const payload = await response.json();
    if (!response.ok || !payload.success) throw new Error(JSON.stringify(payload.errors));
    return payload.result;
  }
  const report = {audited:0, changed:0, conflicts:0, withdrawn:0, incomplete:[], tables:{}};
  for (const table of ['articles','article_drafts']) {
    const snapshot = JSON.parse(readFileSync('catalogue-audit/' + table + '-before.json', 'utf8'));
    const columns = new Set((await query('PRAGMA table_info(' + table + ')')).flatMap(x=>x.results).map(x=>x.name));
    const pending = [];
    for (const row of snapshot) {
      if (row.status === 'archived' || typeof row.content !== 'string') continue;
      report.audited++;
      const content = cleanCatalogueContent(row.content);
      const sections = cleanCatalogueSections(row.sections_json);
      if (row.status === 'published' && content.trim().length < 5000) report.incomplete.push({table,id:row.id,title:row.title,length:content.trim().length});
      if (content === row.content && sections === row.sections_json) continue;
      const assignments=['content=?']; const params=[content];
      if (columns.has('sections_json')) {assignments.push('sections_json=?');params.push(sections ?? null);}
      if (columns.has('content_length')) {assignments.push('content_length=?');params.push(content.trim().length);}
      assignments.push('updated_at=CURRENT_TIMESTAMP');
      params.push(row.id,row.content);
      let condition='id=? AND content=?';
      if (columns.has('sections_json')) {condition+=' AND sections_json IS ?';params.push(row.sections_json ?? null);}
      pending.push({sql:'UPDATE ' + table + ' SET ' + assignments.join(',') + ' WHERE ' + condition,params});
    }
    // Small batches, optimistic checks: concurrent editorial edits are preserved.
    let changed=0;
    for (let offset=0;offset<pending.length;offset+=4) {
      const results=await Promise.all(pending.slice(offset,offset+4).map(x=>query(x.sql,x.params)));
      changed+=results.flat().reduce((n,x)=>n+(x.meta?.changes??0),0);
    }
    report.changed+=changed;report.conflicts+=pending.length-changed;
    const after=(await query('SELECT * FROM ' + table)).flatMap(x=>x.results??[]);
    const shortPublished=after.filter(row=>row.status==='published' && typeof row.content==='string' && row.content.trim().length<5000);
    for (const row of shortPublished) {
      const result=await query("UPDATE " + table + " SET status='draft', publication_blocked_reason='CR_CONTENT_TOO_SHORT', updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='published' AND content=?",[row.id,row.content]);
      report.withdrawn+=result.reduce((n,x)=>n+(x.meta?.changes??0),0);
    }
    const finalRows=shortPublished.length ? (await query('SELECT * FROM ' + table)).flatMap(x=>x.results??[]) : after;
    writeFileSync('catalogue-audit/' + table + '-after.json',JSON.stringify(finalRows));
    report.tables[table]={analysed:snapshot.length,planned:pending.length,changed,remaining:after.filter(x=>x.status!=='archived' && typeof x.content==='string' && (cleanCatalogueContent(x.content)!==x.content || cleanCatalogueSections(x.sections_json)!==x.sections_json)).length};
  }
  writeFileSync('catalogue-audit/cleanup-report.json',JSON.stringify(report,null,2));
  console.log('CATALOGUE_CLEANUP ' + JSON.stringify(report));
  if (Object.values(report.tables).some(x=>x.remaining)) process.exitCode=1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
