const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const normalTable = createTable([
  [createCell("name"), createCell("status")],
  [createCell("alpha"), createCell("open")],
  [createCell("beta"), createCell("closed")]
], { hasHeader: true });

const splitHeader = createTable([
  [
    createCell("", { selection: true }),
    createCell("alarm_id"),
    createCell("status"),
    createCell("Actions")
  ]
], { className: "el-table__header", hasHeader: true });

const splitBody = createTable([
  [
    createCell("", { selection: true }),
    createCell("A-100"),
    createCell("Open"),
    createCell("Details Delete", { interactive: true })
  ],
  [
    createCell("", { selection: true }),
    createCell("A-101"),
    createCell("Closed"),
    createCell("Details Delete", { interactive: true })
  ]
], { className: "el-table__body" });

const splitRoot = createContainer("el-table", [splitHeader, splitBody]);
splitHeader.parentElement = createContainer("el-table__header-wrapper", [splitHeader], splitRoot);
splitBody.parentElement = createContainer("el-table__body-wrapper", [splitBody], splitRoot);

const calendarTable = createTable([
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(createCell),
  ["26", "27", "28", "29", "30", "1", "2"].map(createCell),
  ["3", "4", "5", "6", "7", "8", "9"].map(createCell)
], { className: "el-date-table", hasHeader: true });
calendarTable.parentElement = createContainer("el-picker-panel", [calendarTable]);

const code = fs.readFileSync("content.js", "utf8");
const result = vm.runInNewContext(code, {
  document: {
    querySelectorAll(selector) {
      assert.equal(selector, "table");
      return [normalTable, splitHeader, splitBody, calendarTable];
    }
  }
});

assert.equal(result.tables.length, 2);
assert.deepEqual(plainRows(result.tables[0]), [
  ["name", "status"],
  ["alpha", "open"],
  ["beta", "closed"]
]);
assert.deepEqual(plainRows(result.tables[1]), [
  ["alarm_id", "status"],
  ["A-100", "Open"],
  ["A-101", "Closed"]
]);

const selectedTable = vm.runInNewContext(
  `${fs.readFileSync("popup.js", "utf8")}\ngetExportTable({
    columnCount: 3,
    selectedColumnIndexes: [0, 2],
    rows: [
      ["name", "status", "owner"],
      ["alpha", "open", "Ada"],
      ["beta", "closed", "Lin"]
    ]
  });`,
  {
    document: {
      addEventListener() {}
    }
  }
);

assert.equal(selectedTable.columnCount, 2);
assert.deepEqual(plainRows(selectedTable), [
  ["name", "owner"],
  ["alpha", "Ada"],
  ["beta", "Lin"]
]);

function createTable(cellRows, options = {}) {
  return {
    className: options.className || "",
    parentElement: options.parentElement || null,
    rows: cellRows.map((cells) => ({ cells })),
    getAttribute() {
      return "";
    },
    querySelector(selector) {
      return selector.includes("th") && options.hasHeader ? {} : null;
    }
  };
}

function createCell(text, options = {}) {
  return {
    innerText: text,
    textContent: text,
    querySelector(selector) {
      if (options.interactive && selector.includes("button")) {
        return {};
      }
      if (options.selection && selector.includes("checkbox")) {
        return {};
      }
      return null;
    }
  };
}

function createContainer(className, tables, parentElement = null) {
  return {
    className,
    parentElement,
    getAttribute() {
      return "";
    },
    querySelectorAll(selector) {
      assert.equal(selector, "table");
      return tables;
    }
  };
}

function plainRows(table) {
  return JSON.parse(JSON.stringify(table.rows));
}
