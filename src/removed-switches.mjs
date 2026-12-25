// The switches that once chose an edition or a second set of places. Every command refuses them here with the reason (E7).
export const EDITION_REMOVED = 'There is one edition, so it cannot be chosen. The “live” and “sample” editions were removed in 0.3.0, and fictional businesses load only in automated tests.';
export const VENUE_FILE_REMOVED = 'A custom venue file made a second edition that chat and the agent tools could not read. Review the file with npm run import:venues, add it to Agentic Data, then run npm run dev.';

/** An old command or saved setting stops with the reason, so it never reads as a different set of places. */
export function refuseRemoved(argv, env = process.env) {
  if (env.MSME_EDITION) throw Error('MSME_EDITION is set to “' + env.MSME_EDITION + '”. Remove it. ' + EDITION_REMOVED);
  for (const arg of argv) {
    if (/^--(?:sample|live|edition)(?:=|$)/.test(arg)) throw Error(arg + ' was removed. ' + EDITION_REMOVED);
    if (/^--(?:venues|stalls|rail|gtfs)(?:=|$)/.test(arg)) throw Error(arg.split('=')[0] + ' was removed from this command. ' + VENUE_FILE_REMOVED);
  }
}

/** For the top of a command: prints the reason without a stack trace. */
export function stopIfRemoved(argv = process.argv.slice(2)) {
  try { refuseRemoved(argv); } catch (error) { console.error(error.message); process.exit(1); }
}
