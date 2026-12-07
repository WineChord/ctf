---
tags:
  - 网络
  - HTTP
  - DNS
  - TLS
  - Cookie
  - CORS
---

# 网络与 HTTP 入门：一次请求的分层与单字段对照

在地址栏按回车后，浏览器依次完成名称解析、连接建立、加密握手和 HTTP 交换。把这些层混在一起，常会把证书错误说成“网页写错了”，把 500 说成“网络断了”，或把浏览器的跨源读取报错当成服务器没有收到请求。

本页面向零基础读者，只使用 `demo.test` 等保留域名和本页构造的玩具消息，不指向真实站点，也不提供对现实目标的攻击步骤。实验应限制在本地服务、比赛实例或明确授权范围，边界见[合法边界与实验安全](../guide/lab-safety.md)。

## 0. 先修与目标

开始前应能打开浏览器开发者工具的 Network 面板，并在终端运行 `curl --version`。不要求学过网络协议。读完后应能定位一次失败发生在哪一层，读懂请求与响应，区分常见方法与正文格式，并用单字段对照描述行为。

## 1. 分层：DNS、TCP、TLS 与 HTTP

访问 `https://demo.test/api/greeting` 时，各层大致负责：

| 层 | 作用 | 常见失败 | 关注对象 |
| --- | --- | --- | --- |
| DNS | 把域名解析为 IP 地址 | 名称不存在、解析超时 | 域名、IP 地址 |
| TCP | 在 IP 与端口之间建立可靠字节流 | 连接被拒绝、超时、重置 | 地址、端口、连接 |
| TLS | 加密、校验完整性、验证服务器身份 | 证书链或主机名错误 | 证书、握手、加密通道 |
| HTTP | 定义请求与响应的语义 | 4xx/5xx、字段或应用错误 | 方法、URL、头、正文 |

DNS（Domain Name System，域名系统）把名字映射为地址。TCP（Transmission Control Protocol，传输控制协议）提供有序、可靠的字节流，负责重传和流量控制，但不理解 HTTP 头。TLS（Transport Layer Security，传输层安全）在 TCP 上建立加密通道，客户端要验证证书链和主机名，确认对端身份。HTTP（Hypertext Transfer Protocol，超文本传输协议）才定义方法、状态码、字段与正文。

```text
DNS → TCP → TLS → HTTP
```

这描述常见的 HTTPS（HTTP over TLS）。HTTP/1.1 和 HTTP/2 通常使用 TCP；HTTP/3 使用基于 UDP 的 QUIC，TLS 1.3 集成其中，因此“HTTP 一定跑在 TCP 上”并不成立。诊断时先看层：DNS 失败时重发请求没有意义，TCP 不通时也不必先改请求头。

## 2. URL、方法与正文

### URL 的组成

URL（Uniform Resource Locator，统一资源定位符）既定位资源，也携带访问方式和参数：

```text
https://demo.test:8443/search/path?q=network%20security&page=1#results
```

| 部分 | 示例 | 含义 |
| --- | --- | --- |
| scheme | `https` | 协议，决定默认端口和是否使用 TLS |
| authority | `demo.test:8443` | 主机与端口 |
| path | `/search/path` | 资源路径 |
| query | `q=network%20security&page=1` | 查询串，通常是键值对 |
| fragment | `#results` | 页面内片段，通常不发送给服务器 |

`fragment` 主要由浏览器使用，不能当作服务端参数。路径和查询串都要做百分号编码（percent-encoding，把字节写成 `%` 加两位十六进制）；`%20` 表示空格，URL 编码表单中的空格常写成 `+`。编码在哪一层发生，就在对应层解码一次；多解码可能把 `%2F` 变成路径分隔符。

### GET 与 POST 的语义

| 维度 | GET | POST |
| --- | --- | --- |
| 规范语义 | 取得目标资源的一个表示 | 让目标资源处理请求正文 |
| 安全方法 | 是，语义上只读 | 否 |
| 幂等 | 是 | 否 |
| 常见参数位置 | 查询串 | 正文，也可同时带查询串 |
| 典型正文 | 通常不应有 | 表单、JSON、文件等 |

“安全”（safe）指定义语义为只读，“幂等”（idempotent）指重复发送相同请求的预期效果与一次相同。它们是协议约定，不保证服务器实现正确。GET 语义上不改变状态；POST 让服务器处理正文，重复提交可能重复创建订单。不能用方法替代身份与权限检查。

GET 参数在 URL 中，可能进入历史、服务器和代理日志，也可能按来源策略出现在 `Referer` 头；POST 正文不会自动加密。需要保密性时用 HTTPS，而不是换方法。GET 正文语义没有一般定义，部分服务器会拒绝或忽略，不要依赖它传参。

