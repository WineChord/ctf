---
tags:
  - Python
  - 字节
  - 编码
  - 端序
  - XOR
  - JSON
---

# Python 解题工作台：文本、字节与可复现脚本

CTF 里的 Python 脚本通常不是一条一次性命令，而是一条可重复的转换链：读入附件，保留原始字节，逐层解码并检查长度，最后验证输出。本页把这条链拆成文本、表示、整数、XOR 和 JSON 几层，并用四个离线脚本与八道自测串起来。样本均为本地构造，不对应平台题目。

## 0. 先修与运行方式

开始前需要：

- 能在终端运行 Python 脚本，理解变量、函数、`try`/`except` 和列表推导式（用一行表达式生成列表）；
- 读过[字节、编码与端序](bytes-encoding.md)，知道 bit、byte、进制与 ASCII 的关系；
- 接受一个基本约束：文本、字节、整数和 JSON 是不同层，不能凭“看起来像”直接互转。

工作台只需 Python 3.10 或更新版本与标准库：

```bash
python3 --version
mkdir -p original work
```

把原始附件放在 `original/` 并保持只读，把解码结果、临时文件和脚本输出放进 `work/`。这样转换出错时能回到原始字节重来。脚本用 `python3 script.py` 运行；环境与目录约定见[工具与工作台](../guide/tooling.md)。本文不依赖第三方包，示例均可离线运行。

| 层 | 典型对象 | 先问的问题 |
| --- | --- | --- |
| 文本 | `str` | 这是 Unicode 文本，还是字节被误读成了文本？ |
| 字节 | `bytes`、`bytearray` | 长度是多少，前几个字节是什么？ |
| 表示 | Hex、Base64 文本 | 能否无损还原，填充和字母表是否正确？ |
| 数值 | `int` 加端序与宽度 | 几位、是否有符号、端序是什么？ |
| 结构 | JSON、自定义文件头 | 字段类型、长度和约束是否自洽？ |

!!! note "先保存，再转换"

    转换前保留输入，转换后记录类型与长度。只保留最后一层结果，会让错误无法回退。

## 1. 文本与 bytes

Python 3 把文本和字节分开。`str` 存储 Unicode 码点（字符编号）；`bytes` 存储 0 到 255 的字节序列。`encode` 把文本变成字节，`decode` 把字节变成文本。编码（encoding）就是这两层之间的映射规则；同一段字节按不同编码解码，可能得到不同文本，也可能直接失败。

```python
text = "CTF 安全"
raw = text.encode("utf-8")

assert len(text) == 6
assert len(raw) == 10
assert raw.hex() == "43544620e5ae89e585a8"
assert raw.decode("utf-8") == text
```

`len(text)` 数的是码点，`len(raw)` 数的才是字节。中文字符在 UTF-8 中通常占 3 个字节，所以两个长度不相等是正常现象。不要把 `len()` 的结果直接当成网络长度或文件长度。

### 不可解码数据

未知字节先转成 Hex 查看，再决定用哪种编码解码。下面的预览函数在解码失败时保留全部字节，而不是静默丢弃：

```python
def preview(raw: bytes) -> str:
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return "hex:" + raw.hex()


assert preview(b"CTF") == "CTF"
assert preview(b"\xff\xfeA") == "hex:fffe41"
```

`errors="ignore"` 或 `errors="replace"` 只适合显示，不适合证据分析。它们会让原始字节与文本失去一一对应，后续再做 XOR、哈希或长度判断时就会得到错误结论。

### 文件读写

二进制附件用 `read_bytes()` 和 `write_bytes()`，文本用 `read_text()` 和 `write_text()`，并显式写出编码。文本模式会做平台换行转换，二进制模式不会；解析二进制格式时必须使用二进制模式。

