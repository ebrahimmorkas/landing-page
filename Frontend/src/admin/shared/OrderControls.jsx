import Button from '../../components/common/Buttons';

/**
 * "#3 ▲ ▼" - a record's place in the display order, with move up / down
 * buttons (hidden when the user can't reorder).
 *
 * @param {Object} props
 * @param {number} props.precedence - Current place (1 = first)
 * @param {number} props.total - How many records are ordered (the last place)
 * @param {string} props.title - Record title, for the buttons' accessible labels
 * @param {boolean} props.canMove - Show the buttons
 * @param {boolean} props.disabled - Disable the buttons (e.g. while a request runs)
 * @param {Function} props.onMove - (newPrecedence) => void
 */
const OrderControls = ({ precedence, total, title, canMove = true, disabled = false, onMove }) => (
  <div className="flex items-center gap-1">
    <span className="w-7 font-medium text-gray-900">#{precedence}</span>
    {canMove && (
      <>
        <Button
          variant="ghost"
          size="xs"
          isIconOnly
          ariaLabel={`Move "${title}" up`}
          title="Move up"
          disabled={precedence <= 1 || disabled}
          onClick={() => onMove(precedence - 1)}
        >
          ▲
        </Button>
        <Button
          variant="ghost"
          size="xs"
          isIconOnly
          ariaLabel={`Move "${title}" down`}
          title="Move down"
          disabled={precedence >= total || disabled}
          onClick={() => onMove(precedence + 1)}
        >
          ▼
        </Button>
      </>
    )}
  </div>
);

export default OrderControls;
