// Registration addresses are evidence of an association, never proof of current occupancy.
import {createHash} from 'node:crypto';

const address = value => String(value ?? '').toUpperCase().trim().replace(/\s+/g, ' ').replace(/\bAVE\b/g, 'AVENUE');

function site(level, unit) {
  const floor = /^(B?)(\d{1,2})$/.exec(address(level));
  const number = /^(K?)(\d{1,4})([A-Z]?)$/.exec(address(unit));
  if (!floor || !number || !Number(floor[2]) || !Number(number[2])) return null;
  const part = ([,prefix,digits,suffix='']) => prefix + String(Number(digits)).padStart(prefix ? 1 : 2,'0') + suffix;
  return part(floor) + '-' + part(number);
}

export function indexStalls({bytes, manifest}) {
  if (manifest.profile !== 'acra_stalls') throw Error('unsupported-stall-profile');
  if (!(bytes instanceof Uint8Array) || bytes.length >= 500_000) throw Error('invalid-stall-file-size');
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.inputSha256)
    throw Error('stall-source-digest-mismatch');
  const rows = JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes));
  if (!Array.isArray(rows) || !rows.length) throw Error('empty-stall-input');
  if (rows.length !== manifest.rowCount) throw Error('stall-source-count-mismatch');
  const byPostcode = new Map();
  const excluded = {ineligible:0, incomplete:0, ambiguous:0, addressMismatch:0, noCentre:0};
  let linked = 0;
  for (const row of rows) {
    if (!row || row.primary_ssic_code !== '56140' ||
        !['Live','Live Company','Registered','LIVE'].includes(row.entity_status_description)) {
      excluded.ineligible++;
      continue;
    }
    const {postal_code:postal, entity_name:name} = row;
    const unit = site(row.level_no, row.unit_no);
    if (!unit || typeof postal !== 'string' || !/^\d{6}$/.test(postal) ||
        typeof name !== 'string' || !name.trim() || name.length > 180 || /[\u0000-\u001f\u007f]/.test(name)) {
      excluded.incomplete++;
      continue;
    }
    if (!byPostcode.has(postal)) byPostcode.set(postal,[]);
    byPostcode.get(postal).push({row, unit, name:name.trim()});
  }
  return {
    take(parentId, centre) {
      const postal = centre.ADDRESSPOSTALCODE;
      const candidates = byPostcode.get(postal) ?? [];
      byPostcode.delete(postal);
      const seen = new Map();
      for (const {row, unit, name} of candidates) {
        if (!address(row.block) || !address(row.street_name) ||
            address(row.block) !== address(centre.ADDRESSBLOCKHOUSENUMBER) ||
            address(row.street_name) !== address(centre.ADDRESSSTREETNAME)) {
          excluded.addressMismatch++;
          continue;
        }
        if (seen.has(unit)) {
          // Withhold every conflicting claim, regardless of file order.
          excluded.ambiguous += seen.get(unit) ? 2 : 1;
          seen.set(unit,null);
          continue;
        }
        const id = 'stall-' + postal + '-' + unit.toLowerCase();
        seen.set(unit,{id, parentId, unit:'#' + unit, name});
      }
      const units = [...seen.values()].filter(Boolean).sort((a,b) => a.unit.localeCompare(b.unit,'en-SG',{numeric:true}));
      linked += units.length;
      return units;
    },
    receipt() {
      excluded.noCentre = [...byPostcode.values()].reduce((n,group) => n + group.length,0);
      const withheld = Object.values(excluded).reduce((a,b) => a+b,0);
      if (linked + withheld !== rows.length) throw Error('stall-count-mismatch');
      return {input:rows.length, linked, withheld, excluded};
    },
  };
}
