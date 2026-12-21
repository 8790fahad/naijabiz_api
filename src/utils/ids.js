const crypto = require("crypto");
module.exports = { uuid: () => crypto.randomUUID() };
