import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import { useIntl } from 'react-intl';

import DeleteSheetModal from './delete-sheet-modal.jsx';
import messages from './messages.js';
import styles from './workspace-tabs.module.css';

const WorkspaceTabs = ({ sheets, activeSheetId, loading, onSelect, onAdd, onRename, onDelete, hasSheetContent }) => {
  const intl = useIntl();
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [menu, setMenu] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const renameInputRef = useRef(null);
  const menuRef = useRef(null);
  const renamingIdRef = useRef(null);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  useEffect(() => {
    if (!menu) return undefined;
    const closeMenu = (event) => {
      if (menuRef.current && menuRef.current.contains(event.target)) return;
      setMenu(null);
    };
    document.addEventListener('mousedown', closeMenu, true);
    document.addEventListener('touchstart', closeMenu, true);
    document.addEventListener('scroll', closeMenu, true);
    return () => {
      document.removeEventListener('mousedown', closeMenu, true);
      document.removeEventListener('touchstart', closeMenu, true);
      document.removeEventListener('scroll', closeMenu, true);
    };
  }, [menu]);

  const startRename = (sheet) => {
    if (sheets.length > 0 && sheet.id === sheets[0].id) return;
    setMenu(null);
    renamingIdRef.current = sheet.id;
    setRenamingId(sheet.id);
    setRenameValue(sheet.name);
  };

  const finishRename = (commit) => {
    const sheetId = renamingIdRef.current;
    if (!sheetId) return;
    renamingIdRef.current = null;
    if (commit) {
      const sheet = sheets.find((item) => item.id === sheetId);
      const name = renameValue.trim();
      if (sheet && name && name !== sheet.name) onRename(sheetId, name);
    }
    setRenamingId(null);
  };

  const handleRenameKeyDown = (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      finishRename(true);
    } else if (event.key === 'Escape') {
      finishRename(false);
    }
  };

  const requestDelete = (sheet, index) => {
    setMenu(null);
    if (index <= 0) return;
    if (hasSheetContent(sheet.id)) {
      setPendingDelete(sheet);
    } else {
      onDelete(sheet.id, 'delete');
    }
  };

  const handleTabContextMenu = (event, sheet) => {
    event.preventDefault();
    event.stopPropagation();
    if (sheets.length > 0 && sheet.id === sheets[0].id) {
      setMenu(null);
      return;
    }
    setMenu({ sheetId: sheet.id, x: event.clientX, y: event.clientY });
  };

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const { width, height } = menuRef.current.getBoundingClientRect();
    const margin = 4;
    const maxX = window.innerWidth - width - margin;
    const maxY = window.innerHeight - height - margin;
    const fitsBelow = menu.y + height <= window.innerHeight - margin;
    const fitsAbove = menu.y - height >= margin;
    let x = Math.max(margin, Math.min(menu.x, maxX));
    let y;
    if (fitsBelow) {
      y = menu.y;
    } else if (fitsAbove) {
      y = menu.y - height;
    } else {
      y = Math.max(margin, Math.min(menu.y, maxY));
    }
    if (x !== menu.x || y !== menu.y) {
      setMenu((prev) => (prev ? { ...prev, x, y } : prev));
    }
  }, [menu]);

  const menuSheet = menu ? sheets.find((sheet) => sheet.id === menu.sheetId) : null;
  const menuSheetIndex = menuSheet ? sheets.indexOf(menuSheet) : -1;

  return (
    <React.Fragment>
      <div className={styles.tabsBar} role="tablist">
        {sheets.map((sheet, index) => {
          const isActive = sheet.id === activeSheetId;
          const isRenaming = sheet.id === renamingId;
          return (
            <div
              key={sheet.id}
              role="tab"
              tabIndex={0}
              aria-selected={isActive}
              data-workspace-tab={sheet.id}
              style={{ zIndex: isActive || isRenaming ? sheets.length + 1 : sheets.length - index }}
              className={classNames(styles.tab, {
                [styles.active]: isActive,
                [styles.tabRenaming]: isRenaming
              })}
              onClick={() => onSelect(sheet.id)}
              onDoubleClick={() => startRename(sheet)}
              onContextMenu={(event) => handleTabContextMenu(event, sheet)}
              onKeyDown={(event) => {
                if (!isRenaming && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  onSelect(sheet.id);
                }
              }}
            >
              {isRenaming ? (
                <span className={styles.renameWrap}>
                  <span className={styles.renameSizer} aria-hidden="true">
                    {renameValue || ' '}
                  </span>
                  <input
                    ref={renameInputRef}
                    className={styles.renameInput}
                    value={renameValue}
                    size={1}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onClick={(event) => event.stopPropagation()}
                    onDoubleClick={(event) => event.stopPropagation()}
                    onMouseDown={(event) => event.stopPropagation()}
                    onKeyDown={handleRenameKeyDown}
                    onBlur={() => finishRename(true)}
                  />
                </span>
              ) : (
                <span className={styles.tabName}>
                  {index === 0 ? intl.formatMessage(messages.mainSheetName) : sheet.name}
                </span>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className={styles.addButton}
          data-workspace-tab-add
          title={intl.formatMessage(messages.addSheet)}
          aria-label={intl.formatMessage(messages.addSheet)}
          onClick={onAdd}
        >
          +
        </button>
      </div>
      {loading ? (
        <div className={styles.loadingOverlay} role="status" aria-live="polite">
          <div className={styles.loadingCard}>
            <span className={styles.loadingSpinner} aria-hidden="true" />
            <span>{intl.formatMessage(messages.loadingSheet)}</span>
          </div>
        </div>
      ) : null}
      {menuSheet ? (
        <div ref={menuRef} className={styles.menu} style={{ left: menu.x, top: menu.y }} role="menu">
          <button
            type="button"
            className={styles.menuItem}
            data-sheet-menu="rename"
            onClick={() => startRename(menuSheet)}
          >
            {intl.formatMessage(messages.renameSheet)}
          </button>
          {menuSheetIndex > 0 ? (
            <button
              type="button"
              className={styles.menuItem}
              data-sheet-menu="delete"
              onClick={() => requestDelete(menuSheet, menuSheetIndex)}
            >
              {intl.formatMessage(messages.deleteSheet)}
            </button>
          ) : null}
        </div>
      ) : null}
      {pendingDelete ? (
        <DeleteSheetModal
          sheet={pendingDelete}
          onCancel={() => setPendingDelete(null)}
          onMerge={() => {
            const sheetId = pendingDelete.id;
            setPendingDelete(null);
            onDelete(sheetId, 'merge');
          }}
          onDeleteAll={() => {
            const sheetId = pendingDelete.id;
            setPendingDelete(null);
            onDelete(sheetId, 'delete');
          }}
        />
      ) : null}
    </React.Fragment>
  );
};

WorkspaceTabs.propTypes = {
  sheets: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired
    })
  ).isRequired,
  activeSheetId: PropTypes.string,
  loading: PropTypes.bool,
  onSelect: PropTypes.func.isRequired,
  onAdd: PropTypes.func.isRequired,
  onRename: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  hasSheetContent: PropTypes.func.isRequired
};

WorkspaceTabs.defaultProps = {
  activeSheetId: null,
  loading: false
};

export default WorkspaceTabs;
