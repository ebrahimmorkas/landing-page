const logger = require("../utils/logger");
const { sendError } = require("../utils/common");

/**
 * Generic, reusable Joi validation middleware.
 * Usage:
 *   router.post('/', validate(createSchema, 'body'), controller.create);
 *   router.get('/:id', validate(idParamSchema, 'params'), controller.getById);
 *   router.get('/', validate(listQuerySchema, 'query'), controller.list);
 */
const validate = (schema, property = "body") => {
  try {
    return (req, res, next) => {
      try {
        // Express 5 leaves req.body undefined when no body was sent.
        const { error, value } = schema.validate(req[property] ?? {}, {
          abortEarly: false, // collect all validation errors, not just the first
          stripUnknown: true, // drop fields not defined in the schema
          // Plain labels in messages ("Company name is required"), not quoted.
          errors: { wrap: { label: false } },
        });

        if (error) {
          const errors = error.details.map((detail) => ({
            // Exact dotted/indexed path (e.g. "permissions.0.module") so the
            // frontend can point at the right field, even inside an array.
            field: detail.path.join("."),
            message: detail.message.replace(/"/g, ""),
          }));

          return sendError(res, 400, "Validation failed", errors);
        }

        if (property === "query") {
          // Express 5 makes req.query a getter-only property, so a plain
          // assignment is silently ignored. An own property shadows it.
          Object.defineProperty(req, "query", { value, writable: true, enumerable: true, configurable: true });
        } else {
          req[property] = value;
        }
        next();
      } catch (err) {
        logger.logException("Exception in validate middleware", { property, error: err });
      }
    };
  } catch (error) {
    throw error;
  }
};

module.exports = validate;
