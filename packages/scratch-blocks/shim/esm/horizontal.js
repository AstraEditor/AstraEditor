import coreSource from '../../blockly_compressed_horizontal.js?raw';
import commonBlocksSource from '../../blocks_compressed.js?raw';
import horizontalBlocksSource from '../../blocks_compressed_horizontal.js?raw';
import messagesSource from '../../msg/messages.js?raw';
import scratchMessagesSource from '../../msg/scratch_msgs.js?raw';

import { evaluateBlocklySource } from './evaluate.js';

// Order matters: this is the same order as the old webpack shim chain.
let Blockly = evaluateBlocklySource(coreSource);
const goog = Blockly.goog;
Blockly = evaluateBlocklySource(commonBlocksSource, Blockly, goog);
Blockly = evaluateBlocklySource(horizontalBlocksSource, Blockly, goog);
Blockly = evaluateBlocklySource(messagesSource, Blockly, goog);
Blockly = evaluateBlocklySource(scratchMessagesSource, Blockly, goog);

export default Blockly;
