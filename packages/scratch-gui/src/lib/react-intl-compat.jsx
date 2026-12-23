import React, { forwardRef } from 'react';
import PropTypes from 'prop-types';
import * as realIntl from 'react-intl';

export * from 'react-intl';

export const intlShape = PropTypes.shape({
  formatMessage: PropTypes.func.isRequired
});

// react-intl 12 移除了 injectIntl，这里用 useIntl 补回旧的 HOC 行为
export const injectIntl = (WrappedComponent) => {
  const InjectIntl = forwardRef((props, ref) => {
    const intl = realIntl.useIntl();
    return <WrappedComponent {...props} intl={intl} ref={ref} />;
  });
  InjectIntl.displayName = `injectIntl(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;
  return InjectIntl;
};
