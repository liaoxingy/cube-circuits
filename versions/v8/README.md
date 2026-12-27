# 立方体学习实验 V8

直接打开 `立方体学习实验室_v8.html`。网页内置所有曲线和汇总，可离线使用。分析及重新训练需要 Python，硬件估算和旧版二维样本生成还需要 Node.js。本目录内不含可执行程序、第三方 Python 包或模型二进制文件。

## 本版回答的问题

- 去掉傅里叶特征后，原来两孔的一次交汇产生 xy，再让乘积与任一输入相遇可产生 x²y、xy²。在同一批合成题上检验这个低阶函数空间。
- 将高维输入铺到规则网格，保留自乘、相邻孔相乘、底部线性汇总。100 维手机输入的相邻边共 175 条。每个局部接触仅作一次乘法。多类汇总还需要额外的线性读出。本版直接计算这些特征，未生成 100 维三维布线网表，未对路由拥塞、同一支线容量、物理线长或反馈回路作新验证。
- 专用时域版本将操作改成沿通道汇总、相邻差分和分段线性函数。输入仍为同一组时间点，不进行频谱变换。新规则固定，拟合训练集分位点和读出层。效果须与相同统计量的普通分类器对照。
- 训练快与部署省电分开评估。训练成本以本机单次拟合时间计，推理端使用独立算子的门级活动估算。

## 快速复核

建议使用 Python 3.9.9、Node.js 24.21.0。本次记录来自 Windows x64 与 Intel Core i7-12650H。在隔离环境安装 requirements.txt 中的版本。执行命令时将当前目录设为本文件所在目录。不同版本、数学库或硬件会影响复现，尤其是毫秒计时。

```sh
python -m pip install -r requirements.txt
python verify.py
python build.py release
node check-ui.js release
```

verify.py 对九套矩阵进行拆分检查，在 128 个训练样本和首个种子上重新训练 33 次，同时从逐次记录重新计算全部 1,260 个门槛。build.py 重新汇总曲线，检查浮点和定点重放的一致性，再将报告存入 release 目录。check-ui.js 通过最小 DOM 测试数据绑定、切换状态、阈值和能耗显示。

## 完整重跑

请在单独解压的副本运行。脚本会覆盖副本中的 results 目录对应记录。无需重新下载原始数据，已附训练用矩阵。若要由 UCI 原始档案重建，将三份下列文件放在 downloads 目录，先执行 `python prepare.py downloads`，脚本校验 SHA-256 后重新产生 data 下的九份 npz。合成题数据由前版生成程序和已存的候选模型结果重建。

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

energy.py 临时输入向量写在 tmp，未包含在分发包中。每轮硬件评估均应在对应的 energy.py 之后运行。原始配置的首次达标集合已检查，若更换模型或划分方法，请同步修改 hardware/evaluate.js 和 build.py 中的完整性断言。合成题的历史频率参考值来自 source/reference.json，和无频率结果使用同一训练、验证及测试样本，前版的频率候选未重新训练。

## 样本与评价

五个种子为 1023、2411、3569、5189、7901。对每个任务，在每个类别内随机排序，再按类别内相对进度交织。每组训练量取前 32 至 4096 个样本，逐档翻倍。手写数字到 1024 个。同一任务中的特征维度、模型和消融项共享每个种子的训练行和测试行。样本指训练行，HAR 中相邻窗口存在重叠。

平衡准确率为各类别召回率的算术平均。每个档位提供 5 次重复的均值、样本标准差、中位训练时间和批量预测折算的单样本耗时。达标定义为 5 次中至少 4 次达到阈值，未要求以后每档都达标。最小达标量为测试过的档位，不能用它估算精确的样本下界。门槛是看完曲线后作的描述性比较。不是五份独立测试集。

训练时间是 time.perf_counter_ns 的差值，含对该训练子集的归一化、派生特征与拟合。排除导入、磁盘、原始数据预处理与预测。原始日志中 cpu_ms 一列受系统计时分辨率影响，小模型可出现零，报告只使用 train_ms。按单线程运行各模型，不同实验批次有时间重叠。MLP 固定单隐层 64 个神经元，Adam 至多 120 轮，有些拟合在上限处停止。XGBoost 2.1.4 使用 80 轮、每类每轮一棵深度上限为 4 的树。没有针对某个数据集进行模型超参数搜索。

