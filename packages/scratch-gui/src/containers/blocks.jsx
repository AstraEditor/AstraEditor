import bindAll from 'lodash.bindall';
import debounce from 'lodash.debounce';
import defaultsDeep from 'lodash.defaultsdeep';
import makeToolboxXML from '../lib/make-toolbox-xml';
import PropTypes from 'prop-types';
import React from 'react';
import { intlShape, injectIntl, defineMessages } from 'react-intl';
import VMScratchBlocks from '../lib/blocks';
import installContextSubmenuSupport from '../lib/context-submenu.js';
import workspaceSheetsBridge from '../lib/workspace-sheets-bridge.js';
import VM from 'scratch-vm';

import log from '../lib/log.js';
import Prompt from './prompt.jsx';
import BlocksComponent from '../components/blocks/blocks.jsx';
import WorkspaceTabs from '../components/workspace-tabs/workspace-tabs.jsx';
import sheetMessages from '../components/workspace-tabs/messages.js';
import {
  SHEETS_METADATA_KEY,
  getTargetKey,
  generateSheetId,
  restoreTargetState,
  serializeTargetState,
  collectTopLevelIds,
  filterWorkspaceDom,
  setsEqual
} from '../lib/workspace-sheets.js';
import ExtensionLibrary from './extension-library.jsx';
import extensionData from '../lib/libraries/extensions/index.jsx';
import CustomProcedures from './custom-procedures.jsx';
import errorBoundaryHOC from '../lib/error-boundary-hoc.jsx';
import { BLOCKS_DEFAULT_SCALE, STAGE_DISPLAY_SIZES } from '../lib/layout-constants';
import DropAreaHOC from '../lib/drop-area-hoc.jsx';
import DragConstants from '../lib/drag-constants';
import defineDynamicBlock from '../lib/define-dynamic-block';
import { Theme } from '../lib/themes';
import { injectExtensionBlockTheme, injectExtensionCategoryTheme } from '../lib/themes/blockHelpers';

import { connect } from 'react-redux';
import { updateToolbox } from '../reducers/toolbox';
import { activateColorPicker } from '../reducers/color-picker';
import {
  closeExtensionLibrary,
  openSoundRecorder,
  openConnectionModal,
  openCustomExtensionModal
} from '../reducers/modals';
import { activateCustomProcedures, deactivateCustomProcedures } from '../reducers/custom-procedures';
import { setConnectionModalExtensionId } from '../reducers/connection-modal';
import { updateMetrics } from '../reducers/workspace-metrics';
import { isTimeTravel2020 } from '../reducers/time-travel';

import { activateTab, SOUNDS_TAB_INDEX } from '../reducers/editor-tab';
import AddonHooks from '../addons/hooks.js';
import LoadScratchBlocksHOC from '../lib/tw-load-scratch-blocks-hoc.jsx';
import { findTopBlock } from '../lib/backpack/code-payload.js';
import { gentlyRequestPersistentStorage } from '../lib/tw-persistent-storage.js';

// TW: Strings we add to scratch-blocks are localized here
const messages = defineMessages({
  PROCEDURES_RETURN: {
    defaultMessage: 'return {v}',
    // eslint-disable-next-line max-len
    description:
      'The name of the "return" block from the Custom Reporters extension. {v} is replaced with a slot to insert a value.',
    id: 'tw.blocks.PROCEDURES_RETURN'
  },
  PROCEDURES_TO_REPORTER: {
    defaultMessage: 'Change To Reporter',
    // eslint-disable-next-line max-len
    description:
      'Context menu item to change a command-shaped custom block into a reporter. Part of the Custom Reporters extension.',
    id: 'tw.blocks.PROCEDURES_TO_REPORTER'
  },
  PROCEDURES_TO_STATEMENT: {
    defaultMessage: 'Change To Statement',
    // eslint-disable-next-line max-len
    description:
      'Context menu item to change a reporter-shaped custom block into a statement/command. Part of the Custom Reporters extension.',
    id: 'tw.blocks.PROCEDURES_TO_STATEMENT'
  },
  PROCEDURES_DOCS: {
    defaultMessage: 'How to use return',
    // eslint-disable-next-line max-len
    description: 'Button in extension list to learn how to use the "return" block from the Custom Reporters extension.',
    id: 'tw.blocks.PROCEDURES_DOCS'
  }
});

const addFunctionListener = (object, property, callback) => {
  const oldFn = object[property];
  object[property] = function (...args) {
    const result = oldFn.apply(this, args);
    callback.apply(this, result);
    return result;
  };
};

const DroppableBlocks = DropAreaHOC([DragConstants.BACKPACK_CODE])(BlocksComponent);

// 单工作区角色不持久化 sheet id，主工作区需用固定引用才能跨会话定位
const MAIN_SHEET_REF = 'main';

