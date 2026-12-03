import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,recordEvent,packStatus,rejectionFeedback,founderRecap} from '../src/concierge.mjs';

const intake={event:'intake',at:'2026-12-01T00:00:00Z',pack:'fixture-pack',business:'fixture-shop',consentRef:'fictional',amountMinor:14900,currency:'SGD'};
const receipt={event:'pay',at:'2026-12-01T01:00:00Z',pack:intake.pack,receipt:'fictional-receipt',verifiedBy:'test operator',amountMinor:14900,currency:'SGD'};
test('one manual pack, matched payment, delivery deadline, refunds and private moderation',()=>{
  const db=openLedger(':memory:');
  try {
    const send=(cmd,data)=>recordEvent(db,cmd,data);
    const saved=send('open',intake);
    assert.equal(saved.dueAt,'2026-12-03T00:00:00.000Z');
    const delivery={event:'deliver',pack:intake.pack,at:'2026-12-02T10:00:00Z',materialsRef:'fixture-brief'};
    assert.throws(()=>send('deliver',delivery),/not-ready/);
    assert.throws(()=>send('confirm-payment',{...receipt,currency:'USD'}),/mismatch/);
    assert.throws(()=>send('confirm-payment',{...receipt,verifiedBy:''}),/verifier/);
    assert.equal(send('confirm-payment',receipt).state,'ready-to-fulfil');
    assert.equal(send('confirm-payment',receipt).replayed,true);
    assert.throws(()=>send('confirm-payment',{...receipt,verifiedBy:'different'}),/event-conflict/);
    send('open',{...intake,event:'second',pack:'other'});
    assert.throws(()=>send('confirm-payment',{...receipt,event:'try-reuse',pack:'other'}),/UNIQUE/);
    assert.equal(packStatus(db,'other').state,'awaiting-payment');
    assert.equal(send('deliver',delivery).late,false);
    assert.equal(send('deliver',delivery).replayed,true);
    const refund={event:'refund',pack:intake.pack,at:'2026-12-03T00:00:00Z',amountMinor:14900,currency:'SGD',refundRef:'fixture-refund'};
    assert.equal(send('refund',refund).state,'refunded');
    assert.equal(packStatus(db,intake.pack).receipt,receipt.receipt);
    assert.throws(()=>send('deliver',{...delivery,event:'again',at:'2026-12-04T00:00:00Z'}),/not-ready/);
    send('reject',{event:'rejection',business:'another-shop',at:intake.at,reason:'Eligibility needs confirmation.'});
    assert.equal(rejectionFeedback(db,'another-shop').reason,'Eligibility needs confirmation.');
  } finally { db.close(); }
});
test('private recap covers one business and seven Singapore calendar days with deduplicated observations',()=>{
  const db=openLedger(':memory:');
  try {
    for (const [event,at,business,kind] of [
      ['before','2026-11-30T15:59:59Z','demo','page-view'], ['first','2026-11-30T16:00:00Z','demo','link-open'],
      ['last','2026-12-07T15:59:59Z','demo','page-view'], ['after','2026-12-07T16:00:00Z','demo','page-view'],
      ['other','2026-12-01T01:00:00Z','other','link-open']]) {
      const observation={event,at,business,kind};
      recordEvent(db,'observe',observation); recordEvent(db,'observe',observation);
    }
    assert.throws(()=>founderRecap(db,'demo','2026-12-01',Date.parse('2026-12-05')),/window-open/);
    assert.deepEqual(founderRecap(db,'demo','2026-12-01',Date.parse('2026-12-09')).recordedEvents,{'page-view':1,'link-open':1});
  } finally {db.close();}
});
