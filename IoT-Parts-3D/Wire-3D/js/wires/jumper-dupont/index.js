// The jumper wire: its level builders and panel texts, gathered for main.js.
import { buildJumperCircuit } from './circuit.js';
import { buildJumperAssembly } from './assembly.js';
import { buildJumperContact } from './crimp.js';
import { buildJumperSection } from './section.js';
import { buildJumperConductor } from './conductor.js';
export { PARTS, levelInfo } from './info.js';
export const BUILD = { circuit: buildJumperCircuit, assembly: buildJumperAssembly, contact: buildJumperContact, section: buildJumperSection, conductor: buildJumperConductor };
