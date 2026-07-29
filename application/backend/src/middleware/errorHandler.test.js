const test = require("node:test");
const assert = require("node:assert/strict");
const { notFound, errorHandler } = require("./errorHandler");
const AppError = require("../utils/AppError");

// Minimal stand-in for the Express response: records what the handler set
// instead of writing to a socket.
function fakeRes() {
  const res = { statusCode: null, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.body = payload;
    return res;
  };
  return res;
}

// errorHandler logs genuine 500s via console.error. Silence it during the
// tests that exercise that path so the suite output stays readable, and hand
// back what was logged so we can assert the stack trace still happens.
function captureConsoleError(run) {
  const original = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args);
  try {
    run();
  } finally {
    console.error = original;
  }
  return logged;
}

// The body-parser error express.json() throws for an unparseable body.
function parseFailure() {
  const err = new SyntaxError("Unexpected token b in JSON at position 1");
  err.type = "entity.parse.failed";
  err.status = 400;
  return err;
}

test("malformed JSON body returns 400, not 500", () => {
  const res = fakeRes();
  errorHandler(parseFailure(), {}, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.message, "Malformed JSON in request body");
});

test("malformed JSON body is not logged as a server fault", () => {
  const res = fakeRes();
  const logged = captureConsoleError(() => errorHandler(parseFailure(), {}, res, () => {}));

  assert.equal(logged.length, 0);
});

test("an oversized body returns 413", () => {
  const err = new Error("request entity too large");
  err.type = "entity.too.large";
  const res = fakeRes();
  errorHandler(err, {}, res, () => {});

  assert.equal(res.statusCode, 413);
  assert.equal(res.body.error.message, "Request body is too large");
});

test("AppError still controls its own status and message", () => {
  const res = fakeRes();
  errorHandler(new AppError(404, "Trip not found"), {}, res, () => {});

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.error.message, "Trip not found");
});

test("an unexpected error is still a logged 500 with no internals leaked", () => {
  const res = fakeRes();
  const boom = new Error("connect ECONNREFUSED 127.0.0.1:3307");
  const logged = captureConsoleError(() => errorHandler(boom, {}, res, () => {}));

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.message, "Internal server error");
  assert.equal(logged.length, 1);
  assert.equal(logged[0][0], boom);
});

test("an error with no type is treated as a 500, not crashed on", () => {
  const res = fakeRes();
  captureConsoleError(() => errorHandler(undefined, {}, res, () => {}));

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.message, "Internal server error");
});

test("notFound forwards a 404 AppError to the error handler", () => {
  let forwarded = null;
  notFound({}, fakeRes(), (err) => {
    forwarded = err;
  });

  assert.ok(forwarded instanceof AppError);
  assert.equal(forwarded.statusCode, 404);
  assert.equal(forwarded.message, "Not found");
});
