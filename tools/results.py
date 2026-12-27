"""Recompute the final V15 table from CSV rows, independent of the numerical stack."""
from collections import defaultdict
from statistics import mean, median
import json
from pathlib import Path
from check import ROOT, rows, near, require

SIZES = (128,192,224,256,384,512,768,1024,2048)
LABELS = {
    "mini3":["V15 紧凑三反馈","V15 compact ×3"],
    "mini2":["V15 紧凑双反馈","V15 compact ×2"],
    "h3":["V15 宽版","V15 wide"],
    "compact":["V14 紧凑版","V14 compact"],
    "clean7":["V14 无校正","V14 no correction"],
    "share":["V13 宽版","V13 wide"],
    "shareS":["V13 标准版","V13 standard"],
    "moments":["全特征增量岭回归","Full incremental ridge"],
    "rlsFull":["全特征 RLS","Full RLS"],
    "rls7":["V14 线路 RLS","RLS on V14 wiring"]
}


def load():
    seeds = defaultdict(dict)
    for tag in ("check","fresh","ordered"):
        for i in (0,25,50,75):
            for r in rows(f"{tag}15_{i}"):
                key=(tag=="ordered",r["k"],int(r["n"]))
                require(r["seed"] not in seeds[key],"duplicate seed "+str(key))
                seeds[key][r["seed"]]=float(r["ba"])
    source=seeds[False,"mini3",768]
    require(len(source)==100,"expected 100 supplementary seeds")
    time=defaultdict(lambda:defaultdict(list))
    for r in rows("compare15_ms"):
        time[r["k"],int(r["n"]),r["mode"]][r["seed"]].append(float(r["ms"]))
    bills=defaultdict(list)
    for r in rows("cpu15"):
        bills[r["k"],int(r["n"])].append(r)
    def check_sample(group, row, field, hits):
        require(group.keys()==source.keys(),"mismatched training resamples")
        near(mean(group.values()), row[field], field)
        near(sum(x>=.84 for x in group.values()), row[hits], hits)
    for r in rows("ordered15"):
        check_sample(seeds[True,r["k"],768],r,"grouped","passed")
        check_sample(seeds[False,r["k"],768],r,"mix","mixedHits")
    curves=defaultdict(dict)
    for r in rows("rates15"):
        k,n=r["k"],int(r["n"])
        check_sample(seeds[False,k,n],r,"ba","hits")
        curves[k][n]=[float(r["ba"])*100,int(r["hits"])]
    require(set(curves)==set(LABELS),"missing methods")
    records=[]
    for r in rows("final15"):
        k,n=r["k"],int(r["n"])
        check_sample(seeds[False,k,n],r,"ba","hits")
        m=bills[k,n]
        train={e["seed"] for e in m}
        require(len(m)==len(train)==20 and train.isdisjoint(source), "cost seed mismatch")
        for mode in ("stream","once"):
            ts=time[k,n,mode]
            require(ts.keys()==train and all(len(t)==9 for t in ts.values()), "timing grid")
            near(median(median(t) for t in ts.values()),r[mode],mode)
        for f in ("0.78125","1","10","100","1000"):
            near(mean(float(e[f]) for e in m),r[f],"power at "+f)
        if k not in LABELS:
            continue
        require(set(curves[k])==set(SIZES),"missing prefix")
        first=next(s for s in SIZES if curves[k][s][1]>=80)
        require((r["target"]=="True")== (n==first), "first passing budget")
        records.append(dict(k=k,n=n,target=(n==first),pubs=int(r["pubs"]),hits=int(r["hits"]),
                            ba=100*float(r["ba"]),ms=float(r["stream"]),once=float(r["once"]),
                            active=float(r["avg"]),power={f:float(r[f]) for f in ("0.78125","1","10","100","1000")}))
    for k in LABELS:
        m=[r for r in records if r["k"]==k]
        require(sum(r["target"] for r in m)==1 and sum(r["n"]==768 for r in m)==1,k)
    return dict(labels=LABELS,records=records,curves=curves,sizes=SIZES)


def chart(data, lang):
    """Draw the actual trade-off using zero-based cost bars and numeric BA labels."""
    title,sub,head,footer=(
        ("每次只算需要的交汇","768 个训练窗口   /   7 次模型发布   /   UCI HAR",
         ["模型","平衡准确率","活跃交汇 / 窗","累计训练 · ms","估算推理 · µW"],
         "准确率取 100 个训练种子均值。耗时与电路估算取另 20 个种子，推理按每秒 10 窗。")
        if not lang else
        ("How much work stays active?","768 TRAINING WINDOWS   /   7 SNAPSHOTS   /   UCI HAR",
         ["Method","Balanced acc.","Active contacts","CPU fit · ms","Est. power · µW"],
         "Accuracy uses 100 training seeds. Timing and circuit estimates use 20 other seeds. Inference at 10 windows/s."))
    out=['<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="390" viewBox="0 0 1080 390" role="img">',
         f'<title>{title}</title><rect width="1080" height="390" rx="14" fill="#f4f6f2"/>',
         '<g font-family="Segoe UI,Microsoft YaHei,Arial,sans-serif" fill="#142d37">']
    def label(x,y,s,size=18,weight=500,color="#142d37"):
        out.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{weight}">{s}</text>')
    label(34,49,title,29,700)
    label(555,47,sub,15,600,"#46606b")
    for x,s in zip([34,270,450,663,866],head):
        label(x,97,s,16,600,"#50676f")
    sample={r["k"]:r for r in data["records"] if r["n"]==768}
    for i,k in enumerate(["mini3","compact","rls7","moments"]):
        r=sample[k]
        y=145+54*i
        color=("#00796f","#55758b","#55758b","#ba4822")[i]
        out.append(f'<path stroke="#d4dedb" d="M34 {y-30}H1040"/>')
        label(34,y,LABELS[k][lang],18,700,color)
        label(270,y,'%.2f%%'%r["ba"],20,700)
        for x,v,maxv,d in [(450,r["active"],140,2),(663,r["ms"],5,2),(866,r["power"]["10"],14,3)]:
            out.append(f'<rect x="{x}" y="{y-12}" width="90" height="10" rx="3" fill="#dfe7e5"/>')
            out.append(f'<rect x="{x}" y="{y-12}" width="{90*v/maxv:.2f}" height="10" rx="3" fill="{color}"/>')
            label(x+101,y,format(v,f'.{d}f'),18,600)
    label(34,359,footer,16,500,"#435f66")
    return "\n".join(out+["</g></svg>",""])


def build():
    data=load()
    yield "assets/results.js","window.cubeData="+json.dumps(data,ensure_ascii=False,separators=(",",":"))+";\n"
    for lang in [0,1]:
        yield "assets/results."+("en" if lang else "zh")+".svg",chart(data,lang)


if __name__=="__main__":
    for name, content in build():
        (ROOT/name).write_bytes(content.encode())
        print(name)

