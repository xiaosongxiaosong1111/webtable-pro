const DEFAULT_SETTINGS = Object.freeze({
  sqlTableName: "table_name",
  className: "WebTableEntity"
});

const PREVIEW_DATA_ROWS = 3;
const ACTIONS = [
  { id: "markdown", label: "Markdown", title: "复制为 Markdown 表格", primary: true },
  { id: "csv", label: "CSV", title: "导出 CSV 文件", primary: true },
  { id: "xlsx", label: "XLSX", title: "导出格式化 Excel 文件", primary: true },
  { id: "excel", label: "Excel 粘贴", title: "复制表格并粘贴到 Excel" },
  { id: "json", label: "JSON", title: "复制为 JSON 数组" },
  { id: "sql", label: "SQL Insert", title: "复制 SQL Insert 语句" },
  { id: "java", label: "Java Entity", title: "复制 Java Entity 类" },
  { id: "typescript", label: "TS Interface", title: "复制 TypeScript Interface" }
];

const JAVA_KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class",
  "const", "continue", "default", "do", "double", "else", "enum", "extends", "final",
  "finally", "float", "for", "goto", "if", "implements", "import", "instanceof", "int",
  "interface", "long", "native", "new", "package", "private", "protected", "public",
  "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
  "throw", "throws", "transient", "true", "try", "void", "volatile", "while", "false",
  "null"
]);

const ui = {};
let detectedTables = [];
let statusTimer;

document.addEventListener("DOMContentLoaded", () => {
  initializePopup();
});

async function initializePopup() {
  ui.refreshButton = document.querySelector("#refreshButton");
  ui.sqlTableName = document.querySelector("#sqlTableName");
  ui.className = document.querySelector("#className");
  ui.statusMessage = document.querySelector("#statusMessage");
  ui.tableList = document.querySelector("#tableList");

  ui.refreshButton.addEventListener("click", detectTables);
  ui.tableList.addEventListener("click", handleTableAction);
  ui.tableList.addEventListener("change", handleColumnSelectionChange);
  ui.sqlTableName.addEventListener("input", queueSettingsSave);
  ui.className.addEventListener("input", queueSettingsSave);

  await loadSettings();
  await detectTables();
}

async function loadSettings() {
  const saved = await chrome.storage.local.get(DEFAULT_SETTINGS);
  ui.sqlTableName.value = saved.sqlTableName || DEFAULT_SETTINGS.sqlTableName;
  ui.className.value = saved.className || DEFAULT_SETTINGS.className;
}

async function queueSettingsSave() {
  await chrome.storage.local.set(readSettings());
}

function readSettings() {
  return {
    sqlTableName: ui.sqlTableName.value.trim() || DEFAULT_SETTINGS.sqlTableName,
    className: ui.className.value.trim() || DEFAULT_SETTINGS.className
  };
}

async function detectTables() {
  detectedTables = [];
  renderState("正在检测当前页面中的 HTML 表格...");
  ui.refreshButton.disabled = true;

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab || typeof activeTab.id !== "number") {
      throw new Error("未找到可读取的当前标签页。");
    }

    const injectionResults = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      files: ["content.js"]
    });
    const payload = injectionResults[0] && injectionResults[0].result;
    detectedTables = Array.isArray(payload && payload.tables) ? payload.tables : [];
    renderTables();

    if (detectedTables.length > 0) {
      showStatus(`已检测到 ${detectedTables.length} 个表格。`, "success");
    }
  } catch (error) {
    renderState("无法读取当前页面。请在普通网页上重试；本地 test.html 需要允许扩展访问文件网址。", "检测失败");
    showStatus(error.message || "表格检测失败。", "error");
  } finally {
    ui.refreshButton.disabled = false;
  }
}

function renderTables() {
  ui.tableList.replaceChildren();

  if (detectedTables.length === 0) {
    renderState("当前页面没有标准 HTML table。", "未检测到表格");
    return;
  }

  const fragment = document.createDocumentFragment();
  detectedTables.forEach((table, tableIndex) => {
    fragment.append(createTableCard(table, tableIndex));
  });
  ui.tableList.append(fragment);
}

function renderState(message, title = "") {
  const state = document.createElement("p");
  state.className = "empty-state";

  if (title) {
    const strong = document.createElement("strong");
    strong.textContent = title;
    state.append(strong);
  }

  const text = document.createElement("span");
  text.textContent = message;
  state.append(text);
  ui.tableList.replaceChildren(state);
}

