import {Composition} from 'remotion';
import {FPS, Main, TOTAL} from './Main';

export const Root: React.FC = () => {
  return (
    <Composition
      id="YichangPromo"
      component={Main}
      durationInFrames={TOTAL}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{bgm: true}}
    />
  );
};
