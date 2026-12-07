# 从 HTTP 请求到数据处理

Web 漏洞常不是某个过滤函数写错，而是数据跨过信任边界时，下一层把上一层的声明当成事实。代理、路由、会话、数据库、模板、文件系统和出站客户端都会解释它。理解 Web，就是能指出谁解析数据、谁有资格决定、危险操作最终落在哪一层。

本页用虚构的本地玩具应用 Tinytrack 串联这些边界，不对应任何平台题目。先修是能读懂 HTTP 方法、路径、正文和 Cookie，了解 HTML 标签与属性，见[网络与 HTTP](../fundamentals/network.md)。读完后应能画出数据流，并把修复放到正确的层。练习从 [Web 知识地图](index.md)和[连续题单](practice.md)进入；本页代码不是题解。

## 玩具应用与数据流

Tinytrack 是只有两个租户的工单系统。`ada` 属于 `tenant-a`，能看工单 42；`bob` 属于 `tenant-b`，工单 43 不属于 `ada`。登录后浏览器保存会话 Cookie，服务端用其中的随机标识查到当前主体。核心请求如下：

```http
POST /tickets/42/comments HTTP/1.1
Host: app.demo.test
Cookie: sid=demo-ada
Content-Type: application/x-www-form-urlencoded
Content-Length: 23

body=hi&attachment_id=7
```

服务端内部的数据流应为：

```text
HTTP 字节
  → 代理与 Web 服务器：解析方法、路径、头、正文
  → 路由：/tickets/{id}/comments → 评论处理器
  → 认证：sid → ada
  → 授权：ada 能否在 tenant-a 的 42 号工单评论
  → 校验：正文长度、attachment_id 是否属于该工单
  → SQL：参数绑定写入，查询时按租户过滤
  → 模板：按上下文输出评论
  → 文件：校验、改名、存储并决定如何响应
  → 出站 HTTP：预览链接时允许服务端访问哪里
```

这些步骤中需要辨认真正的信任边界；上游可以说用户提交了 42，但不能替下游决定 `ada` 有权操作 42。

| 边界 | 先回答 | 混淆后果 |
| --- | --- | --- |
| HTTP → 路由 | 哪个值是规范对象？ | 授权与写入错位 |
| 会话 → 主体 | 身份从哪里来？ | 冒充、越权 |
| 参数 → SQL | 数据值还是结构？ | 注入 |
| 数据 → 模板 | 落在哪种上下文？ | XSS |
| URL → 出站客户端 | 谁发请求？ | SSRF |
| 上传声明 → 存储 | 实际内容是什么？ | 伪装、执行或嗅探 |

## 1. HTTP 解析与路由：同一对象只能有一个规范值

路由（route）把方法和路径映射到处理函数。Tinytrack 从路径得到 `ticket_id=42`，又为兼容旧表单从正文读同名值。若授权看路径的 42，写库却用正文的 43，两个组件就在处理不同对象。

**安全小例子**：路径 `/tickets/42/comments`，正文 `ticket_id=43&body=hi`。代理按 42 检查，应用按 43 写入，`ada` 就把评论写到了不属于她的工单。

**风险条件**：同一字段多个来源；重复键被代理和应用取不同值；百分号解码、路径规范化或 `Content-Type` 解析不一致。

**修复**：只解析一次并选权威来源；路径参数只收整数并校验；正文同名键拒绝或忽略；授权、写入和审计使用同一规范对象；歧义输入返回 4xx。

**自测**：路径写 42、正文写 43，服务端该操作哪个工单？“两边都检查”为什么仍可能错？

??? tip "提示"

    以路由 42 为唯一规范值，正文 43 拒绝或忽略；授权和写入都使用它。两边各自检查再各自取值，仍会错位。关键是检查和执行针对同一个值。

## 2. 认证：身份不能由请求正文自报

认证（authentication）回答“你是谁”。Tinytrack 的 `sid` 只是随机标识，不是用户名；服务端查会话存储，得到 `ada` 和 `tenant-a`。若评论接口相信正文的 `user_id`，就等于让请求者自报身份。

**安全小例子**：正常正文 `user_id=ada`，把它改成 `bob` 后，服务端把评论记在 Bob 名下，身份来自请求体。