function createTableCard(table, tableIndex) {
  const exportTable = getExportTable(table);
  const card = document.createElement("article");
  card.className = "table-card";

  const head = document.createElement("div");
  head.className = "card-head";

  const title = document.createElement("h2");
  title.textContent = `表格 ${table.index || tableIndex + 1}`;

  const meta = document.createElement("p");
  meta.className = "table-meta";
  meta.textContent = `${exportTable.rowCount || 0} 行 / ${exportTable.columnCount || 0} 列`;

  head.append(title, meta);
  card.append(
    head,
    createHeaderPreview(exportTable),
    createColumnSelector(table, tableIndex),
    createPreviewTable(exportTable),
    createActionBar(tableIndex)
  );
  return card;
}

function createHeaderPreview(table) {
  const preview = document.createElement("p");
  preview.className = "header-preview";

  const label = document.createElement("strong");
  label.textContent = "表头预览";

  const headers = document.createElement("code");
  headers.textContent = getUniqueHeaders(table).join(", ");

  preview.append(label, headers);
  return preview;
}

function createPreviewTable(table) {
  const frame = document.createElement("div");
  frame.className = "preview-frame";

  const preview = document.createElement("table");
  preview.className = "data-preview";

  const previewRows = getRows(table).slice(0, PREVIEW_DATA_ROWS + 1);
  previewRows.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const element = document.createElement(rowIndex === 0 ? "th" : "td");
      element.textContent = cell;
      element.title = cell;
      tr.append(element);
    });
    preview.append(tr);
  });

  frame.append(preview);
  return frame;
}

function createColumnSelector(table, tableIndex) {
  const selector = document.createElement("fieldset");
  selector.className = "column-selector";

  const legend = document.createElement("legend");
  legend.textContent = "导出列";

  const options = document.createElement("div");
  options.className = "column-options";

  const selectedColumns = new Set(getSelectedColumnIndexes(table));
  getUniqueHeaders(table).forEach((header, columnIndex) => {
    const label = document.createElement("label");
    label.className = "column-option";
    label.title = header;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedColumns.has(columnIndex);
    checkbox.dataset.columnIndex = String(columnIndex);
    checkbox.dataset.tableIndex = String(tableIndex);

    const text = document.createElement("span");
    text.textContent = header;

    label.append(checkbox, text);
    options.append(label);
  });

  selector.append(legend, options);
  return selector;
}

function createActionBar(tableIndex) {
  const actions = document.createElement("div");
  actions.className = "actions";

  ACTIONS.forEach((action) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `action-button${action.primary ? " is-primary" : ""}`;
    button.dataset.action = action.id;
    button.dataset.tableIndex = String(tableIndex);
    button.title = action.title;
    button.textContent = action.label;
    actions.append(button);
  });

  return actions;
}

function handleColumnSelectionChange(event) {
  const checkbox = event.target.closest("input[data-column-index]");
  if (!checkbox || checkbox.type !== "checkbox") {
    return;
  }

  const tableIndex = Number(checkbox.dataset.tableIndex);
  const columnIndex = Number(checkbox.dataset.columnIndex);
  const table = detectedTables[tableIndex];
  if (!table || !Number.isInteger(columnIndex)) {
    showStatus("列选择已过期，请刷新后重试。", "error");
    return;
  }

  const selectedColumns = new Set(getSelectedColumnIndexes(table));
  if (checkbox.checked) {
    selectedColumns.add(columnIndex);
  } else {
    selectedColumns.delete(columnIndex);
  }

  if (selectedColumns.size === 0) {
    checkbox.checked = true;
    showStatus("至少保留一列用于导出。", "error");
    return;
  }

  table.selectedColumnIndexes = Array.from(selectedColumns).sort((left, right) => left - right);
  renderTables();
}

