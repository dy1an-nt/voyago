const test = require("node:test");
const assert = require("node:assert/strict");
const packingItemService = require("./packingItem.service");
const { parsePackingItemFields } = require("../utils/validators");

function itemRow(overrides = {}) {
  return {
    packingItemId: 14,
    tripId: 7,
    name: "Passport",
    category: "Documents",
    isPacked: 0,
    createdAt: "2026-08-17T12:00:00.000Z",
    updatedAt: "2026-08-17T12:00:00.000Z",
    ...overrides,
  };
}

test("listForTrip returns categorized items with boolean packed state", async () => {
  const dbPool = {
    async execute(sql, params) {
      assert.match(sql, /WHERE trip_id = \?/);
      assert.match(sql, /ORDER BY category ASC/);
      assert.deepEqual(params, [7]);
      return [[itemRow(), itemRow({ packingItemId: 15, name: "Socks", category: "Clothing", isPacked: 1 })]];
    },
  };

  const items = await packingItemService.listForTrip(7, dbPool);
  assert.equal(items.length, 2);
  assert.equal(items[0].isPacked, false);
  assert.equal(items[1].isPacked, true);
});

test("create inserts a trip-scoped item and returns the stored row", async () => {
  const calls = [];
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.includes("INSERT INTO PackingItem")) return [{ insertId: 14 }];
      return [[itemRow({ isPacked: 1 })]];
    },
  };

  const item = await packingItemService.create(
    7,
    { name: "Passport", category: "Documents", isPacked: true },
    dbPool
  );

  assert.deepEqual(calls[0].params, [7, "Passport", "Documents", 1]);
  assert.deepEqual(calls[1].params, [7, 14]);
  assert.equal(item.isPacked, true);
});

test("update scopes both lookup and write to the trip", async () => {
  let readCount = 0;
  const calls = [];
  const dbPool = {
    async execute(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("UPDATE")) return [{ affectedRows: 1 }];
      readCount += 1;
      return [[itemRow(readCount === 2 ? { isPacked: 1, category: "Essentials" } : {})]];
    },
  };

  const item = await packingItemService.update(
    7,
    14,
    { category: "Essentials", isPacked: true },
    dbPool
  );

  const updateCall = calls.find((call) => call.sql.startsWith("UPDATE"));
  assert.match(updateCall.sql, /WHERE trip_id = \? AND packing_item_id = \?/);
  assert.deepEqual(updateCall.params, ["Essentials", 1, 7, 14]);
  assert.equal(item.category, "Essentials");
  assert.equal(item.isPacked, true);
});

test("update rejects an item from another trip before writing", async () => {
  let writeCalled = false;
  await assert.rejects(
    () => packingItemService.update(7, 14, { isPacked: true }, {
      async execute(sql) {
        if (sql.startsWith("UPDATE")) writeCalled = true;
        return [[]];
      },
    }),
    (error) => error.statusCode === 404 && error.message === "Packing item not found"
  );
  assert.equal(writeCalled, false);
});

test("update rejects a patch with no editable fields", async () => {
  let queryCalled = false;
  await assert.rejects(
    () => packingItemService.update(7, 14, {}, {
      async execute() {
        queryCalled = true;
      },
    }),
    (error) => error.statusCode === 400 && error.message === "No editable fields provided"
  );
  assert.equal(queryCalled, false);
});

test("remove deletes only the requested trip item", async () => {
  const dbPool = {
    async execute(sql, params) {
      assert.match(sql, /WHERE trip_id = \? AND packing_item_id = \?/);
      assert.deepEqual(params, [7, 14]);
      return [{ affectedRows: 1 }];
    },
  };
  await packingItemService.remove(7, 14, dbPool);
});

test("remove reports a missing or cross-trip item as not found", async () => {
  await assert.rejects(
    () => packingItemService.remove(7, 14, {
      async execute() {
        return [{ affectedRows: 0 }];
      },
    }),
    (error) => error.statusCode === 404 && error.message === "Packing item not found"
  );
});

test("packing item validation trims values and supplies create defaults", () => {
  assert.deepEqual(parsePackingItemFields({ name: "  Passport  " }), {
    name: "Passport",
    category: "Other",
    isPacked: false,
  });
  assert.deepEqual(
    parsePackingItemFields({ category: "  Documents  ", isPacked: true }, { partial: true }),
    { category: "Documents", isPacked: true }
  );
});

test("packing item validation rejects non-boolean state and oversized fields", () => {
  assert.throws(
    () => parsePackingItemFields({ isPacked: "false" }, { partial: true }),
    (error) => error.statusCode === 400 && error.message === "isPacked must be a boolean"
  );
  assert.throws(
    () => parsePackingItemFields({ name: "x".repeat(101) }),
    (error) => error.statusCode === 400 && error.message === "name must be 100 characters or fewer"
  );
  assert.throws(
    () => parsePackingItemFields({ category: "x".repeat(51) }, { partial: true }),
    (error) => error.statusCode === 400 && error.message === "category must be 50 characters or fewer"
  );
});
