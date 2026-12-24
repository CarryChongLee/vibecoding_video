# -*- coding: utf-8 -*-
"""Fetch the 9 source URLs of script.json into immutable content-addressed snapshots.

Extraction: lightweight DOM from html.parser, choose container block holding the
largest density/volume of <p> text (article body), extract <p> paragraphs verbatim
(only whitespace normalization & HTML entity unescape; no rewriting of wording).
Writes:
  data/source_texts/<SID>__<sha256[:12]>.txt   (UTF-8 no BOM, LF)
  data/source_texts/raw/<SID>__<sha256[:16]>.html
  data/source_texts/manifest.json
"""
import html
import json
import re
import ssl
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
import hashlib

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EP_DIR = Path(__file__).resolve().parents[1]
SNAP_DIR = EP_DIR / "data" / "source_texts"
RAW_DIR = SNAP_DIR / "raw"
TZ8 = timezone(timedelta(hours=8))
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

KEYWORDS = {
    "S1": ["年会", "400亿", "400 亿", "禁言", "业务单元"],
    "S2": ["深刻反思"],
    "S3": ["确有失误", "纾困"],
    "S4": ["停摆", "复产", "12月1日", "不实"],
    "S5": ["永辉", "43.1", "283"],
    "S6": ["国美", "可转债", "黄光裕"],
    "S7": ["CECONOMY", "追觅"],
    "S8": ["苏宁", "共享员工", "账期", "帮扶"],
    "S9": ["情分与利益", "雪中送炭", "追觅"],
}

BOILERPLATE_RE = re.compile(
    r"^(责任编辑|责编|编辑|校对|审核|值班|来源|免责声明|版权声明|相关阅读|推荐阅读|更多精彩|关注我们|点击下载|原标题)"
)
VOID_TAGS = {"br", "img", "meta", "link", "input", "hr", "source", "area", "base", "col", "embed", "param", "track", "wbr"}
SKIP_TAGS = {"script", "style", "noscript", "svg", "iframe", "nav", "footer", "head", "header"}


class Node:
    __slots__ = ("tag", "attrs", "children", "parent", "texts", "items")

    def __init__(self, tag, attrs=None, parent=None):
        self.tag = tag
        self.attrs = dict(attrs or [])
        self.children = []
        self.parent = parent
        self.texts = []
        self.items = []


class DomBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return
        n = Node(tag, attrs, self.stack[-1])
        self.stack[-1].children.append(n)
        if tag not in VOID_TAGS:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in SKIP_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0:
            return
        # pop to matching open tag if present in stack
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.skip_depth == 0:
            self.stack[-1].texts.append(data)


def collect_p_nodes(n, out):
    if n.tag == "p":
        out.append(n)
        return
    for it in n.items:
        if not isinstance(it, str):
            collect_p_nodes(it, out)


def node_text(n) -> str:
    parts = list(n.texts)
    # Note: texts list on a node only has direct text segments in order relative to children?
    # To preserve exact order of mixed text and inline children, rebuild via ordered traversal.
    parts = []
    def walk(m):
        # use parser ordering: Node stores children and texts separately, so rebuild via raw events
        pass
    return ""


