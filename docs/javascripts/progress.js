(() => {
  "use strict";
  const key = "winechord.ctf.progress.v1";
  const stageIds = [
    "start", "basics", "general", "web", "crypto", "forensics",
    "reverse", "pwn", "competition", "specialty",
  ];
  const statuses = new Set(["todo", "learning", "complete", "reviewed"]);
  const maxNoteLength = 2500;
  const maxFileSize = 128 * 1024;
  let records = emptyRecords();
  let unreadableRecord = false;

  function emptyRecords() {
    return Object.fromEntries(stageIds.map((id) => [id, { status: "todo", note: "" }]));
  }

  function validate(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)
        || value.version !== 1 || !value.stages
        || typeof value.stages !== "object" || Array.isArray(value.stages)) {
      throw new Error("备份格式无法识别，请选择由本页导出的 JSON 文件。");
    }
    const result = emptyRecords();
    for (const id of stageIds) {
      if (!Object.hasOwn(value.stages, id)) {
        throw new Error("备份缺少阶段记录，未导入任何内容。");
      }
      const record = value.stages[id];
      if (!record || typeof record !== "object" || Array.isArray(record)
          || !statuses.has(record.status) || typeof record.note !== "string"
          || record.note.length > maxNoteLength) {
        throw new Error("备份包含无效状态或过长笔记，未导入任何内容。");
      }
      // Copy only known fields. Imported strings are assigned as values, never HTML.
      result[id] = { status: record.status, note: record.note };
    }
    return result;
  }

  function message(text) {
    const element = document.getElementById("ctf-progress-message");
    if (element) element.textContent = text;
  }

  function serialize() {
    return JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), stages: records });
  }

  function save() {
    if (unreadableRecord) {
      message("原记录无法读取。请先导入有效备份，或确认重新开始；当前修改尚未保存。");
      return false;
    }
    try {
      localStorage.setItem(key, serialize());
      message("已保存在当前浏览器。建议定期导出备份。");
      return true;
    } catch {
      message("浏览器暂时无法保存。当前修改仍在本页，可以导出备份；刷新后可能丢失。");
      return false;
    }
  }

  function summary() {
    const reviewed = stageIds.filter((id) => records[id].status === "reviewed").length;
    const complete = stageIds.filter((id) => ["complete", "reviewed"].includes(records[id].status)).length;
    const count = document.getElementById("ctf-progress-count");
    const meter = document.getElementById("ctf-progress-meter");
    if (count) count.textContent = "完成练习 " + complete + " / 10 个阶段，其中独立重做 " + reviewed + " 个。";
    if (meter) meter.value = reviewed;
  }

  function render() {
    for (const section of document.querySelectorAll("#ctf-progress [data-stage]")) {
      const record = records[section.dataset.stage];
      if (!record) continue;
      section.querySelector('[data-field="status"]').value = record.status;
      section.querySelector('[data-field="note"]').value = record.note;
    }
    summary();
  }

  function initialize() {
    const root = document.getElementById("ctf-progress");
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "true";
    try {
      const stored = localStorage.getItem(key);
      if (stored !== null) records = validate(JSON.parse(stored));
      unreadableRecord = false;
      message("记录保存在当前浏览器，可随时导出备份。");
    } catch {
      unreadableRecord = true;
      message("原记录无法读取或浏览器存储不可用。请导入备份，或确认重新开始。");
    }
    render();
  }

  function update(event) {
    const field = event.target;
    if (!(field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
    const section = field.closest("#ctf-progress [data-stage]");
    if (!section || !stageIds.includes(section.dataset.stage)) return;
    const record = records[section.dataset.stage];
    if (field.dataset.field === "status" && statuses.has(field.value)) record.status = field.value;
    if (field.dataset.field === "note") record.note = field.value.slice(0, maxNoteLength);
    summary();
    save();
  }

  function exportRecords() {
    const url = URL.createObjectURL(new Blob([serialize()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ctf-progress-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    // Revocation follows the download dispatch rather than racing the browser.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message("备份下载已发起。请将下载文件保存在方便恢复的位置。");
  }

  async function importRecords(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      if (file.size > maxFileSize) throw new Error("文件过大，未导入。请使用本页导出的进度备份。");
      const imported = validate(JSON.parse(await file.text()));
      if (!window.confirm("导入将替换当前十个阶段的记录。建议先导出当前备份。继续导入吗？")) {
        message("已取消导入，当前记录保持原样。");
        return;
      }
      records = imported;
      unreadableRecord = false;
      render();
      save();
    } catch (error) {
      message(error instanceof SyntaxError ? "文件不是有效 JSON，未导入任何内容。" : error.message);
    } finally {
      input.value = "";
    }
  }

  document.addEventListener("input", update);
  document.addEventListener("change", (event) => {
    if (event.target.id === "ctf-progress-import") {
      void importRecords(event.target);
    } else if (event.target instanceof HTMLSelectElement) {
      update(event);
    }
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest && event.target.closest("button");
    if (!button || !button.closest("#ctf-progress")) return;
    if (button.id === "ctf-progress-export") exportRecords();
    if (button.id === "ctf-progress-import-button") {
      document.getElementById("ctf-progress-import").click();
    }
    if (button.id === "ctf-progress-reset"
        && window.confirm("清空当前十个阶段的状态和笔记？建议先导出备份。")) {
      records = emptyRecords();
      unreadableRecord = false;
      render();
      save();
    }
  });

  // Material replaces page content during instant navigation.
  if (typeof document$ !== "undefined") document$.subscribe(initialize);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
