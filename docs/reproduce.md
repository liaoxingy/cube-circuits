# 复现指南 · V2–V15

中文 · [English](reproduce.en.md)

**只看演示**可以直接打开各版本目录中以“立方体”开头的成品 HTML。页面保留中文原貌，数据已内嵌。`layout.html`、`page.html` 和 `report*.html` 是构建模板。

**核对数值**可以从下面的 20 个种子开始。**重做实验**则先复制整份仓库到新目录。部分检查和构建命令会改写 `results/` 内的汇总表，完整重训还会覆盖逐次记录与计时。保留原始副本用于对照。

## 先检查最终对照

在全新仓库根目录运行。第一行仅用 Python 3.9 以上标准库，第二行仅用 Node.js。根目录校验表覆盖 `versions/` 中的文件。[来源清单](source-packages.csv) 记录解压前的原始 ZIP 标识。各包原有校验表统一到仓库根目录，V11 附带的重复 V10 压缩包已去重。V8–V10 的打包脚本已调整，重新构建时会跳过已有成品页与校验清单。

```sh
python tools/check.py --hashes
node tests/lab.js
```

第一张表使用最终对照的 100 个训练种子，第二张表复核另 60 个训练种子及较早的一批计时。不同批次的时间应分开比较。执行 `python tools/results.py` 可以从表格重建两张首页图表与离线对照页数据。

## V15 · 重放紧凑版

请先复制一份仓库，环境和编译器见下文。安装依赖后的前三条命令用于核对档案及重建 HTML。最后两条会编译 C 代码，对照直接解与递推更新，并禁用求解器入口来重放局部学习。基线中的求解器仍保留。

```sh
cd versions/v15
python -m pip install -r requirements.txt
python verify15.py
python guard15.py
python build15.py release --zip
python verify15.py --runtime
python guard15.py --runtime
```

[final15.csv](../versions/v15/results/final15.csv) 的 `ba`、`hits` 来自 100 次训练抽样，`old`、`oldHits` 来自最早的 20 次。`stream`、`once` 为持续发布和仅最终发布的训练毫秒数，数字列名对应各推理频率的估算微瓦数。十种主方法的 `target=True` 表示首次达标档，四组消融固定为 768 窗。[delta15.csv](../versions/v15/results/delta15.csv) 中 `same=1` 固定训练量，`same=0` 比首次达标档。精度变化为百分点，其他变化为相对百分比。

<details><summary>用 PowerShell 重新生成预设模型和成本表</summary>

在 `versions/v15` 下逐步运行，计时批次应单独运行。前期选型与预设重跑分开，试选流程见[该版说明](../versions/v15/README.md)。

```powershell
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
$env:MKL_NUM_THREADS = "1"
python fused14.py
foreach ($tag in @('0','5','10','15','alt','last','confirm','compare','hold','blocked','order')) { python run15.py $tag }
foreach ($start in 0,25,50,75) { python more15.py $start }
python bench15.py time
foreach ($start in 0,5,10,15) { python bill15.py $start }
python tables15.py
foreach ($tag in @('A','B','C','D','time','power','summary')) { python limit15.py $tag }
python finish15.py ordered
foreach ($start in 0,25,50,75) { python finish15.py $start }
python finish15.py time
python finish15.py bill
foreach ($start in 0,25,50,75) { python order15.py $start }
python order15.py
python report15.py
python guard15.py
python build15.py release --zip
```

</details>

## 用 Python 标准库复核 V14

在仓库根目录的 Python 解释器中运行。以下代码从[逐种子明细](../versions/v14/results/detail14.csv)筛选主批次、768 个窗口的两种方法，输出平均平衡准确率、达到 84% 的种子数、截至第七次发布的累计拟合时间中位数。

```python
import csv
from statistics import mean, median

with open("versions/v14/results/detail14.csv", encoding="utf-8-sig", newline="") as f:
    rows = list(csv.DictReader(f))

for key in ("compact", "share"):
    runs = [r for r in rows
            if r["batch"] == "main" and r["k"] == key and r["n"] == "768"]
    assert len({r["seed"] for r in runs}) == len(runs) == 20
    ba = [float(r["ba"]) for r in runs]
    fit = median(float(r["stream"]) for r in runs)
    print(key, f"{mean(ba):.2%}", sum(x >= .84 for x in ba), f"{fit:.2f} ms")
```

```text
compact 84.51% 17 3.29 ms
share 85.03% 18 27.85 ms
```