### 查询串、表单与 JSON

| 形式 | 位置 | `Content-Type` | 特点 |
| --- | --- | --- | --- |
| 查询串 | 请求行里的 URL | 无 | `k=v&k2=v2`，百分号编码 |
| URL 编码表单 | 正文 | `application/x-www-form-urlencoded` | 键值对，空格常为 `+` |
| 多部分表单 | 正文 | `multipart/form-data; boundary=...` | 分段并带各自头，适合文件 |
| JSON | 正文 | `application/json` | 有字符串、数字、布尔、数组、对象类型 |

HTML 表单默认发送 URL 编码表单，上传文件时通常用 `multipart/form-data`；`fetch` 与后端接口常用 JSON。服务端会结合路由、`Content-Type` 和解析器解释正文，不能只凭“看起来像 JSON”判断。JSON 文本使用 UTF-8，`Content-Length` 计字节数，中文字符通常占多个字节。

```python
import json
from urllib.parse import urlencode

fields = {"q": "网络 安全", "page": 1}
query = urlencode(fields)
payload = json.dumps(fields, ensure_ascii=False, separators=(",", ":")).encode("utf-8")

assert query == "q=%E7%BD%91%E7%BB%9C+%E5%AE%89%E5%85%A8&page=1"
assert json.loads(payload) == fields
print(query)
print(payload.decode("utf-8"))
```

`urlencode` 把空格编码成 `+`，JSON 保留数字类型；表单和查询串里的 `1` 只是字符，服务端可再转成整数。

## 3. 一个完整的玩具 HTTP/1.1 交换

以下消息由本页定义，`demo.test` 不对应在线站点。为便于阅读省略 `Date` 等字段；真实消息的每行以回车换行结束，最后一个头字段后必须有一个空行，之后才是正文。正文按 UTF-8 编码，`Content-Length` 是正文字节数。

### 正常请求

```http
POST /api/greeting HTTP/1.1
Host: demo.test
Content-Type: application/json
Content-Length: 26
Connection: close

{"name":"Ada","lang":"zh"}
```

请求行由方法、目标和版本组成。HTTP/1.1 的 `Host` 让同一 IP 上的服务器按域名选择站点；`Content-Type` 说明正文格式；`Content-Length` 表示空行后恰有 26 个字节；`Connection: close` 让响应后关闭连接。正文 `{"name":"Ada","lang":"zh"}` 正好 26 字节。

```http
HTTP/1.1 200 OK
Content-Type: application/json
Content-Length: 38
Cache-Control: no-store
Connection: close

{"message":"你好，Ada","lang":"zh"}
```

响应状态行包含版本、状态码和原因短语；正文的 UTF-8 字节数恰为 38。`no-store` 禁止缓存这个个性化响应。

### 只改一个字段

固定方法、路径、头和连接，只把 `lang` 从 `zh` 改成 `en`：

```http
POST /api/greeting HTTP/1.1
Host: demo.test
Content-Type: application/json
Content-Length: 26
Connection: close

{"name":"Ada","lang":"en"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Content-Length: 36
Cache-Control: no-store
Connection: close

{"message":"Hello, Ada","lang":"en"}
```

| 观察项 | 正常请求 | 单字段变体 | 结论范围 |
| --- | --- | --- | --- |
| 方法与路径 | `POST /api/greeting` | 相同 | 路由目标未变 |
| 改变的字段 | `lang=zh` | `lang=en` | 只有一个应用字段不同 |
| 请求正文长度 | 26 字节 | 26 字节 | `zh` 与 `en` 等长 |
| 状态码 | 200 | 200 | 两次都得到 HTTP 响应 |
| 响应正文 | 中文问候，38 字节 | 英文问候，36 字节 | 玩具应用读取了该字段 |

这组对照支持“`lang` 影响了响应正文”这一应用层结论，不支持“存在漏洞”这一安全结论。要判断安全问题，还要明确接口本应允许谁改什么、服务端是否重新授权、响应是否泄露了不该返回的数据，并重复实验排除缓存、随机数和会话变化。

## 4. Cookie、Session 与同源策略

### Cookie 与会话

HTTP 无状态，协议不会自动保留上一次请求的变量。Cookie 是服务器让浏览器保存、并在后续请求中回送的小段数据。登录成功后，响应可能带：

```http
Set-Cookie: session=demo-7f3a; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600
```

后续请求由浏览器加上：

```http
GET /account HTTP/1.1
Host: demo.test
Cookie: session=demo-7f3a
```

