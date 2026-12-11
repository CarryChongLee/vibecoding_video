// 【scenes/master.js】新文案 9 镜共用入口：?scene=A|B|C|D|E|F|G1|G2|H
// C/D 仍走各自老的 s02/s03 bundle；这里只装 7 个需要新做的场景。
import A from './s10.scene.json';
import B from './s11.scene.json';
import E from './s12.scene.json';
import F from './s13.scene.json';
import G1 from './s14.scene.json';
import G2 from './s15.scene.json';
import H from './s16.scene.json';
import { run } from '../paperkit/runner.js';

const SCENES = { A, B, E, F, G1, G2, H };
const key = new URLSearchParams(location.search).get('scene') || 'A';
if (!SCENES[key]) throw new Error(`master: 没有这个场景 ${key}`);
run(SCENES[key]);
