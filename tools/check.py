"""Recalculate the headline comparisons using Python 3.9+ and no dependencies."""
import argparse
import csv
import hashlib
import math
import re
from collections import defaultdict
from pathlib import Path
from statistics import mean, median
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
VERSIONS = ROOT / "versions"
METHODS = ("mini3", "mini2", "pruned", "h3", "compact", "rls7", "moments", "rlsFull")


def rows(name, version=15):
    with (VERSIONS / f"v{version}" / "results" / (name + ".csv")).open(encoding="utf-8-sig", newline="") as src:
        return list(csv.DictReader(src))


def require(condition, context):
    if not condition:
        raise ValueError(context)


def near(x, y, label):
    require(math.isclose(float(x), float(y), rel_tol=1e-9, abs_tol=1e-10), f"{label}: {x} vs {y}")


def history():
    circuits = [r for r in rows("identical", 7) if r["stages"] == "1"]
    require(len(circuits) == 95 and sum(int(r["outputs"]) for r in circuits) == 97280, "V7 population")
    changes = [100 * (1 - sum(float(r[m+"_v6"]) for r in circuits) /
                      sum(float(r[m+"_v5"]) for r in circuits)) for m in ("area","power","latency")]
    require([round(x, 1) for x in changes] == [26.7, 17.9, 2.5], "V7 cost reduction")
    s = {r["k"]:r for r in rows("summary13",13) if r["n"]=="768"}
    near(s["share"]["ba"], s["wide"]["ba"], "V13 wide")
    reduction = 100 * (1-float(s["share"]["power"])/float(s["wide"]["power"]))
    require(round(reduction,1)==32.2, "V13 leakage trade-off")
    t = {r["k"]:r for r in rows("summary14",14) if r["batch"]=="main" and r["n"]=="768"}
    require(all(int(t[k]["pubs"])==7 for k in ("compact","share")), "V14 schedule")
    ratio = 100 * (1-float(t["compact"]["stream"])/float(t["share"]["stream"]))
    require(round(ratio,1)==88.2, "V14 timing")
    print("V7: 95 matched circuits | V13: %.1f%% less modeled power | V14: %.1f%% less training time" % (reduction,ratio))


def panel():
    """Read accuracies from final 60, timings and modeled inference from original 20."""
    split = {k: rows("limits15_"+k) for k in "ABCD"}
    seen = set()
    for tag, count in zip("ABCD", (20,50,50,60)):
        seeds = {r["seed"] for r in split[tag]}
        require(len(seeds)==count and seeds.isdisjoint(seen), "training seeds "+tag)
        seen.update(seeds)
    final = defaultdict(list)
    for r in split["D"]:
        if r["n"] == "768":
            final[r["k"]].append(r)
    times = defaultdict(lambda:defaultdict(list))
    for r in rows("limits15_ms"):
        require(r["n"]=="768", "timing prefix")
        times[r["k"],r["mode"]][r["seed"]].append(float(r["ms"]))
    power = defaultdict(dict)
    for tag in ("limits15_power","bill15_0","bill15_5","bill15_10","bill15_15"):
        for r in rows(tag):
            if r.get("n","768")!="768":
                continue
            actual = float(r["power"])
            near(actual, float(r["leak"])+float(r["energy"])*10/1000, "10 Hz power identity")
            require(r["seed"] not in power[r["k"]], "duplicate power row")
            power[r["k"]][r["seed"]]=actual
    modest = {r["k"]: r for r in rows("limits15")}
    primary = {r["k"]: r for r in rows("summary15") if r["n"]=="768"}
    train = {r["seed"] for r in split["A"]}
    held = {r["seed"] for r in split["D"]}
    scores = {}
    for k in METHODS:
        raw, tab = final[k], modest[k]
        require(len(raw)==60 and {r["seed"] for r in raw}==held, k+" pairs")
        if k in ("mini3","mini2","pruned","h3"):
            require(all(int(r[f])==0 for r in raw for f in ("solve","smallSolves","rank1")), k+" solvers")
        ba = [float(r["ba"]) for r in raw]
        hits = sum(x>=.84 for x in ba)
        near(mean(ba), tab["final"], k+" BA")
        near(hits, tab["finalHits"], k+" hits")
        def duration(mode):
            per = times[k,mode]
            require(set(per)==train and all(len(t)==9 for t in per.values()), k+" timing coverage")
            val = median(median(v) for v in per.values())
            near(val, tab[mode], k+" time")
            return val
        require(set(power[k])==train, k+" power coverage")
        uw = mean(power[k].values())
        near(uw, tab["power"] or primary[k]["power"], k+" modeled power")
        scores[k] = dict(ba=mean(ba)*100, hits=hits, active=mean(float(r["avg"]) for r in raw),
                         ms=duration("stream"), once=duration("once"), uw=uw,
                         distribution=sorted(100*x for x in ba))
    return scores


