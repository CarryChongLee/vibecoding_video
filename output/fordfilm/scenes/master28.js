// 【scenes/master28.js】28 镜分镜表统一入口：?scene=01 … 28
import s01 from './sb/sb01.scene.json';
import s02 from './sb/sb02.scene.json';
import s03 from './sb/sb03.scene.json';
import s04 from './sb/sb04.scene.json';
import s05 from './sb/sb05.scene.json';
import s06 from './sb/sb06.scene.json';
import s07 from './sb/sb07.scene.json';
import s08 from './sb/sb08.scene.json';
import s09 from './sb/sb09.scene.json';
import s10 from './sb/sb10.scene.json';
import s11 from './sb/sb11.scene.json';
import s12 from './sb/sb12.scene.json';
import s13 from './sb/sb13.scene.json';
import s14 from './sb/sb14.scene.json';
import s15 from './sb/sb15.scene.json';
import s16 from './sb/sb16.scene.json';
import s17 from './sb/sb17.scene.json';
import s18 from './sb/sb18.scene.json';
import s19 from './sb/sb19.scene.json';
import s20 from './sb/sb20.scene.json';
import s21 from './sb/sb21.scene.json';
import s22 from './sb/sb22.scene.json';
import s23 from './sb/sb23.scene.json';
import s24 from './sb/sb24.scene.json';
import s25 from './sb/sb25.scene.json';
import s26 from './sb/sb26.scene.json';
import s27 from './sb/sb27.scene.json';
import s28 from './sb/sb28.scene.json';
import { run } from '../paperkit/runner.js';

const SCENES = {s01,s02,s03,s04,s05,s06,s07,s08,s09,s10,s11,s12,s13,s14,
  s15,s16,s17,s18,s19,s20,s21,s22,s23,s24,s25,s26,s27,s28};
const key = 's' + (window.__SCENE__ || new URLSearchParams(location.search).get('scene') || '01');
if (!SCENES[key]) throw new Error(`master28: 没有这个场景 ${key}`);
run(SCENES[key]);
