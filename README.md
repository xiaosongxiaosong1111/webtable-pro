# WebTable Pro

[English](#english) | [中文](#中文)

## English

WebTable Pro is a lightweight Chrome extension that extracts HTML tables from the current page and converts them into formats that are easy to copy, download, or reuse in development workflows.

It runs fully in the browser. It does not use a backend service, AI service, database, cookies, browsing history, or external network requests.

### Features

- Detects standard HTML tables built with `table`, `thead`, `tbody`, `tr`, `th`, and `td`.
- Shows table index, row count, column count, header preview, and sample rows.
- Lets you choose which columns should be exported.
- Copies tables as Markdown.
- Downloads UTF-8 CSV files.
- Downloads formatted XLSX files with header styling, borders, wrapping, and estimated column widths.
- Copies an Excel-friendly table that can be pasted directly into Excel.
- Copies JSON arrays.
- Copies SQL `INSERT` statements.
- Copies Java Entity classes with `String` fields.
- Copies TypeScript interfaces with `string` fields.
- Saves SQL table name and Java/TypeScript class name settings locally.
- Filters common date picker/calendar UI tables.
- Handles split-header tables used by UI libraries such as Element UI, Ant Design, and vxe-table.

### Installation

1. Open Chrome.
2. Go to `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the `webtable-pro` folder.

This project uses Manifest V3 and does not require a build step or dependency installation.

### Usage

1. Open a web page that contains HTML tables.
2. Click the WebTable Pro icon in the Chrome toolbar.
3. Select the columns you want to export.
4. Choose an output action: Markdown, CSV, XLSX, Excel paste, JSON, SQL, Java, or TypeScript.

### Local Testing

1. Open `test.html` in Chrome.
2. If you open it through `file://`, enable **Allow access to file URLs** on the extension detail page.
3. Click the WebTable Pro icon.
4. The popup should detect the sample data tables and ignore the calendar/date-picker table.
5. Try Markdown, CSV, XLSX, Excel paste, JSON, SQL, Java, and TypeScript exports.

You can also run the smoke test:

```bash
node .smoke-test.js
```

### Conversion Rules

- The first row is treated as the header row, even if the source table does not use `th`.
- Empty columns, selection columns, action columns, and calendar/date-picker UI tables are skipped when detected.
- Column selection affects all output formats.
- JSON object keys are generated from table headers. Empty headers become `column_1`, `column_2`, and duplicate headers get suffixes such as `_2`, `_3`.
- SQL identifiers are wrapped in backticks. Empty strings are exported as `NULL`; non-empty values are exported as strings.
- Java and TypeScript field names are converted to camelCase.
- XLSX files are generated locally in the browser.
- Excel paste writes rich HTML table data when supported, and falls back to tab-separated plain text when needed.

### Permissions And Privacy

The extension declares only these permissions:

- `activeTab`: temporarily reads the current active tab after the user clicks the extension.
- `scripting`: injects `content.js` into the active page to extract HTML tables.
- `storage`: stores SQL table name and class name settings.
- `downloads`: downloads generated CSV/XLSX files.

WebTable Pro does not read cookies, browsing history, passwords, or background pages. Table conversion happens locally in the browser.

### Project Structure

```text
webtable-pro/
  .smoke-test.js
  manifest.json
  popup.html
  popup.css
  popup.js
  content.js
  README.md
  test.html
  icons/
    icon16.png
    icon48.png
    icon128.png
```

## 中文

WebTable Pro 是一个轻量级 Chrome 插件，用于一键提取当前网页中的 HTML 表格，并转换成便于复制、下载或开发复用的格式。

它完全在浏览器本地运行，不接后端服务、不接 AI 服务、不接数据库、不读取 Cookie、不读取浏览历史，也不会发起外部网络请求。

### 功能

- 检测当前页面中使用 `table`、`thead`、`tbody`、`tr`、`th`、`td` 的标准 HTML 表格。
- 展示表格序号、行数、列数、表头预览和前几行数据预览。
- 每个表格都可以选择实际导出的列。
- 复制 Markdown 表格。
- 下载 UTF-8 CSV 文件。
- 下载格式化 XLSX 文件，包含表头样式、边框、自动换行和按内容估算的列宽。
- 复制为可直接粘贴到 Excel 的表格。
- 复制 JSON 数组。
- 复制 SQL `INSERT` 语句。
- 复制 Java Entity 类，字段统一为 `String`。
- 复制 TypeScript Interface，字段统一为 `string`。
- 本地保存 SQL 表名和 Java/TypeScript 类名设置。
- 自动过滤常见日期选择器、日历控件中的 UI 表格。
- 支持 Element UI、Ant Design、vxe-table 等常见 UI 库里的拆分表头表格。

### 安装

1. 打开 Chrome。
2. 进入 `chrome://extensions`。
3. 打开右上角的“开发者模式”。
4. 点击“加载已解压的扩展程序”。
5. 选择本目录 `webtable-pro`。

本项目使用 Manifest V3，不需要构建命令，也不需要安装依赖。

### 使用

1. 打开一个包含 HTML 表格的网页。
2. 点击 Chrome 工具栏中的 WebTable Pro 图标。
3. 选择需要导出的列。
4. 选择导出动作：Markdown、CSV、XLSX、Excel 粘贴、JSON、SQL、Java 或 TypeScript。

### 本地测试

1. 在 Chrome 中打开 `test.html`。
2. 如果使用 `file://` 打开，需要进入扩展详情页，打开“允许访问文件网址”。
3. 点击 WebTable Pro 图标。
4. popup 应检测到示例数据表格，并忽略测试页里的日期选择器表格。
5. 依次测试 Markdown、CSV、XLSX、Excel 粘贴、JSON、SQL、Java 和 TypeScript 导出。

也可以运行烟测脚本：

```bash
node .smoke-test.js
```

### 转换规则

- 默认使用表格第一行作为表头，即使源表格没有使用 `th`。
- 提取时会自动跳过空列、选择列、操作列和日期选择器/日历控件中的 UI 表格。
- 卡片中的导出列选择会同时影响所有输出格式。
- JSON 使用表头作为对象 key。空表头会变成 `column_1`、`column_2`；重复表头会追加 `_2`、`_3`。
- SQL 字段使用反引号包裹。空字符串输出为 `NULL`，非空值按字符串输出。
- Java 和 TypeScript 字段名会转换为 camelCase。
- XLSX 文件在浏览器本地生成。
- Excel 粘贴优先写入富文本 HTML 表格；如果浏览器不支持，则回退为制表符分隔文本。

### 权限与隐私

插件只声明这些权限：

- `activeTab`：用户点击插件后，临时读取当前活动页面。
- `scripting`：在当前活动页面注入 `content.js`，用于提取 HTML 表格。
- `storage`：保存 SQL 表名和类名配置。
- `downloads`：下载生成的 CSV/XLSX 文件。

WebTable Pro 不读取 Cookie、浏览历史、密码或后台页面。表格转换在浏览器本地完成。

### 文件结构

```text
webtable-pro/
  .smoke-test.js
  manifest.json
  popup.html
  popup.css
  popup.js
  content.js
  README.md
  test.html
  icons/
    icon16.png
    icon48.png
    icon128.png
```