```python
from pathlib import Path
from tempfile import TemporaryDirectory

with TemporaryDirectory() as tmp:
    source = Path(tmp) / "sample.bin"
    source.write_bytes(b"\x00\x01\xff")

    raw = source.read_bytes()
    target = Path(tmp) / "sample.hex"
    target.write_text(raw.hex() + "\n", encoding="ascii", newline="\n")

    assert raw == b"\x00\x01\xff"
    assert target.read_bytes() == b"0001ff\n"
```

`Path` 是 `pathlib` 提供的路径对象；`TemporaryDirectory` 创建一个用完即删的临时目录。原始附件与输出要分开，避免覆盖后无法复现。

| 需求 | 方法 | 注意 |
| --- | --- | --- |
| 读取原始字节 | `Path.read_bytes()` | 不经过编码和换行转换 |
| 写入原始字节 | `Path.write_bytes()` | 适合二进制结果 |
| 读取文本 | `Path.read_text(encoding="utf-8")` | 必须确认编码 |
| 写入文本 | `Path.write_text(..., encoding="utf-8", newline="\n")` | 固定换行，便于比较 |
| 读取大文件的一部分 | `open(..., "rb")` 后 `read(n)` | 不要一次读入未知大小文件 |

## 2. Hex 与 Base64

Hex（十六进制）用两个字符表示一个字节，体积翻倍，但每个字节都能直接看见。Base64 把 3 个字节编码成 4 个可打印字符，体积约为原来的 $4/3$。两者都是表示层，不是加密，也不提供保密性。

### Hex 与前导零

```python
raw = bytes.fromhex("0001ff")
value = int.from_bytes(raw, "big")

assert raw.hex() == "0001ff"
assert value == 511
assert value.to_bytes(3, "big").hex() == "0001ff"
assert f"{value:06x}" == "0001ff"
```

`int.from_bytes()` 只返回整数值，不保留原始宽度。`0x0001ff` 和 `0x1ff` 是同一个整数；要恢复前导零，必须自己指定长度，例如 `to_bytes(3, "big")`，或按固定宽度格式化。`hex(value)` 会丢掉前导零，不适合需要固定宽度的场景。

`bytes.fromhex()` 会忽略字符串中的 ASCII 空白，但每个字节仍必须由两个十六进制数字组成。长度为奇数或出现非十六进制字符时，它会抛出 `ValueError`。先把输入压缩成无空白形式并检查长度，错误信息会更清楚。

### Base64 与填充

标准 Base64 字母表是 `A` 到 `Z`、`a` 到 `z`、`0` 到 `9`、`+`、`/`，末尾用 `=` 补齐到 4 的倍数。URL-safe 变体把 `+`、`/` 换成 `-`、`_`。缺填充时可以先补 `=`，但长度模 4 余 1 一定非法；`validate=True` 会拒绝字母表外的字符。

```python
import base64
import binascii


def decode_base64(text: str, urlsafe: bool = False) -> bytes:
    compact = "".join(text.split())
    if len(compact) % 4 == 1:
        raise ValueError("Base64 长度模 4 不能为 1")
    padded = compact + "=" * (-len(compact) % 4)
    try:
        if urlsafe:
            return base64.b64decode(padded, altchars=b"-_", validate=True)
        return base64.b64decode(padded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Base64 无法解码") from exc


assert decode_base64("SGVsbG8") == b"Hello"
assert decode_base64("-_8=", urlsafe=True) == b"\xfb\xff"
try:
    decode_base64("SGVsbG8!")
except ValueError:
    pass
else:
    raise AssertionError("非法字符应被拒绝")
```

解码成功只说明字符合法，不说明内容属于某种格式。还要检查长度、魔数（文件开头的固定标识字节）、结构或后续解码结果。多层编码题中，每一层都应保留输入与输出，避免只记住最后一层。