`compact` 为 V14 紧凑版，`share` 为同一实验中重新计时的 V13 宽版。不要混入 `second` 批次或把单次发布的 `cold` 与累计时间 `stream` 相比。两组都达到 16/20 门槛，平均精度相差约 0.52 个百分点。

## 复现实验环境

原始记录来自 Windows x64、Intel Core i7-12650H、Node.js 24.21.0 和 Python 3.9.9。V2–V7 使用 Node.js 内置模块，V3 的独立审计另用 NumPy。V8–V15 共用同一组[固定依赖版本](../versions/v8/requirements.txt)。在仓库根目录的 PowerShell 窗口准备独立环境。若没有 `py` 启动器，第一行用已安装的 Python 3.9 解释器代替 `py -3.9`。

```powershell
py -3.9 -m venv .venv
$env:Path = "$(Resolve-Path .venv/Scripts);$env:Path"
$env:PYTHONUTF8 = "1"
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
$env:MKL_NUM_THREADS = "1"
python -m pip install -r versions/v8/requirements.txt
python -m pip check
python --version
node --version
```

以上环境变量仅在当前终端生效。保持断言开启。切勿用 `python -O` 跳过核验。依赖装好后，随附数据足以离线复跑。复核 V14 存档并生成中文 HTML 和带校验清单的 ZIP 无需 C 编译器。

```powershell
Push-Location versions/v14
python verify14.py
python build14.py release --zip
Pop-Location
```

V13 的原生计时和 V14、V15 的 C 训练路径需要编译器。参考环境为 Visual Studio 2022 Build Tools x64、MSVC 14.44。优先在 x64 开发者终端运行，脚本会按需编译。非 Windows 代码有 GCC 分支，本文没有验证跨平台计时。V14 会复用 `tmp/` 的动态库，改动 C 源码后请在没有旧编译产物的副本中复跑。

## V2–V7 · 路线、拟合与电路

以下各表的第一列链接到对应的运行目录。**一次只选一版，在该版本目录中依次执行命令**。只复核时，直接运行数值检查，再执行表后的两行。要重做数据时，先执行最后一列，再重复检查和构建。

| 版本 | 数值检查 | 重新生成数据，按行顺序执行 |
| --- | --- | --- |
| [V2](../versions/v2/) | `node test.js` | `node experiments.js`<br>`node timing.js` |
| [V3](../versions/v3/) | `node test.js`<br>`node predict.js 0.42 -0.30`<br>`python audit.py` （可选） | `node bench.js` |
| [V4](../versions/v4/) | `node test.js` | `node bench.js results`<br>`node isolate.js results` |
| [V5](../versions/v5/) | `node test.js`<br>`node test5.js` | `node benchmark.js results`<br>`node spatial.js results` |
| [V6](../versions/v6/) | `node test.js` | `node measure.js results 32`<br>`node summarize.js results` |
| [V7](../versions/v7/) | `node verify.js` | 见下方电路复算流程 |

```sh
node build.js rebuilt.html
node test-ui.js rebuilt.html
```

`rebuilt.html` 是新页面。UI 测试在模拟 DOM 中执行打包脚本，检查交互和计算逻辑。实际浏览器的字体、布局和图形仍需另看。

- V3 的冻结预测约为 `1.35587396`。审计用 1,024 个留出点核对独立最小二乘求解。V5 的 `test.js` 复核保留的 V4 部分，`test5.js` 检查新增混频与线路。如果要同时重做 V5 保留的 V4 表格，先在 V5 目录执行 V4 行的两个数据命令。
- V6 的页面需要 6 个任务各 32 轮。单独输出到 `reproduced` 时，后续使用 `node summarize.js reproduced`、`node test.js reproduced` 和 `node build.js rebuilt.html reproduced`。V2–V5 的页面默认从本版 `results/` 读表。

### V7 的门级复算

[V7 的 base 目录](../versions/v7/base/)已有一套 V6 候选和权重。需要重新训练时，先在 `base/` 执行 `node measure.js results 32`，再回到 `versions/v7/`。以下两次 `measure.js` 分别计算原配置和加入一级寄存器的配置。内存不足时可把两个 `5` 都改为 `1`。

```sh
node fixed.js
node measure.js 5
node measure.js 5 --stage
node report.js
node netlists.js
node verify.js
node build.js rebuilt.html
node test-ui.js rebuilt.html
```

