(() => {
  const tables = Array.from(document.querySelectorAll("table"))
    .map((table) => extractTable(table))
    .filter(Boolean)
    .map((table, index) => ({ ...table, index: index + 1 }));

  return { tables };

  function extractTable(table) {
    const headerRows = findSplitHeaderRows(table);
    const rows = [
      ...headerRows,
      ...readRows(table)
    ];
    const sourceColumnCount = rows.reduce((max, row) => Math.max(max, row.length), 0);

    if (!hasDataShape(rows, sourceColumnCount) || isDateWidgetTable(table, rows, sourceColumnCount)) {
      return null;
    }

    const paddedRows = rows.map((row) => padCells(row, sourceColumnCount));
    const dataColumnIndexes = getDataColumnIndexes(paddedRows);
    const cleanedRows = paddedRows.map((row) =>
      dataColumnIndexes.map((columnIndex) => row[columnIndex].text)
    );

    if (!hasDataShape(cleanedRows, dataColumnIndexes.length)) {
      return null;
    }

    return {
      rowCount: cleanedRows.length,
      columnCount: dataColumnIndexes.length,
      hasHeaderCells: headerRows.length > 0 || Boolean(table.querySelector("th")),
      rows: cleanedRows
    };
  }

  function readRows(table) {
    return Array.from(table.rows).map((row) =>
      Array.from(row.cells).map((cell) => readCell(cell))
    );
  }

  function findSplitHeaderRows(table) {
    if (table.querySelector("th")) {
      return [];
    }

    let container = table.parentElement;
    for (let depth = 0; container && depth < 5; depth += 1) {
      if (isSplitTableContainer(container)) {
        const headerTable = findHeaderTable(container, table);
        if (headerTable) {
          return readRows(headerTable);
        }
      }
      container = container.parentElement;
    }

    return [];
  }

  function isSplitTableContainer(element) {
    const className = readElementToken(element, "class");
    return /(el[-_\s]?table|ant[-_\s]?table|vxe[-_\s]?table|data[-_\s]?grid)/i.test(className);
  }

  function findHeaderTable(container, bodyTable) {
    const bodyColumnCount = getDomColumnCount(bodyTable);

    return Array.from(container.querySelectorAll("table")).find((table) => {
      return table !== bodyTable
        && table.querySelector("th")
        && getDomColumnCount(table) === bodyColumnCount;
    }) || null;
  }

  function getDomColumnCount(table) {
    return Array.from(table.rows).reduce((max, row) => Math.max(max, row.cells.length), 0);
  }

  function readCell(cell) {
    return {
      text: readCellText(cell),
      hasInteractiveContent: Boolean(cell.querySelector("a, button, [role='button']")),
      hasSelectionControl: Boolean(cell.querySelector("input[type='checkbox'], input[type='radio']"))
    };
  }

  function readCellText(cell) {
    const text = typeof cell.innerText === "string" ? cell.innerText : cell.textContent || "";
    return text.replace(/\r\n?/g, "\n").trim();
  }

  function hasDataShape(rows, columnCount) {
    if (rows.length < 2 || columnCount < 2) {
      return false;
    }

    return rows.some((row) => {
      const cells = Array.isArray(row) ? row : [];
      return cells.filter((cell) => getCellText(cell) !== "").length >= 2;
    });
  }

  function getDataColumnIndexes(rows) {
    const columnCount = rows[0] ? rows[0].length : 0;

    return Array.from({ length: columnCount }, (_, columnIndex) => columnIndex)
      .filter((columnIndex) => !isEmptyColumn(rows, columnIndex))
      .filter((columnIndex) => !isSelectionColumn(rows, columnIndex))
      .filter((columnIndex) => !isActionColumn(rows, columnIndex));
  }

  function isEmptyColumn(rows, columnIndex) {
    return rows.every((row) => row[columnIndex].text === "");
  }

  function isSelectionColumn(rows, columnIndex) {
    const cells = rows.map((row) => row[columnIndex]);
    const textCells = cells.filter((cell) => cell.text !== "");
    const controlCells = cells.filter((cell) => cell.hasSelectionControl);

    return textCells.length === 0 && controlCells.length >= Math.max(1, cells.length - 1);
  }

  function isActionColumn(rows, columnIndex) {
    const header = normalizeLabel(rows[0][columnIndex].text);
    if (isActionHeader(header)) {
      return true;
    }

    const bodyCells = rows.slice(1).map((row) => row[columnIndex]);
    const interactiveCells = bodyCells.filter((cell) => cell.hasInteractiveContent && cell.text !== "");
    const actionCells = interactiveCells.filter((cell) => isActionText(cell.text));

    return header === ""
      && interactiveCells.length >= Math.max(2, Math.ceil(bodyCells.length * 0.6))
      && actionCells.length === interactiveCells.length;
  }

  function isActionHeader(header) {
    return /^(action|actions|command|commands|manage|operation|operations|option|options|tool|tools|操作|操作列|动作|功能|处理)$/.test(header);
  }

  function isActionText(value) {
    return /(^|[\s\n])(delete|detail|details|edit|remove|view)([\s\n]|$)|删除|详情|查看|编辑|修改|移除|诊断|流程/.test(normalizeLabel(value));
  }

  function isDateWidgetTable(table, rows, columnCount) {
    return hasDateWidgetContext(table) || looksLikeCalendarTable(rows, columnCount);
  }

  function hasDateWidgetContext(table) {
    let element = table;
    let context = "";

    for (let depth = 0; element && depth < 5; depth += 1) {
      context += ` ${readElementToken(element, "class")} ${readElementToken(element, "id")} ${readElementToken(element, "role")} ${readElementToken(element, "aria-label")}`;
      element = element.parentElement;
    }

    return /(calendar|date[-_\s]?picker|datepicker|month[-_\s]?table|year[-_\s]?table|el[-_\s]?picker|laydate|ant[-_\s]?picker)/i.test(context);
  }

  function looksLikeCalendarTable(rows, columnCount) {
    if (columnCount !== 7 || rows.length < 3) {
      return false;
    }

    const firstRow = padCells(rows[0], columnCount);
    const weekdayHeaders = firstRow.filter((cell) => isWeekdayLabel(cell.text)).length;
    const bodyTexts = rows
      .slice(1)
      .flatMap((row) => padCells(row, columnCount))
      .map((cell) => cell.text)
      .filter(Boolean);
    const shortDayNumbers = bodyTexts.filter((text) => /^\d{1,2}$/.test(text)).length;

    return weekdayHeaders >= 5 && shortDayNumbers >= Math.ceil(bodyTexts.length * 0.6);
  }

  function isWeekdayLabel(value) {
    const text = normalizeLabel(value);
    return /^(sun(day)?|mon(day)?|tue(s(day)?)?|wed(nesday)?|thu(r(s(day)?)?)?|fri(day)?|sat(urday)?|周[一二三四五六日天]|星期[一二三四五六日天]|[一二三四五六日])$/.test(text);
  }

  function readElementToken(element, name) {
    if (name === "class") {
      return typeof element.className === "string" ? element.className : "";
    }

    return element.getAttribute(name) || "";
  }

  function normalizeLabel(value) {
    return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function getCellText(cell) {
    return typeof cell === "string" ? cell.trim() : cell && cell.text ? cell.text : "";
  }

  function padCells(row, columnCount) {
    return Array.from({ length: columnCount }, (_, columnIndex) => row[columnIndex] || {
      text: "",
      hasInteractiveContent: false,
      hasSelectionControl: false
    });
  }
})();