| 项目 | Hex | Base64 |
| --- | --- | --- |
| 字母表 | `0` 到 `9`、`a` 到 `f` | `A` 到 `Z`、`a` 到 `z`、`0` 到 `9`、`+`、`/` |
| 体积 | 约 2 倍 | 约 $4/3$ 倍 |
| 填充 | 不需要 | 通常用 `=` 补齐到 4 的倍数 |
| 常见用途 | 字节转储、哈希、文件头 | 在文本协议中传输二进制 |
| 常见错误 | 奇数长度、前导零丢失 | 缺填充、URL-safe 字母表、非法字符 |

## 3. 整数与端序

端序（byte order）是多字节整数在字节序列中的排列顺序。大端把最高有效字节放在前面，小端把最低有效字节放在前面。端序只对多字节对象有意义，单个字节没有端序。

```python
value = 0x12345678

big = value.to_bytes(4, "big")
little = value.to_bytes(4, "little")

assert big.hex() == "12345678"
assert little.hex() == "78563412"
assert int.from_bytes(big, "big") == value
assert int.from_bytes(little, "little") == value
```

`int.from_bytes(raw, order)` 和 `value.to_bytes(length, order)` 都要求显式写出端序。`to_bytes` 的长度不够会抛出 `OverflowError`；`from_bytes` 不会检查你期望的宽度，宽度检查要自己做。用 `to_bytes` 写负整数时还要使用 `signed=True`，否则会抛出 `OverflowError`。

```python
raw = b"\xff"
assert int.from_bytes(raw, "big", signed=False) == 255
assert int.from_bytes(raw, "big", signed=True) == -1
assert (-1).to_bytes(1, "big", signed=True) == b"\xff"
```

`struct` 用格式串描述二进制布局，适合解析固定宽度的文件头或协议字段：

```python
from struct import pack, unpack

raw = pack("<I", 0x12345678)
assert raw.hex() == "78563412"
assert unpack("<I", raw)[0] == 0x12345678
```

`<` 表示小端，`>` 表示大端；带这两个前缀时，`struct` 使用标准大小，不依赖本机对齐。`I` 是无符号 32 位，`H` 是无符号 16 位，`q` 是有符号 64 位。不要省略端序前缀，否则会使用本机默认布局，换一台机器结果就可能不同。

| 格式 | 含义 | 字节数 |
| --- | --- | --- |
| `<I` | 小端无符号 32 位 | 4 |
| `>I` | 大端无符号 32 位 | 4 |
| `<H` | 小端无符号 16 位 | 2 |
| `>H` | 大端无符号 16 位 | 2 |
| `<q` | 小端有符号 64 位 | 8 |
| `>Q` | 大端无符号 64 位 | 8 |

解析文件头时，先切片并检查长度，再调用 `unpack`。`unpack` 要求输入长度与格式串完全匹配，长度多一个字节或少一个字节都会报错；这比让 `zip` 或切片静默截断更安全。

## 4. XOR

XOR（异或）是逐位运算：两个位相同结果为 0，不同结果为 1。它满足：

$$
x \oplus 0 = x,\qquad x \oplus x = 0,\qquad x \oplus y \oplus y = x
$$

因此同一个密钥异或两次可以恢复原文。重复密钥 XOR 把密钥循环使用；它不是安全加密，密钥复用会留下周期和统计关系，只适合作为教学或题目中的可逆变换。

```python
def xor_repeat(data: bytes, key: bytes) -> bytes:
    if not key:
        raise ValueError("key 不能为空")
    return bytes(value ^ key[index % len(key)] for index, value in enumerate(data))


message = b"local sample"
key = b"KEY"
cipher = xor_repeat(message, key)

assert xor_repeat(cipher, key) == message
assert len(cipher) == len(message)
```

长度不一致是 XOR 脚本最常见的错误。`zip(a, b)` 在较短的序列结束时停止，不会报错，于是结果会静默变短。要么先比较长度，要么像上面的 `xor_repeat` 一样明确使用取模循环。单字节密钥可以枚举 0 到 255，用可打印比例或已知明文前缀筛选；已知前缀短于密钥时，只能恢复前缀覆盖的那部分密钥字节。