`verify.js` 可直接核验 15 份网表和 480 个向量。另装 Icarus Verilog 后，也可进入 [examples](../versions/v7/examples/) 下包含 `infer.v` 和 `tb.v` 的任一子目录做功能仿真。

```sh
iverilog -g2012 -s tb -o sim ../cells.v infer.v tb.v
vvp sim
```

## V8–V14 · 复核并打包

进入第一列目录，先运行第二列，再运行第三列。页面和 ZIP 位于该版本的 `release/`。去掉 `--zip` 可以只构建页面。ZIP 中的 `SHA256SUMS.txt` 用于核对包内文件，各次生成 ZIP 时的时间戳可能不同。

| 版本 | 记录与数值核验 | 离线报告、脚本交互与打包 |
| --- | --- | --- |
| [V8](../versions/v8/) | `python verify.py` | `python build.py release --zip`<br>`node check-ui.js release` |
| [V9](../versions/v9/) | `python verify.py` | `python build.py release --zip` |
| [V10](../versions/v10/) | `python verify.py` | `python build.py release --zip` |
| [V11](../versions/v11/) | `python verify11.py` | `python build11.py release --zip` |
| [V12](../versions/v12/) | `python verify12.py` | `python build12.py release --zip` |
| [V13](../versions/v13/) | `python verify13.py` | `python build13.py release --zip` |
| [V14](../versions/v14/) | `python verify14.py` | `python build14.py release --zip` |

各版检查的覆盖范围不同。

- V8 重训 33 个配置，复核 1,260 条样本门槛记录。V9 重训 38 个案例，构建时将 720 组页面预测与 Python 对照。
- V10 核对生长轨迹、定点计算和 17 组电路重放。V11 检查 480 条轨迹、240 次基线优化前后的一致性和 13 组电路重放。
- V12 将按需计算与先算再屏蔽的结果对照，复核 16 组原始和 7 组校准配置的门级估算。V13 检查休眠计数、按位打包后的权重恢复、窗口顺序与功耗情景。
- V14 默认从已有记录复算。`python verify14.py --runtime` 编译并抽查第一个训练种子，核对 768 窗口的定点预测及九组门级结果。`python verify14.py --runtime --full` 将检查扩展到 20 个种子、九档规模和 23 种配置，共 4,140 组。完整模式仍沿用已有的计时表。

## 从 UCI 原始档案重做输入矩阵

可以跳过此步骤。V8 已附九份处理矩阵，V9 复用三份 100 维矩阵，V10–V15 只需 `har100.npz`。若需复查预处理，在 `versions/v8/downloads/` 放入以下三个原始 ZIP，保留压缩格式和文件名。

