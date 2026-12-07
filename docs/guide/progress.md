# 学习进度

按自己的节奏记录练习。每阶段做完自测，再选择“完成练习”；隔一段时间关闭笔记复现，再选择“独立重做”。周次是参考，已经掌握的内容可以通过自测后跳过。

记录保存在当前浏览器中，刷新页面会继续保留。换浏览器或清理网站数据会影响记录，可以导出备份，再导入到另一台设备。这里记录的是自己的学习情况，不会向服务器发送题目笔记。

<div id="ctf-progress" markdown="1">

<div class="ctf-progress-summary">
<p id="ctf-progress-count">正在读取进度……</p>
<progress id="ctf-progress-meter" max="10" value="0" aria-label="独立重做的阶段数"></progress>
<p id="ctf-progress-message" role="status" aria-live="polite"></p>
</div>

<div class="ctf-progress-actions">
<button type="button" id="ctf-progress-export">导出备份</button>
<button type="button" id="ctf-progress-import-button">导入备份</button>
<input type="file" id="ctf-progress-import" accept="application/json,.json" aria-label="选择进度备份" hidden />
<button type="button" id="ctf-progress-reset">重新开始</button>
</div>

<noscript><p>启用 JavaScript 后可以保存和导入进度；也可以使用下面的手工记录表。</p></noscript>

<section class="ctf-progress-stage" data-stage="start">
<h3>0：开始练习</h3>
<p>第 1 周 · <a href="../first-week/">打开练习章节</a></p>
<label for="status-start">练习状态</label>
<select id="status-start" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-start">本阶段的题目、卡点与下次计划</label>
<textarea id="note-start" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="basics">
<h3>1：共同基础</h3>
<p>第 2～4 周 · <a href="../../fundamentals/linux/">打开练习章节</a></p>
<label for="status-basics">练习状态</label>
<select id="status-basics" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-basics">本阶段的题目、卡点与下次计划</label>
<textarea id="note-basics" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="general">
<h3>2：通用小题</h3>
<p>第 5～6 周 · <a href="../roadmap/#stage-general">打开练习章节</a></p>
<label for="status-general">练习状态</label>
<select id="status-general" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-general">本阶段的题目、卡点与下次计划</label>
<textarea id="note-general" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="web">
<h3>3：Web 入门</h3>
<p>第 7～11 周 · <a href="../../web/practice/">打开练习章节</a></p>
<label for="status-web">练习状态</label>
<select id="status-web" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-web">本阶段的题目、卡点与下次计划</label>
<textarea id="note-web" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="crypto">
<h3>4：密码学入门</h3>
<p>第 12～15 周 · <a href="../../crypto/practice/">打开练习章节</a></p>
<label for="status-crypto">练习状态</label>
<select id="status-crypto" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-crypto">本阶段的题目、卡点与下次计划</label>
<textarea id="note-crypto" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="forensics">
<h3>5：取证与 Misc</h3>
<p>第 16～18 周 · <a href="../../forensics/practice/">打开练习章节</a></p>
<label for="status-forensics">练习状态</label>
<select id="status-forensics" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-forensics">本阶段的题目、卡点与下次计划</label>
<textarea id="note-forensics" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="reverse">
<h3>6：逆向入门</h3>
<p>第 19～22 周 · <a href="../../reverse/practice/">打开练习章节</a></p>
<label for="status-reverse">练习状态</label>
<select id="status-reverse" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-reverse">本阶段的题目、卡点与下次计划</label>
<textarea id="note-reverse" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="pwn">
<h3>7：Pwn 入门</h3>
<p>第 23～26 周 · <a href="../../pwn/practice/">打开练习章节</a></p>
<label for="status-pwn">练习状态</label>
<select id="status-pwn" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-pwn">本阶段的题目、卡点与下次计划</label>
<textarea id="note-pwn" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="competition">
<h3>8：综合比赛</h3>
<p>第 27～28 周 · <a href="../competition/">打开练习章节</a></p>
<label for="status-competition">练习状态</label>
<select id="status-competition" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-competition">本阶段的题目、卡点与下次计划</label>
<textarea id="note-competition" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

<section class="ctf-progress-stage" data-stage="specialty">
<h3>9：一个主攻方向</h3>
<p>第 29～40 周 · <a href="../roadmap/#stage-specialty">打开练习章节</a></p>
<label for="status-specialty">练习状态</label>
<select id="status-specialty" data-field="status">
<option value="todo">未开始</option><option value="learning">正在练习</option><option value="complete">完成练习</option><option value="reviewed">独立重做</option>
</select>
<label for="note-specialty">本阶段的题目、卡点与下次计划</label>
<textarea id="note-specialty" data-field="note" rows="3" maxlength="2500" placeholder="例如：完成前四题；下一次关闭笔记重做第二题。"></textarea>
</section>

</div>

## 记录怎样才有帮助

- 写题名和做到了哪一步，例如“读懂输入解析，尚未确定比较位置”。
- 提示完成和独立完成分开记；看过完整题解后，安排一次独立重做。
- 下次计划写成一个具体任务，例如“检查响应差异是否受缓存影响”。
- 给记录保留可复现的脚本和环境，完整格式见 [Writeup 模板](../writeups/template.md)。

## 手工记录表

| 日期 | 题目与阶段 | 完成方式 | 关键观察 | 下次验证或重做 |
| --- | --- | --- | --- | --- |
| 填写日期 | 填写题名 | 独立、提示或题解复现 | 写一条已确认事实 | 写一个具体任务 |

操作方法见[题解与复习](review.md)，完整路线见[从第一道题到独立比赛](roadmap.md)。