## 5. JSON 与文件

JSON（JavaScript Object Notation）是一种文本数据格式，基本类型是 object、array、string、number、boolean 和 null，分别对应 Python 的 `dict`、`list`、`str`、`int` 或 `float`、`bool`、`None`。JSON 没有 bytes 类型；二进制要先编码成 Base64 或 Hex 字符串，并记录用了哪一种。

JSON 数字不允许前导零，所以 `0012` 这样的编号必须存成字符串。`json.loads('{"id": 0012}')` 会抛出 `JSONDecodeError`；`json.loads('{"id": "0012"}')` 才会保留前导零。

```python
import base64
import json

raw = b"\x00\xff"
record = {"id": "0012", "payload": base64.b64encode(raw).decode("ascii")}
text = json.dumps(record, ensure_ascii=False, sort_keys=True, indent=2)
loaded = json.loads(text)

assert loaded["id"] == "0012"
assert base64.b64decode(loaded["payload"], validate=True) == raw

try:
    json.loads('{"id": 0012}')
except json.JSONDecodeError:
    pass
else:
    raise AssertionError("JSON 数字不允许前导零")
```

`sort_keys=True` 固定键顺序，`indent=2` 便于比较差异，`ensure_ascii=False` 保留中文。若要交给严格 JSON 解析器，加上 `allow_nan=False`，避免产生 `NaN` 或 `Infinity`。JSON 对象中的重复键在 Python 中由后一个值覆盖前一个值，不要依赖重复键表达多个值。

写 JSON 文件时用 `encoding="utf-8"` 和固定的 `newline="\n"`；读回时直接读 bytes 再按 UTF-8 解码，可以避免平台换行转换改变字节。不要用 `pickle`（Python 专用序列化格式）读取来源不明的数据，反序列化可能执行代码。

## 6. 四个可复现脚本

下面四个脚本只用标准库，不访问网络，输入在脚本内部构造。每个脚本都有断言（assertion，条件为假时立即报错）和固定输出，可以保存为 `.py` 文件后直接运行。

### 完整脚本 1：Hex、Base64 与前导零

```python
import base64
import binascii


def pad_base64(text: str) -> str:
    compact = "".join(text.split())
    if len(compact) % 4 == 1:
        raise ValueError("Base64 长度模 4 不能为 1")
    return compact + "=" * (-len(compact) % 4)


def main() -> None:
    raw = bytes.fromhex("0001ff")
    assert raw == b"\x00\x01\xff"
    assert raw.hex() == "0001ff"

    value = int.from_bytes(raw, "big")
    assert value == 0x0001FF
    assert value.to_bytes(3, "big") == raw

    encoded = base64.b64encode(raw).decode("ascii")
    assert encoded == "AAH/"
    assert base64.b64decode(pad_base64(encoded), validate=True) == raw

    try:
        base64.b64decode("AAH", validate=True)
    except binascii.Error:
        pass
    else:
        raise AssertionError("缺少填充时应报错")

    print("hex/base64 ok", encoded, raw.hex())


if __name__ == "__main__":
    main()
```

输出：

```text
hex/base64 ok AAH/ 0001ff
```

### 完整脚本 2：端序与宽度

```python
from struct import pack, unpack


def read_u32(raw: bytes, order: str) -> int:
    if len(raw) != 4:
        raise ValueError(f"需要 4 字节，实际 {len(raw)} 字节")
    if order not in ("big", "little"):
        raise ValueError("order 只能是 big 或 little")
    return int.from_bytes(raw, order)


def main() -> None:
    raw = bytes.fromhex("78563412")
    assert read_u32(raw, "little") == 0x12345678
    assert read_u32(raw, "big") == 0x78563412
    assert pack("<I", 0x12345678).hex() == "78563412"
    assert unpack(">I", bytes.fromhex("12345678"))[0] == 0x12345678
    assert int.from_bytes(b"\xff", "big", signed=True) == -1
    assert (0x12345678).to_bytes(4, "little").hex() == "78563412"

    try:
        read_u32(b"\x01\x02", "big")
    except ValueError:
        pass
    else:
        raise AssertionError("长度不符时应报错")

    print("endian ok")


if __name__ == "__main__":
    main()
```