class Blocks extends React.Component {
  constructor(props) {
    super(props);
    this.ScratchBlocks = VMScratchBlocks(props.vm, false);
    installContextSubmenuSupport(this.ScratchBlocks);

    window.ScratchBlocks = this.ScratchBlocks;
    AddonHooks.blockly = this.ScratchBlocks;
    AddonHooks.blocklyCallbacks.forEach((i) => i());
    AddonHooks.blocklyCallbacks.length = [];

    bindAll(this, [
      'attachVM',
      'detachVM',
      'getToolboxXML',
      'handleCategorySelected',
      'handleConnectionModalStart',
      'handleDrop',
      'handleStatusButtonUpdate',
      'handleOpenSoundRecorder',
      'handlePromptStart',
      'handlePromptCallback',
      'handlePromptClose',
      'handleCustomProceduresClose',
      'onScriptGlowOn',
      'onScriptGlowOff',
      'onBlockGlowOn',
      'onBlockGlowOff',
      'handleMonitorsUpdate',
      'handleExtensionAdded',
      'handleExtensionRemoved',
      'handleBlocksInfoUpdate',
      'onTargetsUpdate',
      'onVisualReport',
      'onWorkspaceUpdate',
      'onWorkspaceMetricsChange',
      'setBlocks',
      'setLocale',
      'handleEnableProcedureReturns',
      'handleAddSheet',
      'handleDeleteSheet',
      'handleRenameSheet',
      'handleSelectSheet',
      'handleProjectLoaded',
      'handleWorkspaceChanged',
      'sheetHasContent'
    ]);
    this.ScratchBlocks.prompt = this.handlePromptStart;
    this.ScratchBlocks.statusButtonCallback = this.handleConnectionModalStart;
    this.ScratchBlocks.recordSoundCallback = this.handleOpenSoundRecorder;

    this.state = {
      prompt: null,
      sheets: [],
      activeSheetId: null,
      sheetLoading: false
    };
    this.sheetData = new Map();
    this.sheetViews = new Map();
    this.targetKeys = new Map();
    this.persistedSheets = {};
    this.lastLoadedTargetId = null;
    this.lastLoadedSheetId = null;
    this.isLoadingSheet = false;
    this.sheetLoadPromise = null;
    this.sheetLoadToken = 0;
    this.onTargetsUpdate = debounce(this.onTargetsUpdate, 100);
    this.toolboxUpdateQueue = [];
  }
  componentDidMount() {
    this.ScratchBlocks = VMScratchBlocks(this.props.vm, this.props.useCatBlocks);
    this.ScratchBlocks.prompt = this.handlePromptStart;
    this.ScratchBlocks.statusButtonCallback = this.handleConnectionModalStart;
    this.ScratchBlocks.recordSoundCallback = this.handleOpenSoundRecorder;

    this.ScratchBlocks.FieldColourSlider.activateEyedropper_ = this.props.onActivateColorPicker;
    this.ScratchBlocks.Procedures.externalProcedureDefCallback = this.props.onActivateCustomProcedures;
    this.ScratchBlocks.ScratchMsgs.setLocale(this.props.locale);

    const Msg = this.ScratchBlocks.Msg;
    Msg.PROCEDURES_RETURN = this.props.intl.formatMessage(messages.PROCEDURES_RETURN, {
      v: '%1'
    });
    Msg.PROCEDURES_TO_REPORTER = this.props.intl.formatMessage(messages.PROCEDURES_TO_REPORTER);
    Msg.PROCEDURES_TO_STATEMENT = this.props.intl.formatMessage(messages.PROCEDURES_TO_STATEMENT);
    Msg.PROCEDURES_DOCS = this.props.intl.formatMessage(messages.PROCEDURES_DOCS);

    const workspaceConfig = defaultsDeep(
      {},
      this.props.options,
      {
        rtl: this.props.isRtl,
        toolbox: this.props.toolboxXML,
        colours: this.props.theme.getBlockColors(),
        grid: {
          colour: this.props.theme.getBlockColors().gridColor
        }
      },
      Blocks.defaultOptions
    );
    this.workspace = this.ScratchBlocks.inject(this.blocks, workspaceConfig);
    AddonHooks.blocklyWorkspace = this.workspace;

    // Register buttons under new callback keys for creating variables,
    // lists, and procedures from extensions.

    const toolboxWorkspace = this.workspace.getFlyout().getWorkspace();

    const varListButtonCallback = (type) => () =>
      this.ScratchBlocks.Variables.createVariable(this.workspace, null, type);
    const procButtonCallback = () => {
      this.ScratchBlocks.Procedures.createProcedureDefCallback_(this.workspace);
    };

    toolboxWorkspace.registerButtonCallback('MAKE_A_VARIABLE', varListButtonCallback(''));
    toolboxWorkspace.registerButtonCallback('MAKE_A_LIST', varListButtonCallback('list'));
    toolboxWorkspace.registerButtonCallback('MAKE_A_PROCEDURE', procButtonCallback);
    toolboxWorkspace.registerButtonCallback('EXTENSION_CALLBACK', (block) => {
      this.props.vm.handleExtensionButtonPress(block.callbackData_);
    });
    toolboxWorkspace.registerButtonCallback('OPEN_EXTENSION_DOCS', (block) => {
      const docsURI = block.callbackData_;
      const url = new URL(docsURI);
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        window.open(docsURI, '_blank');
      }
    });
    toolboxWorkspace.registerButtonCallback('OPEN_RETURN_DOCS', () => {
      window.open('https://docs.turbowarp.org/return', '_blank');
    });

    // Store the xml of the toolbox that is actually rendered.
    // This is used in componentDidUpdate instead of prevProps, because
    // the xml can change while e.g. on the costumes tab.
    this._renderedToolboxXML = this.props.toolboxXML;

    // we actually never want the workspace to enable "refresh toolbox" - this basically re-renders the
    // entire toolbox every time we reset the workspace.  We call updateToolbox as a part of
    // componentDidUpdate so the toolbox will still correctly be updated
    this.setToolboxRefreshEnabled = this.workspace.setToolboxRefreshEnabled.bind(this.workspace);
    this.workspace.setToolboxRefreshEnabled = () => {
      this.setToolboxRefreshEnabled(false);
    };

    // @todo change this when blockly supports UI events
    addFunctionListener(this.workspace, 'translate', this.onWorkspaceMetricsChange);
    addFunctionListener(this.workspace, 'zoom', this.onWorkspaceMetricsChange);

    this.props.vm.setCompilerOptions({
      warpTimer: true
    });

    this.attachVM();
    this.persistedSheets = this.readPersistedSheets();
    this.registerSheetBridge();
    this.props.vm.runtime.on('PROJECT_LOADED', this.handleProjectLoaded);
    this.workspace.addChangeListener(this.handleWorkspaceChanged);
    // Only update blocks/vm locale when visible to avoid sizing issues
    // If locale changes while not visible it will get handled in didUpdate
    if (this.props.isVisible) {
      this.setLocale();
    }

    // tw: Handle when extensions are added when Blocks isn't mounted
    for (const category of this.props.vm.runtime._blockInfo) {
      this.handleExtensionAdded(category);
    }