**风险条件**：信任正文、查询串、普通请求头或隐藏字段中的身份；会话标识可预测、长期不换、退出后仍有效；只看“有没有 Cookie”，不验证是否存在、过期和撤销。

**修复**：用统一中间件从会话或已验证的签名令牌得到主体，业务代码只读这个结果；会话标识用安全随机数，登录后轮换，服务端可撤销并设过期。`HttpOnly`、`Secure`、`SameSite` 分别限制脚本读取、传输通道和跨站携带，但不验证会话、不负责授权，也不是 XSS 或 CSRF 的通用修复。

**自测**：Cookie 加上 `HttpOnly` 后，是否就不用担心冒充和越权？

??? tip "提示"

    不是。`HttpOnly` 只阻止脚本读取 Cookie；脚本仍能在页面发请求。服务端仍要验证会话和过期、支持撤销，并对每个对象授权；它也不能单独阻止 CSRF。

## 3. 授权：每个对象和动作都要重新检查

授权（authorization）回答“这个主体能否对这个对象做这个动作”。已登录不等于能看工单 43。对象级授权缺失常表现为 IDOR（Insecure Direct Object Reference，不安全的直接对象引用）：改一个编号就访问到别人的对象。

**安全小例子**：`ada` 请求 `GET /tickets/43`，处理器只查“已登录”，按 43 返回 Bob 的工单。页面隐藏链接没用，请求可以手动发出。

**风险条件**：只在界面隐藏按钮；只查角色，不查租户或所有权；列表过滤了，详情没过滤；用不可预测 ID 代替授权；批量操作只查第一个对象。

**修复**：服务端按“主体—动作—对象—状态”逐项检查，默认拒绝；查询同时绑定对象和租户，或取出后立即检查，但两者使用同一对象；批量逐个检查；为水平越权和垂直越权写测试。

**自测**：管理员角色是否自动能读所有租户的工单？还需检查什么？

??? tip "提示"

    不自动。角色只说明身份类别，策略还要明确允许哪些动作、租户和对象；最小权限与租户边界要单独表达，不能把“角色是 admin”当成所有对象的通行证。

## 4. SQL：数据值可以绑定，结构必须白名单

SQL（Structured Query Language，结构化查询语言）描述要读写哪些行。参数化查询把结构与数据值分开：占位符只代表值，不会被当成新语法。下面的 SQLite 例子可直接运行：

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute(
    "CREATE TABLE notes "
    "(id INTEGER PRIMARY KEY, owner TEXT, body TEXT, created_at TEXT)"
)
db.executemany(
    "INSERT INTO notes (owner, body, created_at) VALUES (?, ?, ?)",
    [("ada", "hello", "2026-01-01"), ("bob", "secret", "2026-01-02"),
     ("ada", "later", "2026-01-03")],
)

note = db.execute(
    "SELECT body FROM notes WHERE id = ? AND owner = ?",
    (1, "ada"),
).fetchone()
assert note == ("hello",)