def thresholds():
    extra = defaultdict(list)
    for tag in (0,25,50,75):
        for r in rows("fresh15_"+str(tag)):
            extra[r["k"],int(r["n"])].append((r["seed"],float(r["ba"])))
    schedule = [128,192,224,256,384,512,768,1024,2048]
    require(len(extra)==11*len(schedule),"V15 grid")
    seeds = {s for s,_ in extra["h3",768]}
    require(len(seeds)==100,"supplementary seed count")
    for key, data in extra.items():
        require(len(data)==100 and {s for s,_ in data}==seeds, key)
    for r in rows("targets15"):
        if r["test"]!="fresh":
            continue
        k=r["k"]
        n=next(n for n in schedule if sum(x>=.84 for _,x in extra[k,n])>=80)
        require(n==int(r["n"]), k+" first passing size")
        near(mean(x for _,x in extra[k,n]), r["fresh"], k+" fresh BA")
    print("V15: 9,900 supplementary records, 11 methods and 9 training sizes checked")


def links():
    for f in [*ROOT.glob("*.md"),*(ROOT/"docs").glob("*.md")]:
        for u in re.findall(r"\]\(([^)\n]+)\)",f.read_text(encoding="utf-8")):
            if u.startswith(("https://","http://","mailto:","#")):
                continue
            dest=f.parent/unquote(u.split("#")[0].split("?")[0])
            require(dest.exists(), f"{f.name}: missing {u}")
    for v in range(2,16):
        p = VERSIONS / f"v{v}"
        require((p/"README.md").is_file() and len(list(p.glob(f"*_v{v}.html")))==1, p)
    print("Documentation links and offline labs checked")


def integrity():
    entries=(ROOT/"SHA256SUMS.txt").read_text(encoding="utf-8").splitlines()
    for line in entries:
        expected, name=line.split("  ",1)
        path=(ROOT/name).resolve()
        require(ROOT in path.parents and path.is_file(), name)
        require(hashlib.sha256(path.read_bytes()).hexdigest()==expected, name)
    print(f"{len(entries)} archived files match SHA256SUMS.txt")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hashes",action="store_true",help="Verify the archive byte for byte.")
    if parser.parse_args().hashes:
        integrity()
    history()
    thresholds()
    from results import load, build
    data=load()
    for name,content in build():
        require((ROOT/name).read_bytes()==content.encode(), "Stale display: "+name)
    print("V15 final | 100 draws for accuracy, 20 for costs | 768 windows")
    print("method       BA %   >=84%   active   fit ms   model uW")
    for r in data["records"]:
        if r["n"]==768:
            print(f"{r['k']:11} {r['ba']:5.2f} {r['hits']:3d}/100 {r['active']:7.2f} {r['ms']:8.4f} {r['power']['10']:9.3f}")
    print("V15 / separate 60-draw check and earlier timing batch (limits15)")
    print("method      |  BA % | >=84% | contacts | 7 updates ms | final only ms | model uW")
    for key, d in panel().items():
        print(f"{key:11} | {d['ba']:5.2f} | {d['hits']:2d}/60 | {d['active']:8.2f} |"
              f" {d['ms']:12.3f} | {d['once']:13.3f} | {d['uw']:8.3f}")
    links()

