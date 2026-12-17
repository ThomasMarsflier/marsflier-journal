import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const modules = new Map();
for (const id of ["collections", "entry-access", "discovery", "journal-search"]) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync("src/lib/" + id + ".ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  vm.runInNewContext(outputText, { exports, require: name => modules.get(name) });
  modules.set("./" + id, exports);
}

const { searchJournal } = modules.get("./journal-search");
const { discover, matchesTopic } = modules.get("./discovery");
const article = {
  type: "essay", id: "1", status: "published", title: "线性代数", tags: ["矩阵"], excerpt: "关于线性变换",
  content: "cached-passage", meta: { reading_access: "reader" }
};
const entries = [article,
  { ...article, id: "2", title: "藏起来", tags: ["不可见"], meta: {reading_access: "private"} },
  { ...article, id: "3", status: "draft", title: "草稿" },
  { ...article, id: "4", title: "我的日常", content: "public-passage", meta: {reading_access: "public"} }
];

const { rows } = discover(entries);
assert.equal(rows.length, 2);
assert.ok(matchesTopic(rows[0], "数学"));
assert.ok(matchesTopic(rows[0], "矩阵"));
assert.equal(searchJournal(entries, "#线性代数")[0].topic, "线性代数");
assert.equal(searchJournal(entries, "#不可见").length, 0);
for (const q of ["藏起来", "草稿", "cached-passage"]) assert.equal(searchJournal(entries, q).length, 0);
assert.equal(searchJournal(entries, "public-passage")[0].entry.id, "4");
const issues = [{ name: "知夏", slug: "zhixia" }, { name: "知夏", slug: "../else" }];
assert.equal(searchJournal(entries, "@知夏", issues).length, 1);
assert.equal(searchJournal(entries, "@ZHIXIA", issues)[0].href, "/u/zhixia");
assert.equal(searchJournal(entries, "notes", [], [{ title: "notes", readerLink: "javascript:0" }]).length, 0);
console.log("PASS discovery, topic filters, private and reader-only isolation, member routes, link scheme");