sorts = {"newest": "created_at DESC", "oldest": "created_at ASC"}
order_by = sorts["newest"]
rows = db.execute(
    "SELECT body FROM notes WHERE owner = ? ORDER BY " + order_by, ("ada",)
).fetchall()
assert rows == [("later",), ("hello",)]
db.close()
print("参数绑定与标识符白名单示例通过")
```

`note` 查询把 `1` 和 `"ada"` 绑定为值，`WHERE` 结构不变。排序则不同：列名、表名、`ASC`、`DESC` 都是结构，不能写 `ORDER BY ?`。`sorts` 把选择映射成固定常量，其余请求拒绝。

**安全小例子**：正常工单号 42 只返回 42 号行；把输入改成能改变 `WHERE` 逻辑的文本后，如果被拼进语句，数据库会把它当语法。参数化后，同样文本只是一个不匹配的值。

**风险条件**：字符串拼接、格式化或模板构造查询；把 `ORDER BY`、列名、表名直接插入；ORM（对象关系映射）raw 片段拼接；只过滤却仍拼接。

**修复**：数据值全部参数绑定；标识符和排序方向只从应用白名单映射选；数据库账号最小权限；输入校验限制类型、长度和业务范围，但不能替代参数化。参数化只保护值，不判断调用者能否读该行。

**自测**：为什么不能写 `ORDER BY ?` 让用户选列？产品要两种排序时怎么做？

??? tip "提示"

    占位符绑定值，数据库不会把绑定值当列名或关键字；`ORDER BY ?` 只按一个常量排序。应让请求选 `newest` 或 `oldest`，服务端映射到固定的 `created_at DESC` 或 `created_at ASC`，其余拒绝。

## 5. 模板与 XSS：同一数据在不同上下文有不同语法

浏览器把 HTML 文本解析成 DOM（Document Object Model，文档对象模型）。XSS（Cross-Site Scripting，跨站脚本）是让不可信数据在浏览器里被当作标签、属性或脚本。Tinytrack 若把评论放进 `<p>{{ body }}</p>`，模板的 HTML 自动转义会显示字符；若用 `|safe`、`innerHTML` 或拼进 `<script>`，同一数据就进入另一种语法。

**安全小例子**：评论含 `<b>hi</b>`。在 HTML 文本位置，转义后显示这些字符；在未转义的 `innerHTML` 里，浏览器把它解析成元素。若落在事件属性或脚本字符串中，HTML 转义仍不够。

**风险条件**：关闭自动转义、用 `|safe`、拼进 `onclick` 或 `<script>`、把用户 URL 直接放进 `href`、用 `innerHTML` 写不可信文本、只按黑名单过滤标签。

**修复**：按上下文编码：HTML 文本、属性、JavaScript、URL、CSS 各有规则；优先用模板自动转义和 `textContent`，避免内联脚本；URL 限制协议和主机；CSP（Content Security Policy，内容安全策略）只作纵深防御。`HttpOnly` 不会阻止 XSS 发请求或改页面，不是 XSS 修复。

**自测**：把 `<` 和 `>` 转成实体后，放进 HTML 文本、`<script>` 字符串和 `href` 都安全吗？

??? tip "提示"

    不是。实体转义适合 HTML 文本和带引号的属性值，不等于 JavaScript 字符串编码或 URL 处理；脚本上下文应避免拼接，URL 还要校验协议与目标。安全取决于最终语法位置。

## 6. SSRF：先问是谁在发起请求

SSRF（Server-Side Request Forgery，服务端请求伪造）不是让浏览器访问某个地址，而是让服务端应用替请求者发起出站请求。Tinytrack 的 `POST /preview` 接受 `url`，服务端取回标题。请求者控制地址，真正发请求的是应用进程。

**安全小例子**：正常只访问公网示例站；把 `url` 改为 `http://127.0.0.1:8080/admin`，应用从自己的回环接口取回管理页。浏览器能否访问不重要，请求由服务器发出。

**风险条件**：接受任意协议、主机和端口；只用字符串黑名单；重定向后不复查；DNS rebinding（DNS 重绑定）让解析结果变化；原样返回响应；应用网络能访问内网、链路本地或云元数据地址。

**修复**：默认拒绝出站，按业务设协议、主机、端口和路径白名单；建立连接时校验并固定实际地址，重定向每跳复查或禁止；网络层限制内网和元数据地址；设超时和响应大小上限，不携带用户凭据。CORS 管不到服务端出站请求。

**自测**：浏览器访问 `127.0.0.1:8080` 失败，预览却返回页面。原因是什么？关闭 CORS 能修复吗？

??? tip "提示"

    预览让服务端从自己的网络位置访问了回环地址，问题在出站目标校验，不是浏览器同源策略。CORS 只约束浏览器是否把响应交给脚本，不能阻止或保护服务端 HTTP 客户端。

## 7. 文件上传：声明、扩展名和实际内容不是一回事

上传请求的 `Content-Type` 和文件名是客户端声明，不是事实。MIME（Multipurpose Internet Mail Extensions，媒体类型）在这里指声明的媒体类型；扩展名只是命名习惯。Tinytrack 的 `POST /tickets/42/attachment` 收到 `avatar.png` 和 `image/png`，字节却可能不是 PNG。

