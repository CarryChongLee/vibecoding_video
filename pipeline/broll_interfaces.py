# 【broll_interfaces.py】B-roll 界面清单：4 个已跑通、已视觉核准的东财 wap 界面。
"""每个界面都满足：手机模式字大清楚 + 无具体个股名（合规）+ 已视觉核准。
   供 daily.py 的 broll 阶段按稿子论点选图。
"""
INTERFACES = [
    {
        "id": "breadth",
        "name": "涨跌家数与指数",
        "url": "https://wap.eastmoney.com/quote/index.html",
        "scroll": 0,
        "click": None,
        "content": "上证/深证/创业板指数大字、涨X家跌X家红绿条、行业板块TOP3、概念板块TOP3",
        "compliance": "取景到'沪深京市场'标题为止；下方涨幅榜有个股名，不用",
        "稿中触发词": ["涨", "跌", "家数", "上涨", "下跌", "红", "绿", "指数", "上证", "活跃"],
        "file": "breadth.png",
    },
    {
        "id": "industry_rank",
        "name": "行业板块涨幅榜",
        "url": "https://wap.eastmoney.com/quote/bankuailist.html?mt=hushengushi_hangyebankuai&type=level2",
        "scroll": 0,
        "click": None,
        "content": "行业板块按涨幅排序：消费电子/通信设备/贵金属…板块名+代码+涨幅+3日涨幅",
        "compliance": "只有板块名，无个股名，整屏可用",
        "稿中触发词": ["行业", "板块", "消费", "科技", "分化", "抱团"],
        "file": "industry_rank.png",
    },
    {
        "id": "concept_rank",
        "name": "概念板块涨幅榜",
        "url": "https://wap.eastmoney.com/quote/bankuailist.html?mt=hushengushi_gainianbankuai",
        "scroll": 0,
        "click": None,
        "content": "概念板块按涨幅排序：智能音箱/IPv6/VPN…板块名+代码+涨幅+3日涨幅",
        "compliance": "只有板块名，无个股名，整屏可用",
        "稿中触发词": ["概念", "题材", "热点", "连板", "主线"],
        "file": "concept_rank.png",
    },
    {
        "id": "flow_rank",
        "name": "行业资金净流入榜",
        "url": "https://wap.eastmoney.com/quote/bankuailist.html?mt=hushengushi_hangyebankuai&type=level2",
        "scroll": 0,
        "click": "主力净流入",
        "content": "行业板块按主力净流入排序：通信设备35.57亿/元件25.65亿…板块名+净流入金额",
        "compliance": "只有板块名和金额，无个股名，整屏可用",
        "稿中触发词": ["资金", "净流入", "净流出", "主力", "流入", "流出", "抱团"],
        "file": "flow_rank.png",
    },
]

# 已跑通但不可用（记录原因，避免返工）
REJECTED = [
    {"name": "首页下半涨幅榜", "reason": "全是具体个股名，违反不露标的"},
    {"name": "板块页(hsbk.html)", "reason": "板块名下方带领涨股个股名，需裁切；有更干净的 bankuailist 替代"},
    {"name": "bkzs.html / hszt.html", "reason": "页面空白，URL 无效"},
    {"name": "data/ 子页", "reason": "wap 无此页，空白"},
]

if __name__ == "__main__":
    import json
    print(json.dumps({"可用": INTERFACES, "不可用": REJECTED}, ensure_ascii=False, indent=1))
