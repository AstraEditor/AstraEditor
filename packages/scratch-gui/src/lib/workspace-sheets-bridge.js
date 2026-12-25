// 插件访问多工作区的桥，由 blocks 容器挂载时注册
const workspaceSheetsBridge = {
  getActiveSheetId: null,
  selectSheet: null
};

export default workspaceSheetsBridge;