输出：

```text
endian ok
```

### 完整脚本 3：XOR 与长度

```python
def xor_repeat(data: bytes, key: bytes) -> bytes:
    if not key:
        raise ValueError("key 不能为空")
    return bytes(value ^ key[index % len(key)] for index, value in enumerate(data))


def xor_fixed(data: bytes, key: bytes) -> bytes:
    if len(data) != len(key):
        raise ValueError(f"长度不一致：{len(data)} != {len(key)}")
    return bytes(left ^ right for left, right in zip(data, key))


def main() -> None:
    message = b"attack at dawn"
    key = b"KEY"
    cipher = xor_repeat(message, key)

    assert cipher.hex() == "2a312d2a26326b242d6b21383c2b"
    assert xor_repeat(cipher, key) == message
    assert len(cipher) == len(message)

    known = b"attack"
    recovered = bytes(c ^ p for c, p in zip(cipher, known))
    assert recovered == b"KEYKEY"

    truncated = bytes(a ^ b for a, b in zip(message, b"K"))
    assert len(truncated) == 1

    try:
        xor_fixed(message, b"KEY")
    except ValueError:
        pass
    else:
        raise AssertionError("长度不一致时应报错")

    print("xor ok", cipher.hex())


if __name__ == "__main__":
    main()
```

输出：

```text
xor ok 2a312d2a26326b242d6b21383c2b
```

### 完整脚本 4：JSON 与文件

```python
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory


def encode_blob(raw: bytes) -> str:
    return base64.b64encode(raw).decode("ascii")


def decode_blob(text: str) -> bytes:
    padded = text + "=" * (-len(text) % 4)
    return base64.b64decode(padded, validate=True)


def main() -> None:
    record = {
        "id": "0012",
        "payload_b64": encode_blob(b"\x00\xff"),
        "note": "前导零保留在字符串里",
    }
    text = json.dumps(
        record, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False
    )
    assert '"id": "0012"' in text

    loaded = json.loads(text)
    assert loaded == record
    assert decode_blob(loaded["payload_b64"]) == b"\x00\xff"

    with TemporaryDirectory() as tmp:
        json_path = Path(tmp) / "record.json"
        json_path.write_text(text + "\n", encoding="utf-8", newline="\n")
        assert json.loads(json_path.read_bytes().decode("utf-8")) == record

        raw_path = Path(tmp) / "payload.bin"
        raw_path.write_bytes(decode_blob(loaded["payload_b64"]))
        assert raw_path.read_bytes() == b"\x00\xff"

    try:
        json.loads('{"id": 0012}')
    except json.JSONDecodeError:
        pass
    else:
        raise AssertionError("JSON 数字不允许前导零")

    print("json ok", loaded["id"], loaded["payload_b64"])


if __name__ == "__main__":
    main()
```

输出：

```text
json ok 0012 AP8=
```

## 7. 脚本结构与网络边界

可复现脚本通常按下面的顺序组织：

```text
输入常量 → 纯函数 → 边界断言 → main() → 固定输出
```

纯函数指同样输入总得到同样输出、不依赖全局状态和网络的函数。转换逻辑放进纯函数后，解析部分可用本地字节样本独立测试。`assert` 适合教学和自测，但 `python3 -O` 会移除断言；处理不可信输入时，应在函数入口用显式的 `if ...: raise ValueError(...)` 检查长度、类型和取值范围。

失败信息要带上下文：输入类型、长度、前 16 字节的 Hex，以及期望的格式。只打印 `failed` 无法帮助定位问题。脚本不应依赖时间、随机数或工作目录；需要可复现的随机样本时固定种子，需要文件时使用临时目录或显式参数。

