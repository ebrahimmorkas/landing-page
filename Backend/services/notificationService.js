const logger = require('../utils/logger');

// TODO(email): sending email is not implemented yet. When an email provider
// (SMTP / SES / SendGrid...) is added, send the OTP to user.email here.
// Until then:
//   - development: the OTP is printed in the server log so the flow can be tested.
//   - production:  nothing is sent, and a WARNING is saved to ErrorLog on every
//                  request as a reminder.
const sendPasswordResetOtp = async (user, otp, expiresInMinutes) => {
    try {
        if (process.env.NODE_ENV !== 'production') {
            logger.logInfo(`[DEV ONLY - email not set up] Password reset code for ${user.email}: ${otp} (valid ${expiresInMinutes} min)`);
            return false;
        }

        logger.logWarning('Password reset OTP was not emailed - email sending is not implemented yet', {
            vendorId: user.vendorId,
            userId: user._id
        });
        return false;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    sendPasswordResetOtp
};
