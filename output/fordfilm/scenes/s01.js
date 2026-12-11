// 【scenes/s01.js】第一镜的入口 —— 全部内容都在 s01.scene.json 里，这里只有三行。
// 改画面 = 改 JSON；加零件 = 改 paperkit/parts.js。这个文件永远不用动。

import spec from './s01.scene.json';
import { run } from '../paperkit/runner.js';

run(spec);