async function handleTableAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const table = detectedTables[Number(button.dataset.tableIndex)];
  if (!table) {
    showStatus("表格数据已过期，请刷新后重试。", "error");
    return;
  }

  button.disabled = true;
  try {
    const exportTable = getExportTable(table);
    if (button.dataset.action === "csv") {
      await downloadCsv(exportTable);
      showStatus("CSV 已开始下载。", "success");
      return;
    }
    if (button.dataset.action === "xlsx") {
      await downloadXlsx(exportTable);
      showStatus("XLSX 已开始下载。", "success");
      return;
    }
    if (button.dataset.action === "excel") {
      await copyExcelTable(exportTable);
      showStatus("Excel 表格已复制，可直接粘贴。", "success");
      return;
    }

    const output = buildOutput(button.dataset.action, exportTable);
    await copyText(output);
    showStatus(`${button.textContent} 已复制。`, "success");
  } catch (error) {
    showStatus(error.message || "操作失败。", "error");
  } finally {
    button.disabled = false;
  }
}

function buildOutput(action, table) {
  switch (action) {
    case "markdown":
      return toMarkdown(table);
    case "json":
      return toJson(table);
    case "sql":
      return toSqlInsert(table, readSettings().sqlTableName);
    case "java":
      return toJavaEntity(table, readSettings().className);
    case "typescript":
      return toTypeScriptInterface(table, readSettings().className);
    default:
      throw new Error("暂不支持该转换格式。");
  }
}

async function downloadCsv(table) {
  const csv = `\uFEFF${toCsv(table)}`;
  const blobUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));

  try {
    await chrome.downloads.download({
      url: blobUrl,
      filename: buildExportFileName("csv"),
      saveAs: false
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }
}

async function downloadXlsx(table) {
  const blobUrl = URL.createObjectURL(toXlsxBlob(table));

  try {
    await chrome.downloads.download({
      url: blobUrl,
      filename: buildExportFileName("xlsx"),
      saveAs: false
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }
}

async function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.append(textarea);
  textarea.select();

  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) {
    throw new Error("复制失败，请重试。");
  }
}

async function copyExcelTable(table) {
  const plainText = toExcelText(table);

  if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== "undefined") {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([toExcelHtml(table)], { type: "text/html" }),
          "text/plain": new Blob([plainText], { type: "text/plain" })
        })
      ]);
      return;
    } catch (error) {
      // Fall back to tab-separated text for older clipboard paths.
    }
  }

  await copyText(plainText);
}

function toMarkdown(table) {
  const headers = getUniqueHeaders(table);
  const lines = [
    `| ${headers.map(escapeMarkdown).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`
  ];

  getDataRows(table).forEach((row) => {
    lines.push(`| ${row.map(escapeMarkdown).join(" | ")} |`);
  });
  return lines.join("\n");
}

function toCsv(table) {
  return getRows(table)
    .map((row) => row.map(escapeCsv).join(","))
    .join("\r\n");
}

function toExcelHtml(table) {
  const rows = getRows(table);
  const widths = getSpreadsheetColumnWidths(rows);
  const columns = widths
    .map((width) => `<col style="width:${excelColumnWidthToPixels(width)}px">`)
    .join("");
  const header = renderExcelHtmlRow(rows[0], "th");
  const body = rows.slice(1).map((row) => renderExcelHtmlRow(row, "td")).join("");

  return `<!doctype html><html><head><meta charset="utf-8"></head><body><table style="border-collapse:collapse;table-layout:fixed;font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#172126;">${columns}<thead>${header}</thead><tbody>${body}</tbody></table></body></html>`;
}

function toExcelText(table) {
  return getRows(table)
    .map((row) => row.map(escapeExcelTextCell).join("\t"))
    .join("\r\n");
}

function renderExcelHtmlRow(row, cellTag) {
  const cellStyle = cellTag === "th"
    ? "border:1px solid #a9c5c1;background:#146c60;color:#ffffff;font-weight:bold;padding:6px 8px;vertical-align:top;text-align:left;white-space:pre-wrap;"
    : "border:1px solid #d6e0e4;padding:6px 8px;vertical-align:top;text-align:left;white-space:pre-wrap;";
  const cells = row
    .map((cell) => `<${cellTag} style="${cellStyle}">${escapeHtmlCell(cell)}</${cellTag}>`)
    .join("");
  return `<tr>${cells}</tr>`;
}

function toXlsxBlob(table) {
  const rows = getRows(table);
  const files = [
    { name: "[Content_Types].xml", content: buildXlsxContentTypesXml() },
    { name: "_rels/.rels", content: buildXlsxRootRelsXml() },
    { name: "xl/workbook.xml", content: buildXlsxWorkbookXml() },
    { name: "xl/_rels/workbook.xml.rels", content: buildXlsxWorkbookRelsXml() },
    { name: "xl/styles.xml", content: buildXlsxStylesXml() },
    { name: "xl/worksheets/sheet1.xml", content: buildXlsxSheetXml(rows) }
  ];

  return new Blob([buildZipArchive(files)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
}

function buildXlsxContentTypesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
}

function buildXlsxRootRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
}

function buildXlsxWorkbookXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="WebTable" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;
}

function buildXlsxWorkbookRelsXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function buildXlsxStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF146C60"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD6E0E4"/></left>
      <right style="thin"><color rgb="FFD6E0E4"/></right>
      <top style="thin"><color rgb="FFD6E0E4"/></top>
      <bottom style="thin"><color rgb="FFD6E0E4"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function buildXlsxSheetXml(rows) {
  const widths = getSpreadsheetColumnWidths(rows);
  const columns = widths
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
    .join("");
  const sheetRows = rows
    .map((row, rowIndex) => buildXlsxRowXml(row, rowIndex))
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${columns}</cols>
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

function buildXlsxRowXml(row, rowIndex) {
  const rowNumber = rowIndex + 1;
  const styleId = rowIndex === 0 ? 1 : 2;
  const rowHeight = row.some((cell) => hasCellLineBreak(cell)) ? ' ht="32" customHeight="1"' : "";
  const cells = row
    .map((cell, columnIndex) => buildXlsxCellXml(cell, rowNumber, columnIndex, styleId))
    .join("");
  return `<row r="${rowNumber}"${rowHeight}>${cells}</row>`;
}

function buildXlsxCellXml(value, rowNumber, columnIndex, styleId) {
  const cellRef = `${toExcelColumnName(columnIndex)}${rowNumber}`;
  return `<c r="${cellRef}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escapeXmlCell(value)}</t></is></c>`;
}

function buildZipArchive(files) {
  const encoder = new TextEncoder();
  const localFiles = [];
  const centralDirectory = [];
  let offset = 0;

  files.forEach((file) => {
    const nameBytes = encoder.encode(file.name);
    const contentBytes = encoder.encode(file.content);
    const checksum = crc32(contentBytes);
    const localHeader = buildZipLocalHeader(nameBytes.length, contentBytes.length, checksum);
    const centralHeader = buildZipCentralHeader(nameBytes.length, contentBytes.length, checksum, offset);

    localFiles.push(localHeader, nameBytes, contentBytes);
    centralDirectory.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + contentBytes.length;
  });

  const centralSize = centralDirectory.reduce((size, bytes) => size + bytes.length, 0);
  const endRecord = buildZipEndRecord(files.length, centralSize, offset);
  return concatBytes([...localFiles, ...centralDirectory, endRecord]);
}

function buildZipLocalHeader(nameLength, contentLength, checksum) {
  const header = new Uint8Array(30);
  const view = new DataView(header.buffer);

  view.setUint32(0, 0x04034b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 0x0800, true);
  view.setUint16(8, 0, true);
  view.setUint16(10, 0, true);
  view.setUint16(12, 0x0021, true);
  view.setUint32(14, checksum, true);
  view.setUint32(18, contentLength, true);
  view.setUint32(22, contentLength, true);
  view.setUint16(26, nameLength, true);
  view.setUint16(28, 0, true);
  return header;
}

function buildZipCentralHeader(nameLength, contentLength, checksum, offset) {
  const header = new Uint8Array(46);
  const view = new DataView(header.buffer);

  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 20, true);
  view.setUint16(6, 20, true);
  view.setUint16(8, 0x0800, true);
  view.setUint16(10, 0, true);
  view.setUint16(12, 0, true);
  view.setUint16(14, 0x0021, true);
  view.setUint32(16, checksum, true);
  view.setUint32(20, contentLength, true);
  view.setUint32(24, contentLength, true);
  view.setUint16(28, nameLength, true);
  view.setUint16(30, 0, true);
  view.setUint16(32, 0, true);
  view.setUint16(34, 0, true);
  view.setUint16(36, 0, true);
  view.setUint32(38, 0, true);
  view.setUint32(42, offset, true);
  return header;
}

function buildZipEndRecord(fileCount, centralSize, centralOffset) {
  const record = new Uint8Array(22);
  const view = new DataView(record.buffer);

  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 0, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, fileCount, true);
  view.setUint16(10, fileCount, true);
  view.setUint32(12, centralSize, true);
  view.setUint32(16, centralOffset, true);
  view.setUint16(20, 0, true);
  return record;
}

