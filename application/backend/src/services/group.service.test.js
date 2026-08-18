const test = require("node:test");
const assert = require("node:assert/strict");
const { assertConsensus } = require("./group.service");

test("assertConsensus allows solo trips without a group", async () => {
  const dbPool = { execute: async () => [[{ memberCount: 0, approvedCount: null }]] };
  assert.equal(await assertConsensus(4, dbPool), true);
});

test("assertConsensus allows a group after every member approves", async () => {
  const dbPool = { execute: async () => [[{ memberCount: 2, approvedCount: 2 }]] };
  assert.equal(await assertConsensus(4, dbPool), true);
});

test("assertConsensus rejects partial approval", async () => {
  const dbPool = { execute: async () => [[{ memberCount: 3, approvedCount: 2 }]] };
  await assert.rejects(() => assertConsensus(4, dbPool), (err) => err.statusCode === 409);
});
