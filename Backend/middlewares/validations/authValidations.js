const Joi = require('joi');
const { personName, email, phone, password } = require('./commonValidations');
const { PASSWORD_RESET_OTP_LENGTH } = require('../../constants/authConstants');

// Website visitor sign-up.
const registerSchema = Joi.object({
    name: personName.required(),
    email: email.required(),
    phone: phone.allow(null, ''),
    password: password.required()
});

// One login for everyone. identifier = email or phone number.
const loginSchema = Joi.object({
    identifier: Joi.string().trim().max(254).required().label('Email or phone number'),
    // No length rules here - a wrong password just fails the login.
    password: Joi.string().max(200).required().label('Password')
});

const requestPasswordResetOtpSchema = Joi.object({
    email: email.required()
});

const resetPasswordSchema = Joi.object({
    email: email.required(),
    otp: Joi.string().trim().length(PASSWORD_RESET_OTP_LENGTH).pattern(/^\d+$/).required().label('Code'),
    newPassword: password.required().label('New password')
});

module.exports = {
    registerSchema,
    loginSchema,
    requestPasswordResetOtpSchema,
    resetPasswordSchema
};