# Better: store ordered items in Node.items (str or Node)
class DomBuilder2(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.root.items = []
        self.stack = [self.root]
        self.skip_depth = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        if tag in SKIP_TAGS:
            self.skip_depth += 1
            return
        if self.skip_depth > 0:
            return
        n = Node(tag, attrs, self.stack[-1])
        n.items = []
        self.stack[-1].items.append(n)
        if tag not in VOID_TAGS:
            self.stack.append(n)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in SKIP_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return
        if self.skip_depth > 0:
            return
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.skip_depth == 0:
            self.stack[-1].items.append(data)


def ordered_text(n) -> str:
    out = []
    for it in n.items:
        if isinstance(it, str):
            out.append(it)
        else:
            out.append(ordered_text(it))
    return "".join(out)


def find_best_container(root):
    best = None
    best_len = 0
    total_p_text = 0

    all_ps = []
    def gather(n):
        for it in n.items:
            if not isinstance(it, str):
                if it.tag == "p":
                    all_ps.append(it)
                gather(it)
    gather(root)
    for p in all_ps:
        total_p_text += len(re.sub(r"\s+", "", ordered_text(p)))

    def visit(n):
        nonlocal best, best_len
        if n.tag in ("div", "article", "section", "main"):
            ps = []
            collect_p_nodes(n, ps)
            tlen = sum(len(re.sub(r"\s+", "", ordered_text(p))) for p in ps)
            if tlen > best_len:
                best_len = tlen
                best = n
        for it in n.items:
            if not isinstance(it, str):
                visit(it)
    visit(root)
    if best is not None and best_len >= 200 and best_len >= 0.55 * max(total_p_text, 1):
        ps = []
        collect_p_nodes(best, ps)
        return ps, best.tag, best.attrs
    return all_ps, "root", {}


def clean_para(p: str) -> str:
    p = html.unescape(p)
    p = p.replace("\xa0", " ").replace("\u3000", " ")
    p = re.sub(r"\s+", " ", p).strip()
    return p


BOILER_SHORT = {
    "首页", "登录", "注册", "下一篇", "上一篇", "分享", "收藏", "评论", "举报", "返回",
    "广告", "澎湃", "澎湃号", "媒体", "政务", "湃客", "公安", "作者", "编辑",
    "阅读原文", "原文", "Android版", "iPhone版", "iPad版", "澎湃矩阵", "新闻报料",
}

BOILER_PREFIX = (
    "本文为澎湃号作者", "© ", "©20", "未经许可禁止转载", "｜每日经济新闻 nbdnews",
    "扫描二维码", "责任编辑", "来源：星河商业观察", "原标题：",
)


def text_len(s: str) -> int:
    return len(re.sub(r"\s+", "", s))


def anchor_ratio(p) -> float:
    tot = len(ordered_text(p).strip())
    if tot == 0:
        return 0.0
    achars = [0]

    def walk_a(n, in_a=False):
        if n.tag == "a":
            in_a = True
        for it in n.items:
            if isinstance(it, str):
                if in_a:
                    achars[0] += len(it.strip())
            else:
                walk_a(it, in_a)
    walk_a(p, False)
    return achars[0] / tot


def find_nodes_matching(root, pred):
    found = []

    def walk(n):
        if pred(n):
            found.append(n)
        for it in n.items:
            if not isinstance(it, str):
                walk(it)
    walk(root)
    return found


def prefer_container_ps(b, sid: str):
    """Return (p_nodes, container_desc) using verified per-site article body containers."""
    if sid == "S1":
        m = find_nodes_matching(b.root, lambda n: n.attrs.get("id") == "news-body")
        if m:
            ps = []
            collect_p_nodes(m[0], ps)
            return ps, "div#news-body"
    if sid in ("S2", "S5"):
        m = find_nodes_matching(b.root, lambda n: "data-cont-id" in n.attrs)
        if m:
            ps = []
            collect_p_nodes(m[0], ps)
            return ps, f"div[data-cont-id={m[0].attrs['data-cont-id']}]"
    if sid == "S3":
        m = find_nodes_matching(b.root, lambda n: "pcwrap" in n.attrs.get("class", "").split())
        if m:
            ps = []
            collect_p_nodes(m[0], ps)
            return ps, "div.pcwrap"
    if sid == "S4":
        m = find_nodes_matching(b.root, lambda n: "content" in n.attrs.get("class", "").split())
        for node in m:
            ps = []
            collect_p_nodes(node, ps)
            if len(ps) >= 5:
                return ps, "div.content"
    if sid == "S7":
        m = find_nodes_matching(b.root, lambda n: "article-content" in n.attrs.get("class", "").split())
        if m:
            ps = []
            collect_p_nodes(m[0], ps)
            return ps, "div.article-content"
    if sid == "S8":
        m = find_nodes_matching(b.root, lambda n: "text_con" in n.attrs.get("class", "").split())
        if m:
            ps = []
            collect_p_nodes(m[0], ps)
            return ps, "div.text_con"
    ps, ctag, cattrs = find_best_container(b.root)
    return ps, f"{ctag}({cattrs.get('id') or cattrs.get('class') or ''})"


def clean_p_list(ps):
    cleaned = []
    prev = None
    for p in ps:
        t = clean_para(ordered_text(p))
        if not t or t == prev:
            continue
        prev = t
        if t in BOILER_SHORT:
            continue
        if t.startswith(BOILER_PREFIX):
            continue
        if BOILERPLATE_RE.match(t) and len(t) < 60:
            continue
        if re.search(r"(ICP备\d|公网安备\d|Copyright\s*\(\s*C\s*\)|许可证 -|许可证：)", t) and len(t) < 160:
            continue
        # Related-link cards where nearly all text sits inside <a> and paragraph is short
        if len(t) < 90 and anchor_ratio(p) > 0.75:
            continue
        cleaned.append(t)
    return cleaned


def extract_paragraphs(raw_html: str, sid: str):
    # S6 QQ rain older page embeds article HTML in window.DATA JSON (\u003cP\u003e)
    if sid == "S6" and "window.DATA" in raw_html:
        pos = raw_html.find("window.DATA")
        eq = raw_html.find("=", pos)
        if eq > 0:
            frag, _ = json.JSONDecoder().raw_decode(raw_html[eq + 1:].lstrip())
            content_html = frag.get("content") or (frag.get("originContent") or {}).get("text") or ""
            if content_html:
                fb = DomBuilder2()
                fb.feed(content_html)
                fb.close()
                ps = []
                collect_p_nodes(fb.root, ps)
                cleaned = clean_p_list(ps)
                if len("\n".join(cleaned)) >= 200:
                    return cleaned, "window.DATA.content <p>"
    b = DomBuilder2()
    b.feed(raw_html)
    b.close()
    ps, desc = prefer_container_ps(b, sid)
    return clean_p_list(ps), desc


def detect_charset(content_type: str, raw: bytes) -> str:
    m = re.search(r"charset=([\w\-]+)", content_type or "", re.I)
    if m:
        cs = m.group(1).strip("'\"").lower()
        return "gb18030" if cs in ("gb2312", "gbk") else cs
    head = raw[:8192].decode("ascii", errors="ignore")
    m2 = re.search(r"charset\s*=\s*[\"']?([\w\-]+)", head, re.I)
    if m2:
        cs = m2.group(1).lower()
        return "gb18030" if cs in ("gb2312", "gbk") else cs
    return "utf-8"


def fetch_url(url: str, allow_insecure_ssl: bool = False):
    ctx = ssl._create_unverified_context() if allow_insecure_ssl else None
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9",
            "Connection": "close",
        },
    )
    with urllib.request.urlopen(req, timeout=35, context=ctx) as resp:
        return resp.status, resp.geturl(), resp.headers.get("Content-Type", ""), resp.read()


