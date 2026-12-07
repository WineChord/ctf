# Web 连续题单：服务端基础、SQL 与 XSS

先完成 15 道服务端基础实验，再进入 8 道 SQL 进阶实验，最后做 4 道基础 XSS。下面按顺序列出官方原名、入口、先修和看提示前的检查；完成后还有 4 道路径遍历专项加练和跨实验任务。

!!! info "核对日期与练习边界"

    题名、链接和难度在 2026-12-07 核对。PortSwigger 实验免费，注册账号后按题启动临时实例并保存进度；实例和进度以当前页面为准。所有请求只发向该实验为你启动的实例，不对平台其他服务、其他选手或第三方系统发请求。边界见[实验安全](../guide/lab-safety.md)。

    如果需要通用题，picoCTF 已迁到 [CyLab Security Academy](https://cylabacademy.org/learners.html)，历史题在 [Challenge Library](https://learn.cylabacademy.org/library) 按题名搜索；本页不依赖旧题地址。

## 先修：能完成这 8 项再开始

| 自测 | 达标表现 |
| --- | --- |
| 抓一个登录请求 | 能指出方法、路径、参数、Cookie 和状态码 |
| 原样重放 | 能识别正常变化，保存可重复的行为基线 |
| 只改一个参数 | 能说清哪一个变量变了，其他变量保持不变 |
| 读 HTML | 能找到表单 action、隐藏字段和外链脚本 |
| 写 10 行 Python | 带 timeout，循环发请求，保存状态码与长度 |
| 解释 SQL WHERE | 能说出条件如何筛选行，UNION 对列数和类型有什么要求 |
| 解释同源 | 能说出 scheme、host、port 三者共同决定 Origin |
| 解释 DOM | 能区分服务器返回的 HTML 与浏览器运行后的 DOM（对象树） |

HTTP 与浏览器基础见[网络与 HTTP](../fundamentals/network.md)；脚本基础见 [Python 解题工作台](../fundamentals/python.md)；Burp 代理与 Repeater 配置见[工具与工作台](../guide/tooling.md)。卡住时先按[解题方法](../guide/methodology.md)保存证据，再问“哪一层把数据当成了语法”。

## 题单结构与级别

官方服务端路径包含任务 1–15，其中最后两题是 SQL 基础。1–15 全部是 Apprentice。任务 16–23 来自 SQL injection 专题，全部是 Practitioner；24–27 是四道基础 XSS，仍是 Apprentice。不要把 16–23 当成 Apprentice 的加长版。合计 19 道 Apprentice、8 道 Practitioner。

| 阶段 | 任务 | 任务数 | 指定实验 | 级别 | 阶段目标 |
| --- | --- | --- | --- | --- | --- |
| A 路径与访问控制 | 1–6 | 6 | 6 | Apprentice | 解释路径规范化与对象级授权 |
| B 认证与 SSRF | 7–10 | 4 | 4 | Apprentice | 画出认证状态机与请求发起方 |
| C 上传与命令注入 | 11–13 | 3 | 3 | Apprentice | 追踪文件生命周期与 Shell 拼接 |
| D SQL 基础 | 14–15 | 2 | 2 | Apprentice | 证明注入并解释隐藏数据、登录绕过 |
| E UNION 与盲注 | 16–23 | 8 | 8 | Practitioner | 完成数据提取与可重复的盲注信号 |
| F 基础 XSS | 24–27 | 4 | 4 | Apprentice | 区分反射、存储、DOM 与上下文 |
| G 迁移 | 28–32 | 5 | 0 | 混合 | 复测、修复对照与未知题型 |

这一轮的完成标准是：27 道实验至少各完成一次；至少 5 次关闭笔记复测；能对任一题画出数据流；能解释 3 个失败样本；能写 1 份修复对照并完成 1 次未知题型盲测。

## 每次实验的固定步骤

1. 启动独立实例，记下题名、级别和开始时间。
2. 用浏览器完成正常流程，Burp 抓最小请求；保存方法、路径、参数、Cookie、状态码和正文长度。
3. 在 Burp Repeater（重放单个请求）中原样重放，确认基线可重复。
4. 只改一个变量，做 3 次对照；先记录差异，再解释原因。
5. 达成目标后停止，不扩大数据访问；写 5 行记录：假设、改动、观察、结论、修复。
6. 关闭实例；24 小时后复测，或换实例重做。

!!! warning "先保存，再修改"

    每次改动前保留原始请求。只保留最后一次成功请求，会让“为什么成功”无法复现，也会把偶然差异误当成规律。

卡住时先过一遍：是否保存了原始请求？是否只改了一个变量？差异是否重复出现？能否说出数据从哪一层进入、在哪一层被解释？当前操作是否仍在题目实例内？这五问没有答案时，看提示通常只会得到一条记不住的步骤。

## 阶段 A：路径与访问控制（任务 1–6）

先修：HTTP 参数、URL 编码、Cookie、Burp Repeater；知道“认证”回答“你是谁”，“授权”回答“你能做什么”。IDOR（不安全的直接对象引用）指直接修改对象标识去访问无权对象；任务 5、6 都属于这一类。官方入口是 [Path traversal](https://portswigger.net/web-security/file-path-traversal) 与 [Access control](https://portswigger.net/web-security/access-control)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 1 | [File path traversal, simple case](https://portswigger.net/web-security/file-path-traversal/lab-simple) | Apprentice | URL 参数、路径规范化、Repeater | 找到真正读取文件的参数；确认是拼接还是规范化；404、400 与内容差异分别说明什么 |
| 2 | [Unprotected admin functionality](https://portswigger.net/web-security/access-control/lab-unprotected-admin-functionality) | Apprentice | 状态码、目录与公开文件 | 先看站点公开的爬虫约定和前端资源；直接访问管理路径是否返回页面 |
| 3 | [Unprotected admin functionality with unpredictable URL](https://portswigger.net/web-security/access-control/lab-unprotected-admin-functionality-with-unpredictable-url) | Apprentice | 查看源代码、阅读前端脚本 | 管理路径是否出现在首页 HTML 或脚本中；不要遍历整个站点 |
| 4 | [User role controlled by request parameter](https://portswigger.net/web-security/access-control/lab-user-role-controlled-by-request-parameter) | Apprentice | Cookie、编码、服务端会话 | 角色由哪个字段决定；改后服务端是否重新授权；不要只看按钮消失 |
| 5 | [User ID controlled by request parameter, with unpredictable user IDs](https://portswigger.net/web-security/access-control/lab-user-id-controlled-by-request-parameter-with-unpredictable-user-ids) | Apprentice | IDOR、对象 ID、公开内容枚举 | 当前对象 ID 从哪来；公开页面是否泄露其他用户 ID；换成他人 ID 后服务端是否校验 |
| 6 | [User ID controlled by request parameter with password disclosure](https://portswigger.net/web-security/access-control/lab-user-id-controlled-by-request-parameter-with-password-disclosure) | Apprentice | HTML 表单、账户页、敏感字段 | 账户页是否回填敏感值；换 ID 后响应差异；密码是否出现在 HTML 中 |

做访问控制题时，把每个请求写成“主体—动作—对象”三元组。例如“普通用户—读取—他人订单”。服务端如果只验证了“主体已登录”，没有验证“对象属于该主体”，就是水平越权；如果连主体角色都没有在服务端检查，只在前端隐藏按钮，那连有效的访问控制都算不上。

??? tip "提示：先找检查点，不要先找绕过"

    对每个请求问：服务端从哪里读取身份？在哪一行代码或哪一层中间件做授权？它检查的是“已登录”“有角色”还是“这个对象属于我”？三种检查回答的是不同问题。

**验收**：关闭笔记重做 1 道路径题 + 1 道访问控制；用三元组解释每个请求，指出服务端在哪一步缺少检查。**常见失败**：只改 URL 不看 Cookie 或方法；把 403 当“不存在”；只观察页面显示，不检查服务端响应。

## 阶段 B：认证与 SSRF（任务 7–10）

先修：登录流程、会话 Cookie、302 重定向、URL 结构、私有地址概念。2FA（双因素认证）要求在密码之外再验证一个因素；SSRF（服务端请求伪造）则是让服务器替请求者发起请求。官方入口是 [Authentication](https://portswigger.net/web-security/authentication) 与 [SSRF](https://portswigger.net/web-security/ssrf)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 7 | [Username enumeration via different responses](https://portswigger.net/web-security/authentication/password-based/lab-username-enumeration-via-different-responses) | Apprentice | 登录流程、响应差异、Burp Intruder（批量改参数）或 Python | 固定密码，比较无效用户名与有效用户名的文字、长度、状态；是否被锁定；控制速率 |
| 8 | [2FA simple bypass](https://portswigger.net/web-security/authentication/multi-factor/lab-2fa-simple-bypass) | Apprentice | 会话 Cookie、302、认证状态 | 第一因子通过后会话处于什么状态；直接访问账户页是否还要求第二因子；不要爆破验证码 |
| 9 | [Basic SSRF against the local server](https://portswigger.net/web-security/ssrf/lab-basic-ssrf-against-localhost) | Apprentice | URL 结构、回环地址（本机）、服务端请求 | 哪个参数让服务器发起请求；响应是否来自内部；只访问题目实例的本机管理面 |
| 10 | [Basic SSRF against another back-end system](https://portswigger.net/web-security/ssrf/lab-basic-ssrf-against-backend-system) | Apprentice | 私有网段、端口、差异比较 | 目标在哪个私有网段；端口是否固定；扫描范围要小，按题面范围 |

第 7 题的官方候选表见 [Authentication lab usernames](https://portswigger.net/web-security/authentication/auth-lab-usernames) 与 [Authentication lab passwords](https://portswigger.net/web-security/authentication/auth-lab-passwords)，不要从别处复制大字典；Burp Community 的 Intruder 有速率限制，必要时用 Python 串行请求并加延迟。第 9、10 题的关键不是“浏览器能不能访问”，而是“哪台机器替我们发起了请求”。

??? tip "提示：认证是状态机"

    把登录拆成“第一因子通过—第二因子通过—会话建立”三个状态。每做一步，问服务端到底记录了哪个状态；不要只看浏览器跳到了哪个页面。

**验收**：重做 2FA 或 SSRF 一题；画出“第一因子→第二因子→会话”或“浏览器→应用→内部服务”的请求链。**常见失败**：把 302 当成功；只改前端状态；用浏览器直接访问内部地址，而不是让服务端发起请求；扫描超出题目范围。

## 阶段 C：上传与命令注入（任务 11–13）

先修：multipart（文件和字段一起提交的表单编码）、MIME（Content-Type 声明的媒体类型）、文件路径、Shell 元字符（Shell 解释的特殊字符）。官方入口是 [File upload](https://portswigger.net/web-security/file-upload) 与 [OS command injection](https://portswigger.net/web-security/os-command-injection)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 11 | [Remote code execution via web shell upload](https://portswigger.net/web-security/file-upload/lab-file-upload-remote-code-execution-via-web-shell-upload) | Apprentice | multipart、扩展名、Web 根目录 | 上传后文件在哪里；扩展名是否保留；访问上传文件返回什么；不要上传破坏性脚本 |
| 12 | [Web shell upload via Content-Type restriction bypass](https://portswigger.net/web-security/file-upload/lab-file-upload-web-shell-upload-via-content-type-restriction-bypass) | Apprentice | MIME、Content-Type、上传校验 | 服务端检查的是 Content-Type、扩展名还是内容；改哪个字段后响应变化；上传目录是否可执行 |
| 13 | [OS command injection, simple case](https://portswigger.net/web-security/os-command-injection/lab-simple) | Apprentice | Shell 元字符、命令分隔、回显 | 哪个参数进入命令；回显在哪；先用无害命令确认执行；不要用删除或写文件命令 |

上传题沿着这条链问：哪一步只检查了声明，哪一步真正决定文件能否执行。

```text
选择文件 → multipart 请求 → 临时目录 → 类型/扩展名/内容检查 → 最终目录 → 通过 URL 访问
```

命令注入题则沿着“参数→拼接→Shell 解析→命令执行→回显或副作用”追踪。先用只读命令确认执行，再考虑如何读取题目指定文件；不要在题目实例里留下持久化后门。

??? tip "提示：上传后问三个问题"

    文件被存到哪里？访问 URL 是什么？服务器会不会执行这个扩展名？三个答案都来自响应和页面，不要靠猜。

**验收**：重做一题，换一种文件类型或命令分隔方式；说明哪一层检查被绕过。**常见失败**：上传成功就认为可执行；忽略 Content-Type 与扩展名的检查顺序；命令注入用破坏性命令；无回显就放弃，没有测试盲执行或时间信号。

## 阶段 D：SQL 基础（任务 14–15）

先修：SELECT、WHERE、SQL 注释、URL 编码；能解释“查询返回几列”为什么影响后续 UNION（按列合并查询结果）。官方入口是 [SQL injection](https://portswigger.net/web-security/sql-injection)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 14 | [SQL injection vulnerability in WHERE clause allowing retrieval of hidden data](https://portswigger.net/web-security/sql-injection/lab-retrieve-hidden-data) | Apprentice | SELECT、WHERE、注释、URL 编码 | 参数是否进入查询；引号是否改变结果；恒真条件是否返回额外行；避免破坏数据 |
| 15 | [SQL injection vulnerability allowing login bypass](https://portswigger.net/web-security/sql-injection/lab-login-bypass) | Apprentice | 登录查询、布尔逻辑、会话 | 用户名是否进入 WHERE；能否让条件成立；不要修改其他账号 |

SQL 基础题先确定输入进入哪条查询，用对照验证条件是否改变。进入 UNION 题后，再确认列数和可回显的文本列。第 14 题关注“筛选条件被改变后多返回了什么”，第 15 题关注“认证查询的条件是否被改变”，两者的观察对象不同。

??? tip "提示：先证明，再提取"

    能报错不等于能注入，能注入不等于能取数。先用一个会改变结果集的布尔条件证明影响，再讨论 UNION、元数据和盲注。

**验收**：重做两道 SQL 基础；先写假设再发请求，能区分“报错”“空白”“返回额外行”。**常见失败**：把 SQL 报错当注入证明；列数或类型不匹配时继续堆引号；不区分登录绕过与数据提取。

## 阶段 E：UNION 与盲注（任务 16–23）

先修：完成任务 14–15；理解 UNION 的列数与类型要求、布尔逻辑、Python 计时。八道全部是 Practitioner，允许更慢；其中盲注（页面不直接回显数据，只能通过真假、错误或时间推断）需要更稳定的测量。官方入口是 [UNION attacks](https://portswigger.net/web-security/sql-injection/union-attacks)、[Examining the database](https://portswigger.net/web-security/sql-injection/examining-the-database) 与 [Blind SQL injection](https://portswigger.net/web-security/sql-injection/blind)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 16 | [SQL injection UNION attack, determining the number of columns returned by the query](https://portswigger.net/web-security/sql-injection/union-attacks/lab-determine-number-of-columns) | Practitioner | UNION、列数、NULL 占位 | 列数不一致时页面如何变化；逐列增加占位；不要一次塞入长 payload |
| 17 | [SQL injection UNION attack, finding a column containing text](https://portswigger.net/web-security/sql-injection/union-attacks/lab-find-column-containing-text) | Practitioner | 列类型、字符串回显 | 哪一列接受字符串；数字列与文本列的错误差异；保持其他列类型兼容 |
| 18 | [SQL injection UNION attack, retrieving data from other tables](https://portswigger.net/web-security/sql-injection/union-attacks/lab-retrieve-data-from-other-tables) | Practitioner | 表名/列名、UNION 数据提取 | 结果如何映射到页面；先确认列数和文本列；只读取题目要求的表 |
| 19 | [SQL injection UNION attack, retrieving multiple values in a single column](https://portswigger.net/web-security/sql-injection/union-attacks/lab-retrieve-multiple-values-in-single-column) | Practitioner | 字符串拼接、数据库方言 | 目标列只能放一个值；如何把两个字段合并；分隔符是否影响解析 |
| 20 | [SQL injection attack, listing the database contents on non-Oracle databases](https://portswigger.net/web-security/sql-injection/examining-the-database/lab-listing-database-contents-non-oracle) | Practitioner | information_schema、元数据查询 | 先列表名再列列名；表名或列名是否需引号；只查当前库 |
| 21 | [Blind SQL injection with conditional responses](https://portswigger.net/web-security/sql-injection/blind/lab-conditional-responses) | Practitioner | 布尔推断、Cookie、稳定文本 | 条件真假是否改变稳定文本；如何逐字符推断；缓存或会话是否干扰 |
| 22 | [Blind SQL injection with conditional errors](https://portswigger.net/web-security/sql-injection/blind/lab-conditional-errors) | Practitioner | 数据库错误、500 响应 | 条件真假是否改变状态码或错误；错误是否稳定；不要把网络错误当条件 |
| 23 | [Blind SQL injection with time delays and information retrieval](https://portswigger.net/web-security/sql-injection/blind/lab-time-delays-info-retrieval) | Practitioner | 时间测量、超时、基线 | 延迟是否可重复；基线波动多大；先测正常请求，再测条件；控制请求速率 |

盲注不是“猜得快”，而是“信号可重复”。把正常请求的中位数记为 $t_0$，候选条件的中位数记为 $t_1$；只有 $t_1-t_0$ 明显大于基线波动时，才值得继续。下面的脚本只做计时，不含题目 payload：

```python
import json
import statistics
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit


def measure(url: str, headers: dict[str, str], rounds: int = 10) -> list[float]:
    samples: list[float] = []
    for _ in range(rounds):
        request = urllib.request.Request(url, headers=headers)
        start = time.perf_counter()
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                response.read()
        except (urllib.error.URLError, TimeoutError) as exc:
            print(f"request failed: {exc}", file=sys.stderr)
            continue
        samples.append(time.perf_counter() - start)
        time.sleep(0.5)  # Space requests rather than adding concurrency.
    return samples


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 timing.py request.json")
    config = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    url = config["url"]
    headers = config.get("headers", {})
    if not isinstance(url, str) or urlsplit(url).scheme not in {"http", "https"}:
        raise SystemExit("url must be an HTTP or HTTPS practice address")
    if not isinstance(headers, dict) or not all(
        isinstance(k, str) and isinstance(v, str) for k, v in headers.items()
    ):
        raise SystemExit("headers must contain string keys and values")
    samples = measure(url, headers)
    if not samples:
        raise SystemExit("no successful samples")
    print(f"n={len(samples)}")
    print(f"min={min(samples):.3f}s")
    print(f"median={statistics.median(samples):.3f}s")
    print(f"max={max(samples):.3f}s")


if __name__ == "__main__":
    main()
```

保存代码为 `timing.py`。再创建自己的私有 `request.json`，填写题目 URL 与需要的请求头；会话 Cookie 放在该文件中，不贴进公开笔记或命令历史。最小配置如下，练习时换成当前题面的地址：

```json
{
  "url": "http://127.0.0.1:8000/",
  "headers": {}
}
```

用 `python3 timing.py request.json` 运行。需要会话时，在 headers 对象里添加自己的 Cookie 字段。每次只改一个条件，分别测正常请求与条件请求。脚本只用于检查计时信号，不自动推断字符；不稳定时先处理基线。

??? tip "提示：UNION 先数列，再找文本列"

    列数不对时，错误或空白是边界信号；不要继续堆引号。列数确定后，用可识别字符串逐列测试，找到会显示在页面上的那一列，再考虑查哪张表。

**验收**：任选一道 UNION 和一道盲注，关闭笔记重做；用脚本复现一个字符的推断，并记录基线中位数。**常见失败**：把一次快慢当信号；忽略缓存、会话和网络抖动；脚本没有超时和重试；把 Practitioner 当 Apprentice 速通。

## 阶段 F：四道基础 XSS（任务 24–27）

先修：HTML 标签与属性、JavaScript 字符串、DOM（浏览器把 HTML 解析成的对象树）、source（数据入口）与 sink（危险写入点）、浏览器 Console。四道都是 Apprentice；官方入口是 [Cross-site scripting](https://portswigger.net/web-security/cross-site-scripting)。

| # | 实验 | 级别 | 先修 | 看提示前检查 |
| --- | --- | --- | --- | --- |
| 24 | [Reflected XSS into HTML context with nothing encoded](https://portswigger.net/web-security/cross-site-scripting/reflected/lab-html-context-nothing-encoded) | Apprentice | HTML 上下文、反射、编码 | 输入落在 HTML 哪个位置；是否被编码；脚本是否在同源页面执行 |
| 25 | [Stored XSS into HTML context with nothing encoded](https://portswigger.net/web-security/cross-site-scripting/stored/lab-html-context-nothing-encoded) | Apprentice | 存储字段、渲染页面、持久化 | 数据存在哪里；哪个页面渲染；刷新后是否仍在；不要影响其他用户 |
| 26 | [DOM XSS in document.write sink using source location.search](https://portswigger.net/web-security/cross-site-scripting/dom-based/lab-document-write-sink) | Apprentice | DOM source/sink、document.write | 数据是否经过服务器；document.write 写入什么上下文；需要闭合哪些字符 |
| 27 | [DOM XSS in innerHTML sink using source location.search](https://portswigger.net/web-security/cross-site-scripting/dom-based/lab-innerhtml-sink) | Apprentice | innerHTML、事件处理器、最终 DOM | innerHTML 是否执行 script；哪些元素或事件可触发；与 document.write 的差异 |

XSS 题先画 source→sink：

```text
URL 参数 / 表单 / 存储 → 字符串拼接或 DOM 赋值 → HTML 解析或脚本执行
```

反射与存储描述数据如何进入页面，DOM 描述前端怎样处理数据；这些分类可以重叠。先在 Elements 面板检查最终 DOM，再结合 Console 验证运行行为。

??? tip "提示：先确定上下文"

    输入落在 HTML 文本、属性、script 字符串还是 URL 里，决定需要闭合什么。innerHTML 不会执行 script 标签，但事件处理器和某些元素仍可能触发；先看最终 DOM，不要只换标签。

**验收**：四类各选一，重做并写出 source→sink；至少一题换一个浏览器上下文复测。**常见失败**：只换标签不看上下文；忽略编码或 CSP；把 DOM 题当反射题；在存储题影响其他用户。

## 跨实验任务（28–32）

这 5 个任务不增加 27 道指定实验，用来把“做过”变成“能迁移”；任务 32 使用官方 Mystery lab 做未知题型练习。

| # | 任务 | 做法 |
| --- | --- | --- |
| 28 | 请求档案 | 从任务 1、7、14 中任选一题，保存原始请求、响应、状态码、正文长度和耗时；用 Repeater 原样重放并确认一致；写 5 行观察，区分事实与推测 |
| 29 | 盲注计时器 | 用计时脚本（必要时在请求中带上自己的会话）或 Repeater 对任务 23 的实例测 10 次正常请求和 10 次条件请求，输出中位数与范围；先证明信号稳定，再写逐字符推断 |
| 30 | 修复对照 | 选一道已完成的题，写 3 条服务端修复措施，说明每条放在哪一层，以及如何用同一请求验证。可选方向包括输入规范化与白名单、对象级授权、参数化查询（数据与 SQL 结构分开）、上下文输出编码、上传内容与扩展名双重校验、出站请求 allowlist（只允许清单内的目标） |
| 31 | 关闭笔记复测 | 从 A–F 每阶段抽 1 题，共 6 题；分两次完成，每次 3 题；新实例、关闭笔记、单次限时 90 分钟；记录看提示次数和失败点 |
| 32 | 未知题型盲测 | 完成一次 [Mystery lab challenge](https://portswigger.net/web-security/mystery-lab-challenge)，限时 30 分钟；只看请求与响应，写下 3 个假设；结束后记录它属于哪个专题，先不查完整题解 |

## 每周 4～6 小时的入门安排

如果每周只有 4～6 小时，可以用下面的 12 周安排完成第一轮 Web 入门。完整路线中的第 7～11 周以每周 8～12 小时为参考，实际按自测调整。配额：每周 2～4 道新实验，1～2 道复测，1 份短记录；任务 16–23 的 Practitioner 周以 2 道新实验为上限，另安排 1 次脚本或测量。总配额 27 道实验、至少 5 次复测、1 个计时脚本、1 份修复对照、1 次未知题型盲测。

顺序固定为 A→B→C→D→E→F：先服务端输入与权限，再身份与出站请求，再文件与命令，再 SQL 基础、UNION 与盲注，最后浏览器 XSS。某周中断时不跳阶段，先把上一阶段复测做完。

这里的 12 周用于初次学习，复测与未知题型练习穿插其中；已完成基础题后，使用下一节的专项安排。

| 周 | 主线任务 | 新指定实验 | 复测与输出 |
| --- | --- | --- | --- |
| 1 | 1–3：路径 + 前两道访问控制 | 3 | 任务 28 请求档案 |
| 2 | 4–6：角色与对象级访问控制 | 3 | A 阶段复测 2 题 |
| 3 | 7–8：用户名枚举、2FA | 2 | 认证状态图 |
| 4 | 9–12：两道 SSRF + 两道上传 | 4 | B 阶段复测 1 题；上传链图 |
| 5 | 13–15：命令注入 + 两道 SQL 基础 | 3 | C、D 阶段各复测 1 题 |
| 6 | 16–17：UNION 列数、文本列 | 2 | SQL 列数与回显笔记 |
| 7 | 18–19：UNION 取数、单列多值 | 2 | UNION 数据流图 |
| 8 | 20–21：非 Oracle 元数据、条件响应 | 2 | 盲注基线记录 |
| 9 | 22–23：条件错误、时间延迟 + 任务 29 | 2 | 计时脚本与中位数 |
| 10 | 24–27：四道 XSS | 4 | F 阶段复测 2 题 |
| 11 | 任务 31：跨阶段复测 | 0 | 6 题复测、失败分类与遮标题重放 |
| 12 | 任务 30、32：修复对照与未知题型 | 0 | Mystery 记录与总复盘 |

### 未知题型练习

Mystery lab 可能抽到尚未学习的专题。遇到这种情况先记录知识缺口，再换成已学范围的实验并遮住标题，不要求初学阶段解决全部随机题。

第 11 周做遮标题重放，第 12 周做 Mystery lab；换参数名放在任一次复测之后。不查题名，也不先看实验标题：

1. **Mystery lab（第 12 周）**：30 分钟内只记录请求、响应、状态码和 3 个假设；时间到就停，先写“下一步验证什么”，再看提示。
2. **遮标题重放（第 11 周）**：从已完成的题里随机抽一题，遮住标题，只看原始请求与响应；5 分钟内说出漏洞类别、下一个请求和判定标准，再对照笔记。
3. **换参数名（复测后）**：把同一方法迁移到一个改了参数名或编码方式的小变体，确认自己依赖的是原理而不是记忆中的字符串。

## 完成基础后的 12 周专项

先通过各组自测，随后集中学习新变体，不必重复完成整份基础题单。按[完整路线](../guide/roadmap.md)的第 29～40 周安排：

| 周次 | 内容 | 具体任务 |
| --- | --- | --- |
| 29～30 | 路径遍历 | 完成下方 4 道加练，解释规范化和校验次序 |
| 31～32 | SQL | 在官方 SQL 路径补数据库版本、可见错误与其他未做过的实验 |
| 33～34 | 认证与访问控制 | 每类选 3 道新 Practitioner 实验，画状态与对象授权关系 |
| 35～36 | SSRF、上传与命令注入 | 每类选 2～3 道新变体，说明原方法失效的条件 |
| 37～38 | 两个新专题 | 在官方主题目录选 CSRF、模板注入、业务逻辑等两个专题，先基础后进阶 |
| 39～40 | 综合分析 | 已学范围的未知题型练习、比赛与赛后补题 |

### 路径遍历的 4 道加练

在 [Path traversal 官方路径](https://portswigger.net/web-security/learning-paths/path-traversal)按原名选择：

1. File path traversal, traversal sequences blocked with absolute path bypass
2. File path traversal, traversal sequences stripped non-recursively
3. File path traversal, traversal sequences stripped with superfluous URL-decode
4. File path traversal, validation of start of path

这些是 Practitioner 实验。每题先说明过滤、解码和路径使用分别发生在哪一步，再用新实例重做。某些绕过依赖特定实现，不能把一个版本的结论推广到所有系统。

## 失败排查表

| 现象 | 先别做 | 先检查 |
| --- | --- | --- |
| 改了参数没有变化 | 继续换 payload | 参数是否被使用；编码；方法；缓存；是否只改了前端 |
| 403 或 404 | 扫目录 | 路径、方法、Cookie、Referer、规范化；是否缺少前置步骤 |
| 上传成功但访问失败 | 重复上传 | 文件名、目录、执行权限、Content-Type、访问 URL |
| SSRF 没有回显 | 扫大网段 | URL 解析、allowlist（只允许清单内的目标）、端口、协议、是否由服务端发起 |
| SQL 报错或空白 | 堆引号 | 列数、类型、注释、数据库方言、URL 编码 |
| 盲注信号不稳 | 直接写完整脚本 | 基线、缓存、会话、超时、中位数、请求速率 |
| XSS 不执行 | 反复换标签 | 上下文、编码、CSP（内容安全策略）、DOM sink、浏览器 Console |

失败时先找出哪个判断还缺证据。把失败样本写进[学习进度](../guide/progress.md)，下一次先验证成本最低的那个假设。

## Reference

- [PortSwigger · Server-side vulnerabilities（Apprentice）](https://portswigger.net/web-security/learning-paths/server-side-vulnerabilities-apprentice)：任务 1–15 的官方路径与实验入口。
- [PortSwigger · SQL injection](https://portswigger.net/web-security/sql-injection)：任务 14–23 的查询、UNION、元数据与盲注主题。
- [PortSwigger · Cross-site scripting](https://portswigger.net/web-security/cross-site-scripting)：任务 24–27 的反射、存储与 DOM 上下文。
- [PortSwigger · Web Security Academy labs](https://portswigger.net/web-security/all-labs)：按主题核对实验名称与难度。
- [OWASP · Web Security Testing Guide](https://owasp.org/www-project-web-security-testing-guide/)：授权测试流程与检查项。
- [RFC 9110 · HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)：请求、响应、状态码与方法语义。
- [MDN · Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy)：XSS 与浏览器同源边界。
