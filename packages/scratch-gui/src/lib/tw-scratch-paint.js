import React from 'react';
import * as ScratchPaint from 'scratch-paint';

const getRealScratchPaint = () => ScratchPaint;

const PaintEditor = (props) => React.createElement(getRealScratchPaint().default, props);

let hasSetupReducer = false;
const ScratchPaintReducer = (state, action) => {
  if (!hasSetupReducer && action.type === 'scratch-gui/navigation/ACTIVATE_TAB' && action.activeTabIndex === 1) {
    hasSetupReducer = true;
  }
  if (hasSetupReducer) {
    return getRealScratchPaint().ScratchPaintReducer(state, action);
  }
  return {};
};

export { PaintEditor as default, ScratchPaintReducer };