    gentlyRequestPersistentStorage();
  }
  shouldComponentUpdate(nextProps, nextState) {
    return (
      this.state.prompt !== nextState.prompt ||
      this.props.isVisible !== nextProps.isVisible ||
      this._renderedToolboxXML !== nextProps.toolboxXML ||
      this.props.extensionLibraryVisible !== nextProps.extensionLibraryVisible ||
      this.props.customProceduresVisible !== nextProps.customProceduresVisible ||
      this.props.locale !== nextProps.locale ||
      this.props.anyModalVisible !== nextProps.anyModalVisible ||
      this.props.stageSize !== nextProps.stageSize ||
      this.props.customStageSize !== nextProps.customStageSize ||
      this.state.sheets !== nextState.sheets ||
      this.state.activeSheetId !== nextState.activeSheetId ||
      this.state.sheetLoading !== nextState.sheetLoading
    );
  }
  componentDidUpdate(prevProps) {
    // If any modals are open, call hideChaff to close z-indexed field editors
    if (this.props.anyModalVisible && !prevProps.anyModalVisible) {
      this.ScratchBlocks.hideChaff();
    }

    // Only rerender the toolbox when the blocks are visible and the xml is
    // different from the previously rendered toolbox xml.
    // Do not check against prevProps.toolboxXML because that may not have been rendered.
    if (this.props.isVisible && this.props.toolboxXML !== this._renderedToolboxXML) {
      this.requestToolboxUpdate();
    }

    if (this.props.isVisible === prevProps.isVisible) {
      if (this.props.stageSize !== prevProps.stageSize || this.props.customStageSize !== prevProps.customStageSize) {
        // force workspace to redraw for the new stage size
        window.dispatchEvent(new Event('resize'));
      }
      return;
    }
    // @todo hack to resize blockly manually in case resize happened while hidden
    // @todo hack to reload the workspace due to gui bug #413
    if (this.props.isVisible) {
      // Scripts tab
      this.workspace.setVisible(true);
      if (prevProps.locale !== this.props.locale || this.props.locale !== this.props.vm.getLocale()) {
        // call setLocale if the locale has changed, or changed while the blocks were hidden.
        // vm.getLocale() will be out of sync if locale was changed while not visible
        this.setLocale();
      } else {
        this.props.vm.refreshWorkspace();
        this.requestToolboxUpdate();
      }

      window.dispatchEvent(new Event('resize'));
    } else {
      this.workspace.setVisible(false);
    }
  }
  componentWillUnmount() {
    this.detachVM();
    this.unmounted = true;
    this.sheetLoadToken += 1;
    this.sheetLoadPromise = null;
    if (this.props.vm.runtime) {
      this.props.vm.runtime.off('PROJECT_LOADED', this.handleProjectLoaded);
    }
    if (this.workspace) {
      this.workspace.removeChangeListener(this.handleWorkspaceChanged);
    }
    this.workspace.dispose();
    clearTimeout(this.toolboxUpdateTimeout);
    workspaceSheetsBridge.getActiveSheetId = null;
    workspaceSheetsBridge.selectSheet = null;

    // Clear the flyout blocks so that they can be recreated on mount.
    this.props.vm.clearFlyoutBlocks();

    AddonHooks.blocklyWorkspace = null;
  }
  requestToolboxUpdate() {
    clearTimeout(this.toolboxUpdateTimeout);
    this.toolboxUpdateTimeout = setTimeout(() => {
      this.updateToolbox();
    }, 0);
  }
  setLocale() {
    this.ScratchBlocks.ScratchMsgs.setLocale(this.props.locale);
    this.props.vm.setLocale(this.props.locale, this.props.messages).then(() => {
      if (this.unmounted) return;
      this.workspace.getFlyout().setRecyclingEnabled(false);
      this.props.vm.refreshWorkspace();
      this.requestToolboxUpdate();
      this.withToolboxUpdates(() => {
        this.workspace.getFlyout().setRecyclingEnabled(true);
      });
    });
  }

  updateToolbox() {
    this.toolboxUpdateTimeout = false;

    const categoryId = this.workspace.toolbox_.getSelectedCategoryId();
    const offset = this.workspace.toolbox_.getCategoryScrollOffset();
    this.workspace.updateToolbox(this.props.toolboxXML);
    this._renderedToolboxXML = this.props.toolboxXML;

    // In order to catch any changes that mutate the toolbox during "normal runtime"
    // (variable changes/etc), re-enable toolbox refresh.
    // Using the setter function will rerender the entire toolbox which we just rendered.
    this.workspace.toolboxRefreshEnabled_ = true;

    const currentCategoryPos = this.workspace.toolbox_.getCategoryPositionById(categoryId);
    const currentCategoryLen = this.workspace.toolbox_.getCategoryLengthById(categoryId);
    if (offset < currentCategoryLen) {
      this.workspace.toolbox_.setFlyoutScrollPos(currentCategoryPos + offset);
    } else {
      this.workspace.toolbox_.setFlyoutScrollPos(currentCategoryPos);
    }

    const queue = this.toolboxUpdateQueue;
    this.toolboxUpdateQueue = [];
    queue.forEach((fn) => fn());
  }

  withToolboxUpdates(fn) {
    // if there is a queued toolbox update, we need to wait
    if (this.toolboxUpdateTimeout) {
      this.toolboxUpdateQueue.push(fn);
    } else {
      fn();
    }
  }

  attachVM() {
    this.workspace.addChangeListener(this.props.vm.blockListener);
    this.flyoutWorkspace = this.workspace.getFlyout().getWorkspace();
    this.flyoutWorkspace.addChangeListener(this.props.vm.flyoutBlockListener);
    this.flyoutWorkspace.addChangeListener(this.props.vm.monitorBlockListener);
    this.props.vm.addListener('SCRIPT_GLOW_ON', this.onScriptGlowOn);
    this.props.vm.addListener('SCRIPT_GLOW_OFF', this.onScriptGlowOff);
    this.props.vm.addListener('BLOCK_GLOW_ON', this.onBlockGlowOn);
    this.props.vm.addListener('BLOCK_GLOW_OFF', this.onBlockGlowOff);
    this.props.vm.addListener('VISUAL_REPORT', this.onVisualReport);
    this.props.vm.addListener('workspaceUpdate', this.onWorkspaceUpdate);
    this.props.vm.addListener('targetsUpdate', this.onTargetsUpdate);
    this.props.vm.addListener('MONITORS_UPDATE', this.handleMonitorsUpdate);
    this.props.vm.addListener('EXTENSION_ADDED', this.handleExtensionAdded);
    this.props.vm.addListener('EXTENSION_REMOVED', this.handleExtensionRemoved);
    this.props.vm.addListener('BLOCKSINFO_UPDATE', this.handleBlocksInfoUpdate);
    this.props.vm.addListener('PERIPHERAL_CONNECTED', this.handleStatusButtonUpdate);
    this.props.vm.removeListener('PERIPHERAL_DISCONNECTED', this.handleStatusButtonUpdate);
  }
  detachVM() {
    this.props.vm.removeListener('SCRIPT_GLOW_ON', this.onScriptGlowOn);
    this.props.vm.removeListener('SCRIPT_GLOW_OFF', this.onScriptGlowOff);
    this.props.vm.removeListener('BLOCK_GLOW_ON', this.onBlockGlowOn);
    this.props.vm.removeListener('BLOCK_GLOW_OFF', this.onBlockGlowOff);
    this.props.vm.removeListener('VISUAL_REPORT', this.onVisualReport);
    this.props.vm.removeListener('workspaceUpdate', this.onWorkspaceUpdate);
    this.props.vm.removeListener('targetsUpdate', this.onTargetsUpdate);
    this.props.vm.removeListener('MONITORS_UPDATE', this.handleMonitorsUpdate);
    this.props.vm.removeListener('EXTENSION_ADDED', this.handleExtensionAdded);
    this.props.vm.removeListener('EXTENSION_REMOVED', this.handleExtensionRemoved);
    this.props.vm.removeListener('BLOCKSINFO_UPDATE', this.handleBlocksInfoUpdate);
    this.props.vm.removeListener('PERIPHERAL_CONNECTED', this.handleStatusButtonUpdate);
    this.props.vm.removeListener('PERIPHERAL_DISCONNECTED', this.handleStatusButtonUpdate);
  }

  updateToolboxBlockValue(id, value) {
    this.withToolboxUpdates(() => {
      const block = this.workspace.getFlyout().getWorkspace().getBlockById(id);
      if (block) {
        block.inputList[0].fieldRow[0].setValue(value);
      }
    });
  }

  onTargetsUpdate() {
    this.syncTargetKeys();
    if (this.props.vm.editingTarget && this.workspace.getFlyout()) {
      ['glide', 'move', 'set'].forEach((prefix) => {
        this.updateToolboxBlockValue(`${prefix}x`, Math.round(this.props.vm.editingTarget.x).toString());
        this.updateToolboxBlockValue(`${prefix}y`, Math.round(this.props.vm.editingTarget.y).toString());
      });
    }
  }
  // 改名不会触发工作区操作，需跟随 targetsUpdate 把已保存的旧名字 key 迁到新名字
  syncTargetKeys() {
    this.props.vm.runtime.targets.forEach((target) => {
      if (!target.isOriginal) return;
      const key = getTargetKey(target);
      const previousKey = this.targetKeys.get(target.id);
      if (previousKey && previousKey !== key) {
        const saved = this.persistedSheets[previousKey];
        if (saved && !this.persistedSheets[key]) this.persistedSheets[key] = saved;
        delete this.persistedSheets[previousKey];
        this.persistSheets();
      }
      this.targetKeys.set(target.id, key);
    });
  }
  onWorkspaceMetricsChange() {
    const target = this.props.vm.editingTarget;
    if (target && target.id) {
      // Dispatch updateMetrics later, since onWorkspaceMetricsChange may be (very indirectly)
      // called from a reducer, i.e. when you create a custom procedure.
      // TODO: Is this a vehement hack?
      setTimeout(() => {
        this.props.updateMetrics({
          targetID: target.id,
          scrollX: this.workspace.scrollX,
          scrollY: this.workspace.scrollY,
          scale: this.workspace.scale
        });
      }, 0);
    }
  }
  onScriptGlowOn(data) {
    this.workspace.glowStack(data.id, true);
  }
  onScriptGlowOff(data) {
    this.workspace.glowStack(data.id, false);
  }
  onBlockGlowOn(data) {
    this.workspace.glowBlock(data.id, true);
  }
  onBlockGlowOff(data) {
    this.workspace.glowBlock(data.id, false);
  }
  onVisualReport(data) {
    this.workspace.reportValue(data.id, data.value);
  }
  getToolboxXML() {
    // Use try/catch because this requires digging pretty deep into the VM
    // Code inside intentionally ignores several error situations (no stage, etc.)
    // Because they would get caught by this try/catch
    try {
      let { editingTarget: target, runtime } = this.props.vm;
      const stage = runtime.getTargetForStage();
      if (!target) target = stage; // If no editingTarget, use the stage

      const stageCostumes = stage.getCostumes();
      const targetCostumes = target.getCostumes();
      const targetSounds = target.getSounds();
      const dynamicBlocksXML = injectExtensionCategoryTheme(
        this.props.vm.runtime.getBlocksXML(target),
        this.props.theme
      );
      return makeToolboxXML(
        false,
        target.isStage,
        target.id,
        dynamicBlocksXML,
        targetCostumes[targetCostumes.length - 1].name,
        stageCostumes[stageCostumes.length - 1].name,
        targetSounds.length > 0 ? targetSounds[targetSounds.length - 1].name : '',
        this.props.theme.getBlockColors()
      );
    } catch {
      return null;
    }
  }
  onWorkspaceUpdate(data) {
    // When we change sprites, update the toolbox to have the new sprite's blocks
    const toolboxXML = this.getToolboxXML();
    if (toolboxXML) {
      this.props.updateToolboxState(toolboxXML);
    }

    const vm = this.props.vm;
    const target = vm.editingTarget;
    if (!target) return;

    if (!this.props.workspaceMetrics.targets[target.id]) {
      this.onWorkspaceMetricsChange();
    }

    if (this.lastLoadedSheetId) {
      this.saveCurrentSheetView();
    }

    const state = this.ensureTargetSheets(target);
    const dom = this.ScratchBlocks.Xml.textToDom(data.xml);
    this.assignUnknownContent(dom, state);
    filterWorkspaceDom(dom, state.blocks[state.activeSheetId], state.comments[state.activeSheetId]);

    this.loadWorkspaceDom(dom, target, state);
  }

  // 切页只从 VM 按当前页顶层 id 序列化，绕过整角色 workspaceUpdate
  loadActiveSheetWorkspace() {
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    if (this.adoptUnknownTopLevel(target, state)) {
      this.persistSheets();
    }
    const dom = this.buildSheetDom(target, state);
    this.loadWorkspaceDom(dom, target, state, false);
  }

  cancelScheduledSheetLoad() {
    this.sheetLoadToken += 1;
    this.sheetLoadPromise = null;
  }

  scheduleSheetLoad() {
    if (this.sheetLoadPromise) return this.sheetLoadPromise;
    this.isLoadingSheet = true;
    this.setState({ sheetLoading: true });
    const token = this.sheetLoadToken;
    this.sheetLoadPromise = new Promise((resolve) => {
      // 先画出标签高亮，再重载画布，避免点击后整段同步重建把首帧也拖住
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (this.unmounted || token !== this.sheetLoadToken) {
            resolve(false);
            return;
          }
          this.sheetLoadPromise = null;
          this.isLoadingSheet = false;
          this.loadActiveSheetWorkspace();
          resolve(true);
        });
      });
    });
    return this.sheetLoadPromise;
  }

  buildSheetDom(target, state) {
    const blockIds = state.blocks[state.activeSheetId];
    const commentIds = state.comments[state.activeSheetId];
    const stageVariables = this.props.vm.runtime.getTargetForStage().variables;
    const localVariables = target.isStage ? {} : target.variables;
    const variablesXml = Object.keys(stageVariables)
      .map((id) => stageVariables[id].toXML())
      .concat(Object.keys(localVariables).map((id) => localVariables[id].toXML(true)))
      .join('');
    const commentsXml = Array.from(commentIds)
      .filter((id) => {
        const comment = target.comments[id];
        return comment && comment.blockId === null;
      })
      .map((id) => target.comments[id].toXML())
      .join('');
    const blocksXml = Array.from(blockIds)
      .filter((id) => {
        const block = target.blocks._blocks[id];
        return block && block.topLevel;
      })
      .map((id) => target.blocks.blockToXML(id, target.comments))
      .join('');
    return this.ScratchBlocks.Xml.textToDom(
      `<xml xmlns="http://www.w3.org/1999/xhtml"><variables>${variablesXml}</variables>${commentsXml}${blocksXml}</xml>`
    );
  }

  adoptUnknownTopLevel(target, state) {
    let knownBlockCount = 0;
    state.sheets.forEach(({ id }) => {
      knownBlockCount += state.blocks[id].size;
    });
    let changed = false;
    // 常见情况下所有顶层块都已归属，按成员总数 O(1) 跳过全量扫描
    if (knownBlockCount !== target.blocks._scripts.length) {
      const knownBlocks = new Set();
      state.sheets.forEach(({ id }) => {
        state.blocks[id].forEach((blockId) => {
          const block = target.blocks._blocks[blockId];
          if (block && block.topLevel) {
            knownBlocks.add(blockId);
          } else {
            state.blocks[id].delete(blockId);
            changed = true;
          }
        });
      });
      target.blocks._scripts.forEach((blockId) => {
        if (!knownBlocks.has(blockId)) {
          state.blocks[state.activeSheetId].add(blockId);
          changed = true;
        }
      });
    }
    const knownComments = new Set();
    state.sheets.forEach(({ id }) => {
      state.comments[id].forEach((commentId) => {
        const comment = target.comments[commentId];
        if (comment && comment.blockId === null) {
          knownComments.add(commentId);
        } else {
          state.comments[id].delete(commentId);
          changed = true;
        }
      });
    });
    Object.keys(target.comments).forEach((commentId) => {
      const comment = target.comments[commentId];
      if (comment.blockId === null && !knownComments.has(commentId)) {
        state.comments[state.activeSheetId].add(commentId);
        changed = true;
      }
    });
    return changed;
  }

  loadWorkspaceDom(dom, target, state, emitProjectChanged = true) {
    const vm = this.props.vm;
    this.sheetLoadToken += 1;
    this.sheetLoadPromise = null;

    // emit耗时过长，因此进行抑制 #8
    if (emitProjectChanged) target.blocks.suppressProjectChanged();

    // Remove and reattach the workspace listener (but allow flyout events)
    this.workspace.removeChangeListener(vm.blockListener);

    // 隐藏SVG容器避免clear期间频繁触发浏览器回流
    const svgGroup = this.workspace.svgGroup_;
    const previousDisplay = svgGroup ? svgGroup.style.display : '';
    if (svgGroup) {
      svgGroup.style.display = 'none';
    }

    this.isLoadingSheet = true;
    try {
      this.ScratchBlocks.Xml.clearWorkspaceAndLoadFromXml(dom, this.workspace);
    } catch (error) {
      // The workspace is likely incomplete. What did update should be
      // functional.
      //
      // Instead of throwing the error, by logging it and continuing as
      // normal lets the other workspace update processes complete in the
      // gui and vm, which lets the vm run even if the workspace is
      // incomplete. Throwing the error would keep things like setting the
      // correct editing target from happening which can interfere with
      // some blocks and processes in the vm.
      if (error.message) {
        error.message = `Workspace Update Error: ${error.message}`;
      }
      log.error(error);
    } finally {
      // 恢复SVG显示
      if (svgGroup) {
        svgGroup.style.display = previousDisplay || '';
      }
      // Blockly 事件走 setTimeout 异步派发；在 vm.blockListener 挂回前冲掉，否则别的页的积木会被当成删除同步给 VM
      this.ScratchBlocks.Events.fireNow_();
      this.isLoadingSheet = false;
    }

    this.workspace.addChangeListener(vm.blockListener);
    if (emitProjectChanged) target.blocks.resumeProjectChanged();

    this.lastLoadedTargetId = target.id;
    this.lastLoadedSheetId = state.activeSheetId;
    this.restoreSheetView(target.id, state.activeSheetId);

    // Clear the undo state of the workspace since this is a
    // fresh workspace and we don't want any changes made to another sprites
    // workspace to be 'undone' here.
    this.workspace.clearUndo();
    this.applyMoveMenuToBlocks();
    this.syncTabsState(state);
    this.setState({ sheetLoading: false });
  }

  readPersistedSheets() {
    const metadata = this.props.vm.runtime.getProjectMetadata();
    const custom = metadata && metadata.custom;
    return (custom && custom[SHEETS_METADATA_KEY]) || {};
  }

  handleProjectLoaded() {
    this.sheetData.clear();
    this.sheetViews.clear();
    this.targetKeys.clear();
    this.persistedSheets = this.readPersistedSheets();
    this.lastLoadedTargetId = null;
    this.lastLoadedSheetId = null;
    const target = this.props.vm.editingTarget;
    if (!target) {
      this.setState({ sheets: [], activeSheetId: null });
      return;
    }
    // 加载项目时 VM 先发 workspaceUpdate 再发 PROJECT_LOADED，这次按新元数据重新加载
    const state = this.ensureTargetSheets(target);
    this.syncTabsState(state);
    this.loadActiveSheetWorkspace();
  }

  getDefaultSheetName(number) {
    return this.props.intl.formatMessage(sheetMessages.defaultName, { number });
  }

  getMainSheetName() {
    return this.props.intl.formatMessage(sheetMessages.mainSheetName);
  }

  ensureTargetSheets(target) {
    if (this.sheetData.has(target.id)) return this.sheetData.get(target.id);
    const mainSheet = { id: generateSheetId(), name: this.getMainSheetName() };
    const saved = this.persistedSheets[getTargetKey(target)];
    const state = restoreTargetState(saved, mainSheet);
    state.sheets[0].name = this.getMainSheetName();
    this.sheetData.set(target.id, state);
    return state;
  }

  hasCustomSheetState(state) {
    return state.sheets.length > 1;
  }

  persistSheets() {
    const runtime = this.props.vm.runtime;
    const liveKeys = new Set();
    runtime.targets.forEach((target) => {
      if (target.isOriginal) liveKeys.add(getTargetKey(target));
    });
    const data = {};
    Object.keys(this.persistedSheets).forEach((key) => {
      if (liveKeys.has(key)) data[key] = this.persistedSheets[key];
    });
    this.sheetData.forEach((state, targetId) => {
      const target = runtime.getTargetById(targetId);
      if (!target) return;
      const key = getTargetKey(target);
      if (this.hasCustomSheetState(state)) {
        data[key] = serializeTargetState(state);
      } else {
        delete data[key];
      }
    });
    this.persistedSheets = data;
    if (Object.keys(data).length > 0) {
      runtime.addCustomEntrie(SHEETS_METADATA_KEY, data);
    } else {
      runtime.removeCustomEntrie(SHEETS_METADATA_KEY);
    }
  }

  saveCurrentSheetView() {
    if (!this.workspace || !this.lastLoadedTargetId || !this.lastLoadedSheetId) return;
    this.setSheetView(this.lastLoadedTargetId, this.lastLoadedSheetId, {
      scrollX: this.workspace.scrollX,
      scrollY: this.workspace.scrollY,
      scale: this.workspace.scale
    });
  }

  restoreSheetView(targetId, sheetId) {
    let view = this.getSheetView(targetId, sheetId);
    if (!view && this.props.workspaceMetrics.targets[targetId]) {
      view = this.props.workspaceMetrics.targets[targetId];
    }
    if (!view) return;
    this.workspace.scrollX = view.scrollX;
    this.workspace.scrollY = view.scrollY;
    this.workspace.scale = view.scale;
    this.workspace.resize();
  }

  setSheetView(targetId, sheetId, view) {
    if (!this.sheetViews.has(targetId)) this.sheetViews.set(targetId, new Map());
    this.sheetViews.get(targetId).set(sheetId, view);
  }

  getSheetView(targetId, sheetId) {
    const views = this.sheetViews.get(targetId);
    return views ? views.get(sheetId) : null;
  }

  removeSheetView(targetId, sheetId) {
    const views = this.sheetViews.get(targetId);
    if (views) views.delete(sheetId);
  }

  registerSheetBridge() {
    workspaceSheetsBridge.getActiveSheetId = () => {
      const target = this.props.vm.editingTarget;
      if (!target) return null;
      const state = this.ensureTargetSheets(target);
      return state.activeSheetId === state.sheets[0].id ? MAIN_SHEET_REF : state.activeSheetId;
    };
    workspaceSheetsBridge.selectSheet = (sheetId) => {
      const target = this.props.vm.editingTarget;
      if (!target) return Promise.resolve(false);
      const state = this.ensureTargetSheets(target);
      const resolvedId = sheetId === MAIN_SHEET_REF ? state.sheets[0].id : sheetId;
      if (!state.sheets.some((sheet) => sheet.id === resolvedId)) return Promise.resolve(false);
      return this.handleSelectSheet(resolvedId);
    };
  }
  syncTabsState(state, force = false) {
    const sheets = state.sheets.map(({ id, name }) => ({ id, name }));
    const sameSheets =
      this.state.sheets.length === sheets.length &&
      this.state.sheets.every((sheet, index) => sheet.id === sheets[index].id && sheet.name === sheets[index].name);
    if (!force && sameSheets && this.state.activeSheetId === state.activeSheetId) return;
    this.setState({ sheets, activeSheetId: state.activeSheetId });
  }

  assignUnknownContent(dom, state) {
    const { blocks, comments } = collectTopLevelIds(dom);
    const knownBlocks = new Set();
    const knownComments = new Set();
    state.sheets.forEach(({ id }) => {
      state.blocks[id].forEach((blockId) => knownBlocks.add(blockId));
      state.comments[id].forEach((commentId) => knownComments.add(commentId));
    });
    blocks.forEach((blockId) => {
      if (!knownBlocks.has(blockId)) {
        state.blocks[state.activeSheetId].add(blockId);
      }
    });
    comments.forEach((commentId) => {
      if (!knownComments.has(commentId)) {
        state.comments[state.activeSheetId].add(commentId);
      }
    });
  }

  handleWorkspaceChanged(event) {
    if (this.isLoadingSheet || !this.workspace) return;
    if (event && event.type === this.ScratchBlocks.Events.UI) return;
    const vm = this.props.vm;
    const target = vm && vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    const activeSheetId = state.activeSheetId;
    const topBlocks = new Set(
      this.workspace
        .getTopBlocks(true)
        .filter((block) => !block.isInsertionMarker())
        .map((block) => block.id)
    );
    const topComments = new Set(this.workspace.getTopComments(true).map((comment) => comment.id));
    let changed =
      !setsEqual(state.blocks[activeSheetId], topBlocks) || !setsEqual(state.comments[activeSheetId], topComments);
    state.blocks[activeSheetId] = topBlocks;
    state.comments[activeSheetId] = topComments;
    state.sheets.forEach(({ id }) => {
      if (id === activeSheetId) return;
      topBlocks.forEach((blockId) => {
        if (state.blocks[id].delete(blockId)) changed = true;
      });
      topComments.forEach((commentId) => {
        if (state.comments[id].delete(commentId)) changed = true;
      });
    });
    if (changed) {
      this.persistSheets();
      this.applyMoveMenuToBlocks();
    }
  }

  applyMoveMenuToBlocks() {
    if (!this.workspace) return;
    this.workspace.getAllBlocks().forEach((block) => this.attachMoveMenu(block));
  }

  attachMoveMenu(block) {
    if (block.workspaceTabsMenuAttached) return;
    block.workspaceTabsMenuAttached = true;
    const previousMenu = block.customContextMenu;
    block.customContextMenu = (menuOptions) => {
      if (previousMenu) previousMenu.call(block, menuOptions);
      this.appendMoveMenuOptions(block, menuOptions);
    };
  }

  appendMoveMenuOptions(block, menuOptions) {
    if (block.isInFlyout || block.getParent()) return;
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    const submenu = [];
    state.sheets.forEach((sheet) => {
      if (sheet.id === state.activeSheetId) return;
      const sheetName = sheet.id === state.sheets[0].id ? this.getMainSheetName() : sheet.name;
      submenu.push({
        text: sheetName,
        callback: () => this.moveScriptToSheet(block.id, sheet.id)
      });
    });
    if (!submenu.length) return;
    menuOptions.push({
      text: this.props.intl.formatMessage(sheetMessages.moveToSheetGroup),
      enabled: true,
      callback: () => {},
      submenu
    });
  }

  moveScriptToSheet(blockId, sheetId) {
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    if (!state.blocks[sheetId]) return;
    state.sheets.forEach(({ id }) => state.blocks[id].delete(blockId));
    state.blocks[sheetId].add(blockId);
    this.persistSheets();
    this.loadActiveSheetWorkspace();
  }

  nextSheetName(state) {
    let number = 1;
    while (state.sheets.some((sheet) => sheet.name === this.getDefaultSheetName(number))) number += 1;
    return this.getDefaultSheetName(number);
  }

  handleAddSheet() {
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    const sheetId = generateSheetId();
    state.sheets.push({ id: sheetId, name: this.nextSheetName(state) });
    state.blocks[sheetId] = new Set();
    state.comments[sheetId] = new Set();
    this.saveCurrentSheetView();
    this.setSheetView(target.id, sheetId, { scrollX: 0, scrollY: 0, scale: this.workspace.scale });
    state.activeSheetId = sheetId;
    this.persistSheets();
    this.syncTabsState(state);
    this.scheduleSheetLoad();
  }

  handleSelectSheet(sheetId) {
    const target = this.props.vm.editingTarget;
    if (!target) return Promise.resolve(false);
    const state = this.ensureTargetSheets(target);
    if (state.activeSheetId === sheetId) return Promise.resolve(true);
    // 还在等重载时切回仍在显示的页，直接取消重载
    if (this.sheetLoadPromise && this.lastLoadedTargetId === target.id && this.lastLoadedSheetId === sheetId) {
      this.cancelScheduledSheetLoad();
      state.activeSheetId = sheetId;
      this.persistSheets();
      this.isLoadingSheet = false;
      this.syncTabsState(state, true);
      this.setState({ sheetLoading: false });
      return Promise.resolve(true);
    }
    this.saveCurrentSheetView();
    state.activeSheetId = sheetId;
    this.persistSheets();
    this.syncTabsState(state);
    return this.scheduleSheetLoad();
  }

  handleRenameSheet(sheetId, name) {
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    if (sheetId === state.sheets[0].id) return;
    const sheet = state.sheets.find((item) => item.id === sheetId);
    if (!sheet || !name || sheet.name === name) return;
    sheet.name = name;
    this.persistSheets();
    this.syncTabsState(state);
  }

  sheetHasContent(sheetId) {
    const target = this.props.vm.editingTarget;
    if (!target) return false;
    const state = this.ensureTargetSheets(target);
    const blockIds = state.blocks[sheetId];
    if (blockIds && Array.from(blockIds).some((blockId) => target.blocks.getBlock(blockId))) return true;
    const commentIds = state.comments[sheetId];
    return Boolean(commentIds && Array.from(commentIds).some((commentId) => target.comments[commentId]));
  }

  deleteSheetContent(target, state, sheetId) {
    const runtime = this.props.vm.runtime;
    state.blocks[sheetId].forEach((blockId) => {
      if (!target.blocks.getBlock(blockId)) return;
      runtime.quietGlow(blockId);
      target.blocks.deleteBlock(blockId, false);
    });
    state.comments[sheetId].forEach((commentId) => {
      delete target.comments[commentId];
    });
    Object.keys(target.comments).forEach((commentId) => {
      const comment = target.comments[commentId];
      if (comment.blockId && !target.blocks.getBlock(comment.blockId)) delete target.comments[commentId];
    });
    target.blocks.resetCache();
    target.blocks.emitProjectChanged();
  }

  handleDeleteSheet(sheetId, mode) {
    const target = this.props.vm.editingTarget;
    if (!target) return;
    const state = this.ensureTargetSheets(target);
    const index = state.sheets.findIndex((sheet) => sheet.id === sheetId);
    if (index <= 0) return;
    const wasActive = state.activeSheetId === sheetId;
    const mainSheetId = state.sheets[0].id;
    if (mode === 'merge') {
      state.blocks[sheetId].forEach((blockId) => state.blocks[mainSheetId].add(blockId));
      state.comments[sheetId].forEach((commentId) => state.comments[mainSheetId].add(commentId));
    } else {
      this.deleteSheetContent(target, state, sheetId);
    }
    delete state.blocks[sheetId];
    delete state.comments[sheetId];
    state.sheets.splice(index, 1);
    this.removeSheetView(target.id, sheetId);
    if (wasActive) {
      state.activeSheetId = state.sheets[index - 1].id;
    }
    this.persistSheets();
    if (wasActive || (mode === 'merge' && state.activeSheetId === mainSheetId)) {
      this.loadActiveSheetWorkspace();
    } else {
      this.syncTabsState(state);
    }
  }
  handleMonitorsUpdate(monitors) {
    // Update the checkboxes of the relevant monitors.
    // TODO: What about monitors that have fields? See todo in scratch-vm blocks.js changeBlock:
    // https://github.com/LLK/scratch-vm/blob/2373f9483edaf705f11d62662f7bb2a57fbb5e28/src/engine/blocks.js#L569-L576
    const flyout = this.workspace.getFlyout();
    for (const monitor of monitors.values()) {
      const blockId = monitor.get('id');
      const isVisible = monitor.get('visible');
      flyout.setCheckboxState(blockId, isVisible);
      // We also need to update the isMonitored flag for this block on the VM, since it's used to determine
      // whether the checkbox is activated or not when the checkbox is re-displayed (e.g. local variables/blocks
      // when switching between sprites).
      const block = this.props.vm.runtime.monitorBlocks.getBlock(blockId);
      if (block) {
        block.isMonitored = isVisible;
      }
    }
  }
  handleExtensionAdded(categoryInfo) {
    const defineBlocks = (blockInfoArray) => {
      if (blockInfoArray && blockInfoArray.length > 0) {
        const staticBlocksJson = [];
        const dynamicBlocksInfo = [];
        blockInfoArray.forEach((blockInfo) => {
          if (blockInfo.info && blockInfo.info.isDynamic) {
            dynamicBlocksInfo.push(blockInfo);
          } else if (blockInfo.json) {
            staticBlocksJson.push(injectExtensionBlockTheme(blockInfo.json, this.props.theme));
          }
          // otherwise it's a non-block entry such as '---'
        });

        this.ScratchBlocks.defineBlocksWithJsonArray(staticBlocksJson);
        dynamicBlocksInfo.forEach((blockInfo) => {
          // This is creating the block factory / constructor -- NOT a specific instance of the block.
          // The factory should only know static info about the block: the category info and the opcode.
          // Anything else will be picked up from the XML attached to the block instance.
          const extendedOpcode = `${categoryInfo.id}_${blockInfo.info.opcode}`;
          const blockDefinition = defineDynamicBlock(
            this.ScratchBlocks,
            categoryInfo,
            blockInfo,
            extendedOpcode,
            this.props.theme
          );
          this.ScratchBlocks.Blocks[extendedOpcode] = blockDefinition;
        });
      }
    };

    // scratch-blocks implements a menu or custom field as a special kind of block ("shadow" block)
    // these actually define blocks and MUST run regardless of the UI state
    defineBlocks(
      Object.getOwnPropertyNames(categoryInfo.customFieldTypes).map(
        (fieldTypeName) => categoryInfo.customFieldTypes[fieldTypeName].scratchBlocksDefinition
      )
    );
    defineBlocks(categoryInfo.menus);
    defineBlocks(categoryInfo.blocks);

    // Update the toolbox with new blocks if possible
    const toolboxXML = this.getToolboxXML();
    if (toolboxXML) {
      this.props.updateToolboxState(toolboxXML);
    }
  }
  handleBlocksInfoUpdate(categoryInfo) {
    // @todo Later we should replace this to avoid all the warnings from redefining blocks.
    this.handleExtensionAdded(categoryInfo);
  }
  handleExtensionRemoved(data) {
    this.props.vm.refreshWorkspace();
    this.props.vm.emitWorkspaceUpdate();
    const toolboxXML = this.getToolboxXML();
    if (toolboxXML) {
      this.props.updateToolboxState(toolboxXML);
    }
  }
  handleCategorySelected(categoryId) {
    const extension = extensionData.find((ext) => ext.extensionId === categoryId);
    if (extension && extension.launchPeripheralConnectionFlow) {
      this.handleConnectionModalStart(categoryId);
    }

    this.withToolboxUpdates(() => {
      this.workspace.toolbox_.setSelectedCategoryById(categoryId);
    });
  }
  setBlocks(blocks) {
    this.blocks = blocks;
  }
  handlePromptStart(message, defaultValue, callback, optTitle, optVarType) {
    const p = { prompt: { callback, message, defaultValue } };
    p.prompt.title = optTitle ? optTitle : this.ScratchBlocks.Msg.VARIABLE_MODAL_TITLE;
    p.prompt.varType = typeof optVarType === 'string' ? optVarType : this.ScratchBlocks.SCALAR_VARIABLE_TYPE;
    p.prompt.showVariableOptions = // This flag means that we should show variable/list options about scope
      optVarType !== this.ScratchBlocks.BROADCAST_MESSAGE_VARIABLE_TYPE &&
      p.prompt.title !== this.ScratchBlocks.Msg.RENAME_VARIABLE_MODAL_TITLE &&
      p.prompt.title !== this.ScratchBlocks.Msg.RENAME_LIST_MODAL_TITLE;
    p.prompt.showCloudOption = optVarType === this.ScratchBlocks.SCALAR_VARIABLE_TYPE && this.props.canUseCloud;
    this.setState(p);
  }
  handleConnectionModalStart(extensionId) {
    this.props.onOpenConnectionModal(extensionId);
  }
  handleStatusButtonUpdate() {
    this.ScratchBlocks.refreshStatusButtons(this.workspace);
  }
  handleOpenSoundRecorder() {
    this.props.onOpenSoundRecorder();
  }

  /*
   * Pass along information about proposed name and variable options (scope and isCloud)
   * and additional potentially conflicting variable names from the VM
   * to the variable validation prompt callback used in scratch-blocks.
   */
  handlePromptCallback(input, variableOptions) {
    this.state.prompt.callback(
      input,
      this.props.vm.runtime.getAllVarNamesOfType(this.state.prompt.varType),
      variableOptions
    );
    this.handlePromptClose();
  }
  handlePromptClose() {
    this.setState({ prompt: null });
  }
  handleCustomProceduresClose(data) {
    this.props.onRequestCloseCustomProcedures(data);
    const ws = this.workspace;
    ws.refreshToolboxSelection_();
    ws.toolbox_.scrollToCategoryById('myBlocks');
  }
  handleDrop(dragInfo) {
    fetch(dragInfo.payload.bodyUrl)
      .then((response) => response.json())
      .then((payload) => {
        // based on https://github.com/ScratchAddons/ScratchAddons/pull/7028
        const topBlock = findTopBlock(payload);
        if (topBlock) {
          const metrics = this.props.workspaceMetrics.targets[this.props.vm.editingTarget.id];
          if (metrics) {
            const { x, y } = dragInfo.currentOffset;
            const { left, right } = this.workspace.scrollbar.hScroll.outerSvg_.getBoundingClientRect();
            const { top } = this.workspace.scrollbar.vScroll.outerSvg_.getBoundingClientRect();
            topBlock.x = (this.props.isRtl ? metrics.scrollX - x + right : -metrics.scrollX + x - left) / metrics.scale;
            topBlock.y = (-metrics.scrollY - top + y) / metrics.scale;
          }
        }
        return this.props.vm.shareBlocksToTarget(payload, this.props.vm.editingTarget.id);
      })
      .then(() => {
        this.props.vm.refreshWorkspace();
        this.updateToolbox(); // To show new variables/custom blocks
      });
  }
  handleEnableProcedureReturns() {
    this.workspace.enableProcedureReturns();
    this.requestToolboxUpdate();
  }
  render() {
    /* eslint-disable no-unused-vars */
    const {
      anyModalVisible,
      canUseCloud,
      customStageSize,
      customProceduresVisible,
      extensionLibraryVisible,
      options,
      stageSize,
      vm,
      isRtl,
      isVisible,
      onActivateColorPicker,
      onOpenConnectionModal,
      onOpenSoundRecorder,
      onOpenCustomExtensionModal,
      reduxOnOpenCustomExtensionModal,
      updateToolboxState,
      onActivateCustomProcedures,
      onRequestCloseExtensionLibrary,
      onRequestCloseCustomProcedures,
      toolboxXML,
      updateMetrics: updateMetricsProp,
      useCatBlocks,
      workspaceMetrics,
      ...props
    } = this.props;
    /* eslint-enable no-unused-vars */
    return (
      <React.Fragment>
        <DroppableBlocks componentRef={this.setBlocks} onDrop={this.handleDrop} {...props} />
        <WorkspaceTabs
          sheets={this.state.sheets}
          activeSheetId={this.state.activeSheetId}
          loading={this.state.sheetLoading}
          hasSheetContent={this.sheetHasContent}
          onAdd={this.handleAddSheet}
          onDelete={this.handleDeleteSheet}
          onRename={this.handleRenameSheet}
          onSelect={this.handleSelectSheet}
        />
        {this.state.prompt ? (
          <Prompt
            defaultValue={this.state.prompt.defaultValue}
            isStage={vm.runtime.getEditingTarget().isStage}
            showListMessage={this.state.prompt.varType === this.ScratchBlocks.LIST_VARIABLE_TYPE}
            label={this.state.prompt.message}
            showCloudOption={this.state.prompt.showCloudOption}
            showVariableOptions={this.state.prompt.showVariableOptions}
            title={this.state.prompt.title}
            vm={vm}
            onCancel={this.handlePromptClose}
            onOk={this.handlePromptCallback}
          />
        ) : null}
        {extensionLibraryVisible ? (
          <ExtensionLibrary
            vm={vm}
            onCategorySelected={this.handleCategorySelected}
            onEnableProcedureReturns={this.handleEnableProcedureReturns}
            onRequestClose={onRequestCloseExtensionLibrary}
            onOpenCustomExtensionModal={onOpenCustomExtensionModal || reduxOnOpenCustomExtensionModal}
          />
        ) : null}
        {customProceduresVisible ? (
          <CustomProcedures
            options={{
              media: options.media
            }}
            onRequestClose={this.handleCustomProceduresClose}
          />
        ) : null}
      </React.Fragment>
    );
  }
}

