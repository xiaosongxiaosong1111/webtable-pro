# WebTable Pro

WebTable Pro 是一个轻量 Chrome Extension MVP。用户点击插件按钮后，它读取当前页面中的标准 HTML `table`，并在 popup 中转换为 Markdown、格式化 XLSX、Excel 粘贴表格、CSV、JSON、SQL Insert、Java Entity 或 TypeScript Interface。

## 功能

- 检测当前页面中使用 `table`、`thead`、`tbody`、`tr`、`th`、`td` 的表格。
- 展示表格序号、行数、列数、表头预览和前几行数据预览。
- 每个表格可勾选实际导出的列，手动排除自动识别后仍不需要的列。
- 复制 Markdown 表格。
- 下载格式化 XLSX，包含表头样式、边框、自动换行和按内容估算的列宽。
- 复制为可直接粘贴到 Excel 的表格。
- 下载 UTF-8 CSV 文件，文件名格式为 `webtable-YYYYMMDD-HHmmss.csv`。
- 复制 JSON 数组。
- 复制 SQL Insert 语句。
- 复制 Java Entity 类，字段统一为 `String`。
- 复制 TypeScript Interface，字段统一为 `string`。
- 保存 SQL 表名和 Java/TypeScript 类名设置。

## 本地安装

1. 打开 Chrome。
2. 进入 `chrome://extensions`。
3. 打开右上角的“开发者模式”。
4. 点击“加载已解压的扩展程序”。
5. 选择本目录 `webtable-pro`。

这个项目使用 Manifest V3，不需要构建命令，不需要安装依赖。

## 本地测试

1. 在 Chrome 中打开本目录的 `test.html`。
2. 如果使用 `file://` 打开 `test.html`，进入 WebTable Pro 的扩展详情页，打开“允许访问文件网址”。也可以通过本地静态服务器访问 `test.html`。
3. 点击浏览器工具栏中的 WebTable Pro 图标。
4. popup 应检测到 5 个数据表格，并忽略测试页中的日期选择器表格。
5. 在第 3 个无 `thead` 的表格上复制 Markdown，第一行应作为表头。
6. 在任一表格上点击 XLSX，打开下载的 Excel 文件，表头、边框、换行和列宽应比 CSV 更易读。
7. 在任一表格上点击 Excel 粘贴，切到 Excel 工作表粘贴，表格应按行列落入单元格并带基础样式。
8. 在第 4 个表格上下载 CSV，并用 Excel 打开，逗号、双引号、换行单元格应被正确转义。
9. 依次复制 JSON、SQL Insert、Java Entity 和 TypeScript Interface，检查剪贴板内容。
10. 修改 SQL 表名和类名，关闭 popup 后重新打开，输入值应继续保留。
11. 点击刷新按钮，popup 应重新检测当前页面表格。

## 转换规则

- Markdown 使用表格第一行作为表头。即使页面没有 `th`，第一行也仍作为表头。
- 提取时会忽略日期选择器/日历控件中的 UI 表格，并跳过空列、选择列和明确标记为操作列的列。
- 卡片中的导出列勾选会同时影响 Markdown、CSV、XLSX、Excel 粘贴、JSON、SQL、Java 和 TypeScript 输出。
- JSON 使用表头作为对象 key。空表头会变成 `column_1`、`column_2`；重复表头会追加 `_2`、`_3`。
- SQL 字段来自表头并使用反引号包裹。第一版所有非空值都按字符串输出，单引号会写成两个单引号。
- SQL 空字符串统一输出为 `NULL`。
- Java 和 TypeScript 字段名会把 snake_case、kebab-case 和空格分隔的表头转换为 camelCase。
- Java 和 TypeScript 字段重名时会追加数字后缀。
- XLSX 用浏览器本地生成，表头使用样式，单元格加边框并开启换行，列宽按页面表格内容估算。
- Excel 粘贴优先写入带基础样式的 HTML 表格到剪贴板；如果浏览器拒绝富文本剪贴板写入，则回退为制表符分隔文本。
- CSV 使用双引号包裹含逗号、双引号或换行的单元格，并把单元格中的双引号写成两个双引号。CSV 是纯文本格式，不能保存列宽、颜色、边框或自动换行样式；需要可读格式时优先用 XLSX 或 Excel 粘贴。

## 权限与隐私

Manifest 只声明这些权限：

- `activeTab`：用户点击插件后，临时读取当前活动页面。
- `scripting`：在当前活动页面注入 `content.js` 来提取标准 HTML 表格。
- `storage`：只保存 SQL 表名和类名配置。
- `downloads`：下载生成的 CSV/XLSX 文件。

WebTable Pro MVP 不接 AI，不接后端，不接数据库，不读取浏览历史，不读取 Cookie，也不声明 `tabs`、`history` 或 `webRequest` 权限。表格转换在浏览器本地完成。

## 文件结构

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
