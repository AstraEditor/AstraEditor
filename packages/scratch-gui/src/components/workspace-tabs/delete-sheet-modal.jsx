import classNames from 'classnames';
import React from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';

import Modal from '../../containers/modal.jsx';
import messages from './messages.js';
import styles from './workspace-tabs.module.css';

const DeleteSheetModal = ({ sheet, onCancel, onMerge, onDeleteAll }) => {
  const intl = useIntl();
  return (
    <Modal
      id="workspace-sheet-delete"
      className={styles.modalContent}
      contentLabel={intl.formatMessage(messages.deleteConfirmTitle)}
      onRequestClose={onCancel}
    >
      <div className={styles.body}>
        <p className={styles.confirmText}>{intl.formatMessage(messages.deleteConfirmMessage, { name: sheet.name })}</p>
        <div className={styles.confirmActions}>
          <button type="button" className={styles.confirmButton} data-sheet-action="cancel" onClick={onCancel}>
            {intl.formatMessage(messages.cancel)}
          </button>
          <button
            type="button"
            className={classNames(styles.confirmButton, styles.confirmMerge)}
            data-sheet-action="merge"
            onClick={onMerge}
          >
            {intl.formatMessage(messages.mergeToMain)}
          </button>
          <button
            type="button"
            className={classNames(styles.confirmButton, styles.confirmDelete)}
            data-sheet-action="delete"
            onClick={onDeleteAll}
          >
            {intl.formatMessage(messages.deleteAll)}
          </button>
        </div>
      </div>
    </Modal>
  );
};

DeleteSheetModal.propTypes = {
  sheet: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired
  }).isRequired,
  onCancel: PropTypes.func.isRequired,
  onMerge: PropTypes.func.isRequired,
  onDeleteAll: PropTypes.func.isRequired
};

export default DeleteSheetModal;