def main():
    script = json.loads((EP_DIR / "script.json").read_text(encoding="utf-8"))
    sources = script["sources"]
    only = set(sys.argv[1:])
    manifest = {"schema": "koubo.source-manifest/1", "sources": {}}
    m_path = SNAP_DIR / "manifest.json"
    old_sources = {}
    if m_path.exists():
        old_sources = json.loads(m_path.read_text(encoding="utf-8")).get("sources", {})

    for s in sources:
        sid = s["id"]
        if only and sid not in only:
            if sid in old_sources:
                manifest["sources"][sid] = old_sources[sid]
            continue

        rec = {
            "sourceId": sid,
            "label": s["label"],
            "url": s["url"],
            "finalUrl": s["url"],
            "asOf": s["asOf"],
            "note": s["note"],
            "fetchedAt": datetime.now(TZ8).isoformat(timespec="seconds"),
            "httpStatus": 0,
            "fetchMethod": "http-html",
            "extractor": "python-p-v1",
            "contentType": "",
            "language": "zh",
            "snapshotFile": None,
            "sha256": None,
            "charCount": 0,
            "rawSha256": None,
            "status": "failed",
            "failReason": None,
        }
        raw, status, final_url, ct = None, None, s["url"], ""
        ssl_note = None
        try:
            status, final_url, ct, raw = fetch_url(s["url"])
        except Exception as e1:
            err1 = f"{type(e1).__name__}: {e1}"
            if sid == "S8":
                http_url = s["url"].replace("https://", "http://", 1)
                try:
                    status, final_url, ct, raw = fetch_url(http_url)
                    ssl_note = "HTTPS 证书校验失败后改用 http:// 直连成功"
                except Exception as e2:
                    try:
                        status, final_url, ct, raw = fetch_url(s["url"], allow_insecure_ssl=True)
                        ssl_note = "HTTPS 证书链校验失败（S8 人民网公共页面），对该 URL 单次抓取使用 unverified SSL context"
                    except Exception as e3:
                        rec["failReason"] = f"FETCH_ERROR: {err1} | http: {e2} | unverified: {e3}"[:500]
            else:
                rec["failReason"] = f"FETCH_ERROR: {err1}"[:500]

        if raw is not None:
            rec["httpStatus"] = int(status)
            rec["finalUrl"] = final_url
            rec["contentType"] = ct
            raw_sha = hashlib.sha256(raw).hexdigest()
            rec["rawSha256"] = raw_sha
            raw_file = RAW_DIR / f"{sid}__{raw_sha[:16]}.html"
            if not raw_file.exists():
                raw_file.write_bytes(raw)

            cs = detect_charset(ct, raw)
            try:
                html_text = raw.decode(cs, errors="replace")
            except LookupError:
                html_text = raw.decode("utf-8", errors="replace")

            paras, cdesc = extract_paragraphs(html_text, sid)
            body = "\n".join(paras)
            norm = re.sub(r"\s+", " ", body).strip()
            kws = KEYWORDS.get(sid, [])
            kw_hit = [k for k in kws if k in body]
            if ssl_note:
                rec["fetchNote"] = ssl_note

            if status != 200:
                rec["failReason"] = f"HTTP_{status}"
            elif len(norm) < 200:
                rec["failReason"] = f"EXTRACT_TOO_SHORT ({len(norm)} chars)"
            elif kws and not kw_hit:
                rec["failReason"] = f"KEYWORD_MISS expected one of {kws}"

            if rec["failReason"]:
                print(f"{sid} FAILED extract: {rec['failReason']} (container={cdesc} raw={len(raw)} cs={cs})")
                print("  paras sample:", paras[:6])
            else:
                data = body.encode("utf-8")
                sha = hashlib.sha256(data).hexdigest()
                rel = f"data/source_texts/{sid}__{sha[:12]}.txt"
                out_path = SNAP_DIR / f"{sid}__{sha[:12]}.txt"
                if not out_path.exists():
                    out_path.write_bytes(data)
                rec["snapshotFile"] = rel
                rec["sha256"] = sha
                rec["charCount"] = len(body)
                rec["status"] = "ok"
                rec["failReason"] = None
                print(f"{sid} OK: sha12={sha[:12]} chars={len(body)} paras={len(paras)} cs={cs} container={cdesc}")
                if ssl_note:
                    print("  SSL_NOTE:", ssl_note)
                print("  HEAD 300:", body[:300].replace("\n", " | "))
                print("  TAIL 150:", body[-150:].replace("\n", " | "))

        manifest["sources"][sid] = rec

    order = [s["id"] for s in script["sources"]]
    manifest["sources"] = {k: manifest["sources"][k] for k in order if k in manifest["sources"]}
    m_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # Remove stale unreferenced draft .txt snapshots (never referenced by manifest or card_plan)
    referenced = {Path(v["snapshotFile"]).name for v in manifest["sources"].values() if v.get("snapshotFile")}
    cp_path = EP_DIR / "data" / "card_plan.json"
    if cp_path.exists():
        cp = json.loads(cp_path.read_text(encoding="utf-8"))
        for c in cp.get("cards", []):
            sr = c.get("sourceRef")
            if sr and sr.get("snapshotFile"):
                referenced.add(Path(sr["snapshotFile"]).name)
    for f in SNAP_DIR.glob("S*__*.txt"):
        if f.name not in referenced:
            f.unlink()
            print("Removed unreferenced stale snapshot:", f.name)
    print("Wrote", m_path)


if __name__ == "__main__":
    main()
