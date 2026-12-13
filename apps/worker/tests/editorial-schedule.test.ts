import test from "node:test";
import assert from "node:assert/strict";
import { recent, rankCategories, quotas, retryDelay, positiveLimit, withLease } from "../src/ops/editorial-schedule";

test("18 places, huit rubriques, retard prioritaire", () => {
  assert.equal(Object.values(quotas).reduce((a,b)=>a+b),18);
  const counts = Object.fromEntries(Object.keys(quotas).map(k=>[k,{publishedValid:quotas[k]}]));
  counts["Économie"].publishedValid=0;
  assert.equal(rankCategories(counts)[0],"Économie");
  assert.equal(rankCategories(counts).length,8);
});
test("sources datées, aucune date future ni archive", () => {
  const now=Date.parse("2026-12-13T12:00Z");
  assert.ok(recent("2026-12-12T13:00+01:00",now));
  for (const t of [null,"invalide","2026-12-12T11:59Z","2026-12-13T12:01Z"]) assert.equal(recent(t,now),false);
  assert.deepEqual([1,2,3,20].map(retryDelay),[60,120,240,3600]);
  assert.equal(positiveLimit("-1",500),500);
});
test("100 déclenchements simultanés, un titulaire, libération après erreur",async()=>{
  let held=false;
  const db={prepare(sql:string){return {bind(){return this},async run(){
    if(sql.startsWith("INSERT")){if(held)return {meta:{changes:0}}; held=true;}
    if(sql.startsWith("DELETE")) held=false;
    return {meta:{changes:1}};
  }}}} as unknown as D1Database;
  const run=()=>withLease(db,"pub",async()=>{await new Promise(r=>setTimeout(r,5));});
  assert.equal((await Promise.all(Array.from({length:100},run))).filter(Boolean).length,1);
  await assert.rejects(withLease(db,"pub",async()=>{throw Error("D1");}));
  assert.equal(await run(),true);
});

import { levelFor } from "../src/cache/d1-budget";
test("la réserve du plan configuré remplace la coupure de 4,2 M",()=>{
  assert.equal(levelFor(4200000,50000000),"ok");
  assert.equal(levelFor(45000000,50000000),"protect");
  assert.equal(levelFor(50000000,50000000),"critical");
});