!!! warning "网络交互的边界"

    本文的完整脚本都不联网。若题目要求远程交互，只连接 `127.0.0.1` 或题面明确给出的主机与端口，设置 `timeout`，不要扫描、爆破或连接无关服务。收到的字节先保存，再按本页方法解析；不要因为一次响应可打印就认定成功。

## 8. 自测

以下八题都使用本地数据。先写自己的版本，再看提示和答案；每题答案都应打印与预期输出完全一致的结果。

### 自测 1：字符数与字节数

**输入**：

```python
text = "CTF 安全"
```

**目标**：分别输出字符数、UTF-8 字节数和字节的 Hex。

**预期输出**：

```text
6 10 43544620e5ae89e585a8
```

??? tip "提示"

    `len(text)` 数 Unicode 码点；先 `encode("utf-8")` 再取 `len()` 和 `hex()`。

??? tip "答案"

    ```python
    text = "CTF 安全"
    raw = text.encode("utf-8")
    assert len(text) == 6
    assert len(raw) == 10
    print(len(text), len(raw), raw.hex())
    ```

### 自测 2：前导零往返

**输入**：

```python
raw = bytes.fromhex("000aff")
```

**目标**：按大端读出整数，再以 3 字节和 6 位十六进制两种形式恢复前导零。

**预期输出**：

```text
2815 000aff 000aff
```

??? tip "提示"

    整数不保存宽度；用 `to_bytes(3, "big")` 或 `f"{value:06x}"` 补回前导零。

??? tip "答案"

    ```python
    raw = bytes.fromhex("000aff")
    value = int.from_bytes(raw, "big")
    assert value == 2815
    assert value.to_bytes(3, "big").hex() == "000aff"
    assert f"{value:06x}" == "000aff"
    print(value, value.to_bytes(3, "big").hex(), f"{value:06x}")
    ```

### 自测 3：Base64 缺填充

**输入**：

```python
text = "SGVsbG8"
```

**目标**：安全解码为 `b"Hello"`，并确认 `"SGVsbG8!"` 会被拒绝。

**预期输出**：

```text
Hello True
```

??? tip "提示"

    先补 `=` 到 4 的倍数；长度模 4 余 1 时应直接拒绝，解码时使用 `validate=True`。

??? tip "答案"

    ```python
    import base64
    import binascii


    def decode(text: str) -> bytes:
        compact = "".join(text.split())
        if len(compact) % 4 == 1:
            raise ValueError("长度模 4 不能为 1")
        padded = compact + "=" * (-len(compact) % 4)
        return base64.b64decode(padded, validate=True)


    plain = decode("SGVsbG8")
    assert plain == b"Hello"
    try:
        decode("SGVsbG8!")
    except (binascii.Error, ValueError):
        rejected = True
    else:
        rejected = False
    assert rejected
    print(plain.decode("ascii"), rejected)
    ```

### 自测 4：XOR 与长度不一致

**输入**：

```python
data = b"attack at dawn"
key = b"KEY"
```

**目标**：用重复密钥 XOR 加密并打印密文 Hex；对长度不一致的固定长度 XOR 打印 `length mismatch`。

**预期输出**：

```text
2a312d2a26326b242d6b21383c2b length mismatch
```

??? tip "提示"

    重复密钥用下标对密钥长度取模；固定长度版本先比较长度，因为 `zip` 会静默截断。

??? tip "答案"

    ```python
    def xor_repeat(data: bytes, key: bytes) -> bytes:
        if not key:
            raise ValueError("key 不能为空")
        return bytes(value ^ key[index % len(key)] for index, value in enumerate(data))


    def xor_fixed(data: bytes, key: bytes) -> bytes:
        if len(data) != len(key):
            raise ValueError("length mismatch")
        return bytes(a ^ b for a, b in zip(data, key))


    data = b"attack at dawn"
    key = b"KEY"
    cipher = xor_repeat(data, key)
    assert cipher.hex() == "2a312d2a26326b242d6b21383c2b"
    assert xor_repeat(cipher, key) == data
    try:
        xor_fixed(data, key)
    except ValueError:
        print(cipher.hex(), "length mismatch")
    ```

