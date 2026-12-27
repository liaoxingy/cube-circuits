# 来源与许可 / Attribution and licenses

项目自己的代码、文档、图表和原创实验记录使用 [MIT](LICENSE)。以下数据和工艺参数保留各自许可。发布版不包含原始下载包、编译产物、Python 依赖库或开发环境。

The project's own code, documentation, charts and original experimental records use the [MIT license](LICENSE). The data and technology files below retain their respective terms. The release excludes upstream download archives, compiled binaries, Python libraries and development environments.

## UCI Machine Learning Repository

以下三个数据集及其派生输入遵循 [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)。预处理和基准测试由本项目完成。提供者没有为本比较背书。保留数据副本时请保留归属、许可链接与修改说明。

The following datasets and the input matrices derived from them are distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project performed the transformations and comparisons. No endorsement by the data providers is implied. Please retain attribution, the license link and a description of modifications with redistributed data.

| 数据 / Dataset | 变换 / Changes |
|---|---|
| Reyes-Ortiz, J., Anguita, D., Ghio, A., Oneto, L., & Parra, X. (2013). [Human Activity Recognition Using Smartphones](https://doi.org/10.24432/C54S4K) | `har*.npz` · 五个时域通道等距取点，保留人员编号和官方划分。Uniform subsampling of five time-domain channels, retaining participant IDs and the official split. |
| Vergara, A. (2012). [Gas Sensor Array Drift Dataset](https://doi.org/10.24432/C5RP6W) | `gas*.npz` · 从 128 列等距选取，按批次拆分。Evenly spaced columns from 128 descriptors, split by batch. |
| [Semeion Handwritten Digit](https://doi.org/10.24432/C5SC8V) (1998) | `digit*.npz` · 16×16 图像分块求均值，按标签分层拆分。Block averages on 16×16 images with a stratified sample split. |

各版 `data/` 下重复出现的同源输入均适用。详见[数据预处理、校验值和标签编码](versions/v8/prepare.py)与 [V8 记录](versions/v8/README.md)。

This applies across all versioned copies under `data/`. See [preprocessing, upstream checksums and label encoding](versions/v8/prepare.py) and the [V8 notes](versions/v8/README.md).

## SKY130 HD

[SkyWater HD digital standard cells](https://github.com/google/skywater-pdk-libs-sky130_fd_sc_hd) · Copyright 2020 The SkyWater PDK Authors · [Apache License 2.0](versions/v7/LICENSE-Apache-2.0.txt).

`sky130.json` 是选定工艺角参数的精简修改版，传播和转换表取最大值，内部能量表取均值。文件内记录原始链接和标识符。金属层 met2 的单位电阻、电容参考 [OpenROAD-flow-scripts](https://github.com/The-OpenROAD-Project/OpenROAD-flow-scripts/blob/master/flow/platforms/sky130hd/setRC.tcl)。各副本附带归属与许可，见 [V7 NOTICE](versions/v7/NOTICE.txt) 和 [V15 NOTICE](versions/v15/hardware/NOTICE.txt)。

`sky130.json` contains reduced, modified typical-corner data with maximum propagation and transition entries and averaged internal energy tables. Source links and identifiers are embedded. The met2 resistance and capacitance constants reference the OpenROAD file above. Each copy is accompanied by notices and license text. Power gating and restoration scenarios are project assumptions.

