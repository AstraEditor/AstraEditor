import { defineMessages } from 'react-intl';

export default defineMessages({
  mainSheetName: {
    id: 'tw.workspaceTabs.mainSheetName',
    defaultMessage: 'Main Script Area',
    description: 'Name of the fixed main workspace page tab'
  },
  defaultName: {
    id: 'tw.workspaceTabs.defaultName',
    defaultMessage: 'Script Area {number}',
    description: 'Default name for a new workspace page'
  },
  addSheet: {
    id: 'tw.workspaceTabs.add',
    defaultMessage: 'New Script Area',
    description: 'Button to add a new workspace page'
  },
  renameSheet: {
    id: 'tw.workspaceTabs.rename',
    defaultMessage: 'Rename',
    description: 'Context menu item to rename a workspace page'
  },
  deleteSheet: {
    id: 'tw.workspaceTabs.delete',
    defaultMessage: 'Delete',
    description: 'Context menu item to delete a workspace page'
  },
  deleteConfirmTitle: {
    id: 'tw.workspaceTabs.deleteConfirmTitle',
    defaultMessage: 'Delete Script Area',
    description: 'Title of the delete workspace confirmation modal'
  },
  deleteConfirmMessage: {
    id: 'tw.workspaceTabs.deleteConfirmMessage',
    defaultMessage:
      'Script Area "{name}" still contains scripts or comments. Merge it into the main Script Area or delete everything?',
    description: 'Ask what to do with the contents of a non-empty workspace page being deleted'
  },
  cancel: {
    id: 'tw.workspaceTabs.cancel',
    defaultMessage: 'Cancel',
    description: 'Cancel button in the delete workspace confirmation modal'
  },
  mergeToMain: {
    id: 'tw.workspaceTabs.mergeToMain',
    defaultMessage: 'Merge into main Script Area',
    description: 'Merge a deleted workspace page into the main workspace'
  },
  deleteAll: {
    id: 'tw.workspaceTabs.deleteAll',
    defaultMessage: 'Delete all',
    description: 'Delete all scripts and comments of a workspace page'
  },
  moveToSheetGroup: {
    id: 'tw.workspaceTabs.moveToSheetGroup',
    defaultMessage: 'Move to Script Area',
    description: 'Context menu item that opens a submenu of workspace pages to move a script to'
  },
  loadingSheet: {
    id: 'tw.workspaceTabs.loading',
    defaultMessage: 'Loading…',
    description: 'Overlay shown over the blocks canvas while a workspace page is loading'
  }
});