### 自测 5：单字节 XOR 已知前缀

**输入**：

```python
cipher = bytes.fromhex("3c363b3d2135343f0538232e3f27")
prefix = b"flag{"
```

**目标**：枚举 0 到 255 的单字节密钥，用已知前缀筛选，输出十进制密钥和解出的明文。

**预期输出**：

```text
90 flag{one_byte}
```

??? tip "提示"

    对每个候选密钥解密 `cipher[:len(prefix)]`，与 `prefix` 比较；匹配结果应只有一个元素。

??? tip "答案"

    ```python
    cipher = bytes.fromhex("3c363b3d2135343f0538232e3f27")
    prefix = b"flag{"
    candidates = [
        key
        for key in range(256)
        if bytes(value ^ key for value in cipher[: len(prefix)]) == prefix
    ]
    assert candidates == [0x5A]
    key = candidates[0]
    plain = bytes(value ^ key for value in cipher)
    assert plain == b"flag{one_byte}"
    print(key, plain.decode("ascii"))
    ```

### 自测 6：端序与长度检查

**输入**：

```python
raw = bytes.fromhex("78563412")
```

**目标**：按小端读取 32 位无符号整数，打包回小端字节；再对 2 字节输入捕获长度错误并输出其消息。

**预期输出**：

```text
305419896 78563412 need 4 bytes, got 2
```

??? tip "提示"

    读取前检查 `len(raw) == 4`；打包用 `struct.pack("<I", value)`。

??? tip "答案"

    ```python
    from struct import pack


    def read_u32(raw: bytes) -> int:
        if len(raw) != 4:
            raise ValueError(f"need 4 bytes, got {len(raw)}")
        return int.from_bytes(raw, "little")


    raw = bytes.fromhex("78563412")
    value = read_u32(raw)
    assert value == 0x12345678
    assert pack("<I", value).hex() == "78563412"
    try:
        read_u32(b"\x01\x02")
    except ValueError as exc:
        message = str(exc)
    else:
        raise AssertionError("长度检查缺失")
    assert message == "need 4 bytes, got 2"
    print(value, pack("<I", value).hex(), message)
    ```

### 自测 7：JSON 中的前导零与 bytes

**输入**：

```python
raw = b"\x00\xff"
```

**目标**：构造带字符串编号 `"0012"` 和 Base64 数据的 JSON，写入临时文件并读回；确认 `{"id": 0012}` 会被拒绝。

**预期输出**：

```text
0012 00ff True
```

??? tip "提示"

    JSON 没有 bytes 类型，用 Base64 字符串承载；编号用字符串而不是数字。读文件时读 bytes 再按 UTF-8 解码。

??? tip "答案"

    ```python
    import base64
    import json
    from pathlib import Path
    from tempfile import TemporaryDirectory

    raw = b"\x00\xff"
    record = {"id": "0012", "payload_b64": base64.b64encode(raw).decode("ascii")}
    text = json.dumps(record, ensure_ascii=False, sort_keys=True, indent=2)
    assert '"id": "0012"' in text

    with TemporaryDirectory() as tmp:
        path = Path(tmp) / "record.json"
        path.write_text(text + "\n", encoding="utf-8", newline="\n")
        loaded = json.loads(path.read_bytes().decode("utf-8"))

    assert loaded == record
    assert base64.b64decode(loaded["payload_b64"], validate=True) == raw

    try:
        json.loads('{"id": 0012}')
    except json.JSONDecodeError:
        rejected = True
    else:
        rejected = False
    assert rejected
    print(loaded["id"], base64.b64decode(loaded["payload_b64"], validate=True).hex(), rejected)
    ```