## 数据来源与修改

三套公开数据均以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。下列数据来自 UCI Machine Learning Repository。压缩包中只分发按下列步骤处理的浮点矩阵、整数标签、训练池和测试索引、二维排列及分组信息。许可和归属保留于本文件。各数据提供者未参与本对比。

- Reyes-Ortiz, J., Anguita, D., Ghio, A., Oneto, L., & Parra, X. (2013). [Human Activity Recognition Using Smartphones](https://doi.org/10.24432/C54S4K). 档名 `human+activity+recognition+using+smartphones.zip`。沿用官方拆分的 21 名训练人员和 9 名测试人员。取总加速度 xyz 与角速度 xy，在每个长度 128 的通道内等距选点。官方测试集 2947 个窗口。未使用已有的 561 个时频域特征。
- Vergara, A. (2012). [Gas Sensor Array Drift Dataset](https://doi.org/10.24432/C5RP6W). 档名 `gas+sensor+array+drift+dataset.zip`。从数据库提供的 128 个传感器描述量中等距选列，批次 1 到 7 用于训练，8 到 10 用于测试。列顺序并不保证代表空间邻接。
- [Semeion Handwritten Digit](https://doi.org/10.24432/C5SC8V) (1998). 档名 `semeion+handwritten+digit.zip`。将 16×16 图像按行列分块取均值。用种子 892 分层留出 25%，共 399 个测试样本。未按书写人隔离。
- 10、50、100 维从相同原始样本分别构造。因等距选点及分块规则变化，高维特征并非严格包含低维特征。训练行前缀仍然嵌套。

## 输出文件

|文件|内容|
|---|---|
|results/runs.csv|3,630 次主试验，包含线性、平方、邻孔乘法、打乱孔位、四种行汇总与分类器组合、MLP 和 XGBoost 等|
|results/temporal.csv、eco.csv|720 次完整时域及消融试验，360 次精简时域试验|
|results/curves.csv、targets.csv|942 个曲线点，1,260 个阈值结果，空值表示未达标|
|results/subjects.csv、subjects_eco.csv|官方拆分与仅在官方训练池内另做的五折受试者复核。fold=0 为官方拆分，五折间受试者不重合|
|results/toy.csv|192 组配对二维回归的测试 RMSE|
|results/energy.json、energy75.json、energy80.json|按 128 个固定训练窗口及 75%、80% 浮点门槛所需样本重放模型，含算子个数、动态能耗、功率假设和定点精度|
|results/energy_summary.csv|能耗汇总，path 为可选的树路径估算，单位 nJ|
|hardware/|门级单元表、加法乘法及比较逻辑、翻转计数、硬件许可与来源|
|source/|前版二维案例生成器、模型候选及其筛选程序|

硬件回放从经过统一标准化的输入到类别得分。每个算子独立计寄存器，在 SKY130 HD TT 1.8 V、25 ℃ 单元模型下对 256 个不重复窗口统计翻转。Q8.10 为包括符号位在内共 18 位。绝对差分在累加前缩小，输出乘以补偿系数。所有定点重放检查溢出，每个抽取实例核对定点结果和门级结果。比较器和树节点多路选择器均计入全并行设计，路径设计只计实际通过的比较，用全体比较器平均值折算。未建模 SRAM、索引、全局通信、毛刺、整片待机和传感器能耗。1 MHz 功率列为每微秒一次运算的假设，网页采用动态能耗和用户选定的处理频率相乘。请勿把这些数值当作设备实测。

## 相关工作

- Xie 等，[Exploring Randomly Wired Neural Networks for Image Recognition](https://arxiv.org/abs/1904.01569)
- Gauthier 等，[Next generation reservoir computing](https://doi.org/10.1038/s41467-021-25801-2)
- Tan 等，[MultiRocket](https://arxiv.org/abs/2102.00457)
- SKY130 标准单元数据与 OpenROAD 金属线参数的实际来源以及许可见 hardware/NOTICE.txt 和 hardware/sky130.json。
