const bcrypt = require('bcryptjs');

const getSaltRounds = () => {
    try {
        const rounds = Number(process.env.SALT_ROUNDS);
        return Number.isInteger(rounds) && rounds >= 10 ? rounds : 12;
    } catch (error) {
        throw error;
    }
};

const hashPassword = async (plainPassword) => {
    try {
        return await bcrypt.hash(plainPassword, getSaltRounds());
    } catch (error) {
        throw error;
    }
};

const comparePassword = async (plainPassword, hash) => {
    try {
        if (!plainPassword || !hash) return false;
        return await bcrypt.compare(plainPassword, hash);
    } catch (error) {
        throw error;
    }
};

// Compared against when the email doesn't exist, so a login for an unknown
// email takes as long as one with a wrong password (no account enumeration
// by timing).
let dummyHashPromise = null;
const burnPasswordCompare = async (plainPassword) => {
    try {
        if (!dummyHashPromise) dummyHashPromise = bcrypt.hash('timing-equalizer', getSaltRounds());
        await bcrypt.compare(plainPassword || '', await dummyHashPromise);
        return false;
    } catch (error) {
        throw error;
    }
};

module.exports = {
    hashPassword,
    comparePassword,
    burnPasswordCompare
};