**安全小例子**：文件名 `avatar.png`、声明 `image/png`，实际字节却是 HTML。服务端只看声明，把文件放进 Web 根目录并内联返回，浏览器可能按 HTML 解释。能否执行还取决于存储位置和服务器配置。

**风险条件**：信任文件名或 `Content-Type`；只黑名单扩展名；保留原始名和路径分隔符；上传目录可执行；文件和 Web 根目录同处；不限大小；下载不做对象级授权。

**修复**：限制大小；服务端生成文件名；存到 Web 根目录外或对象存储；按允许类型解码并重新编码，不只查魔数；扩展名和媒体类型白名单；响应加正确的 `Content-Type`、`Content-Disposition: attachment`、`X-Content-Type-Options: nosniff`；上传目录禁用脚本解释与执行，必要时用独立域名；下载前检查对象权限。

**自测**：扩展名改 `.png`、`Content-Type` 改 `image/png`，是否就安全？只查签名为何不够？

??? tip "提示"

    不能。声明和文件名都能伪造；签名只说明开头像某格式，不能证明整个文件可安全解析。应在隔离环境解码、重编码，并结合存储位置、不可执行、响应头和下载授权。

## 8. CORS 与 Cookie：浏览器边界不是通用修复

CORS（Cross-Origin Resource Sharing，跨源资源共享）是服务器告诉浏览器“哪些源可以读取这个响应”的机制。源（origin）由 scheme、host、port 组成。关键是：CORS 不禁止所有跨源发送。表单提交、顶层导航和 `no-cors` 请求仍可能到达服务器；简单请求不触发预检，非简单请求才先发 `OPTIONS`。CORS 主要限制浏览器是否把响应交给脚本，不是服务端授权。

**安全小例子**：`https://evil.demo.test` 的 HTML 自动提交表单到 `https://app.demo.test/tickets/42/delete`。如果用户的 Cookie 随这个 POST 携带，而服务端缺少对应校验，就可能发生 CSRF（Cross-Site Request Forgery，跨站请求伪造）。攻击页不需要读响应，关闭 CORS 也挡不住发送。

**风险条件**：用 GET 删除或转账；只靠 Cookie 自动携带；没有 CSRF token 或 Origin 校验；把 `SameSite` 当唯一防线；把 CORS 当认证；把 `HttpOnly` 当完整 XSS 修复。`SameSite` 不覆盖同站子域和所有导航；`Secure` 只管传输通道。

**修复**：状态变更用 POST 等非安全方法并在服务端校验；用 CSRF token（与会话绑定的校验值），必要时校验 `Origin`；敏感操作重新认证；`SameSite`、`HttpOnly`、`Secure` 只作纵深防御；CORS 只向确需跨源读取的接口开放，明确源、方法和头，带凭据时不能用通配符；服务端仍独立认证和授权。

**自测**：完全不发 CORS 头，能阻止另一源用表单 POST 吗？`SameSite=Strict` 能替代 CSRF token 吗？

??? tip "提示"

    不能阻止表单 POST。CORS 主要限制读取响应，跨源表单仍可发送；Cookie 是否随请求发送由 `SameSite` 等规则决定。`SameSite=Strict` 能降低一类风险，但不覆盖所有部署和交互，也不能替代 token、Origin 校验和授权。

## 四个检查问题

把一条评论压成四问：规范输入是什么？主体从哪里来，是否对该对象重新授权？数据进入 SQL、HTML、文件或 HTTP 客户端时，是值还是语法？修复放在哪一层？能答出这四问，才算能解释一类问题。练习范围见[合法边界与实验安全](../guide/lab-safety.md)。

## Reference

- [RFC 9110 · HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html)：HTTP 语义。
- [OWASP · SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)：参数绑定与标识符白名单。
- [OWASP · Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html)：按上下文编码。
- [OWASP · Server Side Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)：出站请求校验。
- [OWASP · File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)：上传校验与存储。
- [OWASP · Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)：对象级授权。
- [MDN · Cross-Origin Resource Sharing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)：预检与读取边界。
- [CTF Wiki · Web 简介](https://ctf-wiki.org/web/introduction/)：通用 Web 安全知识入口。
