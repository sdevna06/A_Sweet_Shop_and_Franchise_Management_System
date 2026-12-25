// Small helper so routes can `throw httpError(400, "message")`.
function httpError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

const isPositiveInt = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

module.exports = { httpError, isPositiveInt };
