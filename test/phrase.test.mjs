import test from 'node:test';
import assert from 'node:assert/strict';
import {examplePhrases,phraseFilters} from '../src/phrase.mjs';

const labels={categories:['Food & drink','Retail','Services'],areas:['Tiong Bahru','Joo Chiat','Queenstown']};

test('exact category and area labels set filters and leave other words as the name search',()=>{
  assert.deepEqual(phraseFilters('food & drink in tiong bahru',labels),{category:'Food & drink',area:'Tiong Bahru',query:''});
  assert.deepEqual(phraseFilters('RETAIL  joo   chiat cafe',labels),{category:'Retail',area:'Joo Chiat',query:'cafe'});
  assert.deepEqual(phraseFilters('Moss',labels),{category:'',area:'',query:'Moss'});
});

test('partial or unknown words never match a label',()=>{
  assert.deepEqual(phraseFilters('tiong',labels),{category:'',area:'',query:'tiong'});
  assert.deepEqual(phraseFilters('',labels),{category:'',area:'',query:''});
  assert.deepEqual(phraseFilters('in',labels),{category:'',area:'',query:'in'});
});

test('example phrases come only from published labels that share a listing, and stay stable',()=>{
  const rows=[
    {category:'Retail',area:'Joo Chiat'},{category:'Food & drink',area:'Tiong Bahru'},{category:'Food & drink',area:'Tiong Bahru'},
    {category:'Services',area:'Queenstown'},{category:'Retail',area:'Queenstown'},
  ];
  const first=examplePhrases(rows);
  assert.deepEqual(first,['Food & drink in Tiong Bahru','Retail in Joo Chiat','Retail in Queenstown']);
  assert.deepEqual(examplePhrases([...rows].reverse()),first);
  assert.deepEqual(examplePhrases([]),[]);
  assert.equal(examplePhrases(rows,1).length,1);
  const labels={categories:['Food & drink','Retail','Services'],areas:['Tiong Bahru','Joo Chiat','Queenstown']};
  for (const phrase of first) { const hit=phraseFilters(phrase,labels); assert.ok(hit.category && hit.area && !hit.query); }
});