| 属性 | 限制 |
| --- | --- |
| `Path`、`Domain` | 控制发送范围；不写 `Domain` 时通常是 host-only（仅当前主机） |
| `Expires`、`Max-Age` | 有效期；没有它们时通常是浏览器会话结束时失效的会话 Cookie |
| `HttpOnly` | 阻止脚本通过 `document.cookie` 读取，不能替代输入处理 |
| `Secure` | 限制浏览器只通过安全通道回送 |
| `SameSite` | 限制跨站请求何时携带 Cookie，`Lax` 常放行顶层导航的 GET |

Cookie 中的值常是会话标识（session ID），登录状态和权限保存在服务端；服务端收到 ID 后查询会话存储。会话标识应随机生成、登录后轮换、退出时可撤销；只让浏览器删除 Cookie 不会使服务端会话失效。

### Origin 与 CORS

Origin（源）由 scheme、host、port 三元组决定，路径不参与。以 `https://app.demo.test/page` 为基准：

| 另一个 URL | 同源 | 原因 |
| --- | --- | --- |
| `https://app.demo.test/other` | 是 | 路径不同 |
| `https://app.demo.test:443/x` | 是 | 443 是 https 默认端口 |
| `http://app.demo.test/x` | 否 | scheme 不同 |
| `https://api.demo.test/x` | 否 | host 不同 |
| `https://app.demo.test:8443/x` | 否 | port 不同 |

同源策略（same-origin policy）限制一个源的文档或脚本读取另一个源的资源，并不禁止所有跨源发送。表单提交、链接跳转和部分资源嵌入可以跨源；`fetch` 发出的跨源请求也可能到达服务器，只是响应缺少合适的 CORS 头时，浏览器不会把内容交给页面脚本。

CORS（Cross-Origin Resource Sharing，跨源资源共享）用响应头声明哪些源可以读取。非简单请求会先发预检：

```http
OPTIONS /data HTTP/1.1
Host: api.demo.test
Origin: https://app.demo.test
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type
```

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.demo.test
Access-Control-Allow-Methods: POST
Access-Control-Allow-Headers: content-type
Vary: Origin
```

带凭据的请求还要求 `Access-Control-Allow-Credentials: true`，并且不能把允许源写成 `*`；浏览器仍会按 Cookie 的 `SameSite` 等属性决定是否携带。CORS 是浏览器端的读取策略，不是服务端授权。`Origin` 请求头也能被非浏览器客户端自行设置，因此服务端必须独立验证身份和权限。

## 5. 代理与 Burp Repeater

代理（proxy）是客户端与服务器之间的中介。正向代理代表客户端转发请求，反向代理位于服务器前，代表服务器接收请求、做负载均衡或缓存。HTTP 代理能查看和修改应用层消息，适合观察与授权测试。

Burp Suite 的 Proxy 是拦截式代理。浏览器把代理指向 Burp 后，请求可以暂停、查看和转发。对 HTTPS，Burp 要出示自己生成的证书，浏览器必须信任它的 CA（Certificate Authority，证书颁发机构），才能解密并显示 HTTP 消息。会话 Cookie 和正文会经过 Burp，项目文件和历史记录要按凭据保护。只对本地靶场、比赛实例或明确授权的目标使用。

Burp Repeater 用来重放单个请求并比较响应。可复现的流程是：

1. 从 Proxy 历史选一条请求，发送到 Repeater；
2. 原样发送一次，记录状态码、关键响应头、正文长度和副作用，作为基线；
3. 只改一个字段，必要时更新 `Content-Length`，其余保持原样；
4. 比较响应并重复，排除会话、缓存和时间带来的差异；
5. 把结论限制在观察到的行为，不把一次差异直接称为漏洞。

Repeater 显示 HTTP 消息，不显示 DNS 查询、TCP 握手或证书链。重放也不会自动重现 JavaScript、缓存、本地存储和浏览器全部状态；需要登录态时，先确认请求里的 Cookie 仍有效。

## 6. 传输问题与应用问题

同样显示“失败”，原因可能在不同层：

| 现象 | 更可能的位置 | 先检查 |
| --- | --- | --- |
| `Could not resolve host` | DNS | 域名拼写、解析器、网络 |
| `Connection refused` | TCP | 端口是否有服务监听、是否被拒绝 |
| 连接超时 | TCP/IP 或中间设备 | 路由、防火墙、目标可达性 |
| 证书不受信任或主机名不匹配 | TLS | 证书链、系统时间、访问域名 |
| `400 Bad Request` | HTTP 解析或应用 | 请求行、头、`Content-Length`、正文编码 |
| `401`、`403` | 应用身份与授权 | 凭据、会话、服务端权限 |
| `404` | 路由或资源 | 路径、方法、反向代理规则 |
| `500` | 应用或上游依赖 | 服务端日志、异常、数据库 |
| 控制台的 CORS 错误 | 浏览器策略 | 响应头、凭据；请求可能已到服务器 |

传输问题通常指完整 HTTP 消息没有到达应用或没有完整返回；应用问题指 HTTP 层已工作，服务器在语义上拒绝或报错。`502 Bad Gateway` 和 `504 Gateway Timeout` 由代理或网关产生，说明 HTTP 层有响应，但上游连接或处理失败，不能简单归因于浏览器断网。

“有响应”也不等于“应用成功”：200 可能带错误 JSON，500 也可能来自业务校验。没有响应则可能是代理超时、服务端崩溃或客户端取消；应同时查看客户端错误、代理记录和服务端日志。

!!! note "记录最小证据"

    至少保存请求方法、完整 URL、关键请求头、正文、响应状态与头、时间和代理位置；只保存一张截图无法支持可复现结论。

## 7. 自测

### 自测 1：URL 与源

页面在 `https://app.demo.test/home`，脚本请求 `https://app.demo.test:443/api?q=1#x`。两者同源吗？`#x` 会发送给服务器吗？

