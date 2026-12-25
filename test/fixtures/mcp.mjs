// The MCP server on the fictional edition, for tests that start it as a separate process.
import {runMcpCli} from '../../scripts/mcp.mjs';
import {fixtureEdition} from './edition.mjs';
await runMcpCli(process.argv.slice(2), {compose: fixtureEdition});