### 自测 8：不可解码数据的安全预览

**输入**：

```python
samples = [b"CTF", b"\xff\xfeA", b"ok\x80"]
```

**目标**：能按 UTF-8 解码的返回文本，否则返回 `hex:` 加完整 Hex；逐行输出。

**预期输出**：

```text
CTF
hex:fffe41
hex:6f6b80
```

??? tip "提示"

    捕获 `UnicodeDecodeError` 后返回 `"hex:" + raw.hex()`；不要用 `errors="ignore"`。

??? tip "答案"

    ```python
    def preview(raw: bytes) -> str:
        try:
            return raw.decode("utf-8")
        except UnicodeDecodeError:
            return "hex:" + raw.hex()


    samples = [b"CTF", b"\xff\xfeA", b"ok\x80"]
    assert preview(samples[1]) == "hex:fffe41"
    assert preview(samples[2]) == "hex:6f6b80"
    print("\n".join(preview(item) for item in samples))
    ```

## 常见错误

| 现象 | 常见原因 | 修正 |
| --- | --- | --- |
| `UnicodeDecodeError` | 把任意字节当成 UTF-8 | 先看 Hex，确认编码后再解码 |
| 前导零消失 | 先转成 `int` 再转回 | 保存长度，用 `to_bytes(n)` 或固定宽度格式化 |
| `binascii.Error` | Base64 缺填充或含非法字符 | 补齐 `=`，检查字母表，使用 `validate=True` |
| XOR 结果变短 | `zip` 在较短输入处停止 | 先比较长度，或使用取模循环 |
| 端序错误 | 使用本机默认布局 | 显式写 `big`/`little` 或 `<`/`>` |
| JSON 解析失败 | 数字前导零、尾逗号、注释 | 按 JSON 语法修正，编号存成字符串 |
| 结果无法复现 | 依赖时间、随机数、网络或当前目录 | 固定输入、种子和路径，保留中间结果 |

## 练习与平台说明

本文的样本都是本地构造的教学数据，不对应任何平台的题名、题号或在线状态。需要更多练习时，截至 2026-12-07，picoCTF 的学习入口已迁至 CyLab Security Academy：学习者页为 [cylabacademy.org/learners.html](https://cylabacademy.org/learners.html)，题库为 [learn.cylabacademy.org/library](https://learn.cylabacademy.org/library)。旧题需要站内搜索，题号和可访问性可能变化，不要假设旧链接仍然可用。若参考 pwn.college，遵守其不公开完整挑战题解的要求；公开笔记只保留原创方法，挑战过程与完整解答留在私有学习记录中。

## Reference

- [Python Tutorial · Input and Output](https://docs.python.org/3/tutorial/inputoutput.html)：文本模式与二进制模式、文件读写和 JSON 持久化。
- [Python Standard Library · Built-in Types](https://docs.python.org/3/library/stdtypes.html#int.from_bytes)：`int.from_bytes`、`to_bytes`、`bytes` 与 `bytearray`。
- [Python Standard Library · base64](https://docs.python.org/3/library/base64.html)：RFC 4648 编码、填充、URL-safe 字母表与解码错误。
- [Python Standard Library · json](https://docs.python.org/3/library/json.html)：JSON 编解码、严格性、重复键与安全考虑。
- [RFC 4648 · The Base16, Base32, and Base64 Data Encodings](https://www.rfc-editor.org/rfc/rfc4648)：Base 编码的字母表、填充与规范编码。
- [RFC 8259 · The JavaScript Object Notation (JSON) Data Interchange Format](https://www.rfc-editor.org/rfc/rfc8259)：JSON 语法、数字与字符串规则。
- [CyLab Security Academy · Learners](https://cylabacademy.org/learners.html)：学习者入口、练习空间与平台规则说明。
- [CyLab Security Academy · Challenge Library](https://learn.cylabacademy.org/library)：题库入口。