??? tip "提示"

    两者同源：scheme、host 相同，443 是 https 的默认端口，路径和查询串不影响源。`#x` 是 fragment，通常只由浏览器使用，不随 HTTP 请求发送。

### 自测 2：定位失败层

依次出现 `Could not resolve host`、`Connection refused` 和 `certificate verify failed`，分别最可能发生在哪一层？这些错误发生时，HTTP 请求是否已经到达应用？

??? tip "提示"

    分别是 DNS、TCP 和 TLS。三者都发生在完整 HTTP 交换之前；证书验证失败时，客户端在 TLS 握手阶段终止连接，还没有把 HTTP 请求交给应用。

### 自测 3：GET 与 POST

把登录参数从 URL 改到 POST 正文，是否就获得了保密性？从语义、日志和加密三个角度回答。

??? tip "提示"

    没有。POST 既不安全也不幂等，正文仍可能进入应用日志或代理历史，也不会自动加密；保密性来自 HTTPS 以及对日志、存储的访问控制。方法改变只改变参数位置和语义，不能替代服务端授权与输入处理。

### 自测 4：Cookie 属性

`Set-Cookie: sid=abc; HttpOnly; Secure; SameSite=Lax` 分别限制什么？服务端还应做什么？

??? tip "提示"

    `HttpOnly` 阻止页面脚本读取该 Cookie，`Secure` 限制只经安全通道回送，`SameSite=Lax` 限制跨站请求携带。服务端仍应生成不可预测的会话标识，保存并校验会话，设置过期和登录后轮换，退出时撤销，并对每个请求重新授权。

### 自测 5：CORS 与请求到达

浏览器控制台出现 CORS 错误，但服务器访问日志里出现了该请求。解释原因，并回答服务器能否只靠 CORS 保护数据。

??? tip "提示"

    跨源请求可能已经发出并到达服务器；浏览器在响应缺少允许头时阻止页面脚本读取响应。简单请求可能没有预检，非简单请求会先发 `OPTIONS`。CORS 只约束浏览器中的读取，非浏览器客户端可以忽略它，因此服务器仍需认证、授权和访问控制。

### 自测 6：单字段差异

正常请求与变体只有 `lang` 不同，状态码都为 200，响应正文不同。能得出什么，不能得出什么？

??? tip "提示"

    在受控环境的设定下，可以得出应用读取了 `lang` 并改变了响应；不能仅凭这一点得出漏洞、越权或数据泄露。下一步应明确接口的预期权限，固定会话重复实验，排除缓存与随机性，并用服务端日志或第二个账号验证影响。

## Reference

- [RFC 9110 · HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html)：HTTP 方法、字段、状态和资源语义。
- [RFC 9112 · HTTP/1.1](https://www.rfc-editor.org/rfc/rfc9112.html)：消息语法、分帧和连接管理。
- [MDN · Overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview)：客户端、服务器、代理和分层。
- [MDN · GET](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/GET)、[POST](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/POST)：方法语义与安全、幂等性质。
- [MDN · Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)：Cookie 流程、属性和会话。
- [MDN · Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)：源的定义与跨源读取限制。
- [MDN · CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)：预检、响应头和凭据。
- [PortSwigger · Burp Repeater](https://portswigger.net/burp/documentation/desktop/tools/repeater/http-messages)：修改并重发单个 HTTP 请求。
- [PortSwigger · Burp Proxy](https://portswigger.net/burp/documentation/desktop/tools/proxy)：拦截代理与证书管理。
