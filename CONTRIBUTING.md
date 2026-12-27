# 参与研究 / Contributing

## 中文

欢迎用中文或英文提交 [Issue](https://github.com/liaoxingy/cube-circuits/issues) 或 Pull Request。负面结果同样重要。

- **复现**　注明版本、脚本、提交号、平台、线程数、种子和失败的第一条断言。报告与原记录的差异，保留原始表。
- **做对照**　选择一个变化，例如固定交汇后只换读出。使用相同受试者划分、训练前缀和发布次数。同步报告平衡准确率、样本数、训练时间和推理假设。
- **加实验**　将新工作放进独立目录，附最小运行命令、数据来源、随机种子和可读取的结果。请勿提交私有数据、绝对路径、密钥或编译产物。
- **做硬件**　欢迎测量空闲功率、活动能量和重启延迟。请写明器件、时钟、量化位宽、采样方法、哪些外设供电和是否扣除了空闲基线。

提交前从根目录运行 `python tools/check.py`。若更新历史数据，请说明原因并单独列出重新生成的文件，不要把验证失败的记录直接覆盖。未来实验建议见[研究问题](docs/research.md)。

## English

Issues and pull requests in either language are welcome. A negative result is useful.

- **Reproduce a run.** Include the version, script, commit, platform, thread count, seed and first failing assertion. Keep the archived measurements intact.
- **Compare one intervention.** For example, hold the contacts fixed and vary only the readout. Match participants, training prefixes and publication schedule. Report balanced accuracy, sample count, timing and inference assumptions together.
- **Add an experiment.** Use a separate directory with a minimal command, data provenance, seeds and machine-readable results. Exclude private inputs, local paths, credentials and binaries.
- **Measure hardware.** Report the device, clock, precision, instrumentation, powered peripherals and idle baseline alongside idle power, active energy and wake latency.

Run `python tools/check.py` from the root. If historical records need corrections, explain why and identify regenerated files separately. See the [research questions](docs/research.en.md).

