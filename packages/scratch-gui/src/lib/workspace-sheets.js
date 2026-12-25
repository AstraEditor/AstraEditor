// 工作区多标签的数据归属：一个角色一份 blocks，工作区只是顶层脚本与顶层注释的分组视图

const SHEETS_METADATA_KEY = 'workspaceSheets';

// target.id 读档后会重新生成，持久化只能用角色身份
function getTargetKey(target) {
  return target.isStage ? 'stage' : `sprite:${target.getName()}`;
}

function generateSheetId() {
  return `sheet_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function restoreTargetState(saved, mainSheet) {
  const savedSheets =
    saved && Array.isArray(saved.sheets)
      ? saved.sheets.filter((sheet) => sheet && typeof sheet.id === 'string' && typeof sheet.name === 'string')
      : [];
  if (savedSheets.length === 0) {
    return {
      sheets: [mainSheet],
      activeSheetId: mainSheet.id,
      blocks: { [mainSheet.id]: new Set() },
      comments: { [mainSheet.id]: new Set() }
    };
  }

  const sheets = savedSheets.map(({ id, name }) => ({ id, name }));
  const blocks = {};
  const comments = {};
  sheets.forEach(({ id }) => {
    const savedBlocks = saved.blocks && Array.isArray(saved.blocks[id]) ? saved.blocks[id] : [];
    const savedComments = saved.comments && Array.isArray(saved.comments[id]) ? saved.comments[id] : [];
    blocks[id] = new Set(savedBlocks);
    comments[id] = new Set(savedComments);
  });
  const activeSheetId = sheets.some((sheet) => sheet.id === saved.active) ? saved.active : sheets[0].id;
  return { sheets, activeSheetId, blocks, comments };
}

function serializeTargetState(state) {
  const blocks = {};
  const comments = {};
  state.sheets.forEach(({ id }) => {
    blocks[id] = Array.from(state.blocks[id] || []);
    comments[id] = Array.from(state.comments[id] || []);
  });
  return {
    sheets: state.sheets.map(({ id, name }) => ({ id, name })),
    active: state.activeSheetId,
    blocks,
    comments
  };
}

// 从整角色的 workspace XML 里取顶层积木与顶层注释的 id
function collectTopLevelIds(dom) {
  const blocks = [];
  const comments = [];
  Array.from(dom.children).forEach((child) => {
    const tagName = child.localName;
    if (tagName === 'block' || tagName === 'shadow') {
      blocks.push(child.getAttribute('id'));
    } else if (tagName === 'comment') {
      comments.push(child.getAttribute('id'));
    }
  });
  return { blocks, comments };
}

// 只保留给定工作区拥有的顶层节点；<variables> 属于角色级数据，每页都全量保留
function filterWorkspaceDom(dom, blockIds, commentIds) {
  Array.from(dom.children).forEach((child) => {
    const tagName = child.localName;
    if (tagName === 'variables') return;
    const id = child.getAttribute('id');
    if (tagName === 'comment') {
      if (!commentIds.has(id)) dom.removeChild(child);
    } else if (tagName === 'block' || tagName === 'shadow') {
      if (!blockIds.has(id)) dom.removeChild(child);
    }
  });
  return dom;
}

function setsEqual(first, second) {
  if (first.size !== second.size) return false;
  for (const value of first) {
    if (!second.has(value)) return false;
  }
  return true;
}

export {
  SHEETS_METADATA_KEY,
  getTargetKey,
  generateSheetId,
  restoreTargetState,
  serializeTargetState,
  collectTopLevelIds,
  filterWorkspaceDom,
  setsEqual
};