Blocks.propTypes = {
  intl: intlShape,
  anyModalVisible: PropTypes.bool,
  canUseCloud: PropTypes.bool,
  customStageSize: PropTypes.shape({
    width: PropTypes.number,
    height: PropTypes.number
  }),
  customProceduresVisible: PropTypes.bool,
  extensionLibraryVisible: PropTypes.bool,
  isRtl: PropTypes.bool,
  isVisible: PropTypes.bool,
  locale: PropTypes.string.isRequired,
  messages: PropTypes.objectOf(PropTypes.string),
  onActivateColorPicker: PropTypes.func,
  onActivateCustomProcedures: PropTypes.func,
  onOpenConnectionModal: PropTypes.func,
  onOpenSoundRecorder: PropTypes.func,
  onOpenCustomExtensionModal: PropTypes.func,
  reduxOnOpenCustomExtensionModal: PropTypes.func,
  onRequestCloseCustomProcedures: PropTypes.func,
  onRequestCloseExtensionLibrary: PropTypes.func,
  options: PropTypes.shape({
    media: PropTypes.string,
    zoom: PropTypes.shape({
      controls: PropTypes.bool,
      wheel: PropTypes.bool,
      startScale: PropTypes.number
    }),
    comments: PropTypes.bool,
    collapse: PropTypes.bool
  }),
  stageSize: PropTypes.oneOf(Object.keys(STAGE_DISPLAY_SIZES)).isRequired,
  theme: PropTypes.instanceOf(Theme),
  toolboxXML: PropTypes.string,
  updateMetrics: PropTypes.func,
  updateToolboxState: PropTypes.func,
  useCatBlocks: PropTypes.bool,
  vm: PropTypes.instanceOf(VM).isRequired,
  workspaceMetrics: PropTypes.shape({
    targets: PropTypes.objectOf(PropTypes.object)
  })
};