function concatBytes(chunks) {
  const totalLength = chunks.reduce((length, chunk) => length + chunk.length, 0);
  const bytes = new Uint8Array(totalLength);
  let offset = 0;

  chunks.forEach((chunk) => {
    bytes.set(chunk, offset);
    offset += chunk.length;
  });
  return bytes;
}

function crc32(bytes) {
  let checksum = 0xFFFFFFFF;

  bytes.forEach((byte) => {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      checksum = (checksum >>> 1) ^ (0xEDB88320 & -(checksum & 1));
    }
  });
  return (checksum ^ 0xFFFFFFFF) >>> 0;
}

function toJson(table) {
  const headers = getUniqueHeaders(table);
  const data = getDataRows(table).map((row) =>
    Object.fromEntries(headers.map((header, columnIndex) => [header, row[columnIndex] || ""]))
  );
  return JSON.stringify(data, null, 2);
}

function toSqlInsert(table, tableName) {
  const headers = getUniqueHeaders(table);
  const rows = getDataRows(table);
  const columns = headers.map(quoteSqlIdentifier).join(", ");
  const values = rows.map((row) => `  (${row.map(toSqlValue).join(", ")})`);

  if (values.length === 0) {
    return `-- No data rows found for ${quoteSqlIdentifier(tableName)}.`;
  }

  return `INSERT INTO ${quoteSqlIdentifier(tableName)} (${columns}) VALUES\n${values.join(",\n")};`;
}

function toJavaEntity(table, requestedClassName) {
  const className = toClassName(requestedClassName);
  const fields = getFieldNames(table);
  const declarations = fields.map((field) => `    private String ${field};`).join("\n");
  return `public class ${className} {\n${declarations}\n}`;
}

function toTypeScriptInterface(table, requestedClassName) {
  const className = toClassName(requestedClassName);
  const fields = getFieldNames(table);
  const declarations = fields.map((field) => `  ${field}: string;`).join("\n");
  return `export interface ${className} {\n${declarations}\n}`;
}

function getRows(table) {
  const rows = Array.isArray(table.rows) ? table.rows : [];
  const columnCount = getColumnCount(table);

  if (rows.length === 0 || columnCount === 0) {
    return [[""]];
  }

  return rows.map((row) => padRow(row, columnCount));
}

function getExportTable(table) {
  const selectedColumns = getSelectedColumnIndexes(table);
  if (selectedColumns.length === 0) {
    throw new Error("至少选择一列用于导出。");
  }

  const rows = getRows(table).map((row) =>
    selectedColumns.map((columnIndex) => row[columnIndex] || "")
  );

  return {
    ...table,
    rowCount: rows.length,
    columnCount: selectedColumns.length,
    rows
  };
}

function getSelectedColumnIndexes(table) {
  const columnCount = getColumnCount(table);
  const allColumns = Array.from({ length: columnCount }, (_, columnIndex) => columnIndex);
  if (!Array.isArray(table.selectedColumnIndexes)) {
    return allColumns;
  }

  const validColumns = table.selectedColumnIndexes.filter((columnIndex, index, columnIndexes) => {
    return Number.isInteger(columnIndex)
      && columnIndex >= 0
      && columnIndex < columnCount
      && columnIndexes.indexOf(columnIndex) === index;
  });

  return validColumns.sort((left, right) => left - right);
}

function getDataRows(table) {
  return getRows(table).slice(1);
}

function getColumnCount(table) {
  const rows = Array.isArray(table.rows) ? table.rows : [];
  return rows.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), table.columnCount || 0);
}

function getUniqueHeaders(table) {
  const firstRow = getRows(table)[0];
  const labels = firstRow.map((cell, index) => String(cell || "").trim() || `column_${index + 1}`);
  return makeUnique(labels);
}

function getFieldNames(table) {
  const used = new Set();
  return getUniqueHeaders(table).map((header, index) => {
    let base = toCamelCase(header, index);
    if (JAVA_KEYWORDS.has(base)) {
      base = `${base}Value`;
    }
    return useUniqueIdentifier(base, used);
  });
}

