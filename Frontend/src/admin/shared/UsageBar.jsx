import ProgressBar from '../../components/common/ProgressBar';
import { usageColor } from './orderedListUtils';

/**
 * "3 of 5 banners used" - plan usage, blue / yellow from 80% / red when full.
 *
 * @param {Object} props
 * @param {number} props.used
 * @param {number} props.allowed
 * @param {string} props.noun - Plural, lower case ('announcements', 'video banners')
 */
const UsageBar = ({ used, allowed, noun }) => (
  <ProgressBar
    value={used}
    max={Math.max(allowed, 1)}
    color={usageColor(used, allowed)}
    showLabel
    label={`${used} of ${allowed} ${noun} used`}
  />
);

export default UsageBar;
