import assert from 'node:assert/strict';
import test from 'node:test';
import {cleanCatalogueContent,cleanCatalogueSections} from './cleanup-catalogue.mjs';

test('removes generic headings, preserving facts, quotations and specific headings',()=>{
  const body='## Conclusion\n\n« Conclusion : le vote aura lieu le 12 juin », dit-il.\n\n## Le vote aura lieu le 12 juin\n\nLe résultat reste incertain.\n\n<h2>Les faits marquants</h2>\n\nTrois élus sont absents.';
  const cleaned=cleanCatalogueContent(body);
  assert.ok(!cleaned.includes('## Conclusion'));
  assert.ok(!cleaned.includes('<h2>Les faits marquants</h2>'));
  assert.ok(cleaned.includes('« Conclusion : le vote aura lieu le 12 juin », dit-il.'));
  assert.ok(cleaned.includes('## Le vote aura lieu le 12 juin'));
  assert.ok(cleaned.includes('Trois élus sont absents.'));
  assert.equal(cleanCatalogueContent(cleaned),cleaned);
});

test('preserves structured paragraphs and malformed legacy payloads',()=>{
  const sections=[{heading:'Contexte',content:'Un paragraphe à conserver.'},{heading:'Trois élus sont absents',content:'Le scrutin sera public.'}];
  const cleaned=cleanCatalogueSections(JSON.stringify(sections));
  assert.deepEqual(JSON.parse(cleaned),[{...sections[0],heading:''},sections[1]]);
  assert.equal(cleanCatalogueSections(cleaned),cleaned);
  assert.equal(cleanCatalogueSections('{invalid'),'{invalid');
});


test('cleans the nested legacy section object without dropping any paragraph',()=>{
 const input={context:'Le contexte factuel.',perspective:'## Conclusion\n\nLe vote aura lieu mardi.',sections:[{heading:'Les faits marquants',content:'Deux élus sont absents.'}],keyTakeaways:['Le vote aura lieu mardi.']};
 const output=JSON.parse(cleanCatalogueSections(JSON.stringify(input)));
 assert.equal(output.perspective,'\n\nLe vote aura lieu mardi.');
 assert.deepEqual(output.sections,[{heading:'',content:'Deux élus sont absents.'}]);
 assert.deepEqual(output.keyTakeaways,input.keyTakeaways);
});