Blocks.defaultOptions = {
  zoom: {
    controls: true,
    wheel: true,
    startScale: BLOCKS_DEFAULT_SCALE
  },
  grid: {
    spacing: 40,
    length: 2,
    colour: '#ddd'
  },
  comments: true,
  collapse: false,
  sounds: false
};

Blocks.defaultProps = {
  isVisible: true,
  options: Blocks.defaultOptions,
  theme: Theme.light
};

const mapStateToProps = (state) => ({
  anyModalVisible:
    Object.keys(state.scratchGui.modals).some((key) => state.scratchGui.modals[key]) ||
    state.scratchGui.mode.isFullScreen,
  customStageSize: state.scratchGui.customStageSize,
  extensionLibraryVisible: state.scratchGui.modals.extensionLibrary,
  isRtl: state.locales.isRtl,
  locale: state.locales.locale,
  messages: state.locales.messages,
  toolboxXML: state.scratchGui.toolbox.toolboxXML,
  customProceduresVisible: state.scratchGui.customProcedures.active,
  workspaceMetrics: state.scratchGui.workspaceMetrics,
  useCatBlocks: isTimeTravel2020(state)
});

const mapDispatchToProps = (dispatch) => ({
  onActivateColorPicker: (callback) => dispatch(activateColorPicker(callback)),
  onActivateCustomProcedures: (data, callback) => dispatch(activateCustomProcedures(data, callback)),
  onOpenConnectionModal: (id) => {
    dispatch(setConnectionModalExtensionId(id));
    dispatch(openConnectionModal());
  },
  onOpenSoundRecorder: () => {
    dispatch(activateTab(SOUNDS_TAB_INDEX));
    dispatch(openSoundRecorder());
  },
  reduxOnOpenCustomExtensionModal: () => dispatch(openCustomExtensionModal()),
  onRequestCloseExtensionLibrary: () => {
    dispatch(closeExtensionLibrary());
  },
  onRequestCloseCustomProcedures: (data) => {
    dispatch(deactivateCustomProcedures(data));
  },
  updateToolboxState: (toolboxXML) => {
    dispatch(updateToolbox(toolboxXML));
  },
  updateMetrics: (metrics) => {
    dispatch(updateMetrics(metrics));
  }
});

export default injectIntl(
  errorBoundaryHOC('Blocks')(connect(mapStateToProps, mapDispatchToProps)(LoadScratchBlocksHOC(Blocks)))
);