function makeUnique(labels) {
  const used = new Set();

  return labels.map((label) => {
    let candidate = label;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${label}_${suffix}`;
      suffix += 1;
    }
    used.add(candidate);
    return candidate;
  });
}

function useUniqueIdentifier(base, used) {
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

function toCamelCase(value, index) {
  const words = splitIdentifierWords(value);
  let identifier = words
    .map((word, wordIndex) => wordIndex === 0 ? lowerFirst(word) : upperFirst(word))
    .join("")
    .replace(/[^\p{L}\p{N}_$]/gu, "");

  if (!identifier) {
    identifier = `column${index + 1}`;
  }
  if (/^\p{N}/u.test(identifier)) {
    identifier = `field${upperFirst(identifier)}`;
  }
  return lowerFirst(identifier);
}

function toClassName(value) {
  const words = splitIdentifierWords(value || DEFAULT_SETTINGS.className);
  let className = words.map(upperFirst).join("").replace(/[^\p{L}\p{N}_$]/gu, "");

  if (!className) {
    className = DEFAULT_SETTINGS.className;
  }
  if (/^\p{N}/u.test(className)) {
    className = `WebTable${className}`;
  }
  return upperFirst(className);
}

function splitIdentifierWords(value) {
  const cleaned = String(value || "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}_$\s_-]+/gu, " ")
    .trim();

  return cleaned
    .split(/[\s_-]+/u)
    .filter(Boolean)
    .map((word) => /^[A-Z0-9]+$/.test(word) ? word.toLowerCase() : word);
}

function padRow(row, columnCount) {
  return Array.from({ length: columnCount }, (_, columnIndex) => String(row[columnIndex] || ""));
}

function getSpreadsheetColumnWidths(rows) {
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);

  return Array.from({ length: columnCount }, (_, columnIndex) => {
    const contentWidth = rows.reduce((max, row) => {
      return Math.max(max, estimateCellWidth(row[columnIndex] || ""));
    }, 0);
    return Math.max(10, Math.min(44, contentWidth + 3));
  });
}

function estimateCellWidth(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .reduce((max, line) => Math.max(max, estimateLineWidth(line)), 0);
}

function estimateLineWidth(value) {
  return Array.from(String(value || "")).reduce((width, character) => {
    return width + (/[\u0000-\u00ff]/u.test(character) ? 1 : 2);
  }, 0);
}

function excelColumnWidthToPixels(width) {
  return Math.round((width * 7) + 12);
}

function toExcelColumnName(columnIndex) {
  let index = columnIndex + 1;
  let name = "";

  while (index > 0) {
    const remainder = (index - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    index = Math.floor((index - 1) / 26);
  }
  return name;
}

function hasCellLineBreak(value) {
  return /\r|\n/.test(String(value || ""));
}

function escapeMarkdown(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\n/g, "<br>");
}

function escapeCsv(value) {
  const text = String(value || "");
  if (!/[",\r\n]/.test(text)) {
    return text;
  }
  return `"${text.replace(/"/g, "\"\"")}"`;
}

function escapeHtmlCell(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\r\n?/g, "\n")
    .replace(/\n/g, "<br>");
}

function escapeExcelTextCell(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\n]/g, " ");
}

function escapeXmlCell(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function quoteSqlIdentifier(value) {
  const identifier = String(value || "").trim() || DEFAULT_SETTINGS.sqlTableName;
  return `\`${identifier.replace(/`/g, "``")}\``;
}

function toSqlValue(value) {
  const text = String(value || "");
  if (text === "") {
    return "NULL";
  }
  return `'${text.replace(/'/g, "''")}'`;
}

function lowerFirst(value) {
  return value ? value.charAt(0).toLowerCase() + value.slice(1) : value;
}

function upperFirst(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function buildExportFileName(extension) {
  const now = new Date();
  const date = [
    now.getFullYear(),
    padTime(now.getMonth() + 1),
    padTime(now.getDate())
  ].join("");
  const time = [padTime(now.getHours()), padTime(now.getMinutes()), padTime(now.getSeconds())].join("");
  return `webtable-${date}-${time}.${extension}`;
}

function padTime(value) {
  return String(value).padStart(2, "0");
}

function showStatus(message, type) {
  clearTimeout(statusTimer);
  ui.statusMessage.textContent = message;
  ui.statusMessage.className = `status-message is-visible is-${type}`;
  statusTimer = setTimeout(() => {
    ui.statusMessage.className = "status-message";
    ui.statusMessage.textContent = "";
  }, 3200);
}
