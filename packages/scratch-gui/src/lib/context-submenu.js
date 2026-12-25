import styles from './context-submenu.module.css';

const CLOSE_DELAY = 150;

export default function installContextSubmenuSupport(Blockly) {
  const contextMenu = Blockly && Blockly.ContextMenu;
  if (!contextMenu || contextMenu.submenuInstalled) return;
  contextMenu.submenuInstalled = true;

  let submenuElement = null;
  let currentParentItem = null;
  let closeTimer = null;

  const cancelClose = () => {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  };

  const closeSubmenu = () => {
    cancelClose();
    currentParentItem = null;
    if (submenuElement) {
      submenuElement.remove();
      submenuElement = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer = setTimeout(closeSubmenu, CLOSE_DELAY);
  };

  const openSubmenu = (parentItem, submenuOptions) => {
    closeSubmenu();
    const menu = document.createElement('div');
    menu.className = styles.submenu;
    const widgetDiv = Blockly.WidgetDiv && Blockly.WidgetDiv.DIV;
    if (widgetDiv) {
      if (widgetDiv.classList.contains('sa-contextmenu-colored')) {
        menu.classList.add(styles.colored);
      }
      for (const property of Array.from(widgetDiv.style)) {
        if (property.startsWith('--')) {
          menu.style.setProperty(property, widgetDiv.style.getPropertyValue(property));
        }
      }
    }
    submenuOptions.forEach((option) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = styles.submenuItem;
      item.textContent = option.text;
      item.addEventListener('click', () => {
        closeSubmenu();
        contextMenu.hide();
        option.callback();
      });
      menu.appendChild(item);
    });
    menu.addEventListener('mouseenter', cancelClose);
    menu.addEventListener('mouseleave', scheduleClose);
    document.body.appendChild(menu);

    const parentRect = parentItem.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const margin = 4;
    let left = parentRect.right;
    if (left + menuRect.width > window.innerWidth - margin) {
      left = parentRect.left - menuRect.width;
    }
    left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin));
    let top = parentRect.top;
    if (top + menuRect.height > window.innerHeight - margin) {
      top = window.innerHeight - menuRect.height - margin;
    }
    top = Math.max(margin, top);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    submenuElement = menu;
    currentParentItem = parentItem;
    cancelClose();
  };

  const hideMenu = contextMenu.hide;
  contextMenu.hide = function (...args) {
    closeSubmenu();
    return hideMenu.apply(this, args);
  };

  const showMenu = contextMenu.show;
  contextMenu.show = function (event, options, rtl) {
    closeSubmenu();
    const result = showMenu.call(this, event, options, rtl);
    const widgetDiv = Blockly.WidgetDiv && Blockly.WidgetDiv.DIV;
    const menuDom = widgetDiv && widgetDiv.querySelector('.blocklyContextMenu');
    if (!menuDom || !Array.isArray(options)) return result;

    const itemElements = Array.from(menuDom.children).filter((child) => child.classList.contains('goog-menuitem'));
    const submenuMap = new Map();
    options.forEach((option, index) => {
      if (!option || !Array.isArray(option.submenu) || !option.submenu.length) return;
      const itemElement = itemElements[index];
      if (!itemElement) return;
      itemElement.classList.add(styles.submenuParent);
      submenuMap.set(itemElement, option.submenu);
    });
    if (!submenuMap.size) return result;

    menuDom.addEventListener('mouseover', (event) => {
      const itemElement = event.target instanceof Element ? event.target.closest('.goog-menuitem') : null;
      if (!itemElement) return;
      if (submenuMap.has(itemElement)) {
        if (currentParentItem !== itemElement) openSubmenu(itemElement, submenuMap.get(itemElement));
      } else {
        closeSubmenu();
      }
    });
    submenuMap.forEach((submenuOptions, itemElement) => {
      itemElement.addEventListener('mouseleave', scheduleClose);
    });

    const swallowParentClick = (event) => {
      const itemElement = event.target instanceof Element ? event.target.closest('.goog-menuitem') : null;
      if (!itemElement || !submenuMap.has(itemElement)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === 'mousedown' && currentParentItem !== itemElement) {
        openSubmenu(itemElement, submenuMap.get(itemElement));
      }
    };
    menuDom.addEventListener('mousedown', swallowParentClick, true);
    menuDom.addEventListener('mouseup', swallowParentClick, true);
    menuDom.addEventListener('click', swallowParentClick, true);
    return result;
  };

  document.addEventListener(
    'mousedown',
    (event) => {
      if (!submenuElement) return;
      if (submenuElement.contains(event.target)) return;
      if (currentParentItem && currentParentItem.contains(event.target)) return;
      closeSubmenu();
    },
    true
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') closeSubmenu();
    },
    true
  );
  window.addEventListener('resize', closeSubmenu);
}
