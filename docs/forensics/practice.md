# 数字取证练习：从字节到会话

数字取证（digital forensics）的目标，是从文件、磁盘和网络记录中重建“发生了什么”。CTF 把这件事压缩成可重复的小样本：先保全，再分层观察，最后用另一条独立证据验证结论。本页不依赖平台附件，用三个合成实验练习字符串、元数据（metadata，描述文件内容的附属信息）、文件字段、嵌套容器、TCP 流和异常 DNS。

如果还不熟悉证据保全，先读[数字取证知识地图](index.md)和[合法边界与实验安全](../guide/lab-safety.md)。下面所有 `LAB{...}` 都是本地合成标记，不对应任何平台的 Flag。

## 历史题名与技能线索

截至 2026-12-07，[picoCTF 主站](https://picoctf.org/) 提示其学习与竞赛服务已转到 [CyLab Security Academy](https://cylabacademy.org/learners.html)，练习入口是 [Challenge Library](https://learn.cylabacademy.org/library)。旧题需要按题名在库中搜索，本页不保证迁移后实例、附件或登录状态。

| 历史题名（按名搜索） | 可迁移技能 | 本页对应 |
| --- | --- | --- |
| Glory of the Garden | 可打印字符串、文件尾、十六进制视图 | 练习一 |
| information | 图片元数据与编码线索 | 练习一 |
| Matryoshka doll | 嵌套归档、递归边界 | 练习二 |
| Wireshark doo dooo do doo... | TCP 流重组、HTTP 文本 | 练习三 |
| tunn3l v1s10n | 文件头字段与声明范围 | 练习二 |
| Wireshark twoo twooo two twoo... | DNS 查询、异常通信节律 | 练习三 |

!!! warning "历史题不是固定附件"

    迁移、下线、权限和题面版本都会改变可访问性。这里只把题名当作检索线索，不复述在线题的答案，也不假设它们今天仍在线。找不到原题时，用对应原创实验完成同一技能。

## 先修与证据底座

需要能在终端运行 Python 3.10 或更新版本，并知道十六进制字节的基本读法。可先用 `python3 --version` 确认版本。三个实验只用 Python 标准库；`file`、`strings`、`xxd` 与 Wireshark 4.x 可选。Windows 可在 WSL 中运行。若对 `bytes` 与文本的区别不熟，先读[字节、编码与端序](../fundamentals/bytes-encoding.md)的前两节。

先建立两个目录：

```bash
mkdir -p forensic-lab/original forensic-lab/work
cd forensic-lab/work
```

`original/` 保存只读原件，`work/` 放副本和派生文件。每个实验生成样本后，先复制、设只读并计算摘要，再开始分析；练习一给出完整命令，后两个实验重复同样步骤。每个样本至少记录：SHA-256、大小、取得方式、取得时间、工具与版本。哈希（hash，把任意数据映射为固定长度摘要）用来发现副本变化，不能单独证明来源或内容真实。

分析时按层提问，不要把工具输出直接当成结论：

| 层 | 先问什么 | 可用工具 | 证据锚点 |
| --- | --- | --- | --- |
| 字节与字符串 | 有哪些可打印序列、魔数和尾部？ | `file`、`strings`、`xxd` | 偏移、长度、哈希 |
| 结构与元数据 | 字段是否自洽，块或条目边界在哪？ | 格式解析器、ExifTool、binwalk | 字段值、块长度、CRC |
| 流与会话 | 哪些端点、端口和协议组成一次会话？ | Wireshark、`tshark` | 帧号、四元组（源地址、源端口、目的地址、目的端口）、流索引 |
| 时间与语义 | 事件何时发生，时间是采集还是记录？ | 时间线工具、`stat` | 原值、时区、来源 |

### 时间线不要只排字符串

时间线至少保留原始时间、时区、来源对象、动作、定位和置信度。ZIP 的 DOS 时间没有时区；EXIF 时间可能没有偏移；pcap 时间戳通常是采集时刻，不必然等于应用事件时刻。先把原值照抄，再统一换算到 UTC，并把转换规则写下来。

`mtime` 会因复制、解包或修补改变，不能单独证明原始创建时间。内容哈希、文件系统时间和协议日志是三种不同证据，冲突时要保留冲突。

可执行的整理顺序是：把事件写成 `原始时间 | 时区 | 来源 | 对象 | 动作 | 定位 | 置信度`，复制一列 UTC 时间，按 UTC 排序，再把冲突、缺失和推断单独标出。不要为了让时间线顺眼而删掉对不上的记录。

## 练习一：字符串、PNG 块与文件尾

`strings` 扫描连续可打印字节，适合快速发现线索，但它不告诉你字节属于元数据、文件尾还是嵌套对象。PNG 的数据按块（chunk，由长度、类型、数据和 CRC 组成）组织。将下面代码保存为 `png_lab.py`。脚本生成一个 8×8 PNG，把两个标记分别放进 `tEXt` 文本块和 `IEND` 之后，再按块解析。

```python
from __future__ import annotations

import hashlib
import struct
import zlib
from pathlib import Path


def chunk(kind: bytes, body: bytes) -> bytes:
    crc = zlib.crc32(kind + body) & 0xFFFFFFFF
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", crc)


width = height = 8
rows = b"".join(
    b"\x00" + bytes((x * 37) % 256 for x in range(width * 3))
    for _ in range(height)
)
png = (
    b"\x89PNG\r\n\x1a\n"
    + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
    + chunk(b"tEXt", b"Comment\x00LAB{png_text_chunk}")
    + chunk(b"IDAT", zlib.compress(rows))
    + chunk(b"IEND", b"")
    + b"\nTRAILER LAB{bytes_after_iend}\n"
)
Path("garden.png").write_bytes(png)

data = Path("garden.png").read_bytes()
print("sha256:", hashlib.sha256(data).hexdigest())
print("signature:", data[:8].hex())
pos = 8
while pos + 12 <= len(data):
    length = struct.unpack_from(">I", data, pos)[0]
    kind = data[pos + 4 : pos + 8]
    body = data[pos + 8 : pos + 8 + length]
    stored_crc = struct.unpack_from(">I", data, pos + 8 + length)[0]
    actual_crc = zlib.crc32(kind + body) & 0xFFFFFFFF
    print(f"chunk={kind.decode('ascii')} length={length} crc_ok={actual_crc == stored_crc}")
    if kind == b"tEXt":
        print("text:", body.decode("latin-1").split("\x00", 1)[1])
    if kind == b"IEND":
        tail = data[pos + 12 + length :]
        print("tail_length:", len(tail))
        print("tail:", tail.decode("ascii", "replace").strip())
        break
    pos += 12 + length
```

运行并观察：

```bash
python3 png_lab.py
file garden.png
strings garden.png | grep 'LAB{'
```

完整脚本的输出类似：

```text
sha256: f43992463df69a7580202b9001f11772318225415d1ba2031d522c372842922d
signature: 89504e470d0a1a0a
chunk=IHDR length=13 crc_ok=True
chunk=tEXt length=27 crc_ok=True
text: LAB{png_text_chunk}
chunk=IDAT length=37 crc_ok=True
chunk=IEND length=0 crc_ok=True
tail_length: 31
tail: TRAILER LAB{bytes_after_iend}
```

`IDAT` 的压缩长度和整文件哈希可能随 zlib 版本变化；`tEXt`、`IEND`、尾部长度 31 和两个标记不变。`tEXt` 的数据是 `关键字\x00文本`，CRC 覆盖块类型与数据；`IEND` 之后不再属于 PNG 数据流，但仍是文件字节。

`tEXt` 只是 PNG 的文本元数据；JPEG 的 EXIF 位于 APP1 段，字段布局和偏移都不同，不能把 PNG 的解析方式直接套到 JPEG 上。

把样本复制成只读原件，再核对副本：

```bash
mkdir -p ../original
cp garden.png ../original/garden.png
chmod 444 ../original/garden.png
shasum -a 256 garden.png ../original/garden.png
```

两次摘要相同只说明副本一致。Linux 若没有 `shasum`，可用 `sha256sum`。

## 练习二：文件字段与嵌套归档

BMP 的文件头（`BITMAPFILEHEADER`）声明文件大小和像素偏移，信息头（`BITMAPINFOHEADER`）声明宽、高与位深。查看器通常信任这些字段，所以字段矛盾会让解析和显示出现偏差。样本人为把高度写成 1，但按声明范围和行跨度计算，像素数据实际有 2 行；BMP 声明范围之后还接了一个 ZIP。把下面代码保存为 `bmp_zip_lab.py` 后运行。

```python
from __future__ import annotations

import hashlib
import io
import struct
import zipfile
from pathlib import Path


def make_zip(name: str, payload: bytes) -> bytes:
    buffer = io.BytesIO()
    info = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_STORED
    info.create_system = 3
    info.external_attr = 0o600 << 16
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr(info, payload)
    return buffer.getvalue()


inner = make_zip("payload.txt", b"LAB{bmp_then_zip}\n")
middle = make_zip("layer2.zip", inner)
outer = make_zip("layer1.zip", middle)

width, height_field, bits = 2, 1, 24
pixel_row = b"\x10\x20\x30" * width
stride = (len(pixel_row) + 3) // 4 * 4
pixels = (pixel_row + b"\x00" * (stride - len(pixel_row))) * 2
pixel_offset = 54
bmp_size = pixel_offset + len(pixels)
file_header = b"BM" + struct.pack("<IHHI", bmp_size, 0, 0, pixel_offset)
dib_header = struct.pack(
    "<IiiHHIIiiII", 40, width, height_field, 1, bits, 0, len(pixels), 0, 0, 0, 0
)
Path("carrier.bin").write_bytes(file_header + dib_header + pixels + outer + b"\n")

data = Path("carrier.bin").read_bytes()
assert data[:2] == b"BM"
file_size, _, _, pixel_offset = struct.unpack_from("<IHHI", data, 2)
width, height_field = struct.unpack_from("<ii", data, 18)
bits = struct.unpack_from("<H", data, 28)[0]
stride = (width * bits // 8 + 3) // 4 * 4
actual_height = (file_size - pixel_offset) // stride
print(f"file_size={file_size} pixel_offset={pixel_offset} width={width}")
print(f"height_field={height_field} bits={bits} stride={stride} actual_height={actual_height}")
fixed = bytearray(data[:file_size])
struct.pack_into("<i", fixed, 22, actual_height)
Path("fixed.bmp").write_bytes(fixed)
print("fixed_sha256:", hashlib.sha256(fixed).hexdigest())

zip_offset = data.find(b"PK\x03\x04", file_size)
print(f"zip_offset={zip_offset} bytes_after_bmp={len(data) - file_size}")
budget = [100_000]


def walk(blob: bytes, name: str, depth: int) -> None:
    print("  " * depth + f"{name}: {len(blob)} bytes sha256={hashlib.sha256(blob).hexdigest()[:16]}")
    if depth >= 4:
        print("  " * (depth + 1) + "depth limit reached")
        return
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        for info in archive.infolist():
            if info.is_dir():
                continue
            if info.file_size > budget[0]:
                raise ValueError("uncompressed size limit exceeded")
            budget[0] -= info.file_size
            child = archive.read(info)
            if info.filename.endswith(".zip"):
                walk(child, info.filename, depth + 1)
            else:
                print("  " * (depth + 1) + f"{info.filename}: {child.decode('utf-8').strip()}")


walk(data[zip_offset:], "appended.zip", 0)
```

运行：

```bash
python3 bmp_zip_lab.py
file carrier.bin fixed.bmp
```

关键输出：

```text
file_size=70 pixel_offset=54 width=2
height_field=1 bits=24 stride=8 actual_height=2
fixed_sha256: a33add7a5f43996cb129ba92e0774071846015648ca82b76dccd26afb66893bc
zip_offset=70 bytes_after_bmp=375
appended.zip: 375 bytes sha256=c1240d3359f7b551
  layer1.zip: 256 bytes sha256=9c65dbf72da7a082
    layer2.zip: 138 bytes sha256=4e380ee5746ac51e
      payload.txt: LAB{bmp_then_zip}
```

`file` 的措辞随版本不同，但应看到 `carrier.bin` 为 2×1、`fixed.bmp` 为 2×2。脚本只在副本上修补高度，原 `carrier.bin` 不变；`(bfSize - bfOffBits) / stride` 在这里成立，是因为样本使用未压缩 24 位、bottom-up、固定行跨度。真实 BMP 还要处理压缩方式、调色板、负高度和行填充。

本样本的 `bfSize` 声明到 BMP 像素区末尾，实际文件还含有追加归档。正常 BMP 的该字段应与文件大小一致；发现声明与实际长度矛盾时，要检查是否有附加数据或字段损坏。

ZIP 从 BMP 声明范围之后开始。脚本不调用 `extractall`，而是在内存中读取条目，限制递归深度和总解压大小，降低不可信归档的路径穿越和 Zip Bomb 风险。真实环境还应限制单个条目大小、总条目数和 CPU 时间。

## 练习三：流、显示过滤与异常 DNS

pcap（packet capture，抓包文件）保存帧及其时间戳。显示过滤器只改变当前视图，不改变文件；`Follow` 则按连接和序号重组应用层字节，是一种派生视图，不是新的原始证据。下面的脚本从零构造一个 pcap：一条完整 HTTP 会话，外加一条正常 DNS（Domain Name System，域名系统）查询和三条带十六进制标签的查询。

把代码保存为 `pcap_lab.py`。前半段构造帧，后半段检查本样本的连接并拼接负载；先运行，再回看相关函数。验证器仅适用于这个顺序固定、没有重传的样本，真实 TCP 重组还必须处理序号、乱序和重传。

```python
from __future__ import annotations

import hashlib
import re
import struct
from collections import defaultdict
from pathlib import Path

CLIENT_MAC = bytes.fromhex("020000000001")
SERVER_MAC = bytes.fromhex("020000000002")
CLIENT_IP = bytes([192, 0, 2, 10])
SERVER_IP = bytes([192, 0, 2, 80])
RESOLVER_IP = bytes([192, 0, 2, 53])


def checksum(data: bytes) -> int:
    if len(data) % 2:
        data += b"\x00"
    total = sum(struct.unpack(f"!{len(data) // 2}H", data))
    total = (total & 0xFFFF) + (total >> 16)
    total = (total & 0xFFFF) + (total >> 16)
    return (~total) & 0xFFFF


def ipv4(src: bytes, dst: bytes, protocol: int, payload: bytes, ident: int) -> bytes:
    total_length = 20 + len(payload)
    header = struct.pack(
        "!BBHHHBBH4s4s", 0x45, 0, total_length, ident, 0x4000, 64, protocol, 0, src, dst
    )
    header = struct.pack(
        "!BBHHHBBH4s4s", 0x45, 0, total_length, ident, 0x4000, 64, protocol,
        checksum(header), src, dst,
    )
    return header + payload


def tcp(src: bytes, dst: bytes, sport: int, dport: int, seq: int, ack: int,
        flags: int, payload: bytes = b"") -> bytes:
    offset_flags = (5 << 12) | flags
    header = struct.pack("!HHIIHHHH", sport, dport, seq, ack, offset_flags, 64240, 0, 0)
    pseudo = src + dst + struct.pack("!BBH", 0, 6, len(header) + len(payload))
    csum = checksum(pseudo + header + payload)
    header = struct.pack("!HHIIHHHH", sport, dport, seq, ack, offset_flags, 64240, csum, 0)
    return header + payload


def udp(src: bytes, dst: bytes, sport: int, dport: int, payload: bytes) -> bytes:
    length = 8 + len(payload)
    header = struct.pack("!HHHH", sport, dport, length, 0)
    pseudo = src + dst + struct.pack("!BBH", 0, 17, length)
    csum = checksum(pseudo + header + payload) or 0xFFFF
    return struct.pack("!HHHH", sport, dport, length, csum) + payload


def ethernet(src_mac: bytes, dst_mac: bytes, payload: bytes) -> bytes:
    return dst_mac + src_mac + struct.pack("!H", 0x0800) + payload


def dns_query(name: str, ident: int) -> bytes:
    labels = b"".join(bytes([len(part)]) + part.encode("ascii") for part in name.split("."))
    question = labels + b"\x00" + struct.pack("!HH", 1, 1)
    return struct.pack("!HHHHHH", ident, 0x0100, 1, 0, 0, 0) + question


body = b"LAB{http_stream_seen}\n"
request = (
    b"GET /report.txt HTTP/1.1\r\n"
    b"Host: files.lab.test\r\n"
    b"Connection: close\r\n\r\n"
)
response = (
    b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: "
    + str(len(body)).encode("ascii")
    + b"\r\nConnection: close\r\n\r\n"
    + body
)
client_isn, server_isn = 1000, 5000
client_port = 49152
http_frames = [
    (0, CLIENT_IP, SERVER_IP, client_port, 80, client_isn, 0, 0x02, b""),
    (1, SERVER_IP, CLIENT_IP, 80, client_port, server_isn, client_isn + 1, 0x12, b""),
    (2, CLIENT_IP, SERVER_IP, client_port, 80, client_isn + 1, server_isn + 1, 0x10, b""),
    (3, CLIENT_IP, SERVER_IP, client_port, 80, client_isn + 1, server_isn + 1, 0x18, request),
    (4, SERVER_IP, CLIENT_IP, 80, client_port, server_isn + 1, client_isn + 1 + len(request), 0x18, response),
    (5, CLIENT_IP, SERVER_IP, client_port, 80, client_isn + 1 + len(request), server_isn + 1 + len(response), 0x11, b""),
    (6, SERVER_IP, CLIENT_IP, 80, client_port, server_isn + 1 + len(response), client_isn + 2 + len(request), 0x10, b""),
    (7, SERVER_IP, CLIENT_IP, 80, client_port, server_isn + 1 + len(response), client_isn + 2 + len(request), 0x11, b""),
    (8, CLIENT_IP, SERVER_IP, client_port, 80, client_isn + 2 + len(request), server_isn + 2 + len(response), 0x10, b""),
]

hex_body = b"LAB{dns_exfil_seen}".hex()
chunks = [hex_body[i : i + 16] for i in range(0, len(hex_body), 16)]
dns_frames = [(9, dns_query("www.lab.test", 1))]
dns_frames += [
    (10 + index, dns_query(f"{chunk}.lab.test", 2 + index))
    for index, chunk in enumerate(chunks)
]

frames = []
for tick, src, dst, sport, dport, seq, ack, flags, payload in http_frames:
    src_mac, dst_mac = (CLIENT_MAC, SERVER_MAC) if src == CLIENT_IP else (SERVER_MAC, CLIENT_MAC)
    ident = 1 + len(frames)
    frames.append((tick, ethernet(src_mac, dst_mac, ipv4(
        src, dst, 6, tcp(src, dst, sport, dport, seq, ack, flags, payload), ident,
    ))))
for tick, query in dns_frames:
    ident = 1 + len(frames)
    frames.append((tick, ethernet(CLIENT_MAC, SERVER_MAC, ipv4(
        CLIENT_IP, RESOLVER_IP, 17, udp(CLIENT_IP, RESOLVER_IP, 53000, 53, query), ident,
    ))))

base_us = 1767225600_000000
pcap = bytearray(struct.pack("<IHHIIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
for tick, frame in frames:
    timestamp = base_us + tick * 100_000
    pcap += struct.pack("<IIII", timestamp // 1_000_000, timestamp % 1_000_000, len(frame), len(frame))
    pcap += frame
Path("session.pcap").write_bytes(pcap)

# 本样本验证器：按已知帧顺序和方向拼接负载，不处理乱序或重传。
streams = defaultdict(lambda: defaultdict(bytearray))
dns_names = []
for tick, frame in frames:
    ip = frame[14:]
    ihl = (ip[0] & 0x0F) * 4
    protocol = ip[9]
    src_ip = ".".join(str(byte) for byte in ip[12:16])
    dst_ip = ".".join(str(byte) for byte in ip[16:20])
    payload = ip[ihl:]
    if protocol == 6:
        sport, dport, seq, ack, offset_flags = struct.unpack_from("!HHIIH", payload, 0)
        data_offset = (offset_flags >> 12) * 4
        tcp_payload = payload[data_offset:]
        if dport == 80:
            key = (src_ip, sport, dst_ip, dport)
            streams[key]["client"] += tcp_payload
        elif sport == 80:
            key = (dst_ip, dport, src_ip, sport)
            streams[key]["server"] += tcp_payload
        print(f"frame={tick:02d} tcp {sport}->{dport} flags=0x{offset_flags & 0x1FF:03x} payload={len(tcp_payload)}")
    elif protocol == 17:
        sport, dport, length, csum = struct.unpack_from("!HHHH", payload, 0)
        dns = payload[8:length]
        qdcount = struct.unpack_from("!H", dns, 4)[0]
        pos = 12
        names = []
        for _ in range(qdcount):
            labels = []
            while dns[pos]:
                size = dns[pos]
                labels.append(dns[pos + 1 : pos + 1 + size].decode("ascii"))
                pos += 1 + size
            pos += 1 + 4
            names.append(".".join(labels))
        dns_names.extend(names)
        print(f"frame={tick:02d} udp {sport}->{dport} dns={names}")

print("tcp_streams:", len(streams))
for key, direction in streams.items():
    print("stream:", f"{key[0]}:{key[1]} <-> {key[2]}:{key[3]}")
    print("client_bytes:", len(direction["client"]), "server_bytes:", len(direction["server"]))
    text = direction["server"].decode("utf-8", "replace")
    match = re.search(r"LAB\{[^}]+\}", text)
    print("http_marker:", match.group(0) if match else None)

hex_labels = [
    name.split(".")[0]
    for name in dns_names
    if re.fullmatch(r"[0-9a-f]{6,}", name.split(".")[0])
]
print("dns_hex_labels:", hex_labels)
print("dns_marker:", bytes.fromhex("".join(hex_labels)).decode("ascii"))
print("pcap_sha256:", hashlib.sha256(pcap).hexdigest())
```

运行脚本和可选的命令行检查：

```bash
python3 pcap_lab.py
tcpdump -nn -r session.pcap
```

核心输出：

```text
tcp_streams: 1
stream: 192.0.2.10:49152 <-> 192.0.2.80:80
client_bytes: 69 server_bytes: 106
http_marker: LAB{http_stream_seen}
dns_hex_labels: ['4c41427b646e735f', '657866696c5f7365', '656e7d']
dns_marker: LAB{dns_exfil_seen}
pcap_sha256: 8322bacd807c6eaab959d484664a0aef173c9d67e611808d81139ebab87f7d42
```

在 Wireshark 中打开 `session.pcap`，依次试用：

| 显示过滤器 | 作用 | 本例预期 |
| --- | --- | --- |
| `http.request` | 只看 HTTP 请求 | 1 个 `GET /report.txt` |
| `tcp.stream eq 0` | 只看该 TCP 流 | HTTP 会话的 9 个帧；索引不保证永远是 0 |
| `dns.qry.name contains "lab.test"` | 找该域下的 DNS 查询 | 4 条查询，其中 3 条为十六进制标签 |
| `dns && frame.time_relative >= 0.8 && frame.time_relative <= 1.3` | 限定时间窗口 | 4 条 DNS 查询 |

选中任一 HTTP 包，使用 `Analyze → Follow → TCP Stream`。对话框把客户端到服务器、服务器到客户端两个方向按序拼起来；颜色只表示主题方向，不是证据级别。`Raw` 显示原始字节，`HTTP Stream` 会在 HTTP 层做进一步解码。若抓包被截断、丢包、乱序或使用 TLS，重组结果可能不完整或不可读。

`dns.qry.name contains "lab.test"` 显示异常查询：标签长、字符集像十六进制、间隔固定、都发往同一解析器。它只是异常信号，不能单独证明数据外传成功；本例没有 DNS 响应，最多能确认“发出过这些查询”。要判断意图和影响，还要结合主机日志、解析器日志、响应和后续连接。

## 自测

先回答以下问题，再展开答案：

1. strings 命中标记，能否直接说它是独立文件？
2. 修好 BMP 高度后，为什么保留原始文件？
3. Follow TCP Stream 与看单个包有什么区别？
4. 副本的哈希与原件相同证明了什么？
5. 看到异常 DNS 查询就能断言外传成功吗？

??? tip "提示：先写判断，再展开"

    1. `strings` 命中了标记，能否直接说它是独立文件？不能。它只证明存在可打印序列；要用偏移和容器边界确认它在元数据、文件尾还是嵌套对象里。
    2. 修好 BMP 高度后，为什么还要保留原始文件？修复改变了字节和哈希；保留原件才能解释改动、复现路径和回滚。
    3. `Follow TCP Stream` 与看单个包有什么区别？前者按连接和序号重组应用层字节，是派生视图；后者是原始帧。丢包、截断和加密会影响前者。
    4. 哈希副本证明了什么？证明副本与记录的摘要一致，能发现意外改动；不证明来源、真实性或事件因果。
    5. 看到异常 DNS 查询就能断言外传吗？不能。查询只是观察；没有响应、主机侧证据和时序关联时，结论应保持为“存在可疑查询”。

## Reference

- [NIST SP 800-86 · Guide to Integrating Forensic Techniques into Incident Response](https://doi.org/10.6028/NIST.SP.800-86)：采集、检验、分析与报告的证据链。
- [RFC 3227 · Guidelines for Evidence Collection and Archiving](https://www.rfc-editor.org/rfc/rfc3227)：证据完整性、易失性与时间记录。
- [CyLab Security Academy · Learners](https://cylabacademy.org/learners.html)：当前学习入口、学习路径与平台说明。
- [Challenge Library](https://learn.cylabacademy.org/library)：按题名搜索历史题和练习题的入口。
- [picoCTF.org](https://picoctf.org/)：picoCTF 迁移到 CyLab Security Academy 的官方提示。
- [Wireshark User’s Guide · Building Display Filter Expressions](https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html)：显示过滤器字段、比较和逻辑运算。
- [Wireshark User’s Guide · Following Protocol Streams](https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html)：Follow 对话框、方向和视图语义。
- [Portable Network Graphics (PNG) Specification, Third Edition](https://www.w3.org/TR/png-3/)：PNG 块、`tEXt`、CRC 与数据流结构。
- [Bitmap Storage](https://learn.microsoft.com/en-us/windows/win32/gdi/bitmap-storage)：BMP 文件头、信息头和像素数据布局。
- [Python `zipfile` 文档](https://docs.python.org/3/library/zipfile.html)：归档读取与不可信压缩包的安全警告。
