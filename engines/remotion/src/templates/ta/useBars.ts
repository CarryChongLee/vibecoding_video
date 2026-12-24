// 行情快照加载：fetch(staticFile("<栏目>/<期>/data/bars.json")) + delayRender/continueRender。
// 同一次渲染内按 URL 缓存（Remotion 逐帧重渲染时不重复请求）；失败也 continueRender，绝不卡渲染。
import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import type {TaBars} from './taTypes';

export type BarsState = {
  meta: TaBars | null;
  error: string | null;
  loading: boolean;
};

const cache = new Map<string, Promise<TaBars>>();

/** 取数（模块级缓存）：url = <projectId>/<slug>/<dataFile>，与 sync_assets.py --data 同步后的 public 路径一致 */
export const loadBars = (projectId: string, slug: string, dataFile: string): Promise<TaBars> => {
  const rel = `${projectId}/${slug}/${dataFile}`;
  const hit = cache.get(rel);
  if (hit) return hit;
  const req = fetch(staticFile(rel)).then((r) => {
    if (!r.ok) throw new Error(`bars fetch ${r.status}: ${rel}`);
    return r.json() as Promise<TaBars>;
  });
  cache.set(rel, req);
  return req;
};

/** React 侧取数：拿不到就返回 null，由调用方走空态（不抛错、不阻塞 delayRender） */
export const useBars = (projectId: string, slug: string, dataFile: string): BarsState => {
  const [state, setState] = useState<BarsState>({
    meta: null,
    error: null,
    loading: dataFile.length > 0,
  });
  const [handle] = useState(() => delayRender(`ta bars ${projectId}/${slug}/${dataFile}`));

  useEffect(() => {
    let alive = true;
    if (!dataFile) {
      continueRender(handle);
      setState({meta: null, error: 'dataFile 为空', loading: false});
      return () => {
        alive = false;
      };
    }
    loadBars(projectId, slug, dataFile)
      .then((json) => {
        if (alive) setState({meta: json, error: null, loading: false});
        continueRender(handle);
      })
      .catch((e: unknown) => {
        if (alive) setState({meta: null, error: String(e), loading: false});
        continueRender(handle);
      });
    return () => {
      alive = false;
    };
  }, [projectId, slug, dataFile, handle]);

  return state;
};
