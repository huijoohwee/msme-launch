// What each record is, how far it was checked and whether it may leave this computer. The map, chat and agent tools share this wording.
export const LOCAL = 'local', PUBLIC = 'public';
export const VERIFICATION = Object.freeze({
  'curator-approved': {label: 'Approved by a curator, trading not checked', note: 'Opening hours, access and current trading are not independently checked.'},
  'listed-by-nea': {label: 'Listed by NEA, trading not checked', note: 'Listed by the National Environment Agency. Current trading, opening hours and access are not checked.'},
  'registered-address': {label: 'Registered address, occupancy not checked', note: 'Registered at this address. It does not show that the stall trades there now.'},
  unverified: {label: 'OpenStreetMap, unverified', note: 'A volunteer map contribution. Current trading, access and completeness are unverified.'},
  'local-source': {label: 'Local source, not checked', note: 'Read from a file on this computer. Nothing about it has been checked.'},
  'fictional-sample': {label: 'Fictional sample', note: 'Invented for demonstration. Not a real business.'},
});
export const KINDS = Object.freeze({launch: 'Launch', 'hawker-centre': 'Singapore hawker centre', 'stall-registration': 'Stall registration',
  'map-place': 'Malaysian map place', venue: 'Local venue'});
const TEXT = ['source', 'sourceDate', 'licence'];

/** Refuses a record that does not say what it is. An unset or unknown visibility is an error, so nothing is published by omission. */
export function assertStatus(status, id) {
  if (!status || !Object.hasOwn(KINDS, status.kind) || !Object.hasOwn(VERIFICATION, status.verification) ||
      ![LOCAL, PUBLIC].includes(status.visibility) || TEXT.some(key => typeof status[key] !== 'string' || !status[key].trim()))
    throw Error('edition-record-without-status: ' + id);
  return status;
}
export const verificationNote = verification => VERIFICATION[verification].note;
export const verificationLabel = verification => VERIFICATION[verification].label;