| 来源 | 文件名 | 划分和处理 |
| --- | --- | --- |
| [UCI HAR](https://doi.org/10.24432/C54S4K) | `human+activity+recognition+using+smartphones.zip` | 官方按人划分，五路时域信号等距取样 |
| [Gas Sensor Array Drift](https://doi.org/10.24432/C5RP6W) | `gas+sensor+array+drift+dataset.zip` | 批次 1–7 训练、8–10 测试，从 128 列等距选取 |
| [Semeion Handwritten Digit](https://doi.org/10.24432/C5SC8V) | `semeion+handwritten+digit.zip` | 16×16 图像分块求均值，种子 892 分层留出 25% |

在 `versions/v8/` 运行以下命令。[预处理脚本](../versions/v8/prepare.py)会先检查各原始包的 SHA-256。若不一致，检查是否重命名、重新压缩或下载了另一个数据版本。数据归属和 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 标注见 [V8 说明](../versions/v8/README.md)。

```sh
python prepare.py downloads
```

每个 `data/*.npz` 含 `X`、`y`、`train`、`test`、`shape`、`group`。逐数组比较内容，再将重建的 `har100.npz` 复制到工作副本中 V9–V15 各版的 `data/`，另将 `gas100.npz` 和 `digit100.npz` 复制到 V9 的 `data/`。各版本独立读取本地矩阵。V13–V15 的 `previous/` 保存上版对照，复核时保留这些文件。

## 完整重训与重新计时

下列命令从已有版本目录开始，保留原来的 `results/` 文件夹。按顺序执行所选版本的整段命令。V12–V14 的 `0 5` 到 `15 20` 表示四段左闭右开的种子索引，缺段会使汇总不完整。相同目录内避免并发重跑，以免共用中间文件或干扰计时。

<details>
<summary>V8 · 时域消融与算子估算</summary>

每个 `energy.py` 后紧接对应的 Node.js 重放。`source/reference.json` 保存旧频率候选，合成题重做仍引用这一组模型。

```sh
node source/synthetic.js
python ablate.py
python study.py
python temporal.py
python subjects.py
python subjects.py eco
python energy.py
node hardware/evaluate.js
python energy.py 75
node hardware/evaluate.js 75
python energy.py 80
node hardware/evaluate.js 80
python build.py release --zip
python verify.py
node check-ui.js release
```

</details>

<details>
<summary>V9 · 加权、分层选线与早退</summary>

`fresh` 是另一组种子的复核，`cv` 按训练池内受试者分折。

```sh
python weights.py
python weights.py fresh
python real.py
python slices.py
python slices.py cv
python controls.py
python cascade.py
python cascade.py cv
python verify.py
python build.py release --zip
```

</details>

<details>
<summary>V10 · 自主生长、几何布局与追加抽样</summary>

三个 `measure.py` 调用共用一个暂存文件，分别处理主实验、布局和附加对照。

```sh
python study10.py
python study10.py cv
python measure.py
python study10.py spatial
python study10.py spatial cv
python measure.py spatial
python study10.py more
python study10.py more cv
python measure.py more
python confirm.py
python confirm.py more
python timing.py
python summary10.py
python verify.py
python build.py release --zip
```

</details>

<details>
<summary>V11 · 节点成本、配对计时与近似精度匹配</summary>

`fine11.py` 单独重测近似精度匹配。不要把这批时间与主实验拼接。

```sh
python pilot11.py
python bench11.py power audit holdout
python replay11.py
python bench11.py time time1 time2
python summary11.py
python fine11.py
python verify11.py
python build11.py release --zip
```

</details>

<details>
<summary>V12 · 动态唤醒与读出校准</summary>

先生成原参数记录，再运行 `tune12.py` 和 `adjust12.py`。构建时重算配对区间。

```sh
python pilot12.py
python run12.py cv
python run12.py 0 5
python run12.py 5 10
python run12.py 10 15
python run12.py 15 20
python time12.py
python summary12.py
python tune12.py
python adjust12.py 0 5
python adjust12.py 5 10
python adjust12.py 10 15
python adjust12.py 15 20
python adjust12.py time
python matched12.py
python verify12.py
python build12.py release --zip
```

</details>

<details>
<summary>V13 · 分级休眠、编译内核与情景复算</summary>

`native13.py --time` 需要编译器。`periodic13.py` 另算输入周期已知时的对照。

```sh
python pilot13.py
python run13.py cv
python run13.py 0 5
python run13.py 5 10
python run13.py 10 15
python run13.py 15 20
python timing13.py matched grid
python native13.py --time
python summary13.py
python scenarios13.py
python periodic13.py
python verify13.py
python build13.py release --zip
```

</details>

<details>
<summary>V14 · 局部更新、顺序压力、消融和递推对照</summary>

此流程需要 C 编译器。`cadence14.py` 与 `recursive14.py` 对比不同发布频率。

```sh
python fused14.py
python pilot14.py
python pilot14b.py
python pilot14c.py
python run14.py 0 5
python run14.py 5 10
python run14.py 10 15
python run14.py 15 20
python stress14.py cv
python stress14.py
python timing14.py stream 7
python timing14.py cold 7
python timing14.py plain 3
python extras14.py 0 5
python extras14.py 5 10
python extras14.py 10 15
python extras14.py 15 20
python extras14.py stress
python extra_time14.py
python cadence14.py
python recursive14.py
python analysis14.py
python verify14.py --runtime --full
python build14.py release --zip
```

</details>

## 如何判断复现是否成功

1. 先检查命令退出状态与断言，再按方法、样本数、种子、折号或批次匹配逐次记录。检查原始准确率与操作数后，再比较汇总表。跨平台浮点和数学库差异可能改变阈值附近的分支。保留失败时的版本、配置与首条差异。
2. HAR 的相邻窗口有重叠。不同种子重复使用同一组测试受试者。首次达标只对应试过的离散档位。按人分组的验证应与官方测试分开报告。
3. 计时受机器、负载和编译器影响。用同一批次的对照重测。推理功耗来自建模，V12 开始细算开关成本，V13–V14 加入深睡与恢复假设。跨版本优先使用同版报告中重新计量的基线。没有训练耗电或整机续航实测。
